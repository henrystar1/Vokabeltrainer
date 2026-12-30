import type * as T from 'three'
import { istRakete, type Art } from './silvester'
import type { AufbauDeps } from './silvesterAufbau'
import { kurz, ort, schlange, zeiten, type Plan } from './feuerPlan'
import { cityLift } from './gfx/lift'

type G = T.Group
export interface Bau { id: string; u: string; x: number; y: number; z: number; h: number; p: Plan; seed: number; mein: boolean; an: number | null; am: number; g: G; wo: Array<{ x: number; y: number; z: number }>; zeit: Array<number | null>; dran: boolean[]; ende: number; kabel: Array<{ kurve: T.CatmullRomCurve3; neu: T.Mesh; alt: T.Mesh; von: number; vor: boolean; s: number; seg: number }>; teile: Array<{ l: T.InstancedMesh[]; wo: number[] }>; muell: Array<{ dispose: () => void }>; kerzen: Array<{ x: number; y: number; z: number; t: number }> }
const RAD = Math.PI / 180
/** Selbst gebaute Aufbauten in der Welt (feuerPlan.ts): Modelle, Schnüre, abbrennen */
export function makeFeuerPlan(d: AufbauDeps) {
  const { THREE, fw } = d, alle: Bau[] = [], NULL = new THREE.Matrix4().makeScale(0, 0, 0), gruen = new THREE.MeshStandardMaterial({ color: 0x3fae55, roughness: 0.75, emissive: 0x176b2a, emissiveIntensity: 0.4 }), asche = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 1 }), gelb = new THREE.MeshStandardMaterial({ color: 0xfde047, emissive: 0xfacc15, emissiveIntensity: 0.9, roughness: 0.5 }), zg = new THREE.ConeGeometry(0.07, 0.22, 14).translate(0, 0.11, 0); let sek = 0, lunteT = 0
  /** Plan (rechts, vorn) → Welt */
  const welt = (o: { x: number; z: number; h: number }, x: number, y: number) => ({ x: o.x + Math.sin(o.h) * y - Math.cos(o.h) * x, z: o.z + Math.cos(o.h) * y + Math.sin(o.h) * x })
  const setz = (id: string, u: string, x: number, y: number, z: number, h: number, p: Plan, seed: number, mein: boolean): Bau => {
    const o = { x, z, h }, g = new THREE.Group(), L0 = cityLift(x, z), muell: Bau['muell'] = [], hoehe = (a: number, b: number) => d.boden(a, b, y + 0.6), lokal = (a: number, c: number, b: number) => new THREE.Vector3(a - x, c - y + cityLift(a, b) - L0, b - z); g.position.set(x, y, z); g.userData.neu = true
    const wo = p.t.map((q) => { const w = welt(o, q.x, q.y); return { x: w.x, y: hoehe(w.x, w.z), z: w.z } }), teile: Bau['teile'] = [], Q = new THREE.Quaternion(), e = new THREE.Euler(0, 0, 0, 'YXZ'), eins = new THREE.Vector3(1, 1, 1)
    const reihe = (vor: G, l: number[], hoch: (i: number) => number) => { const m = vor.children.map((c) => { const q = c as T.Mesh, im = new THREE.InstancedMesh(q.geometry, q.material, l.length); l.forEach((i, k) => { const t = p.t[i]; e.set(t.n * RAD, h - t.r * RAD, 0); im.setMatrixAt(k, new THREE.Matrix4().compose(lokal(wo[i].x, wo[i].y + hoch(i), wo[i].z), Q.setFromEuler(e), eins)) }); im.frustumCulled = false; im.castShadow = false; im.userData.neu = true; g.add(im); muell.push(im); return im }); teile.push({ l: m, wo: l }) }
    for (const a of new Set(p.t.map((q) => q.a))) reihe(d.stueck(a), p.t.flatMap((q, i) => (q.a === a ? [i] : [])), () => (istRakete(a) ? 0.03 : a === 'kerze' ? -0.05 : 0))
    const gl = p.t.flatMap((q, i) => (istRakete(q.a) ? [i] : [])), nG = gl.length; if (nG) reihe(d.silv.glas(), gl, () => 0)
    const Z = zeiten(p), zeit = Z.t, kabel: Bau['kabel'] = p.k.map((k) => {
      const ta = k.a < 0 ? 0 : zeit[k.a], tb = k.b < 0 ? 0 : zeit[k.b], vor = (ta ?? Infinity) <= (tb ?? Infinity), pts = schlange(ort(p, k.a), ort(p, k.b), k.s * 0.5).map(([a, b]) => { const w = welt(o, a, b); return lokal(w.x, hoehe(w.x, w.z) + 0.022, w.z) }), kurve = new THREE.CatmullRomCurve3(vor ? pts : pts.reverse()), seg = Math.min(160, pts.length), geo = new THREE.TubeGeometry(kurve, seg, 0.009, 5), g2 = geo.clone(), neu = new THREE.Mesh(geo, gruen), alt = new THREE.Mesh(g2, asche); alt.visible = false; muell.push(geo, g2); for (const m of [neu, alt]) { m.frustumCulled = false; m.userData.neu = true; g.add(m) }
      return { kurve, neu, alt, von: vor ? k.a : k.b, vor, s: k.s, seg }
    })
    { const w = welt(o, ...p.z), m = new THREE.Mesh(zg, gelb); m.position.copy(lokal(w.x, hoehe(w.x, w.z), w.z)); m.userData.neu = true; g.add(m) }
    d.root.add(g); const B: Bau = { id, u, x, y, z, h, p, seed, mein, an: null, am: sek, g, wo, zeit, dran: p.t.map(() => false), ende: 0, kabel, teile, muell, kerzen: [] }; alle.push(B); return B
  }
  const raus = (B: Bau) => { const i = alle.indexOf(B); if (i < 0) return; alle.splice(i, 1); d.root.remove(B.g); for (const m of B.muell) m.dispose() }
  const weg = (B: Bau, i: number, a: Art) => { let n = 0; for (const t of B.teile) { const k = t.wo.indexOf(i); if (k < 0 || (istRakete(a) && n++)) continue; for (const m of t.l) { m.setMatrixAt(k, NULL); m.instanceMatrix.needsUpdate = true } } }
  const starte = (B: Bau, i: number) => {
    const q = B.p.t[i], w = B.wo[i], s = B.seed + i * 7, r = B.h - q.r * RAD, k = Math.tan(q.n * RAD); if (q.a === 'kerze') { B.kerzen.push({ ...w, t: 0 }); return }
    if (q.a === 'boeller' || q.a === 'kette') { weg(B, i, q.a); d.wurf(q.a, w.x, w.y + 0.03, w.z, 0, 0, 0, 0.01, B.mein); return }
    const steht = q.a === 'vulkan' || q.a === 'bat16' || q.a === 'bat49'; if (!steht) weg(B, i, q.a); const v = k * (istRakete(q.a) ? 40 : 34)
    if (istRakete(q.a) && q.n > 2) d.teil(q.a, w.x, w.y + 0.03, w.z, r, s, B.mein, { wurf: [Math.sin(r) * v, 42 * Math.cos(q.n * RAD), Math.cos(r) * v, 1.6] }); else d.teil(q.a, w.x, w.y + (istRakete(q.a) ? 0.03 : 0), w.z, r + Math.PI, s, B.mein, { blind: steht, ...(q.n > 2 ? { schief: [Math.sin(r) * v, Math.cos(r) * v] as [number, number] } : {}) })
  }
  const tick1 = (B: Bau, dt: number) => {
    const p = d.ich(), e = Math.hypot(B.x - p.x, B.z - p.z); B.g.visible = e < 170; if (B.an === null) return; B.an += dt; const t = B.an; let brennt = 0
    for (const k of B.kabel) {
      const t0 = k.von < 0 ? 0 : B.zeit[k.von]; if (t0 === null || t < t0) { if (t0 !== null) brennt++; continue } const f = k.s > 0 ? Math.min(1, (t - t0) / k.s) : 1; if (f >= 1) { if (k.neu.visible) { k.neu.visible = false; k.alt.visible = true; k.alt.geometry.setDrawRange(0, Infinity) } continue } brennt++
      const n = Math.floor(k.seg * f) * 30, ip = k.neu.geometry.index!.count; k.neu.geometry.setDrawRange(n, ip - n); k.alt.geometry.setDrawRange(0, n); k.alt.visible = n > 0; if (e > 120) continue
      const q = k.kurve.getPointAt(f), x = q.x + B.x, z = q.z + B.z, y = q.y + B.y + cityLift(B.x, B.z) - cityLift(x, z); fw.lunte(x, y + 0.01, z, (dt * 90 + Math.random()) | 0); fw.funke(x, y + 0.03, z, 0, 0, 0, 0.05, [1, 0.75, 0.35], 0.28, { art: 3 }); if (lunteT <= 0) { lunteT = 0.4; d.ton('lunte', Math.hypot(x - p.x, z - p.z) * 1.5) }
    }
    let offen = 0; B.zeit.forEach((v, i) => { if (v === null || B.dran[i]) return; if (t >= v + 0.05) { B.dran[i] = true; starte(B, i) } else offen++ })
    for (const k of B.kerzen) { k.t += dt; if (k.t > 34 || e > 90) continue; const y = k.y + 0.306 - 0.2 * (k.t / 34); for (let n = (dt * (d.sparsam ? 20 : 55) + Math.random()) | 0; n > 0; n--) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 1.3; fw.funke(k.x, y, k.z, Math.cos(a) * v, (Math.random() * 2 - 0.7) * v, Math.sin(a) * v, 0.14 + Math.random() * 0.2, [1, 0.92, 0.7], 0.024, { k: 4.5, d: [1, 0.65, 0.2] }) } fw.funke(k.x, y, k.z, 0, 0, 0, 0.05, [1, 0.95, 0.8], 0.11, { art: 3 }) }
    if (!offen && !brennt && !B.ende) B.ende = t + 45; if (B.ende && t > B.ende) raus(B)
  }
  return {
    alle, setz, raus, mein: (): Bau | null => alle.find((b) => b.mein && b.an === null) ?? null, zuende: (B: Bau) => { if (B.an !== null) return false; B.an = 0; return true },
    zuend: (B: Bau) => { const w = welt(B, ...B.p.z); return { x: w.x, y: d.boden(w.x, w.z, B.y + 0.6), z: w.z } }, trifft: (B: Bau, x: number, z: number, r: number) => B.wo.some((q) => Math.hypot(q.x - x, q.z - z) < r), daten: (B: Bau) => kurz(B.p), welt,
    gesehen: (B: Bau) => { B.am = sek }, tick: (dt: number) => { sek += dt; lunteT -= dt; for (const B of [...alle]) { if (!B.mein && B.an === null && sek - B.am > 25) raus(B); else tick1(B, dt) } }, dispose: () => { for (const B of [...alle]) raus(B); gruen.dispose(); asche.dispose(); gelb.dispose(); zg.dispose() },
  }
}
