import type * as T from 'three'
import { Batch } from './gfx/meshKit'
type THREE = typeof T

/** Rumpf aus Ringen: [z, halbe Breite, halbe Höhe, Höhenversatz] von hinten nach vorn */
function fuselage(THREE: THREE, rings: ReadonlyArray<readonly [number, number, number, number]>, seg = 28, pow = 2): T.BufferGeometry {
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  rings.forEach(([z, w, h, y], k) => { for (let i = 0; i <= seg; i++) { const a = (i / seg) * Math.PI * 2, c = Math.cos(a), s = Math.sin(a); pos.push(Math.sign(c) * Math.pow(Math.abs(c), 2 / pow) * w, y + Math.sign(s) * Math.pow(Math.abs(s), 2 / pow) * h, z); uv.push(i / seg, k / (rings.length - 1)) } })
  const n = seg + 1
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < seg; i++) { const a = k * n + i; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** Tragfläche mit Profil: Wurzel und Spitze je [x, y, z der Vorderkante, Tiefe, Dicke] */
function wing(THREE: THREE, a: readonly [number, number, number, number, number], b: readonly [number, number, number, number, number], n = 6): T.BufferGeometry {
  const prof: Array<[number, number]> = [[0, 0], [0.06, 0.42], [0.25, 0.95], [0.5, 0.8], [0.8, 0.3], [1, 0], [0.8, -0.18], [0.5, -0.42], [0.25, -0.5], [0.06, -0.3]], m = prof.length, pos: number[] = [], idx: number[] = []
  for (let k = 0; k <= n; k++) { const t = k / n, L = (i: 0 | 1 | 2 | 3 | 4) => a[i] + (b[i] - a[i]) * t; for (const [u, v] of prof) pos.push(L(0), L(1) + v * L(4), L(2) - u * L(3)) }
  const flip = b[0] < a[0]
  for (let k = 0; k < n; k++) for (let i = 0; i < m; i++) { const p = k * m + i, q = k * m + ((i + 1) % m); if (flip) idx.push(p, q, p + m, q, q + m, p + m); else idx.push(p, p + m, q, q, p + m, q + m) }
  for (let i = 1; i < m - 1; i++) { const o = n * m; if (flip) idx.push(o, o + i, o + i + 1); else idx.push(o, o + i + 1, o + i) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const f = g.toNonIndexed(); f.computeVertexNormals(); return f
}
/** Fahrwerksbein mit Rädern (Drehpunkt oben): Gruppe, die eingeklappt werden kann */
function gearLeg(THREE: THREE, len: number, r: number, twin: boolean, mats: { steel: T.Material; tyre: T.Material }): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE)
  b.cyl(mats.steel, 0.09 * r * 2, 0.07 * r * 2, len - r, 0, -(len - r) / 2, 0, 10)
  for (const s of twin ? [-1, 1] : [0]) { b.cyl(mats.tyre, r, r, r * 0.55, s * r * 0.62, -len + r, 0, 20, 0, Math.PI / 2); b.cyl(mats.steel, r * 0.5, r * 0.5, r * 0.6, s * r * 0.62, -len + r, 0, 12, 0, Math.PI / 2) }
  b.box(mats.steel, 0.07, len * 0.7, 0.07, 0, -len * 0.4, 0.25, 0, 0.35)
  b.build(g); return g
}

/** Kampfjet (eigener Entwurf): Länge 14 m, Nase bei +z, Rumpfmitte bei y = 0, Räder bei y = −1,75. userData: gear (Beine), burner (Nachbrenner). */
export function makeJet(THREE: THREE): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE)
  const grey = new THREE.MeshStandardMaterial({ color: 0x7f8a93, roughness: 0.48, metalness: 0.35 }), dark = new THREE.MeshStandardMaterial({ color: 0x4d565e, roughness: 0.55, metalness: 0.35 }), black = new THREE.MeshStandardMaterial({ color: 0x15171a, roughness: 0.7 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x8f9499, roughness: 0.3, metalness: 0.9 }), burnt = new THREE.MeshStandardMaterial({ color: 0x3a332e, roughness: 0.42, metalness: 0.85 }), glass = new THREE.MeshPhysicalMaterial({ color: 0x3b3320, roughness: 0.03, metalness: 0.6, transparent: true, opacity: 0.72, clearcoat: 1 }), tyre = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9 })
  b.geo(fuselage(THREE, [[-5.6, 1.15, 0.5, 0], [-4.5, 1.25, 0.6, 0], [-2.5, 1.2, 0.68, 0], [-0.5, 1.1, 0.72, 0], [1.2, 0.88, 0.74, 0.02], [2.6, 0.66, 0.7, 0.02], [4.2, 0.52, 0.56, -0.02], [5.6, 0.36, 0.38, -0.06], [6.8, 0.17, 0.18, -0.1], [7.4, 0.02, 0.02, -0.12]], 32, 2.5), grey)
  b.geo(fuselage(THREE, [[6.3, 0.255, 0.27, -0.09], [6.9, 0.15, 0.16, -0.1], [7.42, 0.02, 0.02, -0.12]]), dark); b.cyl(steel, 0.02, 0.012, 1.1, 0, -0.12, 7.9, 8, Math.PI / 2)
  // Rücken und Kabinenrahmen
  b.geo(fuselage(THREE, [[-4.6, 0.1, 0.05, 0.55], [-2.4, 0.42, 0.3, 0.62], [0, 0.45, 0.42, 0.62], [1.35, 0.42, 0.46, 0.6], [1.5, 0.36, 0.3, 0.6]]), grey)
  for (const s of [-1, 1]) {
    // Lufteinlässe, Vorflügel-Kante, Tragflächen, Höhen- und Seitenleitwerk
    b.box(grey, 0.62, 0.74, 3.4, s * 1.08, -0.18, 0.4); b.box(black, 0.5, 0.6, 0.06, s * 1.08, -0.18, 2.11)
    b.geo(wing(THREE, [s * 0.6, 0.1, 3.3, 3.4, 0.08], [s * 1.35, 0.1, 0.9, 1.2, 0.05]), grey)
    b.geo(wing(THREE, [s * 1.1, 0.02, 1.0, 4.6, 0.15], [s * 5.0, -0.06, -2.05, 1.35, 0.05]), grey); b.box(dark, 0.09, 0.09, 2.6, s * 5.05, -0.06, -2.4)
    b.box(dark, 2.2, 0.03, 0.5, s * 2.6, -0.02, -3.32, s * 0.03)
    b.geo(wing(THREE, [s * 1.2, -0.05, -4.1, 2.1, 0.08], [s * 3.1, -0.1, -5.25, 0.95, 0.03]), grey)
    const fin = wing(THREE, [0, 0, 0, 2.5, 0.09], [2.35, 0, -1.55, 1.05, 0.03]); fin.rotateZ(Math.PI / 2 - 0.0); b.geo(fin, grey, s * 1.02, 0.4, -3.2, 0, 0, -s * 0.3)
    // Triebwerksdüsen mit Lamellen
    b.cyl(burnt, 0.5, 0.58, 1.1, s * 0.58, 0, -6.0, 20, Math.PI / 2); b.cyl(black, 0.4, 0.4, 0.1, s * 0.58, 0, -6.52, 20, Math.PI / 2)
    // Lenkflugkörper mit Leitflossen
    for (const x of [2.5, 3.8]) { b.cyl(steel, 0.075, 0.075, 2.4, s * x, -0.42, -1.4, 10, Math.PI / 2); b.cyl(dark, 0.075, 0.01, 0.35, s * x, -0.42, -0.03, 10, Math.PI / 2); b.box(grey, 0.05, 0.3, 0.9, s * x, -0.2, -1.5); for (const r of [0.78, -0.78]) b.box(dark, 0.42, 0.02, 0.26, s * x, -0.42, -2.45, 0, 0, r) }
  }
  b.build(g)
  const cp = new THREE.Mesh(fuselage(THREE, [[1.25, 0.36, 0.3, 0.66], [1.9, 0.4, 0.52, 0.66], [2.8, 0.36, 0.5, 0.6], [3.7, 0.24, 0.26, 0.46], [4.2, 0.05, 0.04, 0.38]]), glass); g.add(cp)
  const seat = new Batch(THREE); seat.box(black, 0.42, 0.75, 0.16, 0, 0.72, 1.95, 0, -0.2); seat.geo(new THREE.SphereGeometry(0.15, 14, 10), steel, 0, 1.0, 2.15); seat.box(black, 0.45, 0.2, 0.3, 0, 0.62, 3.1); seat.build(g)
  finishPlane(THREE, g, [[0, 3.6, 1.6, 0.24, true], [-1.15, -1.3, 1.6, 0.36, false], [1.15, -1.3, 1.6, 0.36, false]], -0.15, { steel, tyre }, [[-0.58, 0, -6.6, 0.4], [0.58, 0, -6.6, 0.4]])
  g.userData.lights = lights(THREE, g, 5.08, -2.6, -0.06)
  return g
}

/** Passagierflugzeug: 38 m, zwei Triebwerke unter den Tragflächen, Winglets. Räder bei y = −3,9. */
export function makeAirliner(THREE: THREE): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE)
  const white = new THREE.MeshPhysicalMaterial({ color: 0xeceeed, roughness: 0.32, metalness: 0.1, clearcoat: 0.5 }), blue = new THREE.MeshPhysicalMaterial({ color: 0x173f86, roughness: 0.32, metalness: 0.15, clearcoat: 0.5 }), alu = new THREE.MeshStandardMaterial({ color: 0xa9aeb2, roughness: 0.38, metalness: 0.75 }), dark = new THREE.MeshStandardMaterial({ color: 0x15181c, roughness: 0.25, metalness: 0.5 }), tyre = new THREE.MeshStandardMaterial({ color: 0x17181b, roughness: 0.9 })
  b.geo(fuselage(THREE, [[-19.6, 0.12, 0.16, 1.15], [-17, 0.75, 0.85, 0.85], [-13, 1.55, 1.65, 0.38], [-9, 2.0, 2.0, 0.05], [-6, 2.05, 2.05, 0], [12, 2.05, 2.05, 0], [15, 1.9, 1.88, -0.08], [17, 1.42, 1.4, -0.26], [18.2, 0.8, 0.8, -0.44], [18.8, 0.05, 0.05, -0.5]], 36), white)
  for (const s of [-1, 1]) {
    for (let i = 0; i < 34; i++) { const z = 12.6 - i * 0.66; if (Math.abs(z - 1.2) > 0.5) b.box(dark, 0.05, 0.42, 0.28, s * 2.02, 0.45, z, 0, 0, s * -0.2) }
    for (const z of [13.6, -11.2]) b.box(alu, 0.05, 1.85, 0.95, s * (z > 0 ? 2.0 : 1.78), 0.1, z)
    b.box(blue, 0.05, 0.16, 26, s * 2.055, -0.2, 0)
    b.geo(wing(THREE, [s * 1.6, -1.2, 4.6, 7.2, 0.55], [s * 17, 0.25, -4.6, 1.7, 0.12], 10), alu); b.geo(wing(THREE, [s * 17, 0.25, -4.7, 1.6, 0.1], [s * 17.5, 2.1, -5.9, 0.7, 0.04]), blue)
    b.geo(wing(THREE, [s * 0.5, 1.1, -14.6, 3.2, 0.2], [s * 6.4, 1.6, -17.7, 1.3, 0.06]), alu)
    // Triebwerk mit Fan
    b.geo(fuselage(THREE, [[-1.6, 0.55, 0.55, 0], [-0.6, 0.95, 0.95, 0], [1.2, 1.18, 1.18, 0], [2.3, 1.08, 1.08, 0]]), white, s * 6, -2.0, 2.2); b.cyl(alu, 1.1, 1.06, 0.22, s * 6, -2.0, 4.55, 28, Math.PI / 2); b.cyl(dark, 1.0, 1.0, 0.1, s * 6, -2.0, 4.3, 24, Math.PI / 2); b.cyl(alu, 0.3, 0.02, 0.6, s * 6, -2.0, 4.6, 14, Math.PI / 2); b.cyl(dark, 0.5, 0.25, 0.9, s * 6, -2.0, 0.3, 14, -Math.PI / 2)
    b.box(alu, 0.25, 0.9, 3, s * 6, -1.0, 1.4)
  }
  const fin = wing(THREE, [0, 0, 0, 5.4, 0.3], [6.4, 0, -4.2, 2.1, 0.1], 8); fin.rotateZ(Math.PI / 2); b.geo(fin, blue, 0, 1.6, -12.6)
  // Cockpitscheiben
  for (const s of [-1, 1]) { b.box(dark, 0.78, 0.46, 0.05, s * 0.42, 0.72, 16.55, s * 0.32, -0.75); b.box(dark, 0.05, 0.44, 0.72, s * 1.36, 0.58, 15.95, s * -0.42, 0, s * 0.35) }
  b.build(g)
  finishPlane(THREE, g, [[0, 13.4, 3.2, 0.5, true], [-2.6, -1.6, 2.9, 0.66, true], [2.6, -1.6, 2.9, 0.66, true]], -0.7, { steel: alu, tyre }, [])
  // Hauptfahrwerk sitzt an der Tragfläche, das Bugrad am Rumpf
  g.userData.lights = lights(THREE, g, 17.2, -4.8, 0.3)
  g.userData.len = 38
  return g
}
function finishPlane(THREE: THREE, g: T.Group, legs: Array<[number, number, number, number, boolean]>, y: number, mats: { steel: T.Material; tyre: T.Material }, burners: Array<[number, number, number, number]>): void {
  g.userData.gear = legs.map(([x, z, len, r, twin]) => { const l = gearLeg(THREE, len, r, twin, mats); l.position.set(x, y, z); g.add(l); return l })
  g.userData.burner = burners.map(([x, by, z, r]) => {
    const m = new THREE.Mesh(new THREE.ConeGeometry(r, 5, 16, 1, true).rotateX(-Math.PI / 2).translate(0, 0, -2.5), new THREE.MeshBasicMaterial({ color: 0x9cc4ff, transparent: true, opacity: 0.7, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide }))
    m.position.set(x, by, z); m.visible = false; g.add(m); return m
  })
}
/** Positionslichter: links rot, rechts grün, dazu weißer Blitz am Heck */
function lights(THREE: THREE, g: T.Group, x: number, z: number, y: number): T.Mesh[] {
  return ([[x, 0xff2020], [-x, 0x20ff50], [0, 0xffffff]] as const).map(([lx, c], i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(0.09, 8, 6), new THREE.MeshBasicMaterial({ color: c })); m.position.set(lx, i === 2 ? y + 0.9 : y, z); g.add(m); return m })
}
/** Pro Bild: Fahrwerk ein-/ausfahren, Nachbrenner, Blitzlicht */
export function animatePlane(g: T.Object3D, gear: number, thr: number, t: number): void {
  const legs = g.userData.gear as T.Group[] | undefined, bu = g.userData.burner as T.Mesh[] | undefined, li = g.userData.lights as T.Mesh[] | undefined
  legs?.forEach((l) => { l.rotation.x = (1 - gear) * -1.75; l.visible = gear > 0.04 })
  bu?.forEach((m, i) => { const k = Math.max(0, thr - 0.35) / 0.65; m.visible = k > 0.02; m.scale.set(1, 1, k * (0.85 + 0.15 * Math.sin(t * 60 + i * 2))); (m.material as T.MeshBasicMaterial).opacity = 0.35 + 0.4 * k })
  if (li) li[2].visible = t % 1.2 < 0.08
}
