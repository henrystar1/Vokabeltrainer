import type * as T from 'three'
import { carMaterials } from './carMesh'
import { Batch } from './gfx/meshKit'
import { label, lightBar } from './policeCar'

type THREE = typeof T
interface Dressed { paint: T.MeshStandardMaterial; body: T.Mesh; siren: { red: T.Mesh; blue: T.Mesh } }
/** Rettungswagen und Löschfahrzeug (eigene Entwürfe). Räder, Name und Fahrwerte bleiben, der ganze Aufbau ist neu. */
const mats = (THREE: THREE) => ({
  yel: new THREE.MeshStandardMaterial({ color: 0xe3f03a, roughness: 0.45, emissive: 0x5a6400, emissiveIntensity: 0.5 }), red: new THREE.MeshStandardMaterial({ color: 0xd3191f, roughness: 0.35, metalness: 0.2, emissive: 0x3a0305, emissiveIntensity: 0.4 }), white: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.4 }), blue: new THREE.MeshStandardMaterial({ color: 0x1b4fb0, roughness: 0.4 }),
  dark: new THREE.MeshStandardMaterial({ color: 0x15181d, roughness: 0.65, metalness: 0.2 }), glass: new THREE.MeshPhysicalMaterial({ color: 0x0f1f2b, roughness: 0.04, metalness: 0.6, clearcoat: 1 }), steel: new THREE.MeshStandardMaterial({ color: 0xaeb6bf, roughness: 0.3, metalness: 0.85 }), shut: new THREE.MeshStandardMaterial({ color: 0xc3cad1, roughness: 0.35, metalness: 0.7 }), lamp: new THREE.MeshBasicMaterial({ color: 0xf4f8ff }),
})
/** Seitenriss (z, y) auf Fahrzeugbreite gezogen, mit weicher Kante und ausgeschnittenen Radkästen */
function shell(THREE: THREE, pts: ReadonlyArray<readonly [number, number]>, wid: number, arches: ReadonlyArray<readonly [number, number]> = [], floor = 0, bev = 0.07): T.BufferGeometry {
  const s = new THREE.Shape(); s.moveTo(pts[0][0] , pts[0][1]); for (const [z, y] of pts.slice(1)) s.lineTo(z, y)
  // Unterkante von vorn nach hinten: Bögen über den Rädern
  for (const [z, r] of [...arches].sort((a, b) => b[0] - a[0])) { s.lineTo(z + r, floor); s.absarc(z, floor, r, 0, Math.PI, false) }
  s.closePath(); const g = new THREE.ExtrudeGeometry(s, { depth: wid - bev * 2, bevelEnabled: true, bevelSize: bev, bevelThickness: bev, bevelOffset: -bev, bevelSegments: 4, curveSegments: 14 }); g.translate(0, 0, -(wid - bev * 2) / 2); g.rotateY(-Math.PI / 2); return g
}
/** Warnwinkel (gelb-rot) auf dem Heck: als Bild, damit die Streifen sauber an den Kanten enden */
let chevM: T.Material | null = null
function chevron(THREE: THREE, g: T.Group, w: number, y0: number, y1: number, z: number): void {
  if (!chevM) { const c = document.createElement('canvas'); c.width = c.height = 512; const q = c.getContext('2d'); if (q) { q.fillStyle = '#e3f03a'; q.fillRect(0, 0, 512, 512); q.fillStyle = '#cf1a20'; for (let i = -3; i < 7; i++) { const y = i * 146; q.beginPath(); q.moveTo(0, y + 256); q.lineTo(256, y); q.lineTo(512, y + 256); q.lineTo(512, y + 329); q.lineTo(256, y + 73); q.lineTo(0, y + 329); q.fill() } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; chevM = new THREE.MeshStandardMaterial({ map: t, roughness: 0.45, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 }); chevM.userData.shared = true }
  const o = new THREE.Mesh(new THREE.PlaneGeometry(w, y1 - y0), chevM); o.rotation.y = Math.PI; o.position.set(0, (y0 + y1) / 2, z); g.add(o)
}
const cross = (b: Batch, m: T.Material, x: number, y: number, z: number, s: number, ry: number) => { for (let i = 0; i < 3; i++) b.box(m, s * 0.24, s, 0.012, x, y, z, ry, 0, (i * Math.PI) / 3) }
const clear = (g: T.Group, wheels: T.Group[]) => { for (const c of [...g.children]) if (!wheels.includes(c as T.Group)) g.remove(c) }

export function dressAmbulance(THREE: THREE, g: T.Group, wheels: T.Group[], L: number, W: number): Dressed {
  clear(g, wheels); const m = mats(THREE), b = new Batch(THREE), lit = carMaterials(THREE), h = L / 2, X = W / 2, zf = Math.max(...wheels.map((w) => w.position.z)), zr = Math.min(...wheels.map((w) => w.position.z)), wr = 0.6, fl = 0.42
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xf6f7f4, roughness: 0.32, metalness: 0.05, clearcoat: 0.8 }), pb = new Batch(THREE), t = new THREE.Group(), cab = h - 1.95
  // Fahrerhaus mit kurzer Haube, dahinter der hohe Kofferaufbau
  pb.geo(shell(THREE, [[cab - 0.1, fl], [cab - 0.1, 2.3], [h - 1.55, 2.28], [h - 0.72, 1.38], [h - 0.08, 1.18], [h, 0.95], [h, fl]], W * 0.96, [[zf, wr]], fl), paint); pb.geo(shell(THREE, [[-h, fl], [-h, 2.72], [-h + 0.12, 2.8], [cab + 0.12, 2.8], [cab + 0.42, 2.5], [cab + 0.42, 2.2], [cab, 2.1], [cab, fl]], W, [[zr, wr]], fl), paint); const body = pb.build(t)[0]; g.add(body)
  // Scheiben
  b.box(m.glass, W * 0.82, 1.2, 0.03, 0, 1.82, h - 1.12, 0, -0.74); for (const s of [-1, 1]) {
    const x = s * (W * 0.48 + 0.005); b.box(m.glass, 0.02, 0.56, 0.75, x, 1.72, cab + 0.42); b.box(m.dark, 0.022, 0.02, 0.9, x, 1.42, cab + 0.42); b.box(m.dark, 0.03, 0.05, 0.16, x + s * 0.015, 1.28, cab + 0.12); b.box(m.dark, 0.012, 1.1, 0.012, x + s * 0.004, 1.2, cab + 0.86)
    b.box(m.dark, 0.24, 0.06, 0.06, s * (X + 0.08), 1.62, h - 1.02); b.box(m.dark, 0.1, 0.36, 0.17, s * (X + 0.2), 1.66, h - 1.02); b.box(m.steel, 0.08, 0.3, 0.01, s * (X + 0.2), 1.66, h - 1.112)
    // Seite: Battenburg in Gelb und Rot, Trennlinien, Schiebetür mit Fenster, Trittbrett
    const y = 1.12, x2 = s * (X + 0.006); for (let i = 0; i < 12; i++) for (const r of [0, 1]) { const z = -h + 0.22 + i * 0.36; if (z < cab - 0.1) b.box((i + r) % 2 ? m.red : m.yel, 0.014, 0.24, 0.355, x2, y + (r - 0.5) * 0.24, z) } b.box(m.red, 0.016, 0.05, cab + h, x2, y + 0.3, (cab - h) / 2)
    for (let i = 0; i < 4; i++) b.box(i % 2 ? m.red : m.yel, 0.014, 0.2, 0.36, s * (W * 0.48 + 0.006), 1.0, cab + 0.2 + i * 0.36)
    b.box(m.glass, 0.02, 0.5, 1, s * (X + 0.004), 2.1, -0.15); b.box(m.dark, 0.012, 1.9, 0.014, s * (X + 0.004), 1.6, 0.55); b.box(m.dark, 0.012, 1.9, 0.014, s * (X + 0.004), 1.6, -0.75); b.box(m.dark, 0.02, 0.04, 2.2, s * (X + 0.012), 2.46, 0); b.box(m.dark, 0.24, 0.07, 1.5, s * (X + 0.05), 0.36, 0)
    cross(b, m.blue, s * (X + 0.012), 2.05, -1.75, 0.62, (s * Math.PI) / 2); b.box(m.white, 0.02, 0.42, 0.04, s * (X + 0.02), 2.05, -1.75)
    for (const z of [-h + 0.35, cab - 0.3]) { b.box(m.dark, 0.05, 0.13, 0.26, s * (X + 0.005), 2.62, z); b.box(m.lamp, 0.02, 0.08, 0.2, s * (X + 0.03), 2.62, z) }
    // Lichter vorn und hinten
    b.box(lit.light, 0.4, 0.2, 0.06, s * 0.74, 0.9, h + 0.005, s * 0.12); b.box(lit.tail, 0.14, 0.5, 0.04, s * (X - 0.12), 0.95, -h - 0.03); b.box(m.dark, 0.34, 0.14, 0.05, s * 0.72, 0.6, h + 0.02)
  }
  b.box(m.dark, 0.95, 0.22, 0.04, 0, 0.86, h + 0.01); for (let i = 0; i < 3; i++) b.box(m.steel, 0.9, 0.018, 0.02, 0, 0.8 + i * 0.06, h + 0.035); b.box(m.dark, W * 0.94, 0.2, 0.22, 0, 0.48, h - 0.02); b.box(m.yel, W * 0.9, 0.07, 0.01, 0, 1.07, h + 0.005)
  // Heck: Flügeltüren mit Fenstern, Warnstreifen, Auftritt
  chevron(THREE, g, W * 0.88, 0.62, 1.55, -h - 0.012); for (const s of [-1, 1]) { b.box(m.glass, 0.72, 0.6, 0.02, s * 0.5, 2.1, -h - 0.012); b.box(m.steel, 0.04, 0.5, 0.05, s * 0.1, 1.35, -h - 0.05) } b.box(m.dark, 0.02, 2.1, 0.03, 0, 1.6, -h - 0.02); b.box(m.dark, W * 0.9, 0.09, 0.32, 0, 0.42, -h - 0.12); b.box(m.lamp, 0.8, 0.05, 0.03, 0, 2.62, -h - 0.02)
  // Dach: Klimagerät, Stern, zwei Lichtbalken
  b.box(m.white, 1.1, 0.16, 1.1, 0, 2.86, -0.3); b.cyl(m.dark, 0.36, 0.36, 0.02, 0, 2.95, -0.3, 24); for (let i = 0; i < 3; i++) b.box(m.blue, 0.26, 0.012, 1.1, 0, 2.812, -2, (i * Math.PI) / 3); b.build(g)
  for (const s of [-1, 1]) { const q = label(THREE, 'RETTUNGSDIENST', 1.9, 0.24, '#c8141b'); q.rotation.y = (s * Math.PI) / 2; q.position.set(s * (X + 0.012), 1.62, -1.2); g.add(q); const n = label(THREE, '112', 0.5, 0.3, '#c8141b'); n.rotation.y = (s * Math.PI) / 2; n.position.set(s * (X + 0.014), 2.12, 0.98); if (cab > 1.2) g.add(n) }
  const f = label(THREE, 'RETTUNG', 1.1, 0.2, '#c8141b'); f.rotation.x = -1.1; f.position.set(0, 1.33, h - 0.36); g.add(f); const siren = lightBar(THREE, g, 1.5, 2.52, cab + 0.72), back = lightBar(THREE, g, 1.4, 2.8, -h + 0.3); siren.red.add(back.red); siren.blue.add(back.blue)
  return { paint, body, siren }
}

export function dressFireTruck(THREE: THREE, g: T.Group, wheels: T.Group[], L: number, W: number): Dressed & { roof: number } {
  clear(g, wheels); const m = mats(THREE), b = new Batch(THREE), lit = carMaterials(THREE), h = L / 2, X = W / 2, zf = Math.max(...wheels.map((w) => w.position.z)), zr = Math.min(...wheels.map((w) => w.position.z)), wr = 0.76, fl = 0.55, cab = h - 3.2, roof = 3.05
  const paint = new THREE.MeshPhysicalMaterial({ color: 0xc9151b, roughness: 0.28, metalness: 0.15, clearcoat: 1 }), pb = new Batch(THREE), t = new THREE.Group()
  // Frontlenker-Kabine für die Mannschaft und Geräteaufbau
  pb.geo(shell(THREE, [[cab, fl], [cab, roof - 0.1], [cab + 0.1, roof], [h - 0.5, roof], [h - 0.22, roof - 0.2], [h, 1.5], [h, fl]], W * 0.98, [[zf, wr]], fl, 0.09), paint); pb.geo(shell(THREE, [[-h, fl], [-h, roof - 0.12], [cab - 0.12, roof - 0.12], [cab - 0.12, fl]], W, [[zr, wr]], fl, 0.05), paint); const body = pb.build(t)[0]; g.add(body); b.box(m.dark, W * 0.8, roof - 1, 0.2, 0, 1.9, cab - 0.05)
  b.box(m.glass, W * 0.9, 1.12, 0.03, 0, 2.2, h - 0.085, 0, -0.146); b.box(m.white, W * 0.92, 0.34, 0.02, 0, 1.46, h + 0.012); b.box(m.dark, 1.5, 0.34, 0.04, 0, 1.08, h + 0.02); for (let i = 0; i < 4; i++) b.box(m.steel, 1.42, 0.02, 0.02, 0, 0.97 + i * 0.075, h + 0.045); b.box(m.white, W * 0.99, 0.32, 0.3, 0, 0.66, h + 0.03); b.box(m.dark, 0.9, 0.12, 0.05, 0, 0.62, h + 0.19); for (const x of [-0.5, 0.5]) b.geo(new THREE.TorusGeometry(0.06, 0.02, 8, 16), m.steel, x, 0.72, h + 0.2)
  for (const s of [-1, 1]) {
    const x = s * (W * 0.49 + 0.004); for (const z of [h - 0.95, cab + 0.75]) { b.box(m.glass, 0.02, 0.85, 1.02, x, 2.3, z); b.box(m.dark, 0.012, 2.1, 0.014, x, 1.85, z - 0.64); b.box(m.steel, 0.05, 0.04, 0.2, x + s * 0.02, 1.62, z - 0.4); b.cyl(m.steel, 0.016, 0.016, 0.9, x + s * 0.05, 1.9, z + 0.6, 8); b.box(m.dark, 0.2, 0.05, 0.8, x + s * 0.03, 0.5, z) }
    b.box(m.dark, 0.06, 0.5, 0.06, s * (X + 0.18), 2.36, h - 0.02); b.box(m.dark, 0.2, 0.44, 0.14, s * (X + 0.22), 2.3, h + 0.05); b.box(m.steel, 0.17, 0.38, 0.01, s * (X + 0.22), 2.3, h - 0.025)
    // Rollläden mit Lamellen, Griffstangen, Schublade unten
    const z0 = -h + 0.25, z1 = cab - 0.3, n = 4, w = (z1 - z0) / n; for (let i = 0; i < n; i++) { const z = z0 + (i + 0.5) * w, low = Math.abs(z - zr) < wr + w * 0.35; const yb = low ? 1.42 : 0.86, yt = roof - 0.34; b.box(m.dark, 0.03, yt - yb + 0.08, w - 0.06, s * (X + 0.002), (yb + yt) / 2, z); b.box(m.shut, 0.03, yt - yb, w - 0.14, s * (X + 0.01), (yb + yt) / 2, z); for (let y = yb + 0.09; y < yt - 0.03; y += 0.09) b.box(m.steel, 0.012, 0.012, w - 0.15, s * (X + 0.027), y, z); b.cyl(m.dark, 0.018, 0.018, w - 0.3, s * (X + 0.045), yb + 0.1, z, 8, Math.PI / 2) }
    for (let i = 0; i < 24; i++) { const z = -h + 0.2 + i * 0.39; if (Math.abs(z - zr) > wr + 0.15 && Math.abs(z - zf) > wr + 0.15 && z < h - 0.1) { b.box(m.white, 0.02, 0.18, 0.39, s * (X + 0.004), 0.72, z); b.box(i % 2 ? m.yel : m.red, 0.022, 0.12, 0.37, s * (X + 0.009), 0.72, z) } }
    b.box(m.yel, 0.014, 0.06, 2.9, x + s * 0.004, 1.5, cab + 1.6); b.box(lit.light, 0.44, 0.24, 0.05, s * 0.93, 1.08, h + 0.02); b.box(lit.tail, 0.16, 0.52, 0.04, s * (X - 0.14), 1.1, -h - 0.03); for (const z of [-h + 0.5, -h / 2, cab - 0.5]) b.box(m.lamp, 0.03, 0.07, 0.3, s * (X + 0.02), roof - 0.22, z)
    b.cyl(m.steel, 0.022, 0.022, h + cab - 0.4, s * (X - 0.1), roof + 0.14, (cab - h) / 2, 8, Math.PI / 2); for (let i = 0; i < 5; i++) b.cyl(m.steel, 0.018, 0.018, 0.26, s * (X - 0.1), roof, -h + 0.4 + i * ((h + cab - 0.6) / 4), 8)
  }
  // Heck: Warnstreifen, Pumpenstand mit Anschlüssen, Haspeln
  chevron(THREE, g, W * 0.92, 0.62, 2.75, -h - 0.012); b.box(m.shut, 1.2, 1.35, 0.03, 0, 2.02, -h - 0.03); for (let i = 0; i < 14; i++) b.box(m.steel, 1.18, 0.012, 0.012, 0, 1.4 + i * 0.095, -h - 0.05); for (const s of [-1, 1]) { b.cyl(m.red, 0.4, 0.4, 0.3, s * 0.62, 1.02, -h - 0.28, 26, 0, Math.PI / 2); for (const e of [-1, 1]) b.cyl(m.steel, 0.46, 0.46, 0.03, s * 0.62 + e * 0.16, 1.02, -h - 0.28, 26, 0, Math.PI / 2); b.cyl(m.dark, 0.1, 0.1, 0.42, s * 0.62, 1.02, -h - 0.28, 16, 0, Math.PI / 2) } b.box(m.dark, W * 0.94, 0.14, 0.3, 0, 0.5, -h - 0.12); for (let i = 0; i < 6; i++) b.box(m.steel, 0.36, 0.03, 0.05, -W / 2 + 0.3, 1.1 + i * 0.3, -h - 0.08)
  // Dachkasten, Wasserwerfer, Umfeldlicht
  b.box(m.shut, 0.6, 0.34, 2.4, X - 0.5, roof + 0.05, cab - 1.7); b.cyl(m.dark, 0.14, 0.18, 0.2, 0, roof + 0.08, cab + 0.6, 18); b.cyl(m.red, 0.07, 0.1, 1.1, 0, roof + 0.34, cab + 1.0, 16, Math.PI / 2 - 0.12); b.build(g)
  for (const s of [-1, 1]) { const q = label(THREE, 'FEUERWEHR', 2.3, 0.36, '#ffffff'); q.rotation.y = (s * Math.PI) / 2; q.position.set(s * (W * 0.49 + 0.016), 1.78, cab + 1.62); g.add(q) }
  const f = label(THREE, 'FEUERWEHR', 1.9, 0.27, '#c8141b'); f.position.set(0, 1.46, h + 0.026); g.add(f); const r = label(THREE, '112', 0.8, 0.4, '#ffffff', '#c8141b'); r.rotation.y = Math.PI; r.position.set(0, 2.5, -h - 0.07); g.add(r)
  return { paint, body, siren: lightBar(THREE, g, 1.9, roof + 0.02, h - 0.75), roof }
}
