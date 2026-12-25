import { PLANS, type PlanId } from './casino'

/** Plantisch beim Hehler: Wie geht es ins Casino? */
export function CasinoPanel({ onPick, onClose }: { onPick: (p: PlanId) => void; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Casino-Raub" onClick={onClose}>
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-300/40 bg-slate-900/95 p-4 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between"><h2 className="text-lg font-black">🎰 Der große Casino-Raub</h2><button type="button" onClick={onClose} aria-label="Schließen" className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 text-xl">✕</button></div>
        <p className="mb-3 text-sm text-slate-300">Rudi: „Rein, an Wachen und Lasern vorbei, dem Chef die Schlüsselkarte abnehmen, Tresor knacken, einpacken. Den Hubschrauber schicke ich erst, wenn ihr mit der Beute auf dem Hof steht. Haltet durch, bis er landet!“ Nimm am besten eine Waffe mit. Jeder kann bis zu 3000 Coins holen. Wer mitmachen will, stellt sich neben dich an den Tisch (bis zu 4 Leute).</p>
        <ul className="space-y-2">
          {PLANS.map((p) => (
            <li key={p.id} className="flex items-center gap-3 rounded-xl border border-white/10 bg-white/5 p-2.5">
              <span className="text-3xl" aria-hidden>{p.icon}</span>
              <div className="min-w-0 flex-1"><p className="font-bold">{p.name}</p><p className="text-xs text-slate-300">{p.text}</p></div>
              <button type="button" onClick={() => onPick(p.id)} className="min-h-[44px] shrink-0 rounded-lg bg-amber-300 px-3 text-sm font-bold text-slate-950">Los</button>
            </li>
          ))}
        </ul>
      </div>
    </div>
  )
}
