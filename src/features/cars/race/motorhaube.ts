import type * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import type { DoorRig } from './carDoor'
import type { DoorSrc } from './carMesh'
import { Batch } from './gfx/meshKit'
import { autoTeile, schneide } from './heckklappe'
import { baueMotor, motorStoffe, motorVon } from './motoren'
type THREE = typeof T

/** Motorhaube: wird wie der Kofferraumdeckel (heckklappe.ts) aus der fertigen Karosserie geschnitten, darunter liegt der Motorraum mit dem Motor des Autos.
 *  haube = Deckel vor der Scheibe, front = Klappe vorn in der Stirnwand (Bus, LKW), heck = Abdeckung hinten (Rennwagen), frei = Motor liegt offen (Buggy) */
export type HaubenArt = 'haube' | 'front' | 'heck' | 'frei'
export interface Haube { art: HaubenArt; /** Mitte des Motorraums und Blickrichtung dorthin (+1 = von vorn) im Auto */ mitte: { y: number; z: number }; seite: 1 | -1; set: (k: number) => void; tick: (dt: number) => void; weg: () => void }
/** Wo der Motor sitzt: dort muss man stehen */
export const motorHinten = (kind: string): boolean => kind === 'rennwagen' || kind === 'buggy'
/** Nimmt die Dreiecke unterhalb der Haube (Radhaus, Lampen) aus der Form und gibt sie einzeln zurück: Die bleiben am Auto. */
function ab(THREE: THREE, g: T.BufferGeometry, bleibt: (y: number, z: number, hinten: number) => boolean): T.BufferGeometry | null {
  const p = g.attributes.position, tief: number[] = [], hoch: number[] = []; for (let i = 0; i < p.count; i += 3) { const y = (p.getY(i) + p.getY(i + 1) + p.getY(i + 2)) / 3, z = (p.getZ(i) + p.getZ(i + 1) + p.getZ(i + 2)) / 3; (bleibt(y, z, Math.min(p.getZ(i), p.getZ(i + 1), p.getZ(i + 2))) ? tief : hoch).push(i, i + 1, i + 2) }
  if (!tief.length) return null; const o = new THREE.BufferGeometry(); for (const n of Object.keys(g.attributes)) { const a = g.attributes[n] as T.BufferAttribute, w = (l: number[]) => { const r = new Float32Array(l.length * a.itemSize); l.forEach((i, j) => { for (let c = 0; c < a.itemSize; c++) r[j * a.itemSize + c] = a.getComponent(i, c) }); return new THREE.BufferAttribute(r, a.itemSize) }; o.setAttribute(n, w(tief)); g.setAttribute(n, w(hoch)) } return o
}
let innen: T.MeshStandardMaterial | null = null, unter: T.MeshStandardMaterial | null = null, drauf: T.MeshStandardMaterial | null = null

export function baueHaube(THREE: THREE, mesh: T.Object3D, kind: string, wid: number): Haube | null {
  if (kind === 'buggy') return { art: 'frei', mitte: { y: 0.75, z: -1.18 }, seite: -1, set: () => undefined, tick: () => undefined, weg: () => undefined }
  if (mesh.userData.doorRig) (mesh.userData.doorRig as DoorRig).drop()
  const { teile, tri } = autoTeile(THREE, mesh, true); let zV = 0
  const vorn = (y0: number, y1: number): number => { let v = 0; for (let i = 0; i < tri.length; i += 9) if (Math.min(tri[i], tri[i + 3], tri[i + 6]) < 0.5 && Math.max(tri[i], tri[i + 3], tri[i + 6]) > -0.5) for (let k = i; k < i + 9; k += 3) if (tri[k + 1] > y0 && tri[k + 1] < y1) v = Math.max(v, tri[k + 2]); return v }; zV = vorn(0.45, 9)
  const heck = motorHinten(kind), oben = hoehe(tri, heck ? 0.05 : 0.21), form = (mesh.userData.door as DoorSrc | undefined)?.shape
  let art: HaubenArt, k: [number, number, number, number, number, number], dreh: [number, number], W: number, hw: number, z0: number, z1: number, boden: number, decke: (z: number) => number
  if (heck) { art = 'heck'; hw = 0.3; z0 = -1.85; z1 = -0.42; k = [-hw, hw, 0.5, 1.3, z0, z1]; decke = (z) => Math.max(0.5, oben(z) - 0.03); dreh = [oben(z1) - 0.02, z1]; W = 0.95; boden = 0.16 } else {
    if (zV < 0.9) return null
    let zc: number
    if (form && (!form.box || kind === 'swat')) { const h = form.len / 2; zc = form.cabZ + form.cabLen / 2 + 0.07; zV = h * 0.885; hw = form.wid * (form.box ? 0.3 : 0.385); boden = form.floor + (form.spur ? 0.17 : 0.06) } else {
      // ohne bekannte Form: von vorn nach hinten tasten, bis die Scheibe steil ansteigt
      let n = 1; const p = Array.from({ length: 30 }, (_, i) => oben(zV - 0.16 - i * 0.08)); while (n < 29 && p[n] > 0 && p[n] - p[n - 1] < 0.045) n++; zc = zV - 0.16 - (n - 1) * 0.08; zV -= 0.2; hw = wid * 0.37; boden = 0.3
    }
    if (zV - zc >= 0.5 && (!form?.box || kind === 'swat') && oben((zV + zc) / 2) < 2.1 && !/lkw|bus|firetruck/.test(kind)) { art = 'haube'; z0 = zc; z1 = zV; const t = Math.min(oben(z0 + 0.02), oben(z1)); k = [-hw, hw, form?.spur ? boden : Math.max(boden + 0.2, t - 0.16), 3, z0, z1]; decke = (z) => oben(z) - 0.035; dreh = [oben(z0 + 0.03), z0]; W = -1.02 } else {
      art = 'front'; const o = form?.box ? form.belt - 0.06 : Math.min(1.25, oben(zV - 0.3) - 0.04); const v = vorn(0.5, o + 0.3) || zV; hw = Math.min(0.62, wid * 0.27); z1 = v + 0.02; z0 = v - 0.9; k = [-hw, hw, 0.52, o, v - 0.8, v + 0.6]; boden = 0.42; decke = () => o; dreh = [o, v - 0.03]; W = -1.75
    }
  }
  innen ??= new THREE.MeshStandardMaterial({ color: 0x33373c, roughness: 0.9, side: THREE.BackSide }); unter ??= new THREE.MeshStandardMaterial({ color: 0x474c52, roughness: 0.95, emissive: 0x474c52, emissiveIntensity: 0.22, side: THREE.DoubleSide }); drauf ??= new THREE.MeshStandardMaterial({ color: 0x25282c, roughness: 0.9, side: THREE.DoubleSide })
  const alt: Array<{ o: T.Mesh; g: T.BufferGeometry; v: boolean }> = [], neu: T.BufferGeometry[] = [], add = new THREE.Group(), kl = new THREE.Group(); kl.position.set(0, dreh[0], dreh[1])
  for (const { o, m } of teile) { const q = schneide(THREE, o.geometry, m, k); if (!q.drin) { q.rest?.dispose(); continue } alt.push({ o, g: o.geometry, v: o.visible }); if (q.rest) { o.geometry = q.rest; neu.push(q.rest) } else o.visible = false; if (art !== 'heck') { const tief = ab(THREE, q.drin, art === 'front' ? (_, __, z) => z < k[5] - 0.9 : (y, z) => y < oben(z) - 0.12); if (tief) { neu.push(tief); if (art === 'haube' && !form?.spur) add.add(new THREE.Mesh(tief, o.material)) } if (!q.drin.attributes.position.count) { neu.push(q.drin); continue } } q.drin.translate(0, -dreh[0], -dreh[1]); neu.push(q.drin); const n = new THREE.Mesh(q.drin, o.material); n.castShadow = true; kl.add(n); if (!(o.material as T.Material).transparent) kl.add(new THREE.Mesh(q.drin, innen)) }
  if (!alt.length) return null
  // Motorraum: Boden, Wände bis zur Haube, Federbeindome, Spritzwand
  const b = new Batch(THREE), t = z1 - z0, zm = (z0 + z1) / 2, M = motorStoffe(THREE), N = 8, wand = (x: number) => { const pos: number[] = [], ix: number[] = []; for (let i = 0; i <= N; i++) { const z = z0 + (t * i) / N; pos.push(x, boden, z, x, decke(z), z) } for (let i = 0; i < N; i++) { const a = i * 2; ix.push(a, a + 1, a + 2, a + 1, a + 3, a + 2) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((pos.length / 3) * 2), 2)); g.setIndex(ix); g.computeVertexNormals(); return g }
  b.geo(wand(-hw), unter); b.geo(wand(hw), unter); b.box(drauf, hw * 2, 0.02, t, 0, boden, zm); b.box(unter, hw * 2, decke(z0 + 0.02) - boden, 0.02, 0, (decke(z0 + 0.02) + boden) / 2, z0 + 0.005); if (art !== 'front') b.box(unter, hw * 2, Math.max(0.05, decke(z1 - 0.02) - boden), 0.02, 0, (decke(z1 - 0.02) + boden) / 2, z1 - 0.005); else b.box(unter, hw * 2, 0.02, t, 0, decke(0), zm)
  const mo = baueMotor(THREE, motorVon(kind)), kiste = new THREE.Box3().setFromObject(mo.g), gr = kiste.getSize(new THREE.Vector3()), breit = hw * 2
  // So groß wie möglich: die Ölwanne verschwindet im Boden, oben bleibt Luft zur Haube
  const wanne = 0.15, tiefe = t * (heck ? 0.9 : 0.84), weite = breit * (heck ? 0.94 : 0.68), ort = (l: number) => (art === 'front' ? z1 - 0.16 - l / 2 : heck ? z0 + t * 0.52 : z0 + 0.08 + l / 2)
  const passt = (q: boolean) => { const w = q ? gr.z : gr.x, l = q ? gr.x : gr.z; let s = Math.min(tiefe / l, (weite / w) * 1.15, 1.5); for (let i = 0; i < 24; i++) { const h = Math.min(...[-1, -0.5, 0, 0.5, 1].map((e) => decke(ort(l * s) + e * l * s * 0.4))) - boden - 0.03; if ((gr.y - wanne) * s <= h) break; s *= 0.95 } return s }
  const sl = passt(false), sq = heck ? 0 : passt(true), quer = sq > sl, s = Math.max(sl, sq), w0 = quer ? gr.z : gr.x, l0 = quer ? gr.x : gr.z, fx = Math.min(1.3, weite / (w0 * s)), fz = Math.min(1.25, tiefe / (l0 * s)), zM = ort(l0 * s * fz), halter = new THREE.Group()
  // In kurzen Motorräumen liegt der Motor quer, sonst längs; der Schriftzug ist immer von vorn lesbar
  halter.add(mo.g); mo.g.position.set(0, -wanne, -(kiste.max.z + kiste.min.z) / 2); if (quer) { mo.g.position.set(-(kiste.max.z + kiste.min.z) / 2, -wanne, 0); mo.g.rotation.y = Math.PI / 2 } if (mo.text) { mo.text.rotation.y = -mo.g.rotation.y; mo.text.scale.setScalar(quer ? mo.text.userData.lang as number : 0.5) }
  halter.scale.set(s * fx, s, s * fz); halter.position.set(0, boden, zM); add.add(halter)
  const rb = (mt: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, r = 0.015) => b.geo(new RoundedBoxGeometry(w, h, d, 2, r), mt, x, y, z)
  const dreher = [...mo.dreht]
  if (!heck) {
    // Kühler mit Lüfter hinter der Front
    const zk = z1 - 0.07, hk = Math.max(0.16, decke(zk) - boden - 0.06), wk = Math.min(0.72, breit * 0.72); if (art === 'haube') { rb(M.plast, wk, hk, 0.05, 0, boden + hk / 2 + 0.01, zk); rb(M.alu, wk + 0.06, 0.035, 0.07, 0, boden + hk + 0.005, zk); b.cyl(M.plast, 0.03, 0.03, 0.03, wk * 0.38, boden + hk + 0.035, zk, 14); const f = new THREE.Group(), r = Math.min(hk * 0.42, 0.2); f.position.set(0, boden + hk / 2, zk - 0.045); for (let i = 0; i < 7; i++) { const q = new THREE.Mesh(new THREE.BoxGeometry(r * 0.34, r * 0.9, 0.008), M.gummi); q.position.set(Math.sin(i * 0.898) * r * 0.5, Math.cos(i * 0.898) * r * 0.5, 0); q.rotation.set(0, 0.5, -i * 0.898); f.add(q) } f.add(new THREE.Mesh(new THREE.CylinderGeometry(r * 0.2, r * 0.2, 0.03, 16).rotateX(Math.PI / 2), M.plast)); add.add(f); dreher.push(f) }
    // Batterie, Kühlmittel, Wischwasser, Sicherungen und Luftfilter stehen am Rand
    const platz = (x: number, w: number, h: number, d: number, f: number): [number, number, number, number] => { const z = z0 + t * f, y = decke(z + d / 2) - 0.045; return [x * (hw - w / 2 - 0.02), y, z, Math.min(h, y - boden)] }
    { const [x, y, z, h] = platz(1, 0.17, 0.19, 0.24, 0.24); rb(M.plast, 0.17, h, 0.24, x, y - h / 2, z); rb(M.weiss, 0.172, h * 0.4, 0.242, x, y - h * 0.62, z); for (const [q, mt] of [[-0.08, M.rot], [0.08, M.gummi]] as const) { b.cyl(mt, 0.018, 0.018, 0.03, x - 0.03, y + 0.012, z + q, 12); b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x - 0.03, y + 0.02, z + q), new THREE.Vector3(x - 0.12, y + 0.01, z + q * 1.4), new THREE.Vector3(x - 0.2, y - 0.16, z + q * 2)]), 14, 0.008, 6), mt) } }
    { const [x, y, z, h] = platz(-1, 0.15, 0.16, 0.16, 0.2); rb(M.weiss, 0.15, h, 0.16, x, y - h / 2, z, 0.04); b.cyl(M.blau, 0.032, 0.032, 0.03, x, y + 0.006, z, 16) } { const [x, y, z, h] = platz(1, 0.12, 0.12, 0.12, 0.72); rb(M.weiss, 0.12, h, 0.12, x, y - h / 2, z, 0.03); b.cyl(M.blau, 0.028, 0.028, 0.024, x, y + 0.006, z, 16) }
    { const [x, y, z, h] = platz(-1, 0.19, 0.15, 0.24, 0.68); rb(M.plast, 0.19, h, 0.24, x, y - h / 2, z, 0.03); for (let i = 0; i < 4; i++) b.box(M.gummi, 0.15, 0.008, 0.016, x, y + 0.002, z - 0.07 + i * 0.045); b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([new THREE.Vector3(x + 0.06, y - h * 0.5, z - 0.08), new THREE.Vector3(x + 0.18, y - h * 0.35, z - 0.18), new THREE.Vector3(x * 0.3, boden + (gr.y - wanne) * s * 0.9, zM + 0.06)]), 24, 0.03, 10), M.gummi) }
    // Starke Autos haben eine Domstrebe
    if (motorVon(kind).note > 6 && art === 'haube') { const z = z0 + 0.14, y = Math.min(decke(z), decke(z + 0.1)) - 0.03; b.cyl(M.chrom, 0.014, 0.014, breit * 0.86, 0, y, z, 12, 0, Math.PI / 2); for (const q of [-1, 1]) b.cyl(M.alu, 0.055, 0.06, 0.02, q * hw * 0.82, y - 0.012, z, 20) }
  }
  b.build(add); add.add(kl)
  const stab = new THREE.Mesh(new THREE.CylinderGeometry(0.008, 0.008, 1, 8), M.chrom), A = new THREE.Vector3(hw * 0.92, decke((z0 * 2 + z1) / 3) - 0.02, (z0 * 2 + z1) / 3), B = new THREE.Vector3(), auf = new THREE.Vector3(0, 1, 0); stab.visible = false; if (art === 'haube') add.add(stab)
  add.traverse((o) => { o.userData.neu = true; if ((o as T.Mesh).isMesh) o.receiveShadow = true }); mesh.add(add)
  return {
    art, mitte: { y: boden + (gr.y - wanne) * s * 0.8, z: art === 'front' ? zM : zM + (heck ? 0 : 0.05) }, seite: heck ? -1 : 1, set: (q) => { kl.rotation.x = W * q; if (art === 'haube') { const l = t * 0.55; B.set(hw * 0.92, dreh[0] + Math.sin(-W * q) * l, z0 + Math.cos(W * q) * l).sub(A); const e = B.length(); stab.visible = q > 0.1; stab.scale.y = e; stab.position.copy(A).addScaledVector(B, 0.5); stab.quaternion.setFromUnitVectors(auf, B.normalize()) } },
    tick: (dt) => { for (const o of dreher) o.rotation.z += dt * 2.2 },
    weg: () => { for (const q of alt) { q.o.geometry = q.g; q.o.visible = q.v } mesh.remove(add); for (const g of neu) g.dispose(); const fremd = new Set(alt.map((q) => q.o.material as T.Material)), teilt = new Set<T.Material>([...Object.values(M), innen!, unter!, drauf!]); add.traverse((o) => { const q = o as T.Mesh; if (!q.isMesh) return; if (!kl.children.includes(o) && !fremd.has(q.material as T.Material)) { q.geometry.dispose(); const mt = q.material as T.MeshStandardMaterial; if (!teilt.has(mt)) { mt.map?.dispose(); mt.dispose() } } }) },
  }
}
/** Höchste Stelle der Form bei z (Streifen neben der Mitte) */
const hoehe = (tri: number[], x: number) => { const merk = new Map<number, number>(); return (z: number): number => { const key = Math.round(z * 200), c = merk.get(key); if (c !== undefined) return c; let y = -1; for (let i = 0; i < tri.length; i += 9) { const ax = tri[i], ay = tri[i + 1], az = tri[i + 2], bx = tri[i + 3], by = tri[i + 4], bz = tri[i + 5], cx = tri[i + 6], cy = tri[i + 7], cz = tri[i + 8]; if (Math.min(az, bz, cz) > z || Math.max(az, bz, cz) < z) continue; const D = (bz - cz) * (ax - cx) + (cx - bx) * (az - cz); if (Math.abs(D) < 1e-9) continue; const u = ((bz - cz) * (x - cx) + (cx - bx) * (z - cz)) / D, v = ((cz - az) * (x - cx) + (ax - cx) * (z - cz)) / D; if (u >= -1e-6 && v >= -1e-6 && u + v <= 1 + 1e-6) y = Math.max(y, u * ay + v * by + (1 - u - v) * cy) } merk.set(key, y); return y } }

export interface HaubenAuto { mesh: T.Object3D; kind: string; wid: number; x: number; y: number; z: number; h: number }
/** Die eine offene Haube: Bewegung, Blick in den Motorraum, Zuklappen beim Weggehen */
export function makeHauben(THREE: THREE, d: { ton: (k: 'open' | 'punch') => void; zeig: (a: HaubenAuto | null) => void }) {
  let an: { a: HaubenAuto; k: Haube; auf: number; zu: boolean; blick: number } | null = null
  const fort = () => { if (!an) return; const a = an; an = null; delete a.a.mesh.userData.haubeWeg; a.k.weg(); d.zeig(null) }
  const zu = () => { if (an && !an.zu) { an.zu = true; d.zeig(null) } }
  return {
    an: () => an?.a.mesh ?? null, zu, fort,
    auf: (a: HaubenAuto): boolean => { fort(); const k = baueHaube(THREE, a.mesh, a.kind, a.wid); if (!k) return false; an = { a, k, auf: 0, zu: false, blick: 1 }; a.mesh.userData.haubeWeg = fort; d.ton('open'); d.zeig(a); return true },
    /** Kamera schaut von vorn oben in den Motorraum, solange man stehen bleibt */
    kamera: (c: T.PerspectiveCamera, bewegt: boolean): boolean => {
      if (!an || an.zu) return false; if (bewegt) an.blick = 0; if (!an.blick) return false
      const { a, k } = an, s = Math.sin(a.h), q = Math.cos(a.h), ab = k.art === 'front' ? 1.9 : k.art === 'haube' ? 0.72 : 1.1, hoch = k.art === 'front' ? 0.5 : k.art === 'haube' ? 1.3 : 1.15, z = k.mitte.z + k.seite * ab, x = 0.34, e = Math.max(1, 1.15 / Math.max(0.5, c.aspect)), P = (u: number, y: number, v: number) => new THREE.Vector3(a.x + s * v + q * u, a.y + y, a.z + q * v - s * u)
      const ziel = P(0, k.mitte.y, k.mitte.z), auge = P(x, k.mitte.y + hoch, z).sub(ziel).multiplyScalar(e).add(ziel); c.up.set(0, 1, 0); c.position.copy(auge); c.lookAt(ziel); c.fov = 50; return true
    },
    tick: (dt: number, p: { x: number; z: number; y: number } | null) => {
      if (!an) return; const { a, k } = an; if (!a.mesh.parent) { fort(); return } if (!p || Math.hypot(p.x - a.x, p.z - a.z) > 7 || Math.abs(p.y - a.y) > 3) zu()
      an.auf = Math.max(0, Math.min(1, an.auf + (an.zu ? -dt * 2.6 : dt * 1.8))); const e = an.auf; k.set(e * e * (3 - 2 * e)); k.tick(dt); if (an.zu && an.auf <= 0) { fort(); d.ton('punch') }
    },
  }
}
