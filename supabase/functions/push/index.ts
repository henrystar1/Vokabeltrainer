// @ts-nocheck – läuft in Deno (Supabase), nicht im Vite-Build.
// Edge Function „push“: verschickt eine Web-Push-Nachricht an alle Geräte einer Person.
// Aufgerufen von der Datenbank (pg_net) mit dem Header x-push-secret. Das Kennwort dafür erzeugt die Datenbank selbst, hier wird es nur nachgelesen. Einrichten: in der App unter Verwaltung → Mitteilungen.
// „Verify JWT“ muss bei dieser Function AUS sein.
import webpush from 'npm:web-push@3.6.7'
import { createClient } from 'npm:@supabase/supabase-js@2'
import { createECDH } from 'node:crypto'
import { Buffer } from 'node:buffer'

const VERSION = 4
const env = (k) => (Deno.env.get(k) ?? '').trim().replace(/^(["'])(.*)\1$/, '$2')
const json = (body, status = 200) => new Response(JSON.stringify(body), { status, headers: { 'Content-Type': 'application/json' } })

/** Zugang zur Datenbank: neuer Secret Key, sonst der alte service_role-Key. Beide stellt Supabase bereit. */
function dbKey() {
  try { const k = JSON.parse(env('SUPABASE_SECRET_KEYS') || '{}'); const v = k.default ?? Object.values(k)[0]; if (typeof v === 'string' && v) return v } catch { /* alter Schlüssel */ }
  return env('SUPABASE_SERVICE_ROLE_KEY')
}
/** Gehören die beiden VAPID-Schlüssel zusammen? Nur mit Buffer rechnen: Das ältere Deno bei Supabase kennt hier keine Texte mit 'base64url'. */
function paar(pub, priv) {
  try { const e = createECDH('prime256v1'); e.setPrivateKey(Buffer.from(priv, 'base64url')); return Buffer.from(e.getPublicKey()).equals(Buffer.from(pub, 'base64url')) } catch (e) { console.error('Schlüsselprüfung', e); return Buffer.from(priv, 'base64url').length === 32 }
}

Deno.serve(async (req) => {
  if (req.method !== 'POST') return json({ ok: false, message: 'POST nötig' }, 405)
  const kennwort = req.headers.get('x-push-secret') ?? ''
  if (!kennwort) return json({ ok: false, message: 'Kennwort fehlt' }, 401)
  const db = createClient(env('SUPABASE_URL'), dbKey(), { auth: { persistSession: false } })
  const { data: soll, error: dbFehler } = await db.from('push_config').select('value').eq('key', 'secret').maybeSingle()
  if (dbFehler) return json({ ok: false, message: `Datenbank: ${dbFehler.message}` }, 500)
  if (!soll?.value || kennwort !== soll.value.trim()) return json({ ok: false, message: 'Kennwort falsch' }, 401)

  const pub = env('VAPID_PUBLIC_KEY'), priv = env('VAPID_PRIVATE_KEY'), mail = env('VAPID_SUBJECT')
  const fehlt = [['VAPID_PUBLIC_KEY', pub], ['VAPID_PRIVATE_KEY', priv], ['VAPID_SUBJECT', mail]].filter(([, v]) => !v).map(([k]) => k)
  if (fehlt.length) return json({ ok: false, message: `Secret fehlt: ${fehlt.join(', ')}` }, 500)
  if (!/^https:/.test(mail) && !/[^\s:]@[^\s]+\.[^\s]/.test(mail)) return json({ ok: false, message: 'Secret fehlt: VAPID_SUBJECT (hier muss deine E-Mail stehen)' }, 500)
  const subject = /^(mailto:|https:)/.test(mail) ? mail : `mailto:${mail}`
  if (!paar(pub, priv)) return json({ ok: false, message: 'VAPID_PUBLIC_KEY und VAPID_PRIVATE_KEY gehören nicht zusammen' }, 500)
  try { webpush.setVapidDetails(subject, pub, priv) } catch (e) { return json({ ok: false, message: `VAPID: ${e.message}` }, 500) }

  let msg
  try { msg = await req.json() } catch { return json({ ok: false, message: 'Ungültige Anfrage' }, 400) }

  // Prüfung aus der Verwaltung: nichts senden, nur sagen, ob alles da ist
  if (msg.check) {
    const { error } = await db.from('push_subscriptions').select('id').limit(1)
    return error ? json({ ok: false, message: `Datenbank: ${error.message}` }, 500) : json({ ok: true, version: VERSION, public_key: pub })
  }
  if (!msg.user_id || !msg.title) return json({ ok: false, message: 'user_id und title nötig' }, 400)

  const { data: subs, error } = await db.from('push_subscriptions').select('id, endpoint, p256dh, auth').eq('user_id', msg.user_id)
  if (error) return json({ ok: false, message: `Datenbank: ${error.message}` }, 500)
  const payload = JSON.stringify({ title: msg.title, body: msg.body ?? '', url: msg.url ?? '/', tag: msg.tag ?? 'vokabeltrainer' })
  const gut = [], tot = [], fehler = []
  await Promise.all((subs ?? []).map(async (s) => {
    try {
      await webpush.sendNotification({ endpoint: s.endpoint, keys: { p256dh: s.p256dh, auth: s.auth } }, payload, { TTL: 3600, urgency: 'high', timeout: 6000 })
      gut.push(s.id)
    } catch (e) {
      if (e.statusCode === 404 || e.statusCode === 410) tot.push(s.id)
      else fehler.push(`${e.statusCode ?? ''} ${String(e.body || e.message || '').slice(0, 120)}`.trim())
    }
  }))
  if (tot.length) await db.from('push_subscriptions').delete().in('id', tot)
  if (gut.length) await db.from('push_subscriptions').update({ last_ok_at: new Date().toISOString() }).in('id', gut)
  return json({ ok: fehler.length === 0, sent: gut.length, removed: tot.length, errors: fehler.slice(0, 3) })
})
