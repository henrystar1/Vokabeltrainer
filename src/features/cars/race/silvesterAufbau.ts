import type * as T from 'three'
import { aufbau, aufbauZeiten, brennWeg, istRakete, kistenPlan, schnur, KISTE_VOR, type Art, type Funkenflug, type Stelle, type Vorrat } from './silvester'
import type { Feuerwerk } from './feuerwerk'
import type { Silv } from './silvesterMesh'
import { Batch } from './gfx/meshKit'
import { cityLift } from './gfx/lift'
type THREE = typeof T
type G = T.Group
/** Alles aufgebaut und mit einer Zündschnur verbunden, und die Kiste, die als Ganzes hochgeht. Beides folgt nur aus Vorrat und Zufallszahl: Zu den Mitspielern geht deshalb eine einzige Nachricht. */
export interface AufbauDeps {
  THREE: THREE; fw: Feuerwerk; silv: Silv; sparsam: boolean; stueck: (a: Art) => G
  root: { add: (...l: T.Object3D[]) => void; remove: (...l: T.Object3D[]) => void }
  boden: (x: number, z: number, y: number) => number; ich: () => { x: number; y: number; z: number; ok: boolean }; treffer: (n: number) => void; ton: (k: 'lunte', dist: number) => void
  /** Rakete, Batterie, Vulkan oder Kreisel sofort starten */ teil: (a: Art, x: number, y: number, z: number, h: number, seed: number, mein: boolean, o?: { wurf?: [number, number, number, number]; schief?: [number, number]; blind?: boolean }) => void
  /** brennender Böller fliegt los (rest = Sekunden bis zum Knall) */ wurf: (a: Art, x: number, y: number, z: number, vx: number, vy: number, vz: number, rest: number, mein: boolean) => void
}
export interface Aufbau { id: string; u: string; x: number; y: number; z: number; h: number; v: Vorrat; seed: number; mein: boolean; an: number | null; am: number; g: G; stellen: Stelle[]; ort: Array<{ x: number; y: number; z: number }>; zeit: number[]; folge: number[]; n: number; ende: number; alter: number; kerzen: Array<{ x: number; y: number; z: number; t: number }>; teile: Array<{ l: T.InstancedMesh[]; wo: number[] }>; weg: T.CurvePath<T.Vector3>; lang: number; seg: number; neu: T.Mesh; alt: T.Mesh; muell: Array<{ dispose: () => void }>; p: Array<[number, number]> }
interface Brand { x: number; y: number; z: number; t: number; plan: Funkenflug[]; i: number; seed: number; mein: boolean; m: G | null; ende: number; weh: number }
export type AufbauSys = ReturnType<typeof makeAufbau>

export function makeAufbau(d: AufbauDeps) {
  const { THREE, fw } = d, alle: Aufbau[] = [], braende: Brand[] = [], NULL = new THREE.Matrix4().makeScale(0, 0, 0)
  const gruen = new THREE.MeshStandardMaterial({ color: 0x3fae55, roughness: 0.75, emissive: 0x176b2a, emissiveIntensity: 0.4 }), asche = new THREE.MeshStandardMaterial({ color: 0x2a2724, roughness: 1 }); let lunteT = 0, sek = 0
  const welt = (o: { x: number; z: number; h: number }, u: number, v: number) => ({ x: o.x + Math.sin(o.h) * v + Math.cos(o.h) * u, z: o.z + Math.cos(o.h) * v - Math.sin(o.h) * u })
  const setz = (id: string, u: string, x: number, y: number, z: number, h: number, v: Vorrat, seed: number, mein: boolean): Aufbau | null => {
    const { stellen } = aufbau(v); if (!stellen.length) return null
    const o = { x, z, h }, S = schnur(stellen), g = new THREE.Group(), L0 = cityLift(x, z), muell: Aufbau['muell'] = [], hoehe = (px: number, pz: number) => d.boden(px, pz, y + 0.6); g.position.set(x, y, z); g.userData.neu = true
    /** Welt → Gruppe; die Straßenhügel kommen erst beim Zeichnen dazu, dort aber nur einmal für die ganze Gruppe */
    const lokal = (px: number, py: number, pz: number) => new THREE.Vector3(px - x, py - y + cityLift(px, pz) - L0, pz - z)
    const ort = stellen.map((q) => { const p = welt(o, q.u, q.v); return { x: p.x, y: hoehe(p.x, p.z), z: p.z } }), dreh = new THREE.Quaternion(), e = new THREE.Euler(), eins = new THREE.Vector3(1, 1, 1), teile: Aufbau['teile'] = []
    const reihe = (vor: G, wo: number[], mat: (i: number) => T.Matrix4) => { const l = vor.children.map((c) => { const q = c as T.Mesh, m = new THREE.InstancedMesh(q.geometry, q.material, wo.length); wo.forEach((s, k) => m.setMatrixAt(k, mat(s))); m.frustumCulled = false; m.castShadow = false; m.count = 0; m.userData.neu = true; g.add(m); muell.push(m); return m }); return { l, wo } }
    const zuend = new Batch(THREE), spitzen = new Map<number, T.Vector3>()
    for (const a of new Set(stellen.map((q) => q.a))) {
      const vor = d.stueck(a), lu = (vor.userData.lunte as number[] | undefined) ?? [0, 0.1, 0]
      teile.push(reihe(vor, stellen.flatMap((q, i) => (q.a === a ? [i] : [])), (i) => { const q = stellen[i], r = istRakete(a); e.set(r ? [0.05, -0.05, 0][q.i] : 0, h + Math.PI + (r ? q.i * 2.1 : 0), r ? [0.04, 0.04, -0.07][q.i] : 0, 'YXZ'); const m = new THREE.Matrix4().compose(lokal(ort[i].x, ort[i].y + (r ? 0.03 : a === 'kerze' ? -0.05 : 0), ort[i].z), dreh.setFromEuler(e), eins); spitzen.set(i, new THREE.Vector3(lu[0], lu[1], lu[2]).applyMatrix4(m)); return m }))
    }
    const glaeser = stellen.flatMap((q, i) => (istRakete(q.a) && q.i === 0 ? [i] : [])); if (glaeser.length) teile.push(reihe(d.silv.glas(), glaeser, (i) => new THREE.Matrix4().setPosition(lokal(ort[i].x, ort[i].y, ort[i].z))))
    // Schnur am Boden entlang, dazu ein kurzes Stück hoch zu jeder Lunte
    const weg = new THREE.CurvePath<T.Vector3>(), pts: T.Vector3[] = [], am = (u2: number, v2: number) => { const q = welt(o, u2, v2); return lokal(q.x, hoehe(q.x, q.z) + 0.022, q.z) }
    S.p.forEach((q, i) => { if (!i) { pts.push(am(q[0], q[1])); return } const a = S.p[i - 1], n = Math.max(1, Math.ceil(Math.hypot(q[0] - a[0], q[1] - a[1]) / 0.7)); for (let k = 1; k <= n; k++) pts.push(am(a[0] + ((q[0] - a[0]) * k) / n, a[1] + ((q[1] - a[1]) * k) / n)) })
    for (let i = 1; i < pts.length; i++) weg.add(new THREE.LineCurve3(pts[i - 1], pts[i])); for (let i = 0; i < stellen.length; i++) { const j = S.nr[i], von = am(S.p[j][0], S.p[j][1]), t = spitzen.get(i)!; zuend.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([von, von.clone().lerp(t, 0.5).add(new THREE.Vector3(0, 0.02, 0)), t]), 3, 0.0034, 4), gruen) }
    const seg = Math.min(900, pts.length * 3), geo = new THREE.TubeGeometry(weg, seg, 0.0062, 5), neu = new THREE.Mesh(geo, gruen), g2 = geo.clone(), alt = new THREE.Mesh(g2, asche); alt.visible = false; muell.push(geo, g2); for (const m of [neu, alt]) { m.frustumCulled = false; m.userData.neu = true; g.add(m) }
    const zg = new THREE.Group(); zuend.build(zg); zg.name = 'Lunten'; zg.traverse((c) => { const m = c as T.Mesh; if (m.isMesh) { m.frustumCulled = false; m.castShadow = false; muell.push(m.geometry) } }); g.add(zg); d.root.add(g)
    const zeit = aufbauZeiten(stellen, seed), folge = stellen.map((_, i) => i).sort((a, b) => zeit[a] - zeit[b])
    const A: Aufbau = { id, u, x, y, z, h, v, seed, mein, an: null, am: sek, g, stellen, ort, zeit, folge, n: 0, ende: 0, alter: 0, kerzen: [], teile, weg, lang: S.lang, seg, neu, alt, muell, p: S.p }; alle.push(A); return A
  }
  const raus = (A: Aufbau) => { const i = alle.indexOf(A); if (i < 0) return; alle.splice(i, 1); d.root.remove(A.g); for (const m of A.muell) m.dispose() }
  const weg = (A: Aufbau, i: number) => { for (const t of A.teile) { const k = t.wo.indexOf(i); if (k < 0 || t === A.teile[A.teile.length - 1] && istRakete(A.stellen[i].a)) continue; for (const m of t.l) { m.setMatrixAt(k, NULL); m.instanceMatrix.needsUpdate = true } } }
  const starte = (A: Aufbau, i: number) => {
    const q = A.stellen[i], p = A.ort[i], s = A.seed + i * 7; if (q.a === 'kerze') { A.kerzen.push({ x: p.x, y: p.y, z: p.z, t: 0 }); return }
    if (q.a === 'boeller' || q.a === 'kette') { weg(A, i); d.wurf(q.a, p.x, p.y + 0.03, p.z, 0, 0, 0, 0.01, A.mein); return }
    const steht = q.a === 'vulkan' || q.a === 'bat16' || q.a === 'bat49'; if (!steht) weg(A, i); d.teil(q.a, p.x, p.y + (istRakete(q.a) ? 0.03 : 0), p.z, A.h + Math.PI, s, A.mein, { blind: steht })
  }
  const tickAufbau = (A: Aufbau, dt: number) => {
    const p = d.ich(), e = Math.hypot(A.x - p.x, A.z - p.z); A.g.visible = e < 170; if (A.alter < 1.4) { A.alter += dt; const k = Math.min(1, A.alter / 1.2); for (const t of A.teile) for (const m of t.l) m.count = Math.ceil(t.wo.length * k) }
    if (A.an === null) return; A.an += dt; const f = brennWeg(A.an, A.lang) / A.lang
    if (f < 1) { const n = Math.floor(A.seg * f) * 30, ip = A.neu.geometry.index!.count; A.neu.geometry.setDrawRange(n, ip - n); A.alt.geometry.setDrawRange(0, n); A.alt.visible = n > 0; const q = A.weg.getPointAt(f), wx = q.x + A.x, wz = q.z + A.z, wy = q.y + A.y + cityLift(A.x, A.z) - cityLift(wx, wz); fw.lunte(wx, wy + 0.01, wz, (dt * 130 + Math.random()) | 0); fw.funke(wx, wy + 0.03, wz, 0, 0, 0, 0.05, [1, 0.75, 0.35], 0.3, { art: 3 }); lunteT -= dt; if (lunteT <= 0) { lunteT = 0.4; d.ton('lunte', Math.hypot(wx - p.x, wz - p.z) * 1.5) } } else if (A.neu.visible) { A.neu.visible = false; A.alt.visible = true; A.alt.geometry.setDrawRange(0, Infinity) }
    while (A.n < A.folge.length && A.zeit[A.folge[A.n]] <= A.an) starte(A, A.folge[A.n++])
    if (A.n >= A.folge.length) { const l = A.g.getObjectByName('Lunten'); if (l) l.visible = false; if (!A.ende) A.ende = A.an + 40 }
    for (const k of A.kerzen) { k.t += dt; if (k.t > 34) continue; const y = k.y + 0.306 - 0.2 * (k.t / 34); if (e < 90) for (let n = (dt * (d.sparsam ? 20 : 55) + Math.random()) | 0; n > 0; n--) { const a = Math.random() * 6.283, v = 0.5 + Math.random() * 1.3; fw.funke(k.x, y, k.z, Math.cos(a) * v, (Math.random() * 2 - 0.7) * v, Math.sin(a) * v, 0.14 + Math.random() * 0.2, [1, 0.92, 0.7], 0.024, { k: 4.5, d: [1, 0.65, 0.2] }) } fw.funke(k.x, y, k.z, 0, 0, 0, 0.05, [1, 0.95, 0.8], 0.11, { art: 3 }) }
    if (A.ende && A.an > A.ende) raus(A)
  }
  /** Kiste in Brand: `m` ist das Modell der Kiste (oder null beim Einkaufswagen) */
  const brand = (x: number, y: number, z: number, h: number, v: Vorrat, seed: number, mein: boolean, wagen: boolean) => { const plan = kistenPlan(v, seed); if (!plan.length) return; let m: G | null = null; if (!wagen) { m = d.silv.kiste(); m.position.set(x, y, z); m.rotation.y = h; d.root.add(m) } braende.push({ x, y: y + (wagen ? 0.72 : 0.1), z, t: 0, plan, i: 0, seed, mein, m, ende: plan[plan.length - 1].t + 3, weh: 0 }); fw.laut('zisch', x, y, z) }
  const tickBrand = (b: Brand, dt: number) => {
    b.t += dt; const p = d.ich(), e = Math.hypot(b.x - p.x, b.z - p.z, b.y - p.y), k = Math.min(1, b.t / KISTE_VOR), aus = Math.min(1, (b.ende - b.t) / 2), W = k * aus * (d.sparsam ? 0.45 : 1)
    for (let n = (dt * 150 * W + Math.random()) | 0; n > 0; n--) { const a = Math.random() * 6.283, r = Math.random() * 0.3; fw.funke(b.x + Math.sin(a) * r, b.y + 0.12, b.z + Math.cos(a) * r, 0, 1 + Math.random() * 2, 0, 0.3 + Math.random() * 0.5, [1, 0.62, 0.18], 0.34 * (0.4 + 0.6 * k), { k: 0.9, g: -0.5, d: [0.9, 0.18, 0.02] }) }
    for (let n = (dt * 210 * W + Math.random()) | 0; n > 0; n--) { const a = Math.random() * 6.283, v = 1 + Math.random() * 4; fw.funke(b.x, b.y + 0.3, b.z, Math.cos(a) * v, 2 + Math.random() * 5, Math.sin(a) * v, 0.3 + Math.random() * 0.6, [1, 0.9, 0.6], 0.05, { k: 1.6, d: [1, 0.5, 0.15] }) }
    if (Math.random() < dt * 5 * k) fw.rauch(b.x, b.y + 0.7, b.z, 1.4, 3.4, 0.26, undefined, 1.6); lunteT -= dt; if (lunteT <= 0) { lunteT = 0.35; if (b.t < b.ende - 2) { d.ton('lunte', e); if (Math.random() < 0.3) fw.laut('zisch', b.x, b.y, b.z) } }
    b.weh -= dt; if (b.t > KISTE_VOR && b.t < b.ende - 1.5 && e < 2.3 && p.ok && b.weh <= 0) { b.weh = 1.1; d.treffer(8) }
    while (b.i < b.plan.length && b.plan[b.i].t <= b.t) {
      const q = b.plan[b.i], s = b.seed + b.i * 5, X = Math.sin(q.w), Z = Math.cos(q.w), y = b.y + 0.3; b.i++
      if (q.a === 'boeller' || q.a === 'kette') d.wurf(q.a, b.x, y, b.z, X * (1 + 3.5 * q.k), 3 + 3.5 * q.k, Z * (1 + 3.5 * q.k), 0.1 + 0.8 * q.k, b.mein)
      else if (q.a === 'erbse') d.wurf('erbse', b.x, y, b.z, X * 3, 2 + 3 * q.k, Z * 3, 99, b.mein)
      else if (q.a === 'kerze') for (let n = 0; n < (d.sparsam ? 14 : 30); n++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2.5; fw.funke(b.x + X * 0.2, y + 0.1, b.z + Z * 0.2, Math.cos(a) * v, Math.random() * 3, Math.sin(a) * v, 0.3 + Math.random() * 0.5, [1, 0.92, 0.7], 0.04, { k: 3 }) }
      else if (q.a === 'kreisel') { const x = b.x + X * 1.1, z = b.z + Z * 1.1; d.teil('kreisel', x, d.boden(x, z, b.y + 0.5), z, q.w, s, b.mein) }
      else if (istRakete(q.a)) d.teil(q.a, b.x, b.y - 0.35, b.z, q.w, s, b.mein, { wurf: [X * (4 + 20 * q.k), 42 - 26 * q.k, Z * (4 + 20 * q.k), 1.7 - 0.55 * q.k] })
      else d.teil(q.a, b.x, b.y, b.z, q.w, s, b.mein, { blind: true, schief: [X * (3 + 11 * q.k), Z * (3 + 11 * q.k)] })
    }
    if (b.m && b.t > b.ende - 1.6) { b.m.scale.y = Math.max(0.05, (b.ende - b.t) / 1.6) } if (b.t < b.ende) return; if (b.m) d.root.remove(b.m); for (let i = 0; i < 4; i++) fw.rauch(b.x, b.y + 0.2, b.z, 1.2, 3, 0.3); braende.splice(braende.indexOf(b), 1)
  }
  return {
    alle, setz, raus, brand, braende, mein: (): Aufbau | null => alle.find((a) => a.mein && a.an === null) ?? null,
    zuende: (A: Aufbau) => { if (A.an !== null) return false; A.an = 0; return true },
    /** Liegt der Punkt an einem Stück oder an der Schnur? */ trifft: (A: Aufbau, x: number, z: number, r: number): boolean => A.ort.some((q) => Math.hypot(q.x - x, q.z - z) < r) || A.p.some((q) => { const w = welt(A, q[0], q[1]); return Math.hypot(w.x - x, w.z - z) < r }),
    /** Passt der Aufbau hierher? */ platz: (x: number, y: number, z: number, h: number, v: Vorrat, frei: (x: number, z: number) => boolean): boolean => { const { tief } = aufbau(v); for (let u = -3.2; u <= 3.3; u += 1.6) for (let w = 0; w <= tief + 0.8; w += 1.2) { const q = welt({ x, z, h }, u, w); if (Math.abs(d.boden(q.x, q.z, y + 0.6) - y) > 1 + w * 0.1 || !frei(q.x, q.z)) return false } return true },
    tick: (dt: number) => { sek += dt; for (const A of [...alle]) { if (!A.mein && A.an === null && sek - A.am > 25) raus(A); else tickAufbau(A, dt) } for (const b of [...braende]) tickBrand(b, dt) },
    gesehen: (A: Aufbau) => { A.am = sek }, dispose: () => { for (const A of [...alle]) raus(A); gruen.dispose(); asche.dispose() },
  }
}
