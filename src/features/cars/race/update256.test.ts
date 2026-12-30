import { afterEach, describe, expect, it } from 'vitest'
import { ABHOLEN, AUFWACHEN, RAD_ABHOLEN, FEST, HOF, LADENTUER, ORTE, PLAETZE_H, STUETZEN, TORE, TUER, WERK, autosLesen, hofRaum, inHof, ortBei, standLesen } from './autohof'
import { customPush, customTop, resetCustom, setHits, setStatisch } from './customData'
import { hillH } from './mountains'
import { inWater } from './lake'
import { LANDSTRASSEN, landWege } from './landstrassen'
import { rund } from './winkel'
import * as THREE from 'three'
import { schlankGeo } from './gfx/speicher'
import { mergeLean } from './gfx/merge'
afterEach(() => setStatisch([]))
describe('Autohaus neben der Villa', () => {
  it('steht eben, trocken und nicht auf einer Straße', () => { for (let x = HOF.x0; x <= HOF.x1; x += 4) for (let z = HOF.z0; z <= HOF.z1; z += 4) { expect(Math.abs(hillH(x, z)), `${x}/${z}`).toBeLessThan(0.05); expect(inWater(x, z)).toBe(false) }
    landWege().forEach((w, i) => { for (const p of w) expect(inHof(p[0], p[1], 3) && p[1] > 118, LANDSTRASSEN[i].name).toBe(false) }) })
  it('durch Tür und Tore kommt man hinein, durch Wände nicht, und unter der Decke wird niemand weggeschoben', () => { setStatisch([...FEST]); const m = (TUER.z0 + TUER.z1) / 2; for (let x = WERK.x0 - 2; x < WERK.x0 + 3; x += 0.2) for (const y of [0.1, 1.4]) expect(customPush(x, m, y, 1.05), `${x}`).toBeNull(); for (let z = 132; z < 136; z += 0.2) expect(customPush(-914.2, z, 0.1, 1.05), `Halle ${z}`).toBeNull(); for (let z = 129; z < 133; z += 0.2) expect(customPush((LADENTUER[0] + LADENTUER[1]) / 2, z, 0.1, 1.05), `Laden ${z}`).toBeNull(); expect(customPush(WERK.x0, 137, 0.1, 0.35)).not.toBeNull(); for (const [a, b] of TORE) expect(customPush(WERK.x0, (a + b) / 2, -99, 1.2)).toBeNull(); expect(customTop(-920, 150, 5)).toBeCloseTo(WERK.h) })
  it('Theken sind erreichbar, abgeholte und ausgestellte Autos stehen frei', () => { setStatisch([...FEST]); for (const o of ORTE) { expect(customPush(o.x, o.z, 0.1, 0.35), o.id).toBeNull(); expect(ortBei(o.x, o.z, 0.1)?.id).toBe(o.id); expect(hofRaum(o.x, 0.1, o.z)).not.toBeNull() } for (const p of [...ABHOLEN, ...PLAETZE_H.filter((q) => !q.y)]) expect(customPush(p.x, p.z, -99, 1), `${p.x}/${p.z}`).toBeNull(); expect(STUETZEN).toHaveLength(2); expect(customPush(AUFWACHEN.x, AUFWACHEN.z, 0.1, 0.8)).toBeNull(); for (const r of RAD_ABHOLEN) expect(customPush(r.x, r.z, -99, 0.4)).toBeNull() })
  it('eigene Welt-Teile und fest Eingebautes kommen sich nicht in die Quere', () => { setStatisch([...FEST]); setHits([{ x0: 0, x1: 2, z0: 0, z1: 2, y0: 0, y1: 2 }]); expect(customPush(1, 1, 0)).not.toBeNull(); resetCustom(); expect(customPush(1, 1, 0)).toBeNull(); expect(customPush(WERK.x0, 137, 0.1, 0.35)).not.toBeNull() })
  it('fremde Nachrichten werden geprüft', () => { expect(autosLesen([{ k: 'gt', c: '#fff' }, { k: '<b>', c: '#fff' }, { k: 'suv', c: 'red' }, null])).toEqual([{ k: 'gt', c: '#fff' }]); expect(standLesen({ u: 1 })).toBeNull(); expect(standLesen({ u: 'x', n: ' Ben  B ', c: [] })).toEqual({ u: 'x', n: 'Ben B', c: [] }) })
})
describe('Stabilität', () => {
  it('Winkel drehen sich nie endlos', () => { expect(rund(Infinity)).toBe(0); expect(rund(NaN)).toBe(0); expect(Math.abs(rund(1e18))).toBeLessThanOrEqual(Math.PI + 1e-6); for (const a of [4, -4, 26.92, -100]) expect(Math.sin(rund(a))).toBeCloseTo(Math.sin(a)) })
  it('schlanke Formen sehen gleich aus und lassen sich weiter verschmelzen', () => { const a = new THREE.SphereGeometry(1, 12, 8), n0 = a.attributes.normal.clone() as THREE.BufferAttribute; expect(schlankGeo(THREE, a)).toBe(true); expect(schlankGeo(THREE, a)).toBe(false); for (let i = 0; i < n0.count; i++) expect(a.attributes.normal.getX(i)).toBeCloseTo(n0.getX(i), 1); const m = mergeLean(THREE, [a, new THREE.BoxGeometry(1, 1, 1)], false)!; expect(m.attributes.normal.itemSize).toBe(3); expect(m.attributes.normal.count).toBe(a.attributes.position.count + 24); expect(m.attributes.normal.getY(0)).toBeCloseTo(1, 1) })
})
