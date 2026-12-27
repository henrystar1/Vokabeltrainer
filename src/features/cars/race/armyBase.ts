import type * as T from 'three'
import { ARMY, ARMY_PROPS, type Bld } from './city'
import { layoutOf } from './interior'
import { camoMat } from './armyMesh'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'

type THREE = typeof T
type Text = (THREE: THREE, w: number, h: number, t: string, color: string) => T.Mesh

/** Militärbasis: Betonplatten mit Markierungen, Zaun, Wachtürme, Kaserne, Panzerhalle, Tarnnetz, Kommandobunker, Tanklager, Funkmast, Tor mit Schikane. Feste Teile stehen als Hindernisse in ARMY_PROPS (city.ts). */
export function armyDecor(THREE: THREE, scene: T.Scene, night: boolean, buildings: Bld[], text: Text): T.Group {
  const k = night ? 0.6 : 1, A = ARMY, H = A.half, root = new THREE.Group(); root.name = 'Militärbasis'; scene.add(root)
  const cache = new Map<string, T.MeshStandardMaterial>()
  const C = (c: number, r = 0.85, m = 0.05, surf?: 'concrete' | 'plaster'): T.MeshStandardMaterial => { const key = `${c}|${r}|${m}|${surf ?? ''}`; let q = cache.get(key); if (!q) { q = new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(k), roughness: r, metalness: m }); if (surf) withSurface(THREE, q, surf, { bump: 0.012, tint: 0.5, macro: 0.35 }); cache.set(key, q) } return q }
  let b = new Batch(THREE)
  const box = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, ry = 0, rx = 0, rz = 0) => b.box(m, w, h, d, x, y, z, ry, rx, rz), cyl = (m: T.Material, r: number, h: number, x: number, y: number, z: number, seg = 14, r1 = r) => b.cyl(m, r, r1, h, x, y, z, seg)
  /** Stab zwischen zwei Punkten */
  const V = (p: readonly number[]) => new THREE.Vector3(p[0], p[1], p[2]), bar = (m: T.Material, r: number, p0: readonly number[], p1: readonly number[], seg = 8) => { const a = V(p0), e = V(p1), d = e.clone().sub(a), l = d.length(), c = a.add(e).multiplyScalar(0.5); b.geo(new THREE.CylinderGeometry(r, r, l, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(new THREE.Vector3(0, 1, 0), d.normalize())), m, c.x, c.y, c.z) }
  const conc = C(0x9a9c94, 0.92, 0, 'concrete'), conc2 = C(0x7d8078, 0.92, 0, 'concrete'), wall = C(0x7a8068, 0.9, 0, 'plaster'), trim = C(0x3a4230, 0.7), steel = C(0x59605f, 0.45, 0.7), dark = C(0x25292a, 0.7, 0.3), glass = C(0x1b2f3a, 0.08, 0.7), sand = C(0xa3946c, 0.95), sand2 = C(0x8e8060, 0.95), wood = C(0x7a5f3d, 0.9), white = C(0xe8e8e0, 0.7), yel = C(0xe0b020, 0.7), red = C(0xb3261e, 0.6), net = C(0x4e5a38, 0.95), lamp = new THREE.MeshBasicMaterial({ color: 0xfff3cf }), camo = camoMat(THREE, [0x55603f, 0x363d2a, 0x6b5b40], 2.4, 0.9, 0)

  // ── Boden: Betonplatten 6 × 6 m in leicht verschiedenen Tönen, dunkle Fahrspuren, Rollweg ──
  const slabs = [C(0x74776f, 0.95, 0, 'concrete'), C(0x6c6f68, 0.95, 0, 'concrete'), C(0x7b7d74, 0.95, 0, 'concrete')], N = 14, sz = (2 * H - 1.4) / N
  box(C(0x3b3d39, 0.95), 2 * H - 1, 0.05, 2 * H - 1, A.cx, 0.26, A.cz); for (let i = 0; i < N; i++) for (let j = 0; j < N; j++) box(slabs[(i * 7 + j * 5 + ((i * j) % 3)) % 3], sz - 0.07, 0.04, sz - 0.07, A.cx - H + 0.7 + (i + 0.5) * sz, 0.285, A.cz - H + 0.7 + (j + 0.5) * sz)
  const flat = (m: T.Material, x: number, z: number, w: number, d: number, ry = 0, y = 0.312) => b.geo(new THREE.PlaneGeometry(w, d).rotateX(-Math.PI / 2), m, x, y, z, ry)
  const mark = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xd9b32a).multiplyScalar(k), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), wm = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xd8d8d0).multiplyScalar(k), roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -2 }), grime = new THREE.MeshStandardMaterial({ color: 0x1c1b18, roughness: 1, transparent: true, opacity: 0.34, polygonOffset: true, polygonOffsetFactor: -1, depthWrite: false })
  for (let i = 0; i < 9; i++) flat(mark, A.cx, A.cz - H + 5 + i * 6, 0.3, 3); for (const s of [-1, 1]) flat(wm, A.cx + s * 5.6, A.cz - 14, 0.18, 58)
  // Kettenspuren von den Panzerplätzen zum Tor
  for (const dz of [31, 16, 1]) for (const s of [-1.5, 1.5]) flat(grime, A.cx + 13, A.cz + dz + s, 20, 0.6, 0, 0.314); for (const s of [-1.5, 1.5]) flat(grime, A.cx + 2.4 + s, A.cz - 4, 0.6, 72, 0, 0.3145)
  // Hubschrauber-Landeplätze: Kreis, H, Eckleuchten
  for (const v of A.vehicles) {
    if (v.kind === 'heli') { b.geo(new THREE.RingGeometry(6.4, 6.9, 48).rotateX(-Math.PI / 2), wm, v.x, 0.316, v.z); b.geo(new THREE.CircleGeometry(6.3, 40).rotateX(-Math.PI / 2), C(0x4c5049, 0.95), v.x, 0.31, v.z); for (const s of [-1, 1]) flat(wm, v.x + s * 1.3, v.z, 0.6, 4.4, 0, 0.32); flat(wm, v.x, v.z, 2.2, 0.6, 0, 0.32); for (let i = 0; i < 8; i++) { const a = i * 0.785 + 0.39; cyl(dark, 0.12, 0.1, v.x + Math.cos(a) * 7.3, 0.34, v.z + Math.sin(a) * 7.3, 10); cyl(C(0x4fd36a, 0.3), 0.07, 0.08, v.x + Math.cos(a) * 7.3, 0.41, v.z + Math.sin(a) * 7.3, 10) } }
    else if (v.kind === 'tank') { for (const s of [-1, 1]) flat(mark, v.x + 0.6, v.z + s * 2.7, 9.5, 0.16); flat(mark, v.x + 5.2, v.z, 0.16, 5.5) }
  }

  // ── Zaun: Betonsockel, Pfosten mit Ausleger, Maschendraht, Stacheldraht-Rollen ──
  const lat = document.createElement('canvas'); lat.width = lat.height = 64; { const g = lat.getContext('2d'); if (g) { g.strokeStyle = 'rgba(196,204,206,0.8)'; g.lineWidth = 2.2; for (let i = -64; i <= 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke() } } }
  const segs: Array<[number, number, number, number]> = [[A.cx - H, A.cz + H, A.cx + H, A.cz + H], [A.cx - H, A.cz - H, A.cx - H, A.cz + H], [A.cx + H, A.cz - H, A.cx + H, A.cz + H], [A.cx - H, A.cz - H, A.cx - A.gate, A.cz - H], [A.cx + A.gate, A.cz - H, A.cx + H, A.cz - H]]
  for (const [x0, z0, x1, z1] of segs) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 4)), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ang = Math.atan2(ux, uz), mx = (x0 + x1) / 2, mz = (z0 + z1) / 2, ox = Math.sign(mx - A.cx) * (ux ? 0 : 1), oz = Math.sign(mz - A.cz) * (uz ? 0 : 1)
    box(conc2, 0.5, 0.5, len, mx, 0.25, mz, ang)
    for (let i = 0; i <= n; i++) { const x = x0 + ux * len * i / n, z = z0 + uz * len * i / n; cyl(steel, 0.055, 2.9, x, 1.75, z, 8); bar(steel, 0.035, [x, 3.15, z], [x + ox * 0.45, 3.55, z + oz * 0.45], 6) }
    const tex = new THREE.CanvasTexture(lat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(len / 1.6, 1.7); tex.anisotropy = 4
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.7), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(0.62 * k, 0.64 * k, 0.64 * k) })); pane.position.set(mx, 1.8, mz); pane.rotation.y = ang - Math.PI / 2; pane.userData.noCast = true; root.add(pane)
    for (const [e, y] of [[0.12, 3.26], [0.28, 3.4], [0.44, 3.54]] as const) box(steel, 0.022, 0.022, len, mx + ox * e, y, mz + oz * e, ang); box(steel, 0.045, 0.045, len, mx, 3.13, mz, ang)
    // Rollendraht: Ringe entlang des Zauns
    const rings = Math.round(len / 0.62); for (let i = 0; i < rings; i++) { const t = ((i + 0.5) / rings) * len; b.geo(new THREE.TorusGeometry(0.3, 0.011, 3, 9).rotateY(ang + 0.35 * (i % 2 ? 1 : -1)), steel, x0 + ux * t + ox * 0.2, 3.72, z0 + uz * t + oz * 0.2) }
  }

  // ── Wachtürme: Gitterturm mit Leiter, Holzkanzel mit Brüstung aus Sandsäcken, Dach, Scheinwerfer ──
  for (const sx of [-1, 1]) for (const sz2 of [-1, 1]) {
    const x = A.cx + sx * H, z = A.cz + sz2 * H, L = [[-1.5, -1.5], [1.5, -1.5], [1.5, 1.5], [-1.5, 1.5]] as const
    for (const [dx, dz] of L) { bar(steel, 0.11, [x + dx * 1.2, 0, z + dz * 1.2], [x + dx, 7.9, z + dz], 8); box(conc2, 0.8, 0.5, 0.8, x + dx * 1.2, 0.25, z + dz * 1.2) }
    for (let f = 0; f < 3; f++) for (let i = 0; i < 4; i++) { const p = L[i], q = L[(i + 1) % 4], y0 = 0.6 + f * 2.4, y1 = y0 + 2.4, w = (y: number) => 1.2 - (0.2 * y) / 7.9; bar(steel, 0.045, [x + p[0] * w(y0), y0, z + p[1] * w(y0)], [x + q[0] * w(y1), y1, z + q[1] * w(y1)], 6); bar(steel, 0.045, [x + q[0] * w(y0), y0, z + q[1] * w(y0)], [x + p[0] * w(y1), y1, z + p[1] * w(y1)], 6); bar(steel, 0.05, [x + p[0] * w(y1), y1, z + p[1] * w(y1)], [x + q[0] * w(y1), y1, z + q[1] * w(y1)], 6) }
    const lx = x - sx * 1.75; for (const s of [-0.22, 0.22]) bar(steel, 0.03, [lx, 0.3, z + s], [lx, 8.6, z + s], 6); for (let i = 0; i < 24; i++) bar(steel, 0.018, [lx, 0.6 + i * 0.33, z - 0.22], [lx, 0.6 + i * 0.33, z + 0.22], 5)
    box(wood, 4.4, 0.22, 4.4, x, 8.05, z); for (const [dx, dz] of L) box(trim, 0.2, 3, 0.2, x + dx * 1.25, 9.6, z + dz * 1.25)
    for (let i = 0; i < 4; i++) { const a = (i * Math.PI) / 2, cx = Math.sin(a), cz = Math.cos(a); box(camo, 3.8, 1.05, 0.12, x + cx * 1.92, 8.7, z + cz * 1.92, a); for (let r = 0; r < 2; r++) for (let u = 0; u < 5; u++) b.geo(new THREE.CapsuleGeometry(0.15, 0.42, 3, 8).rotateZ(Math.PI / 2).rotateY(a), (u + r) % 2 ? sand : sand2, x + cx * 2.12 + cz * (-1.5 + u * 0.75 + r * 0.2), 8.3 + r * 0.26, z + cz * 2.12 - cx * (-1.5 + u * 0.75 + r * 0.2)) }
    b.geo(new THREE.ConeGeometry(3.7, 1.1, 4).rotateY(Math.PI / 4), trim, x, 11.6, z); box(trim, 4.9, 0.12, 4.9, x, 11.06, z)
    const px = x - sx * 1.4, pz = z - sz2 * 1.4; cyl(steel, 0.05, 0.5, px, 10, pz, 8); b.geo(new THREE.CylinderGeometry(0.34, 0.24, 0.5, 20).rotateX(1.1).rotateY(Math.atan2(-sx, -sz2)), dark, px - sx * 0.35, 10.05, pz - sz2 * 0.35); b.geo(new THREE.CircleGeometry(0.3, 20).rotateX(0.5).rotateY(Math.atan2(-sx, -sz2)), lamp, px - sx * 0.56, 9.93, pz - sz2 * 0.56)
  }

  // ── Kaserne: verputzter Bau mit Sockel, tiefen Fenstern, Tarnstreifen, Vordach, Dachtechnik und Radar ──
  const bk = buildings.find((q) => q.kind === 'army')
  const shell = new THREE.Group(); root.add(shell)
  if (bk) {
    b.build(root); b = new Batch(THREE)
    const B = A.barracks, h = bk.h, zf = B.z - B.d / 2, x0 = B.x - B.w / 2
    box(wall, B.w, h, B.d, B.x, h / 2, B.z); box(conc2, B.w + 0.24, 1, B.d + 0.24, B.x, 0.5, B.z); box(trim, B.w + 0.5, 0.5, B.d + 0.5, B.x, h + 0.2, B.z); for (const [w, d, dx, dz] of [[B.w + 0.4, 0.3, 0, -B.d / 2], [B.w + 0.4, 0.3, 0, B.d / 2], [0.3, B.d, -B.w / 2, 0], [0.3, B.d, B.w / 2, 0]] as const) box(wall, w, 0.8, d, B.x + dx, h + 0.8, B.z + dz)
    box(trim, B.w + 0.06, 0.7, 0.1, B.x, 4.75, zf - 0.03); for (let i = 0; i <= 8; i++) box(wall, 0.5, h, 0.3, x0 + 0.25 + i * ((B.w - 0.5) / 8), h / 2, zf - 0.12)
    const dr = layoutOf(bk).door
    const win = (x: number, y: number, z: number, s: number) => { box(dark, 3.1, 1.7, 0.1, x, y, z + s * 0.02); for (const u of [-0.74, 0.74]) box(glass, 1.36, 1.46, 0.06, x + u, y, z + s * 0.07); box(conc, 3.4, 0.14, 0.4, x, y - 0.93, z + s * 0.14); box(conc, 3.4, 0.16, 0.24, x, y + 0.94, z + s * 0.08); for (let i = 0; i < 4; i++) box(white, 1.3, 0.03, 0.02, x - 0.74, y + 0.62 - i * 0.12, z + s * 0.105) }
    for (let i = 0; i < 8; i++) { const x = x0 + 3.2 + i * ((B.w - 0.5) / 8); win(x, 6.7, zf, -1); if (Math.abs(x - dr.x) > 3.8) win(x, 2.7, zf, -1); win(x, 6.7, B.z + B.d / 2, 1); win(x, 2.7, B.z + B.d / 2, 1) }
    box(dark, 3.5, 3.1, 0.14, dr.x, 1.55, dr.z - 0.1); for (const s of [-1, 1]) { box(glass, 0.9, 1.1, 0.05, dr.x + s * 0.85, 2.1, dr.z - 0.2); box(steel, 0.05, 0.7, 0.08, dr.x + s * 0.14, 1.3, dr.z - 0.24); cyl(trim, 0.13, 3.5, dr.x + s * 2.5, 1.75, dr.z - 2.6, 14) } box(trim, 6, 0.28, 3.2, dr.x, 3.6, dr.z - 1.5); box(yel, 6.02, 0.1, 0.05, dr.x, 3.6, dr.z - 3.11); box(conc, 6, 0.16, 3, dr.x, 0.3, dr.z - 1.5); for (const s of [-1.6, 0, 1.6]) box(lamp, 0.7, 0.04, 0.2, dr.x + s, 3.44, dr.z - 1.6)
    for (let i = 0; i < 4; i++) { box(C(0xaeb3b3, 0.5, 0.4), 2, 1, 1.5, B.x - 17 + i * 8, h + 1, B.z + 4); cyl(dark, 0.5, 0.06, B.x - 17 + i * 8, h + 1.53, B.z + 4, 20) }
    // Radar und Antennenwald auf dem Dach
    const rx = B.x + 17, rz = B.z - 1; box(conc, 3.4, 1.4, 3.4, rx, h + 1.1, rz); cyl(steel, 0.28, 2, rx, h + 2.8, rz, 16); b.geo(new THREE.SphereGeometry(2.3, 28, 10, 0, Math.PI * 2, 0, 0.75).rotateX(1.25).rotateY(2.7), C(0xc9cdc9, 0.5, 0.3), rx - 0.75, h + 3.2, rz + 1.6); bar(steel, 0.05, [rx, h + 3.7, rz], [rx + 0.75, h + 4.7, rz - 1.4])
    for (let i = 0; i < 5; i++) bar(dark, 0.03, [B.x + 6 + i * 1.7, h, B.z + 7], [B.x + 6 + i * 1.7, h + 4 + (i % 3) * 1.6, B.z + 7], 5)
    const sg = text(THREE, 11, 1.7, 'KASERNE', '#f2efe0'); sg.rotation.y = Math.PI; sg.position.set(B.x + 9, 9, zf - 0.32); shell.add(sg)
    b.build(shell); b = new Batch(THREE)
  }

  // ── Panzerhalle: gewölbtes Wellblechdach auf Stahlbögen, vorn offen; Rückwand und Seiten sind fest ──
  {
    const z0 = A.cz - 6, z1 = A.cz + 38, xb = A.cx + 40, xf = A.cx + 19.5, w = xb - xf, tin = C(0x8b928c, 0.5, 0.45), tin2 = C(0x747b74, 0.5, 0.45), cx = (xb + xf) / 2, R = 13.4, y0 = 5.2
    box(conc2, 0.5, 5.4, z1 - z0, xb, 2.7, (z0 + z1) / 2); for (const z of [z0, z1]) { box(conc2, w, 5.4, 0.5, cx, 2.7, z); box(trim, w, 0.4, 0.56, cx, 5.4, z) } box(trim, 0.56, 0.4, z1 - z0, xb, 5.4, (z0 + z1) / 2)
    // Dach: Bogen quer (über x), Wellen entlang z
    const a0 = Math.asin(w / 2 / R), cyR = y0 - Math.cos(a0) * R, SEG = 14, ribs = Math.round((z1 - z0) / 1.1)
    for (let j = 0; j < ribs; j++) for (let i = 0; i < SEG; i++) { const a = -a0 + ((i + 0.5) / SEG) * 2 * a0; box((j % 2) ? tin : tin2, (2 * a0 * R) / SEG + 0.03, 0.1 + (j % 2) * 0.05, (z1 - z0) / ribs, cx + Math.sin(a) * R, cyR + Math.cos(a) * R + 0.2, z0 + ((j + 0.5) / ribs) * (z1 - z0), 0, 0, -a) }
    for (const z of [z0, A.cz + 8.5, A.cz + 23.5, z1]) { for (let i = 0; i < SEG; i++) { const p = (q: number) => { const a = -a0 + (q / SEG) * 2 * a0; return [cx + Math.sin(a) * R, cyR + Math.cos(a) * R, z] }; bar(steel, 0.12, p(i), p(i + 1), 8) } bar(steel, 0.07, [xf, y0, z], [xb, y0, z], 8); for (let i = 1; i < 6; i++) { const x = xf + (i / 6) * w, a = Math.asin((x - cx) / R); bar(steel, 0.045, [x, y0, z], [x, cyR + Math.cos(a) * R, z], 6) } cyl(steel, 0.2, y0, xf + 0.1, y0 / 2, z, 12); box(yel, 0.42, 1.1, 0.42, xf + 0.1, 0.55, z) }
    for (const dz of [31, 16, 1]) { box(lamp, 0.25, 0.06, 2.6, cx - 4, 6.4, A.cz + dz); box(lamp, 0.25, 0.06, 2.6, cx + 4, 6.4, A.cz + dz); const n = text(THREE, 2, 1.6, String(3 - Math.round((dz - 1) / 15)), '#e0b020'); n.rotation.y = -Math.PI / 2; n.position.set(xb - 0.3, 3.6, A.cz + dz); root.add(n); box(wood, 0.7, 0.9, 2.2, xb - 0.8, 0.7, A.cz + dz + 5.2); box(red, 0.6, 0.9, 0.9, xb - 0.8, 0.7, A.cz + dz - 5.4); cyl(C(0x3d6b45, 0.5, 0.2), 0.32, 0.95, xb - 0.8, 0.76, A.cz + dz - 4.4, 16) }
    const sg = text(THREE, 12, 1.35, 'PANZERHALLE', '#e0b020'); sg.rotation.y = -Math.PI / 2; sg.position.set(xf - 0.05, 6.3, A.cz + 16); root.add(sg); box(dark, 0.12, 1.9, 12.6, xf + 0.05, 6.3, A.cz + 16)
  }

  // ── Tarnnetz über den Geländewagen ──
  {
    const x0 = A.cx - 40, x1 = A.cx - 13, z0 = A.cz + 2, z1 = A.cz + 14.5, U = 14, W = 8, pos: number[] = [], idx: number[] = [], uv: number[] = []
    for (let i = 0; i <= U; i++) for (let j = 0; j <= W; j++) { const u = i / U, w = j / W, pole = Math.max(0, 1 - Math.min(Math.hypot((u - 0.27) * 4, (w - 0.5) * 2.4), Math.hypot((u - 0.73) * 4, (w - 0.5) * 2.4))); pos.push(x0 + (x1 - x0) * u, 3.15 + pole * 1.5 - Math.pow(Math.abs(w - 0.5) * 2, 3) * 0.7 + Math.sin(i * 1.7 + j * 2.3) * 0.07, z0 + (z1 - z0) * w); uv.push(u * 14, w * 7) }
    for (let i = 0; i < U; i++) for (let j = 0; j < W; j++) { const a = i * (W + 1) + j, c = a + W + 1; idx.push(a, a + 1, c, a + 1, c + 1, c) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals()
    const cv = document.createElement('canvas'); cv.width = cv.height = 128; const q = cv.getContext('2d'); if (q) { let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }; for (let i = 0; i < 150; i++) { q.fillStyle = ['#59663c', '#3d472b', '#6f6243', '#4b5733'][i % 4]; const x = R() * 128, y = R() * 128, r = 6 + R() * 9; for (const dx of [-128, 0, 128]) for (const dy of [-128, 0, 128]) { q.beginPath(); q.ellipse(x + dx, y + dy, r, r * 0.55, R() * 3, 0, 7); q.fill() } } }
    const tx = new THREE.CanvasTexture(cv); tx.wrapS = tx.wrapT = THREE.RepeatWrapping; tx.colorSpace = THREE.SRGBColorSpace
    const mesh = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ map: tx, color: new THREE.Color(k, k, k), alphaTest: 0.4, side: THREE.DoubleSide, roughness: 1 })); root.add(mesh)
    for (const u of [0.02, 0.27, 0.73, 0.98]) for (const w of u > 0.1 && u < 0.9 ? [0.5] : [0.03, 0.97]) cyl(wood, 0.07, u > 0.1 && u < 0.9 ? 4.6 : 2.6, x0 + (x1 - x0) * u, u > 0.1 && u < 0.9 ? 2.3 : 1.3, z0 + (z1 - z0) * w, 8)
    void net
  }

  // ── Kommandobunker: angeschrägter Beton, Sehschlitze, Stahltür, Erdwall mit Sandsäcken ──
  {
    const x = A.cx - 34, z = A.cz - 24; box(conc, 14, 3.2, 9, x, 1.6, z); box(conc2, 14.9, 0.7, 9.9, x, 3.5, z); box(conc2, 11, 0.6, 6.4, x, 4.1, z); for (const s of [-1, 1]) { box(conc, 1.6, 3.4, 9.2, x + s * 7, 1.4, z, 0, 0, s * 0.32); box(dark, 2.6, 0.35, 0.1, x + s * 3.6, 2.3, z + 4.52); box(dark, 2.6, 0.35, 0.1, x + s * 3.9, 2.3, z - 4.52) }
    box(steel, 1.8, 2.3, 0.18, x, 1.3, z - 4.55); box(yel, 1.8, 0.16, 0.2, x, 2.52, z - 4.56); cyl(steel, 0.22, 0.12, x + 0.5, 1.3, z - 4.72, 16); for (let i = 0; i < 3; i++) cyl(steel, 0.16, 1.1, x - 3 + i * 1.1, 4.9, z + 1.6, 12); const sg = text(THREE, 4.6, 0.8, 'KOMMANDO', '#f2efe0'); sg.rotation.y = Math.PI; sg.position.set(x, 3.5, z - 5.02); root.add(sg)
  }

  // ── Tanklager, Funkmast, Kisten, Fässer ──
  for (const [x, z] of [[A.cx + 14, A.cz + 37.5], [A.cx + 24, A.cz - 30]] as const) { cyl(C(0xb9beb8, 0.4, 0.45), 2.4, 4.8, x, 2.7, z, 32); b.geo(new THREE.SphereGeometry(2.4, 32, 8, 0, Math.PI * 2, 0, Math.PI / 2).scale(1, 0.28, 1), C(0xb9beb8, 0.4, 0.45), x, 5.1, z); for (const y of [1.2, 2.7, 4.2]) cyl(steel, 2.44, 0.07, x, y, z, 32); cyl(red, 2.43, 0.4, x, 3.6, z, 32); box(conc2, 6, 0.4, 6, x, 0.3, z); for (let i = 0; i < 13; i++) bar(steel, 0.02, [x - 0.22, 0.7 + i * 0.36, z - 2.52], [x + 0.22, 0.7 + i * 0.36, z - 2.52], 5); for (const s of [-0.22, 0.22]) bar(steel, 0.03, [x + s, 0.4, z - 2.52], [x + s, 5.9, z - 2.52], 6); bar(steel, 0.09, [x + 2.2, 0.8, z], [x + 3.4, 0.8, z], 10) }
  { const x = A.cx + 36, z = A.cz - 20; for (const [dx, dz] of [[0, 0.8], [-0.7, -0.4], [0.7, -0.4]]) bar(steel, 0.07, [x + dx, 0, z + dz], [x + dx * 0.25, 24, z + dz * 0.25], 8); for (let i = 0; i < 16; i++) { const y0 = i * 1.5, s = (y: number) => 1 - 0.75 * (y / 24), P = [[0, 0.8], [-0.7, -0.4], [0.7, -0.4]]; for (let j = 0; j < 3; j++) { const p = P[j], q = P[(j + 1) % 3]; bar(i % 4 < 2 ? red : white, 0.035, [x + p[0] * s(y0), y0, z + p[1] * s(y0)], [x + q[0] * s(y0 + 1.5), y0 + 1.5, z + q[1] * s(y0 + 1.5)], 5) } } bar(steel, 0.04, [x, 24, z], [x, 28, z], 6); cyl(C(0xe0352b, 0.3), 0.16, 0.3, x, 24.3, z, 12); for (const y of [16, 20]) b.geo(new THREE.CylinderGeometry(0.7, 0.55, 0.35, 24).rotateX(Math.PI / 2), white, x, y, z - 0.9); box(conc, 3, 2.4, 2.6, x + 3, 1.2, z); box(dark, 0.06, 1.9, 0.9, x + 1.5, 1.1, z) }
  for (const [i, [dx, dz, y]] of ([[0, 0, 0], [1.6, 0, 0], [0, 1.4, 0], [1.6, 1.4, 0], [0.8, 0.7, 1]] as const).entries()) { const x = A.cx + 36 + dx, z = A.cz - 13 + dz; box(i % 2 ? camo : wood, 1.45, 0.95, 1.2, x, 0.8 + y, z); for (const s of [-0.5, 0.5]) box(dark, 0.07, 0.98, 1.24, x + s, 0.8 + y, z) } for (let i = 0; i < 6; i++) cyl(i % 3 ? C(0x3d6b45, 0.5, 0.2) : red, 0.32, 0.95, A.cx + 31 + (i % 3) * 0.75, 0.78, A.cz - 13 + Math.floor(i / 3) * 0.75, 18)

  // ── Appellplatz mit Fahnenmast, Hindernisbahn, Flutlicht ──
  { const x = A.cx - 12, z = A.cz - 24; b.geo(new THREE.CylinderGeometry(1.5, 1.7, 0.4, 8), conc, x, 0.45, z); cyl(white, 0.09, 12, x, 6.5, z, 14, 0.05); cyl(yel, 0.14, 0.2, x, 12.6, z, 12)
    const g = new THREE.PlaneGeometry(3.6, 2.2, 14, 4), p = g.attributes.position as T.BufferAttribute; for (let i = 0; i < p.count; i++) { const u = (p.getX(i) + 1.8) / 3.6; p.setZ(i, Math.sin(u * 7) * 0.2 * u); p.setY(i, p.getY(i) - u * 0.25) } g.computeVertexNormals(); const f = new THREE.Mesh(g, new THREE.MeshStandardMaterial({ color: new THREE.Color(0x2f6b3c).multiplyScalar(k), side: THREE.DoubleSide, roughness: 0.9 })); f.position.set(x + 1.85, 11.2, z); root.add(f); const st = new THREE.Mesh(new THREE.CircleGeometry(0.5, 5), new THREE.MeshStandardMaterial({ color: 0xe8c040, side: THREE.DoubleSide, polygonOffset: true, polygonOffsetFactor: -4 })); st.position.set(x + 1.7, 11.1, z - 0.24); root.add(st); const s2 = st.clone(); s2.position.z = z + 0.24; root.add(s2) }
  for (let i = 0; i < 10; i++) b.geo(new THREE.TorusGeometry(0.42, 0.15, 8, 20).rotateX(Math.PI / 2), C(0x1b1c1e, 0.95), A.cx + 10.6 + (i % 2) * 0.95, 0.44, A.cz - 38 + Math.floor(i / 2) * 1.0)
  for (const [x, z] of [[-42, -8], [42.3, -36], [-42, 17], [9, 9]] as const) { const X = A.cx + x, Z = A.cz + z; cyl(steel, 0.14, 11, X, 5.5, Z, 12, 0.09); box(steel, 2.2, 0.1, 0.1, X, 10.9, Z); for (const s of [-0.7, 0, 0.7]) { box(dark, 0.55, 0.4, 0.28, X + s, 11.15, Z, 0, 0.5); box(lamp, 0.47, 0.32, 0.02, X + s, 11.07, Z - 0.16, 0, 0.5) } }

  // ── Tor: Wachhaus, Schranke, Schutzkörbe, Höckersperren, MG-Stand ──
  const zg = A.cz - H; for (const s of [-1, 1]) { box(conc, 1, 4.6, 1, A.cx + s * A.gate, 2.3, zg); box(yel, 1.04, 0.3, 1.04, A.cx + s * A.gate, 3.9, zg); box(lamp, 0.4, 0.3, 0.4, A.cx + s * A.gate, 4.75, zg) }
  bar(steel, 0.1, [A.cx - A.gate, 6.3, zg], [A.cx + A.gate, 6.3, zg]); for (const s of [-1, 1]) bar(steel, 0.12, [A.cx + s * A.gate, 4.6, zg], [A.cx + s * A.gate, 6.4, zg]); box(dark, 11, 1.5, 0.16, A.cx, 5.75, zg)
  const sign = text(THREE, 10.6, 1.25, 'MILITÄRBASIS', '#ffd24a'); sign.rotation.y = Math.PI; sign.position.set(A.cx, 5.75, zg - 0.1); root.add(sign)
  { const x = A.cx + A.gate + 4.5, z = zg + 3; box(camo, 4, 1.2, 4, x, 0.85, z); box(glass, 3.8, 1.1, 3.8, x, 2, z); for (const sx of [-1, 1]) for (const s2 of [-1, 1]) box(trim, 0.22, 3, 0.22, x + sx * 1.9, 1.7, z + s2 * 1.9); box(trim, 5, 0.3, 5, x, 3.2, z); box(red, 0.9, 1.3, 0.8, A.cx + A.gate + 1.2, 0.95, zg + 1.6); for (let i = 0; i < 9; i++) box(i % 2 ? red : white, 0.2, 0.9, 0.2, A.cx + A.gate + 1.2, 2 + i * 0.9 * 0.98, zg + 1.6 + i * 0.12, 0, 0.13) }
  for (const p of ARMY_PROPS) if (p.look === 'korb') { const n = Math.round(Math.max(p.w, p.d) / 1.2), ax = p.w > p.d; for (let i = 0; i < n; i++) { const o = (i - (n - 1) / 2) * 1.2, x = p.x + (ax ? o : 0), z = p.z + (ax ? 0 : o); box(i % 2 ? sand : sand2, ax ? 1.14 : p.w, p.h, ax ? p.d : 1.14, x, p.h / 2 + 0.2, z); for (let y = 0; y < 4; y++) box(steel, ax ? 1.18 : p.w + 0.05, 0.02, ax ? p.d + 0.05 : 1.18, x, 0.35 + (y * p.h) / 4, z); b.geo(new THREE.SphereGeometry(0.55, 10, 5, 0, 7, 0, 1.2).scale(1, 0.35, 1), sand2, x, p.h + 0.1, z) } }
  for (const s of [-1, 1]) { const x = A.cx + s * 10.8, z = zg + 9; bar(steel, 0.05, [x, 1.6, z], [x, 2.05, z]); box(dark, 0.16, 0.2, 0.8, x, 2.15, z); bar(dark, 0.035, [x, 2.15, z - 0.4], [x, 2.15, z - 1.5]) }
  for (let i = 0; i < 5; i++) for (const s of [-1, 1]) b.geo(new THREE.CylinderGeometry(0.3, 0.75, 1.1, 4).rotateY(Math.PI / 4), conc, A.cx + s * (8.6 + i * 1.7), 0.6, zg - 3.2)
  const grd = text(THREE, 14, 3, 'STOP', '#d8d8d0'); grd.rotation.x = -Math.PI / 2; grd.rotation.z = Math.PI; grd.position.set(A.cx, 0.33, zg + 5); root.add(grd)
  b.build(root); setShadow(root); return shell
}
