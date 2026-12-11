import { useEffect, useRef, useState } from 'react'
import { SHIPS, padQueue, type Ship } from './port'
import { forkInput, forkPress, setActiveForklift, startForklift, type Forklift } from './forklift'

/**
 * Gabelstapler (Spieler 2): Kamera von oben (RaceView). W/S = vor/zurück, A/D = lenken, Leertaste/E/Enter = Container aufnehmen bzw. auf dem Stellplatz absetzen.
 * Der Container kommt vom Kran (Spieler 1) über den Transporter auf den Übergabeplatz; das Ziel steht im Auftrag (Hofcode z. B. H-B3).
 */
export default function ForkliftPanel({ shipId, onClose }: { shipId: Ship['id']; onClose: () => void }) {
  const ship = SHIPS.find((s) => s.id === shipId) ?? SHIPS[0]
  const sim = useRef<Forklift | null>(null)
  if (!sim.current) sim.current = startForklift(shipId)
  const cb = useRef(onClose); cb.current = onClose
  const [, setTick] = useState(0)

  useEffect(() => {
    const f = sim.current!
    setActiveForklift(f)
    let last = '', raf = 0
    const loop = () => {
      const sig = `${f.rev}|${f.carry?.id ?? ''}|${padQueue(f.ship).map((p) => p.id).join(',')}`
      if (sig !== last) { last = sig; setTick((n) => n + 1) }
      raf = requestAnimationFrame(loop)
    }
    raf = requestAnimationFrame(loop)
    const keys: Record<string, keyof typeof forkInput> = { w: 'fwd', arrowup: 'fwd', s: 'back', arrowdown: 'back', a: 'left', arrowleft: 'left', d: 'right', arrowright: 'right' }
    const kd = (e: KeyboardEvent) => {
      const k = e.key.toLowerCase()
      if (k === 'escape' || k === 'g') { e.stopPropagation(); e.preventDefault(); cb.current(); return }
      if (keys[k]) { e.stopPropagation(); e.preventDefault(); forkInput[keys[k]] = true; return }
      if (k === ' ' || k === 'e' || k === 'enter') { e.stopPropagation(); e.preventDefault(); if (!e.repeat) forkPress(f); return }
      e.stopPropagation()
    }
    const ku = (e: KeyboardEvent) => { const k = keys[e.key.toLowerCase()]; if (k) forkInput[k] = false }
    document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true)
    return () => {
      cancelAnimationFrame(raf)
      document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true)
      forkInput.fwd = forkInput.back = forkInput.left = forkInput.right = false
      setActiveForklift(null)
    }
  }, [])

  const f = sim.current, q = padQueue(shipId)
  const hold = (k: keyof typeof forkInput, label: string, aria: string) => (
    <button type="button" aria-label={aria} className="min-h-[52px] min-w-[52px] touch-none select-none rounded-xl bg-white/20 text-xl font-bold active:bg-amber-400 active:text-slate-950"
      onPointerDown={(e) => { e.preventDefault(); forkInput[k] = true }} onPointerUp={() => { forkInput[k] = false }} onPointerLeave={() => { forkInput[k] = false }} onPointerCancel={() => { forkInput[k] = false }}>{label}</button>
  )
  return (
    <div className="pointer-events-none absolute inset-0 z-30 flex flex-col justify-between p-2 text-white" role="dialog" aria-label="Gabelstapler">
      <div className="pointer-events-auto mx-auto w-full max-w-lg rounded-xl border border-white/20 bg-slate-950/85 p-2">
        <div className="mb-1 flex items-center justify-between gap-2"><b>🚜 Gabelstapler – {ship.name}</b><button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/15 px-4 text-sm font-bold">Fertig (G)</button></div>
        <div className="rounded-lg bg-amber-400/20 p-2 text-sm">
          {f.carry
            ? <>Du fährst Container <b>{f.carry.code}</b> → Stellplatz <b className="rounded bg-amber-400 px-2 py-0.5 text-slate-950">{f.carry.slot}</b></>
            : q.length
              ? <>Am Übergabeplatz wartet Container <b>{q[0].code}</b> (Ziel <b className="rounded bg-amber-400 px-2 py-0.5 text-slate-950">{q[0].slot}</b>){q.length > 1 ? ` · ${q.length - 1} weitere` : ''}</>
              : <>Warte, bis der Kranführer einen Container auf den Transporter legt – er kommt dann zum Übergabeplatz.</>}
          <span className="ml-2 text-xs text-slate-300">Gebracht {f.placed} · Fehler {f.strikes}</span>
        </div>
        {f.msg && <p className={`mt-1 text-sm font-semibold ${f.msg.ok ? 'text-emerald-300' : 'text-rose-300'}`}>{f.msg.text}</p>}
      </div>
      <div className="mx-auto w-full max-w-lg">
        <div className="pointer-events-auto flex items-end justify-between gap-2 rounded-xl bg-slate-950/60 p-2">
          <div className="grid grid-cols-3 gap-1">
            <span />{hold('fwd', '▲', 'Vorwärts')}<span />
            {hold('left', '◀', 'Links lenken')}{hold('back', '▼', 'Rückwärts')}{hold('right', '▶', 'Rechts lenken')}
          </div>
          <button type="button" onClick={() => forkPress(f)} className="min-h-[56px] rounded-xl bg-amber-400 px-5 text-sm font-bold text-slate-950">{f.carry ? 'Absetzen' : 'Aufnehmen'} (Leertaste)</button>
        </div>
        <p className="mt-1 rounded bg-slate-950/60 p-1 text-center text-xs text-slate-300">W/S = fahren · A/D = lenken · Leertaste = aufnehmen/absetzen · G/Esc = schließen</p>
      </div>
    </div>
  )
}
