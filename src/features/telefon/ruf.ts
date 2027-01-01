import { adminSendMessage, getUnreadRaw, markMessagesRead, verborgeneRufe } from '../../services/koins'
import { rpc } from '../../services/rpc'
import { errorMessage } from '../../lib/errors'
import { gameChat } from '../gamechat/store'
import { verlaufDazu } from './kontaktListe'

/** Anruf vom Admin: klingelt auch bei Leuten, die Anrufe ausgeschaltet haben, und schickt eine Mitteilung ans Gerät, wenn die Website zu ist.
 *  Der Anruf wird zusätzlich als Nachricht in der Datenbank abgelegt. Nur Admins können das, deshalb kann ihn niemand fälschen: Das angerufene Gerät prüft die Nummer dort nach. */
export const STUFEN = [
  { kurz: 'Normal', lang: 'Anruf', satz: 'ruft dich an' },
  { kurz: 'Wichtig', lang: 'Wichtiger Anruf', satz: 'Das Gespräch ist wichtig.' },
  { kurz: 'Sehr wichtig', lang: 'Sehr wichtiger Anruf', satz: 'Das Gespräch ist sehr wichtig. Bitte geh ran!' },
  { kurz: 'Dringend', lang: 'Dringender Anruf', satz: 'Es ist dringend. Bitte geh sofort ran!' },
] as const
export const stufe = (w: unknown): number => (typeof w === 'number' && Number.isInteger(w) && w >= 0 && w < STUFEN.length ? w : 0)
export const rufText = (w: number, nr: string): string => `📞 ${STUFEN[w].lang}${w ? `: ${STUFEN[w].satz}` : ''} (Ruf ${nr})`
/** Nummer des Rufs aus der Nachricht, sonst null */
export const rufNr = (body: string): string | null => (body.startsWith('📞') ? /\((?:Ruf|Anruf) (\d{4,8})\)$/.exec(body.trim())?.[1] ?? null : null)
/** Nur Admins können „(Ruf …)“ schreiben; „(Anruf …)“ kommt von normalen Leuten (Migration 0146) */
export const vomAdmin = (body: string): boolean => rufNr(body) !== null && !/\(Anruf \d+\)$/.test(body.trim())
export const neueNr = (): string => String(100000 + Math.floor(Math.random() * 900000))

export interface PushLage { url: boolean; public_key: boolean; secret: boolean; log: Array<{ title: string; status: string; name: string | null }> }
const pushLage = () => rpc<PushLage>('admin_push_overview')
/** Kam die Mitteilung bis zum Gerät los? `vor` = Protokoll vor dem Anruf */
export function pushErgebnis(l: PushLage, name: string): string {
  if (!l.url || !l.public_key || !l.secret) return 'Mitteilungen sind in Supabase nicht eingerichtet. Es klingelt nur, wenn die Website offen ist.'
  const e = l.log.slice(0, 6).find((q) => q.name === name && q.title.startsWith('Nachricht'))
  return !e ? `${name} hat Mitteilungen auf keinem Gerät eingeschaltet. Es klingelt nur, wenn die Website offen ist.` : e.status === 'gesendet' ? `Mitteilung an das Gerät von ${name} ist raus.` : `Die Mitteilung ging nicht raus (${e.status}).`
}
let laeuft = false
/** Als Admin anrufen. `da` = hat die Website gerade offen */
export async function rufeAlsAdmin(p: { id: string; name: string; da: boolean }, w: number, mic: boolean, sag: (t: string) => void = () => undefined): Promise<void> {
  if (gameChat.call || laeuft) return; laeuft = true; const nr = neueNr()
  // Erst die Nachricht, dann klingeln: Das andere Gerät prüft die Nummer beim ersten Klingeln
  try { await adminSendMessage(p.id, rufText(w, nr)) } catch { sag('Der Anruf ließ sich nicht anmelden. Es klingelt nur, wenn die Person Anrufe an hat.'); void gameChat.ring(p.id, mic); return } finally { laeuft = false }
  void gameChat.ring(p.id, mic, { w, nr, name: p.name }); if (!p.da) window.setTimeout(() => void pushLage().then((l) => sag(pushErgebnis(l, p.name))).catch(() => undefined), 2500)
}

/** Anrufen, egal ob die Person gerade da ist. Wer die Website zu hat, bekommt eine Mitteilung. */
export async function rufeAn(k: { id: string; name: string; da: boolean; aus?: boolean }, w: number, mic: boolean, admin: boolean, sag: (t: string) => void): Promise<void> {
  if (gameChat.call || laeuft) return; verlaufDazu({ id: k.id, name: k.name, at: Date.now(), art: 'raus' })
  if (admin && (w > 0 || k.aus || !k.da)) return rufeAlsAdmin(k, w, mic, sag)
  if (k.da) { void gameChat.ring(k.id, mic); return }
  laeuft = true; const nr = neueNr()
  try { await rpc<void>('ruf_anmelden', { p_user: k.id, p_nr: nr }) } catch (e) { const t = errorMessage(e); sag(t.includes('Datenbankfunktion fehlt') ? 'Leute anrufen, die nicht da sind, geht noch nicht. Der Admin muss erst das SQL 0146 ausführen.' : t); return } finally { laeuft = false }
  void gameChat.ring(k.id, mic, { w: 0, nr, name: k.name })
}

const geprueft = new Map<string, { id: string; name: string; admin: boolean }>(), offen = new Set<string>()
/** Angerufenes Gerät: Gibt es diesen Ruf wirklich? Liefert den Anrufer, null = nein, undefined = wird gerade noch geprüft. */
export async function pruefeRuf(nr: unknown): Promise<{ name: string; admin: boolean } | null | undefined> {
  if (typeof nr !== 'string' || !/^\d{4,8}$/.test(nr)) return null; const da = geprueft.get(nr); if (da) return da; if (offen.has(nr)) return undefined
  offen.add(nr); try { const m = (await getUnreadRaw()).find((q) => rufNr(q.body) === nr); if (!m) return null; const q = { id: m.id, name: m.from_name, admin: vomAdmin(m.body) }; geprueft.set(nr, q); verborgeneRufe.add(m.id); return q } catch { return null } finally { offen.delete(nr) }
}
/** Angenommen oder abgelehnt: Die Nachricht hat sich erledigt. Verpasste Anrufe bleiben als Nachricht stehen. */
export function rufErledigt(nr: string, verpasst: boolean): void { const q = geprueft.get(nr); if (!q) return; if (verpasst) verborgeneRufe.delete(q.id); else void markMessagesRead([q.id]).catch(() => undefined) }
