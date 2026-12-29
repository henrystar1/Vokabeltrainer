import { beforeEach, describe, expect, it, vi } from 'vitest'
import { RaceNet, netzWahl, setNetzWahl, type PeerLike } from './raceNet'
const speicher = () => { const m = new Map<string, string>(); vi.stubGlobal('localStorage', { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => m.set(k, v), removeItem: (k: string) => m.delete(k) }) }
/** Netz, in dem die Vermittlung nie antwortet (Schule) */
const stumm = (): PeerLike => ({ open: false, disconnected: false, destroyed: false, on: () => undefined, connect: () => { throw new Error('zu') }, reconnect: () => undefined, destroy: () => undefined }) as unknown as PeerLike
describe('Schulnetz ohne Direktverbindungen', () => {
  beforeEach(speicher)
  const bau = () => { const q = { t: 0, sb: true, n: 0 }; const jobs: Array<{ at: number; f: () => void }> = []; const net = new RaceNet({ me: 'a', room: 'r', now: () => q.t, rnd: Math.random, later: (f, ms) => { jobs.push({ at: q.t + ms, f }) }, sbUp: () => q.sb, sendSb: () => { q.n++ }, change: () => undefined, deliver: () => undefined, makePeer: async () => stumm() } as ConstructorParameters<typeof RaceNet>[0]); const lauf = async (ms: number) => { for (const e = q.t + ms; q.t < e;) { q.t += 500; for (const j of jobs.splice(0)) if (j.at <= q.t) j.f(); else jobs.push(j); net.tick(); await Promise.resolve() } }; return { q, net, lauf } }
  it('schaltet nach einer halben Minute von selbst auf Supabase und merkt es sich', async () => {
    const { q, net, lauf } = bau(); net.setMode('peer'); expect(net.info().mode).toBe('peer'); await lauf(45000); expect(net.info().mode).toBe('supabase'); expect(net.gesperrt).toBe(true); expect(netzWahl().bis).toBeGreaterThan(Date.now()); expect(net.need).toBe(true)
    const n = q.n; net.send('ch', { t: 1 }); expect(q.n).toBe(n + 1)
    const b = bau(); b.net.setMode('peer'); expect(b.net.info().mode).toBe('supabase')
  })
  it('ohne Supabase bleibt der direkte Weg offen', async () => { const { q, net, lauf } = bau(); q.sb = false; net.setMode('peer'); await lauf(60000); expect(net.info().mode).toBe('peer') })
  it('von Hand gewählt gilt immer', async () => { const { net, lauf } = bau(); setNetzWahl('peer'); net.setMode('peer'); await lauf(60000); expect(net.info().mode).toBe('peer'); setNetzWahl('supabase'); net.apply(); expect(net.info().mode).toBe('supabase'); setNetzWahl('auto'); net.apply(); expect(net.info().mode).toBe('peer') })
})
