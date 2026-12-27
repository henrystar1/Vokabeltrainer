import { afterEach, describe, expect, it } from 'vitest'
import { AUSWEISE, GARAGE, HAUS, SCHALTER, TOR, TUERME, V_AUTOS, V_POOLS, inVilla, rammt, sichtFrei, vStand, villaPush, villaRaum, villaTop } from './villa'
import { groundAt, newWalker, pushAt, stepWalker, type Walker } from './foot'
import { hillH } from './mountains'
import { trees } from './forest'
import { inWater, waterBed } from './lake'
afterEach(() => { vStand.tor = 0; vStand.kaputt = false; vStand.rollo = 0 })
const lauf = (w: Walker, zx: number, zz: number, s = 25): Walker => { for (let t = 0; t < s && Math.hypot(w.x - zx, w.z - zz) > 0.5; t += 1 / 30) w = stepWalker({ ...w, h: Math.atan2(zx - w.x, zz - w.z) }, { fwd: true, back: false, left: false, right: false }, 1 / 30); return w }
describe('Admin-Villa', () => {
  it('das Grundstück ist eben und ohne Bäume, die Zufahrt auch', () => { for (let x = -1175; x < -815; x += 10) expect(Math.abs(hillH(x, 115))).toBeLessThan(0.02); for (let z = 40; z < 195; z += 15) expect(Math.abs(hillH(-1100, z))).toBeLessThan(0.02); for (const t of trees()) expect(inVilla(t.x, t.z, -4)).toBe(false) })
  it('das Tor hält Fußgänger auf und lässt sie offen durch', () => { let w = lauf(newWalker(-995, 115, 0), -1015, 115, 6); expect(w.x).toBeGreaterThan(TOR.x); vStand.tor = 1; w = lauf(newWalker(-995, 115, 0), -1015, 115, 8); expect(w.x).toBeLessThan(-1014) })
  it('man kommt durch die Halle über die Treppe bis zu den Ausweisen und auf den Balkon', () => {
    let w = lauf(newWalker(-1075, 115, 0), -1088, 115); w = lauf(w, SCHALTER.x, SCHALTER.z + 0.8); expect(w.y).toBeCloseTo(HAUS.y0); w = lauf(w, -1088, 117); w = lauf(w, -1088, 121); w = lauf(w, -1104, 121); expect(w.y).toBeCloseTo(HAUS.y1, 1); w = lauf(w, -1110, 118); w = lauf(w, -1109.8, 127); w = lauf(w, AUSWEISE.x, AUSWEISE.z); expect(Math.hypot(w.x - AUSWEISE.x, w.z - AUSWEISE.z)).toBeLessThan(0.8); expect(w.y).toBeCloseTo(HAUS.y1, 1)
    w = lauf(w, -1109.8, 127); w = lauf(w, -1110, 115); w = lauf(w, -1127, 115); expect(w.x).toBeLessThan(-1125); expect(w.y).toBeCloseTo(HAUS.y1, 1)
  })
  it('alle Räume im Erdgeschoss sind erreichbar, geschlossene Rollläden sperren', () => { let w = lauf(newWalker(-1135, 96, 0), -1122, 96); w = lauf(w, -1109.8, 102); w = lauf(w, -1109.8, 128); expect(w.z).toBeGreaterThan(127); vStand.rollo = 1; w = lauf(newWalker(-1135, 96, 0), -1118, 96, 8); expect(w.x).toBeLessThan(HAUS.x0) })
  it('Autos stehen frei in der Garage, Pools sind Wasser', () => { for (const a of V_AUTOS) { expect(villaPush(a.x, a.z, -99, 1)).toBeNull(); expect(a.x).toBeLessThan(GARAGE.x1 - 2) } for (const p of V_POOLS) { const x = (p.x0 + p.x1) / 2, z = (p.z0 + p.z1) / 2; expect(inWater(x, z)).toBe(true); expect(waterBed(x, z)).toBeLessThan(-1) } expect(villaTop(TUERME[0].x, TUERME[0].z, 7.4)).toBeCloseTo(7.4); expect(groundAt(-1100, 115, 9.6, 0)).toBeCloseTo(HAUS.dach); expect(pushAt(-1005, 60, -1000, 60, 0)).not.toBeNull(); expect(villaRaum(-1100, 0.3, 95)).not.toBeNull() })
  it('Rammen braucht Tempo, Scharfschützen sehen den Hof, aber nicht durch Wände', () => { expect(rammt(-1001, 115, -Math.PI / 2, 5, 4.6)).toBe(false); expect(rammt(-1001, 115, -Math.PI / 2, 16, 4.6)).toBe(true); expect(rammt(-1001, 130, -Math.PI / 2, 16, 4.6)).toBe(false); const t = TUERME[2]; expect(sichtFrei(t.x, 8.9, t.z, -1040, 1.2, 100)).toBe(true); expect(sichtFrei(t.x, 8.9, t.z, -1118, 1.2, 143)).toBe(false) })
})
