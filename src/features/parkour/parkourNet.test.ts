import { beforeEach, describe, expect, it, vi } from 'vitest'

type H = (m: { payload: unknown }) => void
const rooms = new Map<string, Array<{ hs: Map<string, H>; up: boolean }>>()
vi.mock('../../lib/gameRealtime', () => {
  const client = { removeChannel: async (c: { kill: () => void }) => { c.kill() }, channel: (t: string) => { const me = { hs: new Map<string, H>(), up: false }, l = rooms.get(t) ?? []; rooms.set(t, l); l.push(me); const c = { on: (_: string, f: { event: string }, h: H) => { me.hs.set(f.event, h); return c }, subscribe: (cb: (s: string) => void) => { me.up = true; cb('SUBSCRIBED'); return c }, send: async (m: { event: string; payload: unknown }) => { for (const o of l) if (o !== me && o.up) o.hs.get(m.event)?.({ payload: m.payload }) }, kill: () => { me.up = false } }; return c } }
  return { gameClientFor: () => client, gameRealtime: () => client, getGameSlot: () => 0 }
})
const mode = vi.hoisted(() => ({ v: 'supabase' as 'supabase' | 'peer' }))
vi.mock('../../services/cars', () => ({ raceNetGet: async () => mode.v }))
import { openParkour } from './parkourNet'

beforeEach(() => { rooms.clear(); vi.stubGlobal('window', globalThis) })
const make = (me: string, got: unknown[], n: { k: number }) => { const p = openParkour({ room: 'r', me, on: (e, q) => got.push([e, (q as { x?: number }).x]), count: () => { n.k++ }, up: () => undefined, down: () => undefined, peer: () => new Promise(() => undefined) }); p.connect(); return p }
describe('Parkour-Verbindung', () => {
  it('läuft über Supabase, zählt jede Nachricht und verwirft gefälschte Absender', async () => {
    mode.v = 'supabase'; const g: unknown[] = [], n = { k: 0 }, m = { k: 0 }, a = make('a', [], n), b = make('b', g, m); await Promise.resolve()
    a.send('s', { u: 'a', x: 5 }); a.send('s', { u: 'fremd', x: 6 }); expect(g).toEqual([['s', 5]]); expect(n.k).toBe(2); expect(m.k).toBe(2); expect(a.free()).toBe(false); a.close(); b.close()
  })
  it('bei PeerJS ohne Direktleitung springt Supabase ein, sobald jemand da ist', async () => {
    mode.v = 'peer'; const g: unknown[] = [], n = { k: 0 }, a = make('a', [], n), b = make('b', g, { k: 0 }); await new Promise((f) => setTimeout(f, 1300))
    expect(a.free()).toBe(false); a.send('s', { u: 'a', x: 7 }); expect(g).toEqual([['s', 7]]); expect(a.direct()).toBe(false); a.close(); b.close()
  })
})
