import type { ReactNode } from 'react'
import type { AirUi } from './RaceView'

/** Werkzeug-Kachel: Symbol mit kurzem Namen */
export function Tile({ icon, name, on = false, onClick, label }: { icon: ReactNode; name: string; on?: boolean; onClick: () => void; label?: string }) {
  return (
    <button type="button" onClick={onClick} aria-pressed={on} aria-label={label ?? name} title={label ?? name}
      className={`flex h-[50px] w-[54px] flex-col items-center justify-center rounded-xl border text-white ${on ? 'border-amber-300 bg-sky-600' : 'border-white/25 bg-slate-800/80 active:bg-slate-600'}`}>
      <span className="text-lg leading-none" aria-hidden>{icon}</span><span className="mt-0.5 max-w-full truncate px-0.5 text-[10px] font-bold leading-none">{name}</span>
    </button>
  )
}

/** Bordinstrumente im Flugzeug */
export function AirPanel({ a }: { a: AirUi }) {
  const cell = (n: string, v: string, cls = '') => <span className="flex flex-col items-center px-2"><b className={`font-mono text-base leading-tight tabular-nums ${cls}`}>{v}</b><span className="text-[10px] text-slate-300">{n}</span></span>
  return (
    <div className="flex flex-col items-center gap-1" role="status" aria-label="Bordinstrumente">
      <div className="flex items-center rounded-xl border border-white/20 bg-black/65 py-1 text-white">
        {cell('km/h', String(a.kmh), a.stall ? 'text-rose-400' : '')}
        {cell('Höhe m', String(a.alt))}
        {cell('Steigen m/s', `${a.climb > 0 ? '+' : ''}${a.climb}`, a.climb < -10 && a.alt < 80 ? 'text-rose-400' : '')}
        {!a.ship && <span className="flex flex-col items-center px-2"><span className="flex h-5 items-center"><span className="h-2 w-16 overflow-hidden rounded bg-white/20"><span className="block h-full bg-emerald-400" style={{ width: `${a.thr}%` }} /></span></span><span className="text-[10px] text-slate-300">Schub {a.thr}%</span></span>}
        {!a.ship && cell('Fahrwerk', a.gear ? 'aus' : 'ein')}
      </div>
      {a.stall && !a.ground && <p className="animate-pulse rounded bg-rose-600 px-3 py-0.5 text-xs font-black text-white">ZU LANGSAM – Schub geben, Nase runter!</p>}
    </div>
  )
}
