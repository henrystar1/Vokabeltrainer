import type * as T from 'three'
import { mergeLean, needsUv } from './gfx/merge'
import { makeWalkerModel } from './walkerMesh'
type THREE = typeof T
type P2 = [number, number] // [z nach vorn, y nach oben]

interface Spec { r: number; wb: number; rear: number; front: number; seat: P2; bar: P2; barW: number; peg: P2; lean: number; suit: string; helm: number; head: P2 }
const SPEC: Record<string, Spec> = {
  sportbike: { r: 0.32, wb: 1.42, rear: 0.095, front: 0.062, seat: [-0.26, 0.84], bar: [0.38, 0.9], barW: 0.29, peg: [-0.3, 0.42], lean: 0.72, suit: '#1b2230', helm: 0xf3f4f6, head: [0.44, 0.9] },
  crossbike: { r: 0.35, wb: 1.48, rear: 0.062, front: 0.045, seat: [-0.2, 0.95], bar: [0.36, 1.17], barW: 0.4, peg: [-0.08, 0.42], lean: 0.24, suit: '#e5e7eb', helm: 0x111827, head: [0.48, 1.02] },
  chopper: { r: 0.33, wb: 1.86, rear: 0.11, front: 0.055, seat: [-0.4, 0.68], bar: [0.22, 1.1], barW: 0.42, peg: [0.42, 0.36], lean: -0.06, suit: '#2b211b', helm: 0x101113, head: [0.5, 0.86] },
}
/** Körperhaltung: Hüfte auf den Sitz, Hände an die Griffe, Füße auf die Rasten – auch wenn sich der Fahrer beim Wheelie zurücklehnt (`w` = Winkel) */
export function poseRider(g: T.Object3D, w: number, stand = 0): void {
  const d = g.userData.ride as { rider: T.Group; s: Spec; hip: number; sh: number; q: number; /** Fahrrad: Kurbel, der die Füße folgen */ crank?: T.Object3D; arm?: number; ca?: number; up?: number } | undefined; if (!d) return
  // `stand` 0–1: Mountainbiker geht bei schneller Abfahrt aus dem Sattel
  const q = Math.max(0, Math.min(1, w / 0.8)), ca = d.crank?.rotation.x ?? 0; if (Math.abs(q - d.q) < 0.004 && Math.abs(ca - (d.ca ?? 0)) < 0.01 && Math.abs(stand - (d.up ?? 0)) < 0.01) return
  d.q = q; d.ca = ca; d.up = stand
  const { rider, s } = d, u = rider.userData.man as Record<string, T.Object3D>, lean = s.lean - q * (0.3 + s.lean * 0.45) + stand * 0.3, hz = s.seat[0] - q * 0.1 - stand * 0.1, hy = s.seat[1] + 0.1 + stand * 0.07, c = Math.cos(lean), n = Math.sin(lean)
  rider.position.set(0, hy, hz); rider.rotation.x = lean
  const local = (t: P2): P2 => { const z = t[0] - hz, y = t[1] - hy; return [z * c - y * n, z * n + y * c] }
  const bend = (up: T.Object3D, low: T.Object3D, from: P2, to: P2, a: number, b: number, knee: boolean) => {
    const dz = to[0] - from[0], dy = to[1] - from[1], D = Math.min(a + b - 0.004, Math.max(0.12, Math.hypot(dz, dy))), th = Math.atan2(-dz, -dy)
    const A = Math.acos(Math.max(-1, Math.min(1, (a * a + D * D - b * b) / (2 * a * D)))), B = Math.PI - Math.acos(Math.max(-1, Math.min(1, (a * a + b * b - D * D) / (2 * a * b))))
    up.rotation.x = knee ? th - A : th + A; low.rotation.x = knee ? B : -B
  }
  const thigh = -u.kneeL.position.y, upper = -u.elbowL.position.y
  for (const [k, sg] of [['L', 1], ['R', -1]] as const) {
    bend(u[`leg${k}`], u[`knee${k}`], [0, 0], local(d.crank ? [s.peg[0] - sg * (d.arm ?? 0.17) * Math.sin(ca), s.peg[1] - sg * (d.arm ?? 0.17) * Math.cos(ca) + 0.1] : [s.peg[0], s.peg[1] + 0.09]), thigh, d.hip - thigh - 0.08, true); u[`leg${k}`].rotation.z = sg * 0.13
    bend(u[`arm${k}`], u[`elbow${k}`], [0, d.sh - d.hip], local(s.bar), upper, 0.3, false); u[`arm${k}`].rotation.z = sg * 0.2
  }
}

/** Motorrad: Speichen- oder Gussräder mit Profilreifen und Bremsscheiben, Gabel, Schwinge, Rohrrahmen, Motor mit Kühlrippen, Auspuff, Verkleidung je nach Art, Fahrer mit Gelenken. */
export function buildMotorbike(THREE: THREE, kind0: string, color: string): T.Group {
  const hyper = kind0 === 'hyperbike', kind = hyper ? 'sportbike' : kind0, s = SPEC[kind] ?? SPEC.sportbike, sport = kind === 'sportbike', cross = kind === 'crossbike', chop = kind === 'chopper'
  const g = new THREE.Group(), lean = new THREE.Group(); g.add(lean)
  const std = (c: string | number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.32, metalness: 0.35, clearcoat: 1, clearcoatRoughness: 0.08 }), accent = std(hyper ? 0x14181f : cross ? 0xf4f5f7 : 0x20252d, 0.35, 0.3)
  const dark = std(0x0e1014, 0.7, 0.2), alu = std(0x9aa2ad, 0.32, 0.9), chrome = std(0xdfe4ea, 0.1, 1), rubber = std(0x0c0d0f, 0.95, 0), leather = std(chop ? 0x2a1c13 : 0x121317, 0.85, 0), gold = std(0xc2933a, 0.28, 0.9), disc = std(0xb7bdc6, 0.25, 0.95)
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), up = v(0, 1, 0)
  // Teile je Material sammeln und zu einem Netz verschmelzen
  const bag = new Map<T.Material, T.BufferGeometry[]>()
  const put = (m: T.Material, geo: T.BufferGeometry) => { const l = bag.get(m); if (l) l.push(geo); else bag.set(m, [geo]) }
  const flush = (to: T.Object3D): Map<T.Material, T.Mesh> => { const o = new Map<T.Material, T.Mesh>(); for (const [m, l] of bag) { const geo = mergeLean(THREE, l, needsUv(m)); if (geo) { const me = new THREE.Mesh(geo, m); me.castShadow = true; to.add(me); o.set(m, me) } } bag.clear(); return o }
  const tube = (m: T.Material, r: number, pts: Array<[number, number, number]>, seg = 8) => put(m, pts.length === 2
    ? (() => { const a = v(...pts[0]), d = v(...pts[1]).sub(a), h = d.length(); return new THREE.CylinderGeometry(r, r, h, seg).applyQuaternion(new THREE.Quaternion().setFromUnitVectors(up, d.normalize())).translate((pts[0][0] + pts[1][0]) / 2, (pts[0][1] + pts[1][1]) / 2, (pts[0][2] + pts[1][2]) / 2) })()
    : new THREE.TubeGeometry(new THREE.CatmullRomCurve3(pts.map((p) => v(...p))), 20, r, seg))
  /** Seitenansicht [z, y] als Körper der Breite w; Kanten gerundet */
  const slab = (m: T.Material, pts: P2[], w: number, x = 0, round = 0.02, curve = false) => {
    const sh = new THREE.Shape(); if (curve) { sh.moveTo(...pts[0]); sh.splineThru(pts.slice(1).concat([pts[0]]).map((p) => new THREE.Vector2(...p))) } else pts.forEach((p, i) => (i ? sh.lineTo(...p) : sh.moveTo(...p)))
    put(m, new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.002, w - 2 * round), bevelEnabled: round > 0, bevelSize: round, bevelThickness: round, bevelSegments: 3, curveSegments: 10 }).translate(0, 0, -(w - 2 * round) / 2).rotateY(-Math.PI / 2).translate(x, 0, 0))
  }
  const cyl = (m: T.Material, r0: number, r1: number, h: number, x: number, y: number, z: number, axis: 'x' | 'y' | 'z', seg = 18) => { const q = new THREE.CylinderGeometry(r0, r1, h, seg); if (axis === 'x') q.rotateZ(Math.PI / 2); else if (axis === 'z') q.rotateX(Math.PI / 2); put(m, q.translate(x, y, z)) }
  const wheels: T.Group[] = []
  for (const sg of [1, -1]) {
    const w = new THREE.Group(), spin = new THREE.Group(), th = sg > 0 ? s.front : s.rear, R = s.r, rr = R - th * 1.25
    put(rubber, new THREE.TorusGeometry(R - th, th, 12, 40).rotateY(Math.PI / 2).scale(sg > 0 || cross ? 1 : 1.05, 1, 1))
    if (cross) for (let i = 0; i < 34; i++) for (const x of [-0.6, 0, 0.6]) { const a = ((i + (x ? 0.5 : 0)) / 34) * Math.PI * 2; put(rubber, new THREE.BoxGeometry(th * 0.5, 0.022, 0.026).translate(x * th, R - (x ? 0.008 : 0), 0).rotateX(a)) }
    put(cross ? alu : dark, new THREE.CylinderGeometry(rr, rr, th * 1.25, 36, 1, true).rotateZ(Math.PI / 2)); put(cross ? alu : dark, new THREE.TorusGeometry(rr, 0.014, 6, 36).rotateY(Math.PI / 2))
    cyl(alu, 0.045, 0.045, th * 2.2, 0, 0, 0, 'x')
    if (sport) for (let i = 0; i < 5; i++) for (const o of [-0.13, 0.13]) { const a = (i / 5) * Math.PI * 2, y0 = 0.04, len = rr - y0; put(hyper ? gold : dark, new THREE.BoxGeometry(0.03, len, 0.026).translate(0, y0 + len / 2, 0).rotateX(a + o)) }
    else for (let i = 0; i < 28; i++) { const a = (i / 28) * Math.PI * 2, x = i % 2 ? 0.03 : -0.03; put(chrome, new THREE.CylinderGeometry(0.0028, 0.0028, rr - 0.03, 4).translate(0, (rr + 0.03) / 2, 0).rotateZ(-x * 1.6).rotateX(a)) }
    for (const x of sg > 0 && sport ? [-1, 1] : [1]) { put(disc, new THREE.RingGeometry(R * 0.32, sg > 0 ? R * 0.5 : R * 0.4, 32).rotateY(Math.PI / 2).translate(x * (th + 0.012), 0, 0)); put(disc, new THREE.RingGeometry(R * 0.32, sg > 0 ? R * 0.5 : R * 0.4, 32).rotateY(-Math.PI / 2).translate(x * (th + 0.012), 0, 0)) }
    flush(spin); w.add(spin); w.position.set(0, R, (sg * s.wb) / 2); w.name = sg > 0 ? 'front' : 'rear'; lean.add(w); wheels.push(w)
  }
  const rz = -s.wb / 2, fz = s.wb / 2, R = s.r, [hz, hy] = s.head, piv: P2 = [-0.2, chop ? 0.36 : 0.44]
  // Gabel, Lenker, Griffe, Hebel, Spiegel
  for (const x of [-1, 1]) {
    const fx = x * (s.front + 0.045), top = v(fx, hy + 0.06, hz - 0.04), bot = v(fx, R, fz), mid = bot.clone().lerp(top, 0.52), P = (q: T.Vector3): [number, number, number] => [q.x, q.y, q.z]
    tube(sport || cross ? gold : chrome, 0.026, [P(mid.clone().lerp(top, -0.05)), P(top)], 12); tube(cross ? alu : chrome, 0.02, [P(bot), P(mid)], 12); if (cross) slab(accent, [[fz - 0.05, R - 0.02], [fz + 0.03, R - 0.02], [mid.z + 0.02, mid.y], [mid.z - 0.05, mid.y]], 0.02, fx + x * 0.03, 0.004)
    put(dark, new THREE.BoxGeometry(0.05, 0.09, 0.07).translate(x * (s.front + 0.03), R + 0.12, fz - R * 0.4))
    tube(dark, 0.013, [[x * 0.05, hy + 0.07, hz - 0.04], [x * 0.14, s.bar[1] - (chop ? 0.02 : 0.01), (s.bar[0] + hz) / 2], [x * s.barW, s.bar[1], s.bar[0]]]); tube(rubber, 0.019, [[x * (s.barW - 0.1), s.bar[1], s.bar[0] + 0.005], [x * (s.barW + 0.03), s.bar[1], s.bar[0] - 0.012]], 10)
    tube(alu, 0.005, [[x * (s.barW - 0.11), s.bar[1], s.bar[0] + 0.045], [x * (s.barW + 0.02), s.bar[1] - 0.008, s.bar[0] + 0.05]])
    if (!cross) { const my = s.bar[1] + (sport ? 0.13 : 0.16), mx = x * (s.barW + 0.04), mz = s.bar[0] + (sport ? 0.14 : 0.02); tube(dark, 0.006, [[x * (s.barW - 0.1), s.bar[1], s.bar[0] + 0.03], [mx, my, mz]]); put(dark, new THREE.SphereGeometry(0.06, 14, 10).scale(1, 0.62, 0.3).translate(mx, my, mz)); put(chrome, new THREE.CircleGeometry(0.05, 16).scale(1, 0.6, 1).rotateY(Math.PI).translate(mx, my, mz - 0.019)) }
  }
  put(alu, new THREE.BoxGeometry(2 * s.front + 0.16, 0.035, 0.09).translate(0, hy + 0.04, hz - 0.03)); put(alu, new THREE.BoxGeometry(2 * s.front + 0.16, 0.035, 0.09).translate(0, hy - 0.13, hz + 0.04))
  // Rahmen, Schwinge, Federbein, Kette
  for (const x of [-1, 1]) {
    tube(sport ? alu : dark, sport ? 0.036 : 0.019, [[x * 0.04, hy - 0.05, hz], [x * 0.15, (hy + piv[1]) / 2 + 0.07, 0.1], [x * 0.13, piv[1], piv[0]]], 10)
    tube(dark, 0.017, [[x * 0.03, hy - 0.12, hz + 0.02], [x * 0.11, 0.36, 0.3], [x * 0.12, 0.25, 0.1], [x * 0.12, 0.27, piv[0]], [x * 0.12, piv[1], piv[0]]])
    tube(dark, 0.014, [[x * 0.11, piv[1] + 0.12, piv[0]], [x * 0.09, s.seat[1] - 0.07, s.seat[0] - 0.28]])
    tube(alu, 0.03, [[x * 0.09, piv[1], piv[0]], [x * (s.rear + 0.05), R, rz]], 10); tube(alu, 0.012, [[x * (s.rear + 0.02), s.peg[1], s.peg[0]], [x * 0.25, s.peg[1], s.peg[0]]]); tube(rubber, 0.017, [[x * 0.17, s.peg[1], s.peg[0]], [x * 0.27, s.peg[1], s.peg[0]]])
  }
  for (let i = 0; i < 7; i++) put(chop ? chrome : gold, new THREE.TorusGeometry(0.042, 0.008, 6, 16).rotateX(Math.PI / 2).translate(0, piv[1] + 0.05 + i * 0.036, piv[0] - 0.09 + i * 0.006))
  tube(dark, 0.012, [[-(s.rear + 0.03), R + 0.06, rz], [-0.1, 0.4, -0.02]]); tube(dark, 0.012, [[-(s.rear + 0.03), R - 0.06, rz], [-0.1, 0.31, -0.02]])
  // Motor: Gehäuse, Deckel, Zylinder mit Kühlrippen
  slab(alu, [[-0.2, 0.26], [0.24, 0.26], [0.3, 0.4], [0.16, 0.54], [-0.16, 0.52]], 0.25, 0, 0.03); for (const x of [-1, 1]) { cyl(dark, 0.1, 0.1, 0.05, x * 0.14, 0.38, 0.0, 'x', 24); cyl(alu, 0.06, 0.075, 0.03, x * 0.17, 0.38, 0.0, 'x', 24) }
  for (const [z, a] of chop ? [[-0.06, -0.4], [0.16, 0.4]] : [[0.12, 0.45]]) for (let i = 0; i < 7; i++) put(i === 6 ? chrome : alu, new THREE.BoxGeometry(chop ? 0.17 : 0.2, 0.012, 0.18).translate(0, 0.04 + i * 0.03, 0).rotateX(a).translate(0, 0.5, z))
  // Auspuff
  if (cross) { tube(chrome, 0.022, [[0.03, 0.62, 0.24], [0.1, 0.55, 0.38], [0.16, 0.42, 0.2], [0.16, 0.6, -0.15], [0.15, 0.78, -0.35]]); tube(alu, 0.048, [[0.15, 0.78, -0.33], [0.15, 0.9, -0.72]], 14); tube(dark, 0.024, [[0.15, 0.9, -0.71], [0.15, 0.91, -0.745]], 12) }
  else if (chop) for (const y of [0.24, 0.36]) { tube(chrome, 0.03, [[0.05, 0.56, y > 0.3 ? 0.1 : 0.26], [0.17, 0.45, 0.3], [0.19, y, 0.05], [0.19, y, -0.5], [0.19, y + 0.02, -1.0]], 12); tube(dark, 0.024, [[0.19, y + 0.02, -0.99], [0.19, y + 0.02, -1.012]], 12) }
  else { tube(chrome, 0.026, [[0.04, 0.5, 0.3], [0.08, 0.28, 0.32], [0.12, 0.2, 0], [0.17, 0.32, -0.36]]); for (const y of hyper ? [0.42, 0.54] : [0.46]) { tube(dark, 0.055, [[0.18, y - 0.1, -0.38], [0.2, y + 0.1, -0.78]], 16); tube(chrome, 0.035, [[0.2, y + 0.095, -0.77], [0.2, y + 0.105, -0.795]], 14) } }
  // Sitz, Tank, Verkleidung, Schutzbleche
  const [sz, sy] = s.seat
  if (cross) {
    slab(leather, [[sz - 0.42, sy + 0.01], [sz - 0.38, sy - 0.05], [sz + 0.42, sy - 0.08], [sz + 0.46, sy + 0.03], [sz, sy]], 0.17, 0, 0.025)
    slab(paint, [[0.16, 0.72], [0.4, 0.78], [0.42, 0.98], [0.28, 1.02], [0.08, 0.93]], 0.2, 0, 0.04)
    for (const x of [-1, 1]) { slab(paint, [[0.1, 0.9], [0.44, 0.98], [0.56, 0.86], [0.42, 0.58], [0.26, 0.6]], 0.022, x * 0.145, 0.006); slab(accent, [[-0.62, 1.0], [-0.12, 0.86], [-0.2, 0.62], [-0.44, 0.72]], 0.02, x * 0.115, 0.005) }
    slab(paint, [[0.34, 0.83], [0.62, 0.86], [1.0, 0.8], [1.03, 0.785], [0.62, 0.835], [0.36, 0.8]], 0.15, 0, 0.012); slab(paint, [[-0.4, 0.93], [-0.72, 1.01], [-1.02, 1.05], [-1.04, 1.03], [-0.72, 0.97], [-0.42, 0.88]], 0.16, 0, 0.012)
    slab(accent, [[0.52, 0.94], [0.57, 0.95], [0.5, 1.22], [0.45, 1.2]], 0.2, 0, 0.02)
  } else if (chop) {
    slab(leather, [[-0.72, 0.72], [-0.62, 0.62], [-0.16, 0.62], [-0.1, 0.72], [-0.3, 0.675], [-0.52, 0.69]], 0.28, 0, 0.035); slab(leather, [[-0.78, 0.74], [-0.74, 0.7], [-0.82, 1.05], [-0.87, 1.05]], 0.2, 0, 0.025)
    slab(paint, [[-0.08, 0.7], [0.1, 0.68], [0.4, 0.78], [0.44, 0.87], [0.3, 0.93], [0.08, 0.87], [-0.08, 0.76]], 0.26, 0, 0.055, true); cyl(chrome, 0.03, 0.03, 0.02, 0, 0.945, 0.24, 'y')
    for (const [z, th, a0, a1] of [[fz, s.front, 0.75, 2.5], [rz, s.rear, 0.6, 3.05]] as const) { const o: P2[] = [], q: P2[] = []; for (let n = 0; n <= 16; n++) { const a = a0 + ((a1 - a0) * n) / 16; o.push([z + Math.cos(a) * (R + 0.05), R + Math.sin(a) * (R + 0.05)]); q.unshift([z + Math.cos(a) * (R + 0.03), R + Math.sin(a) * (R + 0.03)]) } slab(paint, [...o, ...q], th * 2 + 0.05, 0, 0.006) }
  } else {
    slab(paint, [[0.02, 0.8], [0.3, 0.78], [0.42, 0.9], [0.3, 1.01], [0.1, 1.0], [-0.06, 0.88]], 0.27, 0, 0.055, true)
    slab(leather, [[-0.46, 0.86], [-0.42, 0.79], [-0.04, 0.78], [0.02, 0.86], [-0.2, 0.83]], 0.24, 0, 0.03)
    slab(paint, [[-0.38, 0.84], [-0.5, 0.76], [-0.88, 0.98], [-0.9, 1.03], [-0.5, 0.95]], 0.17, 0, 0.035); slab(leather, [[-0.48, 0.955], [-0.76, 1.025], [-0.74, 1.045], [-0.5, 0.99]], 0.14, 0, 0.012)
    for (const x of [-1, 1]) {
      slab(paint, [[0.62, 0.92], [0.5, 1.0], [0.24, 0.86], [0.1, 0.58], [-0.12, 0.3], [0.2, 0.22], [0.42, 0.34], [0.5, 0.62], [0.66, 0.76]], 0.03, x * 0.185, 0.012)
      slab(accent, [[0.46, 0.8], [0.3, 0.72], [0.18, 0.5], [0.3, 0.46], [0.42, 0.6]], 0.014, x * 0.205, 0.003)
    }
    slab(paint, [[0.44, 1.0], [0.62, 0.99], [0.82, 0.84], [0.8, 0.77], [0.62, 0.72], [0.46, 0.8]], 0.3, 0, 0.06)
    slab(paint, [[fz - 0.26, R + 0.24], [fz - 0.05, R + 0.375], [fz + 0.2, R + 0.31], [fz + 0.2, R + 0.29], [fz - 0.05, R + 0.35], [fz - 0.25, R + 0.2]], 0.14, 0, 0.01); slab(dark, [[rz - 0.04, R + 0.37], [rz + 0.3, R + 0.3], [rz + 0.3, R + 0.28], [rz - 0.04, R + 0.35]], 0.17, 0, 0.008)
  }
  const made = flush(lean)
  // Scheibe, Lichter, Kennzeichen
  const one = (m: T.Material, geo: T.BufferGeometry) => { const q = new THREE.Mesh(geo, m); lean.add(q); return q }
  if (sport) one(new THREE.MeshPhysicalMaterial({ color: 0x1a2430, roughness: 0.05, transparent: true, opacity: 0.55, side: THREE.DoubleSide }), new THREE.CylinderGeometry(0.1, 0.17, 0.24, 18, 1, true, -1.15, 2.3).rotateX(-0.95).translate(0, 1.08, 0.5))
  const white = new THREE.MeshBasicMaterial({ color: 0xfff6d8 }), red = new THREE.MeshBasicMaterial({ color: 0xff2a24 })
  if (sport) for (const x of [-0.075, 0.075]) one(white, new THREE.SphereGeometry(0.045, 12, 8).scale(1.2, 0.5, 0.6).rotateZ(x > 0 ? 0.35 : -0.35).translate(x, 0.84, 0.83))
  else if (cross) one(white, new THREE.CircleGeometry(0.055, 18).rotateX(-0.2).translate(0, 1.06, 0.575))
  else { one(chrome, new THREE.SphereGeometry(0.1, 18, 12).scale(1, 1, 0.9).translate(0, hy + 0.02, hz + 0.12)); one(white, new THREE.CircleGeometry(0.08, 20).translate(0, hy + 0.02, hz + 0.212)) }
  one(red, new THREE.BoxGeometry(0.13, 0.03, 0.02).translate(0, sport ? 0.99 : cross ? 1.02 : 0.95, sport ? -0.935 : cross ? -1.055 : -0.885))
  if (hyper) { const neon = new THREE.MeshBasicMaterial({ color: 0x38f8ff }); for (const x of [-0.202, 0.202]) one(neon, new THREE.BoxGeometry(0.008, 0.018, 0.62).rotateX(-0.75).translate(x, 0.56, 0.24)); for (const w of wheels) w.children[0].add(new THREE.Mesh(new THREE.TorusGeometry(R - (w.name === 'front' ? s.front : s.rear) * 1.9, 0.006, 6, 40).rotateY(Math.PI / 2), neon)) }
  // Fahrer
  const rider = new THREE.Group(), man = makeWalkerModel(THREE, s.suit, cross ? '#1f2937' : s.suit, 'zivil', 5), u = man.userData as Record<string, T.Object3D>, hip = u.legL.position.y
  ;(man.userData.haarWeg as (() => void) | undefined)?.() // unter dem Helm
  const glove = std(0x15171b, 0.8, 0.05); for (const k of ['armL', 'armR']) u[k].traverse((o) => { if ((o as T.Mesh).isMesh) (o as T.Mesh).material = cross ? std(s.suit, 0.8, 0) : glove })
  for (const k of ['elbowL', 'elbowR']) for (const o of u[k].children) if ((o as T.Mesh).isMesh) (o as T.Mesh).material = glove
  man.position.y = -hip; rider.add(man); rider.userData.man = u; lean.add(rider)
  const hm = std(s.helm, 0.2, 0.3), head = new THREE.Group(); head.position.set(0, 1.65, 0); head.add(new THREE.Mesh(new THREE.SphereGeometry(0.158, 24, 18).scale(0.92, 1.02, 1.06), hm)); { const vis = new THREE.Mesh(new THREE.SphereGeometry(0.162, 20, 10, 0.55, Math.PI - 1.1, 1.15, 0.62).scale(0.92, 1.02, 1.06), std(0x0b0f16, 0.05, 0.8)); head.add(vis) }
  if (cross) { const peak = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.012, 0.13), hm); peak.position.set(0, 0.1, 0.17); peak.rotation.x = -0.15; const ch = new THREE.Mesh(new THREE.BoxGeometry(0.13, 0.07, 0.09), hm); ch.position.set(0, -0.09, 0.14); head.add(peak, ch) }
  head.rotation.x = -s.lean * 0.75; man.children[0].add(head)
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, s.wb + 0.9), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false })); sh.rotation.x = -Math.PI / 2; sh.position.y = 0.07; g.add(sh); g.userData.blob = sh
  Object.assign(g.userData, { wheels, wheelR: R, lean, paint, paint0: new THREE.Color(color), body: made.get(paint), len: s.wb + 0.8, wid: 0.8, wb: s.wb, rider, ride: { rider, s, hip, sh: u.armL.position.y, q: -1 } })
  poseRider(g, 0)
  return g
}
