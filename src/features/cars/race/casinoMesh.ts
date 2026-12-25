import type * as T from 'three'
import { CS, LASERS, laserSpan, ventWay } from './casino'
import { CASINO } from './city'
import { Batch, setShadow } from './gfx/meshKit'
import type { Poi } from './poi'
import type { FixKind } from './shopPlan'

type THREE = typeof T
interface Mats { M: (c: number, r?: number, m?: number, em?: number) => T.Material; dark: T.Material; chrome: T.Material; gold: T.Material; lamp: T.Material; glass: T.Material }

/** Einrichtung des Spielsaals (eigenes Koordinatensystem, Vorderseite −z) */
export function drawCasinoFix(THREE: THREE, b: Batch, k: FixKind, [w, d, h]: readonly [number, number, number], n: number, q: Mats): void {
  const { M, dark, chrome, gold, lamp, glass } = q, felt = M(0x146b3a, 0.95), wood = M(0x5c2a16, 0.35, 0.05), red = M(0xa3142f, 0.4), hues = [0xe11d48, 0x7c3aed, 0x0ea5e9, 0xf59e0b, 0x16a34a, 0xdb2777]
  const stool = (x: number, z: number) => { b.cyl(chrome, 0.2, 0.2, 0.03, x, 0.02, z, 18); b.cyl(chrome, 0.03, 0.03, 0.66, x, 0.35, z, 10); b.cyl(red, 0.2, 0.2, 0.09, x, 0.72, z, 20) }
  if (k === 'slot') {
    const c = M(hues[n % 6], 0.3, 0.3), glow = M(hues[(n + 2) % 6], 0.3, 0, 1.1)
    b.box(dark, w * 0.86, 0.72, d * 0.8, 0, 0.36, 0.04); b.box(c, w * 0.9, 0.62, 0.55, 0, 1.03, 0.14); b.box(c, w * 0.9, 0.1, 0.42, 0, 0.77, -0.2, 0, 0.25); b.box(dark, w * 0.74, 0.44, 0.05, 0, 1.08, -0.15, 0, -0.12)
    for (let i = 0; i < 3; i++) { b.box(M(0xfaf3df, 0.5, 0, 0.7), 0.19, 0.34, 0.02, (i - 1) * 0.215, 1.08, -0.185, 0, -0.12); b.geo(new THREE.SphereGeometry(0.055, 12, 9), M(hues[(n + i * 2) % 6], 0.3, 0, 0.6), (i - 1) * 0.215, 1.08, -0.19, 0, 0, 0, [1, 1, 0.3]) }
    b.geo(new THREE.CylinderGeometry(w * 0.43, w * 0.43, 0.4, 28, 1, false, -Math.PI / 2, Math.PI).rotateX(Math.PI / 2), glow, 0, 1.36, 0.14); b.geo(new THREE.TorusGeometry(w * 0.43, 0.025, 8, 28, Math.PI), gold, 0, 1.36, -0.07); for (let i = 0; i < 5; i++) b.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.03, 12), M(hues[i], 0.3, 0, 0.9), -0.26 + i * 0.13, 0.835, -0.24)
    b.cyl(chrome, 0.018, 0.018, 0.4, w * 0.48, 1.1, 0.02, 8); b.geo(new THREE.SphereGeometry(0.05, 12, 10), red, w * 0.48, 1.32, 0.02); if (n % 2) stool(0, -0.72)
  } else if (k === 'roulette') {
    b.box(wood, w * 0.9, 0.62, d * 0.6, 0, 0.31, 0); b.box(wood, w, 0.14, d, 0, 0.8, 0); b.box(felt, w * 0.6, 0.02, d - 0.26, w * 0.17, 0.88, 0); b.geo(new THREE.CylinderGeometry(0.7, 0.62, 0.16, 40), wood, -w * 0.3, 0.92, 0); b.geo(new THREE.TorusGeometry(0.66, 0.045, 10, 44), gold, -w * 0.3, 1.0, 0, 0, Math.PI / 2)
    for (let i = 0; i < 37; i++) { const a = (i / 37) * 6.283; b.geo(new THREE.BoxGeometry(0.085, 0.015, 0.15), i === 0 ? felt : i % 2 ? red : dark, -w * 0.3 + Math.cos(a) * 0.52, 1.01, Math.sin(a) * 0.52, -a + Math.PI / 2) }
    b.geo(new THREE.ConeGeometry(0.3, 0.12, 28), wood, -w * 0.3, 1.04, 0); b.cyl(gold, 0.03, 0.03, 0.2, -w * 0.3, 1.12, 0, 12); for (let i = 0; i < 4; i++) b.box(gold, 0.22, 0.02, 0.03, -w * 0.3, 1.2, 0, i * 0.785)
    for (let i = 0; i < 12; i++) for (let j = 0; j < 3; j++) b.box((i + j) % 2 ? red : dark, 0.13, 0.008, 0.24, w * 0.17 - 0.93 + i * 0.165, 0.895, -0.38 + j * 0.3); for (let i = 0; i < 9; i++) b.cyl(M(hues[i % 6], 0.4), 0.035, 0.035, 0.03 + (i % 4) * 0.025, -0.2 + (i * 0.37) % 1.7, 0.91 + (i % 4) * 0.012, 0.5 - (i % 3) * 0.1, 14)
    for (const x of [-0.2, 0.7, 1.5]) stool(x, -d / 2 - 0.42)
  } else if (k === 'cardtable') {
    b.cyl(wood, 0.34, 0.24, 0.8, 0, 0.4, 0.1, 20); const half = (r: number, y: number, t: number, m: T.Material) => b.geo(new THREE.CylinderGeometry(r, r, t, 40, 1, false, Math.PI / 2, Math.PI), m, 0, y, 0.55, 0, 0, 0, [1, 1, 0.95])
    half(1.38, 0.84, 0.1, wood); half(1.24, 0.9, 0.03, felt); b.box(wood, 2.76, 0.1, 0.12, 0, 0.84, 0.58); b.box(gold, 0.5, 0.05, 0.16, 0, 0.93, 0.44)
    for (let i = 0; i < 5; i++) { const a = Math.PI * (0.16 + i * 0.17), x = Math.cos(a), z = -Math.sin(a); for (let c = 0; c < 2; c++) b.box(M(0xf8f5ec, 0.6), 0.1, 0.004, 0.14, x * 0.82 + c * 0.05, 0.92 + c * 0.004, 0.55 + z * 0.78, a - Math.PI / 2 + c * 0.2); b.cyl(M(hues[(i + n) % 6], 0.4), 0.035, 0.035, 0.09, x * 1.04, 0.955, 0.55 + z * 0.98, 14); stool(x * 1.75, 0.55 + z * 1.6) }
  } else if (k === 'bar') {
    b.box(wood, w, 0.98, d * 0.62, 0, 0.49, 0.05); b.box(M(0x1a1014, 0.12, 0.2), w + 0.14, 0.09, d * 0.9, 0, 1.03, 0); b.box(gold, w, 0.04, 0.04, 0, 0.22, -d * 0.42); for (let i = 0; i < 9; i++) b.box(gold, 0.03, 0.8, 0.02, -w / 2 + 0.5 + i * 1, 0.5, -d * 0.27); b.box(lamp, w - 0.2, 0.03, 0.03, 0, 0.95, -d * 0.3)
    for (let i = 0; i < 7; i++) stool(-w / 2 + 0.8 + i * 1.23, -d / 2 - 0.4); for (let i = 0; i < 8; i++) { b.cyl(glass, 0.03, 0.04, 0.13, -w / 2 + 0.6 + i * 1.1, 1.14, -0.2 + (i % 3) * 0.12, 12) }
  } else if (k === 'barwall') {
    b.box(wood, w, h, 0.12, 0, h / 2, d / 2 - 0.06); b.box(wood, w, 0.9, d, 0, 0.45, 0); for (let r = 0; r < 3; r++) { const y = 1.15 + r * 0.58; b.box(M(0x2a1410, 0.4), w - 0.2, 0.05, d * 0.7, 0, y, 0.06); b.box(lamp, w - 0.4, 0.02, 0.02, 0, y + 0.5, d / 2 - 0.16); for (let i = 0; i < 26; i++) { const x = -w / 2 + 0.35 + i * 0.332, m = M([0x7a3b12, 0x1d5b34, 0xb98b2d, 0x5b1620, 0xd6dfe4, 0x24406e][(i * 5 + r) % 6], 0.12, 0.1, 0.4), q2 = 0.24 + ((i * 7 + r) % 4) * 0.025; b.cyl(m, 0.05, 0.05, q2, x, y + 0.03 + q2 / 2, 0.02, 12); b.cyl(m, 0.045, 0.018, 0.07, x, y + 0.065 + q2, 0.02, 12); b.cyl(gold, 0.02, 0.02, 0.05, x, y + 0.12 + q2, 0.02, 10) } }
  }
}

export interface CasinoFx { group: T.Group; /** Laser zeichnen (nur wenn jemand nah ist) und Leuchtschrift */ tick: (now: number, dt: number, near: boolean) => void; gates: (door: boolean, vault: boolean) => void; grate: (open: boolean) => void; lock: (hits: number) => void }
/** Lasergang, Tresortür, Schacht, Hof mit Landeplatz und Leuchtschrift */
export function buildCasino(THREE: THREE, scene: T.Scene, p: Poi): CasinoFx {
  const group = new THREE.Group(); group.position.set(p.b.x, 0, p.b.z); scene.add(group)
  const S = (c: number, r = 0.7, m = 0, em = 0.18) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: em }), conc = S(0x6b7076, 0.85), floor = S(0x3b4046, 0.5, 0.2), steel = S(0x9aa1a8, 0.3, 0.85, 0.1), dark = S(0x1a1c20, 0.6, 0.3), gold = S(0xe0b040, 0.25, 0.9, 0.25), yel = S(0xe8b21e, 0.55), lampM = new THREE.MeshBasicMaterial({ color: 0xffe9c4 }), wine = S(0x5e1428, 0.7, 0, 0.22), FL = 0.28
  const b = new Batch(THREE), { hall, vault, gate, door } = CS, H = 7.6, h2 = 4.4
  // Trennwand: zum Saal hin weinrot mit Goldleisten, nach hinten Beton
  const seg = (u0: number, u1: number) => { b.box(wine, u1 - u0, H, 0.16, (u0 + u1) / 2, FL + H / 2, CS.v0 + 0.08); b.box(conc, u1 - u0, H, 0.44, (u0 + u1) / 2, FL + H / 2, CS.v0 + 0.38); for (const y of [0.25, 1.1, 5.2]) b.box(gold, u1 - u0, 0.06, 0.04, (u0 + u1) / 2, FL + y, CS.v0 - 0.01) }
  seg(-CS.W + 0.5, door[0]); seg(door[1], CS.W - 0.5); b.box(wine, door[1] - door[0], H - 3, 0.6, (door[0] + door[1]) / 2, FL + 3 + (H - 3) / 2, CS.v0 + 0.3)
  for (let u = -20; u < 27; u += 4.4) { b.box(lampM, 0.16, 0.42, 0.1, u, 3.1, CS.v0 - 0.08); b.box(gold, 0.24, 0.06, 0.16, u, 2.86, CS.v0 - 0.08); b.box(gold, 0.24, 0.06, 0.16, u, 3.34, CS.v0 - 0.08) }
  // Gang: Boden mit Warnstreifen, Decke, Wände, Schienen für die Laser
  const hm = (hall.u0 + hall.u1) / 2, hw = hall.u1 - hall.u0, vm = (hall.v0 + hall.v1) / 2, vd = hall.v1 - hall.v0
  b.box(floor, hw, 0.03, vd, hm, FL + 0.02, vm); b.box(conc, hw, h2, 0.5, hm, FL + h2 / 2, hall.v1 + 0.25); b.box(dark, hw, 0.15, vd, hm, FL + h2, vm)
  for (let i = 0; i < 60; i++) for (const v of [hall.v0 + 0.12, hall.v1 - 0.12]) b.box(i % 2 ? dark : yel, hw / 60, 0.012, 0.2, hall.u0 + (i + 0.5) * hw / 60, FL + 0.045, v)
  for (let u = -24; u < 7; u += 5) b.box(lampM, 1.6, 0.05, 0.16, u, FL + h2 - 0.1, vm)
  for (const q of LASERS) for (const v of [hall.v0 + 0.07, hall.v1 - 0.07]) { b.box(steel, 0.3, 3, 0.14, q.u, FL + 1.5, v); for (const y of [0.35, 0.95, 1.55, 2.15]) b.cyl(dark, 0.07, 0.07, 0.1, q.u, FL + y, v, 12, Math.PI / 2) }
  for (const y of [3.4, 3.7]) b.geo(new THREE.CylinderGeometry(0.07, 0.07, hw, 10), steel, hm, FL + y, hall.v1 - 0.16, 0, 0, Math.PI / 2)
  // Tresorraum: Wand mit Türöffnung, Decke, Licht
  const vw = vault.u1 - vault.u0, um = (vault.u0 + vault.u1) / 2, zm = (vault.v0 + vault.v1) / 2, vl = vault.v1 - vault.v0, gm = (gate[0] + gate[1]) / 2, gw = gate[1] - gate[0], dh = 3.4
  b.box(conc, 0.6, H, gate[0] - CS.v1, hall.u1 + 0.3, FL + H / 2, (CS.v1 + gate[0]) / 2); b.box(conc, 0.6, H, CS.D - 0.5 - gate[1], hall.u1 + 0.3, FL + H / 2, (gate[1] + CS.D - 0.5) / 2); b.box(conc, 0.6, H - dh, gw, hall.u1 + 0.3, FL + dh + (H - dh) / 2, gm)
  b.box(S(0x565b60, 0.35, 0.6), vw, 0.03, vl, um, FL + 0.02, zm); b.box(dark, vw, 0.15, vl, um, FL + h2, zm); for (const u of [13, 18, 23]) b.box(lampM, 0.35, 0.05, 11, u, FL + h2 - 0.1, zm)
  for (const s of [-1, 1]) b.box(steel, 0.9, dh, 0.28, hall.u1 + 0.3, FL + dh / 2, gm + s * (gw / 2 + 0.1)); b.box(steel, 0.9, 0.3, gw + 0.5, hall.u1 + 0.3, FL + dh + 0.1, gm)
  // Schloss mit Tastenfeld auf einem Pult neben der Tür
  b.box(dark, 0.4, 1.05, 0.5, hall.u1 - 0.3, FL + 0.52, gate[1] + 0.55); b.box(S(0x21d4c0, 0.3, 0, 1), 0.02, 0.2, 0.34, hall.u1 - 0.51, FL + 0.9, gate[1] + 0.55)
  // Hof: Landeplatz, Gitter, Müllcontainer, Rohre an der Rückwand
  const px = CASINO.pad.x - p.b.x, pz = CASINO.pad.z - p.b.z
  b.cyl(S(0x3f444a, 0.9, 0, 0.05), 7.4, 7.4, 0.08, px, 0.26, pz, 48); b.geo(new THREE.RingGeometry(6.3, 6.8, 56).rotateX(-Math.PI / 2), yel, px, 0.31, pz); for (const x of [-1.3, 1.3]) b.box(S(0xf2f2ee, 0.7), 0.6, 0.02, 4.4, px + x, 0.305, pz); b.box(S(0xf2f2ee, 0.7), 2.4, 0.02, 0.6, px, 0.305, pz)
  for (let i = 0; i < 12; i++) { const a = i * 0.5236; b.cyl(new THREE.MeshBasicMaterial({ color: i % 2 ? 0x6ee7a8 : 0xffd873 }), 0.12, 0.1, 0.12, px + Math.cos(a) * 7.1, 0.35, pz + Math.sin(a) * 7.1, 12) }
  b.box(S(0x2f5b3a, 0.7, 0.2, 0.05), 3.2, 1.5, 1.5, -14, 0.85, 22.2); b.box(dark, 3.3, 0.1, 1.6, -14, 1.65, 22.2, 0, 0.06); for (const x of [-21, -20.6, 6]) b.geo(new THREE.CylinderGeometry(0.09, 0.09, 7.4, 10), steel, x, 3.7, 20.12)
  { const [u, y] = ventWay()[0]; b.box(steel, 1.9, 0.12, 0.2, u, y + 0.85, 20.1); b.box(steel, 1.9, 0.12, 0.2, u, y - 0.85, 20.1); for (const s of [-1, 1]) b.box(steel, 0.12, 1.8, 0.2, u + s * 0.89, y, 20.1); b.box(dark, 1.68, 1.6, 0.03, u, y, 20.03) }
  b.geo(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 24, 1, true), steel, CS.vent.u, 1.1, hall.v1 - 0.05, 0, Math.PI / 2); b.geo(new THREE.CircleGeometry(0.74, 24), dark, CS.vent.u, 1.1, hall.v1 - 0.03, Math.PI)
  b.build(group); setShadow(group, false, true)
  // bewegliche Teile
  const dr = new THREE.Group(), dbt = new Batch(THREE); dr.position.set(door[0], FL, CS.v0 + 0.3); dbt.box(S(0x3a4048, 0.4, 0.6), door[1] - door[0], 3, 0.12, (door[1] - door[0]) / 2, 1.5, 0); dbt.box(S(0xd23b2a, 0.5), 1.9, 0.34, 0.02, 1.5, 2.1, -0.08); dbt.box(steel, 0.08, 0.3, 0.14, 2.7, 1.1, -0.1); dbt.build(dr); group.add(dr)
  const pv = new THREE.Group(), pb = new Batch(THREE); pv.position.set(hall.u1 - 0.05, FL, gate[1]); pb.box(steel, 0.55, dh - 0.06, gw - 0.06, 0.05, dh / 2, -gw / 2); pb.geo(new THREE.CylinderGeometry(1.4, 1.4, 0.14, 44), S(0xb9a05a, 0.25, 0.9), -0.28, dh / 2, -gw / 2, 0, 0, Math.PI / 2); pb.geo(new THREE.TorusGeometry(1.4, 0.07, 10, 44), gold, -0.34, dh / 2, -gw / 2, Math.PI / 2); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283; pb.geo(new THREE.SphereGeometry(0.06, 10, 8), gold, -0.37, dh / 2 + Math.sin(a) * 1.18, -gw / 2 + Math.cos(a) * 1.18) } pb.build(pv); group.add(pv)
  const wheel = new THREE.Group(), wb = new Batch(THREE); wheel.position.set(-0.55, dh / 2, -gw / 2); wb.geo(new THREE.TorusGeometry(0.5, 0.05, 10, 32), steel, 0, 0, 0, Math.PI / 2); for (let i = 0; i < 3; i++) wb.geo(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 8), steel, 0, 0, 0, 0, (i * Math.PI) / 3); wb.build(wheel); pv.add(wheel)
  const gr = new THREE.Group(), gb = new Batch(THREE); { const [u, y] = ventWay()[0]; gr.position.set(u - 0.85, y, 20.22); for (let i = 0; i < 9; i++) gb.box(steel, 1.7, 0.07, 0.05, 0.85, -0.72 + i * 0.18, 0, 0, 0.5); gb.build(gr) } group.add(gr)
  const dots = Array.from({ length: 4 }, (_, i) => { const o = new THREE.Mesh(new THREE.SphereGeometry(0.055, 12, 10), new THREE.MeshBasicMaterial({ color: 0x5b1620 })); o.position.set(hall.u1 - 0.52, FL + 1.12, gate[1] + 0.43 + i * 0.09); group.add(o); return o })
  // Laser: je Sperre vier Strahlen mit weichem Rand
  const core = new THREE.MeshBasicMaterial({ color: 0xff3b30, transparent: true, opacity: 0.95, depthWrite: false }), halo = new THREE.MeshBasicMaterial({ color: 0xff2015, transparent: true, opacity: 0.22, depthWrite: false, blending: THREE.AdditiveBlending }), geo = new THREE.CylinderGeometry(1, 1, 1, 8).rotateX(Math.PI / 2)
  const beams = LASERS.map((q) => { const o = new THREE.Group(); for (const y of [0.35, 0.95, 1.55, 2.15]) for (const [m, r] of [[core, 0.018], [halo, 0.075]] as const) { const l = new THREE.Mesh(geo, m); l.scale.set(r, r, 1); l.position.y = FL + y; o.add(l) } o.position.x = q.u; group.add(o); return o })
  // Leuchtschrift auf dem Dach mit laufenden Lampen
  const c = document.createElement('canvas'); c.width = 1024; c.height = 256; const g = c.getContext('2d'); if (g) { g.font = '900 210px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#ff2d55'; g.shadowBlur = 38; g.fillStyle = '#ffdf8a'; g.fillText('CASINO', 512, 138); g.fillText('CASINO', 512, 138) }
  const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const neonM = new THREE.MeshBasicMaterial({ map: tx, transparent: true, depthWrite: false }), neon = new THREE.Mesh(new THREE.PlaneGeometry(22, 5.5), neonM); neon.rotation.y = Math.PI; neon.position.set(4, 13.3, -18.6); group.add(neon)
  const fr = new Batch(THREE); for (const x of [-7, -1, 9, 15]) fr.box(dark, 0.2, 8, 0.2, x, 12.2, -18.2); for (const y of [10.6, 16]) fr.box(dark, 23.4, 0.16, 0.16, 4, y, -18.4); fr.build(group)
  const bulbs = new THREE.InstancedMesh(new THREE.SphereGeometry(0.15, 8, 6), new THREE.MeshBasicMaterial(), 64), m4 = new THREE.Matrix4(), on = new THREE.Color(0xfff0b8), off = new THREE.Color(0x6b4a12); for (let i = 0; i < 64; i++) { const t = i / 64 * 2 * (23.4 + 5.4), a = t < 23.4 ? [t, 0] : t < 28.8 ? [23.4, t - 23.4] : t < 52.2 ? [52.2 - t, 5.4] : [0, 57.6 - t]; m4.makeTranslation(4 - 11.7 + a[0], 10.6 + a[1], -18.52); bulbs.setMatrixAt(i, m4); bulbs.setColorAt(i, on) } group.add(bulbs)
  let dk = 0, vk = 0, dw = 0, vwant = 0, last = 0, gk = 0, gwant = 0
  return {
    group,
    tick(now, dt, near) {
      if (now - last > 160) { last = now; const f = Math.floor(now / 160); for (let i = 0; i < 64; i++) bulbs.setColorAt(i, (i + f) % 4 ? off : on); if (bulbs.instanceColor) bulbs.instanceColor.needsUpdate = true }
      const go = (a: number, w: number, s: number) => a + Math.max(-dt * s, Math.min(dt * s, w - a)); dk = go(dk, dw, 3); vk = go(vk, vwant, 0.5); gk = go(gk, gwant, 1.6)
      dr.rotation.y = 1.75 * dk; dr.rotation.x = -0.06 * dk; gr.rotation.y = -1.9 * gk; wheel.rotation.x = Math.min(1, vk / 0.35) * 5; { const k = Math.max(0, (vk - 0.35) / 0.65); pv.rotation.y = 1.9 * k * k * (3 - 2 * k) }
      const t = Date.now(); beams.forEach((o, i) => { const s = near ? laserSpan(i, t) : null; o.visible = !!s; if (s) { o.position.z = (s[0] + s[1]) / 2; o.scale.z = s[1] - s[0] } })
    },
    gates(d, v) { dw = d ? 1 : 0; vwant = v ? 1 : 0 },
    grate(o) { gwant = o ? 1 : 0 },
    lock(n) { dots.forEach((d, i) => (d.material as T.MeshBasicMaterial).color.set(i < n ? 0x35e08a : 0x5b1620)) },
  }
}
