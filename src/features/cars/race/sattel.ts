import type * as T from 'three'
import { CT } from './port'
import { partKit } from './gfx/partKit'
type THREE = typeof T
const cache = new WeakMap<object, ReturnType<typeof neu>>()
function neu(THREE: THREE) {
  const m = (c: number, r: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r }), q = { ink: m(0x14171c, 0.7), rubber: m(0x0e0f11, 0.95), rimM: new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.35, metalness: 0.8 }), glassM: new THREE.MeshStandardMaterial({ color: 0x23323f, roughness: 0.08, metalness: 0.5 }), steelM: new THREE.MeshStandardMaterial({ color: 0x8d96a1, roughness: 0.4, metalness: 0.8 }), headM: new THREE.MeshBasicMaterial({ color: 0xfff3cf }), tailM: new THREE.MeshBasicMaterial({ color: 0xff3024 }), gelb: new THREE.MeshBasicMaterial({ color: 0xf5c518 }) }
  for (const v of Object.values(q)) v.userData.shared = true; return q
}
const stoffe = (THREE: THREE) => { let q = cache.get(THREE); if (!q) cache.set(THREE, (q = neu(THREE))); return q }
/** Sattelzug: Zugmaschine mit Windleitblech, Spiegeln, Stoßfänger; Containerauflieger mit Drehschemeln und drei Achsen */
export function baueSattel(THREE: THREE, col: number): { cab: T.Group; trailer: T.Group; wh: T.Group[]; paint: T.MeshPhysicalMaterial } {
    const { ink, rubber, rimM, glassM, steelM, headM, tailM, gelb } = stoffe(THREE), k = partKit(THREE)
  const wheel = (rad: number, w: number): T.Group => { const q = new THREE.Group(), k = partKit(THREE); k.disc(rubber, rad, w, 0, 0, 0, 24); k.disc(rimM, rad * 0.58, w + 0.02, 0, 0, 0, 18); for (let i = 0; i < 5; i++) k.box(ink, w + 0.03, rad * 0.16, rad * 0.16, 0, Math.cos(i * 1.257) * rad * 0.36, Math.sin(i * 1.257) * rad * 0.36); k.flush(q); return q }
  const cab = new THREE.Group(), tr = new THREE.Group(), paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2 }), wh: T.Group[] = []
    k.box(ink, 1.0, 0.28, 6.2, 0, 0.85, -0.7); k.slab(paint, [[0.35, 0.75], [0.35, 3.0], [0.7, 3.3], [1.75, 3.2], [2.3, 2.0], [2.4, 0.75]], 2.4, 0, 0.08); k.slab(ink, [[1.4, 0.45], [1.4, 0.8], [2.52, 0.8], [2.5, 0.45]], 2.48, 0, 0.05); k.box(ink, 2.0, 0.42, 0.05, 0, 1.25, 2.47); for (let i = 0; i < 4; i++) k.box(steelM, 1.9, 0.035, 0.03, 0, 1.12 + i * 0.09, 2.5)
    k.put(glassM, new THREE.BoxGeometry(2.1, 1.05, 0.05).rotateX(-0.43).translate(0, 2.42, 2.17)); for (const x of [-1, 1]) { k.slab(glassM, [[1.0, 1.95], [1.0, 2.75], [1.65, 2.75], [1.98, 1.95]], 0.03, x * 1.27, 0.004); k.box(ink, 0.1, 0.55, 0.22, x * 1.5, 2.3, 2.0); k.box(headM, 0.38, 0.2, 0.05, x * 0.92, 0.95, 2.52); k.box(steelM, 0.5, 0.55, 1.1, x * 0.95, 0.75, -0.9); k.box(ink, 0.4, 0.06, 0.3, x * 1.15, 0.55, 1.2); k.box(ink, 0.5, 0.05, 1.1, x * 1.0, 1.12, -2.5) }
    k.slab(paint, [[0.4, 3.0], [0.4, 3.85], [0.7, 3.9], [1.5, 3.25]], 2.0, 0, 0.06); k.tube(steelM, 0.07, [[1.0, 0.9, 0.2], [1.0, 3.4, 0.2]]); k.put(ink, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 20).translate(0, 1.08, -2.5)); k.flush(cab)
    for (const z of [1.5, -2.5]) for (const x of [-1, 1]) { const w = wheel(0.5, z < 0 ? 0.6 : 0.34); w.position.set(x * (z < 0 ? 0.95 : 1.05), 0.5, z); cab.add(w); wh.push(w); w.userData.r = 0.5 }
    for (const x of [-0.45, 0.45]) k.slab(ink, [[6.1, 1.2], [6.1, 1.42], [-6.1, 1.42], [-6.1, 1.1], [3.0, 1.1]], 0.16, x, 0.01); for (const z of [-5.9, -2, 2, 5.9]) k.box(ink, CT.wid - 0.1, 0.16, 0.26, 0, 1.36, z); for (const x of [-1.05, 1.05]) { k.box(ink, 0.14, 0.85, 0.14, x * 0.75, 0.7, 2.7); k.box(steelM, 0.06, 0.35, 3.2, x * 1.2, 0.8, 0.3) }
    k.box(ink, 2.5, 0.22, 0.12, 0, 0.75, -6.1); for (const x of [-1, 1]) k.box(tailM, 0.4, 0.12, 0.05, x * 0.95, 0.78, -6.18); k.box(gelb, 1.1, 0.16, 0.04, 0, 1.0, -6.16); k.flush(tr)
    for (const z of [-2.6, -3.85, -5.1]) for (const x of [-1, 1]) { const w = wheel(0.48, 0.4); w.position.set(x * 1.05, 0.48, z); w.userData.r = 0.48; tr.add(w); wh.push(w) }
  return { cab, trailer: tr, wh, paint }
}

const CT_FARBEN = [0xb3372b, 0x2a5f93, 0x2f7a4a, 0xc98a1f, 0x6b7681, 0x7b3b8c]
const streu = (s: string): number => [...s].reduce((a, c) => (a * 31 + c.charCodeAt(0)) >>> 0, 7)
export interface Kiste { g: T.Group; /** 0 zu … 1 offen */ setz: (offen: number, rest: number) => void }
/** Container mit echtem Innenraum: Wellblech, zwei Türflügel hinten (−z), Kisten darin. Ursprung unten in der Mitte. */
export function baueKiste(THREE: THREE, name: string): Kiste {
  const g = new THREE.Group(), col = CT_FARBEN[streu(name) % CT_FARBEN.length], blech = new THREE.MeshStandardMaterial({ color: col, roughness: 0.6, metalness: 0.25 }), innen = new THREE.MeshStandardMaterial({ color: 0x3a3f45, roughness: 0.9, side: THREE.DoubleSide }), { steelM, ink } = stoffe(THREE), k = partKit(THREE), W = CT.wid, H = CT.hei, Q = CT.len
  k.box(ink, W, 0.12, Q, 0, 0.06, 0); k.box(blech, W, 0.08, Q, 0, H - 0.04, 0); k.box(blech, W, H, 0.08, 0, H / 2, Q / 2 - 0.04); for (const s of [-1, 1]) { k.box(blech, 0.05, H, Q, s * (W / 2 - 0.06), H / 2, 0); k.box(innen, 0.02, H - 0.2, Q - 0.2, s * (W / 2 - 0.12), H / 2, 0); for (let i = 0; i < 24; i++) k.box(blech, 0.06, H - 0.36, 0.24, s * (W / 2 - 0.02), H / 2, -Q / 2 + 0.4 + i * 0.49); for (const z of [-Q / 2 + 0.08, Q / 2 - 0.08]) k.box(blech, 0.16, H, 0.16, s * (W / 2 - 0.08), H / 2, z); for (const y of [0.1, H - 0.1]) k.box(blech, 0.14, 0.2, Q, s * (W / 2 - 0.05), y, 0) } k.flush(g)
  const fl = [-1, 1].map((s) => { const t = new THREE.Group(), q = partKit(THREE); t.position.set(s * (W / 2 - 0.05), 0, -Q / 2); q.box(blech, W / 2 - 0.06, H - 0.24, 0.07, -s * (W / 4 - 0.02), H / 2, 0); for (const x of [0.35, 0.95]) { q.box(steelM, 0.05, H - 0.3, 0.05, -s * x, H / 2, -0.07); q.box(steelM, 0.34, 0.05, 0.05, -s * (x - 0.1), 1.1, -0.1) } q.flush(t); g.add(t); return t })
  const pappe = new THREE.MeshStandardMaterial({ color: 0xa67c4e, roughness: 0.95 }), kisten = Array.from({ length: 6 }, (_, i) => { const h = 0.75 + ((i * 7) % 3) * 0.18, m = new THREE.Mesh(new THREE.BoxGeometry(0.95, h, 0.95), pappe); m.position.set(i % 2 ? 0.62 : -0.6, 0.13 + h / 2, -Q / 2 + 1.1 + Math.floor(i / 2) * 1.25); g.add(m); return m })
  g.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = true })
  return { g, setz: (o, rest) => { fl.forEach((t, i) => { t.rotation.y = (i ? -1 : 1) * o * 2.05 }); kisten.forEach((m, i) => { m.visible = o > 0.02 && i < rest }) } }
}
/** Fahrbarer Lkw: Die Mitte des Autos liegt in der Zugmaschine, der Auflieger hängt am Gelenk dahinter */
export const LKW = { len: 6.4, wid: 2.55, hitch: -1.9, achse: 8.6 }
export function baueLkw(THREE: THREE, farbe: string): T.Group {
  const g = new THREE.Group(), q = baueSattel(THREE, new THREE.Color(farbe).getHex()), gel = new THREE.Group(), kiste = baueKiste(THREE, farbe); q.cab.position.z = 0.6; gel.position.z = LKW.hitch; q.trailer.position.z = -5.05; kiste.g.position.y = 1.5; q.trailer.add(kiste.g); gel.add(q.trailer); g.add(q.cab, gel)
  Object.assign(g.userData, { wheels: q.wh, paint: q.paint, paint0: new THREE.Color(farbe), body: q.cab.children.find((o) => (o as T.Mesh).isMesh), kind0: 'lkw', len: LKW.len, wid: LKW.wid, wheelR: 0.5, win: { x: 1.27, y: 2.4, z: 2 }, gelenk: gel, kiste, lkwFarbe: farbe }); return g
}
/** Auflieger nachziehen: Seine Achse folgt dem Gelenk, vorwärts und rückwärts */
export function lkwZug(u: { zx?: number; zz?: number }, x: number, z: number, h: number, hitch = LKW.hitch, achse = LKW.achse, knick = 1.35): number {
  const hx = x + Math.sin(h) * hitch, hz = z + Math.cos(h) * hitch; let dx = hx - (u.zx ?? 1e9), dz = hz - (u.zz ?? 1e9), d = Math.hypot(dx, dz)
  if (d > 40 || d < 0.1) { dx = Math.sin(h); dz = Math.cos(h); d = 1 } let a = Math.atan2(dx, dz) - h; a = Math.atan2(Math.sin(a), Math.cos(a)); a = Math.max(-knick, Math.min(knick, a)); u.zx = hx - Math.sin(h + a) * achse; u.zz = hz - Math.cos(h + a) * achse; return a
}
/** Mitte der Türen hinten am Container und Richtung nach hinten */
export function lkwTuer(x: number, z: number, h: number, a: number): { x: number; z: number; h: number } { const t = h + a, hx = x + Math.sin(h) * LKW.hitch, hz = z + Math.cos(h) * LKW.hitch, l = 5.05 + CT.len / 2; return { x: hx - Math.sin(t) * l, z: hz - Math.cos(t) * l, h: t + Math.PI } }
