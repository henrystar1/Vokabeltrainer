import type * as T from 'three'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch } from './gfx/meshKit'
type THREE = typeof import('three')

/** Motoren der Autos: Daten für die Anzeige und das Modell unter der Haube. `zyl`/`winkel`: 0° = Reihe, 90° je Bank = Boxer */
export interface Motor { name: string; text: string; ps: number; liter: number; zyl: number; winkel: number; /** Turbolader */ turbo: number; note: number; farbe: number; art?: 'diesel' | 'kristall' | 'bohrer' | 'alt' | 'gold' }
export const MOTOREN: Record<string, Motor> = {
  oldtimer: { name: 'Reihenvierer von früher', text: 'Mit Vergaser und viel Messing. Langsam, aber er läuft seit 60 Jahren.', ps: 54, liter: 1.6, zyl: 4, winkel: 0, turbo: 0, note: 1, farbe: 0x3f6b4f, art: 'alt' },
  kleinwagen: { name: 'Dreizylinder', text: 'Klein, leicht und sparsam.', ps: 75, liter: 1, zyl: 3, winkel: 0, turbo: 0, note: 2, farbe: 0x1f2328 },
  bus: { name: 'Reihensechser Diesel', text: 'Sehr viel Kraft von unten, aber gemütlich.', ps: 320, liter: 7.7, zyl: 6, winkel: 0, turbo: 1, note: 3, farbe: 0x3a5f8a, art: 'diesel' },
  pickup: { name: 'Diesel-Vierzylinder', text: 'Ein Arbeitstier, das auch schwere Anhänger zieht.', ps: 190, liter: 2.5, zyl: 4, winkel: 0, turbo: 1, note: 4, farbe: 0x2a2e33, art: 'diesel' },
  kombi: { name: 'Vierzylinder Turbo', text: 'Ruhig und zuverlässig für lange Strecken.', ps: 150, liter: 1.5, zyl: 4, winkel: 0, turbo: 1, note: 4, farbe: 0x1f2328 },
  limousine: { name: 'Vierzylinder Turbo', text: 'Leise im Alltag, flott beim Überholen.', ps: 184, liter: 2, zyl: 4, winkel: 0, turbo: 1, note: 4, farbe: 0x23272c },
  suv: { name: 'V6', text: 'Sechs Zylinder für das große Auto.', ps: 245, liter: 3, zyl: 6, winkel: 30, turbo: 1, note: 5, farbe: 0x2b2f35 },
  cabrio: { name: 'Reihensechser', text: 'Läuft seidenweich und klingt offen am besten.', ps: 265, liter: 3, zyl: 6, winkel: 0, turbo: 0, note: 6, farbe: 0x7a1f24 },
  buggy: { name: 'Vierzylinder-Boxer', text: 'Liegt hinten im Freien, ganz ohne Haube.', ps: 120, liter: 1.8, zyl: 4, winkel: 85, turbo: 0, note: 4, farbe: 0x8d949b },
  muscle: { name: 'V8 Big Block', text: 'Sieben Liter Hubraum und ein tiefes Blubbern.', ps: 450, liter: 7, zyl: 8, winkel: 44, turbo: 0, note: 7, farbe: 0xd2571e },
  monstertruck: { name: 'V8 mit Kompressor', text: 'Gebaut, um über andere Autos zu fahren.', ps: 1500, liter: 8.8, zyl: 8, winkel: 44, turbo: 1, note: 8, farbe: 0x2fae4a },
  rallye: { name: 'Vierzylinder Rallye-Turbo', text: 'Kleiner Motor mit sehr großem Turbolader.', ps: 380, liter: 2, zyl: 4, winkel: 0, turbo: 1, note: 7, farbe: 0xc8202b },
  sportwagen: { name: 'V6 Biturbo', text: 'Zwei Turbolader, schon ab wenig Gas voll da.', ps: 480, liter: 3, zyl: 6, winkel: 44, turbo: 2, note: 7, farbe: 0xb3181f },
  roadster: { name: 'V8 Hochdrehzahl', text: 'Dreht bis 8500 Umdrehungen.', ps: 560, liter: 4.5, zyl: 8, winkel: 44, turbo: 0, note: 8, farbe: 0xc81e1e },
  gt: { name: 'V8 Biturbo', text: 'Die Lader sitzen heiß zwischen den Zylindern.', ps: 585, liter: 4, zyl: 8, winkel: 44, turbo: 2, note: 8, farbe: 0xb08a2e },
  supercar: { name: 'V10', text: 'Ganz ohne Turbo, dafür mit Rennwagen-Klang.', ps: 640, liter: 5.2, zyl: 10, winkel: 44, turbo: 0, note: 9, farbe: 0x1d2126 },
  hypercar: { name: 'W16 mit vier Turbos', text: 'Sechzehn Zylinder, mehr passt nicht hinein.', ps: 1500, liter: 8, zyl: 16, winkel: 44, turbo: 4, note: 9, farbe: 0x1c2b4a },
  rennwagen: { name: 'V6 Renn-Turbo', text: 'Winzig und extrem stark. Hält genau ein paar Rennen.', ps: 1000, liter: 1.6, zyl: 6, winkel: 44, turbo: 1, note: 9, farbe: 0xa7adb3 },
  zweihundert: { name: 'V12', text: 'Der Jubiläumsmotor zum 200. Update.', ps: 820, liter: 6.5, zyl: 12, winkel: 32, turbo: 0, note: 9, farbe: 0x7c1fb0 },
  zweigold: { name: 'V12 mit Goldauflage', text: 'Echtes Gold als Hitzeschutz, von Hand poliert.', ps: 900, liter: 6.5, zyl: 12, winkel: 32, turbo: 0, note: 10, farbe: 0xe0a526, art: 'gold' },
  kristall: { name: 'Kristall-Antrieb', text: 'Fünf Kristalle statt Zylinder. Niemand weiß genau, warum er läuft.', ps: 1600, liter: 0, zyl: 0, winkel: 0, turbo: 0, note: 10, farbe: 0x7c5cff, art: 'kristall' },
  bohrfix: { name: 'Zweiliter-Diesel mit Schlagbohrwerk', text: 'Auf dem Papier 150 PS. Auf der linken Spur merkt man davon nichts.', ps: 150, liter: 2, zyl: 4, winkel: 0, turbo: 2, note: 9, farbe: 0xd0141c, art: 'bohrer' },
  swat: { name: 'V8 Diesel, gepanzert', text: 'Schiebt sechs Tonnen auf über 300 km/h.', ps: 900, liter: 6.7, zyl: 8, winkel: 44, turbo: 2, note: 8, farbe: 0x30363c, art: 'diesel' },
  polizei: { name: 'V6 Biturbo für Streifen', text: 'Verstärkt für Verfolgungsjagden.', ps: 360, liter: 3, zyl: 6, winkel: 44, turbo: 2, note: 6, farbe: 0x1747a6 },
  ambulance: { name: 'V6 Diesel', text: 'Springt immer an, auch nachts um drei.', ps: 258, liter: 3, zyl: 6, winkel: 36, turbo: 1, note: 5, farbe: 0x2b2f35, art: 'diesel' },
  firetruck: { name: 'Reihensechser Diesel', text: 'Treibt auch die Löschpumpe an.', ps: 420, liter: 10.5, zyl: 6, winkel: 0, turbo: 1, note: 5, farbe: 0xb5161b, art: 'diesel' },
  servicewagen: { name: 'Diesel-Vierzylinder', text: 'Steht meistens am Straßenrand und hilft anderen.', ps: 190, liter: 2.5, zyl: 4, winkel: 0, turbo: 1, note: 4, farbe: 0xd9960f, art: 'diesel' },
  lkw: { name: 'Reihensechser Diesel', text: 'Dreizehn Liter für vierzig Tonnen.', ps: 510, liter: 12.8, zyl: 6, winkel: 0, turbo: 1, note: 5, farbe: 0x2f6db5, art: 'diesel' },
  armycar: { name: 'V8 Diesel', text: 'Läuft mit fast allem, was brennt.', ps: 400, liter: 6.5, zyl: 8, winkel: 44, turbo: 1, note: 6, farbe: 0x4b5a3a, art: 'diesel' },
  eigen: { name: 'V8 Eigenbau', text: 'Ein Einzelstück, so wie das ganze Auto.', ps: 500, liter: 5, zyl: 8, winkel: 44, turbo: 1, note: 7, farbe: 0x1f6f8b },
}
/** Motor zu einer Fahrzeugart; selbst gebaute Autos haben einen Eigenbau */
export const motorVon = (kind: string): Motor => MOTOREN[kind] ?? MOTOREN.eigen
/** PS mit Tuning (Motorstufe 0 …) */
export const psMit = (m: Motor, stufe: number): number => Math.round(m.ps * (1 + 0.08 * Math.max(0, stufe)))

const S = (THREE: THREE, c: number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
let stoff: Record<'guss' | 'alu' | 'plast' | 'chrom' | 'gummi' | 'weiss' | 'messing' | 'blau' | 'rot' | 'rost', T.MeshStandardMaterial> | null = null
export const motorStoffe = (THREE: THREE) => (stoff ??= { guss: S(THREE, 0x6a6f75, 0.62, 0.55), alu: S(THREE, 0xb4bac0, 0.38, 0.75), plast: S(THREE, 0x24272b, 0.5, 0.15), chrom: S(THREE, 0xe2e6ea, 0.14, 0.95), gummi: S(THREE, 0x101113, 0.85, 0), weiss: S(THREE, 0xdfe5e6, 0.45, 0), messing: S(THREE, 0xb98a3a, 0.35, 0.8), blau: S(THREE, 0x1d5fd0, 0.4, 0.1), rot: S(THREE, 0xc81e1e, 0.4, 0.1), rost: S(THREE, 0x8a6a55, 0.6, 0.6) })
type P3 = [number, number, number]
const rohr = (THREE: THREE, l: P3[], r: number, e = 8) => new THREE.TubeGeometry(new THREE.CatmullRomCurve3(l.map((p) => new THREE.Vector3(...p))), l.length * 6, r, e)

/** Motor auf dem Boden (y = 0), Riemen vorn (+z). `dreht` sind Teile, die sich um z drehen. */
export function baueMotor(THREE: THREE, m: Motor): { g: T.Group; dreht: T.Object3D[]; /** Schriftzug oben */ text: T.Object3D | null } {
  let text: T.Object3D | null = null
  const g = new THREE.Group(), b = new Batch(THREE), M = motorStoffe(THREE), dreht: T.Object3D[] = [], deckel = new THREE.MeshStandardMaterial({ color: m.farbe, roughness: m.art === 'gold' ? 0.18 : 0.32, metalness: m.art === 'gold' ? 0.95 : 0.35 })
  const rb = (mt: T.Material, w: number, h: number, t: number, x: number, y: number, z: number, r = 0.02, rz = 0) => b.geo(new RoundedBoxGeometry(w, h, t, 2, Math.min(r, w / 2.1, h / 2.1, t / 2.1)), mt, x, y, z, 0, 0, rz)
  if (m.art === 'kristall') {
    // Glasröhre mit fünf leuchtenden Kristallen, Ringe und Energieleitungen
    const glas = new THREE.MeshStandardMaterial({ color: 0xcfd8ff, transparent: true, opacity: 0.22, roughness: 0.04, metalness: 0.2, side: THREE.DoubleSide, depthWrite: false }); rb(M.plast, 0.62, 0.16, 0.84, 0, 0.08, 0, 0.05); rb(M.chrom, 0.52, 0.03, 0.76, 0, 0.17, 0, 0.01)
    for (const z of [-0.4, 0.4]) b.cyl(M.chrom, 0.2, 0.2, 0.06, 0, 0.38, z, 32, Math.PI / 2)
    b.build(g); const r = new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.17, 0.76, 32, 1, true).rotateX(Math.PI / 2), glas); r.position.y = 0.38; g.add(r)
    ;[0xff3b5c, 0x3b82ff, 0x22e58a, 0xffb52e, 0xb45cff].forEach((c, i) => { const mt = new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 1.1, roughness: 0.15, flatShading: true }), k = new THREE.Mesh(new THREE.OctahedronGeometry(0.085).scale(1, 1.35, 1), mt), z = -0.28 + i * 0.14; k.position.set(0, 0.38, z); g.add(k); dreht.push(k); const ring = new THREE.Mesh(new THREE.TorusGeometry(0.185, 0.011, 8, 36), mt); ring.position.set(0, 0.38, z); g.add(ring); for (const s of [-1, 1]) g.add(new THREE.Mesh(rohr(THREE, [[s * 0.18, 0.36, z], [s * 0.26, 0.34, z], [s * 0.29, 0.16, z]], 0.014), mt)) })
    return { g, dreht, text }
  }
  const reihe = m.winkel === 0, n = m.zyl, w16 = n > 12, je = reihe ? n : n / (w16 ? 4 : 2), ab = Math.min(0.13, 0.82 / je), L = je * ab + 0.08, a = (m.winkel * Math.PI) / 180, zs = Array.from({ length: je }, (_, i) => (i - (je - 1) / 2) * ab), alt = m.art === 'alt', gold = m.art === 'gold', rohrM = gold ? deckel : m.note > 6 ? M.chrom : M.rost
  // Ölwanne, Block
  rb(M.guss, 0.3, 0.13, L * 0.94, 0, 0.07, 0, 0.04); rb(alt ? deckel : M.guss, 0.36, 0.24, L, 0, 0.24, 0, 0.03); for (let i = 0; i <= je; i++) b.box(M.guss, 0.385, 0.2, 0.016, 0, 0.24, -L / 2 + (L * i) / je)
  if (reihe) {
    rb(alt ? deckel : M.alu, 0.3, 0.14, L * 0.99, 0, 0.42, 0, 0.02); rb(alt ? M.messing : deckel, 0.22, 0.085, L * 0.96, 0, 0.52, 0, 0.035)
    for (const z of zs) { b.cyl(M.plast, 0.026, 0.026, 0.05, 0, 0.57, z, 12); b.geo(rohr(THREE, alt ? [[0.02, 0.58, z], [0.14, 0.56, z * 0.7], [0.2, 0.42, z * 0.4]] : [[0.13, 0.42, z], [0.25, 0.47, z], [0.27, 0.36, z]], alt ? 0.008 : 0.03), alt ? M.gummi : M.alu); b.geo(rohr(THREE, [[-0.14, 0.4, z], [-0.24, 0.37, z], [-0.27, 0.24, z * 0.7], [-0.25, 0.1, z * 0.3]], 0.024), rohrM) }
    if (alt) { b.cyl(M.messing, 0.05, 0.06, 0.16, 0.26, 0.44, 0, 20); b.cyl(M.plast, 0.11, 0.11, 0.07, 0.26, 0.56, 0, 28); b.cyl(M.chrom, 0.112, 0.112, 0.014, 0.26, 0.6, 0, 28) } else rb(M.plast, 0.1, 0.12, L * 0.9, 0.29, 0.31, 0, 0.045)
    if (!alt && m.art !== 'bohrer') { rb(deckel, 0.25, 0.05, L * 0.84, 0, 0.605, 0, 0.022); for (const q of [-1, 1]) rb(M.plast, 0.02, 0.054, L * 0.8, q * 0.1, 0.606, 0, 0.008) }
  } else for (const s of [-1, 1]) for (const q of w16 ? [0, 1] : [0]) {
    const A = w16 ? a * (q ? 1.35 : 0.55) : a, c = Math.cos(A), d = Math.sin(A) * s, P = (r: number, t: number): [number, number] => [d * r + c * t * s, 0.26 + c * r - Math.abs(d) * t]
    const [kx, ky] = P(0.2, 0), [dx, dy] = P(0.315, 0); rb(M.alu, 0.2, 0.15, L * 0.98, kx, ky, 0, 0.02, -A * s); rb(deckel, 0.16, 0.08, L * 0.95, dx, dy, 0, 0.034, -A * s)
    for (const z of zs) { const [x, y] = P(0.365, 0); b.cyl(M.plast, 0.02, 0.02, 0.03, x, y, z, 10, 0, -A * s); if (!q || !w16) { const [ix, iy] = P(0.24, -0.09); b.geo(rohr(THREE, [[ix, iy, z], [ix * 0.55, iy + 0.13, z], [s * 0.05, 0.56, z]], 0.026), M.alu) } if (q || !w16) { const [ex, ey] = P(0.19, 0.09); b.geo(rohr(THREE, [[ex, ey, z], [ex + s * 0.07, ey - 0.06, z], [s * 0.3, 0.14, z * 0.7], [s * 0.26, 0.04, z * 0.3]], 0.022), rohrM) } }
  }
  if (!reihe && m.winkel < 80) { // Ansaugbrücke in der Mitte
    if (m.name.includes('Kompressor')) { rb(M.chrom, 0.22, 0.16, L * 0.8, 0, 0.6, 0, 0.04); for (let i = 0; i < 7; i++) b.box(M.alu, 0.235, 0.17, 0.01, 0, 0.6, -L * 0.34 + (i * L * 0.68) / 6); rb(M.rot, 0.24, 0.1, 0.26, 0, 0.73, 0, 0.03); for (const x of [-0.06, 0.06]) b.cyl(M.plast, 0.045, 0.045, 0.02, x, 0.73, 0.135, 18, Math.PI / 2) } else if (m.name.includes('Big Block')) { b.cyl(M.chrom, 0.2, 0.2, 0.08, 0, 0.65, 0, 40); b.cyl(M.plast, 0.19, 0.19, 0.05, 0, 0.6, 0, 40); b.cyl(M.chrom, 0.02, 0.02, 0.03, 0, 0.7, 0, 12) } else rb(gold ? M.plast : m.note > 7 ? M.plast : M.alu, 0.17, 0.09, L * 0.9, 0, 0.58, 0, 0.04)
  }
  // Turbolader: Schnecke, Ladeluftrohr
  for (let i = 0; i < m.turbo && !m.name.includes('Kompressor'); i++) { const s = m.turbo === 1 ? -1 : i % 2 ? 1 : -1, z = m.turbo > 2 ? (i < 2 ? 0.2 : -0.16) : 0.1, x = s * (reihe ? 0.33 : 0.4), y = reihe ? 0.34 : 0.2; b.geo(new THREE.TorusGeometry(0.07, 0.038, 12, 24), M.rost, x, y, z - 0.05); b.geo(new THREE.TorusGeometry(0.068, 0.034, 12, 24), M.alu, x, y, z + 0.06); b.cyl(M.alu, 0.05, 0.062, 0.07, x, y, z + 0.12, 20, Math.PI / 2); b.geo(rohr(THREE, [[x, y + 0.07, z + 0.06], [x * 0.95, y + 0.2, z + 0.16], [x * 0.5, 0.5, L / 2 + 0.05], [0, 0.52, L / 2 + 0.03]], 0.032, 12), m.note > 6 ? M.blau : M.gummi) }
  // Riementrieb
  for (const [x, y, r] of [[0, 0.16, 0.085], [0.17, 0.32, 0.055], [-0.16, 0.33, 0.05], [0, 0.41, 0.05]] as const) { const p = new THREE.Mesh(new THREE.CylinderGeometry(r, r, 0.03, 24).rotateX(Math.PI / 2), M.alu); p.position.set(x, y, L / 2 + 0.035); g.add(p); for (let i = 0; i < 4; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(r * 0.17, r * 0.17, 0.034, 8).rotateX(Math.PI / 2), M.plast); h.position.set(Math.cos(i * 1.571) * r * 0.55, Math.sin(i * 1.571) * r * 0.55, 0); p.add(h) } dreht.push(p) }
  b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3([[0, 0.07], [0.08, 0.12], [0.225, 0.3], [0.18, 0.375], [0, 0.462], [-0.17, 0.38], [-0.21, 0.31], [-0.08, 0.12]].map(([x, y]) => new THREE.Vector3(x, y, L / 2 + 0.036)), true), 60, 0.008, 5, true), M.gummi)
  // Öldeckel, Messstab, Zündkabel
  b.cyl(m.art === 'diesel' ? M.messing : M.plast, 0.032, 0.032, 0.03, reihe ? 0.05 : 0.15, reihe ? 0.575 : 0.6, L / 2 - 0.1, 16); b.geo(new THREE.TorusGeometry(0.022, 0.005, 6, 16), new THREE.MeshStandardMaterial({ color: 0xf2c11d, roughness: 0.5 }), 0.19, 0.5, -L / 2 + 0.06); b.cyl(M.plast, 0.005, 0.005, 0.2, 0.19, 0.38, -L / 2 + 0.06, 6)
  if (m.art === 'bohrer') { // Schlagbohrwerk sitzt auf dem Motor und dreht sich
    rb(deckel, 0.26, 0.17, 0.4, 0, 0.67, -0.08, 0.05); rb(M.plast, 0.265, 0.05, 0.3, 0, 0.67, -0.08, 0.02); for (let i = 0; i < 5; i++) b.box(M.plast, 0.27, 0.012, 0.03, 0, 0.72, -0.2 + i * 0.05); const k = new THREE.Group(); k.position.set(0, 0.67, 0.12); k.add(new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.07, 0.13, 20).rotateX(Math.PI / 2).translate(0, 0, 0.06), M.plast), new THREE.Mesh(new THREE.CylinderGeometry(0.014, 0.014, 0.2, 10).rotateX(Math.PI / 2).translate(0, 0, 0.2), M.chrom)); const w: P3[] = Array.from({ length: 30 }, (_, i) => [Math.cos(i * 0.75) * 0.016, Math.sin(i * 0.75) * 0.016, 0.13 + i * 0.0058]); k.add(new THREE.Mesh(rohr(THREE, w, 0.008, 5), M.alu)); g.add(k); dreht.push(k)
  }
  b.build(g)
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 256; c.height = 64; const x = c.getContext('2d'); if (x) { x.font = 'italic 900 44px "Helvetica Neue", Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillStyle = gold ? '#3a2503' : '#f3f5f6'; x.fillText(m.art === 'bohrer' ? 'BOHRFIX' : `${n > 12 ? 'W' : m.winkel >= 80 ? 'B' : reihe ? 'R' : 'V'}${n}  ${m.liter.toFixed(1).replace('.', ',')}`, 128, 34) } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; const q = new THREE.Mesh(new THREE.PlaneGeometry(0.4, 0.1).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.4, polygonOffset: true, polygonOffsetFactor: -2 })); q.position.y = m.art === 'bohrer' ? 0.757 : alt ? 0.566 : reihe ? 0.6325 : m.name.includes('Big') ? 0.692 : m.name.includes('Kompressor') ? 0.782 : 0.627; q.userData.lang = Math.min(1, (L * 0.8) / 0.4); if (!alt && m.winkel < 80) { g.add(q); text = q } }
  return { g, dreht, text }
}
