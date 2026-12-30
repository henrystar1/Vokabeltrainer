import { describe, expect, it } from 'vitest'
import { BOGEN, BUDE, FRACHT, HS_BODEN, INSEL_S, KAI_O, KONZERT, LANDUNG, MUSEUM_SUB, PLAZA_LIFT, PONTON, SEGLER, SPEICHER, UFER, bogenY, hsPush, hsStrahl, hsTop, wellen } from './hafenstadt'
import { UBOOT_SPEC, aufPier, bootStoss, deckHoch, deckPush, deckTop, tauchSchritt, type Tauch } from './meer'
import { SEA_Y, inSea, inWater, waterBed } from './lake'
import { hillH } from './mountains'
const geh = (x: number, z: number, y: number, dx: number, dz: number, n: number) => { for (let i = 0; i < n; i++) { const p = deckPush(x + dx, z + dz, y, 0.35); x += dx + (p ? p.nx * p.depth : 0); z += dz + (p ? p.nz * p.depth : 0); y = Math.max(-9, deckTop(x, z, y)) } return { x, z, y } }
describe('Hafenstadt', () => {
  it('der Boden ist trocken, nirgends ragt das Gelände heraus', () => { for (const q of HS_BODEN) for (let x = q.x0 + 0.5; x < q.x1; x += 5) for (let z = q.z0 + 0.5; z < q.z1; z += 5) { expect(inWater(x, z), `${x},${z}`).toBe(false); expect(hillH(x, z)).toBeLessThan(0.06); expect(deckTop(x, z, 0.1)).toBeGreaterThanOrEqual(0) } expect(aufPier(937, 790)).toBe(false); expect(inWater(937, 790)).toBe(true) })
  it('die Häuser stehen auf festem Boden und nicht im Fleet', () => { for (const s of [...SPEICHER, KONZERT, LANDUNG]) { const p = [UFER, INSEL_S, KAI_O].find((q) => s.x0 >= q.x0 && s.x1 <= q.x1 && s.z0 >= q.z0 && s.z1 <= q.z1); expect(p).toBeTruthy(); expect(hsPush((s.x0 + s.x1) / 2, s.z0 + 0.2, 0.1, 0.3)).not.toBeNull() } })
  it('von der Straße durch die Landungsbrücken bis auf den Ponton, den Dreimaster und die Brücke über das Fleet', () => {
    const a = geh(962, 755, 0.05, 0.12, 0, 380); expect(a.x).toBeGreaterThan(1005); expect(a.y).toBeCloseTo(0.05)
    const b = geh(1007, 742, 0.05, 0.1, 0, 110); expect(b.y).toBeCloseTo(SEGLER.deck); const f = geh(892, 849.4, 0.05, 0.1, 0, 195); expect(f.y).toBeCloseTo(FRACHT.deck); const o = BOGEN[1], c = geh(o.x0 - 1.5, 785, 0.05, 0.1, 0, 96); expect(c.y).toBeGreaterThan(2); const g = geh(o.x0 - 1.5, 785, 0.05, 0.1, 0, 200); expect(g.y).toBeCloseTo(0.05); expect(bogenY(o, (o.x0 + o.x1) / 2)).toBeGreaterThan(2.5)
  })
  it('Boote kommen von Norden bis tief in beide Fleete, aber nicht durch die Kaimauer', () => { for (const x of [874, 937]) for (let z = 856; z > 752; z -= 2) { expect(bootStoss(x, z, 1.6), `${x},${z}`).toBeNull(); expect(inSea(x, z, 2)).toBe(true); expect(-waterBed(x, z)).toBeGreaterThan(1) }; expect(bootStoss(905, 851, 2)).not.toBeNull(); expect(bootStoss(PONTON.x1, 800, 2)).not.toBeNull() })
  it('das Museums-U-Boot liegt tief genug und kommt aus eigener Kraft aufs offene Meer', () => {
    expect(inSea(MUSEUM_SUB.x, MUSEUM_SUB.z, 5)).toBe(true); for (const d of [-32, 0, 32]) expect(-waterBed(MUSEUM_SUB.x, MUSEUM_SUB.z + d)).toBeGreaterThan(UBOOT_SPEC.unten + 0.5)
    let q: Tauch = { x: MUSEUM_SUB.x, y: SEA_Y - 1.2, z: MUSEUM_SUB.z, h: MUSEUM_SUB.h, p: 0, r: 0, v: 0, vy: 0, w: 0 }; const welt = { grund: (x: number, z: number) => SEA_Y + waterBed(x, z), spiegel: SEA_Y, stoss: () => null, wasser: (x: number, z: number) => inSea(x, z, 3) }
    for (let t = 0; t < 40; t += 1 / 60) q = tauchSchritt(q, { gas: 1, dreh: t < 6 ? 1 : 0, tief: 0 }, UBOOT_SPEC, 1 / 60, welt).q; expect(Math.hypot(q.x - MUSEUM_SUB.x, q.z - MUSEUM_SUB.z)).toBeGreaterThan(300); expect(q.x).toBeGreaterThan(1200)
  })
  it('Plaza, Aufzug, Bude und Kugeln', () => { const p = PLAZA_LIFT; expect(hsTop(p.oben.x, p.oben.z, p.oben.y)).toBe(KONZERT.sockel); expect(hsPush(p.oben.x, p.oben.z, p.oben.y, 0.35)).toBeNull(); expect(hsPush(p.unten.x, p.unten.z, 0.05, 0.35)).toBeNull(); expect(hsPush(BUDE.x, BUDE.z - 2.4, 0, 0.35)).toBeNull(); expect(deckHoch(975, 828)).toBeGreaterThan(45); expect(hsStrahl(905, 1.5, 770, 940, 1.5, 770)).not.toBeNull(); expect(hsStrahl(904, 1.5, 752, 904, 1.5, 830)).toBeNull(); for (let u = 0; u <= 1; u += 0.1) for (let v = 0; v <= 1; v += 0.1) expect(wellen(u, v)).toBeGreaterThan(45) })
})
