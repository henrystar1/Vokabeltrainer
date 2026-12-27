import { describe, expect, it } from 'vitest'
import { CARRY, CS, HACKS, LASERS, laserHit, laserSpan, mergeCasino, newCasino, onWay, readCasino, vaultOpen, ventWay, wayLen } from './casino'
import { CASINO, HEHLER, city, update200, update201, update202, update205, update207, update211, update218 } from './city'
import { COINS, goldCoins } from './goldCoins'
import { buildingAt } from './interior'
import { BANK_VALUE, CASINO_VALUE, MAX_PAY, bankShare, fencePrice } from './lootValue'
import { pois } from './poi'
import { SHOP_SIZE, shopPlan } from './shopPlan'
import { shopView } from '../../shop/shopView'
import type { ShopItem } from '../../../types'

describe('Beute nach Wert', () => {
  it('Bank: der ganze Tresor ergibt genau 2500, geteilt durch die Räuber', () => {
    const l = pois().find((p) => p.kind === 'bank')!.loot!, sum = l.reduce((a, q) => a + BANK_VALUE[q.kind], 0); expect(sum).toBe(MAX_PAY.bank)
    expect(bankShare(640, 1)).toBe(640); expect(bankShare(2500, 2)).toBe(1250); expect(bankShare(300, 4)).toBe(300)
  })
  it('Hehler: schnelle, heile Autos bringen mehr, immer 100 bis 600', () => {
    expect(fencePrice('hypercar')).toBeGreaterThan(fencePrice('kleinwagen')); expect(fencePrice('gt', 80)).toBeLessThan(fencePrice('gt')); for (const k of ['oldtimer', 'bus', 'hyperbike', 'kombi']) for (const d of [0, 100]) { const v = fencePrice(k, d); expect(v).toBeGreaterThanOrEqual(100); expect(v).toBeLessThanOrEqual(600); expect(v % 10).toBe(0) }
  })
})
describe('Casino und Hehler in der Stadt', () => {
  const p = pois().find((q) => q.kind === 'casino')!
  it('neue Häuser stehen ganz hinten in der Liste, das Casino hat Beute, Türen und einen freien Weg', () => {
    const n = update200().length + update201().length + (update202().length + update205().length + update207().length + (update211().length + update218().length)), l = city().buildings; expect(l[l.length - n]).toBe(p.b); expect([p.b.w, p.b.d, p.b.h]).toEqual(SHOP_SIZE.casino)
    expect(p.loot).toHaveLength(16); expect(p.loot!.reduce((a, q) => a + CASINO_VALUE[q.kind], 0)).toBe(5000); expect(p.gate && p.gate2).toBeTruthy()
    const vals = p.loot!.map((q) => CASINO_VALUE[q.kind]).sort((a, b) => b - a).slice(0, CARRY).reduce((a, b) => a + b, 0); expect(vals).toBeLessThanOrEqual(MAX_PAY.casino)
    const hit = (u: number, v: number) => p.solids.some((s) => s !== p.gate && s !== p.gate2 && !s.deco && (s.y0 ?? 0) < 1.5 && p.b.x + u > s.x0 - 0.3 && p.b.x + u < s.x1 + 0.3 && p.b.z + v > s.z0 - 0.3 && p.b.z + v < s.z1 + 0.3)
    for (let u = CS.vent.u; u < 10.5; u += 0.4) expect(hit(u, 6.7), `Gang ${u}`).toBe(false)
    for (let v = 1.6; v < 7; v += 0.4) expect(hit(-23.5, v), `Tür ${v}`).toBe(false)
    for (let v = -19; v < 1.6; v += 0.4) if (hit(-17.9, v)) throw new Error(`Saal ${v} ${JSON.stringify(p.solids.filter((q) => p.b.x - 17.9 > q.x0 - 0.3 && p.b.x - 17.9 < q.x1 + 0.3 && p.b.z + v > q.z0 - 0.3 && p.b.z + v < q.z1 + 0.3).map((q) => [q.x0 - p.b.x, q.x1 - p.b.x, q.z0 - p.b.z, q.z1 - p.b.z, q.h]))}`); for (let u = -23.5; u < -17.8; u += 0.4) expect(hit(u, 1.2)).toBe(false)
    for (const q of p.loot!) { let ok = false; for (let a = 0; a < 6.28; a += 0.3) ok ||= !hit(q.x - p.b.x + Math.cos(a) * 1.6, q.z - p.b.z + Math.sin(a) * 1.6); expect(ok).toBe(true) }
  })
  it('in die Garage kann man geradeaus hineinfahren, am Landeplatz steht nichts', () => {
    const g = HEHLER.garage; for (let z = g.z - 26; z < g.z + 5; z += 0.5) for (const x of [-1.6, 0, 1.6]) expect(buildingAt(g.x + x, z)).toBeNull()
    expect(buildingAt(g.x - 8.6, g.z)).not.toBeNull(); for (const q of [HEHLER.land, CASINO.pad]) for (let a = 0; a < 6.3; a += 0.4) expect(buildingAt(q.x + Math.cos(a) * 6.5, q.z + Math.sin(a) * 6.5)).toBeNull()
    for (const q of [{ x: CASINO.cx, z: CASINO.cz }, { x: HEHLER.cx, z: HEHLER.cz }]) expect(city().parks.some((k) => k.x === q.x && k.z === q.z)).toBe(false)
  })
})
describe('Casino-Raub', () => {
  it('jede Lasersperre hat Lücken, durch die man kommt, und trifft sonst', () => {
    LASERS.forEach((q, i) => { let free = 0, hit = 0; for (let t = 0; t < 12000; t += 50) { if (laserHit(q.u - 0.3, q.u + 0.3, 4.4, t) === i) hit++; else free++; const s = laserSpan(i, t); if (s) { expect(s[0]).toBeGreaterThanOrEqual(CS.hall.v0 - 0.01); expect(s[1]).toBeLessThanOrEqual(CS.hall.v1 + 0.01) } } expect(free).toBeGreaterThan(40); expect(hit).toBeGreaterThan(40) })
    expect(laserHit(-26, -25, 6, 0)).toBe(-1)
  })
  it('der gemeinsame Stand wächst nur, Unsinn wird abgewiesen', () => {
    const now = 1e12, j = newCasino('a', ['b', 'c', 'd', 'e', 'a'], 'leise', now); expect(j.crew).toEqual(['a', 'b', 'c', 'd'])
    const x = { ...j, hack: 2, taken: 5 }, y = { ...j, hack: 1, alarm: true, taken: 8 }; expect(mergeCasino(x, y)).toEqual(mergeCasino(y, x)); expect(mergeCasino(x, y)).toMatchObject({ hack: 2, alarm: true, taken: 13, door: false }); expect(vaultOpen({ ...j, hack: HACKS, open: 1 })).toBe(true)
    expect(readCasino(JSON.parse(JSON.stringify(x)) as Record<string, unknown>, now + 5)).toEqual(x); for (const q of [{}, { ...x, plan: 'x' }, { ...x, at: 5 }, { ...x, crew: [3] }]) expect(readCasino(q, now)).toBeNull(); expect(mergeCasino(x, { ...y, id: 'z' })).toBe(x)
  })
  it('die Lüftung führt vom Hof in den Gang', () => { const w = ventWay(), e = onWay(w, wayLen(w)); expect(onWay(w, 0)[2]).toBeGreaterThan(CS.D); expect(e[2]).toBeLessThan(CS.hall.v1); expect(e[2]).toBeGreaterThan(CS.hall.v0) })
  it('Grundriss passt zum Plan', () => { expect(shopPlan('casino', 28, 20)!.loot).toHaveLength(16) })
})
describe('Goldene Münzen', () => {
  it('200 feste Plätze, keine im Haus, keine doppelt', () => {
    const l = goldCoins(); expect(l).toHaveLength(COINS); expect(new Set(l.map((c) => `${c.x},${c.z}`)).size).toBe(COINS)
    for (const c of l) if (c.on === 'dach') expect(c.y).toBeGreaterThan(5); else expect(buildingAt(c.x, c.z)).toBeNull()
    expect(l.filter((c) => c.on === 'dach').length).toBeGreaterThan(30)
    // Die Nummern werden gespeichert: Reihenfolge darf sich nie ändern
    expect([0, 77, 199].map((i) => [l[i].x, l[i].z])).toEqual([[-345, -315], [-224, -663], [561, 279]])
  })
})
describe('Shop', () => {
  const I = (id: string, price: number, o: Partial<ShopItem> = {}) => ({ id, kind: 'tag', name: id, price, sort: 0, owned: false, equipped: false, ...o }) as ShopItem
  const l = [I('c', 900), I('lim', 500, { limited: 4, taken: 1 }), I('weg', 100, { limited: 4, taken: 4 }), I('a', 200, { owned: true }), I('tag_u100', 1, { claim_only: true })], ids = (...q: Parameters<typeof shopView> extends [unknown, ...infer R] ? R : never) => shopView(l, ...q).map((i) => i.id)
  it('limitierte Artikel stehen nach Preis dazwischen, Vergriffenes am Ende', () => { expect(ids('alle', 'shop', 600)).toEqual(['tag_u100', 'a', 'lim', 'c', 'weg']); expect(ids('alle', 'ab', 0)[0]).toBe('c') })
  it('Filter', () => { expect(ids('limitiert', 'auf', 0)).toEqual(['tag_u100', 'weg', 'lim']); expect(ids('kaufbar', 'auf', 600)).toEqual(['lim']); expect(ids('mein', 'auf', 0)).toEqual(['a']) })
})
