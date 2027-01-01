import { describe, expect, it } from 'vitest'
import { gleicherSchluessel, urlBase64ToBytes } from '../../services/push'
import { antwortText, geraetName, neueSchluessel, projektKennung, secretsText, sendeText } from './pruefung'
const a = (code: number, b: unknown, neu?: boolean) => ({ code, text: typeof b === 'string' ? b : JSON.stringify(b), fehler: null, neu })
describe('Push-Prüfung', () => {
  it('nennt zu jeder Antwort den richtigen nächsten Schritt', () => {
    expect(antwortText(a(200, { ok: true }, true)).ok).toBe(true)
    expect(antwortText(a(401, { ok: false, message: 'Nicht erlaubt' })).text).toContain('PUSH_SECRET')
    expect(antwortText(a(401, { code: 401, message: 'Missing authorization header' })).text).toContain('Verify JWT')
    expect(antwortText(a(404, { code: 'NOT_FOUND' })).text).toContain('gibt es')
    expect(antwortText(a(500, { ok: false, message: 'Secret fehlt: VAPID_SUBJECT' })).text).toContain('VAPID_SUBJECT')
    expect(antwortText(a(400, { ok: false, message: 'user_id und title nötig' })).text).toContain('alte Function')
    expect(antwortText(a(502, '<html>')).ok).toBe(false); expect(antwortText(null).text).toContain('Keine Antwort')
  })
  it('Protokoll', () => { expect(sendeText('gesendet', a(200, { ok: true, sent: 2 })).text).toBe('an 2 Geräte zugestellt'); expect(sendeText('gesendet', a(200, { ok: true, sent: 0 })).ok).toBe(false); expect(sendeText('kein pg_net', null).ok).toBe(false); expect(sendeText('gesendet', null).ok).toBeNull() })
  it('erzeugt passende Schlüssel und erkennt alte', async () => {
    const k = await neueSchluessel(), m = await neueSchluessel(), b = urlBase64ToBytes(k.pub)
    expect(b.length).toBe(65); expect(b[0]).toBe(4); expect(urlBase64ToBytes(k.priv).length).toBe(32); expect(k.secret.length).toBeGreaterThanOrEqual(40)
    expect(gleicherSchluessel(b.buffer as ArrayBuffer, k.pub)).toBe(true); expect(gleicherSchluessel(b.buffer as ArrayBuffer, m.pub)).toBe(false)
    expect(secretsText(k, 'a@b.de').split('\n')).toHaveLength(4)
  })
  it('Namen und Projekt', () => { expect(geraetName('Mozilla/5.0 (iPad; CPU OS 17_0) AppleWebKit/605 Safari/604')).toBe('iPad · Safari'); expect(projektKennung('https://abcdefghijklmnopqrst.supabase.co')).toBe('abcdefghijklmnopqrst'); expect(projektKennung('https://x.de')).toBeNull() })
})
