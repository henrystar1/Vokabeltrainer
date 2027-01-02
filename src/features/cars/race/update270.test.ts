import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { buildCarParts } from './carMesh'
import type { CarShape } from './karosserie'
import { startCar, statsFor, stepCar, type Car, type Input } from './physics'
import { feelOf } from './feel'
import { TRACKS, buildTrack } from './track'
import { ganz, loese, stauche, stelle, uebertrage, weichTick } from './weich'
import { BRAND_ENDE, NEU, TEIL, getroffen, laufe, lies, maengel, packe, radBits, schlag, wirkung, zerstochen, zoneVon, type Zustand } from './zustand'
const M = { len: 4.8, wid: 1.9 }, S: CarShape = { len: 4.8, wid: 1.9, floor: 0.19, belt: 0.91, cabH: 0.52, cabLen: 3.1, cabZ: -0.22, rakeF: 1.02, rakeR: 1.0, nose: 0.75, tail: 0.99, wheelR: 0.345, wheelW: 0.235, axF: 1.45, axR: -1.42, front: 'limo', heck: 'block' }
const track = buildTrack(TRACKS[13]), none: Input = { gas: false, brake: false, left: false, right: false }
const fahre = (kz: Zustand | undefined, inp: Partial<Input>, s: number, v = 0) => { let c: Car = { ...startCar(track, 0), x: 5, z: -500, v, dmg: kz ? 30 : 0, kz }; const st = { ...statsFor('limousine'), feel: feelOf('limousine') }; for (let i = 0; i < s * 60; i++) c = stepCar(c, { ...none, ...inp }, 1 / 60, track, st); return c }
const rad = (i: number, p: Partial<Zustand['rad'][number]>): Zustand => ({ ...NEU, rad: NEU.rad.map((r, n) => (n === i ? { ...r, ...p } : r)) })
describe('Zustand nach Unfällen', () => {
  it('Seiten stimmen, vorn trifft es Kühler und Motor, hinten den Tank', () => {
    expect(zoneVon(0, 2.4, 4.8, 1.9)).toBe(0); expect(zoneVon(0.95, 0, 4.8, 1.9)).toBe(6); expect(zoneVon(-0.95, 0, 4.8, 1.9)).toBe(2); expect(zoneVon(0, -2.4, 4.8, 1.9)).toBe(4)
    const v = schlag(NEU, { x: 0, z: 2.4, dd: 30 }, M, () => 0.9).z, h = schlag(NEU, { x: 0, z: -2.4, dd: 30 }, M, () => 0.9).z; expect(v.kuehler).toBeGreaterThan(0.4); expect(v.motor).toBeGreaterThan(0.2); expect(v.tank).toBe(0); expect(h.tank).toBeGreaterThan(0.4); expect(h.motor).toBe(0); expect(NEU.l.length).toBe(0)
  })
  it('kleine Rempler machen nur Kratzer, harte Treffer am Rad verbiegen die Achse oder reißen es ab', () => {
    const k = schlag(NEU, { x: 0, z: 2.4, dd: 3 }, M, () => 0.5).z; expect(maengel(k)).toEqual([]); const a = schlag(NEU, { x: 0.95, z: 1.45, dd: 20 }, M, () => 0.95); expect(Math.abs(a.z.rad[0].b)).toBeGreaterThan(0.13); expect(radBits(a.z)).toBe(0); const b = schlag(NEU, { x: 0.95, z: 1.45, dd: 30 }, M, () => 0.1); expect(radBits(b.z)).toBe(1); expect(b.rad).toBe(0)
  })
  it('krumme Achse und fehlendes Rad bremsen und ziehen das Auto zur Seite, ein toter Motor fährt nicht', () => {
    const g = fahre(undefined, { gas: true }, 5), a = fahre(rad(0, { ab: true }), { gas: true }, 5), b = fahre(rad(0, { b: 0.3 }), { gas: true }, 5), p = fahre(rad(1, { platt: true }), { gas: true }, 5), t = fahre({ ...NEU, motor: 1 }, { gas: true }, 5)
    expect(a.v).toBeLessThan(g.v * 0.75); expect(a.v).toBeGreaterThan(4); expect(a.h).toBeGreaterThan(0.2); expect(b.v).toBeLessThan(g.v * 0.95); expect(b.h).toBeGreaterThan(0.2); expect(p.h).toBeLessThan(-0.05); expect(p.v).toBeLessThan(g.v); expect(Math.abs(t.v)).toBeLessThan(0.5); expect(wirkung(NEU)).toEqual({ top: 1, acc: 1, brems: 1, lenk: 1, zug: 0, roll: 0, wackel: 0, schleu: 0 }); expect(wirkung(zerstochen(NEU)).lenk).toBeLessThan(0.8)
  })
  it('brennt nur, wenn Benzin ausläuft und es Funken gibt; der Tank läuft leer', () => {
    let z: Zustand = { ...NEU, tank: 0.6 }; for (let i = 0; i < 60 * 30; i++) z = laufe(z, { v: 20, gas: true, an: true }, 1 / 60, () => 0.5).z; expect(z.brand).toBe(0); expect(z.benzin).toBeLessThan(0.6)
    z = { ...NEU, tank: 0.6, rad: rad(0, { ab: true }).rad }; for (let i = 0; i < 60 * 40 && !z.brand; i++) z = laufe(z, { v: 20, gas: true, an: true }, 1 / 60, Math.random).z; expect(z.brand).toBeGreaterThan(0); for (let i = 0; i < 60 * 12; i++) z = laufe(z, { v: 0, gas: false, an: false }, 1 / 60).z; expect(z.brand).toBeGreaterThan(BRAND_ENDE); let h = NEU; for (let i = 0; i < 600; i++) h = laufe(h, { v: 30, gas: true, an: true }, 1 / 60).z; expect(h).toBe(NEU)
    z = NEU; for (let i = 0; i < 200; i++) z = getroffen(z, 'blech', -1, 5).z; expect(z).toBe(NEU); z = getroffen(NEU, 'rad', 2, 5).z; expect(z.rad[2].platt).toBe(true); expect(z.rad[0].platt).toBe(false); expect(getroffen(NEU, 'tank', -1, 5, () => 0).z.brand).toBe(0); let n = 0; for (z = NEU; !z.brand && n < 99; n++) z = getroffen(z, 'tank', -1, 5).z; expect(n).toBeGreaterThan(1); expect(z.brand).toBeGreaterThan(0)
  })
  it('geht als kurzer Text durchs Netz', () => {
    let z = NEU; for (const [x, q, dd] of [[0.3, 2.4, 25], [-0.95, 0.2, 18], [0, -2.4, 33]]) z = schlag(z, { x, z: q, dd }, M, () => 0.4).z; const t = packe(z), w = lies(t)!; expect(t.length).toBeLessThan(80); expect(w.l.length).toBe(3); expect(w.teile).toBe(z.teile); expect(radBits(w)).toBe(radBits(z)); expect(w.rad[0].b).toBeCloseTo(z.rad[0].b, 2); expect(w.l[2].z).toBeCloseTo(-2.4, 1); for (const q of [null, '', 'x', t.slice(1), `${t}!`, '........']) expect(lies(q)).toBeNull(); expect(lies(packe(NEU))!.rad.every((r) => r.b === 0)).toBe(true)
  })
})
describe('Weiche Karosserie', () => {
  const auto = () => { const p = buildCarParts(THREE, 'weich-test', S, '#1d5fd0'), g = p.group; Object.assign(g.userData, { door: p.door, wheels: p.wheels, body: p.body, paint: p.paint, len: 4.8, wid: 1.9 }); new THREE.Scene().add(g); return { g, p } }, tiefe = (m: THREE.Mesh) => { m.geometry.computeBoundingBox(); return m.geometry.boundingBox! }
  it('ein Frontaufprall staucht den Bug, die Kabine bleibt, andere Autos sind unberührt, Werkstatt macht alles heil', () => {
    const a = auto(), b = auto(), heil = a.p.body.geometry, r0 = a.p.wheels[0].position.z; stauche(THREE, a.g, { x: 0, y: 0.5, z: 2.4, t: 0.7, r: 1.9 }); expect(tiefe(a.p.body).max.z).toBeGreaterThan(2.3); weichTick(THREE, 0.05); const mitten = tiefe(a.p.body).max.z; for (let i = 0; i < 20; i++) weichTick(THREE, 0.03); const k = tiefe(a.p.body)
    expect(mitten).toBeLessThan(2.35); expect(k.max.z).toBeLessThan(mitten); expect(k.max.z).toBeLessThan(2.05); expect(k.max.z).toBeGreaterThan(1.3); expect(k.min.z).toBeLessThan(-2.3); expect(a.p.wheels[0].position.z).toBeLessThan(r0 + 0.001); for (const v of a.p.body.geometry.attributes.position.array) expect(Number.isFinite(v)).toBe(true); const dach = tiefe(a.p.door.roof!); expect(dach.max.y).toBeGreaterThan(1.3); expect(b.p.body.geometry).toBe(heil)
    ganz(a.g); expect(a.p.body.geometry).toBe(heil); expect(a.p.wheels[0].position.z).toBe(r0)
  })
  it('die Stoßstange fällt als eigenes Stück ab, Umsteigen und Mitspieler sehen dieselbe Form', () => {
    const a = auto(), b = auto(), c = auto(); let z = schlag(NEU, { x: 0.2, z: 2.4, dd: 30, breit: true }, M, () => 0.5).z; expect(z.teile & TEIL.stossV).toBeTruthy(); stelle(THREE, a.g, z); const t = loese(THREE, a.g, 'stossH')!; expect(t.m.geometry.attributes.position.count).toBeGreaterThan(50); expect(t.z).toBeLessThan(-2); expect(loese(THREE, a.g, 'stossH')).toBeNull()
    z = { ...z, teile: z.teile | TEIL.stossH }; uebertrage(THREE, a.g, b.g); stelle(THREE, c.g, lies(packe(z))!); const A = tiefe(a.p.body), B = tiefe(b.p.body), C = tiefe(c.p.body); expect(B.max.z).toBeCloseTo(A.max.z, 2); expect(C.max.z).toBeCloseTo(A.max.z, 1); expect(C.min.z).toBeCloseTo(A.min.z, 1)
  })
})
