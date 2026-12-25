import type { RealtimeChannel } from '@supabase/supabase-js'
import { gameClientFor, slotForKey, whenGameDbsReady } from '../../lib/gameRealtime'
import { raceNetGet } from '../../services/cars'
import { RaceNet, makePeer } from '../cars/race/raceNet'
import type { Mode } from './arena'

/** Verbindung der Halle: ein offener Raum je Spielart. Nutzt dieselbe Technik wie die Stadt (Supabase oder direkt, je nach Einstellung in der Verwaltung). */
export interface ArenaNet { send: (event: string, payload: Record<string, unknown>) => void; close: () => void; up: () => boolean; /** alle direkt verbunden: öfter melden kostet nichts */ direct: () => boolean }
const EVENTS = ['p', 's', 'b', 'h', 'k', 'w', 'l', 'j', 'x']
export function openArena(mode: Mode, me: string, on: (event: string, payload: Record<string, unknown>, from: string) => void): ArenaNet {
  let ch: RealtimeChannel | null = null, dead = false, drop = () => {}
  const net = new RaceNet({ me, room: `arena-halle-${mode}`, makePeer, sbUp: () => ch?.state === 'joined', sendSb: (event, payload) => { void ch?.send({ type: 'broadcast', event, payload }).catch(() => undefined) }, deliver: (e, p) => { if (typeof p._f === 'string') on(e, p, p._f) }, change: () => undefined })
  const key = `arena-halle-${mode}`
  void whenGameDbsReady().then(() => {
    if (dead) return
    const c = gameClientFor(slotForKey(key)), q = (ch = c.channel(key, { config: { broadcast: { self: false } } })); for (const e of [...EVENTS, 'hi']) q.on('broadcast', { event: e }, ({ payload }) => net.fromSb(e, payload)); q.subscribe((s) => { if (s === 'SUBSCRIBED') net.wake() }); drop = () => { void c.removeChannel(q) }
  })
  try { if (localStorage.getItem('vt-race-net') === 'peer') net.setMode('peer') } catch { /* egal */ }
  void raceNetGet().then((m) => { if (!dead) net.setMode(m ?? 'supabase') }).catch(() => undefined)
  const it = window.setInterval(() => net.tick(), 1000)
  return { send: (e, p) => net.send(e, p), up: () => ch?.state === 'joined' || net.live > 0, direct: () => net.live > 0 && !net.need, close: () => { if (dead) return; net.send('x', {}); dead = true; window.clearInterval(it); window.setTimeout(() => { net.close(); drop() }, 250) } }
}
