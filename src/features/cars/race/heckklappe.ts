import type * as T from 'three'
import { openRig, type DoorRig } from './carDoor'
import { isSwat } from './swatDoors'

type THREE = typeof T
/** Kofferraumklappe: wird aus der fertigen Karosserie herausgeschnitten (egal welches Auto), darunter liegt ein ausgekleideter Laderaum. Nach dem Schließen trägt das Auto wieder seine alten Formen. */
export interface Klappe { art: 'stufe' | 'heck' | 'pritsche' | 'swat'; /** Laderaum in Autokoordinaten: Mitte und Maße */ raum: { x: number; y: number; z: number; b: number; h: number; t: number }; inhalt: T.Group; set: (k: number) => void; weg: () => void }
type Kiste = [number, number, number, number, number, number]
/** Dreiecke an einem Quader zerschneiden: `drin` = Stück im Quader (Autokoordinaten), `rest` = übrige Form (eigene Koordinaten) */
export function schneide(THREE: THREE, g: T.BufferGeometry, m: T.Matrix4 | null, k: Kiste): { drin: T.BufferGeometry | null; rest: T.BufferGeometry | null } {
  const P = g.attributes.position, namen = Object.keys(g.attributes).filter((n) => n !== 'position' && !!(g.attributes[n] as T.BufferAttribute).array), at = namen.map((n) => g.attributes[n] as T.BufferAttribute), ix = g.index, N = ix ? ix.count : P.count, v = new THREE.Vector3()
  // je Ecke: Autokoordinaten (3), eigene Koordinaten (3), übrige Werte
  const ecke = (i: number): number[] => { const o = [P.getX(i), P.getY(i), P.getZ(i)]; v.set(o[0], o[1], o[2]); if (m) v.applyMatrix4(m); const r = [v.x, v.y, v.z, ...o]; for (const a of at) for (let c = 0; c < a.itemSize; c++) r.push(a.getComponent(i, c)); return r }
  const mix = (a: number[], b: number[], t: number) => a.map((q, i) => q + (b[i] - q) * t), drin: number[][] = [], rest: number[][] = []
  const fach = (p: number[][], l: number[][]) => { for (let i = 1; i < p.length - 1; i++) l.push(p[0], p[i], p[i + 1]) }
  let ganz = true
  for (let n = 0; n < N; n += 3) {
    let p = [0, 1, 2].map((q) => ecke(ix ? ix.getX(n + q) : n + q)); let aussen = false; for (let a = 0; a < 3; a++) if (p.every((q) => q[a] <= k[a * 2]) || p.every((q) => q[a] >= k[a * 2 + 1])) aussen = true
    if (aussen) { rest.push(...p); continue } ganz = false
    for (let a = 0; a < 3 && p.length > 2; a++) for (const s of [1, -1]) { const w = s > 0 ? k[a * 2] : k[a * 2 + 1], d = p.map((q) => (q[a] - w) * s), innen: number[][] = [], raus: number[][] = []; p.forEach((q, i) => { const j = (i + 1) % p.length; (d[i] >= 0 ? innen : raus).push(q); if (d[i] >= 0 !== d[j] >= 0) { const e = mix(q, p[j], d[i] / (d[i] - d[j])); innen.push(e); raus.push(e) } }); if (raus.length > 2) fach(raus, rest); p = innen; if (p.length < 3) break }
    if (p.length > 2) fach(p, drin)
  }
  if (ganz) return { drin: null, rest: null }
  const bau = (l: number[][], auto: boolean): T.BufferGeometry | null => {
    if (!l.length) return null; const o = new THREE.BufferGeometry(), nm = auto && m ? new THREE.Matrix3().getNormalMatrix(m) : null; o.setAttribute('position', new THREE.Float32BufferAttribute(l.flatMap((q) => (auto ? [q[0], q[1], q[2]] : [q[3], q[4], q[5]])), 3)); let s = 6
    namen.forEach((n, i) => { const c = at[i].itemSize, w = new Float32Array(l.length * c); l.forEach((q, j) => { for (let e = 0; e < c; e++) w[j * c + e] = q[s + e] }); if (n === 'normal' && nm) for (let j = 0; j < l.length; j++) { v.set(w[j * 3], w[j * 3 + 1], w[j * 3 + 2]).applyMatrix3(nm).normalize(); w[j * 3] = v.x; w[j * 3 + 1] = v.y; w[j * 3 + 2] = v.z } o.setAttribute(n, new THREE.BufferAttribute(w, c)); s += c }); return o
  }
  return { drin: bau(drin, true), rest: bau(rest, false) }
}
/** Alle Formen eines Autos in Autokoordinaten, ohne Räder, Figuren und Bündel, dazu die Dreiecke nahe der Mitte (je 9 Zahlen) */
export function autoTeile(THREE: THREE, mesh: T.Object3D, ohneLicht = false): { teile: Array<{ o: T.Mesh; m: T.Matrix4 | null }>; tri: number[] } {
  const raeder = new Set<T.Object3D>((mesh.userData.wheels as T.Object3D[] | undefined) ?? []), rider = mesh.userData.rider as T.Object3D | undefined, teile: Array<{ o: T.Mesh; m: T.Matrix4 | null }> = []; mesh.updateWorldMatrix(true, true); const inv = new THREE.Matrix4().copy(mesh.matrixWorld).invert()
  const geh = (o: T.Object3D) => { if (!o.visible || raeder.has(o) || o === rider || o.userData.buendel || (o as T.Sprite).isSprite || (ohneLicht && o.userData.noCast)) return; const q = o as T.Mesh; if (q.isMesh && !(q as unknown as T.InstancedMesh).isInstancedMesh && !(q as unknown as T.SkinnedMesh).isSkinnedMesh && q.geometry.attributes.position) { const m = new THREE.Matrix4().multiplyMatrices(inv, q.matrixWorld), e = m.elements, eins = Math.abs(e[0] - 1) + Math.abs(e[5] - 1) + Math.abs(e[10] - 1) + Math.abs(e[12]) + Math.abs(e[13]) + Math.abs(e[14]) < 1e-5; teile.push({ o: q, m: eins ? null : m }) } for (const c of o.children) geh(c) }; for (const c of mesh.children) geh(c)
  const a = new THREE.Vector3(), b = new THREE.Vector3(), c = new THREE.Vector3(), tri: number[] = []
  for (const { o, m } of teile) { const p = o.geometry.attributes.position, ix = o.geometry.index, n = ix ? ix.count : p.count; for (let i = 0; i < n; i += 3) { [a, b, c].forEach((v, k) => { v.fromBufferAttribute(p, ix ? ix.getX(i + k) : i + k); if (m) v.applyMatrix4(m) }); if (Math.min(a.x, b.x, c.x) > 0.6 || Math.max(a.x, b.x, c.x) < -0.6) continue; tri.push(a.x, a.y, a.z, b.x, b.y, b.z, c.x, c.y, c.z) } }
  return { teile, tri }
}
let futter: T.MeshStandardMaterial | null = null, innenM: T.MeshStandardMaterial | null = null
export function baueKlappe(THREE: THREE, mesh: T.Object3D, wid: number): Klappe | null {
  ;(mesh.userData.haubeWeg as (() => void) | undefined)?.(); if (mesh.userData.doorRig) (mesh.userData.doorRig as DoorRig).drop()
  if (isSwat(mesh)) { const rig = openRig(THREE, mesh, true); if (!rig) return null; const inhalt = new THREE.Group(); inhalt.position.set(0, 0.76, -2.1); mesh.add(inhalt); return { art: 'swat', raum: { x: 0, y: 0.76, z: -2.1, b: 1.3, h: 1.2, t: 1.7 }, inhalt, set: (k) => rig.set(k), weg: () => { mesh.remove(inhalt); rig.drop() } } }
  const { teile, tri } = autoTeile(THREE, mesh); let zR = 0; for (let i = 0; i < tri.length; i += 9) { if (Math.min(tri[i + 2], tri[i + 5], tri[i + 8]) > 0) continue; for (let k = i; k < i + 9; k += 3) if (tri[k + 1] > 0.45 && Math.abs(tri[k]) < 0.5) zR = Math.min(zR, tri[k + 2]) }
  if (zR > -0.9) return null
  /** höchste Stelle der Karosserie bei z */
  const oben = (z: number, x = 0.17): number => { let y = -1; for (let i = 0; i < tri.length; i += 9) { const [ax, ay, az, bx, by, bz, cx, cy, cz] = tri.slice(i, i + 9), D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, u * ay + v * by + (1 - u - v) * cy) } return y }
  const prof = Array.from({ length: 28 }, (_, i) => oben(zR + 0.06 + i * 0.08)), dach = Math.max(...prof, oben(0), oben(0.3)), hw = wid * 0.36, bei = (d: number) => prof[Math.max(0, Math.min(27, Math.round((d - 0.06) / 0.08)))], add = new THREE.Group(), inhalt = new THREE.Group()
  futter ??= new THREE.MeshStandardMaterial({ color: 0x33373d, roughness: 0.95, emissive: 0x33373d, emissiveIntensity: 0.35, side: THREE.BackSide }); innenM ??= new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.9, side: THREE.BackSide })
  const bett = bei(0.7); if (bett > 0.3 && bett < bei(0.06) - 0.18) { inhalt.position.set(0, bett + 0.01, zR + 0.85); add.add(inhalt); mesh.add(add); return { art: 'pritsche', raum: { x: 0, y: bett, z: zR + 0.85, b: hw * 1.8, h: 0.6, t: 1.2 }, inhalt, set: () => undefined, weg: () => { mesh.remove(add) } } }
  const deck = bei(0.3); let eben = 4; while (eben < 17 && prof[eben + 1] < deck + 0.13 && prof[eben + 1] > 0) eben++
  /** langer, flacher Deckel hinter der Scheibe, sonst geht die ganze Heckscheibe mit auf */
  const stufe = deck < dach - 0.28 && deck > 0.4 && 0.06 + eben * 0.08 > 0.56; let zF: number, y0: number, y1: number, boden: number, tief: number
  if (stufe) { zF = zR + 0.06 + eben * 0.08; y0 = deck - 0.2; y1 = deck + 1; boden = Math.max(0.3, deck - 0.45); tief = zF - zR - 0.12 }
  else { let i = 1; while (i < 20 && prof[i] < dach - 0.09) i++; zF = Math.max(zR + 0.14, zR + 0.06 + i * 0.08); y0 = Math.max(0.58, Math.min(0.85, dach * 0.46)); y1 = dach + 0.6; boden = y0 - 0.02; tief = Math.max(0.85, zF - zR) }
  const kiste: Kiste = [-hw, hw, y0, y1, zR - 0.4, zF], alt: Array<{ o: T.Mesh; g: T.BufferGeometry; v: boolean }> = [], klappe = new THREE.Group(), neu: T.BufferGeometry[] = [], yH = stufe ? bei(zF - zR) : dach; klappe.position.set(0, yH, zF)
  for (const { o, m } of teile) { const q = schneide(THREE, o.geometry, m, kiste); if (!q.drin) { q.rest?.dispose(); continue } alt.push({ o, g: o.geometry, v: o.visible }); if (q.rest) { o.geometry = q.rest; neu.push(q.rest) } else o.visible = false; q.drin.translate(0, -yH, -zF); neu.push(q.drin); const n = new THREE.Mesh(q.drin, o.material); n.castShadow = true; klappe.add(n); if (!(o.material as T.Material).transparent) klappe.add(new THREE.Mesh(q.drin, innenM)) }
  if (!alt.length) return null
  // Auskleidung, Ladekante, Federbeine
  const hoch = (stufe ? deck : dach - 0.1) - 0.03 - boden, zM = zR + 0.1 + tief / 2, fg = new THREE.BoxGeometry(hw * 2 - 0.01, hoch, tief), f = new THREE.Mesh(fg, futter); f.position.set(0, boden + hoch / 2, zM); f.receiveShadow = true; add.add(f); neu.push(fg)
  // Rück- und Oberseite der Auskleidung offen lassen
  { const ix = fg.index!, n = [...Array(6).keys()].filter((s) => !(s === 2 || (!stufe && s === 5))).flatMap((s) => Array.from({ length: 6 }, (_, j) => ix.getX(s * 6 + j))); fg.setIndex(n) }
  inhalt.position.set(0, boden + 0.015, zM); add.add(inhalt, klappe); mesh.add(add); const W = stufe ? 1.12 : 1.3
  return { art: stufe ? 'stufe' : 'heck', raum: { x: 0, y: boden, z: zM, b: hw * 2 - 0.12, h: hoch, t: tief - 0.08 }, inhalt, set: (k) => { klappe.rotation.x = W * k }, weg: () => { for (const q of alt) { q.o.geometry = q.g; q.o.visible = q.v } mesh.remove(add); for (const g of neu) g.dispose() } }
}

interface Offen { k: Klappe; an: boolean; auf: number; bis: number; schl: string }
/** Alle gerade offenen Klappen, dazu Sachen, die zwischen Hand und Laderaum hin und her fliegen */
export function makeKlappen(THREE: THREE, scene: T.Scene, ton: (k: 'open' | 'punch') => void) {
  const offen = new Map<T.Object3D, Offen>(), flug: Array<{ m: T.Object3D; a: T.Vector3; b: () => T.Vector3; t: number; dann?: () => void }> = []
  return {
    /** Klappe auf und Inhalt zeigen; `schl` = Kennung des Inhalts, nur bei Änderung neu bauen */
    auf: (mesh: T.Object3D, wid: number, schl: string, inhalt: (raum: Klappe['raum'], art: Klappe['art']) => T.Object3D, dauer = 1e9): boolean => {
      let o = offen.get(mesh); if (!o) { const k = baueKlappe(THREE, mesh, wid); if (!k) return false; offen.set(mesh, (o = { k, an: true, auf: 0, bis: 0, schl: '\0' })); ton('open') } o.an = true; o.bis = dauer; if (o.schl !== schl) { o.schl = schl; o.k.inhalt.clear(); o.k.inhalt.add(inhalt(o.k.raum, o.k.art)) } return true
    },
    zu: (mesh?: T.Object3D) => { for (const [m, o] of offen) if (!mesh || m === mesh) o.an = false },
    ort: (mesh: T.Object3D): T.Vector3 | null => { const o = offen.get(mesh); if (!o) return null; o.k.inhalt.updateWorldMatrix(true, false); return o.k.inhalt.getWorldPosition(new THREE.Vector3()).add(new THREE.Vector3(0, 0.2, 0)) },
    werfe: (m: T.Object3D, a: T.Vector3, b: () => T.Vector3, warte = 0, dann?: () => void) => { m.position.copy(a); m.visible = false; m.userData.neu = true; scene.add(m); flug.push({ m, a: a.clone(), b, t: -warte, dann }) },
    tick: (dt: number) => {
      for (const [m, o] of [...offen]) { o.bis -= dt; if (o.bis < 0) o.an = false; const z = o.an ? 1 : 0, war = o.auf; o.auf = Math.max(0, Math.min(1, o.auf + (z ? dt * 2.2 : -dt * 2.6))); const e = o.auf; o.k.set(o.an ? 1 + 2.2 * (e - 1) ** 3 + 1.2 * (e - 1) ** 2 : e * e * (3 - 2 * e)); if (!o.auf && !o.an) { o.k.weg(); offen.delete(m); if (war) ton('punch') } else if (!m.parent) { o.k.weg(); offen.delete(m) } }
      for (let i = flug.length - 1; i >= 0; i--) { const f = flug[i]; f.t += dt; const k = Math.min(1, f.t / 0.42); if (k < 0) continue; f.m.visible = true; f.m.position.lerpVectors(f.a, f.b(), k); f.m.position.y += Math.sin(k * Math.PI) * 0.45; f.m.rotation.y += dt * 5; if (k >= 1) { scene.remove(f.m); flug.splice(i, 1); f.dann?.() } }
    },
    weg: () => { for (const o of offen.values()) o.k.weg(); offen.clear(); for (const f of flug) scene.remove(f.m); flug.length = 0 }, dev: () => offen,
  }
}
