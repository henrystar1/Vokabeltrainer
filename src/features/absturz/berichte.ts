import { listFeedback, setFeedbackStatus } from '../../services/koins'
import { formatDateTime } from '../../lib/format'
import type { FeedbackItem } from '../../types'

/** Absturzberichte liegen als Fehler-Meldung beim Feedback. */
export const LOHN = 50
export const istBericht = (f: Pick<FeedbackItem, 'message' | 'kind'>): boolean => f.kind === 'bug' && /^\[Absturzbericht\] .+\nUpdate \d+ · /.test(f.message)
export const titelVon = (m: string): string => m.split('\n')[0].replace('[Absturzbericht] ', '')
/** alle Berichte in einem Text, neueste zuerst */
export const sammelText = (l: readonly FeedbackItem[]): string => l.map((f) => `Von ${f.user_name ?? 'Unbekannt'}, eingegangen ${formatDateTime(f.created_at)}\n${f.message}`).join('\n\n--------\n\n')
/** offene Berichte (neu oder schon belohnt, aber noch nicht erledigt) */
export const offeneBerichte = async (): Promise<FeedbackItem[]> => (await listFeedback('all')).filter((f) => istBericht(f) && (f.status === 'new' || f.status === 'seen')).sort((a, b) => b.created_at.localeCompare(a.created_at))

let laeuft = false
/** Neue Berichte holen und die Absender belohnen. Belohnt wird nur, was noch „neu“ ist, also jeder Bericht einmal. */
export async function neueBerichte(): Promise<FeedbackItem[]> {
  if (laeuft) return []; laeuft = true
  try {
    const l = (await listFeedback('new')).filter(istBericht)
    for (const f of l) await setFeedbackStatus(f.id, 'seen', `Danke für den Bericht! Dafür bekommst du ${LOHN} Coins.`, LOHN).catch(() => undefined)
    return l.sort((a, b) => b.created_at.localeCompare(a.created_at))
  } finally { laeuft = false }
}
