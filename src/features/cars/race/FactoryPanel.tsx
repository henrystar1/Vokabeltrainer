import { KEEP_MAX, PRODUCTS, STATION_NAME, type ProductId } from './factory'

/** Auftragspult der Fabrik: Was soll gebaut werden? */
export function FactoryPanel({ have, onPick, onClose }: { have: Partial<Record<ProductId, number>>; onPick: (p: ProductId) => void; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Fabrik" onClick={onClose}>
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-300/40 bg-slate-900/95 p-4 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between"><h2 className="text-lg font-black">Fabrik: Was baust du?</h2><button type="button" onClick={onClose} aria-label="Schließen" className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 text-xl">✕</button></div>
        <p className="mb-3 text-sm text-slate-300">Bring das Teil von Maschine zu Maschine und drück G, wenn der Zeiger im grünen Feld ist. Machst du keinen Fehler, bekommst du bei Werkzeug und Koffern zwei Stück.</p>
        <ul className="space-y-2">
          {PRODUCTS.map((p) => {
            const max = p.id === 'autoteil' ? 0 : p.id === 'koffer' ? 5 : KEEP_MAX, n = have[p.id] ?? 0, full = max > 0 && n >= max
            return (
              <li key={p.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5">
                <span className="text-3xl" aria-hidden>{p.icon}</span>
                <div className="min-w-0 flex-1"><p className="font-bold">{p.name}{max > 0 && <span className="ml-2 text-xs font-normal text-slate-300">{n} von {max} dabei</span>}</p><p className="text-xs text-slate-300">{p.text}</p><p className="text-xs text-amber-200">{p.steps.map((s) => STATION_NAME[s]).join(' → ')}</p></div>
                <button type="button" disabled={full} onClick={() => onPick(p.id)} className="min-h-[44px] shrink-0 rounded-lg bg-amber-300 px-3 text-sm font-bold text-slate-950 disabled:opacity-40">{full ? 'Voll' : 'Bauen'}</button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}
