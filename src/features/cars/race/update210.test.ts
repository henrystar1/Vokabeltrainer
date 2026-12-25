import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { carve } from './carve'
import { city } from './city'
import { newWalker, stepWalker } from './foot'
import { GUNS } from './guns'
import { climbK, gradient, hillH } from './mountains'
import { Recorder, pickCast, script, type Actor } from './replay'
import { shotBlocked, shotHit } from './shoot'
import { CABIN_SEATS, cabinSeat, pickSeat, seatAt, type Cabin } from './skiarea'
import { SNIPE } from './sniperHeli'
import { rearAt, rearRoute, rearSeat, rearWalk, REAR_T } from './swatDoors'

const actor = (id: string, k: Actor['k'], x: number, z = 0, v = 0): Actor => ({ id, k, kind: '', color: '', x, y: 0, z, h: 0, v })
describe('Update 210', () => {
  it('Dach und Wände halten Schüsse auf, draußen ist freie Bahn', () => {
    const b = city().buildings.find((q) => q.w > 20 && q.d > 20 && q.h > 8 && q.h < 40)!
    expect(shotBlocked(b.x + 6, b.h + 20, b.z + 6, b.x, 1.2, b.z)).toBe(true)
    const top = shotHit(b.x, b.h + 20, b.z, b.x, 1, b.z)
    expect(top.n[1]).toBe(1); expect(top.t).toBeGreaterThan(17); expect(top.t).toBeLessThan(23)
    expect(shotBlocked(180, 30, -107, 180, 1.2, -118)).toBe(false)
  })
  it('durch keine Hauswand wird in 1,5 m Abstand geschossen', () => {
    let n = 0
    for (const b of city().buildings.filter((q) => q.h > 8 && q.w > 12 && q.d > 12).slice(0, 60)) {
      // Ecke des Hauses: dort ist nie eine Tür
      const z = b.z + b.d / 2 - 0.8, x = b.x + b.w / 2
      if (shotBlocked(x + 1.5, 1.3, z, x - 1.5, 1.3, z)) n++
    }
    expect(n).toBeGreaterThan(50)
  })
  it('am Berg endet der Schuss am Hang und nicht in der Luft', () => {
    const x = 480, z = 1060, y = hillH(x, z) + 1.42
    expect(y).toBeGreaterThan(40)
    const up = shotHit(x, y, z, x, y, 1250) // waagerecht in den Berg hinein
    expect(up.ground).toBe(true); expect(up.t).toBeGreaterThan(0.5); expect(up.t).toBeLessThan(150)
    expect(shotHit(x, y, z, x, y + 5, z - 200).t).toBe(Infinity) // hinaus ins Freie
  })
  it('Scharfschütze macht 150 Schaden', () => { expect(GUNS.sniper.pf).toBe(150); expect(SNIPE.foot).toBe(150) })
  it('je steiler, desto langsamer bergauf', () => {
    expect(climbK(0.12, 0.12)).toBe(1); expect(climbK(0.4, 0.4)).toBeLessThan(climbK(0.3, 0.3)); expect(climbK(0.8, 0.8)).toBe(0); expect(climbK(0.3, 1.5)).toBe(0)
    type P = { x: number; z: number; x1: number; z1: number }; let steep = null as P | null, flat = null as P | null
    for (let k = 0; k < 90; k++) for (const r of [310, 250, 170]) { const x = 480 + Math.sin(k) * r, z = 1250 + Math.cos(k) * r, q = gradient(x, z); if (!steep && q.g > 0.8 && q.g < 1.05) steep = { x, z, x1: q.x, z1: q.z }; if (!flat && q.g > 0.05 && q.g < 0.1) flat = { x, z, x1: q.x, z1: q.z } }
    const run = (s: P) => { let w = newWalker(s.x, s.z, Math.atan2(s.x1, s.z1)); for (let i = 0; i < 60; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false, run: true }, 1 / 60); return Math.hypot(w.x - s.x, w.z - s.z) }
    expect(run(steep!)).toBeLessThan(1.5); expect(run(flat!)).toBeGreaterThan(4)
  })
  it('in der Gondel hat jeder seinen eigenen Platz', () => {
    const c: Cabin = { s: 0.5, docked: null, x: 10, y: 50, z: 900, h: 0.7 }, seats: Array<{ id: string; seat: number }> = []
    for (const id of ['a', 'b', 'c', 'd', 'e', 'f', 'g']) seats.push({ id, seat: pickSeat(null, id, seats) })
    expect(new Set(seats.map((s) => s.seat)).size).toBe(7)
    const p = CABIN_SEATS.map((_, i) => cabinSeat(c, i))
    p.forEach((a, i) => { expect(a.sit).toBe(true); expect(seatAt(c, a.x, a.z)).toBe(i); p.forEach((b, j) => { if (j > i) expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeGreaterThan(0.6) }) })
    // gleichzeitig eingestiegen: nur einer rückt
    expect(pickSeat(0, 'a', [{ id: 'b', seat: 0 }])).toBe(0); expect(pickSeat(0, 'b', [{ id: 'a', seat: 0 }])).toBe(1)
  })
  it('Türöffnung wird sauber aus der Karosserie geschnitten', () => {
    const area = (g: THREE.BufferGeometry) => { const q = g.index ? g.toNonIndexed() : g, p = q.getAttribute('position'), a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(); let s = 0; for (let i = 0; i < p.count; i += 3) { a.fromBufferAttribute(p, i); b.fromBufferAttribute(p, i + 1).sub(a); c.fromBufferAttribute(p, i + 2).sub(a); s += b.cross(c).length() / 2 } return s }
    const g = new THREE.PlaneGeometry(4, 4), r = carve(THREE, g, [{ x0: -0.5, x1: 0.5, y0: -1, y1: 1, z0: -1, z1: 1 }])
    expect(area(r)).toBeCloseTo(14, 3)
  })
  it('Mitfahrer steigen hinten ein, nie durch den Wagen', () => {
    for (const from of [{ x: 3, z: 1 }, { x: -3, z: 4 }, { x: 0.4, z: 6 }, { x: 0.5, z: -6 }]) {
      const r = rearRoute(from), w = rearWalk(r)
      for (let t = 0; t < w; t += 0.02) { const p = rearAt(t, r, 0); expect(Math.abs(p.x) < 1.2 && Math.abs(p.z) < 2.5).toBe(false) }
      const e = rearAt(w + REAR_T.end, r, 3), s = rearSeat(3); expect(e.done).toBe(true); expect(e.sit).toBe(1); expect(e.x).toBeCloseTo(s.x); expect(e.z).toBeCloseTo(s.z)
    }
    expect(new Set([0, 1, 2, 3, 4, 5, 6, 7].map((i) => { const s = rearSeat(i); return `${s.x},${s.z}` })).size).toBe(8)
  })
  it('Wiederholung: Schütze und Kugel, Überfahren oder nur der Ablauf', () => {
    expect(script({ how: 'schuss', jail: false, name: 'Max' }).map((s) => s.part)).toEqual(['schuetze', 'kugel', 'treffer'])
    expect(script({ how: 'auto', jail: false, name: 'Eva' }).map((s) => s.title)).toEqual(['Wiederholung', 'Überfahren von Eva'])
    expect(script({ how: 'sonst', jail: true }).map((s) => s.part)).toEqual(['lauf', 'fest'])
    const rec = new Recorder(), me = { x: 0, y: 0, z: 0, h: 0, v: 0, foot: true, ph: 0, gun: '' }
    for (let i = 0; i < 60; i++) rec.tick(i * 0.05, () => ({ me, acts: [actor('max', 'spieler', 26), actor('eva', 'auto', 5, 0, 20)] }))
    rec.shot({ by: 'max', sniper: false, x: 26, y: 1.4, z: 0, tx: 0, ty: 1.2, tz: 0, t: 2.9, hit: true })
    rec.kill = { how: 'schuss', by: 'max', name: 'Max', t: 2.9 }
    const tape = rec.tape()!, s = tape.sniper()!; expect(tape.shooter(s)?.id).toBe('max')
    rec.kill = { how: 'auto', by: 'eva', name: 'Eva', t: 2.9 }; expect(rec.tape()!.sniper()).toBeNull()
    expect(pickCast(tape.at(2.9).acts, me, 'eva')[0].id).toBe('eva')
  })
})
