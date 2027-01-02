import { gameChat } from '../gamechat/store'

/** Klingel-Mitteilung mit „Annehmen“ und „Ablehnen“, wenn die Website offen, aber nicht im Vordergrund ist. Die Knöpfe bedient der Service Worker (public/sw.js). */
const reg = async (): Promise<ServiceWorkerRegistration | undefined> => (typeof navigator !== 'undefined' && 'serviceWorker' in navigator ? navigator.serviceWorker.getRegistration() : undefined)
/** Darf ich ohne Nachfrage ans Mikrofon? Im Hintergrund kann der Browser nicht fragen */
export async function mikroFrei(): Promise<boolean> { try { return (await navigator.permissions.query({ name: 'microphone' as PermissionName })).state === 'granted' } catch { return false } }
export async function zeigeRuf(name: string): Promise<void> {
  try {
    if (!('Notification' in window) || Notification.permission !== 'granted') return; const r = await reg(); if (!r) { const n = new Notification(`📞 ${name} ruft dich an`, { body: 'Tippe hier, um ranzugehen.', tag: 'ruf' }); n.onclick = () => { window.focus(); n.close() }; return }
    await r.showNotification(`📞 ${name} ruft dich an`, { body: 'Annehmen, ohne die Website zu öffnen.', tag: 'ruf', renotify: true, requireInteraction: true, vibrate: [400, 200, 400], icon: 'icon-192.png', badge: 'icon-192.png', data: { url: '/anrufen', ruf: 1, still: await mikroFrei() }, actions: [{ action: 'ran', title: '📞 Annehmen' }, { action: 'ab', title: 'Ablehnen' }] } as NotificationOptions)
  } catch { /* ohne Mitteilung */ }
}
export async function rufMeldungWeg(): Promise<void> { try { for (const n of (await (await reg())?.getNotifications({ tag: 'ruf' })) ?? []) n.close() } catch { /* egal */ } }

/** Auf „Annehmen“ getippt, bevor das Klingeln hier ankam: So lange (ms) wird der nächste Anruf gleich angenommen */
const WARTE = 45_000
let ranBis = 0
export const sollRan = (): boolean => Date.now() < ranBis
export function annehmen(): void { ranBis = 0; void gameChat.accept(true); void rufMeldungWeg() }
/** Nachrichten vom Service Worker. Nur er weiß, ob wirklich auf die Mitteilung getippt wurde; ein Link allein nimmt nie ab */
export function hoereAufKnoepfe(): () => void {
  if (typeof navigator === 'undefined' || !('serviceWorker' in navigator)) return () => undefined
  const f = (e: MessageEvent) => { const d = e.data as { t?: unknown; a?: unknown } | null; if (d?.t !== 'ruf') return; const k = gameChat.call?.phase === 'klingelt'; if (d.a === 'ran') { if (k) annehmen(); else if (!gameChat.call) ranBis = Date.now() + WARTE } else if (d.a === 'ab' && k) gameChat.decline() }
  navigator.serviceWorker.addEventListener('message', f); void navigator.serviceWorker.ready.then((r) => r.active?.postMessage({ t: 'ruf?' })).catch(() => undefined)
  return () => navigator.serviceWorker.removeEventListener('message', f)
}
