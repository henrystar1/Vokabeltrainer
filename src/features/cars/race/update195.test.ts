import { describe, expect, it } from 'vitest'
import { NET, RaceNet, peerRate, type PeerLike } from './raceNet'

/** Kleine Welt: Uhr, Supabase-Kanal und PeerJS-Vermittlung im Speicher; Firewall und Ausfälle lassen sich schalten */
class World {
  t = 1000; sbUp = true; server = true; sbCount = 0; blocked = new Set<string>()
  nodes: Node[] = []; peers = new Map<string, FakePeer>(); jobs: Array<{ at: number; f: () => void }> = []
  later(f: () => void, ms: number) { this.jobs.push({ at: this.t + ms, f }) }
  async run(ms: number) { const end = this.t + ms; while (this.t < end) { this.t += 100; const due = this.jobs.filter((j) => j.at <= this.t); this.jobs = this.jobs.filter((j) => j.at > this.t); for (const j of due) j.f(); if (this.t % 1000 === 0) for (const n of this.nodes) if (!n.frozen) n.net.tick(); await Promise.resolve(); await Promise.resolve() } }
}
type H = (a: never) => void
class Em { h = new Map<string, H[]>(); on(e: string, f: H) { this.h.set(e, [...(this.h.get(e) ?? []), f]) } emit(e: string, a?: unknown) { for (const f of this.h.get(e) ?? []) f(a as never) } }
class FakeConn extends Em { other!: FakeConn; shut = false; muted = false; dataChannel = { bufferedAmount: 0 }; constructor(private w: World, readonly peer: string, readonly metadata: unknown) { super() } send(s: string) { if (!this.shut && !this.muted) this.w.later(() => { if (!this.other.shut) this.other.emit('data', s) }, 20) } close() { if (this.shut) return; this.shut = true; this.emit('close'); this.w.later(() => this.other.close(), 20) } }
class FakePeer extends Em {
  open = false; disconnected = false; destroyed = false; conns: FakeConn[] = []
  constructor(private w: World, readonly id: string, private who: string) { super(); w.later(() => { if (w.server && !this.destroyed) { this.open = true; w.peers.set(id, this); this.emit('open') } else this.destroy() }, 100) }
  connect(id: string, o: { metadata: unknown }) { const a = new FakeConn(this.w, id, o.metadata), b = new FakeConn(this.w, this.id, o.metadata); a.other = b; b.other = a; this.conns.push(a); this.w.later(() => { const q = this.w.peers.get(id); if (!q || q.destroyed || this.w.blocked.has(this.who) || this.w.blocked.has(q.who)) return; q.conns.push(b); q.emit('connection', b); a.emit('open'); b.emit('open') }, 200); return a }
  reconnect() { if (this.w.server) { this.disconnected = false; this.open = true } }
  destroy() { this.destroyed = true; this.open = false; for (const c of this.conns) c.close(); this.w.peers.delete(this.id) }
}
class Node {
  got: Array<[string, Record<string, unknown>]> = []; net: RaceNet; frozen = false
  constructor(w: World, readonly id: string, peer = true) {
    this.net = new RaceNet({ me: id, now: () => w.t, later: (f, ms) => w.later(f, ms), sbUp: () => w.sbUp, change: () => undefined, deliver: (e, p) => { this.got.push([e, p]) },
      sendSb: (e, p) => { w.sbCount++; for (const n of w.nodes) if (n !== this) w.later(() => { if (w.sbUp) n.net.fromSb(e, JSON.parse(JSON.stringify(p))) }, 60) }, makePeer: (pid) => Promise.resolve(new FakePeer(w, pid, id) as unknown as PeerLike) })
    w.nodes.push(this); if (peer) this.net.setMode('peer')
  }
  count(e: string) { return this.got.filter((g) => g[0] === e).length }
}
describe('Peer-Verbindung im Auto-Spiel', () => {
  it('Geräte finden sich, danach geht nichts mehr über Supabase außer dem seltenen Lebenszeichen', async () => {
    const w = new World(), [a, b, c] = ['a', 'b', 'c'].map((i) => new Node(w, i)); await w.run(4000)
    expect([a, b, c].map((n) => n.net.live)).toEqual([2, 2, 2]); expect(a.net.need).toBe(false)
    w.sbCount = 0; for (let i = 0; i < 200; i++) { a.net.sendPos({ u: 'a', x: i }, i % 5 === 0); await w.run(100) } a.net.send('sd', { to: 'b', d: 5 }); await w.run(200)
    expect(b.count('r')).toBe(200); expect(c.count('sd')).toBe(1); expect(w.sbCount).toBeLessThanOrEqual(6)
  })
  it('hinter einer Firewall springt Supabase ein, nichts kommt doppelt an', async () => {
    const w = new World(); w.blocked.add('c'); const [a, b, c] = ['a', 'b', 'c'].map((i) => new Node(w, i)); await w.run(20000)
    expect(a.net.live).toBe(1); expect(a.net.need).toBe(true); expect(a.net.info()).toMatchObject({ all: 2, direct: 1 })
    for (let i = 0; i < 20; i++) a.net.send('sd', { to: 'b', d: i }); await w.run(6000); expect(b.count('sd')).toBe(20); expect(c.count('sd')).toBe(20)
  })
  it('Angehängtes (Polizei, Bots) geht im sparsamen Supabase-Takt nicht verloren', async () => {
    const w = new World(), a = new Node(w, 'a'), old = new Node(w, 'z', false); old.net.sendPos({ u: 'z' }, true); await w.run(500); expect(a.net.need).toBe(true)
    a.net.sendPos({ u: 'a', q: [{ u: 'pb-1', x: 1 }] }, false); a.net.sendPos({ u: 'a', q: [{ u: 'pb-1', x: 2 }, { u: 'pb-2', x: 3 }] }, false); a.net.sendPos({ u: 'a' }, true); await w.run(300)
    expect(old.count('r')).toBe(1); expect(old.got[0][1].q).toEqual([{ u: 'pb-1', x: 2 }, { u: 'pb-2', x: 3 }])
  })
  it('bricht eine Leitung ab, läuft es ohne Lücke über Supabase weiter und die Leitung kommt wieder', async () => {
    const w = new World(), a = new Node(w, 'a'), b = new Node(w, 'b'); await w.run(4000); const l = () => [...a.net.members.values()][0].link!; const c = l().conn as unknown as FakeConn; c.close(); await w.run(100)
    expect(a.net.need).toBe(true); a.net.send('ch', { t: 1 }); await w.run(200); expect(b.count('ch')).toBe(1); await w.run(4000); expect(a.net.live).toBe(1); expect(b.net.live).toBe(1)
    // Leitung hängt still: nach wenigen Sekunden sendet Supabase mit, dann wird neu gewählt
    const d = l().conn as unknown as FakeConn; d.muted = d.other.muted = true; await w.run(NET.alive + 1500); expect(a.net.need).toBe(true); await w.run(14000); expect(a.net.live).toBe(1); expect(l().conn).not.toBe(d)
  })
  it('fällt Supabase aus, spielt man über die Direktverbindungen weiter', async () => {
    const w = new World(), a = new Node(w, 'a'), b = new Node(w, 'b'); await w.run(4000); w.sbUp = false; await w.run(90000); expect(a.net.live).toBe(1); const n = b.count('r'); a.net.sendPos({ u: 'a' }, true); await w.run(200); expect(b.count('r')).toBe(n + 1)
  })
  it('Vermittlung nicht erreichbar: alles läuft über Supabase, später wird gewechselt', async () => {
    const w = new World(); w.server = false; const a = new Node(w, 'a'), b = new Node(w, 'b'); await w.run(12000); a.net.send('ch', { t: 1 }); await w.run(200); expect(b.count('ch')).toBe(1); expect(a.net.live).toBe(0); w.server = true; await w.run(70000); expect(a.net.live).toBe(1)
  })
  it('Tab im Hintergrund: gute Leitung bleibt nach der Pause bestehen', async () => {
    const w = new World(), a = new Node(w, 'a'), b = new Node(w, 'b'); await w.run(4000); const c = [...a.net.members.values()][0].link; a.frozen = true; await w.run(40000); a.frozen = false; a.net.wake(); await w.run(3000); expect([...a.net.members.values()][0].link).toBe(c); expect(b.net.live).toBe(1)
  })
  it('Umschalten im laufenden Spiel und Verlassen', async () => {
    const w = new World(), a = new Node(w, 'a'), b = new Node(w, 'b'); await w.run(4000); a.net.setMode('supabase'); a.net.send('ch', { t: 2 }); await w.run(500); expect(b.count('ch')).toBe(1); expect(a.net.live).toBe(0); expect(b.net.live).toBe(0)
    b.net.send('ch', { t: 3 }); a.net.sendPos({ u: 'a' }, true); await w.run(300); b.net.send('ch', { t: 4 }); await w.run(300); expect(a.count('ch')).toBeGreaterThan(0)
    a.net.setMode('peer'); await w.run(5000); expect(a.net.live).toBe(1); a.net.close(); await w.run(1000); expect(b.net.need).toBe(false); expect(b.net.info().all).toBe(0)
  })
  it('große Nachrichten (Skins) kommen in Stücken heil an, fremde Absender werden verworfen', async () => {
    const w = new World(), a = new Node(w, 'a'), b = new Node(w, 'b'); await w.run(4000); const d = 'ä|x'.repeat(14000); a.net.send('sk', { u: 'a', d }); await w.run(300); expect(b.got.find((g) => g[0] === 'sk')![1].d).toBe(d)
    a.net.sendPos({ u: 'b', x: 1 }, false); a.net.sendPos({ u: 'fremd', x: 1 }, false); await w.run(300); expect(b.count('r')).toBe(0)
    expect(peerRate({ near: true, moving: true })).toBeGreaterThan(peerRate({ near: true, moving: false }))
  })
})
