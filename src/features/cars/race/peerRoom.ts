import type { PeerLike } from './raceNet'

/** Treffpunkt ohne Spiel-Server (Update 215): Fällt Supabase aus, finden sich die Geräte über die PeerJS-Vermittlung. Das erste Gerät meldet dort eine feste Raum-Kennung an,
 *  alle anderen verbinden sich damit, nennen ihre eigene Kennung und bekommen die Liste aller Leute. Danach bauen sie wie sonst direkte Leitungen auf. Geht der Gastgeber, übernimmt ein anderer. */
type Conn = { send: (s: string) => unknown; close: () => void; on: (e: string, f: (a: never) => void) => unknown }
export interface RoomDeps { room: string; me: string; /** eigene PeerJS-Kennung ('' = noch keine) */ myId: () => string; makePeer: (id: string) => Promise<PeerLike>; onMember: (u: string, p: string) => void; now: () => number; rnd: () => number }
export interface Guest { u: string; p: string }
/** Raum-Kennung: nur Buchstaben und Zahlen, für alle gleich */
export const roomId = (room: string): string => { let a = 2166136261, b = 5381; for (let i = 0; i < room.length; i++) { a = Math.imul(a ^ room.charCodeAt(i), 16777619) >>> 0; b = (Math.imul(b, 33) + room.charCodeAt(i)) >>> 0 } return `vtraum${a.toString(36)}x${b.toString(36)}` }
const good = (x: unknown): x is Guest => { const g = x as Guest | null; return !!g && typeof g.u === 'string' && !!g.u && g.u.length < 80 && typeof g.p === 'string' && /^[a-z0-9]{4,60}$/i.test(g.p) }
/** Liste alle 5 s; so lange ohne Lebenszeichen gilt der andere als weg (geschlossene Fenster melden sich oft nicht ab) */
const LIST = 5000, WAIT = 8000, QUIET = 13000, GUEST_QUIET = 26000

export class PeerRoom {
  state: 'aus' | 'sucht' | 'gast' | 'gastgeber' = 'aus'
  private host: PeerLike | null = null
  private guests = new Map<Conn, Guest | null>()
  private conn: Conn | null = null
  private heard = 0; private seen = new Map<Conn, number>()
  private at = 0; private next = 0; private told = 0; private making = false; private run = 0
  readonly id: string
  constructor(private d: RoomDeps) { this.id = roomId(d.room) }
  /** verbunden mit dem Treffpunkt (oder selbst Gastgeber) */
  get up(): boolean { return this.state === 'gast' || this.state === 'gastgeber' }
  /** jede Sekunde, solange der Spiel-Server weg ist */
  tick(peer: PeerLike | null): void {
    const t = this.d.now()
    if (this.state === 'gastgeber') { if (this.host?.destroyed) this.reset(); else { if (this.host?.disconnected) try { this.host.reconnect() } catch { /* nächster Versuch */ } for (const [c, s] of [...this.seen]) if (t - s > GUEST_QUIET) { this.guests.delete(c); this.seen.delete(c); try { c.close() } catch { /* egal */ } } if (t - this.told > LIST) this.tell() } return }
    if (this.state === 'gast') { if (t - this.heard > QUIET) { this.reset(); return } if (t - this.told > LIST * 2) this.hello(); return }
    if (this.state === 'sucht') { if (t - this.at > WAIT) this.claim(); return }
    if (t < this.next || this.making || !peer?.open || !this.d.myId()) return
    this.state = 'sucht'; this.at = t
    try {
      const c = peer.connect(this.id, { reliable: true, serialization: 'raw', metadata: { u: this.d.me } }) as unknown as Conn | undefined; if (!c) { this.reset(); return } this.conn = c
      c.on('open', () => { if (this.conn !== c || this.state !== 'sucht') return; this.state = 'gast'; this.heard = this.d.now(); this.hello() })
      c.on('data', ((x: unknown) => { if (this.conn !== c || typeof x !== 'string' || x.length > 60000) return; this.heard = this.d.now(); let l: unknown; try { l = JSON.parse(x) } catch { return } if (Array.isArray(l)) for (const g of l.slice(0, 200)) if (good(g) && g.u !== this.d.me) this.d.onMember(g.u, g.p) }) as (a: never) => void)
      const gone = () => { if (this.conn === c) { if (this.state === 'sucht') this.claim(); else this.reset() } }; c.on('close', gone); c.on('error', gone)
    } catch { this.reset() }
  }
  /** Die Vermittlung kennt die Raum-Kennung nicht: noch niemand da */
  missing(msg: string): void { if (this.state === 'sucht' && msg.includes(this.id)) this.claim() }
  private hello(): void { this.told = this.d.now(); const p = this.d.myId(); if (p) try { void this.conn?.send(JSON.stringify({ u: this.d.me, p })) } catch { /* schließt gleich */ } }
  private tell(): void { this.told = this.d.now(); const p = this.d.myId(), l: Guest[] = p ? [{ u: this.d.me, p }] : []; for (const g of this.guests.values()) if (g) l.push(g); const s = JSON.stringify(l); for (const c of this.guests.keys()) try { void c.send(s) } catch { /* schließt gleich */ } for (const g of l) if (g.u !== this.d.me) this.d.onMember(g.u, g.p) }
  /** nach kurzer, zufälliger Pause neu suchen */
  private reset(): void { const c = this.conn, h = this.host; this.conn = null; this.host = null; this.guests.clear(); this.seen.clear(); this.state = 'aus'; this.next = this.d.now() + 400 + this.d.rnd() * 2600; try { c?.close() } catch { /* egal */ } try { h?.destroy() } catch { /* egal */ } }
  private claim(): void {
    if (this.making) return
    this.reset(); this.making = true; const run = this.run
    void this.d.makePeer(this.id).then((p) => {
      this.making = false; if (run !== this.run) { p.destroy(); return }
      p.on('open', () => { if (run !== this.run || this.up) { p.destroy(); return } this.host = p; this.state = 'gastgeber'; this.tell() })
      // Kennung schon vergeben: jemand war schneller, dann als Gast hin
      p.on('error', ((e: { type?: string }) => { if (this.host !== p || e?.type === 'unavailable-id') { p.destroy(); if (this.host === p) this.reset() } }) as (a: never) => void)
      p.on('connection', ((c: Conn) => {
        if (this.host !== p) { c.close(); return }
        this.guests.set(c, null); this.seen.set(c, this.d.now()); const gone = () => { this.guests.delete(c); this.seen.delete(c) }; c.on('close', gone); c.on('error', gone)
        c.on('data', ((x: unknown) => { if (this.host !== p || typeof x !== 'string' || x.length > 400) return; this.seen.set(c, this.d.now()); let g: unknown; try { g = JSON.parse(x) } catch { return } if (!good(g) || g.u === this.d.me) return; const old = this.guests.get(c); this.guests.set(c, { u: g.u, p: g.p }); if (!old || old.p !== g.p) this.tell() }) as (a: never) => void)
      }) as (a: never) => void)
    }).catch(() => { this.making = false })
  }
  stop(): void { this.run++; this.reset(); this.next = 0 }
}
