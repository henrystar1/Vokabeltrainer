import type { DataConnection, Peer } from 'peerjs'
import { ALL, gameChat, type ClipInfo } from './store'

/** Clip der letzten Minute: Das Gerät nimmt das Spielbild laufend klein auf und behält nur die letzte Zeit im Arbeitsspeicher.
 *  Verschickt wird direkt von Gerät zu Gerät (PeerJS); in der Datenbank landet nichts. Der Clip ist weg, wenn der Absender das Spiel schließt. */
export const CLIP_MAX = 45_000_000, STUECK = 60_000, HALB = 40
const TYPEN = ['video/mp4;codecs=avc1.42E01E,mp4a.40.2', 'video/mp4;codecs=avc1.42E01E', 'video/mp4', 'video/webm;codecs=vp8,opus', 'video/webm;codecs=vp8', 'video/webm']
export const videoArt = (s: unknown): 'video/mp4' | 'video/webm' | null => (typeof s === 'string' && s.startsWith('video/mp4') ? 'video/mp4' : typeof s === 'string' && s.startsWith('video/webm') ? 'video/webm' : null)
/** Welcher von zwei versetzt laufenden Rekordern hat mehr, aber nicht zu viel aufgenommen? */
export const aelterer = (l: ReadonlyArray<{ seit: number }>): number => l.reduce((b, q, i) => (b < 0 || q.seit < l[b].seit ? i : b), -1)
const zufall = (n: number): string => Array.from(crypto.getRandomValues(new Uint8Array(n)), (b) => (b % 36).toString(36)).join('')
const WAHL = 'vt-clip'

interface Band { r: MediaRecorder; teile: Blob[]; seit: number }
/** Laufende Aufnahme */
export class Mitschnitt {
  private bild = document.createElement('canvas'); private g = this.bild.getContext('2d', { alpha: false })!; private strom: MediaStream | null = null; private baender: Band[] = []; private zuletzt = 0; private uhr = 0; private typ = ''
  laeuft = false
  static geht(): boolean { return typeof MediaRecorder !== 'undefined' && typeof HTMLCanvasElement.prototype.captureStream === 'function' && TYPEN.some((t) => MediaRecorder.isTypeSupported(t)) }
  start(ton: MediaStreamTrack | null = null): void {
    if (this.laeuft || !Mitschnitt.geht()) return; this.typ = TYPEN.find((t) => MediaRecorder.isTypeSupported(t))!; this.bild.width = 960; this.bild.height = 540
    this.strom = this.bild.captureStream(20); if (ton) this.strom.addTrack(ton); this.laeuft = true; this.neu()
    // zwei Bänder, um 40 Sekunden versetzt: Eines davon reicht immer 40 bis 80 Sekunden zurück
    this.uhr = window.setInterval(() => { if (document.hidden) return; const t = performance.now(); if (this.baender.length < 2 && t - this.baender[0]?.seit > HALB * 1000) this.neu(); const i = this.baender.findIndex((b) => t - b.seit > HALB * 2000); if (i >= 0) { this.halt(this.baender[i]); this.baender.splice(i, 1); this.neu() } }, 1000)
  }
  private neu(): void {
    if (!this.strom) return
    try { const r = new MediaRecorder(this.strom, { mimeType: this.typ, videoBitsPerSecond: 1_500_000 }), b: Band = { r, teile: [], seit: performance.now() }; r.ondataavailable = (e) => { if (e.data.size) b.teile.push(e.data) }; r.start(2000); this.baender.push(b) } catch { this.stop() }
  }
  private halt(b: Band): Promise<Blob> { return new Promise((ok) => { const fertig = () => ok(new Blob(b.teile, { type: videoArt(this.typ) ?? 'video/webm' })); if (b.r.state === 'inactive') { fertig(); return } b.r.onstop = fertig; try { b.r.stop() } catch { fertig() } }) }
  /** Direkt nach dem Zeichnen aufrufen: übernimmt das Bild und schreibt unten Angaben zur Fehlersuche hinein */
  nimm(c: HTMLCanvasElement, now: number, zeile: () => string): void {
    if (!this.laeuft || now - this.zuletzt < 48) return; this.zuletzt = now; const { g } = this, W = 960, H = 540, k = Math.min(W / c.width, H / c.height), w = c.width * k, h = c.height * k
    if (w < W - 1 || h < H - 1) { g.fillStyle = '#000'; g.fillRect(0, 0, W, H) } g.drawImage(c, (W - w) / 2, (H - h) / 2, w, h); const t = zeile(); g.font = '600 15px system-ui, sans-serif'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, H - 24, g.measureText(t).width + 16, 24); g.fillStyle = '#fff'; g.fillText(t, 8, H - 7)
  }
  async hol(): Promise<{ blob: Blob; sek: number } | null> { const i = aelterer(this.baender); if (i < 0) return null; const b = this.baender[i], sek = Math.round((performance.now() - b.seit) / 1000); if (sek < 2) return null; this.baender.splice(i, 1); const blob = await this.halt(b); if (this.laeuft && !this.baender.length) this.neu(); return blob.size ? { blob, sek } : null }
  stop(): void { if (!this.laeuft) return; this.laeuft = false; window.clearInterval(this.uhr); for (const b of this.baender) void this.halt(b); this.baender = []; this.strom?.getTracks().forEach((t) => { if (t.kind === 'video') t.stop() }); this.strom = null }
}

export interface Offen { titel: string; blob: Blob | null; url: string; sek: number; /** 0–1 beim Laden */ da: number; fehler: string; /** eigener Clip, noch nicht verschickt */ neu: boolean; name: string }
/** Clips verschicken, holen und ansehen */
export class Clips {
  offen: Offen | null = null
  version = 0
  /** Aufnahme eingeschaltet? Am PC von Anfang an, am iPad erst nach dem Einschalten (kostet etwas Leistung) */
  an: boolean
  mitschnitt: Mitschnitt | null = null
  private subs = new Set<() => void>(); private eigene = new Map<string, Blob>(); private geladen = new Map<string, Blob>(); private p: Peer | null = null; private holt: Peer | null = null; private lauf = 0
  constructor() { let w: string | null = null; try { w = localStorage.getItem(WAHL) } catch { /* egal */ } this.an = w ? w === '1' : typeof matchMedia === 'function' && !matchMedia('(pointer: coarse)').matches }
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = (): number => this.version
  private bump(): void { this.version++; for (const f of [...this.subs]) f() }
  /** Tonspur des Spiels (setzt das Spiel) */
  ton: () => MediaStreamTrack | null = () => null
  setAn(v: boolean, merken = true): void { this.an = v; if (merken) try { localStorage.setItem(WAHL, v ? '1' : '0') } catch { /* egal */ } if (v) this.mitschnitt?.start(this.ton()); else this.mitschnitt?.stop(); this.bump() }
  zu(): void { this.lauf++; try { this.holt?.destroy() } catch { /* egal */ } this.holt = null; if (this.offen?.url) URL.revokeObjectURL(this.offen.url); this.offen = null; this.bump() }
  private zeig(o: Partial<Offen> & { titel: string }): void { this.zu(); const url = o.blob ? URL.createObjectURL(o.blob) : ''; this.offen = { blob: null, sek: 0, da: o.blob ? 1 : 0, fehler: '', neu: false, name: 'clip', ...o, url }; this.bump() }
  /** Letzte Minute festhalten und zeigen */
  async knipsen(): Promise<void> {
    if (!this.mitschnitt || !Mitschnitt.geht()) { this.zeig({ titel: 'Clip', fehler: 'Dieser Browser kann das Spiel nicht aufnehmen.' }); return }
    if (!this.an) { this.setAn(true); gameChat.banner({ icon: '🎬', title: 'Aufnahme läuft', text: 'Ab jetzt merkt sich das Spiel die letzte Minute. Tippe noch einmal auf Clip, um sie zu speichern.' }); return }
    const c = await this.mitschnitt.hol(); if (!c) { gameChat.banner({ icon: '🎬', title: 'Clip', text: 'Die Aufnahme hat gerade erst angefangen. Versuch es in ein paar Sekunden noch einmal.' }); return }
    const d = new Date(), z = (n: number) => String(n).padStart(2, '0'); this.zeig({ titel: 'Dein Clip', blob: c.blob, sek: c.sek, neu: true, name: `stadt-clip-${d.getFullYear()}-${z(d.getMonth() + 1)}-${z(d.getDate())}-${z(d.getHours())}${z(d.getMinutes())}` })
  }
  private async peer(id: string): Promise<Peer> {
    const { Peer: P } = await import('peerjs'), dev = import.meta.env.DEV ? (window as unknown as { __peerOpts?: object }).__peerOpts : undefined, p = new P(id, { debug: 0, ...dev })
    try { await new Promise<void>((ok, no) => { const t = window.setTimeout(() => no(new Error('Zeit')), 10000); p.on('open', () => { window.clearTimeout(t); ok() }); p.on('error', (e) => { window.clearTimeout(t); no(e) }) }) } catch (e) { p.destroy(); throw e } return p
  }
  /** Bereitstellen: Nur wer die Nachricht im Chat bekommen hat, kennt Kennung und Losung */
  private async bereit(): Promise<Peer> {
    if (this.p && !this.p.destroyed && this.p.open) return this.p; const p = await this.peer(`vc${zufall(24)}`); this.p = p
    p.on('connection', (c: DataConnection) => {
      const los = String((c.metadata as { los?: unknown } | undefined)?.los ?? ''), b = this.eigene.get(los); if (!b) { c.close(); return }
      c.on('open', () => void (async () => {
        for (let i = 0; i < b.size && c.open; i += STUECK) { const teil = await b.slice(i, i + STUECK).arrayBuffer(); while (c.open && ((c.dataChannel?.bufferedAmount ?? 0) > 1_000_000 || (c as unknown as { bufferSize?: number }).bufferSize)) await new Promise((f) => setTimeout(f, 30)); if (c.open) await c.send(teil) } if (c.open) await c.send({ ende: 1 })
      })().catch(() => c.close()))
    }); return p
  }
  async senden(chat = ALL): Promise<boolean> {
    const o = this.offen; if (!o?.blob || o.blob.size > CLIP_MAX) return false
    try {
      const p = await this.bereit(), los = zufall(24); this.eigene.set(los, o.blob); if (this.eigene.size > 4) this.eigene.delete(this.eigene.keys().next().value!)
      const ok = gameChat.sayClip(chat, { id: p.id, los, n: o.blob.size, s: o.sek, t: videoArt(o.blob.type) ?? 'video/webm' }); if (ok && this.offen === o) { this.offen = { ...o, neu: false }; this.bump() } return ok
    } catch { return false }
  }
  /** Clip aus dem Chat ansehen: vom Gerät des Absenders holen */
  async ansehen(i: ClipInfo, von: string): Promise<void> {
    const name = `stadt-clip-${von.replace(/[^\p{L}\p{N}]+/gu, '-').slice(0, 30) || 'clip'}`, da = this.eigene.get(i.los) ?? this.geladen.get(i.los); if (da) { this.zeig({ titel: `Clip von ${von}`, blob: da, sek: i.s, name }); return }
    this.zeig({ titel: `Clip von ${von}`, sek: i.s, name }); const lauf = this.lauf, weg = (t: string) => { if (this.lauf !== lauf || !this.offen || this.offen.blob) return; this.offen = { ...this.offen, fehler: t }; try { this.holt?.destroy() } catch { /* egal */ } this.holt = null; this.bump() }
    try {
      const p = await this.peer(`vh${zufall(24)}`); if (this.lauf !== lauf) { p.destroy(); return } this.holt = p; const c = p.connect(i.id, { reliable: true, metadata: { los: i.los } }), teile: ArrayBuffer[] = []; let n = 0, seit = Date.now(), malt = 0
      const uhr = window.setInterval(() => { if (this.lauf !== lauf || this.offen?.blob) window.clearInterval(uhr); else if (Date.now() - seit > 15000) { window.clearInterval(uhr); weg('Der Clip ist nicht mehr da. Wer ihn geschickt hat, muss noch in der Stadt sein.') } }, 1000)
      c.on('data', (x) => {
        if (this.lauf !== lauf || !this.offen) return; seit = Date.now()
        const a = x instanceof ArrayBuffer ? x : ArrayBuffer.isView(x) ? (x.buffer.slice(x.byteOffset, x.byteOffset + x.byteLength) as ArrayBuffer) : null
        if (a) { n += a.byteLength; if (n > Math.min(CLIP_MAX, i.n + 1000)) { weg('Der Clip ist zu groß.'); return } teile.push(a); if (Date.now() - malt > 200) { malt = Date.now(); this.offen = { ...this.offen, da: Math.min(0.99, n / i.n) }; this.bump() } return }
        if ((x as { ende?: unknown } | null)?.ende) { if (n !== i.n) { weg('Der Clip ist nicht ganz angekommen. Versuch es noch einmal.'); return } const b = new Blob(teile, { type: i.t }); this.geladen.set(i.los, b); if (this.geladen.size > 3) this.geladen.delete(this.geladen.keys().next().value!); this.zeig({ titel: `Clip von ${von}`, blob: b, sek: i.s, name }) }
      })
      p.on('error', () => weg('Der Clip ist nicht mehr da. Wer ihn geschickt hat, muss noch in der Stadt sein.')); c.on('error', () => weg('Der Clip konnte nicht geladen werden.')); c.on('close', () => { if (n < i.n) weg('Der Clip ist nicht mehr da. Wer ihn geschickt hat, muss noch in der Stadt sein.') })
    } catch { weg('Der Clip konnte nicht geladen werden. Vielleicht sperrt das WLAN die Verbindung.') }
  }
  /** Beim Verlassen der Stadt */
  ende(): void { this.mitschnitt?.stop(); this.mitschnitt = null; try { this.p?.destroy() } catch { /* egal */ } this.p = null; this.eigene.clear(); this.zu() }
}
export const clips = new Clips()
