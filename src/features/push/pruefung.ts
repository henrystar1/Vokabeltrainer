import type { PushAntwort } from '../../services/push'

/** Was die Edge Function geantwortet hat, in einem Satz mit dem nächsten Schritt */
export function antwortText(a: PushAntwort | null): { ok: boolean; text: string } {
  const nein = (text: string) => ({ ok: false, text })
  if (!a) return nein('Keine Antwort nach 14 Sekunden. Versuch es gleich noch einmal. Bleibt es so, schalte in Supabase unter Database → Extensions pg_net aus und wieder an.')
  if (a.fehler) return nein(`Die Function war nicht erreichbar (${a.fehler}). Stimmt die Adresse?`)
  let b: { ok?: boolean; message?: string; msg?: string; code?: unknown } = {}
  try { b = JSON.parse(a.text ?? '') as typeof b } catch { /* kein JSON */ }
  const m = b.message ?? b.msg ?? ''
  if (a.code === 200 && b.ok) return { ok: true, text: a.neu ? 'Alles eingerichtet. Der neue Schlüssel ist übernommen, die Geräte melden sich beim nächsten Öffnen der App neu an.' : 'Alles eingerichtet, die Function antwortet richtig.' }
  if (a.code === 404) return nein('Die Function „push“ gibt es in diesem Projekt noch nicht. Lege sie an (Schritt 2), der Name muss genau push sein.')
  if ((a.code === 401 && m === 'Nicht erlaubt') || m === 'Secret fehlt: PUSH_SECRET') return nein('In Supabase läuft noch der alte Code. Füge ihn aus Schritt 2 neu ein und veröffentliche ihn.')
  if (a.code === 401 && m.startsWith('Kennwort')) return nein('Die Function gehört zu einem anderen Supabase-Projekt als diese Seite. Lege sie in diesem Projekt an (Schritt 2).')
  if (a.code === 401) return nein('„Verify JWT“ ist bei der Function noch an. Schalte es in Supabase unter Edge Functions → push → Settings aus.')
  if (m.startsWith('Secret fehlt')) return nein(`In Supabase fehlt noch etwas. ${m}.`)
  if (a.code === 400 && m.startsWith('user_id')) return nein('In Supabase läuft noch die alte Function. Füge den Code aus Schritt 2 neu ein und veröffentliche ihn.')
  if (a.code === 503 || a.code === 546) return nein('Die Function startet nicht. Füge den Code aus Schritt 2 noch einmal vollständig ein.')
  return nein(`Die Function meldet einen Fehler (${a.code ?? '?'}${m ? `: ${m}` : ''}).`)
}

/** Kurzer Stand einer Sendung fürs Protokoll */
export function sendeText(status: string, a: PushAntwort | null | undefined): { ok: boolean | null; text: string } {
  if (status !== 'gesendet') return { ok: false, text: status }
  if (!a) return { ok: null, text: 'abgeschickt' }
  if (a.fehler) return { ok: false, text: a.fehler }
  let b: { ok?: boolean; sent?: number; errors?: string[]; message?: string } = {}
  try { b = JSON.parse(a.text ?? '') as typeof b } catch { /* kein JSON */ }
  if (a.code !== 200) return { ok: false, text: `Fehler ${a.code ?? '?'}${b.message ? `: ${b.message}` : ''}` }
  const n = b.sent ?? 0
  if (b.errors?.length) return { ok: false, text: `${n} zugestellt, Fehler: ${b.errors[0]}` }
  return n ? { ok: true, text: `an ${n} ${n === 1 ? 'Gerät' : 'Geräte'} zugestellt` } : { ok: false, text: 'kein Gerät erreicht' }
}

/** „iPad · Safari“ aus der Browser-Kennung */
export function geraetName(ua: string): string {
  const g = /iPad/.test(ua) ? 'iPad' : /iPhone/.test(ua) ? 'iPhone' : /Android/.test(ua) ? 'Android' : /Windows/.test(ua) ? 'Windows' : /CrOS/.test(ua) ? 'Chromebook' : /Macintosh/.test(ua) ? 'Mac oder iPad' : /Linux/.test(ua) ? 'Linux' : 'Gerät'
  const b = /Edg/.test(ua) ? 'Edge' : /Firefox|FxiOS/.test(ua) ? 'Firefox' : /Chrome|CriOS/.test(ua) ? 'Chrome' : /Safari|AppleWebKit/.test(ua) ? 'Safari' : ''
  return b ? `${g} · ${b}` : g
}

const b64 = (a: Uint8Array): string => btoa(String.fromCharCode(...a)).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '')
/** Neue Schlüssel, erzeugt auf diesem Gerät */
export async function neueSchluessel(): Promise<{ pub: string; priv: string }> {
  const k = await crypto.subtle.generateKey({ name: 'ECDSA', namedCurve: 'P-256' }, true, ['sign', 'verify'])
  const pub = b64(new Uint8Array(await crypto.subtle.exportKey('raw', k.publicKey))), priv = (await crypto.subtle.exportKey('jwk', k.privateKey)).d ?? ''
  return { pub, priv }
}
export const secretsText = (k: { pub: string; priv: string }, mail: string): string =>
  `VAPID_PUBLIC_KEY=${k.pub}\nVAPID_PRIVATE_KEY=${k.priv}\nVAPID_SUBJECT=mailto:${mail.trim() || 'DEINE-EMAIL'}`
/** Kennung des Projekts aus der Adresse, für Links ins Supabase-Dashboard */
export const projektKennung = (url: string): string | null => /^https:\/\/([a-z0-9]{20})\.supabase\.co/.exec(url)?.[1] ?? null
