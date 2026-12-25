import { QUESTS } from './quests'
export interface QuestUi { id: string; title: string; icon: string; text: string; step: number; steps: number; left: number | null; dist: number | null }

/** Auftragsliste von Toni (Taste J oder am Treffpunkt) */
export function QuestPanel({ active, done, online, onStart, onStop, onClose, onDaily }: { onDaily: () => void; active: string | null; done: Record<string, number>; online: boolean; onStart: (id: string) => void; onStop: () => void; onClose: () => void }) {
  return (
    <div className="absolute inset-0 z-50 grid place-items-center bg-black/50 p-3" role="dialog" aria-modal="true" aria-label="Aufträge" onClick={onClose}>
      <div className="max-h-full w-full max-w-lg overflow-y-auto rounded-2xl border border-amber-300/40 bg-slate-900/95 p-4 text-white shadow-2xl" onClick={(e) => e.stopPropagation()}>
        <div className="mb-1 flex items-center justify-between"><h2 className="text-lg font-black">Aufträge von Toni</h2><button type="button" onClick={onClose} aria-label="Schließen" className="min-h-[44px] min-w-[44px] rounded-lg bg-white/10 text-lg">✕</button></div>
        <p className="mb-3 text-sm text-slate-300">Erledige einen Auftrag und bekomme Coins. Die gelbe Markierung zeigt dir den Weg.</p>
        <button type="button" onClick={onDaily} className="mb-3 min-h-[48px] w-full rounded-xl bg-gradient-to-r from-yellow-300 to-orange-500 px-4 text-left font-black text-slate-950">🎯 Tagesquests vom Vokabeltrainer</button>
        <ul className="space-y-2">
          {QUESTS.map((q) => {
            const on = active === q.id, off = !!q.online && !online
            return (
              <li key={q.id} className={`flex items-center gap-3 rounded-xl border p-2.5 ${on ? 'border-amber-300 bg-amber-500/20' : 'border-white/10 bg-white/5'}`}>
                <span className="text-3xl" aria-hidden>{q.icon}</span>
                <div className="min-w-0 flex-1">
                  <p className="font-bold">{q.title} <span className="text-xs text-amber-300" aria-label={`Schwierigkeit ${q.level} von 3`}>{'★'.repeat(q.level)}</span>{done[q.id] ? <span className="ml-1 text-xs font-semibold text-emerald-300">✓ {done[q.id]}×</span> : null}</p>
                  <p className="text-xs text-slate-300">{q.text}{off ? ' (nur im Online-Spiel)' : ''}</p>
                </div>
                <button type="button" disabled={off} onClick={() => (on ? onStop() : onStart(q.id))} className={`min-h-[44px] shrink-0 rounded-lg px-3 text-sm font-bold disabled:opacity-40 ${on ? 'bg-rose-600' : 'bg-amber-400 text-slate-950'}`}>{on ? 'Abbrechen' : 'Starten'}</button>
              </li>
            )
          })}
        </ul>
      </div>
    </div>
  )
}

/** Laufender Auftrag: Ziel, Entfernung und Restzeit */
export function QuestHud({ q }: { q: QuestUi }) {
  return (
    <div className="pointer-events-none w-56 rounded-xl border-l-4 border-amber-300 bg-black/60 px-3 py-2 text-white" role="status">
      <p className="text-xs font-bold text-amber-300">{q.icon} {q.title} · {q.step}/{q.steps}</p>
      <p className="text-sm font-semibold leading-tight">{q.text}</p>
      {(q.dist !== null || q.left !== null) && <p className="mt-0.5 text-xs tabular-nums text-slate-200">{q.dist !== null ? `${q.dist} m` : ''}{q.dist !== null && q.left !== null ? ' · ' : ''}{q.left !== null ? <span className={q.left < 20 ? 'font-bold text-rose-300' : ''}>{Math.floor(q.left / 60)}:{String(q.left % 60).padStart(2, '0')}</span> : null}</p>}
    </div>
  )
}
