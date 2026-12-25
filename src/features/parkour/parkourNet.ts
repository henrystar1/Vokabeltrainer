import type { RealtimeChannel } from '@supabase/supabase-js'
import { gameClientFor, gameRealtime, getGameSlot } from '../../lib/gameRealtime'
import { raceNetGet } from '../../services/cars'
import { RaceNet, makePeer, type PeerLike } from '../cars/race/raceNet'

/** Verbindung des Parkours. Gleiche Technik und gleicher Schalter wie die Stadt (Verwaltung: Supabase oder PeerJS): Bei PeerJS gehen die Meldungen direkt von Gerät zu Gerät,
 *  der Supabase-Kanal hilft nur beim Finden und springt für alle ein, die nicht direkt erreichbar sind. */
export interface ParkourNet { send: (event: string, payload: Record<string, unknown>) => void; /** Supabase-Kanal (neu) verbinden */ connect: () => void; stop: () => void; close: () => void; /** kann gerade jemand etwas hören? */ ready: () => boolean; /** alle Mitspielenden direkt verbunden: öfter melden kostet kein Kontingent */ direct: () => boolean; /** PeerJS ist an und niemand braucht Supabase: das Tageslimit gilt nicht */ free: () => boolean }
export interface ParkourNetDeps { room: string; me: string; on: (event: string, payload: unknown) => void; /** eine Nachricht ging über Supabase (zählt aufs Tageslimit) */ count: () => void; up: () => void; down: () => void; peer?: (id: string) => Promise<PeerLike> }
const EVENTS = ['s', 'b', 'g']
export function openParkour(d: ParkourNetDeps): ParkourNet {
  let ch: RealtimeChannel | null = null, slot = getGameSlot(), ready = false, dead = false
  const net = new RaceNet({ me: d.me, room: `parkour-${d.room}`, makePeer: d.peer ?? makePeer, sbUp: () => ready, sendSb: (event, payload) => { d.count(); void ch?.send({ type: 'broadcast', event, payload })?.catch?.(() => undefined) }, change: () => undefined,
    deliver: (e, p) => { if (EVENTS.includes(e) && (e === 'b' || typeof p._f !== 'string' || p._f === p.u)) d.on(e, p) } })
  const cut = () => { if (ch) void gameClientFor(slot).removeChannel(ch); ch = null; ready = false }
  const connect = () => {
    if (dead) return
    cut(); slot = getGameSlot(); const c = gameRealtime().channel(`parkour-${d.room}`, { config: { broadcast: { self: false } } }); ch = c
    for (const e of [...EVENTS, 'hi']) c.on('broadcast', { event: e }, ({ payload }) => { d.count(); net.fromSb(e, payload) })
    c.subscribe((s) => {
      if (c !== ch || dead) return
      if (s === 'SUBSCRIBED') { ready = true; d.up(); net.wake() } else if (s === 'CHANNEL_ERROR' || s === 'TIMED_OUT' || s === 'CLOSED') { ready = false; d.down() }
    })
  }
  try { if (localStorage.getItem('vt-race-net') === 'peer') net.setMode('peer') } catch { /* egal */ }
  const mode = () => { void raceNetGet().then((m) => { if (!dead) net.setMode(m ?? 'supabase') }).catch(() => undefined) }
  mode(); const it = window.setInterval(() => net.tick(), 1000), im = window.setInterval(mode, 60000)
  return { connect, stop: cut, send: (e, p) => net.send(e, p), ready: () => ready || net.live > 0, direct: () => net.mode === 'peer' && net.live > 0 && !net.need, free: () => net.mode === 'peer' && !net.need, close: () => { if (dead) return; dead = true; window.clearInterval(it); window.clearInterval(im); net.close(); cut() } }
}
