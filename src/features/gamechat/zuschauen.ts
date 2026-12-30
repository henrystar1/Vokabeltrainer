import type { DataConnection, MediaConnection, Peer } from 'peerjs'
import { adminSendMessage, deleteMyMessages, getUnreadRaw } from '../../services/koins'
import { Fern, lies, type Ein, type FernZiel } from './fern'
import { fingerAus } from './funk'

/** Der Admin schaut jemandem in der Stadt zu: Das 3D-Bild kommt als Video, Knöpfe und Fenster kommen als Abbild der Seite.
 *  Sicherheit: Nur ein echter Admin kann über die Datenbank eine Nachricht mit Kennung, Fingerabdruck und Losung schicken (`admin_send_message`).
 *  Erst wenn das Gerät diese Nachricht dort findet, zeigt es seinen Bildschirm, und zwar nur dem Gerät mit genau diesem Schlüssel. Wer zugeschaut bekommt, sieht das. */
export const MARKE = /\[zs:(vz[a-z0-9]{12,40}):([0-9a-f:]{95}):([a-z0-9]{12,40})\]/
export const istZuschau = (s: unknown): boolean => typeof s === 'string' && MARKE.test(s)
export interface Abbild { w: number; h: number; /** Lage des 3D-Bilds */ v: [number, number, number, number] | null; html: string; k: string; s: string; t: string }
type Senden = (to: string, p: Record<string, unknown>) => boolean
const zufall = (n: number): string => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('')

async function geraet(id: string): Promise<{ p: Peer; fp: string }> {
  const { Peer: P, util } = await import('peerjs'), dev = import.meta.env.DEV ? (window as unknown as { __peerOpts?: { config?: object } }).__peerOpts : undefined
  const cert = await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' } as EcKeyGenParams), fp = cert.getFingerprints().find((f) => f.algorithm === 'sha-256')?.value?.toLowerCase() ?? ''
  const p = new P(id, { debug: 0, ...dev, config: { ...util.defaultConfig, ...dev?.config, certificates: [cert] } })
  try { await new Promise<void>((ok, no) => { const t = window.setTimeout(() => no(new Error('Zeit')), 10000); p.on('open', () => { window.clearTimeout(t); ok() }); p.on('error', (e) => { window.clearTimeout(t); no(e) }) }) } catch (e) { p.destroy(); throw e }
  return { p, fp }
}

// ── Abbild der Seite ──
/** Macht aus der Seite ein Abbild ohne Skripte, Eingaben und private Nachrichten (`data-privat`) */
export function abbild(haupt: HTMLCanvasElement | null, doc: Document = document): Abbild {
  const body = doc.body, kopie = body.cloneNode(true) as HTMLElement, orig = body.querySelectorAll('canvas'), neu = kopie.querySelectorAll('canvas')
  orig.forEach((c, i) => {
    const z = neu[i]; if (!z) return
    if (c === haupt) { z.setAttribute('data-haupt', ''); for (let e: HTMLElement | null = z; e && e !== kopie; e = e.parentElement) { e.style.background = 'transparent' } return }
    const img = doc.createElement('img'); img.className = c.className; img.style.cssText = c.style.cssText; const b = c.getBoundingClientRect(); if (!img.style.width) img.style.width = `${Math.round(b.width)}px`; if (!img.style.height) img.style.height = `${Math.round(b.height)}px`
    if (b.width > 4 && b.height > 4) try { const k = Math.min(1, 480 / Math.max(c.width, c.height, 1)), q = doc.createElement('canvas'); q.width = Math.max(1, Math.round(c.width * k)); q.height = Math.max(1, Math.round(c.height * k)); q.getContext('2d')!.drawImage(c, 0, 0, q.width, q.height); img.src = q.toDataURL('image/webp', 0.6) } catch { /* fremdes Bild: bleibt leer */ }
    z.replaceWith(img)
  })
  if (haupt) hinterDemSpiel(haupt, body, kopie)
  for (const e of kopie.querySelectorAll('.zuschau')) e.remove()
  for (const e of kopie.querySelectorAll('[data-privat]')) e.textContent = 'Privat'
  saeubern(kopie)
  const v = haupt?.isConnected ? haupt.getBoundingClientRect() : null, h = doc.documentElement
  return { w: window.innerWidth, h: window.innerHeight, v: v ? [v.x, v.y, v.width, v.height].map(Math.round) as Abbild['v'] : null, html: kopie.innerHTML, k: h.className, s: h.getAttribute('style') ?? '', t: h.getAttribute('data-theme') ?? '' }
}
/** Das Spiel liegt wie ein Deckel über der Vokabelseite. Im Abbild ist es durchsichtig, damit das Video durchscheint; also muss alles, was dahinter liegt, unsichtbar werden. Fenster und Meldungen darüber bleiben. */
function hinterDemSpiel(haupt: HTMLElement, body: HTMLElement, kopie: HTMLElement): void {
  const weg: HTMLElement[] = []; for (let e: HTMLElement | null = haupt; e && e !== body; e = e.parentElement) weg.unshift(e)
  const deckel = weg.findIndex((e) => getComputedStyle(e).position === 'fixed'); if (deckel < 0) return
  const z = (e: Element): number => Number(getComputedStyle(e).zIndex) || 0, hoehe = z(weg[deckel]), schwebt = (e: Element): boolean => getComputedStyle(e).position === 'fixed' && z(e) >= hoehe
  let o: Element = body, k: Element = kopie
  for (let i = 0; i <= deckel; i++) {
    const nr = [...o.children].indexOf(weg[i]); if (nr < 0) return
    ;[...o.children].forEach((c, j) => {
      const q = k.children[j] as HTMLElement | undefined; if (j === nr || !q?.style || schwebt(c)) return
      q.style.setProperty('visibility', 'hidden', 'important')
      const innen = c.querySelectorAll('.fixed,[role=dialog],[role=alertdialog]'), neu = q.querySelectorAll<HTMLElement>('.fixed,[role=dialog],[role=alertdialog]'); innen.forEach((x, n) => { if (neu[n] && schwebt(x)) neu[n].style.setProperty('visibility', 'visible', 'important') })
    })
    const n = k.children[nr]; if (!n) return; o = weg[i]; k = n
  }
}
/** Nichts Ausführbares und keine Eingaben: gilt beim Senden und noch einmal beim Empfangen */
export function saeubern(w: ParentNode): void {
  for (const e of w.querySelectorAll('script,iframe,object,embed,link,meta,base,noscript,video,audio,template')) e.remove()
  for (const e of w.querySelectorAll('input,textarea,select')) { e.removeAttribute('value'); if (e.tagName === 'TEXTAREA') e.textContent = '' }
  for (const e of w.querySelectorAll('*')) for (const a of [...e.attributes]) if (/^on|^srcdoc$|^formaction$|^action$|^autofocus$/i.test(a.name) || (/^(href|src|xlink:href)$/i.test(a.name) && /^\s*(javascript|vbscript|data:text)/i.test(a.value))) e.removeAttribute(a.name)
}

// ── Der Admin ──
export class Zuschauer {
  ziel: { u: string; name: string } | null = null
  phase: 'aus' | 'ruft' | 'laeuft' | 'fehler' = 'aus'
  text = ''
  bild: Abbild | null = null
  video: MediaStream | null = null
  version = 0
  /** steuert der Admin gerade mit? */
  steuert = false
  private p: Peer | null = null
  private leitung: DataConnection | null = null
  private post: Ein[] = []
  private postUhr = 0
  private lauf = 0
  private uhr = 0
  private subs = new Set<() => void>()
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = (): number => this.version
  private bump(): void { this.version++; for (const f of [...this.subs]) f() }
  private aus(phase: 'aus' | 'fehler', text = ''): void { this.lauf++; window.clearInterval(this.uhr); const p = this.p; this.p = null; try { p?.destroy() } catch { /* egal */ } this.leitung = null; this.steuert = false; this.post = []; this.phase = phase; this.text = text; this.bild = null; this.video = null; if (phase === 'aus') this.ziel = null; this.bump() }
  stop(): void { if (this.phase !== 'aus') { if (this.steuert) this.sende(['aus'], true); this.aus('aus') } }
  steuern(an: boolean): void { if (this.steuert === an || (an && this.phase !== 'laeuft')) return; if (!an) this.sende(['aus'], true); this.steuert = an; this.bump() }
  /** Eingaben 30-mal je Sekunde gebündelt schicken; Mausbewegungen werden zusammengezählt */
  sende(q: Ein, sofort = false): void {
    if (!this.steuert || !this.leitung) return; const l = this.post.at(-1)
    if (q[0] === 'm' && l?.[0] === 'm') { l[1] += q[1]; l[2] += q[2] } else if (q[0] === 'p' && q[1] === 'm' && l?.[0] === 'p' && l[1] === 'm' && l[4] === q[4]) { l[2] = q[2]; l[3] = q[3] } else this.post.push([...q] as Ein)
    const raus = () => { window.clearTimeout(this.postUhr); this.postUhr = 0; const e = this.post; this.post = []; if (e.length && this.leitung?.open) void this.leitung.send({ e }) }
    if (sofort) raus(); else this.postUhr ||= window.setTimeout(raus, 33)
  }
  async start(u: string, name: string, me: string, send: Senden): Promise<void> {
    this.aus('aus'); const lauf = this.lauf; this.ziel = { u, name }; this.phase = 'ruft'; this.bump()
    try {
      const id = `vz${zufall(24)}`, los = zufall(24), { p, fp } = await geraet(id); if (lauf !== this.lauf) { p.destroy(); return }
      if (fp.length !== 95) throw new Error('Schlüssel'); this.p = p
      let gehoert = Date.now()
      p.on('connection', (c: DataConnection) => { if (this.p !== p || (c.metadata as { los?: unknown } | undefined)?.los !== los) { c.close(); return } this.leitung = c
        c.on('data', (x) => { gehoert = Date.now(); const q = x as Partial<Abbild> & { ende?: number }; if (this.p !== p || !q || typeof q !== 'object') return; if (typeof q.html !== 'string' || q.html.length > 4_000_000 || !(Number(q.w) > 50) || !(Number(q.h) > 50)) return; const s = (v: unknown) => (typeof v === 'string' ? v.slice(0, 2000) : ''); this.bild = { w: Math.min(6000, Number(q.w)), h: Math.min(6000, Number(q.h)), v: Array.isArray(q.v) && q.v.length === 4 && q.v.every((n) => Number.isFinite(n)) ? q.v : null, html: q.html, k: s(q.k), s: s(q.s), t: s(q.t) }; this.phase = 'laeuft'; this.bump() })
        const puls = window.setInterval(() => { if (this.p !== p) window.clearInterval(puls); else if (c.open) void c.send({ i: 1 }) }, 3000); c.on('close', () => { if (this.p === p) this.aus('fehler', `${name} ist nicht mehr da.`) }) })
      p.on('call', (c: MediaConnection) => { if (this.p !== p || (c.metadata as { los?: unknown } | undefined)?.los !== los) { c.close(); return } c.on('stream', (st) => { if (this.p === p) { this.video = st; this.bump() } }); c.answer() })
      await adminSendMessage(u, `Der Admin schaut dir gerade in der Stadt zu. [zs:${id}:${fp}:${los}]`); if (lauf !== this.lauf) return
      const ruf = () => send(u, { u: me, to: u }); ruf(); const seit = Date.now(); gehoert = seit
      this.uhr = window.setInterval(() => { if (this.phase === 'ruft') { if (Date.now() - seit > 25000) this.aus('fehler', `${name} antwortet nicht. Vielleicht läuft dort noch eine alte Version, dann hilft neu laden.`); else ruf() } else if (Date.now() - gehoert > 15000) this.aus('fehler', `Die Verbindung zu ${name} ist weg.`) }, 4000)
    } catch { if (lauf === this.lauf) this.aus('fehler', 'Zuschauen klappt gerade nicht. Vielleicht sperrt das WLAN die Verbindung.') }
  }
}
export const zuschauer = new Zuschauer()

// ── Das Gerät, dem zugeschaut wird ──
export class Gezeigt {
  an = false
  onAn: (an: boolean, steuert?: boolean) => void = () => undefined
  /** womit der Admin eingreifen kann (setzt das Spiel) */
  ziel: Omit<FernZiel, 'canvas'> | null = null
  private p: Peer | null = null
  private zuletzt = -1e9
  private stopp = () => undefined as void
  constructor(private lese: typeof getUnreadRaw = getUnreadRaw, private loesche: typeof deleteMyMessages = deleteMyMessages) {}
  stop(): void { this.stopp(); this.stopp = () => undefined; const p = this.p; this.p = null; try { p?.destroy() } catch { /* egal */ } if (this.an) { this.an = false; this.onAn(false) } }
  /** Jemand behauptet, zuschauen zu dürfen: nur die Datenbank entscheidet */
  async ruf(canvas: () => HTMLCanvasElement | null): Promise<void> {
    if (performance.now() - this.zuletzt < 3500) return; this.zuletzt = performance.now()
    try {
      const l = (await this.lese()).filter((m) => istZuschau(m.body)); if (!l.length) return; void this.loesche(l.map((m) => m.id)).catch(() => undefined)
      const m = l.sort((a, b) => Date.parse(b.created_at) - Date.parse(a.created_at))[0] // ohne Altersprüfung: Die Uhr des Geräts kann falsch gehen, und eine alte Losung führt nur zu einer Kennung, die es nicht mehr gibt
      const [, id, fp, los] = MARKE.exec(m.body)!; this.stop(); const { p } = await geraet(`vg${zufall(24)}`); this.p = p
      const d = p.connect(id, { reliable: true, metadata: { los } }), passt = (c: { peerConnection?: RTCPeerConnection }) => fingerAus(c.peerConnection?.remoteDescription?.sdp) === fp; let gehoert = Date.now(), letzte = '', ruf: MediaConnection | null = null, film: MediaStream | null = null, quelle: HTMLCanvasElement | null = null, takt = 0, sagt = false
      const fern = this.ziel ? new Fern({ ...this.ziel, canvas }) : null, melde = () => { const s = !!fern?.zuletzt && performance.now() - fern.zuletzt < 60000; if (s !== sagt && this.an) { sagt = s; this.onAn(true, s) } }
      const uhr = window.setInterval(() => { if (this.p !== p) { window.clearInterval(uhr); return } if (Date.now() - gehoert > 14000) { this.stop(); return } if (!this.an || !d.open) return; melde(); if (++takt % 2 && !sagt) return
        const c = canvas(); if (c && c !== quelle && typeof c.captureStream === 'function') { quelle = c; film?.getTracks().forEach((t) => t.stop()); ruf?.close(); film = c.captureStream(20); film.getTracks().forEach((t) => { t.enabled = false }); const f = film; ruf = p.call(id, f, { metadata: { los } }); const r = ruf, bis = window.setInterval(() => { const pc = r.peerConnection; if (this.p !== p || !pc) { window.clearInterval(bis); return } if (!pc.remoteDescription) return; window.clearInterval(bis); if (!passt(r)) { this.stop(); return } f.getTracks().forEach((t) => { t.enabled = true }); for (const s of pc.getSenders()) { const q = s.getParameters(); if (s.track?.kind !== 'video' || !q.encodings?.length) continue; q.encodings[0].maxBitrate = 1_400_000; q.encodings[0].scaleResolutionDownBy = Math.max(1, Math.max(c.width, c.height) / 1280); void s.setParameters(q).catch(() => undefined) } }, 120) }
        if ((d.dataChannel?.bufferedAmount ?? 0) > 400_000) return
        const a = abbild(c), k = a.html + a.w + a.h; if (k === letzte) { void d.send({ i: 1 }); return } letzte = k; void d.send(a) }, 450)
      this.stopp = () => { window.clearInterval(uhr); fern?.stop(); film?.getTracks().forEach((t) => t.stop()) }
      d.on('open', () => { if (this.p !== p) return; if (!passt(d)) { this.stop(); return } gehoert = Date.now(); this.an = true; this.onAn(true) }); d.on('data', (x) => { gehoert = Date.now(); if (this.p !== p || !this.an || !fern) return; const l = lies(x); if (l.length) { fern.tu(l); melde() } }); d.on('close', () => { if (this.p === p) this.stop() }); d.on('error', () => { if (this.p === p) this.stop() })
    } catch { this.stop() }
  }
}
