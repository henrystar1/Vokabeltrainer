import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { MAX_GUNS, gunRoom, syncCarry, toggleBaton, toggleCarry } from './carry'
import { EgoBody } from './egoBody'
import { farmClear } from './farm'
import { newWalker, stepWalker, type Walker } from './foot'
import { trees } from './forest'
import { BAD, DECKS, KIDS, LOUNGERS, POOLS, POSTS, SLIDES, badDepth, badSpot, inBath, onBoard, slideAt, slideLen, slideStep, waveAt } from './freibad'
import { inWater, waterBed, waterLevel } from './lake'
import { hillH, outRoads } from './mountains'
import { makeSplash } from './splash'
import { airPose, divePose, newTrick, readPose, slidePose, swimPose, trickEnd, trickPress, trickStep, type TrickKey } from './tricks'
import { makeWalkerModel } from './walkerMesh'

const idle = { fwd: false, back: false, left: false, right: false }
const run = (w: Walker, s: number, i: Partial<Parameters<typeof stepWalker>[1]> = {}): Walker => { for (let k = 0; k < s * 60; k++) w = stepWalker(w, { ...idle, ...i }, 1 / 60); return w }
const at = (u: number, v: number, y = 0, h = 0) => newWalker(BAD.cx + u, BAD.cz + v, h, y)

describe('Freibad am Stadtrand', () => {
  it('liegt eben und frei: kein Hof, keine Straße, kein Baum im Weg', () => {
    for (let u = -90; u <= 90; u += 6) for (let v = -70; v <= 70; v += 5) { const x = BAD.cx + u, z = BAD.cz + v; expect(Math.abs(hillH(x, z))).toBeLessThan(0.01); expect(farmClear(x, z)).toBe(false) }
    for (const r of outRoads()) for (const [x, z] of r) expect(Math.abs(x - BAD.cx) < 92 && Math.abs(z - BAD.cz) < 72).toBe(false)
    expect(trees().some((t) => Math.abs(t.x - BAD.cx) < 92 && Math.abs(t.z - BAD.cz) < 72)).toBe(false)
  })
  it('nichts steht im Wasser, Becken überschneiden sich nicht', () => {
    for (const p of [...POSTS, ...LOUNGERS.map(([u, v]) => ({ u, v }))]) expect(badDepth(BAD.cx + p.u, BAD.cz + p.v)).toBe(0)
    const all = [...POOLS, KIDS]; all.forEach((a, i) => all.forEach((b, j) => { if (j > i) expect(a.u0 < b.u1 && a.u1 > b.u0 && a.v0 < b.v1 && a.v1 > b.v0).toBe(false) }))
  })
  it('alle Türme sind zu Fuß erreichbar bis 10 und 14 m', () => {
    const steps = (pts: Array<[number, number]>, s: Walker) => { let w = s; for (const [u, v] of pts) for (let k = 0; k < 900; k++) { const dx = BAD.cx + u - w.x, dz = BAD.cz + v - w.z; if (Math.hypot(dx, dz) < 0.25) break; w = stepWalker({ ...w, h: Math.atan2(dx, dz) }, { ...idle, fwd: true }, 1 / 60) } return w }
    expect(steps([[-47.6, 31.2], [-49.2, 31.2], [-49.2, 18.6], [-47.6, 18.6], [-47.6, 31.2], [-49.2, 31.2], [-49.2, 18.6], [-60, 18.3]], at(-47.6, 18.5)).y).toBeCloseTo(10, 1)
    expect(steps([[33, 51.4], [33, 53], [16.5, 53], [16.5, 51.4], [33, 51.4], [33, 53], [11, 53], [11, 51]], at(17, 51.4)).y).toBeCloseTo(14, 1)
    expect(DECKS.length).toBeGreaterThan(18); expect(onBoard(BAD.cx - 61, BAD.cz + 23.8, 1)).toBe(true)
  })
  it('jede Rutsche startet oben, läuft durch und endet im Rutschenbecken', () => {
    expect(SLIDES).toHaveLength(5)
    for (const s of SLIDES) {
      const a = slideAt(s.id, 0), e = slideAt(s.id, slideLen(s.id)); expect(badSpot(a.x, a.z, a.y)?.a).toBe(s.id); expect(badSpot(a.x, a.z, 0)).toBeNull(); expect(inBath(e.x + Math.sin(e.h), e.z + Math.cos(e.h)), s.id).toBe(true)
      let m = 0.4, v = 1.8, t = 0, top = 0; for (; t < 40; t += 1 / 60) { const q = slideStep(s.id, m, v, 1 / 60); m = q.m; v = q.v; top = Math.max(top, v); if (q.done) break } expect(t, s.id).toBeLessThan(20); if (s.id === 'freifall') expect(top).toBeGreaterThan(12)
    }
  })
  it('Wellen: nur im Wellenbad, mit Pausen; am Strand watet man hinein', () => {
    expect(waveAt(BAD.cx, BAD.cz - 18, 10)).toBe(0); let hi = 0; for (let t = 5; t < 35; t += 0.1) hi = Math.max(hi, waveAt(BAD.cx + 60, BAD.cz - 26, t)); expect(hi).toBeGreaterThan(0.3); expect(waveAt(BAD.cx + 60, BAD.cz - 26, 50)).toBe(0)
    const w = run(at(60, 10, 0, Math.PI), 1.3, { fwd: true }); expect(w.y).toBeLessThan(-0.15); expect(w.sw).toBe(false); expect(run(w, 3, { fwd: true }).sw).toBe(true)
  })
})
describe('Tauchen', () => {
  it('ein Sprung taucht ein und treibt wieder auf', () => {
    let w: Walker = { ...at(-70, 27, 10), vy: 0 }, low = 0; for (let k = 0; k < 600; k++) { w = stepWalker(w, idle, 1 / 60); low = Math.min(low, w.y) }
    expect(low).toBeLessThan(-1.8); expect(low).toBeGreaterThan(-5); expect(w.sw).toBe(true); expect(w.y).toBeCloseTo(BAD.water - 0.12, 1)
  })
  it('abtauchen bis zum Grund, nicht durch die Wand, wieder hoch und hinaus', () => {
    const d = run(at(-34, -14, -0.2, Math.PI / 2), 3, { dive: -1, look: 0 }); expect(d.dv).toBe(true); expect(d.y).toBeGreaterThan(-2.2); expect(d.y).toBeLessThan(-1.6)
    const wall = run(d, 2, { dive: 0, look: 0, fwd: true }); expect(wall.sw).toBe(true); expect(wall.x - BAD.cx).toBeLessThan(-31.9)
    const up = run(wall, 2, { dive: 1 }); expect(up.dv).toBe(false); expect(run(up, 1.5, { fwd: true }).sw).toBe(false)
  })
  it('im See und im Meer schwimmt und taucht man auch', () => { for (const [x, z] of [[490, -500], [900, 100]]) { const w = run(newWalker(x, z, 0, 0), 1); expect(w.sw).toBe(true); expect(w.y).toBeCloseTo(waterLevel(x, z) - 0.12, 1); const d = run(w, 2, { dive: -1, look: 0 }); expect(d.dv).toBe(true); expect(d.y).toBeGreaterThan(waterBed(x, z)); expect(run(d, 3, { dive: 1 }).dv).toBe(false) } })
  it('See und Meer haben einen Grund', () => { for (let x = 380; x < 700; x += 20) if (inWater(x, -540)) { expect(waterBed(x, -540)).toBeLessThan(waterLevel(x, -540)); expect(waterBed(x, -540)).toBeGreaterThan(-4) } })
})
describe('Kunststücke', () => {
  const jump = (keys: TrickKey[], s: number) => { let q = newTrick(10, true); for (const k of keys) q = trickPress(q, k); for (let t = 0; t < s; t += 1 / 60) q = trickStep(q, 1 / 60, 10); return trickEnd(q) }
  it('Namen und Wertung', () => {
    expect(jump(['vor', 'vor'], 1.4)).toMatchObject({ name: 'Doppelter Salto vorwärts', flat: false }); expect(jump(['rueck', 'schraube'], 1.3).name).toBe('Salto rückwärts mit Schraube'); expect(jump(['koepper'], 1).name).toBe('Kopfsprung'); expect(jump(['bombe'], 1).name).toBe('Arschbombe'); expect(jump([], 1).name).toBe('Kerze'); expect(jump(['vor', 'koepper'], 1.4).name).toBe('Salto vorwärts als Kopfsprung')
    expect(jump(['bombe'], 1).splash).toBeGreaterThan(jump(['koepper'], 1).splash * 2); expect(jump(['vor', 'vor'], 1.4).points).toBeGreaterThan(jump(['vor'], 1.4).points)
  })
  it('zu spät gedreht gibt einen Bauchklatscher', () => { let bad = false; for (let s = 0.1; s < 0.8; s += 0.03) bad ||= jump(['vor'], s).flat; expect(bad).toBe(true) })
  it('Haltungen: Kopf ist beim Kopfsprung unten, beim Schwimmen oben; Netzwerte werden geprüft', () => {
    const m = makeWalkerModel(THREE, '#ff0000'), head = () => { m.updateMatrixWorld(true); return m.children[0].localToWorld(new THREE.Vector3(0, 1.65, 0)) }
    airPose(m, { f: Math.PI, w: 0, k: 0, d: 1 }); expect(head().y).toBeLessThan(0.4); for (let i = 0; i < 80; i++) swimPose(m, i * 0.1, 3); const h = head(); expect(h.y).toBeGreaterThan(-0.05); expect(h.y).toBeLessThan(0.5); expect(h.z).toBeGreaterThan(0.4)
    for (let i = 0; i < 80; i++) swimPose(m, i * 0.1, 0); expect(head().y).toBeGreaterThan(0.1); divePose(m, 1, 0, 3); expect(Math.abs(head().y)).toBeLessThan(0.6); slidePose(m, 0.2); expect(head().z).toBeLessThan(-0.3)
    expect(readPose([0, 1, 2, 0, 1])).toBeDefined(); expect(readPose([0, NaN])).toBeUndefined(); expect(readPose('x')).toBeUndefined()
  })
  it('Spritzer: große Bombe wirft mehr Tropfen und alles fällt zurück', () => {
    const s = makeSplash(THREE, new THREE.Group()); s.hit(0, 0, 0, 0.4); s.tick(0.02); const a = s.live(); s.hit(0, 0, 0, 2.5); s.tick(0.02); expect(s.live()).toBeGreaterThan(a * 2); for (let i = 0; i < 400; i++) s.tick(0.02); expect(s.live()).toBe(0)
  })
})
describe('Ich-Ansicht und Schlagstock', () => {
  it('Körper ohne Kopf und Arme, danach alles wie vorher', () => {
    const m = makeWalkerModel(THREE, '#ff0000'), b = new EgoBody(THREE), da = (o: THREE.Object3D) => (o as THREE.Mesh).isMesh && ((o as THREE.Mesh).material as THREE.Material).colorWrite, stoffe = () => { const l: unknown[] = []; m.traverse((o) => { if ((o as THREE.Mesh).isMesh) l.push((o as THREE.Mesh).material) }); return l }, vor = stoffe(), oben = () => { let y = 0, n = 0; m.updateMatrixWorld(true); m.traverseVisible((o) => { if (!da(o)) return; n++; const g = (o as THREE.Mesh).geometry; g.computeBoundingBox(); y = Math.max(y, g.boundingBox!.clone().applyMatrix4(o.matrixWorld).getCenter(new THREE.Vector3()).y) }); return [y, n] }
    b.set(m); let [y, n] = oben(); expect(n).toBeGreaterThan(2); expect(y).toBeLessThan(1.47); expect(y).toBeGreaterThan(1)
    // Kommt der Kopf im Hintergrund neu dazu oder wird er eingeschaltet, bleibt er trotzdem weg
    const neu = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.2, 0.2), new THREE.MeshStandardMaterial()); neu.position.y = 1.7; neu.userData.kopf = true; m.children[0].add(neu); b.set(m); expect(oben()[0]).toBeLessThan(1.47); m.children[0].remove(neu)
    b.set(m, true); [y, n] = oben(); expect(n).toBe(0); b.set(null); expect(stoffe()).toEqual(vor)
  })
  it('ohne Schlagstock passt eine Waffe mehr', () => {
    let c = syncCarry({ on: [], known: [] }, () => true); expect(c.on).toHaveLength(MAX_GUNS); const k = c.known.find((q) => !c.on.includes(q))!; expect(toggleCarry(c, k)).toBeNull()
    c = toggleBaton(c)!; expect(gunRoom(c)).toBe(4); c = toggleCarry(c, k)!; expect(c.on).toHaveLength(4); expect(toggleBaton(c)).toBeNull(); expect(syncCarry(c, () => true)).toEqual(c); expect(toggleBaton(toggleCarry(c, k)!)?.home).toBe(false)
  })
})
