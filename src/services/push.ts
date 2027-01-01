import { rpc } from './rpc'

/** Web Push: Geräte anmelden, damit Nachrichten auch bei geschlossener App ankommen (z. B. iPad). */

export interface PushStatus { configured: boolean; public_key: string | null; devices: number }
export const getPushStatus = () => rpc<PushStatus>('push_status')
export const pushTest = () => rpc<boolean>('push_test')
const pushSubscribeRpc = (endpoint: string, p256dh: string, auth: string, ua: string) =>
  rpc<void>('push_subscribe', { p_endpoint: endpoint, p_p256dh: p256dh, p_auth: auth, p_ua: ua })
const pushUnsubscribeRpc = (endpoint: string | null) => rpc<void>('push_unsubscribe', { p_endpoint: endpoint })

/** VAPID-Schlüssel (URL-sicheres Base64) → Bytes für die Push-Anmeldung. */
export function urlBase64ToBytes(b64: string): Uint8Array {
  const pad = '='.repeat((4 - (b64.length % 4)) % 4)
  const raw = atob((b64 + pad).replace(/-/g, '+').replace(/_/g, '/'))
  return Uint8Array.from(raw, (c) => c.charCodeAt(0))
}

export type PushSupport = 'ok' | 'no-sw' | 'no-push' | 'ios-install'

/** Kann dieses Gerät Push? Auf dem iPad geht es nur, wenn die App zum Home-Bildschirm hinzugefügt wurde (iOS ab 16.4). */
export function pushSupport(): PushSupport {
  if (typeof window === 'undefined' || !('serviceWorker' in navigator)) return 'no-sw'
  const ios = /iPad|iPhone|iPod/.test(navigator.userAgent) || (navigator.platform === 'MacIntel' && navigator.maxTouchPoints > 1)
  const standalone = window.matchMedia('(display-mode: standalone)').matches || (navigator as unknown as { standalone?: boolean }).standalone === true
  if (ios && !standalone) return 'ios-install'
  if (!('PushManager' in window) || !('Notification' in window)) return 'no-push'
  return 'ok'
}

export async function currentSubscription(): Promise<PushSubscription | null> {
  if (pushSupport() !== 'ok') return null
  const reg = await navigator.serviceWorker.getRegistration()
  return (await reg?.pushManager.getSubscription()) ?? null
}

/** Gehört die Anmeldung zu diesem Schlüssel? Nach einem Serverwechsel gibt es neue Schlüssel, alte Anmeldungen bekommen dann nichts mehr. */
export function gleicherSchluessel(alt: ArrayBuffer | null | undefined, publicKey: string): boolean {
  if (!alt) return true // Browser verrät es nicht
  const a = new Uint8Array(alt), b = urlBase64ToBytes(publicKey)
  return a.length === b.length && a.every((x, i) => x === b[i])
}

/** Ist dieses Gerät wirklich angemeldet: im Browser, mit dem richtigen Schlüssel und auf dem Server? */
export async function geraetAngemeldet(publicKey: string | null): Promise<boolean> {
  const sub = await currentSubscription()
  if (!sub || (publicKey && !gleicherSchluessel(sub.options?.applicationServerKey, publicKey))) return false
  try { return await rpc<boolean>('push_known', { p_endpoint: sub.endpoint }) } catch { return true } // SQL 0144 fehlt noch oder kein Netz
}

/** Fragt nach Erlaubnis (muss durch einen Klick ausgelöst werden), meldet das Gerät an und speichert es. */
export async function enablePush(publicKey: string): Promise<void> {
  const perm = await Notification.requestPermission()
  if (perm !== 'granted') throw new Error('Die Erlaubnis für Mitteilungen wurde nicht erteilt. Du kannst sie in den Einstellungen von iPadOS/Browser ändern.')
  const reg = (await navigator.serviceWorker.getRegistration()) ?? (await navigator.serviceWorker.ready)
  let sub = await reg.pushManager.getSubscription()
  if (sub && !gleicherSchluessel(sub.options?.applicationServerKey, publicKey)) { await sub.unsubscribe().catch(() => false); sub = null }
  if (!sub) {
    sub = await reg.pushManager.subscribe({ userVisibleOnly: true, applicationServerKey: urlBase64ToBytes(publicKey) as BufferSource })
  }
  const json = sub.toJSON()
  const p256dh = json.keys?.p256dh
  const auth = json.keys?.auth
  if (!json.endpoint || !p256dh || !auth) throw new Error('Das Gerät hat keine gültige Push-Anmeldung geliefert.')
  await pushSubscribeRpc(json.endpoint, p256dh, auth, navigator.userAgent.slice(0, 180))
  merkeAus(false)
}

const AUS = 'vt-push-aus'
/** Hat jemand Mitteilungen auf diesem Gerät bewusst ausgeschaltet? Dann nicht von selbst wieder anmelden. */
export const pushAus = (): boolean => { try { return localStorage.getItem(AUS) === '1' } catch { return false } }
const merkeAus = (an: boolean) => { try { if (an) localStorage.setItem(AUS, '1'); else localStorage.removeItem(AUS) } catch { /* egal */ } }

export async function disablePush(): Promise<void> {
  merkeAus(true)
  const sub = await currentSubscription()
  if (sub) {
    const endpoint = sub.endpoint
    await sub.unsubscribe().catch(() => false)
    await pushUnsubscribeRpc(endpoint)
  } else {
    await pushUnsubscribeRpc(null)
  }
}

/* ---- Verwaltung ---- */
export interface PushAntwort { code: number | null; text: string | null; fehler: string | null; neu?: boolean }
export interface PushGeraet { id: string; user_id: string; name: string | null; ua: string; seit: string; ok: string | null }
export interface PushUebersicht { url: boolean; public_key: boolean; secret: boolean; pg_net: boolean; adresse?: string | null; sqlNeu?: boolean; devices: number; users: number; geraete?: PushGeraet[]; log: Array<{ title: string; status: string; created_at: string; name: string | null; antwort?: PushAntwort | null }> }
/** Dazu: Ist das neueste SQL schon gelaufen? */
export const adminPushOverview = async (): Promise<PushUebersicht> => { const [l, stand] = await Promise.all([rpc<PushUebersicht>('admin_push_overview'), rpc<number>('push_stand').catch(() => 0)]); return { ...l, sqlNeu: stand >= 2 } }
export const adminPushTest = (user: string) => rpc<boolean>('admin_push_test', { p_user: user })
export const adminPushRemove = (id: string) => rpc<void>('admin_push_remove', { p_id: id })
/** Fragt über die Datenbank die Edge Function und wartet auf die Antwort (höchstens 14 s) */
export async function adminPushPruefen(url: string): Promise<PushAntwort | null> {
  const req = await rpc<number>('admin_push_start', { p_url: url })
  for (let i = 0; i < 14; i++) { await new Promise((ok) => setTimeout(ok, 1000)); const a = await rpc<PushAntwort | null>('admin_push_answer', { p_req: req }); if (a) return a }
  return null
}
