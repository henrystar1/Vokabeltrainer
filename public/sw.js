/* Service Worker: zeigt Push-Nachrichten an (auch bei geschlossener App) und öffnet beim Tippen die richtige Seite. */
/* Beim Installieren die Startseite samt Skripten, Styles und Schriften vorab speichern, damit die App sofort auch ohne Netz startet. */
self.addEventListener('install', (e) => {
  self.skipWaiting()
  e.waitUntil(caches.open('vt-shell-v2').then(async (ch) => {
    try {
      const res = await fetch(self.registration.scope, { cache: 'reload' })
      if (!res.ok) return
      await ch.put(self.registration.scope, res.clone())
      const html = await res.text()
      const urls = new Set()
      for (const m of html.matchAll(/(?:src|href)="([^"#?]+\.(?:js|css|woff2?|png|svg|webmanifest|ico))"/g)) urls.add(new URL(m[1], self.registration.scope).href)
      await Promise.all([...urls].map((u) => ch.add(u).catch(() => undefined)))
    } catch { /* ohne Netz beim Installieren: später beim normalen Aufruf */ }
  }))
})
self.addEventListener('activate', (e) => e.waitUntil(self.clients.claim()))

self.addEventListener('push', (event) => {
  let d = {}
  try { d = event.data ? event.data.json() : {} } catch { d = { title: 'Vokabeltrainer', body: event.data ? event.data.text() : '' } }
  if (typeof d.body === 'string' && d.body.startsWith('📞')) { event.waitUntil(klingeln(d)); return }
  const title = d.title || 'Vokabeltrainer'
  event.waitUntil(
    self.registration.showNotification(title, {
      body: d.body || '',
      tag: d.tag || 'vokabeltrainer',
      renotify: true,
      icon: 'icon-192.png',
      badge: 'icon-192.png',
      data: { url: d.url || '/' },
    }),
  )
})

/* Anruf vom Admin: Die Mitteilung kommt mehrmals hintereinander, damit das Gerät eine Weile klingelt. Ist die App schon offen, reicht einmal: dort klingelt sie selbst. */
async function klingeln(d) {
  const wer = String(d.title || '').replace(/^Nachricht von /, '') || 'Jemand', text = d.body.replace(/^📞\s*/, '').replace(/\s*\((?:Ruf|Anruf) \d+\)$/, '')
  const zeig = () => self.registration.showNotification(`📞 ${wer} ruft dich an`, { body: text === 'Anruf' ? 'Tippe hier, um ranzugehen.' : `${text} Tippe hier, um ranzugehen.`, tag: 'ruf', renotify: true, requireInteraction: true, vibrate: [400, 200, 400, 200, 400], icon: 'icon-192.png', badge: 'icon-192.png', data: { url: '/anrufen' } })
  await zeig()
  for (let i = 0; i < 5; i++) {
    await new Promise((ok) => setTimeout(ok, 4500))
    const offen = await self.clients.matchAll({ type: 'window', includeUncontrolled: true }); if (offen.some((c) => c.visibilityState === 'visible')) return
    // weggewischt oder angetippt: aufhören
    const da = await self.registration.getNotifications({ tag: 'ruf' }).catch(() => [1]); if (!da.length) return
    await zeig()
  }
}

self.addEventListener('notificationclick', (event) => {
  event.notification.close()
  const rel = (event.notification.data && event.notification.data.url) || '/'
  const target = new URL(rel.replace(/^\//, ''), self.registration.scope).href
  event.waitUntil(
    self.clients.matchAll({ type: 'window', includeUncontrolled: true }).then((list) => {
      for (const c of list) {
        if (c.url.startsWith(self.registration.scope) && 'focus' in c) {
          c.focus()
          if ('navigate' in c) return c.navigate(target)
          return undefined
        }
      }
      return self.clients.openWindow(target)
    }),
  )
})

/* Offline-Hülle: die App (Seiten, Skripte, Bilder, Schriften) wird zwischengespeichert, damit sie ohne Internet startet. Daten (Supabase) laufen nie über den Cache. */
const SHELL = 'vt-shell-v2'
self.addEventListener('activate', (e) => e.waitUntil(caches.keys().then((ks) => Promise.all(ks.filter((k) => k.startsWith('vt-shell-') && k !== SHELL).map((k) => caches.delete(k))))))
self.addEventListener('fetch', (event) => {
  const req = event.request
  if (req.method !== 'GET') return
  const url = new URL(req.url)
  if (url.origin !== self.location.origin) return
  // Fragen nach der neuesten Version gehen immer direkt ans Netz
  if (req.cache === 'no-store' || req.cache === 'reload' || url.pathname.endsWith('/version.json')) return
  if (req.mode === 'navigate') {
    // Seite: erst Netz (immer die neueste Version), ohne Netz die gemerkte Startseite
    event.respondWith(fetch(req, { cache: 'no-cache' }).then((res) => { const c = res.clone(); void caches.open(SHELL).then((ch) => ch.put(self.registration.scope, c)); return res }).catch(() => caches.match(self.registration.scope).then((r) => r || caches.match(req)).then((r) => r || new Response('Offline', { status: 503 }))))
    return
  }
  // Dateien: aus dem Cache, im Hintergrund erneuern
  event.respondWith(caches.open(SHELL).then((ch) => ch.match(req).then((hit) => {
    const net = fetch(req).then((res) => { if (res.ok) void ch.put(req, res.clone()); return res }).catch(() => hit || new Response('', { status: 504 }))
    return hit || net
  })))
})
