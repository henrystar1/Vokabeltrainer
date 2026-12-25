import { afterEach, describe, expect, it, vi } from 'vitest'
import { NO_PROBE, verdict, type NetView } from './netDiag'
import { roomId } from './peerRoom'
import { RaceNet, type PeerLike } from './raceNet'

/** Vermittlung im Speicher: jede Kennung gibt es nur einmal, unbekannte Kennungen melden „peer-unavailable“ */
class W { t = 0; sb = false; ids = new Map<string, P>(); jobs: Array<{ at: number; f: () => void }> = []; nets = new Map<string, RaceNet>(); later(f: () => void, ms: number) { this.jobs.push({ at: this.t + ms, f }) } async run(ms: number) { const e = this.t + ms; while (this.t < e) { this.t += 100; const d = this.jobs.filter((j) => j.at <= this.t); this.jobs = this.jobs.filter((j) => j.at > this.t); for (const j of d) j.f(); if (this.t % 1000 === 0) for (const n of this.nets.values()) n.tick(); await Promise.resolve(); await Promise.resolve(); await Promise.resolve() } } }
class Em { h = new Map<string, Array<(a: unknown) => void>>(); on(e: string, f: (a: never) => void) { this.h.set(e, [...(this.h.get(e) ?? []), f as (a: unknown) => void]) } emit(e: string, a?: unknown) { for (const f of this.h.get(e) ?? []) f(a) } }
class C extends Em { o!: C; shut = false; constructor(private w: W, readonly peer: string, readonly metadata: unknown) { super() } send(s: string) { if (!this.shut) this.w.later(() => { if (!this.o.shut) this.o.emit('data', s) }, 30) } close() { if (this.shut) return; this.shut = true; this.emit('close'); this.w.later(() => this.o.close(), 50) } }
class P extends Em {
  open = false; disconnected = false; destroyed = false; cs: C[] = []
  constructor(private w: W, readonly id: string) { super(); w.later(() => { if (this.destroyed) return; if (w.ids.has(id)) { this.emit('error', { type: 'unavailable-id' }); return } w.ids.set(id, this); this.open = true; this.emit('open') }, 100) }
  connect(id: string, o: { metadata: unknown }) { const a = new C(this.w, id, o.metadata), b = new C(this.w, this.id, o.metadata); a.o = b; b.o = a; this.cs.push(a); this.w.later(() => { const q = this.w.ids.get(id); if (!q) { this.emit('error', { type: 'peer-unavailable', message: `Could not connect to peer ${id}` }); return } q.cs.push(b); q.emit('connection', b); a.emit('open'); b.emit('open') }, 200); return a }
  reconnect() { /* nichts */ }
  destroy() { if (this.destroyed) return; this.destroyed = true; this.open = false; if (this.w.ids.get(this.id) === this) this.w.ids.delete(this.id); for (const c of this.cs) c.close() }
}
const join = (w: W, u: string) => { const n = new RaceNet({ me: u, room: 'rc-open-city', now: () => w.t, rnd: Math.random, later: (f, ms) => w.later(f, ms), sbUp: () => w.sb, sendSb: () => undefined, change: () => undefined, deliver: () => undefined, makePeer: (id) => Promise.resolve(new P(w, id) as unknown as PeerLike) }); w.nets.set(u, n); n.setMode('peer'); return n }
const leave = (w: W, u: string) => { w.nets.get(u)!.close(); w.nets.delete(u) }

describe('Treffpunkt ohne Spiel-Server', () => {
  it('vier Leute finden sich, obwohl Supabase von Anfang an weg ist, auch wenn alle zugleich starten', async () => {
    const w = new W(), n = ['a', 'b', 'c', 'd'].map((u) => join(w, u)); await w.run(30000); expect(n.map((q) => q.live)).toEqual([3, 3, 3, 3]); expect(n.every((q) => q.info().room)).toBe(true)
    const e = join(w, 'e'); await w.run(15000); expect(e.live).toBe(4)
  })
  it('geht der Gastgeber, übernimmt ein anderer und Neue kommen weiter dazu', async () => {
    const w = new W(), a = join(w, 'a'); await w.run(9000); expect(a.info().room).toBe(true); const b = join(w, 'b'), c = join(w, 'c'); await w.run(15000); expect(b.live).toBe(2)
    leave(w, 'a'); await w.run(20000); expect(b.live).toBe(1); expect(b.info().room && c.info().room).toBe(true); const d = join(w, 'd'); await w.run(15000); expect(d.live).toBe(2)
  })
  it('verschwindet der Gastgeber ohne Abmeldung (Fenster zu, Akku leer), wird er ersetzt', async () => {
    const w = new W(); join(w, 'a'); await w.run(9000); const b = join(w, 'b'); await w.run(12000); expect(b.live).toBe(1)
    w.nets.delete('a'); for (const p of w.ids.values()) if (p.cs.length) for (const c of p.cs) { c.shut = true; c.o.shut = true } for (const [k, p] of [...w.ids]) if (k === roomId('rc-open-city')) { p.destroyed = true; w.ids.delete(k) }
    await w.run(45000); expect(b.info().room).toBe(true); const d = join(w, 'd'); await w.run(20000); expect(d.live).toBe(1); expect(b.live).toBe(1)
  })
  it('mit laufendem Spiel-Server gibt es keinen Treffpunkt; ist er zurück, wird abgebaut', async () => {
    const w = new W(); w.sb = true; const a = join(w, 'a'); await w.run(12000); expect(a.info().room).toBe(false); w.sb = false; await w.run(9000); expect(a.info().room).toBe(true); w.sb = true; await w.run(18000); expect(a.info().room).toBe(false); expect(w.ids.has(roomId('rc-open-city'))).toBe(false)
  })
  it('Raum-Kennung ist für alle gleich und für PeerJS gültig', () => { expect(roomId('rc-open-city')).toBe(roomId('rc-open-city')); expect(roomId('a')).not.toBe(roomId('b')); expect(roomId('Ä / x')).toMatch(/^[a-z0-9]+$/) })
})
describe('Ausweichen bei gesperrter Datenbank', () => {
  afterEach(() => { vi.unstubAllGlobals(); vi.resetModules() })
  const load = async (codes: number[]) => { let i = 0; vi.stubGlobal('fetch', () => { const c = codes[i++ % codes.length]; return c ? Promise.resolve({ status: c }) : Promise.reject(new Error('weg')) }); vi.doMock('../../../lib/supabaseClient', () => ({ supabase: {} })); vi.doMock('../../../services/rpc', () => ({ rpc: () => Promise.reject(new Error('x')) })); const m = await import('../../../lib/gameRealtime'); await m.checkGameDbs(); return m }
  it('402 führt zur nächsten Datenbank, und alle hören davon', async () => { const m = await load([402, 200]); expect(m.slotForKey('open-city')).toBe(1); expect(m.getGameSlot()).toBe(1); expect(m.gameDbBlocked('open-city')).toBe(false); for (const k of ['x', 'y', 'z']) expect(m.slotForKey(k)).toBe(1) })
  it('keine Antwort ist kein Grund zum Wechseln (sonst landen Geräte auf verschiedenen Servern)', async () => { const m = await load([0, 200]); expect(m.slotForKey('open-city')).toBe(0) })
  it('sind alle gesperrt, bleibt es bei der ersten', async () => { const m = await load([402, 402]); expect(m.slotForKey('open-city')).toBe(0); expect(m.gameDbBlocked('open-city')).toBe(true) })
})
it('Urteil erklärt die Sperre', () => {
  const v: NetView = { sb: false, mode: 'peer', all: 0, direct: 0, broker: true, onLine: true, down: 9000, cause: null, ping: 0, load: 0, events: [], probe: { ...NO_PROBE, web: 85, game: 85, code: 402, peer: 85, status: 'All Systems Operational', at: 1 } }
  expect(verdict(v)).toMatchObject({ who: 'limit', title: 'Spiel-Server gesperrt (Kontingent voll)' }); expect(verdict({ ...v, room: true, all: 2, direct: 2 }).title).toContain('ihr spielt direkt')
})
