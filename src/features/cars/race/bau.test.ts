import * as THREE from 'three'
import { afterEach, describe, expect, it } from 'vitest'
import { buildBauGroup, deriveBau, parseDoc, surfaceHeight, wallPieces, type BauDoc } from './bau'
import { customPush, customTop, resetCustom, setObbs, setSurfaces } from './customData'

afterEach(() => resetCustom())

const doc: BauDoc = {
  version: 1, name: 'T', elemente: [
    { t: 'wand', a: [0, 0], b: [10, 0], y0: 0, h: 3, dicke: 0.4, mat: '#ffffff', auf: [{ art: 'tuer', s: 5, breite: 2, y0: 0, h: 2.1 }] },
    { t: 'wand', a: [20, 0], b: [30, 10], y0: 0, h: 3, dicke: 0.4, mat: 'glas' }, // schräg
    { t: 'flaeche', pts: [[0, 0], [10, 0], [10, 10], [0, 10]], y: 3, dicke: 0.2, mat: '#888888' },
    { t: 'treppe', a: [40, 0], b: [40, 8], breite: 2, y0: 0, y1: 3, mat: '#999999' },
    { t: 'lern', x: 5, z: 5, y: 0, name: 'Raum A' },
  ],
}

describe('Bau-Dokument', () => {
  it('Wand mit Tür wird in Stücke zerlegt (Tür bleibt frei)', () => {
    const w = doc.elemente[0]; if (w.t !== 'wand') throw new Error()
    const ps = wallPieces(w)
    expect(ps.length).toBe(3) // links, rechts, Sturz
    const d = deriveBau(doc)
    // in der Tür (x=5, z=0) kommt man durch, daneben nicht
    setObbs(d.obbs)
    expect(customPush(5, 0, 0.1)).toBeNull()
    expect(customPush(2, 0, 0.1)).not.toBeNull()
    expect(customPush(5, 0, -99)).toBeNull() // Auto: Tür ist auch für Autos offen
  })
  it('schräge Wand blockiert quer und lässt Parallelabstand frei', () => {
    setObbs(deriveBau(doc).obbs)
    expect(customPush(25, 5, 0.1)).not.toBeNull() // Mitte der Wand
    const p = customPush(25.3, 4.8, 0.1)! // knapp neben der Wand: Normale zeigt weg von der Wand
    expect(Math.abs(p.nx) + Math.abs(p.nz)).toBeGreaterThan(0.9)
    expect(customPush(25 + 4, 5 - 4, 0.1)).toBeNull() // 5,6 m daneben
  })
  it('Boden und Treppe tragen, Dach nur wenn man oben steht', () => {
    const d = deriveBau(doc); setSurfaces(d.surfaces)
    expect(customTop(5, 5, 0)).toBe(-Infinity) // unter dem Dach (3,2 m) nicht hochgezogen
    expect(customTop(5, 5, 3.0)).toBeCloseTo(3.2) // oben stehen
    expect(customTop(40, 4, 1.4)).toBeCloseTo(1.5, 1) // halbe Treppe
    expect(surfaceHeight(d.surfaces[1], 40, 0.01)).toBeCloseTo(0, 1)
  })
  it('parseDoc überspringt Kaputtes, buildBauGroup baut Meshes', () => {
    const p = parseDoc({ elemente: [{ t: 'wand', a: [0, 0] }, { t: 'flaeche', pts: [[0, 0]] }, { t: 'lern', x: 1, z: 2, name: 'x' }, { t: 'unbekannt' }] })
    expect(p.elemente).toHaveLength(1)
    const g = buildBauGroup(THREE, doc)
    let n = 0; g.traverse((o) => { if ((o as THREE.Mesh).isMesh) n++ })
    expect(n).toBeGreaterThan(8)
    expect(deriveBau(doc).lern[0].name).toBe('Raum A')
  })
})
