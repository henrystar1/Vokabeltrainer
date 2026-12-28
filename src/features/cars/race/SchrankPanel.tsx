import GunIcon from './GunIcon'
import { GUNS } from './guns'
import type { Ding } from './schrank'

export interface SchrankUi { an: Ding[]; drin: Ding[]; hand: Ding | null }
const name = (k: Ding) => (k === 'baton' ? 'Schlagstock' : GUNS[k].name)
/** Waffenschrank in der Villa: links, was man trägt, rechts, was im Schrank liegt */
export default function SchrankPanel({ u, onWechsel, onAlle, onClose }: { u: SchrankUi; onWechsel: (k: Ding) => void; onAlle: () => void; onClose: () => void }) {
  const zeile = (k: Ding, an: boolean) => (
    <button key={k} type="button" onClick={() => onWechsel(k)} aria-label={`${name(k)} ${an ? 'in den Schrank legen' : 'herausnehmen'}`} className={`flex min-h-[54px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left transition active:scale-[.98] ${an ? 'bg-white/10 hover:bg-white/15' : 'bg-sky-400/15 hover:bg-sky-400/25'}`}>
      <GunIcon id={k} alt={k === 'baton' ? '🏏' : GUNS[k].icon} className="h-9 w-16 shrink-0" /><span className="min-w-0 flex-1 text-sm font-bold">{name(k)}{an && u.hand === k && <small className="block font-semibold text-sky-300">in der Hand</small>}</span><span className="text-xs font-bold text-slate-300">{an ? 'Ablegen' : 'Nehmen'}</span>
    </button>
  )
  const leer = (t: string) => <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">{t}</p>
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/45 p-3" role="dialog" aria-modal="true" aria-label="Waffenschrank" onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-full w-full max-w-2xl overflow-auto rounded-2xl bg-slate-950/90 p-4 text-white shadow-2xl ring-1 ring-white/15">
        <div className="mb-3 flex items-center gap-2"><h2 className="flex-1 text-lg font-extrabold">Waffenschrank</h2>
          <button type="button" disabled={!u.an.length} onClick={onAlle} className="min-h-[44px] rounded-xl bg-white/10 px-4 text-sm font-bold disabled:opacity-40">Alles ablegen</button>
          <button type="button" autoFocus onClick={onClose} className="min-h-[44px] rounded-xl bg-sky-500 px-4 text-sm font-bold">Fertig</button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="min-w-0"><h3 className="mb-2 text-sm font-bold text-slate-300">Bei dir</h3><div className="grid grid-cols-1 gap-1.5">{u.an.length ? u.an.map((k) => zeile(k, true)) : leer('Du trägst keine Waffen.')}</div></section>
          <section className="min-w-0"><h3 className="mb-2 text-sm font-bold text-slate-300">Im Schrank</h3><div className="grid grid-cols-1 gap-1.5">{u.drin.length ? u.drin.map((k) => zeile(k, false)) : leer('Der Schrank ist leer. Tippe links auf eine Waffe, um sie abzulegen.')}</div></section>
        </div>
      </div>
    </div>
  )
}
