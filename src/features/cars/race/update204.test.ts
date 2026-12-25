import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { EntryShow, packEntry, readEntry, type Entry } from './entryNet'
import { boardRoute } from './tankCtl'
import { shotBlocked } from './shoot'
import { city } from './city'
import { POLICE } from './city'

const base: Entry = { u: 'a', m: 'b', k: 'tank', c: '#4d5d3a', x: 5, y: 0, z: 7, h: 1, s: 1, a: 0, r: boardRoute('tank', { x: 3, z: 1 }, 1), e: false, o: 0, w: 0.4, b: 2 }
const figure = () => { const g = new THREE.Group(); const inner = new THREE.Group(); g.add(inner); for (const k of ['armL', 'armR', 'legL', 'legR']) { const q = new THREE.Group(); q.position.y = 0.7; inner.add(q); g.userData[k] = q } return g }

describe('Einsteigen bei den anderen', () => {
  it('Meldung übersteht Packen und Prüfen, Unsinn fällt weg', () => {
    const e = readEntry(JSON.parse(JSON.stringify(packEntry(base))))!
    expect(e.k).toBe('tank'); expect(e.r).toHaveLength(base.r.length); expect(readEntry({ u: 'a', m: 'x' })?.m).toBe('x')
    const p = packEntry(base); for (const bad of [{ ...p, x: NaN }, { ...p, k: 'fahrrad' }, { ...p, r: [[0, 0]] }, { ...p, r: 'x' }, { ...p, m: 'q' }, { ...p, u: 5 }, { ...p, o: 99 }]) expect(readEntry(bad)).toBeNull()
  })
  for (const m of ['b', 't', 'j'] as const) it(`Animation läuft ab und räumt auf (${m})`, () => {
    const scene = new THREE.Group(), f = figure(), out = { gone: false, took: 0 }; scene.add(f)
    const show = new EntryShow({ scene, figure: () => (out.gone ? null : f), gone: () => out.gone, find: () => null, car: () => new THREE.Group(), driver: figure, rig: () => null, ground: () => 0, took: () => { out.took++ }, sfx: () => undefined })
    show.add({ ...base, m, k: m === 'b' ? 'tank' : 'kombi', e: true }); expect(scene.children).toHaveLength(3)
    let top = 0; for (let i = 0; i < 70; i++) { f.visible = true; show.tick(1 / 30); top = Math.max(top, f.position.y); expect(Math.hypot(f.position.x - 5, f.position.z - 7)).toBeLessThan(5) }
    if (m === 'b') expect(top).toBeGreaterThan(1.5)
    out.gone = true; show.tick(1 / 30); expect(out.took).toBe(1); expect(show.runs.size).toBe(0); expect(scene.children).toEqual([f])
  })
})
describe('Schüsse von oben', () => {
  it('Häuser halten Kugeln aus dem Hubschrauber auf, freie Sicht nicht', () => {
    const b = city().buildings.find((q) => q.kind !== 'bank' && q.kind !== 'army' && q.h > 12 && q.w > 8 && q.d > 8)!
    expect(shotBlocked(b.x, 14, b.z - b.d / 2 - 30, b.x, 1, b.z + b.d / 2 + 4)).toBe(true)
    const l = POLICE.lot; expect(shotBlocked(l.x0 + 8, 40, l.z0 + 6, l.x0 + 8, 1, l.z0 + 6)).toBe(false)
  })
})
