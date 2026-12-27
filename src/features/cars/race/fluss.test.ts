import { describe, expect, it } from 'vitest'
import { BRUECKEN, LAEUFE, aufBruecke, brueckenSchritt, imFluss, imKanal, kanalBoot, kanteZu, laufY } from './fluss'
import { city, tunnelD } from './city'
import { buildingAt } from './interior'
import { inWater, lakeEject } from './lake'
import { goldCoins } from './goldCoins'
const zu = () => { for (const b of BRUECKEN) { b.auf = 0; b.zu = false; b.t = 0 } }
describe('Update 224: Flüsse in der Stadt', () => {
  it('kein Haus, kein Tunnel und keine Münze im Wasser', () => {
    for (const l of LAEUFE) if (l.id !== 'kanal') for (let a = l.a0 + 2; a < l.a1 - 2; a += 3) for (let p = -l.hw + 0.5; p < l.hw; p += 2.5) { const x = l.axis === 'x' ? a : l.c + p, z = l.axis === 'x' ? l.c + p : a; expect(buildingAt(x, z)).toBeNull(); if (x < 370) expect(tunnelD(x, z)).toBe(0) }
    for (const c of goldCoins()) if (c.on === 'boden') expect(imKanal(c.x, c.z)).toBe(false)
  })
  it('kein Haus steht auf der Promenade', () => { for (const b of city().buildings) if (b.w > 1) for (const [sx, sz] of [[-1, -1], [1, -1], [-1, 1], [1, 1], [0, 0]]) expect(imKanal(b.x + (sx * b.w) / 2, b.z + (sz * b.d) / 2, -3)).toBe(false) })
  it('ein Boot fährt vom Stadthafen rundherum bis in den See', () => {
    zu(); let x = 670, z = 540, vor = { x, z }, k = 0; const weg = [[-540, 540], [-540, -540], [430, -540]]
    for (let t = 0; t < 900 && k < 3; t += 1 / 20) { const dx = weg[k][0] - x, dz = weg[k][1] - z, d = Math.hypot(dx, dz); if (d < 2) { k++; continue } const v = Math.min(12, d * 2) / 20, nx = x + (dx / d) * v, nz = z + (dz / d) * v, q = kanalBoot(nx, nz, vor); x = q ? q.x : nx; z = q ? q.z : nz; vor = { x, z }; expect(inWater(x, z)).toBe(true); brueckenSchritt(1 / 20, [vor], () => false) } expect(k).toBe(3); zu()
  })
  it('das Boot kommt nicht durch die Mauer, Autos landen am Ufer', () => { zu(); expect(kanalBoot(60, 548, { x: 60, z: 545 })).toEqual({ x: 60, z: 546.3, hit: true }); const e = lakeEject(60, 541)!; expect(inWater(e.x, e.z)).toBe(false); expect(imFluss(60, 541)).toBe(true); expect(aufBruecke(0, 540)).toBe(true); expect(imFluss(0, 540)).toBe(false) })
  it('offene Brücken sperren ihr Straßenstück, der Wasserstand hat keinen Sprung', () => { zu(); const b = BRUECKEN.find((q) => q.id === 'str' && q.axis === 'x' && q.z0 > 0 && q.x0 < 0 && q.x1 > 0)!; b.zu = true; expect(kanteZu({ i: 0, j: 4 }, { i: 0, j: 5 })).toBe(true); expect(kanteZu({ i: 0, j: 5 }, { i: 0, j: 4 })).toBe(true); expect(kanteZu({ i: 1, j: 4 }, { i: 1, j: 5 })).toBe(false); zu(); for (let x = 320; x < 410; x++) expect(Math.abs(laufY(x + 1, -540) - laufY(x, -540))).toBeLessThan(0.05) })
})
