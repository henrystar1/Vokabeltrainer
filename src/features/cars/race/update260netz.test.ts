import { expect, it } from 'vitest'
import { NET, RaceNet, type PeerLike } from './raceNet'
/** Eine Leitung, die steht, aber stumm ist, weil drüben das Spiel hängt */
const bau = async (stand: string) => {
  const q = { t: 0, zu: 0, bye: '' }, auf = new Map<string, (a: never) => void>(), pc = { connectionState: stand }; let hoer: ((a: never) => void) | null = null
  const jobs: Array<{ at: number; f: () => void }> = []
  const net = new RaceNet({ me: 'a', room: 'r', now: () => q.t, rnd: () => 0.5, later: (f, ms) => { jobs.push({ at: q.t + ms, f }) }, sbUp: () => true, sendSb: () => undefined, change: () => undefined, deliver: () => undefined, bye: (u) => { q.bye = u },
    makePeer: async () => ({ open: true, disconnected: false, destroyed: false, on: (e: string, f: (a: never) => void) => { if (e === 'connection') hoer = f; if (e === 'open') f('pa' as never) }, connect: () => conn, reconnect: () => undefined, destroy: () => undefined }) as unknown as PeerLike } as ConstructorParameters<typeof RaceNet>[0])
  const conn = { peer: 'pb', metadata: { u: 'b', r: 'r' }, peerConnection: pc, dataChannel: { bufferedAmount: 0 }, send: () => undefined, close: () => { q.zu++ }, on: (e: string, f: (a: never) => void) => { auf.set(e, f) } }
  const lauf = async (ms: number, reden = false) => { for (const e = q.t + ms; q.t < e;) { q.t += 500; for (const j of jobs.splice(0)) if (j.at <= q.t) j.f(); else jobs.push(j); if (reden) auf.get('data')?.('i' as never); net.tick(); for (let i = 0; i < 4; i++) await Promise.resolve() } }
  net.setMode('peer'); await lauf(1000); net.fromSb('hi', { u: 'b', p: 'pb' }); await lauf(1000); if (!auf.has('open')) (hoer as ((a: never) => void) | null)?.(conn as never); auf.get('open')?.(undefined as never); await lauf(3000, true)
  return { q, net, lauf, pc }
}
it('hängt nur das Spiel, bleibt die Leitung liegen', async () => {
  const { q, net, lauf } = await bau('connected'); expect(net.haelt('b')).toBe(true); await lauf(30000); expect(q.zu).toBe(0); expect(net.haelt('b')).toBe(true)
  await lauf(NET.haengt); expect(q.zu).toBeGreaterThan(0)
})
it('ist die Leitung wirklich weg, wird sie bald neu gebaut', async () => { const { q, net, lauf } = await bau('failed'); expect(net.haelt('b')).toBe(true); await lauf(20000); expect(q.zu).toBeGreaterThan(0) })
