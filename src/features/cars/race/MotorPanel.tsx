import { MOTOREN, motorVon, psMit } from './motoren'

export interface MotorUi { kind: string; stufe: number }
/** Karte zum Motor, während die Haube offen ist */
export function MotorPanel({ u, onClose }: { u: MotorUi; onClose: () => void }) {
  const m = motorVon(u.kind), ps = psMit(m, u.stufe), werte: Array<[string, string]> = [['Leistung', `${ps} PS`], ['Zylinder', m.zyl ? String(m.zyl) : 'keine'], ['Hubraum', m.liter ? `${m.liter.toFixed(1).replace('.', ',')} l` : 'keiner'], ['Turbo', m.turbo ? (m.name.includes('Kompressor') ? 'Kompressor' : String(m.turbo)) : 'nein']]
  const max = Math.max(...Object.values(MOTOREN).map((q) => q.note))
  return (
    <section aria-label="Motor" className="absolute left-3 top-[13rem] z-30 w-[min(20rem,calc(100vw-1.5rem))] rounded-2xl [@media(max-height:560px)]:left-[13rem] [@media(max-height:560px)]:top-2 bg-slate-950/90 p-4 text-white shadow-2xl">
      <div className="flex items-start justify-between gap-3">
        <div><h2 className="text-lg font-bold leading-tight">{m.name}</h2><p className="mt-1 text-sm text-slate-300">{m.text}</p></div>
        <button type="button" onClick={onClose} className="min-h-[44px] shrink-0 rounded-lg bg-white/15 px-3 text-sm font-bold">Haube zu</button>
      </div>
      <dl className="mt-3 grid grid-cols-4 gap-2">{werte.map(([t, w]) => <div key={t}><dt className="text-xs text-slate-400">{t}</dt><dd className="text-base font-bold tabular-nums">{w}</dd></div>)}</dl>
      <div className="mt-3 flex items-center gap-3"><div className="h-2 flex-1 overflow-hidden rounded-full bg-white/15" role="img" aria-label={`Stärke ${m.note} von ${max}`}><div className="h-full rounded-full bg-amber-400" style={{ width: `${(m.note / max) * 100}%` }} /></div><span className="text-sm font-bold tabular-nums">{m.note}/{max}</span></div>
      {u.stufe > 0 && <p className="mt-2 text-sm text-emerald-300">Getunt: Motor Stufe {u.stufe}</p>}
    </section>
  )
}
