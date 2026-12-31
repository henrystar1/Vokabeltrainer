import { afterEach, describe, expect, it } from 'vitest'
import { ANSCHLUSS, ANZ, BAHN, LANG, LINKS, LUKE_A, REGAL, STELLPLATZ, TORB, TREPPE, VERKEHR, VERSTECK, ausS, ausfahrt, bahnClamp, bahnJagd, bahnY, einS, einfahrt, halte, imVersteck, kartenOrt, lage, mod, naechste, ort, planS, rechts, torKaesten, torOrt, torStand, voraus } from './autobahn'
import { FEST } from './autohof'
import { cityPush, tunnelAt } from './city'
import { customPush, setStatisch } from './customData'
import { treePush } from './forest'
import { blinkSeite } from './goldLicht'
import { inWater } from './lake'
import { hillH } from './mountains'
import { statsFor, stepCar, startCar, type Car } from './physics'
import { buildTrack } from './track'
const tr = buildTrack({ mode: 'city', width: 10, pts: [[0, 0], [50, 0], [50, 50], [0, 50]] } as unknown as Parameters<typeof buildTrack>[0])
const auto = (s: number, q: number, v = 30): Car => { const o = ort(s, q); return { ...startCar(tr, 0), x: o.x, z: o.z, h: o.h, y: o.y, v, lvl: BAHN } }
const nix = { gas: false, brake: false, left: false, right: false }
afterEach(() => { setStatisch([]); setStatisch([], 'autobahn'); torStand.auf = false })
describe('Autobahn-Ring', () => {
  it('geschlossen, glatt, und Ort und Lage passen zusammen', () => {
    expect(LANG).toBeGreaterThan(5500); for (let s = 0; s < LANG; s += 97) for (const q of [-11, 0, 9]) { const o = ort(s, q), l = lage(o.x, o.z); expect(Math.abs(voraus(s, l.s))).toBeLessThan(0.6); expect(l.q).toBeCloseTo(q, 0); expect(Math.abs(l.k)).toBeLessThan(1 / 350) }
    const a = ort(0), b = ort(LANG - 0.01); expect(Math.hypot(a.x - b.x, a.z - b.z)).toBeLessThan(0.1); expect(inWater(a.x, a.z)).toBe(false)
  })
  it('jede Ausfahrt gehört zu ihrem Tor, jede Auffahrt führt auf die Bahn', () => {
    for (let i = 0; i < ANZ; i++) { expect(ausfahrt(mod(ausS(i) - 5), -15)).toBe(i); expect(ausfahrt(mod(ausS(i) - 5), -8)).toBe(-1); expect(rechts(mod(ausS(i) - 40))).toBeGreaterThan(17); expect(rechts(mod(einS(i) + 16))).toBeGreaterThan(17); expect(naechste(mod(ausS(i) - 100)).i).toBe(i) }
  })
  it('Tore stehen frei, trocken und eben; mit dem Auto kommt man hinein', () => {
    setStatisch(torKaesten(hillH), 'autobahn')
    ANSCHLUSS.forEach((a, i) => {
      for (let v = -TORB.t; v <= 12; v += 2) for (let u = -7; u <= 7; u += 2) { const p = torOrt(a, u, v), n = `${a.name} ${u}/${v}`; expect(cityPush(p.x, p.z), n).toBeNull(); expect(treePush(p.x, p.z), n).toBeNull(); expect(inWater(p.x, p.z), n).toBe(false); expect(tunnelAt(p.x, p.z), n).toBeNull(); expect(Math.abs(hillH(p.x, p.z) - hillH(a.x, a.z)), n).toBeLessThan(0.5) }
      for (const u of [-3.4, 3.4]) { const p = torOrt(a, u, 10); let c: Car = { ...startCar(tr, 0), x: p.x, z: p.z, h: a.h + Math.PI, v: 9, y: hillH(p.x, p.z), lvl: 0 }; for (let k = 0; k < 150 && einfahrt(c.x, c.z) < 0; k++) c = stepCar(c, { ...nix, gas: true }, 1 / 60, tr, statsFor('gt')); expect(einfahrt(c.x, c.z), `${a.name} ${u}`).toBe(i); expect(c.dmg).toBe(0) }
    })
  })
  it('Vollgas ohne Lenken: folgt der Kurve eine ganze Runde ohne Schaden und fährt schneller als oben', () => {
    let c = auto(100, 2); const st = statsFor('hypercar'); for (let k = 0; k < 60 * 90; k++) c = stepCar(c, { ...nix, gas: true }, 1 / 60, tr, st)
    expect(c.dmg).toBe(0); expect(c.lvl).toBe(BAHN); expect(c.v).toBeGreaterThan(st.top * 1.2); expect(Math.abs(lage(c.x, c.z).q)).toBeLessThan(LINKS); expect(c.y).toBeCloseTo(bahnY(c.x, c.z), 3)
  })
  it('von der Auffahrt mit Vollgas auf die Bahn: ohne Lenken und ohne Schaden', () => {
    for (let i = 0; i < ANZ; i++) { let c = auto(einS(i) + 16, -14.6, 32); for (let k = 0; k < 60 * 12; k++) c = stepCar(c, { ...nix, gas: true }, 1 / 60, tr, statsFor('gt')); expect(c.dmg, ANSCHLUSS[i].name).toBeLessThan(1); expect(lage(c.x, c.z).q).toBeGreaterThan(-12) }
  })
  it('an der Wand bleibt man auf der Bahn, das Geheimtor geht nur offen', () => {
    let c = auto(3000, 0, 50); for (let k = 0; k < 400; k++) { c = stepCar(c, { ...nix, gas: true, right: true }, 1 / 60, tr, statsFor('gt')); expect(lage(c.x, c.z).q).toBeGreaterThan(-18) } expect(c.dmg).toBeGreaterThan(0)
    for (const auf of [false, true]) { torStand.auf = auf; let p = ort(VERSTECK.s, -9); for (let k = 0; k < 80; k++) { const z = { x: p.x - Math.cos(p.h) * 0.2, z: p.z + Math.sin(p.h) * 0.2 }, n = bahnClamp(z.x, z.z, p.x, p.z); p = { ...p, ...n } } const l = lage(p.x, p.z); expect(imVersteck(l.s, l.q)).toBe(auf) }
  })
  it('im Versteck: Regal, Treppe und Stellplätze sind erreichbar und bleiben drin', () => {
    for (const p of [{ u: REGAL.u, q: REGAL.q + 1.2 }, TREPPE, ...STELLPLATZ]) { const s = VERSTECK.s + p.u, g = halte(s, p.q, { s, q: p.q }, 0.5); expect(g.wand).toBe(0); expect(imVersteck(s, p.q)).toBe(true) }
    setStatisch([...FEST]); expect(customPush(LUKE_A.x, LUKE_A.z, 0.1, 0.35)).toBeNull(); expect(customPush(LUKE_A.x - 1, LUKE_A.z, 0.1, 0.35)).toBeNull()
  })
  it('Verkehr fährt nach der Uhr: für alle gleich, in der Spur ohne Auffahren', () => {
    for (const t of [0, 1e9 + 17]) for (const a of VERKEHR) for (const b of VERKEHR) if (a.n < b.n && a.spur === b.spur) expect(Math.abs(voraus(planS(a, t), planS(b, t)))).toBeGreaterThan(20)
  })
  it('Polizei holt auf der Bahn auf, weicht aus und bleibt in den Wänden', () => {
    let c = auto(1000, -2, 40), z = 1250; const st = statsFor('polizei', 250); for (let k = 0; k < 60 * 25; k++) { z += 55 / 60; const l = lage(c.x, c.z); c = stepCar(c, bahnJagd(c, { s: mod(z), q: 2, v: 55 }, [{ s: mod(l.s + 30), q: -2, v: 25 }]), 1 / 60, tr, st) }
    expect(Math.abs(voraus(lage(c.x, c.z).s, mod(z)))).toBeLessThan(40); expect(c.dmg).toBeLessThan(10)
  })
  it('auf der Karte steht man an der nächsten Ausfahrt', () => { const o = ort(ausS(3) - 50); expect(kartenOrt({ x: o.x, z: o.z }, BAHN)).toEqual({ x: ANSCHLUSS[3].x, z: ANSCHLUSS[3].z }); expect(kartenOrt({ x: 1, z: 2 }, 0)).toEqual({ x: 1, z: 2 }); void einS })
})
describe('Blinker am 200 Gold', () => {
  it('geht beim Abbiegen an und danach von selbst aus', () => { const b = { seite: 0, bis: 0 }; expect(blinkSeite(b, 0.05, 0)).toBe(0); expect(blinkSeite(b, 0.8, 10)).toBe(1); expect(blinkSeite(b, 0, 500)).toBe(1); expect(blinkSeite(b, 0, 2000)).toBe(0); expect(blinkSeite(b, -0.8, 2100)).toBe(-1) })
})
