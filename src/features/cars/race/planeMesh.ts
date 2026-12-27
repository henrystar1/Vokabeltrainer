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

/** Flache Kanten statt weicher Rundung (Tarnkappen-Look) */
const facet = (g: T.BufferGeometry): T.BufferGeometry => { const f = g.index ? g.toNonIndexed() : g; f.computeVertexNormals(); return f }
/** Kampfjet „Nachtfalke“ (eigener Entwurf): kantiger Rumpf, Vorflügel, gepfeilte Tragflächen, schräge Leitwerke, goldene Haube.
 *  Länge 14 m, Nase bei +z, Rumpfmitte bei y = 0, Räder bei y = −1,75. userData: gear, burner, lights, leg, pilot und open(k, Seite) für Haube und Leiter. */
/** Aufhängepunkte der vier Lenkflugkörper (außen zuerst) */
export const JET_SLOTS: ReadonlyArray<readonly [number, number, number]> = [[3.55, -0.42, -1.5], [-3.55, -0.42, -1.5], [2.45, -0.42, -1.5], [-2.45, -0.42, -1.5]]
export function makeJet(THREE: THREE): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), std = (color: number, roughness: number, metalness: number, o: T.MeshStandardMaterialParameters = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o })
  const skin = std(0x343b44, 0.42, 0.55), panel = std(0x20252c, 0.5, 0.5), edge = std(0x5b6672, 0.4, 0.6), black = std(0x0b0d10, 0.8, 0.1), accent = std(0xff6a1a, 0.4, 0.2, { emissive: 0xff4a08, emissiveIntensity: 0.12 }), cyan = std(0x67e8f9, 0.3, 0.1, { emissive: 0x22d3ee, emissiveIntensity: 1.6 })
  const steel = std(0x8f9499, 0.3, 0.9), burnt = std(0x4a3b32, 0.35, 0.9), tyre = std(0x17181b, 0.9, 0), hot = std(0x2a0f06, 0.6, 0.2, { emissive: 0xff5a14, emissiveIntensity: 0.15 }), glass = new THREE.MeshPhysicalMaterial({ color: 0xb9812a, roughness: 0.04, metalness: 0.75, transparent: true, opacity: 0.55, clearcoat: 1, side: THREE.DoubleSide })
  const hull = (rings: ReadonlyArray<readonly [number, number, number, number]>, m: T.Material, x = 0) => b.geo(facet(fuselage(THREE, rings, 16, 1.5)), m, x)
  // Rumpf mit scharfer Seitenkante, vorn schmal, in der Mitte breit; oben offen gelassen wird nichts: Die Wanne sitzt im Rücken
  hull([[-5.7, 1.35, 0.4, 0.02], [-4.2, 1.62, 0.62, 0], [-1.6, 1.72, 0.76, 0], [0.6, 1.5, 0.78, 0], [1.6, 1.12, 0.72, 0], [2.4, 0.92, 0.6, -0.08], [3.9, 0.8, 0.5, -0.12], [5.2, 0.6, 0.4, -0.12], [6.5, 0.32, 0.22, -0.16], [7.5, 0.02, 0.02, -0.2]], skin)
  hull([[6.35, 0.37, 0.26, -0.155], [6.9, 0.22, 0.16, -0.175], [7.55, 0.02, 0.02, -0.2]], panel)
  // Rücken hinter dem Cockpit, läuft flach nach hinten aus
  hull([[-5.0, 0.12, 0.05, 0.42], [-3, 0.5, 0.24, 0.6], [-0.6, 0.62, 0.46, 0.66], [1.2, 0.56, 0.56, 0.62], [1.55, 0.5, 0.5, 0.6]], skin)
  b.box(accent, 0.07, 0.03, 2.6, 0, 1.1, -0.4, 0, 0.03); b.box(panel, 0.5, 0.05, 1.1, 0, 0.93, -2.1, 0, -0.1)
  for (const s of [-1, 1]) {
    // Cockpitrand
    b.box(panel, 0.07, 0.16, 2.6, s * 0.47, 0.47, 2.75, s * -0.06, 0.09)
    // schräge Lufteinlässe mit Leuchtkante
    const duct = new THREE.CylinderGeometry(0.62, 0.72, 3.6, 4, 1).rotateY(Math.PI / 4).rotateX(Math.PI / 2); b.geo(facet(duct), panel, s * 1.28, -0.16, 0.15, 0, 0, s * 0.32, [1, 0.86, 1])
    b.box(black, 0.74, 0.62, 0.05, s * 1.28, -0.16, 1.96, 0, 0, s * 0.32); b.box(edge, 0.9, 0.06, 0.16, s * 1.2, 0.27, 2.0, 0, 0, s * 0.32)
    // Vorflügel, Tragflächen mit heller Vorderkante, Spitzen in Orange
    b.geo(facet(wing(THREE, [s * 0.7, 0.12, 3.5, 1.5, 0.07], [s * 2.35, 0.24, 2.15, 0.5, 0.03])), edge)
    b.geo(facet(wing(THREE, [s * 1.35, 0.02, 1.7, 5.7, 0.17], [s * 4.75, -0.1, -2.5, 1.35, 0.05])), skin); b.geo(facet(wing(THREE, [s * 1.4, 0.05, 1.82, 0.32, 0.1], [s * 4.75, -0.08, -2.42, 0.2, 0.05])), edge)
    b.geo(facet(wing(THREE, [s * 4.3, -0.075, -1.93, 2.0, 0.07], [s * 5.08, -0.12, -3.1, 0.85, 0.03])), accent)
    b.box(panel, 1.7, 0.03, 0.6, s * 2.5, -0.02, -3.75, s * 0.06); b.box(cyan, 0.05, 0.035, 1.5, s * 1.5, 0.3, 0.3, s * -0.08)
    // Kreis-Zeichen auf der Fläche: zwei eigene Winkel
    for (const k of [0, 0.42]) for (const e of [-1, 1]) b.box(edge, 0.55, 0.012, 0.11, s * 3.1 + e * 0.19, 0.125 - k * 0.03, -1.7 - k, e * 0.7)
    // breite, nach außen gekippte Leitwerke
    const fin = wing(THREE, [0, 0, 0, 2.7, 0.1], [2.15, 0, -1.7, 1.05, 0.03]); fin.rotateZ(Math.PI / 2); b.geo(facet(fin), skin, s * 1.28, 0.32, -2.9, 0, 0, -s * 0.55)
    const tip = wing(THREE, [1.72, 0, -1.36, 1.38, 0.05], [2.18, 0, -1.72, 1.06, 0.035]); tip.rotateZ(Math.PI / 2); b.geo(facet(tip), accent, s * 1.28, 0.32, -2.9, 0, 0, -s * 0.55)
    b.geo(facet(wing(THREE, [s * 1.4, -0.08, -4.2, 1.9, 0.07], [s * 3.0, -0.2, -5.35, 0.85, 0.03])), panel)
    // Düsen: Lamellenkranz, gezackter Rand, glühender Kern
    b.cyl(burnt, 0.52, 0.62, 1.0, s * 0.66, 0.02, -6.05, 14, Math.PI / 2); b.cyl(hot, 0.42, 0.42, 0.06, s * 0.66, 0.02, -6.55, 14, Math.PI / 2)
    for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.geo(new THREE.ConeGeometry(0.13, 0.42, 3).rotateX(-Math.PI / 2), i % 2 ? steel : burnt, s * 0.66 + Math.cos(a) * 0.5, 0.02 + Math.sin(a) * 0.5, -6.7) }
    // Halter der Lenkflugkörper unter den Flächen; die Flugkörper selbst sind eigene Teile und fallen beim Abschuss herunter
    for (const x of [2.45, 3.55]) b.box(panel, 0.06, 0.32, 0.9, s * x, -0.2, -1.6)
  }
  // Cockpit: Schleudersitz, Konsole mit drei Schirmen, Blickfeldanzeige, Knüppel
  b.box(black, 0.86, 0.04, 2.3, 0, 0.36, 2.75); b.box(panel, 0.46, 0.14, 0.5, 0, 0.42, 2.3); b.box(panel, 0.48, 0.8, 0.14, 0, 0.8, 2.0, 0, -0.18); b.box(black, 0.34, 0.24, 0.16, 0, 1.12, 1.96, 0, -0.18); for (const s of [-1, 1]) { b.box(accent, 0.05, 0.62, 0.03, s * 0.12, 0.82, 2.09, 0, -0.18); b.box(edge, 0.05, 0.86, 0.05, s * 0.2, 0.86, 1.9, 0, -0.18) }
  b.box(black, 0.8, 0.3, 0.34, 0, 0.52, 3.34); for (const x of [-0.25, 0, 0.25]) b.box(cyan, 0.2, 0.15, 0.02, x, 0.58, 3.16, 0, -0.2); b.box(edge, 0.03, 0.2, 0.03, 0, 0.5, 2.72)
  b.build(g)
  const mg = new THREE.Group(), mb = new Batch(THREE); mb.cyl(edge, 0.085, 0.085, 2.3, 0, 0, 0, 8, Math.PI / 2); mb.cyl(accent, 0.085, 0.01, 0.4, 0, 0, 1.35, 8, Math.PI / 2); for (const r of [0.78, -0.78]) mb.box(panel, 0.46, 0.02, 0.3, 0, 0, -1, 0, 0, r); mb.build(mg)
  const slots = JET_SLOTS.map((q) => { const m = mg.clone(); m.position.set(...q); g.add(m); return m }); g.userData.missiles = slots
  // Pilot (nur im Flug): Helm mit Visier und Schultern
  const pilot = new THREE.Group(), pb = new Batch(THREE); pb.box(panel, 0.44, 0.42, 0.26, 0, 0.72, 2.24); pb.geo(new THREE.SphereGeometry(0.16, 16, 12), edge, 0, 1.06, 2.28); pb.geo(new THREE.SphereGeometry(0.135, 14, 10), glass, 0, 1.05, 2.335); pb.box(accent, 0.05, 0.02, 0.28, 0, 1.215, 2.28); pb.build(pilot); pilot.visible = false; g.add(pilot); g.userData.pilot = pilot
  // Haube: klappt hinten auf
  const hood = new THREE.Group(), hb = new Batch(THREE), HY = 0.6, HZ = 1.5
  hb.geo(fuselage(THREE, [[0, 0.49, 0.62, 0], [0.55, 0.5, 0.7, 0], [1.2, 0.46, 0.64, -0.03], [1.9, 0.36, 0.42, -0.08], [2.65, 0.1, 0.06, -0.2]], 20), glass)
  for (const [z, r] of [[0.02, 0.62], [1.2, 0.62]] as const) hb.geo(new THREE.TorusGeometry(r, 0.035, 6, 16, Math.PI), panel, 0, z ? -0.03 : 0, z, 0, 0, 0, [z ? 0.76 : 0.8, z ? 1.04 : 1.02, 1])
  hb.build(hood); hood.position.set(0, HY, HZ); g.add(hood); g.userData.hood = hood
  // Einstiegsleiter: fährt seitlich aus dem Rumpf
  const lad = new THREE.Group(), lb = new Batch(THREE); for (const z of [-0.2, 0.2]) lb.box(steel, 0.05, 2.15, 0.05, 0, -1.07, z); for (let i = 0; i < 6; i++) lb.box(accent, 0.07, 0.045, 0.4, 0, -0.18 - i * 0.36, 0); lb.build(lad); lad.visible = false; g.add(lad)
  g.userData.open = (k: number, side: 1 | -1 = 1) => {
    hood.rotation.x = -0.95 * k; lad.visible = k > 0.03; lad.position.set(side * 0.86, 0.36, 2.75); lad.rotation.z = side * 0.17; lad.scale.set(1, Math.max(0.05, Math.min(1, k * 1.6)), 1)
  }
  g.userData.leg = 1.75; g.userData.hot = hot
  finishPlane(THREE, g, [[0, 4.0, 1.6, 0.24, true], [-1.25, -1.5, 1.6, 0.36, false], [1.25, -1.5, 1.6, 0.36, false]], -0.15, { steel, tyre }, [[-0.66, 0.02, -6.6, 0.44], [0.66, 0.02, -6.6, 0.44]])
  g.userData.lights = lights(THREE, g, 5.05, -3.4, -0.1)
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
  const pi = g.userData.pilot as T.Object3D | undefined; if (pi) pi.visible = true
  const ho = g.userData.hot as T.MeshStandardMaterial | undefined; if (ho) ho.emissiveIntensity = 0.3 + thr * 1.4
  if (li) li[2].visible = t % 1.2 < 0.08
}
