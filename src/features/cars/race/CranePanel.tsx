import { useEffect, useRef, useState } from 'react'
import { MAX_STRIKES, ORDERS_TO_WIN, SHIPS, type Ship } from './port'
import { craneInput, liftPress, restartCrane, setActiveCrane, startCrane, stored, type CraneSim } from './crane'

/**
 * Kran-Minispiel: Die Kamera (RaceView) schaut von oben über das Schiff. W/S = Katze auf dem Ausleger vor/zurück, A/D = Kran nach rechts/links (Pfeiltasten gehen auch),
 * Leertaste/E/Enter = Greifer senken: Container aufnehmen, über dem Transporter ablegen. Der Transporter bringt ihn ins Lager. 5 richtige Aufträge gewinnen, 3 Fehlgriffe beenden.
 * Die Bewegung selbst rechnet crane.ts (jedes Bild über portMesh.tick); dieses Panel gibt nur Eingaben weiter und zeigt den Stand.
 */
export default function CranePanel({ shipId, onClose, onSay }: { shipId: Ship['id']; onClose: () => void; onSay?: (msg: string) => void }) {
  const ship = SHIPS.find((s) => s.id === shipId) ?? SHIPS[0]
  const sim = useRef<CraneSim | null>(null)
  if (!sim.current) sim.current = startCrane(shipId)
  const cb = useRef({ onClose, onSay }); cb.current = { onClose, onSay }
  const [, setRev] = useState(0)
  const said = useRef(false)

  useEffect(() => {
    const c = sim.current!
    setActiveCrane(c)
    let last = -1, raf = 0
    const loop = () => {
      if (c.rev !== last) { last = c.rev; setRev(c.rev); if (c.quest.state === 'won' && !said.current) { said.current = true; cb.current.onSay?.(`Kran-Quest bei ${ship.name} abgeschlossen!`) } }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const keys: Record<string, keyof typeof craneInput> = { w: 'fwd', arrowup: 'fwd', s: 'back', arrowdown: 'back', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'escape' || k === 'g') { e.stopPropagation(); e.preventDefault(); cb.current.onClose(); return }
      if (keys[k]) { e.stopPropagation(); e.preventDefault(); craneInput[keys[k]] = true; return }
      if (k === ' ' || k === 'e' || k === 'enter') { e.stopPropagation(); e.preventDefault(); if (!e.repeat) liftPress(c); return }
      e.stopPropagation()
    }
    const ku = (e: KeyboardEvent) => { const k = keys[e.key.toLowerCase()]; if (k) craneInput[k] = false }
    document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true)
      craneInput.fwd = craneInput.back = craneInput.left = craneInput.right = false
      setActiveCrane(null)
    }
  }, [ship.name])

  const c = sim.current
  const q = c.quest, over = q.state !== 'run'
  const hold = (k: keyof typeof craneInput, label: string, aria: string) => (
    <button type="button" aria-label={aria} className="min-h-[52px] min-w-[52px] touch-none select-none rounded-xl bg-white/20 text-xl font-bold active:bg-amber-400 active:text-slate-950"
      onPointerDown={(e) => { e.preventDefault(); craneInput[k] = true }} onPointerUp={() => { craneInput[k] = false }} onPointerLeave={() => { craneInput[k] = false }} onPointerCancel={() => { craneInput[k] = false }}>{label}</button>
  )
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-2 text-white" role="dialog" aria-label="Kran">
      <div className="pointer-events-auto mx-auto w-full max-w-lg rounded-xl border border-white/20 bg-slate-950/85 p-2">
        <div className="mb-1 flex items-center justify-between gap-2"><b>🏗️ Kran – {ship.name}</b><button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/15 px-4 text-sm font-bold">Fertig (G)</button></div>
        <div className="rounded-lg bg-amber-400/20 p-2 text-sm">
          {over ? <b>{q.state === 'won' ? '✅ Quest geschafft!' : '❌ Quest gescheitert.'}</b> : <>Auftrag <b>{q.done + 1}/{ORDERS_TO_WIN}</b>: Lade Container <b className="rounded bg-amber-400 px-2 py-0.5 text-slate-950">{q.order.code}</b> auf den Transporter · Ziel-Stellplatz <b className="rounded bg-sky-300 px-2 py-0.5 text-slate-950">{q.order.slot}</b> (der Gabelstapler bringt ihn hin) · Fehlgriffe {q.strikes}/{MAX_STRIKES} · Im Lager: {stored(shipId)}</>}
        </div>
        {c.carry && <p className="mt-1 text-xs text-sky-200">Am Haken: Container <b>{c.carry}</b></p>}
        {c.msg && <p className={`mt-1 text-sm font-semibold ${c.msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{c.msg.text}</p>}
      </div>
      <div className="mx-auto w-full max-w-lg">
        <div className="pointer-events-auto flex items-end justify-between gap-2 rounded-xl bg-slate-950/60 p-2">
          <div className="grid grid-cols-3 gap-1">
            <span />{hold('fwd', '▲', 'Ausleger vor')}<span />
            {hold('left', '◀', 'Kran nach links')}{hold('back', '▼', 'Ausleger zurück')}{hold('right', '▶', 'Kran nach rechts')}
          </div>
          <div className="flex flex-col gap-1">
            <button type="button" disabled={over} onClick={() => liftPress(c)} className="min-h-[56px] rounded-xl bg-amber-400 px-5 text-sm font-bold text-slate-950 disabled:opacity-50">{c.carry ? 'Ablegen' : 'Heben'} (Leertaste)</button>
            {over && <button type="button" onClick={() => { restartCrane(c); said.current = false }} className="min-h-[44px] rounded-xl bg-emerald-500 px-4 text-sm font-bold text-slate-950">Neue Quest</button>}
          </div>
        </div>
        <p className="mt-1 rounded bg-slate-950/60 p-1 text-center text-xs text-slate-300">W/S = Ausleger vor/zurück · A/D = Kran links/rechts · Leertaste = Heben/Ablegen · G/Esc = schließen</p>
      </div>
    </div>
  )
}
