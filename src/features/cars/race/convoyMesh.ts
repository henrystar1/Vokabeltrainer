import type * as T from 'three'
import { partKit } from './gfx/partKit'

type THREE = typeof T
/** Gepanzerter Geldtransporter (eigener Entwurf); `userData.open(k)` klappt die Hecktüren auf, dahinter liegen `userData.bags` */
export function makeMoneyTruck(THREE: THREE): T.Group {
  const g = new THREE.Group(), k = partKit(THREE), m = (color: number, roughness: number, metalness: number, o: object = {}) => new THREE.MeshStandardMaterial({ color, roughness, metalness, ...o })
  const paint = m(0x2f4a52, 0.42, 0.45), gold = m(0xd8a21c, 0.45, 0.4), dark = m(0x1b1f22, 0.75, 0.25), steel = m(0x8b9398, 0.35, 0.85), glass = m(0x101d24, 0.06, 0.7), rubber = m(0x161718, 0.95, 0), lamp = m(0xfff3d8, 0.2, 0.1, { emissive: 0xffeec2, emissiveIntensity: 0.5 }), red = m(0x8f1712, 0.4, 0.1, { emissive: 0xc01810, emissiveIntensity: 0.35 }), inn = m(0x3b4144, 0.8, 0.3)
  const W = 2.44
  // Fahrgestell, Kabine mit schräger Scheibe
  k.box(dark, 1.9, 0.3, 6.7, 0, 0.68, 0); k.slab(paint, [[1.35, 0.72], [3.42, 0.72], [3.5, 1.05], [3.38, 1.62], [2.72, 1.78], [2.2, 2.72], [1.35, 2.78]], W - 0.12, 0, 0.05)
  k.put(glass, new THREE.PlaneGeometry(2.0, 0.86).rotateX(-0.5).translate(0, 2.24, 2.53)); k.box(paint, 0.07, 0.95, 0.05, 0, 2.24, 2.54, -0.5)
  // Aufbau: Wände, Dach, Boden, hinten offen für die Türen
  for (const s of [-1, 1]) {
    k.box(paint, 0.12, 2.2, 4.6, s * (W / 2 - 0.06), 1.95, -1.05); k.box(gold, 0.02, 0.22, 4.6, s * (W / 2 + 0.005), 1.62, -1.05); k.box(gold, 0.02, 0.22, 1.9, s * (W / 2 - 0.055), 1.32, 2.36)
    for (let i = 0; i < 6; i++) { k.box(steel, 0.03, 2.1, 0.05, s * (W / 2 + 0.01), 1.95, 1.1 - i * 0.86); for (const y of [1.0, 2.9]) k.disc(steel, 0.03, 0.05, s * (W / 2 + 0.015), y, 0.7 - i * 0.86, 8) }
    k.box(dark, 0.03, 0.2, 0.42, s * (W / 2 + 0.015), 2.45, 0.2); k.box(glass, 0.02, 0.58, 0.72, s * (W / 2 - 0.05), 2.22, 1.86); k.box(steel, 0.04, 0.04, 0.18, s * (W / 2 - 0.04), 1.72, 1.6); k.box(dark, 0.3, 0.06, 0.8, s * 1.18, 0.62, 1.9)
    k.box(dark, 0.2, 0.42, 0.08, s * 1.42, 2.15, 2.5); k.tube(dark, 0.02, [[s * 1.18, 2.0, 2.4], [s * 1.36, 2.05, 2.48]], 6)
    k.box(lamp, 0.34, 0.2, 0.05, s * 0.82, 1.2, 3.52); k.box(gold, 0.12, 0.12, 0.05, s * 1.06, 1.2, 3.49); k.box(red, 0.12, 0.34, 0.05, s * 1.1, 1.0, -3.4); k.box(dark, 0.5, 0.1, 1.2, s * 0.98, 1.12, -2.0); k.box(dark, 0.5, 0.1, 1.2, s * 0.98, 1.12, 2.55)
  }
  k.box(paint, W, 0.12, 4.6, 0, 3.02, -1.05); k.box(inn, W - 0.2, 0.08, 4.5, 0, 0.9, -1.05); k.box(inn, W - 0.2, 2.1, 0.08, 0, 1.95, 1.15); for (const s of [-1, 1]) k.box(inn, 0.02, 2.0, 4.4, s * (W / 2 - 0.13), 1.95, -1.05)
  k.box(dark, 0.6, 0.16, 0.5, 0, 3.15, 0.4); for (const s of [-1, 1]) k.put(gold, new THREE.CylinderGeometry(0.1, 0.12, 0.18, 16).translate(s * 0.8, 3.17, 0.95))
  k.box(dark, 2.3, 0.34, 0.2, 0, 0.78, 3.52); for (let i = 0; i < 5; i++) k.box(steel, 1.0, 0.04, 0.03, 0, 1.08 + i * 0.09, 3.5); k.box(dark, 2.2, 0.2, 0.3, 0, 0.62, -3.45); k.tube(steel, 0.05, [[-1.0, 0.75, 3.66], [-1.0, 1.35, 3.66], [1.0, 1.35, 3.66], [1.0, 0.75, 3.66]], 10)
  k.flush(g)
  // Schriftzug
  if (typeof document !== 'undefined') { const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d'); if (x) { x.fillStyle = '#f2ead2'; x.font = '900 62px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText('GELDTRANSPORT', 256, 50); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; const mt = new THREE.MeshStandardMaterial({ map: t, transparent: true, roughness: 0.6 }); for (const s of [-1, 1]) { const p = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 0.6), mt); p.position.set(s * (W / 2 + 0.045), 2.12, -1.35); p.rotation.y = s * Math.PI / 2; g.add(p) } } }
  // Hecktüren
  const leaf = [-1, 1].map((s) => { const l = new THREE.Group(), d = partKit(THREE); l.position.set(s * (W / 2 - 0.04), 0, -3.36); d.box(paint, 1.17, 2.0, 0.1, -s * 0.59, 1.95, 0); d.box(gold, 1.17, 0.22, 0.02, -s * 0.59, 1.62, -0.06); d.box(steel, 0.05, 1.7, 0.05, -s * 1.02, 1.95, -0.07); d.box(steel, 0.24, 0.05, 0.05, -s * 0.94, 1.85, -0.1); for (const y of [1.15, 1.95, 2.75]) d.box(dark, 0.08, 0.16, 0.14, -s * 0.03, y, -0.02); d.flush(l); g.add(l); return l })
  g.userData.open = (o: number) => { leaf.forEach((l, i) => { l.rotation.y = (i ? -1 : 1) * 1.95 * o }) }
  // Geldtaschen auf der Ladefläche
  const bagM = m(0x3c4a34, 0.92, 0), strap = m(0x16181a, 0.8, 0.1), bags = [0, 1, 2, 3].map((i) => { const b = new THREE.Group(), d = partKit(THREE); d.put(bagM, new THREE.CapsuleGeometry(0.27, 0.42, 6, 18).rotateZ(Math.PI / 2).scale(1, 0.9, 1)); for (const x of [-0.2, 0.2]) d.put(strap, new THREE.TorusGeometry(0.262, 0.022, 6, 22).rotateY(Math.PI / 2).scale(1, 0.9, 1).translate(x, 0, 0)); d.tube(strap, 0.018, [[-0.2, 0.22, 0], [-0.12, 0.4, 0], [0.12, 0.4, 0], [0.2, 0.22, 0]], 8); d.box(gold, 0.16, 0.11, 0.02, 0, 0.02, -0.268); d.flush(b); b.position.set((i % 2 ? 1 : -1) * 0.5, 1.2, -2.85 + (i >> 1) * 0.75); b.rotation.y = (i - 1.5) * 0.16; g.add(b); return b }); g.userData.bags = bags
  const R = 0.52, wheels: T.Group[] = []
  for (const [sx, z] of [[-1, 2.55], [1, 2.55], [-1, -2.0], [1, -2.0]] as const) { const w = new THREE.Group(), p = partKit(THREE); p.disc(rubber, R, z < 0 ? 0.46 : 0.32, 0, 0, 0, 30); p.disc(steel, R * 0.6, z < 0 ? 0.48 : 0.34, 0, 0, 0, 22); p.disc(dark, R * 0.3, z < 0 ? 0.5 : 0.36, 0, 0, 0, 16); p.flush(w); w.position.set(sx * 1.04, R, z); g.add(w); wheels.push(w) }
  g.userData.wheelList = wheels; g.userData.wheelR = R
  const fire = new THREE.Object3D(); fire.position.set(0, 1.4, 3.2); g.add(fire); return g
}
