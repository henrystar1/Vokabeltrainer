import GunIcon from './GunIcon'
import { GUNS } from './guns'
import type { KofferUi, Sache } from './kofferraum'
import { ARTEN, WARE, zahl, type Art, type Vorrat } from './silvester'

const name = (k: Sache) => (k === 'baton' ? 'Schlagstock' : GUNS[k].name)
/** Kofferraum: links, was man bei sich hat, rechts, was im Auto liegt */
export default function KofferPanel({ u, onRein, onRaus, onKiste, onClose }: { u: KofferUi; onRein: (k: Sache | Art | 'alles') => void; onRaus: (k: Sache | Art | 'alles') => void; onKiste: () => void; onClose: () => void }) {
  const kl = (an: boolean) => `flex min-h-[54px] w-full items-center gap-3 rounded-xl px-3 py-1.5 text-left transition active:scale-[.98] ${an ? 'bg-white/10 hover:bg-white/15' : 'bg-amber-400/15 hover:bg-amber-400/25'}`, pfeil = (an: boolean) => <span className="text-xs font-bold text-slate-300">{an ? 'einladen →' : '← nehmen'}</span>
  const waffe = (k: Sache, i: number, an: boolean) => <button key={`${k}${i}`} type="button" onClick={() => (an ? onRein : onRaus)(k)} aria-label={`${name(k)} ${an ? 'in den Kofferraum legen' : 'herausnehmen'}`} className={kl(an)}><GunIcon id={k} alt={k === 'baton' ? '🏏' : GUNS[k].icon} className="h-9 w-16 shrink-0" /><span className="min-w-0 flex-1 text-sm font-bold">{name(k)}</span>{pfeil(an)}</button>
  const boeller = (v: Vorrat, an: boolean) => ARTEN.filter((a) => (v[a] ?? 0) > 0).map((a) => <button key={a} type="button" onClick={() => (an ? onRein : onRaus)(a)} aria-label={`${WARE[a].name} ${an ? 'in den Kofferraum legen' : 'herausnehmen'}`} className={kl(an)}><span className="grid h-9 w-16 shrink-0 place-items-center text-2xl" aria-hidden>🎆</span><span className="min-w-0 flex-1 text-sm font-bold">{WARE[a].name}<small className="block font-semibold text-slate-300">{v[a]} Stück</small></span>{pfeil(an)}</button>)
  const leer = (t: string) => <p className="rounded-xl bg-white/5 p-3 text-sm text-slate-300">{t}</p>, hier = u.hier.w.length + zahl(u.hier.f), drin = u.drin ? u.drin.w.length + zahl(u.drin.f) : 0, knopf = 'min-h-[44px] rounded-xl bg-white/10 px-4 text-sm font-bold disabled:opacity-40'
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/45 p-3" role="dialog" aria-modal="true" aria-label={u.regal ? 'Geheimes Regal' : 'Kofferraum'} onClick={onClose} onKeyDown={(e) => { if (e.key === 'Escape') { e.stopPropagation(); onClose() } }}>
      <div onClick={(e) => e.stopPropagation()} className="max-h-full w-full max-w-2xl overflow-auto rounded-2xl bg-slate-950/90 p-4 text-white shadow-2xl ring-1 ring-white/15">
        <div className="mb-3 flex flex-wrap items-center gap-2"><h2 className="flex-1 text-lg font-extrabold">{u.regal ? 'Geheimes Regal' : 'Kofferraum'}</h2>
          <button type="button" disabled={!hier} onClick={() => onRein('alles')} className={knopf}>Alles einladen</button>
          <button type="button" disabled={!drin} onClick={() => onRaus('alles')} className={knopf}>Alles nehmen</button>
          <button type="button" autoFocus onClick={onClose} className="min-h-[44px] rounded-xl bg-sky-500 px-4 text-sm font-bold">Fertig</button></div>
        <div className="grid gap-4 sm:grid-cols-2">
          <section className="min-w-0"><h3 className="mb-2 text-sm font-bold text-slate-300">Bei dir</h3><div className="grid grid-cols-1 gap-1.5">{u.hier.w.map((k, i) => waffe(k, i, true))}{boeller(u.hier.f, true)}{!hier && leer('Du hast nichts zum Einladen dabei.')}</div></section>
          <section className="min-w-0"><h3 className="mb-2 text-sm font-bold text-slate-300">{u.regal ? 'Im Regal' : 'Im Auto'}</h3><div className="grid grid-cols-1 gap-1.5">{u.drin?.w.map((q, i) => waffe(q.k, i, false))}{u.drin && boeller(u.drin.f, false)}{!u.drin ? leer('Der Kofferraum geht auf …') : !drin && leer(u.regal ? 'Das Regal ist leer. Tippe links auf etwas, um es zu verstecken.' : 'Der Kofferraum ist leer. Tippe links auf etwas, um es einzuladen.')}{!u.fremd && u.drin && zahl(u.drin.f) > 0 && <button type="button" onClick={onKiste} className="min-h-[48px] rounded-xl bg-rose-600 px-3 text-sm font-bold">Feuerwerk als Kiste neben das Auto stellen</button>}</div></section>
        </div>
      </div>
    </div>
  )
}
