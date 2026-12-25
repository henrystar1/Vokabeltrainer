import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import sql from '../../../../supabase/migrations/0139_race_nostar.sql?raw'
import view from './RaceView.tsx?raw'
import { CABIN_KINDS, cabinOf, placesOf, rearPlace } from './cabinSpec'
import { packEntry, readEntry, type Entry } from './entryNet'
import { animatePlane, makeJet } from './planeMesh'
import { REAR_POST, RearCrew } from './swatDoors'
import { HULL, boardAt, boardRoute, boardSide, obbDist, poseBoard } from './tankCtl'
import { makeWalkerModel as makeWalker } from './walkerMesh'

describe('Innenräume', () => {
  it('jede Art hat eigene Maße, Laster und Bus sitzen höher als Sportwagen', () => {
    for (const k of CABIN_KINDS) { const c = cabinOf(k); expect(c.eye, k).toBeGreaterThan(0.5); expect(c.eye, k).toBeLessThan(4) }
    expect(cabinOf('swat').eye).toBeGreaterThan(cabinOf('kleinwagen').eye + 0.4)
    expect(cabinOf('gibtsnicht').eye).toBeGreaterThan(0.5)
  })
  it('kein Platz liegt auf einem anderen; im SWAT sitzen alle Mitfahrer hinten', () => {
    for (const k of CABIN_KINDS) { const p = placesOf(k); p.forEach((a, i) => p.forEach((b, j) => { if (j > i) expect(Math.hypot(a.x - b.x, a.z - b.z), k).toBeGreaterThan(0.33) })) }
    const s = placesOf('swat'); expect(s.length).toBeGreaterThanOrEqual(8)
    expect(rearPlace(0).z).toBeGreaterThan(Math.max(...s.map((q) => q.z)) - 1.2); expect(Math.abs(rearPlace(0).x - rearPlace(1).x)).toBeGreaterThan(0.7)
  })
})
describe('Schützen an der Hecktür', () => {
  it('kniet innen und außen an derselben Stelle und räumt auf', () => {
    const car = new THREE.Group(), cab = new THREE.Group(), r = new RearCrew(THREE); r.begin(); r.put('a', null, { root: cab, side: 0.5, eye: 2, fwd: 1 }, 0, Math.PI, 0, 'k', () => makeWalker(THREE, '#ff0000')); r.end(0.1)
    expect(cab.children).toHaveLength(1); expect(cab.children[0].position.z).toBeCloseTo(1 - REAR_POST.z); r.begin(); r.end(0.1); expect(cab.children).toHaveLength(0); expect(car.children).toHaveLength(0)
  })
})
describe('Kampfjet', () => {
  it('Einsteigen: um den Rumpf herum, ohne Sprünge, Haube danach zu', () => {
    for (const from of [{ x: 6, z: 4 }, { x: -5, z: -4 }, { x: 0.2, z: 9 }]) {
      const s = boardSide(from), r = boardRoute('jet', from, s), box = { x: 0, z: 0, h: 0, hw: HULL.jet.hw, hl: HULL.jet.hl }; let t = 0, wide = 0, top = 0, p = boardAt('jet', 0, r, s), q = p
      while (!p.done && t < 9) { t += 1 / 60; p = boardAt('jet', t, r, s); expect(Math.hypot(p.x - q.x, p.y - q.y, p.z - q.z)).toBeLessThan(0.25); if (p.walk) expect(obbDist(box, p.x, p.z)).toBeGreaterThan(0.15); wide = Math.max(wide, p.hatch); top = Math.max(top, p.y); q = p }
      expect(p.done).toBe(true); expect(wide).toBeGreaterThan(0.95); expect(top).toBeGreaterThan(2); expect(p.hatch).toBeCloseTo(0); expect(t).toBeLessThan(6.2)
    }
  })
  it('bleibt 14 m lang, steht auf den Rädern, Pilot nur im Flug', () => {
    const j = makeJet(THREE); for (const f of j.userData.burner as THREE.Object3D[]) f.removeFromParent(); const b = new THREE.Box3().setFromObject(j), s = b.getSize(new THREE.Vector3()); expect(s.z).toBeGreaterThan(13); expect(s.z).toBeLessThan(15.6); expect(s.x).toBeLessThan(10.6); expect((j.userData.pilot as THREE.Object3D).visible).toBe(false); animatePlane(j, 1, 1, 0); expect((j.userData.pilot as THREE.Object3D).visible).toBe(true)
    const m = makeWalker(THREE, '#ff0000'); j.position.set(0, 1.85, 0); poseBoard(m, j, boardAt('jet', 0, [[4, 0], [1.85, 2.75]], 1), 0); expect(m.position.y).toBeCloseTo(0.1)
  })
  it('wird Mitspielern gemeldet', () => { const e: Entry = { u: 'a', m: 'b', k: 'jet', c: '#4d5d3a', x: 505, y: 0.1, z: 1975, h: 3.14, s: 1, a: 0, r: [[4, 0], [1.85, 2.75]], e: false, o: 0, w: 0.3, b: 2 }; expect(readEntry(JSON.parse(JSON.stringify(packEntry(e))))).toMatchObject({ k: 'jet', m: 'b' }) })
})
describe('Keine Sterne', () => {
  it('SQL: nur Admins schalten, KSK und Iron Man bleiben unberührt', () => {
    expect(sql).toMatch(/admin_race_nostar_set[\s\S]*_require_admin/); expect(sql).toContain('do update set nostar = excluded.nostar;'); expect(sql).not.toMatch(/set ksk/)
  })
  it('keine Sterne, keine Verfolger, aber Raubzüge laufen', () => {
    expect(view).toContain('n = noStar() ? 0 :'); for (const k of ['jewel', 'konvoi', 'casino', 'laden', 'ausbruch', 'steal', 'armory']) expect(view).toMatch(new RegExp(`THEFTS = new Set\\(\\[[^\\]]*'${k}'`))
  })
})
