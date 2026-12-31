import type { DataConnection, Peer } from 'peerjs'
import { Outbox, SbPace } from './netPace'
import { PeerRoom } from './peerRoom'

/** Verbindung im Auto-Spiel. Zwei Betriebsarten, umstellbar in der Verwaltung:
 *  - `supabase`: alles läuft wie früher über den Supabase-Kanal.
 *  - `peer`: Nachrichten gehen mit PeerJS direkt von Gerät zu Gerät. Der Supabase-Kanal bleibt offen: Darüber finden sich die Geräte (`hi`), und er springt
 *    sofort ein, solange zu jemandem keine Direktverbindung steht. Doppelt Angekommenes wird aussortiert (`_f` Absender, `_n` laufende Nummer). */
export type NetMode = 'supabase' | 'peer'
type Msg = Record<string, unknown>
export type PeerLike = Pick<Peer, 'connect' | 'destroy' | 'reconnect' | 'disconnected' | 'destroyed' | 'open'> & { on: (e: string, f: (a: never) => void) => unknown }
type Conn = Pick<DataConnection, 'send' | 'close' | 'peer' | 'metadata'> & { dataChannel?: { bufferedAmount: number } | null; peerConnection?: { connectionState?: string } | null; on: (e: string, f: (a: never) => void) => unknown }
export interface NetDeps {
  me: string
  /** jemand hat sich abgemeldet */ bye?: (u: string) => void
  /** über den Supabase-Kanal senden bzw. ob er gerade verbunden ist */
  sendSb: (event: string, payload: Msg) => void; sbUp: () => boolean
  deliver: (event: string, payload: Msg) => void
  /** Verbindungen haben sich geändert; `linked`: jemand Neues ist direkt verbunden */
  change: (linked: boolean) => void
  makePeer: (id: string) => Promise<PeerLike>
  /** Name des Raums: Damit finden sich die Geräte auch ohne Supabase (peerRoom.ts) */
  room?: string
  /** alle Geräte verstehen gebündelte Nachrichten (`bb`) */ bund?: boolean
  now?: () => number; rnd?: () => number; later?: (f: () => void, ms: number) => void
}
interface Link { u: string; conn: Conn; open: boolean; last: number; sent: number; at: number; parts: Map<string, string[]> }
interface Member { /** PeerJS-Kennung aus dem letzten `hi` */ p: string; hi: number; /** zuletzt über Supabase gehört */ sb: number; link?: Link; next: number; tries: number }
export const NET = { hiEvery: 20000, hiGone: 52000, sbGone: 9000, alive: 7000, dead: 15000, /** hängt nur das Spiel der anderen, bleibt die Leitung so lange liegen */ haengt: 50000, dial: 14000, ping: 2000, chunk: 14000, full: 160000 }
/** Wahl auf diesem Gerät: `auto` erkennt Netze, die Direktverbindungen sperren (Schule), und nimmt dort nur Supabase */
export type NetWahl = 'auto' | NetMode
const WKEY = 'vt-netz', SPERRE_MS = 8 * 3600e3
export function netzWahl(): { w: NetWahl; /** bis dann gilt das Netz als gesperrt */ bis: number } { try { const q = JSON.parse(localStorage.getItem(WKEY) ?? '{}') as { w?: unknown; bis?: unknown }; return { w: q.w === 'supabase' || q.w === 'peer' ? q.w : 'auto', bis: Number(q.bis) || 0 } } catch { return { w: 'auto', bis: 0 } } }
export function setNetzWahl(w: NetWahl, bis = 0): void { try { localStorage.setItem(WKEY, JSON.stringify({ w, bis })) } catch { /* egal */ } }
/** So lange darf es ohne eine einzige Direktverbindung dauern, bis das Netz als gesperrt gilt */
const PRUEF = 32000
/** Meldungen je Sekunde über Direktverbindungen (kosten kein Kontingent) */
export const peerRate = (i: { near: boolean; moving: boolean; busy?: boolean }): number => (!i.moving && !i.busy ? 2 : i.near ? 20 : 8)

export class RaceNet {
  mode: NetMode = 'supabase'
  readonly members = new Map<string, Member>()
  private peer: PeerLike | null = null
  private peerId = ''
  private making = false
  private peerNext = 0
  private peerTries = 0
  private n = Date.now()
  private seen = new Map<string, Set<number>>()
  private box = new Outbox()
  private lastHi = -1e9
  private lastTick = 0
  private gone = false
  private wasLive = 0
  /** Nachrichten über Supabase (gesendet und empfangen) seit dem letzten Ablesen */
  private count = 0; private countAt = -1; private rate = 0
  private room: PeerRoom | null = null
  private pace = new SbPace<{ e: string; p: Msg }>(); private wartet = false; /** neueste eigene Position, die noch raus muss */ private pos: Msg | null = null
  /** Der Server hat uns wegen zu vieler Nachrichten (oder kurz nach dem Verbinden) getrennt */
  limit(): void { this.pace.limit() }
  private leute(): number { const t = this.now(); let n = 1; for (const m of this.members.values()) if (t - m.sb < NET.sbGone) n++; return n }
  /** Alles außer der eigenen Position: sofort, solange Guthaben da ist, sonst in die Warteschlange */
  private sb(e: string, p: Msg): void { const q = this.pace.q; if (q.length > 150) q.shift(); q.push({ e, p }); this.flush() }
  private flush(): void {
    const q = this.pace.q; if (!this.d.sbUp()) return
    const lage = () => { const s = { ...this.pos! }; this.pos = null; delete s.q; if (this.box.size) s.q = this.box.take(); return s }
    while ((q.length || this.pos) && this.pace.take(this.now(), this.leute())) {
      this.count++; if (!q.length) { this.d.sendSb('r', lage()); continue }
      if ((q.length === 1 && !this.pos) || !this.d.bund) { const m = q.shift()!; this.d.sendSb(m.e, m.p); continue }
      const b: typeof q = []; let g = 0; while (q.length && b.length < 30 && g < 90000) { const m = q.shift()!; g += m.e === 'sk' ? 40000 : 400; b.push(m) } if (this.pos) b.push({ e: 'r', p: lage() }); this.d.sendSb('bb', { b })
    }
    if ((q.length || this.pos) && !this.wartet && !this.gone) { this.wartet = true; this.later(() => { this.wartet = false; this.flush() }, 150) }
  }
  private sbDown = 0; private sbBack = 0
  constructor(private d: NetDeps) { if (d.room) this.room = new PeerRoom({ room: d.room, me: d.me, myId: () => (this.peer?.open ? this.peerId : ''), makePeer: d.makePeer, onMember: (u, p) => this.onHi({ u, p }), now: () => this.now(), rnd: d.rnd ?? Math.random }) }
  /** Supabase weg: nach 4 s Treffpunkt über die Vermittlung; ist es 15 s stabil zurück, wieder abbauen */
  private meet(t: number): void {
    if (!this.room) return
    if (this.d.sbUp()) { this.sbDown = 0; this.sbBack ||= t; if (this.room.state !== 'aus' && t - this.sbBack > 15000) this.room.stop(); return }
    this.sbBack = 0; this.sbDown ||= t; if (t - this.sbDown >= 4000) this.room.tick(this.peer)
  }
  private now(): number { return this.d.now ? this.d.now() : performance.now() }
  private later(f: () => void, ms: number): void { if (this.d.later) this.d.later(f, ms); else window.setTimeout(f, ms) }
  private alive(l: Link | undefined): l is Link { return !!l && l.open && this.now() - l.last < NET.alive }
  /** Zahl der Leute, mit denen gerade eine Direktverbindung steht */
  get live(): number { let k = 0; for (const m of this.members.values()) if (this.alive(m.link)) k++; return k }
  /** Steht die Leitung selbst noch? Das beantwortet der Browser, auch wenn drüben das Spiel gerade hängt und nichts sendet. */
  private steht(l: Link): boolean { return l.open && l.conn.peerConnection?.connectionState === 'connected' && this.now() - l.last < NET.haengt }
  /** Ist diese Person noch verbunden, auch wenn gerade nichts von ihr kommt? */
  haelt(u: string): boolean { const l = this.members.get(u)?.link; return !!l && (this.alive(l) || this.steht(l)) }
  private present(m: Member): boolean { const t = this.now(); return t - m.hi < NET.hiGone || t - m.sb < NET.sbGone }
  /** Muss Supabase mitsenden? (jemand ist da, aber nicht direkt verbunden) */
  get need(): boolean { if (this.mode === 'supabase') return true; for (const m of this.members.values()) if (this.present(m) && !this.alive(m.link)) return true; return false }
  /** Leute in der Lobby: gesamt und davon direkt verbunden */
  info(): { mode: NetMode; all: number; direct: number; server: boolean; /** Treffpunkt ohne Supabase steht */ room: boolean; sperre: boolean } { let all = 0; for (const m of this.members.values()) if (this.alive(m.link) || this.present(m)) all++; return { mode: this.mode, all, direct: this.live, server: !!this.peer?.open, room: !!this.room?.up, sperre: this.gesperrt } }

  /** Geschätzte Last auf dem Spiel-Server je Sekunde: Jede Nachricht zählt beim Senden und einmal je Empfänger, also mal Zahl der Leute */
  load(): number { const t = this.now(); if (this.countAt < 0) { this.countAt = t; this.count = 0 } else if (t - this.countAt > 1500) { let n = 1; for (const m of this.members.values()) if (t - m.sb < NET.sbGone) n++; this.rate = Math.round((this.count * n * 1000) / (t - this.countAt)); this.count = 0; this.countAt = t } return this.rate }

  /** Betriebsart aus der Verwaltung; dieses Gerät weicht ab, wenn sein Netz Direktverbindungen sperrt oder es von Hand so gewählt ist */
  private wish: NetMode = 'supabase'; private ohne = 0; private jeDirekt = false
  setMode(m: NetMode): void { this.wish = m; this.apply() }
  get gesperrt(): boolean { return this.wish === 'peer' && this.mode === 'supabase' }
  apply(): void { const q = netzWahl(); this.enter(q.w !== 'auto' ? q.w : this.wish === 'peer' && q.bis > Date.now() ? 'supabase' : this.wish) }
  /** Kommt lange keine Leitung zustande, obwohl der Spiel-Server steht, sperrt das Netz (Schule, Firma) */
  private pruefe(t: number): void {
    if (netzWahl().w !== 'auto') return
    if (this.mode === 'supabase') { if (this.gesperrt && !this.d.sbUp()) { this.ohne ||= t; if (t - this.ohne > 15000) { this.ohne = 0; setNetzWahl('auto'); this.enter('peer') } } else this.ohne = 0; return }
    if (this.live > 0) { this.jeDirekt = true; this.ohne = 0; return }
    let da = false; for (const m of this.members.values()) if (this.present(m) && m.p) da = true
    if (this.jeDirekt || !this.d.sbUp() || (this.peer?.open && !da)) { this.ohne = 0; return }
    this.ohne ||= t; if (t - this.ohne > PRUEF) { this.ohne = 0; setNetzWahl('auto', Date.now() + SPERRE_MS); this.enter('supabase') }
  }
  private enter(m: NetMode): void {
    if (m === this.mode || this.gone) return
    this.mode = m
    if (m === 'peer') { this.lastHi = -1e9; this.peerNext = 0; this.peerTries = 0; this.tick() } else { this.hi(true); this.stop() }
    this.changed(false)
  }
  /** Seite wird verlassen: abmelden, aber weiterlaufen können, falls der Browser sie wiederherstellt */
  bye(): void { if (this.mode === 'peer' && !this.gone) { this.hi(true); this.lastHi = -1e9 } }
  close(): void { if (this.gone) return; if (this.mode === 'peer') this.hi(true); this.gone = true; this.stop() }
  private stop(): void { this.room?.stop(); for (const m of this.members.values()) { const l = m.link; m.link = undefined; try { l?.conn.close() } catch { /* egal */ } } const p = this.peer; this.peer = null; this.peerId = ''; try { p?.destroy() } catch { /* egal */ } }
  /** Supabase ist (wieder) verbunden, oder das Gerät war im Standby: gleich melden */
  wake(): void { const t = this.now(); for (const m of this.members.values()) if (m.link?.open) { m.link.last = Math.max(m.link.last, t - NET.alive + 2500); this.raw(m.link, 'i') } if (this.mode === 'peer') { this.lastHi = -1e9; this.tick() } }

  // — Senden —
  send(event: string, payload: Msg): void {
    const m: Msg = { ...payload, _f: this.d.me, _n: ++this.n }
    this.direct(event, m, false)
    if (this.need && this.d.sbUp()) this.sb(event, m)
  }
  /** Nur für einen Menschen: Steht die Direktleitung, sieht niemand sonst die Nachricht. Ohne sie geht es als Rundruf über Supabase, und nur der Gemeinte zeigt sie an. */
  sendTo(u: string, event: string, payload: Msg): boolean {
    const m: Msg = { ...payload, _f: this.d.me, _n: ++this.n }, l = this.mode === 'peer' ? this.members.get(u)?.link : undefined
    if (this.alive(l)) { this.post(l, JSON.stringify({ e: event, p: m })); return true }
    if (!this.d.sbUp()) return false
    this.sb(event, m); return true
  }
  /** Eigene Position: direkt immer, über Supabase nur im sparsamen Takt (`sbDue`); Angehängtes (`q`) sammelt sich bis dahin */
  sendPos(payload: Msg, sbDue: boolean): void {
    const m: Msg = { ...payload, _f: this.d.me, _n: ++this.n }
    this.direct('r', m, true)
    if (!this.need) { if (this.box.size) this.box = new Outbox(); return }
    if (Array.isArray(payload.q)) for (const e of payload.q as Msg[]) this.box.put(e)
    if (sbDue && this.d.sbUp()) { this.pos = m; this.flush() }
  }
  private direct(event: string, m: Msg, skippable: boolean): void {
    if (this.mode !== 'peer') return
    let s = ''
    for (const q of this.members.values()) { const l = q.link; if (!l?.open || (skippable && (l.conn.dataChannel?.bufferedAmount ?? 0) > NET.full)) continue; s ||= JSON.stringify({ e: event, p: m }); this.post(l, s) }
  }
  private post(l: Link, s: string): void {
    if (s.length <= NET.chunk) { this.raw(l, `m${s}`); return }
    const id = (++this.n).toString(36), k = Math.ceil(s.length / NET.chunk); for (let i = 0; i < k; i++) this.raw(l, `c${id}|${i}|${k}|${s.slice(i * NET.chunk, (i + 1) * NET.chunk)}`)
  }
  private raw(l: Link, s: string): void { try { void l.conn.send(s); l.sent = this.now() } catch { /* schließt gleich von selbst */ } }

  // — Empfangen —
  private dup(f: string, n: unknown): boolean {
    if (typeof n !== 'number') return false
    let s = this.seen.get(f); if (!s) this.seen.set(f, (s = new Set())); if (s.has(n)) return true
    s.add(n); if (s.size > 500) { let k = 0; for (const x of s) { s.delete(x); if (++k > 200) break } } return false
  }
  private member(u: string): Member { let m = this.members.get(u); if (!m) this.members.set(u, (m = { p: '', hi: -1e9, sb: -1e9, next: 0, tries: 0 })); return m }
  fromSb(event: string, payload: unknown): void {
    if (!payload || typeof payload !== 'object' || this.gone) return
    const p = payload as Msg; this.count++
    if (event === 'bb') { if (Array.isArray(p.b)) for (const q of p.b.slice(0, 40) as Array<{ e?: unknown; p?: unknown }>) if (typeof q?.e === 'string' && q.e !== 'bb') { this.count--; this.fromSb(q.e, q.p) } return }
    if (event === 'hi') { this.onHi(p); return }
    const f = typeof p._f === 'string' ? p._f : event === 'r' && typeof p.u === 'string' ? p.u : ''
    if (f === this.d.me) return
    if (f) { this.member(f).sb = this.now(); if (this.dup(f, p._n)) return }
    this.d.deliver(event, p)
  }
  private onHi(p: Msg): void {
    const u = p.u; if (typeof u !== 'string' || !u || u === this.d.me || this.mode !== 'peer') return
    if (p.bye) { this.d.bye?.(u); const m = this.members.get(u); if (m) { this.members.delete(u); this.kill(m) } return }
    const m = this.member(u), fresh = this.now() - m.hi > NET.hiGone, id = typeof p.p === 'string' ? p.p.slice(0, 60) : ''
    m.hi = this.now()
    if (id && id !== m.p) { m.p = id; m.next = 0; m.tries = 0; if (m.link && m.link.conn.peer !== id) this.kill(m) }
    // Neue bekommen gleich eine Antwort, leicht versetzt, damit nicht alle zugleich senden
    if (fresh) this.later(() => { if (!this.gone && this.mode === 'peer') this.hi() }, 150 + (this.d.rnd ?? Math.random)() * 700)
    this.dialDue(u, m)
  }
  private hi(bye = false): void { if (!this.d.sbUp()) return; this.lastHi = this.now(); this.d.sendSb('hi', bye ? { u: this.d.me, bye: 1 } : { u: this.d.me, p: this.peer?.open ? this.peerId : '' }) }

  // — Direktverbindungen —
  private kill(m: Member): void { const l = m.link; m.link = undefined; if (l) try { l.conn.close() } catch { /* egal */ } this.changed(false) }
  private drop(l: Link): void {
    const m = this.members.get(l.u); try { l.conn.close() } catch { /* egal */ }
    if (m?.link !== l) return
    m.link = undefined; m.next = this.now() + (l.open ? 800 : Math.min(60000, 5000 * 2 ** m.tries)); this.changed(false)
  }
  /** Damit nicht beide zugleich anrufen, ruft immer der mit der kleineren Kennung an */
  private dialDue(u: string, m: Member): void {
    if (this.mode !== 'peer' || !this.peer?.open || !m.p || m.link || this.d.me >= u || this.now() < m.next || this.now() - m.hi > NET.hiGone) return
    m.tries++
    try { const c = this.peer.connect(m.p, { reliable: true, serialization: 'raw', metadata: { u: this.d.me } }) as unknown as Conn | undefined; if (c) this.setup(c, u, m); else m.next = this.now() + 5000 } catch { m.next = this.now() + 5000 }
  }
  private setup(conn: Conn, u: string, m: Member): void {
    const t = this.now(), l: Link = { u, conn, open: false, last: t, sent: t, at: t, parts: new Map() }, old = m.link
    m.link = l; if (old) try { old.conn.close() } catch { /* egal */ }
    conn.on('open', () => { l.open = true; l.last = this.now(); m.tries = 0; if (m.link === l) this.changed(true) })
    conn.on('data', ((x: unknown) => { l.last = this.now(); if (typeof x === 'string') this.onData(l, x) }) as (a: never) => void)
    conn.on('close', () => this.drop(l)); conn.on('error', () => this.drop(l))
  }
  private onData(l: Link, s: string): void {
    if (this.gone || this.members.get(l.u)?.link !== l) return
    if (s === 'i') { this.raw(l, 'o'); return }
    if (s[0] === 'c') {
      const a = s.indexOf('|'), b = s.indexOf('|', a + 1), c = s.indexOf('|', b + 1), id = s.slice(1, a), i = Number(s.slice(a + 1, b)), k = Number(s.slice(b + 1, c))
      if (c < 0 || !(k > 0 && k < 60) || !(i >= 0 && i < k)) return
      let q = l.parts.get(id); if (!q) { if (l.parts.size > 6) l.parts.clear(); l.parts.set(id, (q = [])) }
      q[i] = s.slice(c + 1); if (q.filter((x) => x !== undefined).length < k) return
      l.parts.delete(id); s = `m${q.join('')}`
    }
    if (s[0] !== 'm') return
    let o: { e?: unknown; p?: unknown }; try { o = JSON.parse(s.slice(1)) as typeof o } catch { return }
    if (typeof o?.e !== 'string' || !o.p || typeof o.p !== 'object') return
    const p = o.p as Msg
    // Absender ist, wer am anderen Ende der Leitung sitzt
    if (['r', 'tx', 'ca', 'vo', 'gu'].includes(o.e) && p.u !== l.u) return
    if (this.dup(l.u, p._n)) return
    this.d.deliver(o.e, p)
  }
  private changed(linked: boolean): void { this.wasLive = this.live; this.d.change(linked) }

  /** Jede Sekunde: Lebenszeichen, tote Leitungen ersetzen, Vermittlung am Leben halten */
  tick(): void {
    if (this.gone) return
    const t = this.now(), slept = this.lastTick > 0 && t - this.lastTick > 4000; this.lastTick = t; if (!slept) this.pruefe(t)
    if (this.mode !== 'peer') { for (const [u, m] of this.members) if (t - m.sb > 60000) this.members.delete(u); return }
    this.keepPeer(t); this.meet(t)
    if (t - this.lastHi > NET.hiEvery) this.hi()
    for (const [u, m] of [...this.members]) {
      const l = m.link
      if (l?.open) {
        // nach einer Pause des Browsers erst nachfragen, statt gute Leitungen wegzuwerfen
        if (slept) { l.last = Math.max(l.last, t - NET.alive + 2500); this.raw(l, 'i') }
        else if (t - l.last > NET.dead && !this.steht(l)) this.drop(l)
        else if (t - l.sent > NET.ping || t - l.last > NET.ping) this.raw(l, 'i')
      } else if (l && t - l.at > NET.dial) this.drop(l)
      else if (!l) { if (!this.present(m)) { this.members.delete(u); continue } this.dialDue(u, m) }
    }
    if (this.live !== this.wasLive) this.changed(false)
  }
  private keepPeer(t: number): void {
    if (this.making || t < this.peerNext) return
    const wait = () => { this.peerNext = this.now() + Math.min(60000, 3000 * 2 ** Math.min(5, this.peerTries++)) }
    // Vermittlung kurz weg: gleiche Kennung behalten, bestehende Leitungen laufen weiter
    if (this.peer && !this.peer.destroyed) { if (this.peer.disconnected) { wait(); try { this.peer.reconnect() } catch { /* nächster Versuch */ } } return }
    wait(); this.making = true
    const id = `vt${Array.from({ length: 24 }, () => Math.floor((this.d.rnd ?? Math.random)() * 36).toString(36)).join('')}`
    void this.d.makePeer(id).then((p) => {
      this.making = false
      if (this.gone || this.mode !== 'peer') { p.destroy(); return }
      this.peer = p; this.peerId = id
      p.on('open', () => { if (this.peer !== p) return; this.peerTries = 0; this.hi(); for (const [u, m] of this.members) this.dialDue(u, m); this.changed(false) })
      p.on('connection', ((c: Conn) => { const u = (c.metadata as { u?: unknown } | undefined)?.u; if (this.peer !== p || typeof u !== 'string' || !u || u === this.d.me) { c.close(); return } const m = this.member(u); if (!this.present(m)) m.hi = this.now(); this.setup(c, u, m) }) as (a: never) => void)
      p.on('error', ((e: { type?: string; message?: string }) => { if (e?.type === 'peer-unavailable') this.room?.missing(String(e.message ?? '')); if (e?.type === 'unavailable-id' || e?.type === 'invalid-id') p.destroy() }) as (a: never) => void)
    }).catch(() => { this.making = false })
  }
}

/** Echte PeerJS-Vermittlung (kostenloser Server von PeerJS mit STUN und TURN); wird erst geladen, wenn sie gebraucht wird */
export async function makePeer(id: string): Promise<PeerLike> {
  const { Peer: P } = await import('peerjs')
  const dev = import.meta.env.DEV ? (window as unknown as { __peerOpts?: object }).__peerOpts : undefined
  return new P(id, { debug: 0, ...dev }) as unknown as PeerLike
}

export interface PeerTest { server: boolean; direct: boolean; relay: boolean }
/** Prüft vom eigenen Gerät aus, ob das Netz Direktverbindungen zulässt: Vermittlung erreichbar? öffentliche Adresse gefunden? Umweg-Server erreichbar? */
export async function testPeer(ms = 9000): Promise<PeerTest> {
  const { Peer: P, util } = await import('peerjs'), out: PeerTest = { server: false, direct: false, relay: false }
  if (typeof RTCPeerConnection === 'undefined') return out
  const p = new P(), pc = new RTCPeerConnection({ iceServers: util.defaultConfig.iceServers })
  try {
    await new Promise<void>((ok) => {
      const end = window.setTimeout(ok, ms), done = () => { if (out.server && out.direct && out.relay) { window.clearTimeout(end); ok() } }
      p.on('open', () => { out.server = true; done() }); p.on('error', () => undefined)
      pc.onicecandidate = (e) => { if (e.candidate?.type === 'srflx') out.direct = true; if (e.candidate?.type === 'relay') out.relay = true; done() }
      pc.createDataChannel('t'); void pc.createOffer().then((o) => pc.setLocalDescription(o)).catch(() => undefined)
    })
  } finally { pc.close(); p.destroy() }
  return out
}
