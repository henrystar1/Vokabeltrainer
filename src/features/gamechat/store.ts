import { FOTO_ABSTAND, liesFoto } from './foto'
import type { Voice } from './voice'

/** Nachrichten und Anrufe zwischen Leuten, die gerade in der Stadt sind. Alles geht über dieselbe Leitung wie das Spiel (direkt von Gerät zu Gerät, sonst als Rundruf).
 *  Nichts davon landet in der Datenbank: Beim Neuladen der Seite ist der Verlauf weg. */
export const TEXT_MAX = 300, KEEP = 200, RING_MS = 30000, /** Admin-Anruf: Zeit, die Website erst zu öffnen */ LANG_MS = 90000, BANNER_MS = 5200
export const ALL = ''
/** Verweis auf einen Clip: Kennung und Losung des Geräts, das ihn bereithält */
export interface ClipInfo { id: string; los: string; n: number; s: number; t: 'video/mp4' | 'video/webm' }
export interface Line { clip?: ClipInfo; /** kleines JPEG */ foto?: string; id: number; /** Gespräch: '' = alle, sonst Kennung des anderen */ chat: string; u: string; name: string; text: string; at: number; me: boolean }
export interface Person { id: string; name: string; /** hat Anrufe ausgeschaltet (sieht nur der Admin) */ aus?: boolean }
export interface Banner { id: number; icon: string; title: string; text: string; /** Gespräch, das ein Tippen öffnet */ chat?: string; until: number }
export interface Call { u: string; name: string; phase: 'ruft' | 'klingelt' | 'verbindet' | 'laeuft'; /** Hört man mich? */ mic: boolean; /** Will der andere sprechen? */ voice: boolean; at: number; peer?: string; /** Anruf vom Admin: Wichtigkeit 0–3 und Nummer (telefon/ruf.ts) */ w?: number; nr?: string }
type Msg = Record<string, unknown>
export interface Net {
  me: string; name: string
  /** `to` = '' geht an alle */ send: (to: string, event: string, payload: Msg) => boolean
  people: () => Person[]
  sound?: (k: 'msg' | 'ring' | 'end', w?: number) => void
}
/** Text säubern: keine Steuerzeichen, keine Zeilenflut, höchstens TEXT_MAX Zeichen */
// eslint-disable-next-line no-control-regex
export const clean = (s: unknown): string => (typeof s === 'string' ? s.replace(/[\u0000-\u001f\u007f\u200b-\u200f\u202a-\u202e\u2066-\u2069]+/g, ' ').replace(/\s+/g, ' ').trim().slice(0, TEXT_MAX) : '')

/** Verweis eines anderen Geräts prüfen */
export function liesClip(x: unknown): ClipInfo | null { const c = x as Partial<ClipInfo> | null; if (!c || typeof c !== 'object' || typeof c.id !== 'string' || !/^vc[a-z0-9]{20,30}$/.test(c.id) || typeof c.los !== 'string' || !/^[a-z0-9]{20,30}$/.test(c.los) || (c.t !== 'video/mp4' && c.t !== 'video/webm') || !Number.isInteger(c.n) || c.n! < 1 || c.n! > 45_000_000 || !Number.isFinite(c.s)) return null; return { id: c.id, los: c.los, n: c.n!, s: Math.max(1, Math.min(300, Math.round(c.s!))), t: c.t } }
/** Letzter passender Eintrag (ältere iPads kennen findLast nicht) */
export function lastOf<T>(l: readonly T[], f: (x: T) => boolean): T | undefined { for (let i = l.length - 1; i >= 0; i--) if (f(l[i])) return l[i]; return undefined }

export class GameChat {
  lines: Line[] = []
  banners: Banner[] = []
  call: Call | null = null
  /** ungelesen je Gespräch */
  unread = new Map<string, number>()
  muted = new Set<string>()
  /** gerade offenes Gespräch (kein Banner, zählt als gelesen); null = keins */
  open: string | null = null
  /** wurde der letzte Anruf abgelehnt? */
  abgelehnt = false
  /** Hinweis zum letzten Anruf */
  note = ''
  version = 0
  private n = 0
  /** Leitung der Stadt */
  private net: Net | null = null
  /** Leitung der Website: alle, die die Seite offen haben (telefon/Telefon.tsx) */
  private basis: Net | null = null
  private subs = new Set<() => void>()
  private rate = new Map<string, number[]>()
  private ringAt = 0
  private klingAt = 0
  private voice: Voice | null = null
  constructor(private now: () => number = () => Date.now(), private makeVoice?: () => Promise<Voice>) {}

  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = (): number => this.version
  private bump(): void { this.version++; for (const f of [...this.subs]) f() }

  connect(net: Net | null): void { if (!net && this.call && !this.basisHat(this.call.u)) this.hangup(); this.net = net; if (net) this.name = net.name; this.bump() }
  connectBasis(net: Net | null): void { if (!net && !this.net) this.hangup(); this.basis = net; if (net && !this.net) this.name = net.name; this.bump() }
  /** Die Liste der Leute hat sich geändert */
  neueLeute(): void { this.bump() }
  private get akt(): Net | null { return this.net ?? this.basis }
  private basisHat(u: string): boolean { return !!this.basis?.people().some((p) => p.id === u) }
  /** Anrufe und Nachrichten an einen Menschen: am liebsten über die Website, die bleibt auch beim Verlassen der Stadt bestehen */
  private an(u: string, event: string, p: Msg): boolean { const n = this.basisHat(u) || (this.call?.nr && this.call.u === u && this.basis) ? this.basis : this.akt; return !!n?.send(u, event, p) || (n !== this.net && !!this.net?.send(u, event, p)) }
  get inStadt(): boolean { return !!this.net }
  private name = ''
  get online(): boolean { return !!this.akt }
  people(): Person[] { const a = this.net?.people() ?? [], b = this.basis?.people() ?? []; if (!b.length) return a; const da = new Set(a.map((p) => p.id)); return [...a, ...b.filter((p) => !da.has(p.id))].sort((x, y) => x.name.localeCompare(y.name)) }
  private nameOf(u: string): string { return this.people().find((p) => p.id === u)?.name ?? lastOf(this.lines, (l) => l.u === u)?.name ?? 'Spieler' }

  /** Uhr eines laufenden Anrufs weiterzeigen */
  beat(): void { this.bump() }

  // — Nachrichten —
  say(chat: string, raw: string): boolean {
    const text = clean(raw), n = this.akt; if (!text || !n || (!chat && !this.net)) return false
    const p = { u: n.me, to: chat, m: text }; if (!(chat ? this.an(chat, 'tx', p) : n.send('', 'tx', p))) return false
    this.push({ chat, u: n.me, name: this.name, text, me: true }); this.bump(); return true
  }
  /** Clip ankündigen: Durch die Leitung geht nur der Verweis, das Video holt sich der andere direkt */
  sayClip(chat: string, clip: ClipInfo): boolean {
    if (!this.net) return false; const text = `🎬 Clip (${clip.s} s)`; const p = { u: this.net.me, to: chat, m: text, c: clip }; if (!(chat ? this.an(chat, 'tx', p) : this.net.send(chat, 'tx', p))) return false
    this.push({ chat, u: this.net.me, name: this.name, text, me: true, clip }); this.bump(); return true
  }
  private fotoAt = -1e9
  /** Foto aus der Handykamera: Das kleine Bild geht direkt mit der Nachricht */
  sayFoto(chat: string, foto: string): 'ok' | 'warte' | 'fehler' {
    if (!this.net || !liesFoto(foto)) return 'fehler'; if (this.now() - this.fotoAt < FOTO_ABSTAND) return 'warte'
    const text = '📷 Foto', p = { u: this.net.me, to: chat, m: text, f: foto }; if (!this.net.send(chat, 'tx', p)) return 'fehler'
    this.fotoAt = this.now(); this.push({ chat, u: this.net.me, name: this.name, text, me: true, foto }); this.bump(); return 'ok'
  }
  private push(l: Omit<Line, 'id' | 'at'>): void { this.lines.push({ ...l, id: ++this.n, at: this.now() }); if (l.foto) { const m = this.lines.filter((x) => x.foto); if (m.length > 20) m[0].foto = undefined } if (this.lines.length > KEEP) this.lines.splice(0, this.lines.length - KEEP) }
  /** Höchstens 8 Nachrichten in 10 Sekunden je Absender */
  private flood(u: string): boolean { const t = this.now(), l = (this.rate.get(u) ?? []).filter((x) => t - x < 10000); this.rate.set(u, l); if (l.length >= 8) return true; l.push(t); return false }
  receive(event: string, p: Msg): void {
    const u = typeof p.u === 'string' ? p.u : '', to = typeof p.to === 'string' ? p.to : ''
    const n = this.akt; if (!n || !u || u === n.me || (to && to !== n.me) || (this.muted.has(u) && !(event === 'ca' && p.ok === true))) return
    if (event === 'ca') { this.onCall(u, p); return }
    const text = clean(p.m); if (!text || this.flood(u)) return
    const name = this.nameOf(u), chat = to ? u : ALL
    const clip = liesClip(p.c), foto = liesFoto(p.f); this.push({ chat, u, name, text, me: false, ...(clip ? { clip } : {}), ...(foto ? { foto } : {}) })
    if (this.open !== chat) { this.unread.set(chat, (this.unread.get(chat) ?? 0) + 1); this.banner({ icon: chat ? '💬' : '📢', title: chat ? name : `${name} an alle`, text, chat }) }
    n.sound?.('msg'); this.bump()
  }
  view(chat: string | null): void { this.open = chat; if (chat !== null) { this.unread.delete(chat); this.banners = this.banners.filter((b) => b.chat !== chat) } this.bump() }
  get unreadAll(): number { let k = 0; for (const v of this.unread.values()) k += v; return k }
  mute(u: string, on: boolean): void { if (on) { this.muted.add(u); if (this.call?.u === u) this.hangup() } else this.muted.delete(u); this.bump() }
  banner(b: Omit<Banner, 'id' | 'until'>): void { this.banners = [...this.banners.filter((x) => this.now() < x.until && !(x.title === b.title && x.text === b.text)), { ...b, id: ++this.n, until: this.now() + BANNER_MS }].slice(-3); this.bump() }
  closeBanner(id: number): void { this.banners = this.banners.filter((b) => b.id !== id); this.bump() }

  // — Anrufe —
  private signal(u: string, k: string, extra: Msg = {}): void { const n = this.akt; if (n) this.an(u, 'ca', { u: n.me, to: u, k, ...extra }) }
  private async startVoice(mic: boolean): Promise<Voice | null> {
    try {
      const v = await (this.makeVoice ? this.makeVoice() : import('./voice').then((m) => new m.Voice())); this.voice = v
      const got = await v.open(mic); if (this.voice !== v) { v.close(); return null }
      if (mic && !got && this.call) { this.call = { ...this.call, mic: false }; this.note = 'Kein Mikrofon erlaubt: Du hörst nur zu.' }
      v.onLive = () => { if (this.voice === v && this.call) { this.call = { ...this.call, phase: 'laeuft', at: this.now() }; this.bump() } }
      v.onEnd = () => { if (this.voice === v) this.finish('Verbindung beendet.') }
      return v
    } catch { return null }
  }
  /** `mic` = selbst sprechen; ohne hört man nur zu */
  async ring(u: string, mic: boolean, o?: { w: number; nr: string; name: string }): Promise<void> {
    if (!this.akt || this.call || !u) return
    const own: Call = { u, name: o?.name ?? this.nameOf(u), phase: 'ruft', mic, voice: false, at: this.now(), ...(o ? { w: o.w, nr: o.nr } : {}) }; this.call = own; this.note = ''; this.bump()
    const v = await this.startVoice(mic); if (this.call?.u !== u || this.call.phase !== 'ruft') { v?.close(); return }
    if (!v) { this.finish('Anrufen klappt gerade nicht.'); return }
    v.expect(u); this.ringAt = this.now(); this.call = { ...this.call, peer: v.id }; this.klingle(); this.bump()
  }
  private klingle(): void { const c = this.call; if (c) this.signal(c.u, 'ring', { p: c.peer, v: c.mic ? 1 : 0, ...(c.nr ? { w: c.w, nr: c.nr } : {}) }) }
  private onCall(u: string, p: Msg): void {
    const c = this.call, k = p.k
    if (k === 'ring') {
      const id = typeof p.p === 'string' && /^vt[a-z0-9]{8,40}$/.test(p.p) ? p.p : ''; if (!id) return
      if (c?.u === u && c.phase === 'klingelt') { this.klingAt = this.now(); return }
      if (c) { if (c.u !== u) this.signal(u, 'no', { b: 1 }); return }
      if (this.flood(u)) return
      const adm = p.ok === true && typeof p.nr === 'string'; this.call = { u, name: adm && typeof p.n === 'string' ? clean(p.n).slice(0, 24) || this.nameOf(u) : this.nameOf(u), phase: 'klingelt', mic: false, voice: p.v === 1, at: this.now(), peer: id, ...(adm ? { w: Math.max(0, Math.min(3, Math.floor(Number(p.w) || 0))), nr: p.nr as string } : {}) }; this.note = ''; this.abgelehnt = false; this.klingAt = this.ringAt = this.now(); this.akt?.sound?.('ring', this.call.w); this.bump(); return
    }
    if (!c || c.u !== u) return
    if (k === 'ok' && c.phase === 'ruft') { this.call = { ...c, phase: 'verbindet', voice: p.v === 1, at: this.now() }; this.bump() }
    else if (k === 'no') this.finish(p.b ? `${c.name} telefoniert gerade.` : `${c.name} geht nicht ran.`)
    else if (k === 'end') this.finish('Anruf beendet.')
  }
  async accept(mic: boolean): Promise<void> {
    const c = this.call; if (!c || c.phase !== 'klingelt' || !this.akt || !c.peer) return
    this.call = { ...c, phase: 'verbindet', mic, at: this.now() }; this.bump()
    const v = await this.startVoice(mic); if (this.call?.u !== c.u) { v?.close(); return }
    if (!v) { this.signal(c.u, 'end'); this.finish('Anrufen klappt gerade nicht.'); return }
    this.signal(c.u, 'ok', { v: this.call.mic ? 1 : 0 }); v.dial(c.peer, this.akt?.me ?? '')
  }
  decline(): void { if (this.call?.phase === 'klingelt') { this.abgelehnt = true; this.signal(this.call.u, 'no'); this.finish('') } }
  hangup(): void { if (!this.call) return; if (this.call.phase === 'klingelt') { this.decline(); return } this.signal(this.call.u, 'end'); this.finish('') }
  toggleMic(): void { if (!this.call || !this.voice?.hasMic) return; const mic = !this.call.mic; this.voice.setMic(mic); this.call = { ...this.call, mic }; this.bump() }
  private finish(note: string): void { const v = this.voice; this.voice = null; v?.close(); if (this.call) this.akt?.sound?.('end'); this.call = null; if (note) this.banner({ icon: '📞', title: 'Telefon', text: note }); this.bump() }

  /** Zweimal je Sekunde: Banner ausblenden, Klingeln wiederholen und beenden */
  tick(): void {
    const t = this.now(), l = this.banners.filter((b) => b.until > t); if (l.length !== this.banners.length) { this.banners = l; this.bump() }
    const c = this.call; if (!c) return
    if (c.phase === 'ruft' && c.peer) { if (t - c.at > (c.nr ? LANG_MS : RING_MS)) { this.signal(c.u, 'end'); this.finish(`${c.name} geht nicht ran.`) } else if (t - this.ringAt > 3000) { this.ringAt = t; this.klingle(); this.akt?.sound?.('ring') } }
    else if (c.phase === 'klingelt') { if (t - this.klingAt > 9500 && t - c.at < (c.nr ? LANG_MS : RING_MS) - 2000) this.finish(''); /* aufgelegt oder in einem anderen Fenster angenommen */ else if (t - c.at > (c.nr ? LANG_MS : RING_MS) + 4000) this.finish(`Verpasster Anruf von ${c.name}.`); else if (t - this.ringAt > 3000) { this.ringAt = t; this.akt?.sound?.('ring', c.w) } }
    else if (c.phase === 'verbindet' && t - c.at > 20000) { this.signal(c.u, 'end'); this.finish('Keine Verbindung. Vielleicht sperrt das WLAN Anrufe.') }
    if (this.call && !c.nr && !this.people().some((p) => p.id === c.u) && t - c.at > 15000 && c.phase !== 'laeuft') this.finish(`${c.name} ist nicht mehr da.`)
  }
}
export const gameChat = new GameChat()
