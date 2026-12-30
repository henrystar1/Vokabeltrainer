import { describe, expect, it } from 'vitest'
import { H_TUEREN, ORT, RAEUME, feste, raumAt, raumBoden, raumClamp, tueren, type RaumId } from './raum'
import { deckPush, deckTop } from './meer'
import { portTop } from './port'
import * as THREE from 'three'
import { PLAETZE, RUNDE, botSteuer, chefVon, makeCrew, type CrewDeps } from './crewSys'
import { inSea, SEA_Y, waterBed } from './lake'
const ids = Object.keys(RAEUME) as RaumId[]
/** Welche Stellen erreicht man vom Eingang aus zu Fuß? Raster von 25 cm */
const erreichbar = (id: RaumId): Set<string> => { const r = RAEUME[id], o = ORT[id], k = (u: number, v: number) => `${Math.round(u * 4)},${Math.round(v * 4)}`, frei = (u: number, v: number) => { const y = raumBoden(o.x + u, o.z + v, o.y + 0.9), c = raumClamp(o.x + u, o.z + v, y, 0.3); return Math.hypot(c.x - o.x - u, c.z - o.z - v) < 0.02 }, l: Array<[number, number]> = [[Math.round(r.ein.u * 4) / 4, Math.round(r.ein.v * 4) / 4]], da = new Set([k(...l[0])]); while (l.length) { const [u, v] = l.pop()!; for (const [a, b] of [[0.25, 0], [-0.25, 0], [0, 0.25], [0, -0.25]]) { const q = k(u + a, v + b); if (!da.has(q) && Math.abs(u + a) < r.W && Math.abs(v + b) < r.L && frei(u + a, v + b)) { da.add(q); l.push([u + a, v + b]) } } } return da }
describe('Innenräume', () => {
  it('jeder Raum hat seine eigene Höhe und einen freien Eingang', () => { for (const id of ids) { const r = RAEUME[id], o = ORT[id]; expect(raumAt(o.y)?.id).toBe(id); expect(raumAt(o.y + r.H)?.id ?? id).toBe(id); const c = raumClamp(o.x + r.ein.u, o.z + r.ein.v, o.y); expect(Math.hypot(c.x - o.x - r.ein.u, c.z - o.z - r.ein.v), id).toBeLessThan(0.02); expect(feste(r).length).toBeGreaterThan(0) } })
  it('jede Stelle ist zu Fuß erreichbar', () => { for (const id of ids) { const da = erreichbar(id); for (const s of RAEUME[id].stellen) { let ok = false; for (const q of da) { const [a, b] = q.split(',').map((n) => Number(n) / 4); if (Math.hypot(a - s.u, b - s.v) < (s.r ?? 1.7) - 0.1) { ok = true; break } } expect(ok, `${id}: ${s.t || JSON.stringify(s.w)}`).toBe(true) } } })
  it('alle Türen liegen auf begehbarem Boden und nicht in einer Wand', () => { for (const t of tueren()) { expect(deckPush(t.x, t.z, t.y + 0.02, 0.3), t.id).toBeNull(); expect(Math.max(deckTop(t.x, t.z, t.y + 0.3), portTop(t.x, t.z, t.y + 0.3)), t.id).toBeCloseTo(t.y, 0) } expect(H_TUEREN.length).toBe(10) })
})
describe('U-Boot-Crew', () => {
  it('der Dienstälteste rechnet, bei Gleichstand entscheidet die Kennung auf allen Geräten gleich', () => {
    expect(chefVon(new Map([['b', { seit: 5 }], ['a', { seit: 9 }]]))).toBe('b')
    expect(chefVon(new Map([['b', { seit: 5 }], ['a', { seit: 5 }]]))).toBe('a'); expect(chefVon(new Map([['a', { seit: 5 }], ['b', { seit: 5 }]]))).toBe('a'); expect(chefVon(new Map())).toBe('')
  })
  it('die Rundfahrt führt überall durch tiefes Wasser', () => { RUNDE.forEach(([x, z], i) => { const [a, b] = RUNDE[(i + 1) % RUNDE.length]; for (let k = 0; k <= 20; k++) { const X = x + ((a - x) * k) / 20, Z = z + ((b - z) * k) / 20; expect(inSea(X, Z, 8), `${X}/${Z}`).toBe(true); expect(-waterBed(X, Z), `${X}/${Z}`).toBeGreaterThan(5) } }) })
  it('der Bot dreht zum Ziel, hält Abstand zu Hindernissen und schießt nur mit freier Bahn nach vorn', () => {
    const b = { x: 1250, y: SEA_Y - 3, z: 300, h: 0, v: 8 }
    expect(botSteuer(b, { x: 1350, z: 300 }, true, () => true).dreh).toBeGreaterThan(0.5); expect(botSteuer(b, { x: 1350, z: 300 }, true, () => true).schuss).toBe(false); expect(botSteuer(b, { x: 1250, z: 450 }, true, () => true).schuss).toBe(true)
    expect(Math.abs(botSteuer(b, { x: 1250, z: 500 }, false, (x) => Math.abs(x - 1250) > 10).dreh)).toBeGreaterThan(0.3); expect(botSteuer({ ...b, v: 0 }, null, false, () => true).gas).toBe(0)
  })
})
describe('U-Boot mit zwei Geräten', () => {
  const geraete = () => {
    const l: Array<{ c: ReturnType<typeof makeCrew>; p: { x: number; y: number; z: number; h: number; ok: boolean; fuss: boolean; lvl?: number }; boot: ReturnType<CrewDeps['boot']>; hp: number; rohre: number[]; schuss: number; modus: string; ein: { gas: number; dreh: number; tief: number; feuer: boolean }; job: number | null }> = []
    for (const id of ['a', 'b']) {
      const g = { p: { x: 1008, y: 0, z: 814, h: 0, ok: true, fuss: true }, boot: { x: 1250, y: SEA_Y - 3, z: 300, h: 0, v: 0, w: 0, p: 0, r: 0 }, hp: 100, rohre: [0, 0], schuss: 0, modus: '', ein: { gas: 0, dreh: 0, tief: 0, feuer: false }, job: null } as unknown as (typeof l)[number], nix = () => undefined
      g.c = makeCrew({ THREE, root: new THREE.Group(), bau: { mach: () => new THREE.Group() } as unknown as CrewDeps['bau'], ich: () => g.p, id, name: () => id, setFuss: (q) => { Object.assign(g.p, q) }, figur: () => new THREE.Group(), selbst: () => new THREE.Group(), pose: nix, say: nix, ton: nix, blende: nix, senden: (q) => { const t = JSON.parse(JSON.stringify(q)) as Record<string, unknown>; for (const o of l) if (o !== g) o.c.empfang(t, id) }, knall: nix, blasen: nix, spritz: nix, eingabe: () => g.ein, raum: () => null, boot: () => g.boot, setBoot: (q) => { g.boot = q }, hp: () => g.hp, setHp: (n) => { g.hp = n }, rohre: () => g.rohre, feuer: (i) => { g.schuss++; g.rohre[i] = 6; return true }, heim: nix, schiffe: () => [], spiegel: nix, job: () => g.job, starte: () => { g.job = 0; return true }, ende: () => { g.job = null }, modus: () => g.modus, setModus: (m) => { g.modus = m }, sub: new THREE.Group() }); l.push(g)
    }
    let sec = 0; const lauf = (s: number) => { for (let i = 0; i < s * 20; i++) { sec += 0.05; for (const g of l) g.c.tick(0.05, sec) } }, geh = (g: (typeof l)[number], st: string) => { const q = PLAETZE.find((e) => e.id === st)!; g.p.x = ORT.uboot.x + q.u * 0.6; g.p.z = ORT.uboot.z + q.v - 0.4 * Math.sign(q.v || 1); const a = g.c.aktion(); a?.tu(); return a?.t }
    l[0].c.rein(); lauf(2); l[1].c.rein(); lauf(2); return { a: l[0], b: l[1], lauf, geh }
  }
  it('genau ein Gerät rechnet, und der andere lenkt trotzdem', () => { const { a, b, lauf, geh } = geraete(); expect([a.c.belegt(), b.c.belegt()]).toEqual([2, 2]); expect([a.c.chef(), b.c.chef()].filter(Boolean)).toHaveLength(1); const [chef, gast] = a.c.chef() ? [a, b] : [b, a]; geh(gast, 'steuer'); expect(gast.modus).toBe('uboot'); gast.ein = { gas: 1, dreh: -0.5, tief: 0, feuer: false }; lauf(1); expect(chef.c.steuer(0.05)).toMatchObject({ gas: 1, dreh: -0.5 }); expect(geh(chef, 'steuer')).toContain('besetzt') })
  it('Torpedos vom Gast feuert das rechnende Gerät ab, und das Boot steht bei beiden am selben Ort', () => { const { a, b, lauf, geh } = geraete(), [chef, gast] = a.c.chef() ? [a, b] : [b, a]; geh(gast, 'rohr1'); expect(chef.schuss).toBe(1); chef.boot = { ...chef.boot, x: 1300, z: 380 }; lauf(3); expect(Math.hypot(gast.boot.x - 1300, gast.boot.z - 380)).toBeLessThan(2) })
  it('geht einer von Bord, übernimmt der andere; sinkt das Boot, sitzen beide in der Rettungsinsel und kommen heim', () => { const { a, b, lauf } = geraete(), [chef, gast] = a.c.chef() ? [a, b] : [b, a]; chef.c.versenk(); lauf(1); expect([chef.c.sinkt(), gast.c.sinkt()]).toEqual([true, true]); lauf(10); expect([chef.modus, gast.modus]).toEqual(['insel', 'insel']); lauf(40); for (const g of [chef, gast]) { expect(g.modus).toBe(''); expect(g.p.z).toBeGreaterThan(700) }
    const n = geraete(), [c2, g2] = n.a.c.chef() ? [n.a, n.b] : [n.b, n.a]; c2.boot = { ...c2.boot, y: SEA_Y - 1.2 }; c2.c.raus(); n.lauf(1); expect(c2.c.an()).toBe(false); expect(g2.c.chef()).toBe(true) })
})
