import type * as T from 'three'
import { partKit } from './gfx/partKit'
import { poseRider } from './bikeMesh'
import { makeWalkerModel } from './walkerMesh'
type THREE = typeof T
type P2 = [number, number]
type P3 = [number, number, number]

interface Geo { R: number; tyre: number; wb: number; bb: P2; seat: P2; head: P2; bar: P2; barW: number; lean: number; mtb: boolean; susp: boolean; jersey: string; helm: number }
const GEO: Record<string, Geo> = {
  hardtail: { R: 0.365, tyre: 0.031, wb: 1.16, bb: [-0.13, 0.32], seat: [-0.36, 0.95], head: [0.36, 0.84], bar: [0.36, 1.04], barW: 0.38, lean: 0.5, mtb: true, susp: false, jersey: '#2f5d50', helm: 0xe8eaed },
  fully: { R: 0.365, tyre: 0.034, wb: 1.24, bb: [-0.14, 0.345], seat: [-0.36, 0.93], head: [0.38, 0.88], bar: [0.36, 1.08], barW: 0.4, lean: 0.42, mtb: true, susp: true, jersey: '#d9581c', helm: 0x16181d },
  rennrad: { R: 0.34, tyre: 0.014, wb: 1.0, bb: [-0.1, 0.27], seat: [-0.29, 0.96], head: [0.36, 0.82], bar: [0.47, 0.88], barW: 0.21, lean: 0.86, mtb: false, susp: false, jersey: '#f2c21a', helm: 0xf8fafc },
  gravel: { R: 0.35, tyre: 0.021, wb: 1.05, bb: [-0.11, 0.28], seat: [-0.31, 0.96], head: [0.36, 0.84], bar: [0.45, 0.93], barW: 0.23, lean: 0.72, mtb: false, susp: false, jersey: '#475a78', helm: 0x5fd0c5 },
}

/** Fahrrad: hydrogeformter Rahmen, Speichenräder mit Profil, Scheibenbremsen, Kassette und Kette, Federgabel und Hinterbau beim Mountainbike; Fahrer mit Gelenken, der wirklich tritt.
 *  Gleiche Schnittstelle wie die Motorräder (wheels, lean, paint, ride …). Ohne Namensschild. */
export function buildBicycle(THREE: THREE, kind: string, color: string): T.Group {
  const c = GEO[kind] ?? GEO.hardtail, g = new THREE.Group(), lean = new THREE.Group(), k = partKit(THREE); g.add(lean)
  const std = (col: string | number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: col, roughness: r, metalness: m })
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.3, clearcoat: 1, clearcoatRoughness: 0.1 }), dark = std(0x111317, 0.55, 0.35), alu = std(0xaab1bb, 0.28, 0.95), rubber = std(0x101113, 0.96, 0), gum = std(c.mtb ? 0x17181b : 0x8a6238, 0.9, 0), leather = std(0x17181b, 0.8, 0), gold = std(0xbd8a3a, 0.25, 0.95)
  const { R, tyre: t, wb } = c, rz = -wb / 2, fz = wb / 2, [bz, by] = c.bb, [hz, hy] = c.head, st: P2 = [c.seat[0] + (c.mtb ? 0.09 : 0.045), c.seat[1] - (c.mtb ? 0.26 : 0.17)]
  const p = (x: number, y: number, z: number): P3 => [x, y, z]
  // ── Laufräder ──
  const wheels: T.Group[] = []
  for (const sg of [1, -1]) {
    const w = new THREE.Group(), spin = new THREE.Group(), rr = R - t * 2
    k.put(rubber, new THREE.TorusGeometry(R - t, t, 10, 56).rotateY(Math.PI / 2)); k.put(gum, new THREE.TorusGeometry(R - t * 1.75, t * 0.72, 8, 56).rotateY(Math.PI / 2))
    if (c.mtb) for (let i = 0; i < 56; i++) for (const x of i % 2 ? [-0.75, 0.75] : [-0.3, 0.3]) k.put(rubber, new THREE.BoxGeometry(t * 0.42, 0.012, 0.017).rotateZ(-x * 0.9).translate(x * t, R - (Math.abs(x) > 0.5 ? 0.007 : -0.001), 0).rotateX((i / 56) * Math.PI * 2))
    k.put(dark, new THREE.TorusGeometry(rr, c.mtb ? 0.013 : 0.011, 6, 56).rotateY(Math.PI / 2)); k.put(dark, new THREE.CylinderGeometry(rr, rr, c.mtb ? 0.034 : 0.022, 56, 1, true).rotateZ(Math.PI / 2))
    k.disc(alu, 0.021, 0.075, 0, 0, 0, 16); for (const x of [-0.036, 0.036]) k.disc(alu, 0.03, 0.005, x, 0, 0, 18)
    for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, s = i % 2 ? 1 : -1, tw = i % 4 < 2 ? 0.32 : -0.32, a0 = a + tw; k.tube(alu, 0.0016, [p(s * 0.034, Math.cos(a0) * 0.028, Math.sin(a0) * 0.028), p(0, Math.cos(a) * rr, Math.sin(a) * rr)], 4) }
    const br = c.mtb ? 0.09 : 0.08; k.put(alu, new THREE.RingGeometry(br * 0.72, br, 36).rotateY(Math.PI / 2).translate(0.045, 0, 0)); k.put(alu, new THREE.RingGeometry(br * 0.72, br, 36).rotateY(-Math.PI / 2).translate(0.0445, 0, 0)); for (let i = 0; i < 5; i++) k.box(alu, 0.002, br * 0.8, 0.01, 0.045, 0, 0, (i / 5) * Math.PI)
    if (sg < 0) for (let i = 0; i < 6; i++) k.disc(i % 2 ? alu : dark, 0.055 - i * 0.0065, 0.0035, -0.04 - i * 0.005, 0, 0, 26) // Kassette
    k.flush(spin); w.add(spin); w.position.set(0, R, sg > 0 ? fz : rz); w.name = sg > 0 ? 'front' : 'rear'; lean.add(w); wheels.push(w)
  }
  // ── Rahmen ──
  const tr = c.mtb ? 0.024 : 0.02, dn = c.mtb ? 0.032 : 0.026, hb = hy - (c.mtb ? 0.13 : 0.15), hzb = hz + (c.mtb ? 0.055 : 0.04)
  k.tube(paint, tr * 1.25, [p(0, hb, hzb), p(0, hy, hz)], 16)
  k.tube(paint, tr, [p(0, hy - 0.03, hz), p(0, (hy + st[1]) / 2 - (c.susp ? 0.05 : 0.012), (hz + st[0]) / 2), p(0, st[1] - 0.03, st[0])], 12)
  k.tube(paint, dn, [p(0, hb + 0.03, hzb - 0.01), p(0, (hb + by) / 2 - (c.susp ? 0.05 : 0.02), (hzb + bz) / 2 + 0.03), p(0, by + 0.01, bz)], 14)
  k.tube(paint, tr, [p(0, by, bz), p(0, st[1], st[0])], 12); k.disc(dark, 0.034, 0.08, 0, by, bz, 20)
  if (c.susp) {
    // Hinterbau mit Wippe und Dämpfer
    const pv: P2 = [bz - 0.02, by + 0.1], rk: P2 = [st[0] + 0.02, by + 0.34]
    for (const x of [-1, 1]) { k.tube(paint, 0.014, [p(x * 0.03, pv[1], pv[0]), p(x * 0.05, R + 0.03, (pv[0] + rz) / 2), p(x * 0.062, R, rz)]); k.tube(paint, 0.011, [p(x * 0.062, R, rz), p(x * 0.05, (R + rk[1]) / 2 + 0.05, (rz + rk[0]) / 2 - 0.02), p(x * 0.035, rk[1], rk[0] - 0.05)]); k.slab(dark, [[rk[0] - 0.07, rk[1] + 0.012], [rk[0] + 0.07, rk[1] + 0.03], [rk[0] + 0.07, rk[1] - 0.005], [rk[0] - 0.06, rk[1] - 0.02]], 0.01, x * 0.036, 0.002) }
    k.tube(gold, 0.017, [p(0, rk[1] + 0.01, rk[0] + 0.06), p(0, rk[1] - 0.05, rk[0] + 0.15)], 14); k.tube(dark, 0.024, [p(0, rk[1] - 0.05, rk[0] + 0.15), p(0, rk[1] - 0.11, rk[0] + 0.245)], 16)
  } else for (const x of [-1, 1]) { k.tube(paint, 0.0115, [p(x * 0.03, by, bz - 0.02), p(x * 0.05, by + 0.02, bz - 0.13), p(x * 0.062, R, rz)]); k.tube(paint, 0.009, [p(x * 0.014, st[1] - (c.mtb ? 0.04 : 0.12), st[0] + 0.01), p(x * 0.045, (st[1] + R) / 2 + 0.05, (st[0] + rz) / 2 - 0.02), p(x * 0.062, R, rz)]) }
  // ── Gabel ──
  const ax: P2 = [fz, R], cr: P2 = [hzb + 0.015, hb - 0.03]
  if (c.mtb) {
    const lw: P2 = [cr[0] + (ax[0] - cr[0]) * 0.42, cr[1] + (ax[1] - cr[1]) * 0.42]
    k.box(dark, 0.17, 0.04, 0.055, 0, cr[1], cr[0]); for (const x of [-0.068, 0.068]) { k.tube(gold, 0.0165, [p(x, cr[1], cr[0]), p(x, lw[1] - 0.05, lw[0] + 0.01)], 14); k.tube(dark, 0.024, [p(x, lw[1], lw[0]), p(x, ax[1] - 0.02, ax[0])], 14) }
    k.tube(dark, 0.011, [p(-0.068, lw[1] - 0.01, lw[0] + 0.02), p(-0.04, lw[1] + 0.035, lw[0] + 0.045), p(0.04, lw[1] + 0.035, lw[0] + 0.045), p(0.068, lw[1] - 0.01, lw[0] + 0.02)])
  } else for (const x of [-1, 1]) k.tube(paint, 0.0125, [p(x * 0.02, cr[1] + 0.02, cr[0]), p(x * 0.044, cr[1] - 0.06, cr[0] + 0.012), p(x * 0.052, ax[1], ax[0])])
  k.disc(alu, 0.008, 0.16, 0, ax[1], ax[0], 10); k.disc(alu, 0.008, 0.16, 0, R, rz, 10)
  k.box(dark, 0.022, 0.05, 0.035, 0.052, R + 0.07, fz - 0.05); k.box(dark, 0.022, 0.05, 0.035, 0.052, R + 0.07, rz + 0.05)
  // ── Lenker ──
  const [lz, ly] = c.bar, W = c.barW; k.tube(dark, 0.017, [p(0, hy + 0.05, hz - 0.012), p(0, hy, hz)], 14); k.tube(dark, 0.0165, [p(0, hy + 0.045, hz - 0.01), p(0, ly - 0.008, lz + (c.mtb ? 0.03 : 0))], 12)
  if (c.mtb) {
    k.tube(dark, 0.0135, [p(-W, ly, lz - 0.035), p(-W * 0.45, ly, lz + 0.005), p(-0.05, ly - 0.012, lz + 0.03), p(0.05, ly - 0.012, lz + 0.03), p(W * 0.45, ly, lz + 0.005), p(W, ly, lz - 0.035)])
    for (const x of [-1, 1]) { k.tube(rubber, 0.0175, [p(x * (W - 0.12), ly, lz - 0.022), p(x * (W + 0.01), ly, lz - 0.036)], 12); k.tube(alu, 0.005, [p(x * (W - 0.12), ly - 0.01, lz + 0.03), p(x * (W - 0.03), ly - 0.02, lz + 0.015)]); k.box(dark, 0.035, 0.025, 0.04, x * (W - 0.15), ly - 0.008, lz + 0.015) }
  } else for (const x of [-1, 1]) k.tube(dark, 0.0135, [p(0, ly - 0.01, lz - 0.06), p(x * W * 0.9, ly, lz - 0.05), p(x * W, ly + 0.005, lz + 0.03), p(x * W, ly - 0.05, lz + 0.085), p(x * W, ly - 0.12, lz + 0.05), p(x * W, ly - 0.13, lz - 0.05)])
  if (!c.mtb) for (const x of [-1, 1]) { k.slab(dark, [[lz + 0.02, ly], [lz + 0.09, ly + 0.05], [lz + 0.1, ly + 0.02], [lz + 0.07, ly - 0.03]], 0.026, x * W, 0.008); k.tube(alu, 0.0045, [p(x * W, ly - 0.01, lz + 0.1), p(x * W, ly - 0.1, lz + 0.09)]) }
  for (const x of [0.02, -0.02]) k.tube(dark, 0.003, [p(x * 6, ly - 0.01, lz + 0.03), p(x * 3, ly - 0.08, lz + 0.08), p(x, hb + 0.05, hzb + 0.03)], 5) // Züge
  // ── Sattel, Antrieb ──
  const [ez, ey] = c.seat; k.tube(dark, 0.0145, [p(0, st[1] - 0.02, st[0]), p(0, ey - 0.02, ez)], 12); k.disc(paint, 0.026, 0.035, 0, st[1], st[0], 16)
  k.slab(leather, [[ez - 0.13, ey + 0.012], [ez - 0.06, ey + 0.016], [ez + 0.14, ey + 0.004], [ez + 0.135, ey - 0.012], [ez - 0.03, ey - 0.012], [ez - 0.12, ey - 0.018]], 0.05, 0, 0.012); for (const x of [-1, 1]) k.slab(leather, [[ez - 0.13, ey + 0.012], [ez - 0.03, ey + 0.012], [ez + 0.01, ey - 0.004], [ez - 0.11, ey - 0.016]], 0.05, x * 0.045, 0.012)
  const cx = -0.052, r0 = c.mtb ? 0.066 : 0.095; for (const [s, rr] of [[1, 0.048], [-1, 0.04]] as const) k.tube(dark, 0.0042, [p(cx, by + s * r0, bz), p(cx, R + s * rr, rz)], 5)
  k.slab(dark, [[rz - 0.015, R - 0.04], [rz + 0.02, R - 0.04], [rz + 0.045, R - 0.13], [rz + 0.015, R - 0.14]], 0.012, cx - 0.008, 0.003); k.disc(alu, 0.018, 0.008, cx, R - 0.11, rz + 0.03, 14)
  const made = k.flush(lean)
  const crank = new THREE.Group(); crank.position.set(0, by, bz); lean.add(crank)
  k.put(dark, new THREE.TorusGeometry(r0, 0.006, 6, 34).rotateY(Math.PI / 2).translate(cx, 0, 0)); for (let i = 0; i < 4; i++) k.box(dark, 0.006, r0 * 2, 0.014, cx, 0, 0, (i / 4) * Math.PI)
  for (const s of [1, -1]) { k.tube(alu, 0.011, [p(s * 0.06, 0, 0), p(s * 0.085, -0.17 * s, 0)], 8, 0.009); k.box(dark, 0.095, 0.018, 0.09, s * 0.14, -0.17 * s, 0) }
  k.flush(crank)
  const one = (geo: T.BufferGeometry, col: number) => lean.add(new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: col })))
  one(new THREE.SphereGeometry(0.02, 10, 8).scale(1, 1, 0.6).translate(0, ly - 0.05, lz + (c.mtb ? 0.055 : 0.02)), 0xfff6c8); one(new THREE.BoxGeometry(0.03, 0.03, 0.012).translate(0, ey - 0.07, ez - 0.05), 0xff2a2a)
  // ── Fahrer ──
  const rider = new THREE.Group(), man = makeWalkerModel(THREE, c.jersey, '#15171c', 'zivil', 7), u = man.userData as Record<string, T.Object3D>, hip = u.legL.position.y
  man.position.y = -hip; rider.add(man); rider.userData.man = u; lean.add(rider)
  const hm = new THREE.MeshPhysicalMaterial({ color: c.helm, roughness: 0.25, clearcoat: 0.8 }), head = new THREE.Group(); head.position.set(0, 1.665, 0)
  head.add(new THREE.Mesh(new THREE.SphereGeometry(0.15, 26, 14, 0, Math.PI * 2, 0, 1.62).scale(0.86, 0.95, 1.08).rotateX(-0.1), hm)); for (const x of [-0.055, 0, 0.055]) head.add(new THREE.Mesh(new THREE.TorusGeometry(0.146, 0.009, 5, 20, 2.1).rotateY(Math.PI / 2).rotateX(-2.55).scale(1, 0.95, 1.08).translate(x, 0.004, 0), dark))
  if (c.mtb) { const pk = new THREE.Mesh(new THREE.BoxGeometry(0.17, 0.008, 0.08), dark); pk.position.set(0, 0.035, 0.175); pk.rotation.x = -0.1; head.add(pk) }
  head.add(new THREE.Mesh(new THREE.CylinderGeometry(0.119, 0.119, 0.036, 18, 1, true, -0.95, 1.9), std(0x0c0f14, 0.08, 0.8))); man.children[0].add(head)
  const blob = new THREE.Mesh(new THREE.PlaneGeometry(0.6, wb + 0.6), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.28, depthWrite: false })); blob.rotation.x = -Math.PI / 2; blob.position.y = 0.05; g.add(blob)
  Object.assign(g.userData, { rider, wheels, wheelR: R, lean, crank, paint, paint0: new THREE.Color(color), body: made.get(paint), blob, wb, len: wb + 0.6, wid: 0.6, ride: { rider, s: { seat: c.seat, bar: [lz - (c.mtb ? 0.035 : 0), ly], peg: [bz, by], lean: c.lean }, hip, sh: u.armL.position.y, q: -1, crank, arm: 0.17 } })
  poseRider(g, 0)
  return g
}
