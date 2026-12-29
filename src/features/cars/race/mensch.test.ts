import { beforeAll, afterAll, describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MenschDaten, setzeMenschDaten } from './menschDaten'
import { Bau, frisur, grob, kleidung, HOEHE_AUGE } from './menschForm'
import { bein, fuss, takt } from './menschGang'
import { makeSkinWalker, makeWalkerModel, poseWalker, skinTausch } from './walkerMesh'
import { CUTS, HAARE, HOSEN, SCHUHE, START_FIT, mensch, packFit, readFit } from './outfit'

let D: MenschDaten
beforeAll(async () => { const fs = (await import(/* @vite-ignore */ `node:${'fs'}`)) as { readFileSync: (p: string) => { buffer: ArrayBuffer; byteOffset: number; byteLength: number } }, b = fs.readFileSync('public/mensch/human.bin'); D = new MenschDaten(b.buffer.slice(b.byteOffset, b.byteOffset + b.byteLength), null) })
afterAll(() => setzeMenschDaten(null))
describe('Figuren mit Skelett', () => {
  it('links ist +x, Blick nach +z, alle Formen haben die Augen auf gleicher Höhe', () => { expect(D.gelenk('uarmL', 0)[0]).toBeGreaterThan(0.1); expect(D.auge(0, 0).p[2]).toBeGreaterThan(0.03); for (let f = 0; f < 9; f++) expect(new Bau(D, f, 0).auge(0).p[1]).toBeCloseTo(HOEHE_AUGE, 2) })
  it('jede Kleidung hat gültige Dreiecke und Gewichte', () => {
    for (const f of [0, 4, 8]) for (let cut = 0; cut < CUTS.length; cut++) for (const [s, m] of kleidung(new Bau(D, f, 0), { cut, hose: cut % HOSEN.length, schuh: cut % SCHUHE.length })) { const n = `${f}/${CUTS[cut]}/${s}`; expect(m.idx.length, n).toBeGreaterThan(0); let mx = 0; for (const i of m.idx) mx = Math.max(mx, i); expect(mx, n).toBeLessThan(m.n); expect(m.pos.every(Number.isFinite), n).toBe(true); for (let i = 0; i < m.n; i += 37) expect(m.sw![i * 4] + m.sw![i * 4 + 1] + m.sw![i * 4 + 2] + m.sw![i * 4 + 3], n).toBeGreaterThan(200) }
  })
  it('alle Frisuren, vereinfachte Fassungen werden viel kleiner', () => { const B = new Bau(D, 3, 2); HAARE.forEach((n, i) => { for (const hut of [false, true]) { const q = frisur(B, i, hut); if (i) expect((q.netz ?? q.stoff)!.pos.every(Number.isFinite), n).toBe(true) } }); const k = B.teil('head'), g = grob(k, 0.0085); expect(g.idx.length).toBeLessThan(k.idx.length * 0.45); expect(grob(k, 0.024).idx.length).toBeLessThan(k.idx.length * 0.1) })
  it('Gang: der Fuß steht in der Standphase still, das Bein reicht bis zum Boden', () => {
    for (const sp of [1.2, 3, 7]) { const half = 0.4, a = fuss(0.05, sp, half), b = fuss(0.1, sp, half), c = fuss(0.15, sp, half); expect(a.s - b.s).toBeCloseTo(b.s - c.s, 5); expect(fuss(0.2, sp, half).h).toBeLessThan(0.01) } expect(takt(1.4)).toBeGreaterThan(0.7)
    const { hue, knie } = bein(0.2, 0.8, 0.44, 0.45); expect(Math.sin(hue) * 0.44 + Math.sin(hue - knie) * 0.45).toBeCloseTo(0.2, 4); expect(Math.cos(hue) * 0.44 + Math.cos(hue - knie) * 0.45).toBeCloseTo(0.8, 4)
  })
  it('Minecraft-Skin kommt nachträglich: die Figur läuft, liegt, duckt und schlägt ohne Fehler', () => {
    const m = makeWalkerModel(THREE, '#ff0000'); Object.assign(m.userData, { neu: true, rig: {}, masse: { l1: 0.44, l2: 0.45 }, gang: {}, fussL: new THREE.Group(), fussR: new THREE.Group() })
    skinTausch(m, makeSkinWalker(THREE, {} as HTMLCanvasElement)); expect(m.userData.neu).toBeUndefined(); expect(m.userData.kneeL).toBeUndefined()
    const vorher = (m.userData.legL as THREE.Group).rotation.x; poseWalker(m, 1, 3, 0, false); expect((m.userData.legL as THREE.Group).rotation.x).not.toBe(vorher)
    m.userData.duck = true; for (const [stun, air, punch] of [[0, false, 0], [1, false, 0], [0, true, 0], [0, false, 0.4]] as const) for (const k of [0, 1, 2, 3]) { m.userData.punchKind = k; expect(() => poseWalker(m, 2, 5, stun, air, punch)).not.toThrow() }
  })
  it('Aussehen packen und lesen, alte Kleidung ohne Körper bleibt gültig', () => { for (let i = 0; i < 60; i++) { const f = { ...START_FIT, cut: i % 10, hose: i % 5, schuh: i % 3, k: mensch(i) }; expect(readFit(packFit(f))).toEqual(f) } expect(readFit('2350b82b3442eef1f4-1-016181d-016181d')?.k).toBeUndefined(); void THREE })
})
