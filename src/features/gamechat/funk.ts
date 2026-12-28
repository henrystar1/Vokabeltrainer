import { fernEingabe } from './fern'
import type { MediaConnection, Peer } from 'peerjs'
import { gameChat } from './store'

/** Sprechen in der Stadt: „In der Nähe“ (wer nah ist, hört einen) und „Stadt-Anruf“ (alle, die beitreten, hören sich überall).
 *  Der Ton geht verschlüsselt direkt von Gerät zu Gerät. Über das Spiel (`vo`) wird nur bekannt gegeben, wer mitmacht, seine PeerJS-Kennung und der
 *  Fingerabdruck seines Schlüssels. Passt der Fingerabdruck nicht, wird die Leitung getrennt: So kann auch die Vermittlung nicht mithören. */
export const FUNK = { voll: 6, stumm: 45, verbinde: 52, trenne: 66, nahMax: 12, rufMax: 16, melde: 5000, weg: 14000, einladen: 25000, aufbau: 15000 }
/** Lautstärke nach Abstand in Metern: ganz nah voll, ab 45 m nichts mehr */
export const laut = (m: number): number => (m <= FUNK.voll ? 1 : m >= FUNK.stumm ? 0 : ((FUNK.stumm - m) / (FUNK.stumm - FUNK.voll)) ** 1.6)
type Msg = Record<string, unknown>
export interface Gesicht { a: string | null; c: string | null }
export interface FunkNetz {
  me: string; name: string; send: (p: Msg) => boolean
  /** Name, falls die Person gerade in der Stadt ist */ wer: (u: string) => string | null
  /** Abstand in Metern (null = unbekannt) */ dist: (u: string) => number | null
  gesicht: () => Gesicht; ton?: () => void
}
export interface Teil { u: string; name: string; p: string; f: string; nah: boolean; ruf: boolean; /** hört zu */ hoert: boolean; mic: boolean; a: string | null; c: string | null; at: number }
/** Eine Tonleitung zu einem Menschen */
export interface Leitung { offen: () => boolean; pegel: () => number; laut: (v: number) => void; mikro: (an: boolean) => void; zu: () => void }
export interface Technik {
  id: string; fp: string; hatMikro: boolean; /** eigene Nutzer-Kennung */ ich: string
  start: (mic: boolean) => Promise<void>; bereit: () => boolean
  ruf: (u: string, t: Teil, ende: () => void) => Leitung | null
  /** Jemand ruft an: null = abweisen */ annahme: (u: string, peer: string) => { t: Teil; da: (l: Leitung) => void; ende: () => void } | null
  mikroHolen: () => Promise<boolean>; pegel: () => number; tick: () => void; stop: () => void
}
const kurz = (x: unknown, re: RegExp): string => (typeof x === 'string' && re.test(x) ? x : '')
export interface Kopf { u: string; name: string; a: string | null; c: string | null; ich: boolean; spricht: boolean; mic: boolean; leise: boolean; verbunden: boolean; ruf: boolean }

const HKEY = 'vt-funk-hoeren', liesHoeren = (): boolean => { try { return localStorage.getItem(HKEY) !== '0' } catch { return true } }
/** Was auf diesem Gerät eingeschaltet war: bleibt nach dem Neuladen an */
const AKEY = 'vt-funk-an'
interface Gemerkt { nah: boolean; ruf: boolean; mic: boolean }
const liesAn = (): Gemerkt | null => { try { const q = JSON.parse(localStorage.getItem(AKEY) ?? 'null') as Partial<Gemerkt> | null; return q && (q.nah || q.ruf) ? { nah: !!q.nah, ruf: !!q.ruf, mic: q.mic !== false } : null } catch { return null } }
export class Funk {
  /** kleiner Hinweis oben: Das Mikrofon ist nach dem Neuladen von selbst wieder an */
  sicher = false
  private wunschMic = true
  /** Verbindung klappte nicht: nach der Pause noch einmal versuchen, solange es auf dem Gerät eingeschaltet ist */
  private nochmal = false
  private versuche = 0
  nah = false
  ruf = false
  mic = true
  /** Mikrofon wird gerade vorbereitet */
  startet = false
  hinweis = ''
  einladung: { name: string; bis: number } | null = null
  version = 0
  private netz: FunkNetz | null = null
  private teile = new Map<string, Teil>()
  private links = new Map<string, { l: Leitung; at: number; laut: number }>()
  private warte = new Map<string, number>()
  private leiseL = new Set<string>()
  private tk: Technik | null = null
  private subs = new Set<() => void>()
  private meldeAt = -1e9
  private bild = ''
  private nein = false
  private ladeAt = -1e9
  private lauf = 0
  private pauseBis = -1e9
  private stillSeit = 0
  /** Leute in der Nähe hören, auch wenn man selbst nicht spricht */
  hoeren = liesHoeren()
  constructor(private now: () => number = () => Date.now(), private technik: () => Promise<Technik> = async () => new Rtc(), private gesperrt: (u: string) => boolean = (u) => gameChat.muted.has(u), private pause: () => boolean = () => !!gameChat.call && gameChat.call.phase !== 'klingelt') {}
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = (): number => this.version
  private bump(): void { this.version++; for (const f of [...this.subs]) f() }

  get an(): boolean { return this.nah || this.ruf }
  get da(): boolean { return !!this.netz }
  get hatMikro(): boolean { return !!this.tk?.hatMikro }
  connect(n: FunkNetz | null): void { if (!n) { this.aus(); this.teile.clear(); this.einladung = null } this.netz = n; this.bump() }
  imRuf(): Teil[] { return [...this.teile.values()].filter((t) => t.ruf) }

  // — Bedienen (immer aus einem Tippen heraus, sonst sperrt das iPad Ton und Mikrofon) —
  async setNah(on: boolean): Promise<void> { if (on === this.nah || !this.netz) return; this.nah = on; this.wunschMic = true; this.merk(); await this.wechsel() }
  async setRuf(on: boolean): Promise<void> {
    if (on === this.ruf || !this.netz) return
    if (on && this.imRuf().length >= FUNK.rufMax - 1) { this.hinweis = `Der Stadt-Anruf ist voll (${FUNK.rufMax} Leute).`; this.bump(); return }
    this.ruf = on; this.einladung = null; this.nein = !on; this.wunschMic = true; this.merk(); await this.wechsel()
  }
  /** Nur wer selbst schaltet, ändert, was sich das Gerät merkt */
  private merk(): void { try { if (this.an) localStorage.setItem(AKEY, JSON.stringify({ nah: this.nah, ruf: this.ruf, mic: this.wunschMic })); else localStorage.removeItem(AKEY) } catch { /* egal */ } }
  /** Nach dem Neuladen: einschalten, was zuletzt an war */
  weiter(): void {
    if (!this.netz || this.an || this.startet) return
    const q = liesAn(); if (!q) return
    this.nah = q.nah; this.ruf = q.ruf; this.wunschMic = q.mic; this.sicher = true; void this.wechsel()
  }
  gelesen(): void { if (this.sicher) { this.sicher = false; this.bump() } }
  ablehnen(): void { this.einladung = null; this.nein = true; this.bump() }
  aus(): void { this.nochmal = false; if (!this.an && !this.tk && !this.startet) return; this.nah = this.ruf = false; this.sicher = false; void this.wechsel() }
  setHoeren(on: boolean): void { this.hoeren = on; try { localStorage.setItem(HKEY, on ? '1' : '0') } catch { /* egal */ } if (!on && !this.an) this.schluss(); this.melden(); this.tick(); this.bump() }
  private async wechsel(): Promise<void> {
    this.hinweis = ''; this.meldeAt = -1e9
    // Aus: alles abbauen, damit das Mikrofon sicher frei ist. Zuhören startet danach von selbst neu, ohne Mikrofon.
    if (!this.an) { this.schluss(); this.melden(); this.bump(); return }
    if (this.startet) { this.bump(); return }
    if (this.tk) { await this.mikroDazu(this.tk); this.melden(); this.tick(); this.bump(); return }
    await this.starten(true)
  }
  /** Aus dem Zuhören wird Sprechen */
  private async mikroDazu(t: Technik): Promise<void> {
    if (t.hatMikro) return
    this.startet = true; this.bump(); const ok = await t.mikroHolen(); this.startet = false; if (this.tk !== t) return
    this.mic = ok; if (ok) for (const u of [...this.links.keys()]) this.trennen(u); else this.hinweis = 'Kein Mikrofon erlaubt: Du hörst nur zu.'
  }
  private async starten(mic: boolean): Promise<void> {
    this.startet = true; this.bump(); const lauf = ++this.lauf
    let t: Technik | null = null
    try {
      t = await this.technik(); t.ich = this.netz?.me ?? ''; t.annahme = (u, peer) => this.annahme(u, peer); await t.start(mic)
      if (lauf !== this.lauf) { t.stop(); return }
      this.startet = false; this.tk = t
      if (this.an) { if (mic) { this.mic = t.hatMikro && this.wunschMic; if (!t.hatMikro) this.hinweis = 'Kein Mikrofon erlaubt: Du hörst nur zu.' } else await this.mikroDazu(t) }
      this.melden(); this.tick()
    } catch { t?.stop(); if (lauf !== this.lauf) return; this.startet = false; if (this.an) this.hinweis = 'Sprechen klappt gerade nicht. Vielleicht sperrt das WLAN die Verbindung.'; this.nah = this.ruf = false; this.sicher = false; this.pauseBis = this.now() + 30000; if (liesAn() && this.versuche < 5) { this.versuche++; this.nochmal = true } }
    this.bump()
  }
  private schluss(): void { this.lauf++; this.startet = false; for (const u of [...this.links.keys()]) this.trennen(u); this.warte.clear(); this.tk?.stop(); this.tk = null }
  async setMic(on: boolean): Promise<void> {
    const t = this.tk; if (!t || (on && fernEingabe())) return
    if (on && !t.hatMikro) { const ok = await t.mikroHolen(); if (this.tk !== t) return; if (!ok) { this.hinweis = 'Kein Mikrofon erlaubt: Du hörst nur zu.'; this.bump(); return } for (const u of [...this.links.keys()]) this.trennen(u); this.hinweis = '' }
    this.mic = on; this.wunschMic = on; this.merk(); this.melden(); this.tick(); this.bump()
  }
  /** Eine Person nur für mich leise stellen */
  leise(u: string): void { if (this.leiseL.has(u)) this.leiseL.delete(u); else this.leiseL.add(u); this.tick(); this.bump() }

  // — Meldungen —
  private melden(): void {
    const n = this.netz; if (!n) return
    const g = n.gesicht(), id = this.tk?.bereit() ? this.tk.id : ''
    if (n.send({ u: n.me, to: '', p: id, f: this.tk?.fp ?? '', n: this.nah ? 1 : 0, g: this.ruf ? 1 : 0, h: this.hoeren && this.tk ? 1 : 0, m: this.an && this.mic ? 1 : 0, a: g.a, c: g.c })) this.meldeAt = this.now()
  }
  receive(p: Msg): void {
    const n = this.netz, u = typeof p.u === 'string' ? p.u : ''; if (!n || !u || u === n.me || this.gesperrt(u)) return
    const name = n.wer(u); if (!name) return
    const nah = p.n === 1, ruf = p.g === 1, hoert = p.h === 1, alt = this.teile.get(u)
    if (!nah && !ruf && !hoert) { if (alt) { this.teile.delete(u); this.trennen(u); if (!this.imRuf().length) { this.nein = false; this.einladung = null } this.bump() } return }
    const vorher = this.imRuf().length, t: Teil = { u, name, p: kurz(p.p, /^vf[a-z0-9]{12,40}$/), f: kurz(p.f, /^[0-9a-f:]{40,200}$/i), nah, ruf, hoert, mic: p.m === 1, a: kurz(p.a, /^[\w-]{1,60}$/) || null, c: kurz(p.c, /^[\w-]{1,60}$/) || null, at: this.now() }
    this.teile.set(u, t)
    if (alt && alt.p !== t.p && this.links.has(u)) this.trennen(u)
    // Neue sofort begrüßen, damit die Leitung ohne Wartezeit steht
    if (this.tk && (!alt || (!alt.p && t.p))) { this.warte.delete(u); if (this.now() - this.meldeAt > 700) this.melden() }
    if (ruf && !vorher && !this.ruf && !this.nein && this.now() - this.ladeAt > 60000) { this.ladeAt = this.now(); this.einladung = { name, bis: this.now() + FUNK.einladen }; n.ton?.() }
    if (!alt || alt.ruf !== ruf || alt.nah !== nah || alt.mic !== t.mic) this.bump()
  }

  // — Leitungen —
  private abstand(t: Teil): number { return this.netz?.dist(t.u) ?? 1e9 }
  /** Will ich mit dieser Person verbunden sein? Nah gilt nach MEINER Ansicht, wer nah ist. */
  private will(t: Teil, offen: boolean): boolean {
    if (!this.tk || this.gesperrt(t.u) || this.pause()) return false
    return (this.ruf && t.ruf) || (((this.nah && (t.nah || t.hoert)) || (this.hoeren && t.nah)) && this.abstand(t) < (offen ? FUNK.trenne : FUNK.verbinde))
  }
  private annahme(u: string, peer: string): ReturnType<Technik['annahme']> {
    const t = this.teile.get(u); if (!t || !t.p || t.p !== peer || !this.will(t, true)) return null
    return { t, da: (l) => { this.links.get(u)?.l.zu(); this.links.set(u, { l, at: this.now(), laut: -1 }); this.mischen() }, ende: () => this.weg(u) }
  }
  private weg(u: string): void { if (this.links.delete(u)) { this.warte.set(u, this.now() + 3000); this.bump() } }
  private trennen(u: string): void { const l = this.links.get(u); if (!l) return; this.links.delete(u); l.l.zu() }
  private mischen(): void {
    for (const [u, k] of this.links) {
      const t = this.teile.get(u); if (!t) continue
      const v = this.leiseL.has(u) ? 0 : this.ruf && t.ruf ? 1 : laut(this.abstand(t))
      if (Math.abs(v - k.laut) > 0.01) { k.laut = v; k.l.laut(v) }
      // Mein Ton geht nur an Leute im selben Anruf oder, wenn ich „In der Nähe“ anhabe, an die um mich herum
      k.l.mikro(this.an && this.mic && ((this.ruf && t.ruf) || this.nah))
    }
  }
  /** mehrmals je Sekunde */
  tick(): void {
    const n = this.netz, t = this.now(); if (!n) return
    if (this.nochmal && !this.an && !this.startet && t > this.pauseBis) { this.nochmal = false; this.weiter() }
    for (const [u, x] of this.teile) if (t - x.at > FUNK.weg || !n.wer(u)) { this.teile.delete(u); this.trennen(u); if (!this.imRuf().length) { this.nein = false; this.einladung = null } }
    if (this.einladung && t > this.einladung.bis) this.einladung = null
    const k = this.tk
    // Zuhören: baut sich auf, sobald jemand in der Nähe spricht, und nach 20 s Ruhe wieder ab
    if (!this.an) { const da = this.hoeren && !this.pause() && [...this.teile.values()].some((q) => q.nah && !this.gesperrt(q.u) && this.abstand(q) < FUNK.verbinde); if (da) { this.stillSeit = t; if (!k && !this.startet && t > this.pauseBis) void this.starten(false) } else if (k && t - this.stillSeit > 20000) { this.schluss(); this.melden() } }
    if (this.tk && k) {
      k.tick(); if (this.an && this.mic && !k.hatMikro) { this.mic = false; this.hinweis = 'Dein Mikrofon wurde unterbrochen. Schalte es hier wieder ein.'; this.melden() }
      if (t - this.meldeAt > FUNK.melde) this.melden()
      for (const [u, x] of [...this.links]) { const q = this.teile.get(u); if (!q || !this.will(q, true)) this.trennen(u); else if (!x.l.offen() && t - x.at > FUNK.aufbau) { this.trennen(u); this.warte.set(u, t + 4000) } }
      if (k.bereit()) {
        const l = [...this.teile.values()].filter((q) => !this.links.has(q.u) && q.p && this.will(q, false) && t >= (this.warte.get(q.u) ?? 0)).sort((a, b) => (b.ruf ? 1 : 0) - (a.ruf ? 1 : 0) || this.abstand(a) - this.abstand(b))
        // Damit nicht beide zugleich anrufen, ruft die kleinere Kennung an
        for (const q of l) { if (n.me >= q.u) continue; if (this.links.size >= (this.ruf ? FUNK.rufMax : FUNK.nahMax)) break; const x = k.ruf(q.u, q, () => this.weg(q.u)); if (x) this.links.set(q.u, { l: x, at: t, laut: -1 }); this.warte.set(q.u, t + 4000) }
      }
      this.mischen()
    }
    const b = JSON.stringify([this.koepfe(), !!this.einladung, this.imRuf().length]); if (b !== this.bild) { this.bild = b; this.bump() }
  }
  /** Bilder am rechten Rand: ich selbst und alle, die mich gerade hören können */
  koepfe(): Kopf[] {
    const n = this.netz; if (!n) return []
    const g = n.gesicht(), out: Kopf[] = !this.an ? [] : [{ u: n.me, name: n.name, ...g, ich: true, spricht: this.mic && !this.pause() && (this.tk?.pegel() ?? 0) > 0.018, mic: this.mic, leise: false, verbunden: !!this.tk, ruf: this.ruf }]
    for (const t of [...this.teile.values()].sort((a, b) => a.name.localeCompare(b.name))) {
      const l = this.links.get(t.u), im = this.ruf && t.ruf; if (!im && !(((this.nah && (t.nah || t.hoert)) || (this.hoeren && t.nah)) && this.abstand(t) < FUNK.stumm)) continue
      out.push({ u: t.u, name: t.name, a: t.a, c: t.c, ich: false, spricht: !!l && t.mic && !this.leiseL.has(t.u) && l.l.pegel() > 0.018, mic: t.mic, leise: this.leiseL.has(t.u), verbunden: !!l?.l.offen(), ruf: im })
    }
    return out
  }
}

/** Fingerabdruck aus einer Verbindungsbeschreibung */
export const fingerAus = (sdp: string | undefined): string => /a=fingerprint:sha-256 ([0-9A-F:]+)/i.exec(sdp ?? '')?.[1].toLowerCase() ?? ''

/** Die echte Technik: PeerJS, Mikrofon und Lautsprecher */
class Rtc implements Technik {
  id = `vf${Array.from(crypto.getRandomValues(new Uint8Array(24)), (b) => (b % 36).toString(36)).join('')}`
  fp = ''
  hatMikro = false
  annahme: Technik['annahme'] = () => null
  private peer: Peer | null = null
  private own: MediaStream | null = null
  private still: MediaStream | null = null
  private ctx: AudioContext | null = null
  private ohr: AnalyserNode | null = null
  private zu = false
  private neuAt = 0
  async mikroHolen(): Promise<boolean> {
    try { this.own = await navigator.mediaDevices.getUserMedia({ audio: { echoCancellation: true, noiseSuppression: true, autoGainControl: true } }) } catch { return false }
    if (this.zu) { this.own.getTracks().forEach((t) => t.stop()); return false }
    this.hatMikro = true; this.ohr = this.messer(this.own); void this.ctx?.resume(); return true
  }
  private messer(s: MediaStream): AnalyserNode | null { try { const a = this.ctx!.createAnalyser(); a.fftSize = 512; this.ctx!.createMediaStreamSource(s).connect(a); return a } catch { return null } }
  private static hoehe(a: AnalyserNode | null): number { if (!a) return 0; const d = new Uint8Array(a.fftSize); a.getByteTimeDomainData(d); let s = 0; for (const x of d) s += ((x - 128) / 128) ** 2; return Math.sqrt(s / d.length) }
  pegel(): number { return Rtc.hoehe(this.ohr) }
  async start(mic: boolean): Promise<void> {
    this.ctx = new AudioContext(); void this.ctx.resume(); for (const e of ['pointerup', 'touchend', 'keydown']) window.addEventListener(e, this.wach, { passive: true })
    this.still = this.ctx.createMediaStreamDestination().stream
    if (mic) await this.mikroHolen()
    const { Peer: P, util } = await import('peerjs'), dev = import.meta.env.DEV ? (window as unknown as { __peerOpts?: { config?: object } }).__peerOpts : undefined
    let cert: RTCCertificate | null = null
    try { cert = await RTCPeerConnection.generateCertificate({ name: 'ECDSA', namedCurve: 'P-256' } as EcKeyGenParams); this.fp = cert.getFingerprints().find((f) => f.algorithm === 'sha-256')?.value?.toLowerCase() ?? '' } catch { this.fp = '' }
    if (this.zu) return
    const p = new P(this.id, { debug: 0, ...dev, config: { ...util.defaultConfig, ...dev?.config, ...(cert && this.fp ? { certificates: [cert] } : {}) } }); this.peer = p
    await new Promise<void>((ok, no) => { const t = window.setTimeout(() => no(new Error('Zeit')), 10000); p.on('open', () => { window.clearTimeout(t); ok() }); p.on('error', (e) => { window.clearTimeout(t); no(e) }) })
    p.on('call', (c) => {
      const u = (c.metadata as { u?: unknown } | undefined)?.u, a = typeof u === 'string' ? this.annahme(u, c.peer) : null; if (!a) { c.close(); return }
      const s = this.spur(); c.answer(s); a.da(this.leitung(c, s, a.t, a.ende))
    })
  }
  bereit(): boolean { return !!this.peer?.open }
  tick(): void {
    // Ein Einzelanruf kann dem iPad das Mikrofon wegnehmen
    if (this.own?.getAudioTracks().every((x) => x.readyState === 'ended')) { this.own = null; this.ohr = null; this.hatMikro = false }
    const p = this.peer, t = performance.now(); if (p && !p.destroyed && p.disconnected && t > this.neuAt) { this.neuAt = t + 5000; try { p.reconnect() } catch { /* nächster Versuch */ } }
  }
  /** Eigene Tonspur je Leitung; sie bleibt stumm, bis der Fingerabdruck geprüft ist */
  private spur(): MediaStream { if (!this.own) return this.still!; const s = new MediaStream(this.own.getAudioTracks().map((t) => t.clone())); s.getAudioTracks().forEach((t) => { t.enabled = false }); return s }
  ruf(_u: string, t: Teil, ende: () => void): Leitung | null {
    const s = this.spur(), c = this.peer?.call(t.p, s, { metadata: { u: this.ich } }); if (!c) return null
    return this.leitung(c, s, t, ende)
  }
  ich = ''
  private leitung(c: MediaConnection, s: MediaStream, t: Teil, ende: () => void): Leitung {
    // Lautstärke: normal am Audio-Element (so greift die Echo-Unterdrückung), auf iPad und iPhone über einen Regler, weil sie dort sonst fest ist
    const el = new Audio(); this.els.add(el); el.autoplay = true; el.setAttribute('playsinline', ''); el.volume = 0.5; const fest = el.volume !== 0.5
    let ok = false, aus = false, vol = 0, mik = false, regler: GainNode | null = null, m: AnalyserNode | null = null
    const setz = () => { if (regler) regler.gain.value = vol; else if (!fest) { el.volume = vol; el.muted = vol === 0 } }
    const mach = () => { if (s !== this.still) s.getAudioTracks().forEach((x) => { x.enabled = ok && mik }) }
    const zu = () => { if (aus) return; aus = true; if (s !== this.still) s.getTracks().forEach((x) => x.stop()); el.pause(); el.srcObject = null; this.els.delete(el); regler?.disconnect(); try { c.close() } catch { /* egal */ } }
    c.on('stream', (r) => {
      if (aus || ok) return
      if (t.f && fingerAus(c.peerConnection?.remoteDescription?.sdp) !== t.f) { zu(); ende(); return }
      ok = true; mach(); m = this.messer(r)
      if (fest && this.ctx) { regler = this.ctx.createGain(); this.ctx.createMediaStreamSource(r).connect(regler).connect(this.ctx.destination); el.muted = true }
      setz(); el.srcObject = r; void el.play().catch(() => undefined)
    })
    const schluss = () => { if (!aus) { zu(); ende() } }; c.on('close', schluss); c.on('error', schluss)
    return { offen: () => ok && !aus, pegel: () => (ok ? Rtc.hoehe(m) : 0), laut: (v) => { vol = v; setz() }, mikro: (an) => { if (an !== mik) { mik = an; mach() } }, zu }
  }
  /** Wer nur zuhört, hat nichts angetippt: Der Ton geht spätestens bei der nächsten Berührung an */
  private wach = () => { if (this.ctx?.state !== 'running') void this.ctx?.resume(); for (const e of this.els) if (e.paused && e.srcObject) void e.play().catch(() => undefined) }
  private els = new Set<HTMLAudioElement>()
  stop(): void { for (const e of ['pointerup', 'touchend', 'keydown']) window.removeEventListener(e, this.wach); this.zu = true; this.own?.getTracks().forEach((t) => t.stop()); try { this.peer?.destroy() } catch { /* egal */ } void this.ctx?.close().catch(() => undefined) }
}
export const funk = new Funk()
