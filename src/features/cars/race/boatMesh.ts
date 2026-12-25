import type * as T from 'three'
import { partKit } from './gfx/partKit'

type THREE = typeof T
type P3 = [number, number, number]
const lerp = (a: number, b: number, k: number) => a + (b - a) * k
/** Rumpfform: Länge, Breite, Bordhöhe hinten und am Bug, Kieltiefe, hintere Kante des Vordecks */
interface Hull { L: number; W: number; stern: number; bow: number; keel: number; deck: number }
const cache = new Map<string, T.Mesh[]>()

/** Boote: Bug zeigt nach +z (wie alle Fahrzeuge), Wasserlinie bei y ≈ 0. Echter V-Rumpf mit offenem Cockpit, je Art eigene Aufbauten. Gleiche Boote teilen sich die Geometrie. */
export function makeBoatModel(THREE: THREE, kind: string, color: string): T.Group {
  const g = new THREE.Group(), key = `${kind}|${color}`; let parts = cache.get(key)
  if (!parts) { parts = build(THREE, kind, color); cache.set(key, parts) }
  for (const p of parts) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = !(p.material as T.Material).transparent; m.receiveShadow = true; if ((p.material as T.Material).transparent) m.renderOrder = 3; g.add(m) }
  g.userData.boat = true
  return g
}

function build(THREE: THREE, kind: string, color: string): T.Mesh[] {
  const k = partKit(THREE), M = (c: number, rough: number, metal = 0, side: T.Side = THREE.FrontSide) => new THREE.MeshStandardMaterial({ color: c, roughness: rough, metalness: metal, side })
  const police = kind === 'policeboat', swat = kind === 'swatboat', army = kind === 'armyboat', rescue = kind === 'rescueboat', rib = police || swat, big = army || rescue
  const paint = new THREE.MeshPhysicalMaterial({ color: new THREE.Color(color), roughness: army || swat ? 0.75 : 0.28, metalness: 0.05, clearcoat: army || swat ? 0 : 1, clearcoatRoughness: 0.08, side: THREE.DoubleSide })
  const white = M(0xf4f6f7, 0.32, 0, THREE.DoubleSide), bottom = M(army || swat ? 0x15181a : rescue ? 0x7a1f14 : 0x1c2f45, 0.6, 0, THREE.DoubleSide), dark = M(0x17191d, 0.55, 0.15, THREE.DoubleSide), rubber = M(0x24272b, 0.9), steel = M(0xd3d8dc, 0.18, 0.95), grey = M(0x7f868d, 0.5, 0.4)
  const liner = army ? M(0x3c4530, 0.85, 0, THREE.DoubleSide) : swat ? M(0x2a2d31, 0.85, 0, THREE.DoubleSide) : M(0xdfe3e4, 0.55, 0, THREE.DoubleSide), teak = M(0xa8713c, 0.7), caulk = M(0x2a2018, 0.9), cushion = M(kind === 'boat' ? 0xf2eadb : army ? 0x2f3626 : 0x23272d, 0.75), piping = M(kind === 'boat' ? 0xc0392b : 0x11151a, 0.7)
  const glass = new THREE.MeshPhysicalMaterial({ color: 0x9cc4d8, roughness: 0.04, metalness: 0.1, transparent: true, opacity: 0.38, side: THREE.DoubleSide, depthWrite: false }), pane = M(0x0d1a24, 0.06, 0.6)
  const lamp = (c: number) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false })
  const H: Hull = big ? { L: 7.6, W: 2.8, stern: 0.72, bow: 1.12, keel: -0.5, deck: 1.35 } : { L: 6, W: 2.4, stern: 0.62, bow: 0.96, keel: -0.42, deck: 0.95 }
  const N = 26, zAt = (t: number) => -H.L / 2 + t * H.L, tAt = (z: number) => (z + H.L / 2) / H.L
  // Umriss: hinten fast voll, zum Bug in einer sauberen Kurve zusammen
  const beam = (t: number) => (H.W / 2) * (t < 0.5 ? lerp(0.93, 1, Math.sin((t / 0.5) * 1.57)) : Math.sqrt(Math.max(0, 1 - ((t - 0.5) / 0.5) ** 2.6))), sheer = (t: number) => lerp(H.stern, H.bow, t ** 1.8), chineY = (t: number) => lerp(-0.12, 0.42, Math.max(0, (t - 0.45) / 0.55) ** 1.7), chineX = (t: number) => beam(t) * lerp(0.9, 0.62, Math.max(0, (t - 0.35) / 0.65)), keelY = (t: number) => (t < 0.72 ? H.keel : lerp(H.keel, H.bow - 0.12, ((t - 0.72) / 0.28) ** 1.9)), rake = (t: number, y: number) => zAt(t) - Math.max(0, t - 0.7) * (sheer(t) - y) * 0.9
  /** Fläche zwischen zwei Linien */
  const skin = (m: T.Material, a: P3[], b: P3[]) => {
    const p: number[] = []; for (let i = 0; i < a.length - 1; i++) p.push(...a[i], ...b[i], ...a[i + 1], ...a[i + 1], ...b[i], ...b[i + 1])
    const o = new THREE.BufferGeometry(); o.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); o.computeVertexNormals()
    // weiche Rundung: Normalen gleicher Punkte mitteln
    const n = o.getAttribute('normal') as T.BufferAttribute, acc = new Map<string, number[]>(), kk = (i: number) => `${p[i * 3].toFixed(3)},${p[i * 3 + 1].toFixed(3)},${p[i * 3 + 2].toFixed(3)}`
    for (let i = 0; i < n.count; i++) { const q = acc.get(kk(i)) ?? [0, 0, 0]; q[0] += n.getX(i); q[1] += n.getY(i); q[2] += n.getZ(i); acc.set(kk(i), q) }
    for (let i = 0; i < n.count; i++) { const q = acc.get(kk(i))!, l = Math.hypot(q[0], q[1], q[2]) || 1; n.setXYZ(i, q[0] / l, q[1] / l, q[2] / l) }
    o.setAttribute('uv', new THREE.Float32BufferAttribute(new Float32Array((p.length / 3) * 2), 2)); k.put(m, o)
  }
  const ts = Array.from({ length: N + 1 }, (_, i) => i / N), line = (f: (t: number) => P3, l = ts) => l.map(f), inset = 0.17
  const cock = ts.filter((t) => zAt(t) < H.deck).concat(tAt(H.deck)), fore = [tAt(H.deck), ...ts.filter((t) => zAt(t) > H.deck)], floor = 0.08, inX = (t: number) => Math.max(0, beam(t) - inset)
  /** halbe Breite innen auf Bodenhöhe (nie durch den Rumpf) */
  const inFloor = (t: number) => Math.max(0.05, Math.min(inX(t) - 0.05, lerp(beam(t), chineX(t), Math.min(1, (sheer(t) - floor) / (sheer(t) - chineY(t)))) - 0.09)), V2 = (x: number, y: number) => new THREE.Vector2(x, y)
  for (const s of [-1, 1]) {
    const top = line((t) => [s * beam(t), sheer(t), zAt(t)]), mid = line((t) => { const y = lerp(sheer(t), chineY(t), 0.55); return [s * (lerp(beam(t), chineX(t), 0.45) + 0.02), y, rake(t, y)] }), low = line((t) => { const y = lerp(sheer(t), chineY(t), 0.72); return [s * (lerp(beam(t), chineX(t), 0.66) + 0.015), y, rake(t, y)] }), chine = line((t) => [s * chineX(t), chineY(t), rake(t, chineY(t))]), lip = line((t) => [s * Math.max(0, chineX(t) - 0.09), chineY(t) - 0.02, rake(t, chineY(t))]), keel = line((t) => [0, keelY(t), rake(t, keelY(t))])
    skin(paint, top, mid); skin(rib ? (police ? M(0x2f6fe0, 0.4) : dark) : army ? paint : white, mid, low); skin(paint, low, chine); skin(bottom, chine, lip); skin(bottom, lip, keel)
    // Kante, Bordwand innen, Scheuerleiste
    skin(rib ? rubber : army ? paint : white, top, line((t) => [s * inX(t), sheer(t) + 0.03, zAt(t) - (t > 0.98 ? 0.1 : 0)])); skin(liner, line((t) => [s * inX(t), sheer(t) + 0.03, zAt(t)], cock), line((t) => [s * inFloor(t), floor, zAt(t)], cock))
    const rail = ts.filter((t) => t < (rib ? 0.95 : 0.985)).filter((_, i) => i % 2 === 0).map((t): P3 => [s * (beam(t) + (rib ? 0.02 : 0.012)), sheer(t) - (rib ? 0.1 : 0.05), zAt(t)]); rail.push([0, sheer(1) - (rib ? 0.1 : 0.05), zAt(1) + 0.02]); k.tube(rib ? (swat ? rubber : dark) : army ? rubber : steel, rib ? 0.23 : 0.035, rail, 14)
    if (rib) { for (const t of [0.1, 0.3, 0.5, 0.68]) k.put(grey, new THREE.TorusGeometry(0.236, 0.012, 6, 22).translate(s * (beam(t) + 0.02), sheer(t) - 0.1, zAt(t))); k.put(rubber, new THREE.SphereGeometry(0.23, 16, 12).translate(s * (beam(0) + 0.02), sheer(0) - 0.1, zAt(0))); k.put(swat ? rubber : dark, new THREE.SphereGeometry(0.232, 18, 14).translate(0, sheer(1) - 0.1, zAt(1) + 0.02)) }
    // Vordeck, leicht gewölbt
    skin(rib || army ? liner : white, line((t) => [s * inX(t), sheer(t) + 0.03, zAt(t) - (t > 0.98 ? 0.1 : 0)], fore), line((t) => [s * inX(t) * 0.5, sheer(t) + 0.075, zAt(t) - (t > 0.98 ? 0.1 : 0)], fore)); skin(rib || army ? liner : white, line((t) => [s * inX(t) * 0.5, sheer(t) + 0.075, zAt(t) - (t > 0.98 ? 0.1 : 0)], fore), line((t) => [0, sheer(t) + 0.09, zAt(t) - (t > 0.98 ? 0.1 : 0)], fore))
    // Klampen und Positionslichter (rot links, grün rechts)
    for (const t of [0.08, 0.8]) { const x = s * (beam(t) - 0.085), y = sheer(t) + 0.06; k.rod(steel, 0.012, zAt(t) - 0.09, zAt(t) + 0.09, y, x, 8); k.box(steel, 0.02, 0.04, 0.05, x, y - 0.02, zAt(t)) }
    k.box(lamp(s > 0 ? 0xff2d2d : 0x2dff6a), 0.05, 0.05, 0.12, s * (beam(0.88) - 0.05), sheer(0.88) + 0.06, zAt(0.88))
  }
  { const t = tAt(H.deck), y1 = sheer(t) + 0.03, x = inX(t), b = inFloor(t); k.put(liner, new THREE.ExtrudeGeometry(new THREE.Shape([V2(-x, y1), V2(x, y1), V2(b, floor), V2(-b, floor)]), { depth: 0.04, bevelEnabled: false }).translate(0, 0, H.deck - 0.02)) }
  // Spiegel (Heckwand) und Boden, beim Sportboot mit Stabdeck
  { const x = chineX(0), sh = new THREE.Shape([new THREE.Vector2(-beam(0), sheer(0) + 0.03), new THREE.Vector2(beam(0), sheer(0) + 0.03), new THREE.Vector2(x, chineY(0)), new THREE.Vector2(0, H.keel), new THREE.Vector2(-x, chineY(0))]); k.put(paint, new THREE.ExtrudeGeometry(sh, { depth: 0.14, bevelEnabled: false }).translate(0, 0, -H.L / 2)) }
  { const w = inX(0.4) * 2 - 0.34, d = H.deck + H.L / 2 - 0.14, z = (H.deck - H.L / 2 + 0.14) / 2; k.put(kind === 'boat' ? teak : liner, new THREE.ExtrudeGeometry(new THREE.Shape([...cock.map((t) => V2(inFloor(t), -Math.max(zAt(t), -H.L / 2 + 0.14))), ...[...cock].reverse().map((t) => V2(-inFloor(t), -Math.max(zAt(t), -H.L / 2 + 0.14)))]), { depth: 0.05, bevelEnabled: false }).rotateX(-Math.PI / 2).translate(0, floor - 0.025, 0)); if (kind === 'boat') for (let x = -w / 2 + 0.12; x < w / 2; x += 0.12) k.box(caulk, 0.01, 0.004, d, x, floor + 0.027, z); else for (let i = 0; i < 16; i++) k.box(dark, w * 0.86, 0.006, 0.03, 0, floor + 0.028, z - d / 2 + 0.3 + i * ((d - 0.6) / 15)) }
  /** Polster mit runden Kanten */
  const pad = (m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number, rx = 0) => { const r = Math.min(h, d, w) * 0.28, sh = new THREE.Shape(), a = w / 2 - r, b = d / 2 - r; sh.moveTo(-a, -b - r); sh.lineTo(a, -b - r); sh.absarc(a, -b, r, -1.571, 0); sh.lineTo(a + r, b); sh.absarc(a, b, r, 0, 1.571); sh.lineTo(-a, b + r); sh.absarc(-a, b, r, 1.571, 3.142); sh.lineTo(-a - r, -b); sh.absarc(-a, -b, r, 3.142, 4.712); k.put(m, new THREE.ExtrudeGeometry(sh, { depth: Math.max(0.01, h - r), bevelEnabled: true, bevelSize: 0, bevelOffset: -r * 0.12, bevelThickness: r / 2, bevelSegments: 3, curveSegments: 6 }).translate(0, 0, -(h - r) / 2).rotateX(-Math.PI / 2 + rx).translate(x, y, z)) }
  const seat = (x: number, z: number, w = 0.6) => { k.disc(steel, 0.001, 0.001, x, 0.1, z, 6); k.put(steel, new THREE.CylinderGeometry(0.05, 0.09, 0.3, 16).translate(x, floor + 0.17, z)); pad(cushion, w, 0.15, 0.55, x, floor + 0.38, z); pad(cushion, w, 0.14, 0.6, x, floor + 0.72, z - 0.28, Math.PI / 2 - 0.14); k.box(piping, w * 0.86, 0.02, 0.02, x, floor + 0.47, z + 0.27) }
  /** Außenborder: Haube, Schaft, Antiventilationsplatte, Schraube */
  const motor = (x: number) => {
    const z = -H.L / 2 - 0.32, y = H.stern + 0.12; k.put(rescue || kind === 'boat' ? white : dark, new THREE.SphereGeometry(1, 24, 16).scale(0.2, 0.27, 0.32).translate(x, y + 0.14, z)); k.put(dark, new THREE.CylinderGeometry(0.19, 0.16, 0.16, 20).scale(1, 1, 1.45).translate(x, y - 0.1, z)); k.box(piping, 0.405, 0.035, 0.42, x, y + 0.1, z)
    k.slab(grey, [[z + 0.12, y - 0.16], [z - 0.12, y - 0.16], [z - 0.1, -0.5], [z + 0.06, -0.5]], 0.09, x, 0.015); k.box(grey, 0.26, 0.02, 0.4, x, -0.28, z - 0.06); k.put(grey, new THREE.SphereGeometry(1, 16, 12).scale(0.055, 0.055, 0.2).translate(x, -0.47, z)); k.box(dark, 0.2, 0.34, 0.12, x, H.stern - 0.1, -H.L / 2 - 0.06)
    for (let i = 0; i < 3; i++) k.put(steel, new THREE.SphereGeometry(1, 12, 8).scale(0.045, 0.1, 0.012).translate(0, 0.09, 0).rotateY(0.5).rotateZ(i * 2.094).translate(x, -0.47, z - 0.21))
  }
  for (const x of big || rib ? [-0.36, 0.36] : [0]) motor(x)
  /** Lenkrad und Instrumente */
  const helm = (x: number, y: number, z: number) => { k.put(rubber, new THREE.TorusGeometry(0.17, 0.018, 10, 28).rotateX(-0.45).translate(x, y, z)); for (const a of [0, 2.094, 4.189]) k.put(steel, new THREE.BoxGeometry(0.16, 0.022, 0.01).translate(0.08, 0, 0).rotateZ(a + 1.571).rotateX(-0.45).translate(x, y, z)); k.put(dark, new THREE.CylinderGeometry(0.035, 0.035, 0.12, 14).rotateX(1.12).translate(x, y - 0.02, z + 0.06)); k.box(lamp(0x5fd0ff), 0.2, 0.09, 0.005, x + 0.3, y + 0.06, z + 0.13, -0.4); for (const q of [-0.08, 0.04]) k.put(dark, new THREE.CylinderGeometry(0.045, 0.045, 0.02, 18).rotateX(1.1).translate(x + q, y + 0.15, z + 0.14)); k.box(steel, 0.02, 0.14, 0.02, x - 0.3, y, z + 0.06, 0.3); k.put(piping, new THREE.SphereGeometry(0.03, 12, 8).translate(x - 0.3, y + 0.07, z + 0.03)) }
  /** Bugreling aus Rohr */
  const bowRail = (h: number, from = 0.62) => { const l = [0, 1, 2, 3, 4].map((i) => lerp(from, 0.95, i / 4)), P = (t: number, s: number, y: number): P3 => [s * Math.max(0.05, beam(t) - 0.1), sheer(t) + y, zAt(t)]; for (const s of [-1, 1]) { k.tube(steel, 0.016, [P(from - 0.05, s, 0.04), ...l.map((t) => P(t, s, h)), [0, sheer(0.97) + h, zAt(0.975)]], 10); for (const t of l) k.tube(steel, 0.012, [P(t, s, 0.03), P(t, s, h)], 8) } }
  /** Schrift auf der Bordwand */
  const text = (txt: string, w: number, h: number, fg: string, x: number, y: number, z: number, ry: number) => {
    const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); const q = c.getContext('2d'); if (q) { q.fillStyle = fg; q.font = `900 ${Math.round(c.height * 0.82)}px Arial`; q.textAlign = 'center'; q.textBaseline = 'middle'; q.fillText(txt, 256, c.height * 0.54, 500) }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; k.put(new THREE.MeshStandardMaterial({ map: tx, transparent: true, alphaTest: 0.35, roughness: 0.5 }), new THREE.PlaneGeometry(w, h).rotateY(ry).translate(x, y, z))
  }
  /** Steuerhaus mit schrägen Scheiben */
  const cabin = (m: T.Material, roofM: T.Material, w: number, z0: number, z1: number, h: number) => {
    const y0 = floor, yw = floor + h * 0.52, y1 = floor + h
    k.slab(m, [[z0, y0], [z0, yw], [z1, yw], [z1 + 0.12, y0]], w, 0, 0.03); k.slab(pane, [[z0 + 0.06, yw - 0.02], [z0 + 0.1, y1 - 0.02], [z1 - 0.34, y1 - 0.02], [z1 - 0.04, yw - 0.02]], w - 0.07, 0, 0.02)
    for (const s of [-1, 1]) { k.tube(m, 0.04, [[s * (w / 2 - 0.03), yw, z1 - 0.02], [s * (w / 2 - 0.05), y1, z1 - 0.34]], 8); k.tube(m, 0.045, [[s * (w / 2 - 0.03), yw, z0 + 0.05], [s * (w / 2 - 0.05), y1, z0 + 0.09]], 8); k.tube(m, 0.032, [[s * (w / 2 - 0.02), yw, (z0 + z1) / 2], [s * (w / 2 - 0.04), y1, (z0 + z1) / 2 - 0.08]], 8) }
    k.tube(m, 0.03, [[0, yw, z1 + 0.01], [0, y1, z1 - 0.32]], 8); k.slab(roofM, [[z0 - 0.12, y1 - 0.03], [z0 - 0.12, y1 + 0.05], [z1 - 0.32, y1 + 0.09], [z1 - 0.1, y1 + 0.02], [z1 - 0.14, y1 - 0.03]], w + 0.12, 0, 0.025); return y1 + 0.07
  }
  const mast = (y: number, z: number, m: T.Material) => { for (const s of [-1, 1]) k.tube(m, 0.03, [[s * 0.55, y - 0.02, z - 0.1], [s * 0.45, y + 0.5, z - 0.02], [0, y + 0.56, z]], 10); k.put(white, new THREE.CylinderGeometry(0.2, 0.22, 0.14, 24).translate(0, y + 0.66, z)); k.tube(white, 0.008, [[0.5, y, z - 0.1], [0.62, y + 1.7, z - 0.4]], 6); k.tube(white, 0.006, [[-0.5, y, z - 0.1], [-0.58, y + 1.3, z - 0.3]], 6) }
  const beacon = (y: number, z: number, a: number, b: number) => { k.box(dark, 1.3, 0.06, 0.26, 0, y + 0.02, z); for (const [x, c] of [[-0.42, a], [0.42, b]] as const) k.put(lamp(c), new THREE.CapsuleGeometry(0.085, 0.3, 6, 14).rotateZ(Math.PI / 2).translate(x, y + 0.11, z)); k.box(grey, 0.24, 0.1, 0.2, 0, y + 0.1, z) }
  const side = (t: number, y: number) => lerp(beam(t), chineX(t), (sheer(t) - y) / (sheer(t) - chineY(t)))
  if (kind === 'boat') {
    // Sportboot: geschwungene Scheibe, zwei Sitze, Heckbank, Sonnenliege am Bug, gestreiftes Verdeck, Badeleiter
    const wz = H.deck + 0.12, wy = sheer(tAt(wz)) + 0.02, arc = Array.from({ length: 13 }, (_, i) => -1.15 + (i / 12) * 2.3), lo = arc.map((a): P3 => [Math.sin(a) * 1.02, wy + (1 - Math.cos(a)) * -0.02, wz - 0.62 + Math.cos(a) * 0.72]), hi = arc.map((a): P3 => [Math.sin(a) * 0.96, wy + 0.42, wz - 0.92 + Math.cos(a) * 0.7]); skin(glass, lo, hi); k.tube(steel, 0.016, hi, 8); k.tube(dark, 0.02, lo, 8); for (const i of [0, 4, 8, 12]) k.tube(steel, 0.011, [lo[i], hi[i]], 8)
    k.slab(white, [[H.deck - 0.02, floor], [H.deck - 0.02, wy], [H.deck - 0.2, wy - 0.02], [H.deck - 0.34, wy - 0.2], [H.deck - 0.2, floor]], 0.85, 0.48, 0.03); helm(0.48, wy - 0.12, H.deck - 0.36)
    seat(0.48, -0.15); seat(-0.48, -0.15); pad(cushion, 1.7, 0.2, 0.62, 0, floor + 0.36, -2.2); pad(cushion, 1.7, 0.13, 0.48, 0, floor + 0.68, -2.5, Math.PI / 2 - 0.1); k.box(white, 1.72, 0.3, 0.6, 0, floor + 0.15, -2.2); for (const x of [-0.42, 0.42]) k.box(piping, 0.015, 0.02, 0.6, x, floor + 0.47, -2.2)
    for (const s of [-1, 1]) pad(cushion, 0.62, 0.09, 1.05, s * 0.33, sheer(0.78) + 0.12, H.deck + 0.92); bowRail(0.24, 0.72)
    const posts: Array<[number, number]> = [[0.05, -1.25], [-0.85, -1.25], [-2.1, -1.25]]; for (const [z, b] of posts) for (const s of [-1, 1]) k.tube(steel, 0.016, [[s * 1.04, sheer(tAt(b)) + 0.05, b], [s * 0.98, 1.95, z]], 8); for (const [z] of posts) k.tube(steel, 0.016, [[-0.98, 1.95, z], [-0.5, 2.03, z], [0.5, 2.03, z], [0.98, 1.95, z]], 8)
    const cloth = [M(0xf6c445, 0.85, 0, THREE.DoubleSide), M(0xfbf7ee, 0.85, 0, THREE.DoubleSide)], X = [-1, -0.72, -0.44, -0.15, 0.15, 0.44, 0.72, 1]; for (let i = 0; i < 7; i++) { const e = (x: number, z: number): P3 => [x * 1.02, 2.06 - x * x * 0.1 - Math.sin(((z + 2.15) / 2.25) * 6.283) ** 2 * 0.025, z], zz = Array.from({ length: 13 }, (_, j) => -2.15 + (j / 12) * 2.25); skin(cloth[i % 2], zz.map((z) => e(X[i], z)), zz.map((z) => e(X[i + 1], z))) }
    for (const s of [-1, 1]) for (const t of [0.25, 0.5]) { k.put(white, new THREE.CapsuleGeometry(0.085, 0.3, 6, 14).translate(s * (beam(t) + 0.1), sheer(t) - 0.34, zAt(t))); k.tube(caulk, 0.007, [[s * (beam(t) + 0.08), sheer(t) - 0.1, zAt(t)], [s * (beam(t) - 0.05), sheer(t) + 0.05, zAt(t)]], 6) }
    k.box(teak, 0.7, 0.04, 0.4, -0.7, 0.22, -H.L / 2 - 0.18); for (const x of [-0.92, -0.62]) k.tube(steel, 0.013, [[x, 0.24, -H.L / 2 - 0.36], [x, -0.42, -H.L / 2 - 0.4]], 8); for (const y of [-0.05, -0.32]) k.box(steel, 0.3, 0.02, 0.05, -0.77, y, -H.L / 2 - 0.39)
  } else if (rib) {
    const y = cabin(police ? white : dark, police ? white : dark, 1.5, -1.5, 0.55, 1.62); helm(0.3, floor + 0.95, 0.25); beacon(y, -0.35, 0x2f7bff, police ? 0x2f7bff : 0xff3030); mast(y, -1.2, police ? white : dark)
    for (const s of [-1, 1]) { k.box(police ? M(0x1747a8, 0.4) : grey, 0.012, 0.16, 1.7, s * 0.757, floor + 0.62, -0.55); text(police ? 'POLIZEI' : 'SWAT', police ? 1.3 : 1.1, 0.26, '#ffffff', s * 0.772, floor + 0.36, -0.55, (s * Math.PI) / 2) }
    for (const x of [-0.45, 0.45]) { pad(cushion, 0.4, 0.14, 0.7, x, floor + 0.5, -2.15); k.box(dark, 0.3, 0.42, 0.6, x, floor + 0.21, -2.15); k.tube(steel, 0.016, [[x - 0.17, floor + 0.4, -2.52], [x - 0.17, floor + 0.95, -2.55], [x + 0.17, floor + 0.95, -2.55], [x + 0.17, floor + 0.4, -2.52]], 8) }
    k.put(grey, new THREE.CylinderGeometry(0.06, 0.08, 0.16, 16).translate(0, sheer(0.85) + 0.14, zAt(0.85))); k.put(lamp(0xfff3cf), new THREE.CylinderGeometry(0.09, 0.09, 0.03, 20).rotateX(1.571).translate(0.4, y + 0.14, 0.12)); k.put(dark, new THREE.CylinderGeometry(0.1, 0.07, 0.14, 20).rotateX(1.571).translate(0.4, y + 0.14, 0.04)); if (swat) for (const s of [-1, 1]) k.box(rubber, 0.03, 0.5, 0.9, s * 0.78, floor + 1.2, -0.7)
  } else if (army) {
    // Flecktarn-Platten, niedriger Steuerstand, Bug-Geschütz mit Schild, Munitionskisten, Netzrolle
    const c1 = M(0x2c3322, 0.9), c2 = M(0x6b6a45, 0.9), rnd = (i: number) => { const v = Math.sin(i * 57.3) * 43758.5; return v - Math.floor(v) }; for (const s of [-1, 1]) for (let i = 0; i < 16; i++) { const t = 0.04 + rnd(i + s) * 0.72, y = lerp(0.12, sheer(t) - 0.14, rnd(i * 3 + s)); k.put(i % 2 ? c1 : c2, new THREE.CircleGeometry(1, 9).scale(0.2 + rnd(i + 9) * 0.34, 0.09 + rnd(i + 5) * 0.1, 1).rotateY((s * Math.PI) / 2).translate(s * (side(t, y) + 0.045), y, zAt(t))) }
    const y = cabin(paint, paint, 1.8, -1.9, 0.35, 1.5); helm(0.4, floor + 0.9, 0.1); mast(y, -1.5, dark); k.put(lamp(0xfff0c0), new THREE.CylinderGeometry(0.1, 0.1, 0.03, 20).rotateX(1.571).translate(-0.6, y + 0.14, 0.02)); k.put(dark, new THREE.CylinderGeometry(0.11, 0.08, 0.16, 20).rotateX(1.571).translate(-0.6, y + 0.14, -0.07))
    const gz = 2.0, gy = sheer(tAt(gz)) + 0.08; k.put(dark, new THREE.CylinderGeometry(0.16, 0.24, 0.1, 24).translate(0, gy, gz)); k.put(dark, new THREE.CylinderGeometry(0.05, 0.07, 0.5, 16).translate(0, gy + 0.28, gz)); k.box(dark, 0.14, 0.17, 0.6, 0, gy + 0.6, gz - 0.02); k.rod(grey, 0.035, gz + 0.25, gz + 1.0, gy + 0.62); k.rod(dark, 0.022, gz + 0.95, gz + 1.35, gy + 0.62); for (let i = 0; i < 7; i++) k.rod(dark, 0.042, gz + 0.32 + i * 0.09, gz + 0.35 + i * 0.09, gy + 0.62); for (const s of [-1, 1]) k.put(paint, new THREE.BoxGeometry(0.4, 0.6, 0.03).rotateY(-s * 0.3).translate(s * 0.3, gy + 0.62, gz + 0.2)); k.box(M(0x4b5230, 0.8), 0.2, 0.2, 0.3, -0.2, gy + 0.55, gz - 0.02); for (const s of [-1, 1]) k.tube(dark, 0.014, [[s * 0.05, gy + 0.6, gz - 0.3], [s * 0.1, gy + 0.6, gz - 0.42], [s * 0.1, gy + 0.72, gz - 0.44]], 8)
    for (const [x, z] of [[-0.8, -2.6], [-0.8, -3.1], [0.8, -2.7]] as const) { k.box(M(0x4b5230, 0.85), 0.5, 0.3, 0.4, x, floor + 0.17, z); k.box(dark, 0.52, 0.03, 0.05, x, floor + 0.26, z); k.box(steel, 0.05, 0.06, 0.01, x, floor + 0.24, z + 0.205) } k.put(M(0x59603a, 1), new THREE.CylinderGeometry(0.16, 0.16, 1.3, 16).rotateZ(1.571).translate(0, y + 0.13, -0.75)); for (const x of [-0.4, 0.4]) k.put(dark, new THREE.TorusGeometry(0.165, 0.012, 6, 20).rotateY(1.571).translate(x, y + 0.13, -0.75)); for (const s of [-1, 1]) text('WM 04', 0.9, 0.24, '#d8d6b8', s * (side(0.48, 0.52) + 0.07), 0.52, zAt(0.48), (s * Math.PI) / 2)
  } else {
    // Seewache: Kajütboot in Rot-Weiß, Bergeplattform, Rettungsringe, Suchscheinwerfer
    const orange = M(0xff6a13, 0.5), y = cabin(white, orange, 1.9, -1.9, 0.75, 1.75); helm(0.4, floor + 1, 0.4); beacon(y, -0.4, 0x2f7bff, 0x2f7bff); mast(y, -1.5, white); bowRail(0.42)
    for (const s of [-1, 1]) { const rx = s * 0.985; k.put(orange, new THREE.TorusGeometry(0.27, 0.075, 12, 30).rotateY(1.571).translate(rx, floor + 0.55, -1.45)); for (let i = 0; i < 4; i++) k.put(white, new THREE.TorusGeometry(0.27, 0.079, 12, 5, 0.32).rotateZ(i * 1.571 + 0.6).rotateY(1.571).translate(rx, floor + 0.55, -1.45)); k.box(orange, 0.012, 0.14, 1.6, s * 0.957, floor + 0.3, -0.1); text('SEEWACHE', 1.45, 0.22, '#b3200f', s * 0.965, floor + 0.62, -0.15, (s * Math.PI) / 2); text('RETTUNG', 1.3, 0.24, '#ffffff', s * (side(0.4, 0.66) + 0.05), 0.66, zAt(0.42), (s * Math.PI) / 2) }
    k.box(orange, 1.5, 0.12, 0.7, 0, floor + 0.35, -2.7); k.box(white, 1.4, 0.3, 0.6, 0, floor + 0.15, -2.7); for (const s of [-1, 1]) k.tube(steel, 0.018, [[s * 1.05, H.stern, -3.6], [s * 1.05, H.stern + 0.65, -3.5], [s * 1.05, H.stern + 0.65, -2.4], [s * 1.05, H.stern, -2.3]], 8); k.put(lamp(0xfff3cf), new THREE.CylinderGeometry(0.12, 0.12, 0.03, 20).rotateX(1.571).translate(0.55, y + 0.16, 0.3)); k.put(dark, new THREE.CylinderGeometry(0.13, 0.09, 0.18, 20).rotateX(1.571).translate(0.55, y + 0.16, 0.2))
  }
  const tmp = new THREE.Group(); return [...k.flush(tmp).values()]
}
