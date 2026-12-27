import { useRef, type ReactNode, type Ref } from 'react'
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
export function AirPanel({ a, hor }: { a: AirUi; hor?: Ref<HTMLDivElement> }) {
  const cell = (n: string, v: string, cls = '') => <span className="flex flex-col items-center px-2"><b className={`font-mono text-base leading-tight tabular-nums ${cls}`}>{v}</b><span className="text-[10px] text-slate-300">{n}</span></span>
  return (
    <div className="flex flex-col items-center gap-1" role="status" aria-label="Bordinstrumente">
      <div className="flex items-center rounded-xl border border-white/20 bg-black/65 py-1 text-white">
        {a.kunst && <div ref={hor} aria-hidden className="relative mx-1.5 h-11 w-11 shrink-0 overflow-hidden rounded-full border-2 border-slate-300/70">
          <div className="absolute -left-[78px] -top-[138px] h-[320px] w-[200px]" style={{ background: 'repeating-linear-gradient(transparent 0 8.3px, rgba(255,255,255,.28) 8.3px 9.3px), linear-gradient(#2563eb 0 49.6%, #fff 49.6% 50.4%, #854d0e 50.4%)', backgroundPosition: '0 0', clipPath: 'inset(0)' }} />
          <div className="absolute left-1/2 top-1/2 h-0.5 w-6 -translate-x-1/2 -translate-y-1/2 bg-amber-300" /><div className="absolute left-1/2 top-1/2 h-1.5 w-1.5 -translate-x-1/2 -translate-y-1/2 rounded-full bg-amber-300" />
        </div>}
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

/** Schubhebel im Flugzeug: hoch und runter ziehen; ganz unten bremst */
export function Schubhebel({ wert, onStell, onRueck }: { wert: number; onStell: (v: number) => void; /** Hebel über den Leerlauf hinaus nach unten gezogen */ onRueck?: (an: boolean) => void }) {
  const el = useRef<HTMLDivElement>(null), an = useRef(false)
  const setze = (y: number) => { const b = el.current?.getBoundingClientRect(); if (!b) return; const v = Math.max(0, Math.min(1, (b.bottom - 24 - y) / (b.height - 48))); onStell(v < 0.05 ? 0 : v > 0.95 ? 1 : v); onRueck?.(y > b.bottom - 14) }
  const aus = () => { an.current = false; onRueck?.(false) }
  return (
    <div ref={el} role="slider" tabIndex={0} aria-label="Schubhebel" aria-orientation="vertical" aria-valuemin={0} aria-valuemax={100} aria-valuenow={wert}
      className="relative h-44 w-20 touch-none select-none rounded-2xl border border-white/30 bg-black/50 text-white backdrop-blur [@media(max-height:480px)]:h-36"
      onPointerDown={(e) => { e.preventDefault(); e.currentTarget.setPointerCapture?.(e.pointerId); an.current = true; setze(e.clientY) }} onPointerMove={(e) => { if (an.current) setze(e.clientY) }}
      onPointerUp={aus} onPointerCancel={aus} onLostPointerCapture={aus} onContextMenu={(e) => e.preventDefault()}>
      <div className="pointer-events-none absolute inset-y-6 left-1/2 w-2.5 -translate-x-1/2 overflow-hidden rounded-full bg-white/20"><div className="absolute inset-x-0 bottom-0 bg-emerald-400" style={{ height: `${wert}%` }} /></div>
      {[0, 25, 50, 75, 100].map((p) => <span key={p} className="pointer-events-none absolute right-2 h-0.5 w-2.5 bg-white/50" style={{ bottom: `calc(24px + (100% - 48px) * ${p / 100})` }} />)}
      <div className="pointer-events-none absolute left-2 right-2 grid h-10 place-items-center rounded-lg border-2 border-amber-200 bg-slate-600 text-xs font-black shadow-lg" style={{ bottom: `calc(4px + (100% - 48px) * ${wert / 100})` }}>{wert}%</div>
      <span className="pointer-events-none absolute -top-5 left-0 right-0 text-center text-[11px] font-black [text-shadow:0_1px_3px_#000]">SCHUB</span>
      {onRueck && <span className="pointer-events-none absolute -bottom-4 left-0 right-0 text-center text-[10px] font-black text-amber-200 [text-shadow:0_1px_3px_#000]">▼ rückwärts</span>}
    </div>
  )
}
