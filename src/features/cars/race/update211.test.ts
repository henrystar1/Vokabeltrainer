import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { placesOf } from './cabinSpec'
import { seating } from './cabinMates'
import { city, update211, update218 } from './city'
import { newWalker, pushAt, stepWalker } from './foot'
import { BAD, DECKS, LOUNGERS, POOLS, badSpot, badTop, inBath } from './freibad'
import { goldCoins } from './goldCoins'
import { makeGunModel } from './gunMesh'
import { GUN_ORDER } from './guns'
import { inWater, waterLevel } from './lake'
import { reloadPose, reloadSounds, RELOAD_SOUNDS } from './reload'
import { shotBlocked } from './shoot'

const at = (u: number, v: number) => [BAD.cx + u, BAD.cz + v] as const
const go = (u: number, v: number, h: number, s: number, y = 0) => { const [x, z] = at(u, v); let w = newWalker(x, z, h, y); for (let i = 0; i < s * 60; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false, run: false }, 1 / 60); return { ...w, u: w.x - BAD.cx, v: w.z - BAD.cz } }
describe('Update 211', () => {
  it('Freibad: neue Häuser hängen hinten an, der Park ist weg, keine Goldmünze im Wasser', () => {
    const l = city().buildings, n = update211().length, l0 = l.slice(0, l.length - update218().length)
    expect(l0.slice(-n).map((b) => [b.x, b.z])).toEqual(update211().map((b) => [b.x, b.z])); expect(city().parks.some((p) => p.x === BAD.cx && p.z === BAD.cz)).toBe(false)
    for (const c of goldCoins()) { expect(inBath(c.x, c.z)).toBe(false); if (c.on === 'boden' && Math.abs(c.x - BAD.cx) < 92 && Math.abs(c.z - BAD.cz) < 72) expect(pushAt(c.x, c.z, c.x, c.z, 0)).toBeNull() }
  })
  it('man kommt durch das Drehkreuz hinein, aber nicht durch den Zaun', () => {
    expect(go(1, -74, 0, 2).v).toBeGreaterThan(-67); expect(go(-30, -74, 0, 2).v).toBeLessThan(-69)
    expect(shotBlocked(BAD.cx + 94, 1.3, BAD.cz + 30, BAD.cx + 86, 1.3, BAD.cz + 30)).toBe(false) // Gitterzaun hält keine Kugeln auf
  })
  it('in den Becken schwimmt man und kommt am Rand wieder heraus', () => {
    for (const p of POOLS) { const [x, z] = at((p.u0 + p.u1) / 2, (p.v0 + p.v1) / 2); expect(inWater(x, z)).toBe(true); expect(waterLevel(x, z)).toBe(BAD.water) }
    expect(go(-50, -28, 0, 1.2).sw).toBe(true); const w = go(-50, -4, 0, 3); expect(w.v).toBeGreaterThan(0); expect(w.y).toBeGreaterThan(-0.2)
    for (const [u, v] of LOUNGERS) expect(inBath(...at(u, v))).toBe(false)
    for (const d of DECKS.filter((q) => q.kind === 'platte' && q.y0 < 4)) expect(badTop(...at((d.u0 + d.u1) / 2, (d.v0 + d.v1) / 2), 0)).toBe(-Infinity) // unten durch
    expect(badSpot(...at(52, -59), 0)?.a).toBe('kiosk')
  })
  it('Nachladen: jede Waffe beginnt und endet in Ruhe, nichts springt', () => {
    for (const k of GUN_ORDER) {
      const zero = reloadPose(k, null); expect(reloadPose(k, 0)).toEqual(zero); expect(reloadPose(k, 1)).toEqual(zero)
      let last = reloadPose(k, 0.0001), moved = 0
      for (let i = 1; i < 1000; i++) { const q = reloadPose(k, i / 1000); for (const f of ['dx', 'dy', 'dz', 'rz', 'ry', 'slide'] as const) expect(Math.abs(q[f] - last[f])).toBeLessThan(f === 'slide' ? 0.2 : 0.12); moved = Math.max(moved, Math.abs(q.rz) + Math.abs(q.rx)); last = q }
      expect(moved).toBeGreaterThan(0.3); expect(Math.abs(Math.sin(last.rx))).toBeLessThan(0.05)
      const all: string[] = []; for (let i = 0; i < 97; i++) all.push(...reloadSounds(k, i / 97, (i + 1) / 97)); expect(all).toEqual(RELOAD_SOUNDS[k].map(([, s]) => s))
    }
  })
  it('Waffen mit beweglichen Teilen haben Magazin und Verschluss', () => {
    for (const k of GUN_ORDER) { const g = makeGunModel(THREE, k, true); expect((g.userData.mag as THREE.Group).children.length).toBeGreaterThan(0); if (!['revolver', 'rocket'].includes(k)) expect((g.userData.slide as THREE.Group).children.length).toBeGreaterThan(0) }
  })
  it('Mitfahrer: alle sehen dieselbe Sitzordnung, jeder hat seinen Platz', () => {
    const a = seating('tom', ['zoe', 'max', 'eva']); expect(a).toEqual(seating('tom', ['eva', 'zoe', 'max'])); expect(a[0]).toEqual({ id: 'tom', seat: 0 }); expect(new Set(a.map((q) => q.seat)).size).toBe(4)
    expect(new Set(placesOf('limousine').map((q) => `${q.x}|${q.z}`)).size).toBeGreaterThanOrEqual(4)
  })
})
