import { describe, expect, it } from 'vitest'
import { flotte, freierKurs, nassFrei, umDieMole } from './wasserjagd'
import { SCHWIMM_ZEIT, sinkLage } from './lake'
import { STREIFEN, VERSTECKE, BUCHT, MUTTER, hoerweite } from './stilleSys'
import { bootStoss, traegerLage, vomSchiff } from './meer'
import { inSea, waterBed } from './lake'
describe('Jagd auf dem Wasser', () => {
  it('mehr Sterne, mehr Boote; das Armeeboot kommt ab vier Sternen', () => { expect(flotte(0)).toEqual({ policeboat: 0, swatboat: 0, armyboat: 0 }); expect(flotte(1).policeboat).toBe(1); expect(flotte(3).swatboat).toBe(1); expect(flotte(3).armyboat).toBe(0); expect(flotte(4).armyboat).toBe(1) })
  it('Boote finden um die Mole herum bis in den Fischerhafen', () => {
    for (const [sx, sz] of [[867, 712], [1040, 720], [1100, 300], [900, 560]]) { let x = sx, z = sz, h = 0, e = 1e9; const v = 20; for (let i = 0; i < 60 * 90 && e > 12; i++) { const um = umDieMole(x, z, 880, 648), k = freierKurs(x, z, um ? Math.atan2(um.x - x, um.z - z) : Math.atan2(880 - x, 648 - z), v), d = Math.atan2(Math.sin(k - h), Math.cos(k - h)); h += Math.max(-1.7 / 60, Math.min(1.7 / 60, d * 0.05)); const nx = x + (Math.sin(h) * v * (1 - 0.55 * Math.min(1, Math.abs(d) / 1.6))) / 60, nz = z + (Math.cos(h) * v * (1 - 0.55 * Math.min(1, Math.abs(d) / 1.6))) / 60; if (nassFrei(nx, nz, 2)) { x = nx; z = nz } else h += 2.2 / 60; e = Math.hypot(x - 880, z - 648) } expect(e, `von ${sx},${sz}`).toBeLessThan(12) }
  })
  it('ein Auto schwimmt erst, kippt mit dem Motor nach unten und geht dann unter', () => { expect(sinkLage(3, 10).y).toBeGreaterThan(-1.1); expect(sinkLage(8, 10).nick).toBeGreaterThan(sinkLage(3, 0).nick); expect(sinkLage(SCHWIMM_ZEIT + 2.5, 10).y).toBeLessThan(-3) })
})
describe('Stille Fracht', () => {
  it('Verstecke, Mutterschiff und Bucht liegen frei im tiefen Wasser', () => { for (const v of VERSTECKE) { expect(inSea(v.x, v.z, v.r)).toBe(true); expect(-waterBed(v.x, v.z)).toBeGreaterThan(18); for (let t = 0; t < 460; t += 5) { const w = vomSchiff(traegerLage(t), 0, 0); expect(Math.hypot(w.x - v.x, w.z - v.z)).toBeGreaterThan(190) } } expect(-waterBed(MUTTER.x, MUTTER.z)).toBeGreaterThan(22); expect(-waterBed(BUCHT.x, BUCHT.z)).toBeGreaterThan(5); expect(bootStoss(BUCHT.x, BUCHT.z, 6)).toBeNull(); expect(STREIFEN.length).toBe(4) })
  it('leise, tief und versteckt hört einen das Sonar kaum', () => { expect(hoerweite(17, 5, false)).toBeGreaterThan(200); expect(hoerweite(5, 35, false)).toBeLessThan(75); expect(hoerweite(1, 35, true)).toBeLessThan(10) })
})
