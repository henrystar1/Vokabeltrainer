import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { AIRPORT, airportPush, airSpotNear } from './airport'
import { buildBicycle } from './bicycleMesh'
import { poseRider } from './bikeMesh'
import { climbOf, grade } from './climb'
import { makeGunModel } from './gunMesh'
import { GUN_ORDER } from './guns'
import { MOUNTAINS, hillH, spiral } from './mountains'
import { startCar, statsFor, stepCar, type Car, type Input } from './physics'
import { SHIPS, portPush, slotPos, warehouseOf, yardStacks, CT } from './port'
import { DROP, PICK, STOP, TRUCKS, cranePose, forkPose, loopOf, portBotPush, truckPose } from './portBots'
import { AREA_PISTE, KICKERS } from './skislope'
import { TRACKS, buildTrack } from './track'
import { BALANCE, newWheelie, stepWheelie } from './wheelie'

const track = buildTrack(TRACKS.find((t) => t.mode === 'city')!), inp = (o: Partial<Input> = {}): Input => ({ gas: false, brake: false, left: false, right: false, ...o })
const at = (x: number, z: number, h: number, v = 0): Car => ({ ...startCar(track, 0), x, z, h, v, y: hillH(x, z) })
const drive = (c: Car, kind: string, i: Input, sec: number, each?: (c: Car) => void): Car => { const st = statsFor(kind); for (let k = 0; k < sec * 60; k++) { c = stepCar(c, i, 1 / 60, track, st, true); each?.(c) } return c }

describe('Berge: nicht jedes Auto kommt überall hoch', () => {
  // steile Flanke am Berg suchen: über 25 m im Schnitt mindestens 65 %
  const wall = (() => { for (const m of MOUNTAINS) for (let a = 0; a < 6.28; a += 0.05) for (let r = m.R * 0.75; r > m.R * 0.3; r -= 6) { const x = m.x + Math.cos(a) * r, z = m.z + Math.sin(a) * r, g = grade(x, z); if (g.s < 0.05) continue; const ux = g.gx / g.s, uz = g.gz / g.s, d = hillH(x + ux * 25, z + uz * 25) - hillH(x, z); if (d > 17 && grade(x - ux * 6, z - uz * 6).s > 0.4) return { x, z, h: Math.atan2(ux, uz) } } throw new Error('keine Wand') })()
  it('normale und schnelle Autos sowie Ski bleiben an der Steilwand hängen', () => {
    for (const k of ['kleinwagen', 'sportwagen', 'hypercar', 'rennwagen', 'bus', 'ski', 'hardtail']) { let top = 0; const y0 = hillH(wall.x, wall.z); drive(at(wall.x, wall.z, wall.h, 14), k, inp({ gas: true }), 6, (c) => { top = Math.max(top, (c.y ?? 0) - y0) }); expect(top, k).toBeLessThan(14) }
  })
  it('Kraft und Reifen zählen: Geländewagen steigen besser', () => { const c = (k: string) => statsFor(k).climb!; expect(c('monstertruck')).toBeGreaterThan(c('suv')); expect(c('suv')).toBeGreaterThan(c('sportwagen')); expect(c('crossbike')).toBeGreaterThan(c('sportbike')); expect(c('ski')).toBeLessThan(0.12); expect(climbOf('suv', 25)).toBeGreaterThan(climbOf('suv', 15)) })
  it('die Bergstraße schafft jedes Auto', () => {
    for (const k of ['bus', 'rennwagen', 'firetruck', 'chopper']) { const r = spiral(MOUNTAINS[0]), i = 6, a = r[i], b = r[i + 2], h = Math.atan2(b[0] - a[0], b[1] - a[1]), c = drive(at(a[0], a[1], h), k, inp({ gas: true }), 1.6); expect(c.v, k).toBeGreaterThan(5) }
  })
})
describe('Fahrrad: Mischung aus Motorrad und Ski', () => {
  it('rollt bergab von allein schneller als man treten kann, springt über Schanzen und mit E', () => {
    let vmax = 0; const p = AREA_PISTE[0], a = p[8], b = p[10], c = drive(at(a[0], a[1], Math.atan2(b[0] - a[0], b[1] - a[1]), 6), 'fully', inp(), 4, (q) => { vmax = Math.max(vmax, q.v) }); expect(c).toBeTruthy(); expect(vmax).toBeGreaterThan(8)
    let jumps = 0; const tr = KICKERS.filter((q) => q.kind === 'trail').slice(0, 6); for (const k of tr) { let air = 0; drive(at(k.x - k.dx * 4, k.z - k.dz * 4, Math.atan2(k.dx, k.dz), 13), 'fully', inp({ gas: true }), 2, (q) => { air = Math.max(air, (q.y ?? 0) - hillH(q.x, q.z)) }); if (air > 0.8) jumps++; expect(air).toBeLessThan(9) } expect(jumps).toBeGreaterThan(3)
    let hop = 0; drive(at(0, 60, 0, 6), 'hardtail', inp({ gas: true, fly: true }), 1, (q) => { hop = Math.max(hop, q.y ?? 0) }); expect(hop).toBeGreaterThan(0.4); expect(hop).toBeLessThan(2)
  })
  it('Füße folgen der Kurbel', () => { const g = buildBicycle(THREE, 'hardtail', '#ff0000'), u = (g.userData.rider as THREE.Group).userData.man as Record<string, THREE.Object3D>, x0 = u.legL.rotation.x; (g.userData.crank as THREE.Object3D).rotation.x = 1.5; poseRider(g, 0); expect(Math.abs(u.legL.rotation.x - x0)).toBeGreaterThan(0.1) })
})
it('Wheelie: Taste halten reicht für mehrere Sekunden, loslassen setzt sanft ab', () => {
  let s = newWheelie(); const st = (pull: boolean, sec: number) => { for (let i = 0; i < sec * 60; i++) { s = stepWheelie(s, { pull, gas: true, brake: false, v: 15, ok: true }, 1 / 60); if (s.crashed) return false } return true }
  expect(st(true, 5)).toBe(true); expect(s.a).toBeGreaterThan(BALANCE - 0.1)
  for (let k = 0; k < 8; k++) { expect(st(false, 0.25)).toBe(true); expect(st(true, 2)).toBe(true) } // antippen hält ihn beliebig lang
  expect(s.t).toBeGreaterThan(18); st(false, 2); expect(s.a).toBe(0)
})
it('geparkte Jets sind fest, einsteigen geht trotzdem', () => { for (const s of AIRPORT.jetSlots) { expect(airportPush(s.x, s.z)).not.toBeNull(); expect(airportPush(s.x + 6, s.z + 4)).toBeNull(); expect(airSpotNear(s.x + 6, s.z + 4, 0)?.id).toContain('jet') } })
it('jede Waffe hat Teile und eine Mündung vor dem Griff', () => { for (const k of GUN_ORDER) { const g = makeGunModel(THREE, k); expect(g.children.length).toBeGreaterThan(2); const b = new THREE.Box3().setFromObject(g); expect(b.max.z).toBeGreaterThan(0.15); expect(b.max.z).toBeLessThan(1.1) } })
describe('Hafen: geschlossener Kreislauf', () => {
  it('Lkw fahren wirklich, stoßen nicht zusammen und nirgends an', () => {
    for (const s of SHIPS) {
      const l = loopOf(s), w = warehouseOf(s); let gap = 99, bad = 0, moved = 0
      for (let t = 0; t < l.period; t += 0.5) {
        const p = Array.from({ length: TRUCKS }, (_, i) => truckPose(s, i, t)); if (!p[0].stopped) moved++
        for (let i = 0; i < TRUCKS; i++) for (let j = 0; j < TRUCKS; j++) if (i !== j) gap = Math.min(gap, Math.hypot(p[i].x - p[j].tx, p[i].z - p[j].tz))
        for (const [x, z] of [[p[0].x, p[0].z], [p[0].tx, p[0].tz]]) { for (const q of yardStacks()) if (Math.abs(x - q.x) < CT.wid / 2 + 1.3 && Math.abs(z - q.z) < CT.len / 2 + 1.3) bad++; if (x > w.x0 - 1.3 && x < w.x1 + 1.3 && z > w.z0 - 1.3 && z < w.z1 + 1.3) bad++ }
      }
      expect(gap).toBeGreaterThan(20); expect(bad).toBe(0); expect(moved).toBeGreaterThan(l.period)
    }
  })
  it('Kran legt genau auf den wartenden Lkw, der Stapler holt genau dort ab', () => {
    const s = SHIPS[1], l = loopOf(s), T1 = ((l.period - 2 * STOP) * (l.dGate - l.dCrane)) / l.len, a = truckPose(s, 0, DROP + 0.5), c = cranePose(s, DROP - 0.05), b = truckPose(s, 0, STOP + T1 + PICK - 0.1), f = forkPose(s, STOP + T1 + PICK - 0.1)
    expect(a.loaded).toBe(true); expect(Math.abs(a.tx - c.x)).toBeLessThan(0.3); expect(Math.abs(a.tz - s.z)).toBeLessThan(0.5); expect(Math.abs(b.tx - f.x)).toBeLessThan(0.3); expect(b.tz - f.z).toBeGreaterThan(3); expect(b.tz - f.z).toBeLessThan(6)
    expect(portBotPush(a.x + 0.5, a.z, 0.6, DROP + 0.5)).not.toBeNull()
  })
  it('Lagerhallen und Stellplätze lassen die Rennstrecke frei', () => { for (const s of SHIPS) { expect(warehouseOf(s).x1).toBeLessThan(785); for (const c of ['H-A1', 'H-C4']) { const p = slotPos(s, c)!; expect(p.x).toBeLessThan(784); expect(p.x).toBeGreaterThan(warehouseOf(s).x1 + 2) } expect(portPush(800, s.z + 107, -99, 0.3)).toBeNull() } })
})
