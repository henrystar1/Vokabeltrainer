import { describe, expect, it } from 'vitest'
import { ANSCHLUSS, ANZ, BAHN, KELLER, PODEST, VERSTECK, ausS, ausfahrt, einS, einfahrt, halte, imKeller, imVersteck, lage, mod, ort, planS, SPUREN, torOrt, VERKEHR, voraus } from './autobahn'
import { roofH } from './city'
import { roofSurf } from './roofs'
import { buildingAt } from './interior'
import { PARK_TOP, inParkXZ } from './parkhaus'
import { bwHoch } from './bauwerk'
import { TEMPO, bahnPilot, landeplatz, neuerPilot, plane, steuere, type Umwelt } from './kristallPilot'
import { cityPush } from './city'
import { landstrasseAn } from './landstrassen'
import { KRISTALLE, kAlle, kLesen, legAb, nimm } from './kristall'
import { treePush } from './forest'
import { inWater } from './lake'
import { hillH } from './mountains'
import { startCar, statsFor, stepCar, type Car } from './physics'
import { buildTrack } from './track'
import { trLesen, trText } from './traeger'
const tr = buildTrack({ mode: 'city', width: 10, pts: [[0, 0], [50, 0], [50, 50], [0, 50]] } as unknown as Parameters<typeof buildTrack>[0])
describe('Tore liegen gerade an einer Straße', () => {
  it('wer herauskommt, fährt geradeaus auf eine Straße', () => { for (const a of ANSCHLUSS) { const q = [6, 20, 45].map((v) => torOrt(a, 0, a.weg + v)), city = (p: { x: number; z: number }) => Math.abs(p.x) <= 732 && Math.abs(p.z) <= 732 && (Math.abs(p.x - Math.round(p.x / 120) * 120) < 3 || Math.abs(p.z - Math.round(p.z / 120) * 120) < 3); if (a.name === 'Flughafen') { for (let v = 0; v <= a.weg; v += 2) { const p = torOrt(a, 0, v); expect(cityPush(p.x, p.z)).toBeNull() } continue } expect(q.slice(1).every((p) => city(p) || !!landstrasseAn(p.x, p.z)), a.name).toBe(true); expect(q.every((p) => !cityPush(p.x, p.z)), a.name).toBe(true) } })
})
describe('Zwei Verstecke', () => {
  it('der Keller ist rundum zu', () => { const s = KELLER.s; expect(imKeller(s, -20)).toBe(true); expect(imVersteck(VERSTECK.s, -20)).toBe(true); expect(imKeller(VERSTECK.s, -20)).toBe(false); for (const [u, q] of [[0, -5], [40, -20], [-40, -20], [0, -60]]) { const h = halte(s + u, q, { s, q: -20 }, 0.45); expect(imKeller(h.s, h.q)).toBe(true); expect(h.wand).toBeGreaterThan(0) } })
  it('Podeste stehen in der Halle', () => { for (const p of PODEST) expect(halte(VERSTECK.s + p.u, p.q, { s: VERSTECK.s + p.u, q: p.q }, 0.5).wand).toBe(0) })
})
describe('Kristalle', () => {
  it('liegen im Trockenen und frei', () => { for (const k of KRISTALLE) { const o = k.ort(); if (o.lvl === BAHN) { const l = lage(o.x, o.z); expect(l.q).toBeLessThan(-8.2); for (let i = 0; i < ANZ; i++) expect(Math.abs(voraus(l.s, ausS(i)))).toBeGreaterThan(300); continue } expect(inWater(o.x, o.z), k.name).toBe(false); expect(cityPush(o.x, o.z), k.name).toBeNull(); expect(treePush(o.x, o.z), k.name).toBeNull(); expect([0, 8, 16, 24].some((r) => [0, 1, 2, 3, 4, 5, 6, 7].some((a) => landstrasseAn(o.x + Math.sin(a * 0.785) * r, o.z + Math.cos(a * 0.785) * r))), k.name).toBe(true) } })
  it('einstecken, ablegen, alle fünf', () => { let s = kLesen('{"t":[1,1,9,"x"],"v":[2]}'); expect(s).toEqual({ t: [1], v: [2] }); expect(legAb(s, 4)).toBe(s); for (let i = 0; i < 5; i++) s = legAb(nimm(s, i), i); expect(kAlle(s)).toBe(true); expect(s.t).toEqual([]); expect(kLesen('kaputt')).toEqual({ t: [], v: [] }) })
})
describe('Fahrradträger', () => { it('Kennung', () => { expect(trText(undefined)).toBe(''); expect(trText({ an: true, rad: null })).toBe('-'); const t = trText({ an: true, rad: { kind: 'fully', color: '#dc2626', cid: '', top: null } }); expect(trLesen(t)).toBe(t); expect(trLesen('panzer|#dc2626')).toBe(''); expect(trLesen(5)).toBe('') }) })
describe('Autopilot', () => {
  const leer: Umwelt = { hoch: hillH, boden: hillH, frei: () => 999, verkehr: () => [] }
  it('nimmt die Autobahn nur, wenn sie schneller ist', () => {
    expect(plane({ x: 0, z: 0, lvl: 0 }, { x: 110, z: 0 }).e.map((e) => e.art)).toEqual(['stadt']); expect(plane({ x: 0, z: 0, lvl: 0 }, { x: 600, z: 480 }).e.map((e) => e.art)).toEqual(['luft'])
    const w = plane({ x: 120, z: -640, lvl: 0 }, { x: -720, z: 600 }, false); expect(w.e.some((e) => e.art === 'bahn')).toBe(true)
    const o = ort(einS(2) + 50); expect(plane({ x: o.x, z: o.z, lvl: BAHN }, { x: 120, z: -500 }).e[0]).toMatchObject({ art: 'bahn', aus: 3 }); expect(TEMPO.bahn).toBeGreaterThan(TEMPO.luft)
  })
  const fahr = (von: { x: number; z: number; h: number }, nach: { x: number; z: number }, max = 240, nichts: Umwelt = leer, w = plane({ ...von, lvl: 0 }, nach)) => {
    const p = neuerPilot(w), st = statsFor('kristall', 460); let c: Car = { ...startCar(tr, 0), ...von, y: hillH(von.x, von.z), lvl: 0 }, bahn = false
    for (let k = 0; k < 60 * max; k++) {
      const b = steuere(p, c, nichts, 1 / 60); if (b.fertig && Math.abs(c.v) < 1.5) return { c, bahn, t: k / 60, ok: true }; const n = Math.max(1, Math.ceil(Math.abs(c.v) / 60 / 1.6)); for (let j = 0; j < n; j++) c = stepCar(c, b.inp, 1 / 60 / n, tr, { ...st, schweb: b.flug })
      if (c.lvl !== BAHN) { const i = einfahrt(c.x, c.z); if (i >= 0 && p.e[p.i]?.art === 'stadt' && p.e[p.i + 1]?.art === 'bahn') { const o = ort(mod(einS(i) + 16), -14.6); c = { ...c, ...o, lvl: BAHN, v: 30 }; bahn = true } } else { const l = lage(c.x, c.z), i = ausfahrt(l.s, l.q); if (i >= 0) { const a = ANSCHLUSS[i], o = torOrt(a, -3.5, 1.5); c = { ...c, ...o, h: a.h, y: hillH(o.x, o.z), lvl: 0, v: 14 } } }
    } return { c, bahn, t: max, ok: false }
  }
  it('fährt durch die Stadt bis zum Ziel', () => { const r = fahr({ x: 0, z: -20, h: 0 }, { x: 250, z: 110 }, 240, leer, plane({ x: 0, z: -20, lvl: 0 }, { x: 250, z: 110 }, false)); expect(r.ok).toBe(true); expect(Math.hypot(r.c.x - 250, r.c.z - 110)).toBeLessThan(40); expect(r.c.dmg).toBeLessThan(5) })
  it('nimmt die Autobahn als Abkürzung und kommt am richtigen Tor heraus', () => { const r = fahr({ x: 120, z: -640, h: Math.PI }, { x: -720, z: 600 }, 240, leer, plane({ x: 120, z: -640, lvl: 0 }, { x: -720, z: 600 }, false)); expect(r.bahn).toBe(true); expect(r.ok, `${r.t} ${r.c.x} ${r.c.z} ${r.c.lvl}`).toBe(true); expect(Math.hypot(r.c.x + 720, r.c.z - 600)).toBeLessThan(40); expect(r.c.dmg).toBeLessThan(12) })
  it('fährt im Verkehr auf der Bahn niemandem auf', () => {
    const st = statsFor('kristall', 460); let eng = 0, vm = 0, n = 0
    for (const [t0, i, j] of [[0, 0, 6], [777, 2, 7], [2500, 4, 1], [5000, 6, 3], [9100, 1, 5], [333, 3, 0]]) {
      let c: Car = { ...startCar(tr, 0), ...ort(mod(einS(i) + 60), -6), lvl: BAHN, v: 30 }, da = false
      for (let k = 0; k < 60 * 150; k++) {
        const t = t0 + k / 60, l = lage(c.x, c.z), w = VERKEHR.map((a) => ({ s: planS(a, t), q: SPUREN[a.spur], v: a.v })).filter((a) => Math.abs(voraus(l.s, a.s)) < 380)
        if (w.some((a) => Math.abs(voraus(l.s, a.s)) < 4.4 && Math.abs(a.q - l.q) < 1.9)) eng++
        const b = bahnPilot(c, j, w); for (let m = 0; m < 3; m++) c = stepCar(c, b, 1 / 180, tr, st); vm += c.v; n++
        const o = lage(c.x, c.z); if (ausfahrt(o.s, o.q) === j) { da = true; break }
      } expect(da, `${i}→${j}`).toBe(true); expect(c.dmg).toBeLessThan(5)
    } expect(eng).toBe(0); expect(vm / n).toBeGreaterThan(55)
  })
  it('fliegt quer über die Hochhäuser, ohne anzustoßen, und schnell', () => {
    const dach = (x: number, z: number) => { const r = roofH(x, z), b = r > 3 ? buildingAt(x, z) : null; return Math.max(hillH(x, z), b ? roofSurf(b, x, z) : r, bwHoch(x, z), inParkXZ(x, z, 3) ? PARK_TOP : 0) }, welt: Umwelt = { hoch: dach, boden: dach, frei: () => 999, verkehr: () => [] }; let n = 0
    for (let i = 0; i < 60; i++) {
      const r = (k: number) => ((Math.sin(i * 12.9898 + k * 78.233) * 43758.5453) % 1 + 1) % 1, von = { x: (Math.floor(r(1) * 10) - 5) * 120, z: (r(2) - 0.5) * 1100, h: r(3) * 6.28 }, ziel = landeplatz((r(4) - 0.5) * 1300, (r(5) - 0.5) * 1300, { hoch: dach, erde: hillH, nass: inWater }); if (Math.hypot(ziel.x - von.x, ziel.z - von.z) < 150) continue
      const q = fahr(von, ziel, 120, welt, { t: 0, e: [{ art: 'luft', ...ziel }] }), d = Math.hypot(ziel.x - von.x, ziel.z - von.z); n++
      expect(q.ok, `${i}: ${q.c.x} ${q.c.z} ${q.c.y}`).toBe(true); expect(Math.hypot(q.c.x - ziel.x, q.c.z - ziel.z)).toBeLessThan(14); expect(q.c.dmg, `${i} Schaden`).toBe(0); expect(q.t).toBeLessThan(d / 45 + 18)
    } expect(n).toBeGreaterThan(15)
  })
  it('fliegt zu Zielen außerhalb der Stadt und landet', () => { const r = fahr({ x: -720, z: -600, h: 0 }, { x: -1100, z: -1000 }); expect(r.ok, `${r.t} ${r.c.x} ${r.c.z} ${r.c.y}`).toBe(true); expect(Math.hypot(r.c.x + 1100, r.c.z + 1000)).toBeLessThan(15); expect((r.c.y ?? 0) - hillH(r.c.x, r.c.z)).toBeLessThan(1.5) })
})
