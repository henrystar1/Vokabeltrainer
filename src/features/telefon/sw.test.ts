import { describe, expect, it } from 'vitest'
import quelle from '../../../public/sw.js?raw'

type H = (e: Record<string, unknown>) => void
function starte(fenster: Array<{ url: string }>) {
  const h: Record<string, H[]> = {}, post: unknown[] = [], auf: string[] = []; let fokus = 0
  const clients = fenster.map((f) => ({ ...f, postMessage: (d: unknown) => post.push(d), focus: () => { fokus++ } }))
  const self = { addEventListener: (k: string, f: H) => { (h[k] ??= []).push(f) }, registration: { scope: 'https://x.de/app/' }, location: { origin: 'https://x.de' }, skipWaiting: () => 0, clients: { matchAll: async () => clients, openWindow: async (u: string) => { auf.push(u) }, claim: () => 0 } }
  new Function('self', 'caches', quelle)(self, {})
  const klick = async (action: string, still = false) => { const w: Promise<unknown>[] = []; for (const f of h.notificationclick) f({ action, notification: { close: () => 0, data: { url: '/anrufen', ruf: 1, still } }, waitUntil: (p: Promise<unknown>) => w.push(p) }); await Promise.all(w) }
  return { post, auf, klick, fokus: () => fokus, frag: () => { for (const f of h.message) f({ data: { t: 'ruf?' }, source: { postMessage: (d: unknown) => post.push(d) } }) } }
}
describe('Anruf-Mitteilung', () => {
  it('Seite offen und Mikrofon erlaubt: annehmen, ohne sie nach vorn zu holen', async () => { const s = starte([{ url: 'https://x.de/app/lernen' }]); await s.klick('ran', true); expect(s.post).toEqual([{ t: 'ruf', a: 'ran' }]); expect(s.fokus()).toBe(0); expect(s.auf).toEqual([]) })
  it('ablehnen sagt nur der offenen Seite Bescheid', async () => { const s = starte([{ url: 'https://x.de/app/' }]); await s.klick('ab'); expect(s.post).toEqual([{ t: 'ruf', a: 'ab' }]); expect(s.fokus()).toBe(0) })
  it('Seite zu: öffnet das Telefon, das dann genau einmal annehmen darf; ohne Tipp nie', async () => { const s = starte([]); s.frag(); expect(s.post).toEqual([]); await s.klick('ran'); expect(s.auf).toEqual(['https://x.de/app/anrufen']); s.frag(); s.frag(); expect(s.post).toEqual([{ t: 'ruf', a: 'ran' }]) })
})
