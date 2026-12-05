import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import sql from '../../../../supabase/migrations/0129_admin_car_delete.sql?raw'
import svc from '../../../services/cars.ts?raw'
import { applyXf, boxOf, boxOfAll, XF0 } from '../../../bau/xform'
import { buildPlayer, PLAYER_H } from '../../../bau/vergleich'
import { SAMPLE_SPEC, parseCarSpec } from '../customCar'
import { buildBauGroup, deriveBau, parseDoc, type BauDoc, type Element } from './bau'
import { MOEBEL } from './moebel'

describe('Update 179', () => {
  it('Möbel: parse, Kollision, 3D', () => {
    const doc = parseDoc({ elemente: [{ t: 'moebel', art: 'badewanne', x: 5, z: 6, rot: 90 }, { t: 'moebel', art: 'teppich', x: 0, z: 0 }, { t: 'moebel', art: 'gibtsnicht' }] })
    expect(doc.elemente).toHaveLength(2)
    const d = deriveBau(doc)
    expect(d.obbs).toHaveLength(1) // Teppich ist nicht fest
    expect(d.obbs[0].hx).toBeCloseTo(MOEBEL.badewanne.w / 2); expect(d.obbs[0].uz).toBeCloseTo(1)
    const g = buildBauGroup(THREE, doc); expect(g.children.length).toBe(2)
    expect(Object.values(MOEBEL).filter((m) => m.gruppe === 'Bad').length).toBeGreaterThanOrEqual(6)
  })
  it('Skalieren: Boden bleibt, x/z um die Mitte', () => {
    const els: Element[] = [{ t: 'wand', a: [0, 0], b: [10, 0], y0: 3.4, h: 3, dicke: 0.4, mat: '#fff' }, { t: 'moebel', art: 'tisch', x: 5, z: 5, y: 3.4, w: 1.4, d: 0.8, h: 0.75, rot: 0, mat: '#fff' }]
    const b = boxOfAll(els)!, o = { ...XF0((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.y0), sx: 2, sz: 2, sy: 2 }
    els.forEach((e) => applyXf(e, o))
    const a = boxOfAll(els)!
    expect(a.y0).toBeCloseTo(b.y0); expect(a.y1 - a.y0).toBeCloseTo((b.y1 - b.y0) * 2)
    expect(a.x1 - a.x0).toBeCloseTo((b.x1 - b.x0) * 2, 0)
    expect((els[1] as { w: number }).w).toBeCloseTo(2.8)
  })
  it('Verschieben, Drehen', () => {
    const e: Element = { t: 'flaeche', pts: [[0, 0], [4, 0], [4, 2], [0, 2]], y: 0, dicke: 0.2, mat: '#fff' }
    applyXf(e, { ...XF0(), dx: 1, dz: -1, dy: 0 }); expect(boxOf(e).x0).toBeCloseTo(1); expect(boxOf(e).z0).toBeCloseTo(-1)
    const m: Element = { t: 'moebel', art: 'sofa', x: 0, z: 0, y: 0, w: 2, d: 1, h: 1, rot: 0, mat: '#fff' }
    applyXf(m, { ...XF0(), rot: Math.PI / 2 }); expect(m.rot).toBeCloseTo(90)
  })
  it('Dokument-Roundtrip mit Möbeln', () => {
    const doc: BauDoc = parseDoc({ elemente: [{ t: 'moebel', art: 'sofa', x: 1, z: 2, y: 0, w: 2, d: 0.9, h: 0.85, rot: 30, mat: '#8b5e83' }] })
    expect(parseDoc(JSON.parse(JSON.stringify(doc)))).toEqual(doc)
  })
  it('Vergleichsspieler 1,75 m', () => { const b = new THREE.Box3().setFromObject(buildPlayer(THREE)); expect(b.getSize(new THREE.Vector3()).y).toBeGreaterThan(PLAYER_H - 0.1); expect(b.min.y).toBeCloseTo(0) })
  it('Auto-JSON passt zum Admin-Format', () => { const r = parseCarSpec(SAMPLE_SPEC); expect(r.ok).toBe(true); if (r.ok) expect(parseCarSpec(JSON.stringify(r.spec)).ok).toBe(true) })
  it('Admin: Auto löschen (SQL + Dienst)', () => {
    expect(sql).toMatch(/admin_car_delete/); expect(sql).toMatch(/_require_admin/); expect(sql).toMatch(/kind = 'c_' \|\| p_id/)
    expect(svc).toMatch(/adminCarDelete/)
  })
})
