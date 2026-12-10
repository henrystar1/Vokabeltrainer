import { useEffect, useRef, useState } from 'react'
import { COLS, MAX_STRIKES, ORDERS_TO_WIN, ROWS, SHIPS, codeOf, grab, isTaken, startQuest, type Quest, type Ship } from './port'

/** Kranpult: Der Kran fährt über das Containerraster des Schiffs (A–K längs, 1–9 quer). Mit Pfeiltasten/WASD oder Antippen den richtigen Container anwählen, Leertaste/Enter oder „Greifen“ holt ihn. Fünf richtige Aufträge erfüllen die Quest, drei Fehlgriffe beenden sie. */
export default function CranePanel({ shipId, onClose, onSay }: { shipId: Ship['id']; onClose: () => void; onSay?: (msg: string) => void }) {
  const ship = SHIPS.find((s) => s.id === shipId) ?? SHIPS[0]
  const [quest, setQuest] = useState<Quest>(() => startQuest(shipId))
  const [cur, setCur] = useState({ r: 5, c: 4 })
  const [msg, setMsg] = useState<{ text: string; ok: boolean } | null>(null)
  const [tick, setTick] = useState(0)
  const state = useRef({ quest, cur })
  state.current = { quest, cur }

  const doGrab = () => {
    const { quest: q, cur: p } = state.current
    const code = codeOf(p.r, p.c)
    const res = grab(q, code)
    if (res.result === 'over') return
    if (res.result === 'gone') { setMsg({ text: `${code} ist schon weg – nimm einen anderen Container.`, ok: false }); return }
    setQuest(res.quest); setTick((t) => t + 1)
    if (res.result === 'ok') {
      const t = res.quest.state === 'won' ? `Quest abgeschlossen! Alle ${ORDERS_TO_WIN} Container sind richtig geliefert.` : `Richtig: ${code} verladen! Noch ${ORDERS_TO_WIN - res.quest.done} Auftrag/Aufträge.`
      setMsg({ text: t, ok: true }); if (res.quest.state === 'won') onSay?.(`Kran-Quest bei ${ship.name} abgeschlossen!`)
    } else {
      setMsg({ text: res.quest.state === 'lost' ? `Falscher Container (${code})! Zu viele Fehlgriffe – der Auftrag ist gescheitert.` : `Falscher Container (${code}) – verlangt ist ${q.order.code}. Fehlgriff ${res.quest.strikes}/${MAX_STRIKES}.`, ok: false })
    }
  }
  const grabRef = useRef(doGrab); grabRef.current = doGrab

  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'escape' || k === 'g') { e.stopPropagation(); e.preventDefault(); onClose(); return }
      const mv: Record<string, [number, number]> = { arrowup: [-1, 0], w: [-1, 0], arrowdown: [1, 0], s: [1, 0], arrowleft: [0, -1], a: [0, -1], arrowright: [0, 1], d: [0, 1] }
      if (mv[k]) { e.stopPropagation(); e.preventDefault(); const [dr, dc] = mv[k]; setCur((p) => ({ r: Math.max(0, Math.min(ROWS.length - 1, p.r + dr)), c: Math.max(0, Math.min(COLS.length - 1, p.c + dc)) })); return }
      if (k === 'enter' || k === ' ') { e.stopPropagation(); e.preventDefault(); if (!e.repeat) grabRef.current(); return }
      e.stopPropagation()
    }
    const ku = (e: KeyboardEvent) => { e.stopPropagation() }
    document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true)
    return () => { document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true) }
  }, [onClose])

  const over = quest.state !== 'run'
  void tick
  return (
    <div className="absolute inset-0 z-30 flex items-end justify-center bg-black/40 sm:items-center" role="dialog" aria-label="Kranpult">
      <div className="max-h-full w-full max-w-lg overflow-auto rounded-t-2xl border border-white/20 bg-slate-950/95 p-3 text-white sm:rounded-2xl">
        <div className="mb-2 flex items-center justify-between gap-2"><b>🏗️ Kran – {ship.name}</b><button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/15 px-4 text-sm font-bold">Fertig (G)</button></div>
        <div className="mb-2 rounded-lg bg-amber-400/20 p-2 text-sm">
          {over ? <b>{quest.state === 'won' ? '✅ Quest geschafft!' : '❌ Quest gescheitert.'}</b> : <>Auftrag <b>{quest.done + 1}/{ORDERS_TO_WIN}</b>: Hol Container <b className="rounded bg-amber-400 px-2 py-0.5 text-slate-950">{quest.order.code}</b> · Fehlgriffe {quest.strikes}/{MAX_STRIKES}</>}
        </div>
        <div className="mb-1 grid select-none gap-1 text-center text-xs" style={{ gridTemplateColumns: `1.5rem repeat(${COLS.length}, minmax(0, 1fr))` }} aria-label="Containerraster">
          <span />{COLS.map((n) => <span key={n} className="font-bold text-slate-400">{n}</span>)}
          {ROWS.map((l, r) => (
            <div key={l} className="contents">
              <span className="self-center font-bold text-slate-400">{l}</span>
              {COLS.map((_n, c) => {
                const code = codeOf(r, c), gone = isTaken(ship.id, code), here = cur.r === r && cur.c === c
                return <button key={code} type="button" aria-label={`Container ${code}`} disabled={over} onClick={() => { setCur({ r, c }) }} onDoubleClick={() => { setCur({ r, c }); window.setTimeout(() => grabRef.current(), 0) }}
                  className={`h-8 rounded border text-[11px] font-bold ${gone ? 'border-slate-700 bg-slate-800 text-slate-600' : 'border-white/30 bg-sky-700 text-white'} ${here ? 'ring-2 ring-amber-300' : ''}`}>{gone ? '·' : here ? '🏗' : code}</button>
              })}
            </div>
          ))}
        </div>
        <div className="mt-2 flex items-center gap-2">
          <button type="button" disabled={over} onClick={doGrab} className="min-h-[48px] flex-1 rounded-xl bg-amber-400 px-4 text-sm font-bold text-slate-950 disabled:opacity-50">Greifen: {codeOf(cur.r, cur.c)}</button>
          {over && <button type="button" onClick={() => { setQuest(startQuest(shipId)); setMsg(null) }} className="min-h-[48px] rounded-xl bg-emerald-500 px-4 text-sm font-bold text-slate-950">Neue Quest</button>}
        </div>
        {msg && <p className={`mt-2 text-sm font-semibold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{msg.text}</p>}
        <p className="mt-2 text-xs text-slate-400">Pfeiltasten/WASD = Kran bewegen · Leertaste/Enter = Greifen · Doppeltipp greift direkt · G/Esc = schließen</p>
      </div>
    </div>
  )
}
