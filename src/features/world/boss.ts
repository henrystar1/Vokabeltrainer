import type { Question } from '../learning/questions'
import type { PoolVocab } from '../../types'
import { shuffle } from '../learning/random'

/** Regeln für den Boss-Kampf: reine Logik, testbar. */
export interface Boss { name: string; kind: 'schleim' | 'auge' | 'robo' | 'geist' | 'drache'; a: string; b: string }
export const BOSSES: readonly Boss[] = [
  { name: 'Glibber-Gustav', kind: 'schleim', a: '#4ade80', b: '#15803d' }, { name: 'Glotz', kind: 'auge', a: '#c084fc', b: '#6b21a8' }, { name: 'Schrott-3000', kind: 'robo', a: '#94a3b8', b: '#334155' },
  { name: 'Gähnigespenst', kind: 'geist', a: '#bae6fd', b: '#0369a1' }, { name: 'Funkenschnauz', kind: 'drache', a: '#fb923c', b: '#b91c1c' },
]
/** Schaden: je länger die Serie, desto wuchtiger die Zahl (nur Anzeige, der Balken folgt den Fragen) */
export const hitPower = (combo: number): number => 100 + Math.min(9, combo) * 35
export const comboText = (combo: number): string => (combo >= 10 ? 'UNAUFHALTSAM!' : combo >= 7 ? 'WAHNSINN!' : combo >= 5 ? 'STARK!' : combo >= 3 ? 'SERIE!' : '')
/** 3 Sterne ab 95 %, 2 ab 75 %, sonst 1 */
export const starsFor = (right: number, total: number): 1 | 2 | 3 => { const p = total ? right / total : 0; return p >= 0.95 ? 3 : p >= 0.75 ? 2 : 1 }
/** Drei falsche Antworten aus denselben Vokabeln; weniger als zwei Möglichkeiten = null (dann wird getippt) */
export function optionsFor(q: Question, pool: readonly PoolVocab[], rng: () => number = Math.random): string[] | null {
  const ok = new Set(q.accepted.map((x) => x.toLowerCase())), wrong = new Map<string, string>()
  for (const v of shuffle(pool, rng)) { if (v.vocabulary_id === q.vocabularyId) continue; const t = q.direction === 'forward' ? v.translations[0] : v.german; if (t && !ok.has(t.toLowerCase())) wrong.set(t.toLowerCase(), t); if (wrong.size >= 3) break }
  return wrong.size < 1 ? null : shuffle([q.accepted[0], ...wrong.values()], rng)
}
