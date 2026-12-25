import type * as T from 'three'
import { TUNER } from './city'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'

type THREE = typeof T
export interface TunerFx { group: T.Group; /** Tor 0 zu … 1 offen, Bühne dreht, Farbnebel beim Lackieren */ tick: (now: number, dt: number, near: boolean, inside: boolean) => void; /** Lackierarme schwenken und sprühen (s) */ spray: (color: string) => void; /** Farbe des Nebels, solange gesprüht wird */ mist: () => string | null; turn: () => number }
/** Tuner-Werkstatt: dunkle Halle mit Neonröhren, Drehbühne, Lackierarmen, Werkzeugwand und Reifenregal */
export function buildTuner(THREE: THREE, scene: T.Scene): TunerFx {
  const group = new THREE.Group(); scene.add(group); const G = TUNER.garage, b = new Batch(THREE), S = (c: number, r = 0.7, m = 0, em = 0.08) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: em }), L = (c: number) => new THREE.MeshBasicMaterial({ color: c })
  const wall = withSurface(THREE, S(0x30343c, 0.85), 'plaster', { bump: 0.02, tint: 0.7, macro: 0.6 }), inner = S(0x3c424c, 0.8, 0.05, 0.22), dark = S(0x14161a, 0.6, 0.3), steel = S(0x9aa1a8, 0.35, 0.8, 0.12), conc = withSurface(THREE, S(0x5c6066, 0.9), 'concrete', { bump: 0.02, tint: 0.8, macro: 0.8 }), yel = S(0xf2b91e, 0.5, 0.1, 0.3), red = S(0xc62a2a, 0.45, 0.3, 0.2), rubber = S(0x17181a, 0.9), cyan = L(0x35e6ff), pink = L(0xff3fa4), white = L(0xf4fbff)
  const x0 = G.x - G.w / 2, x1 = G.x + G.w / 2, z0 = G.z - G.d / 2, z1 = G.z + G.d / 2, side = (G.w - G.gate) / 2, H = G.h
  // Hof mit Parkbuchten, Hallenboden in Karos
  b.box(conc, 86, 0.05, 86, TUNER.cx, -0.002, TUNER.cz); for (let i = 0; i <= 6; i++) b.box(L(0xe8ebee), 0.14, 0.012, 6, 190 + i * 4, 0.026, 24); for (let i = 0; i < 7; i++) b.box(yel, 1.6, 0.012, 0.32, G.x, 0.026, z0 - 3 - i * 5)
  const tile = [S(0x202329, 0.35, 0.1), S(0xb9bec6, 0.35, 0.1, 0.16)]; for (let i = 0; i < 12; i++) for (let k = 0; k < 11; k++) b.box(tile[(i + k) % 2], 2.05, 0.03, 2.05, x0 + 1.75 + i * 2.05, 0.018, z0 + 1.75 + k * 2.05)
  // Wände außen und innen, Sturz, Dach
  b.box(wall, G.w, H, 0.8, G.x, H / 2, z1 - 0.4); b.box(inner, G.w - 1.6, H, 0.05, G.x, H / 2, z1 - 0.83)
  for (const s of [-1, 1]) { b.box(wall, 0.8, H, G.d, G.x + s * (G.w / 2 - 0.4), H / 2, G.z); b.box(inner, 0.05, H, G.d - 1.6, G.x + s * (G.w / 2 - 0.83), H / 2, G.z); b.box(wall, side, H, 0.8, G.x + s * (G.gate + side) / 2, H / 2, z0 + 0.4); b.box(cyan, 0.1, G.lo, 0.1, G.x + s * (G.gate / 2 + 0.12), G.lo / 2, z0 - 0.05) }
  b.box(wall, G.gate, H - G.lo, 0.8, G.x, (H + G.lo) / 2, z0 + 0.4); b.box(cyan, G.gate + 0.34, 0.1, 0.1, G.x, G.lo + 0.05, z0 - 0.05); b.box(dark, G.w + 0.6, 0.3, G.d + 0.6, G.x, H + 0.15, G.z); b.box(pink, G.w + 0.64, 0.07, 0.07, G.x, H - 0.05, z0 - 0.33)
  for (const x of [x0 - 0.02, x1 + 0.02]) for (let i = 0; i < 4; i++) b.box(i % 2 ? pink : cyan, 0.05, 0.09, G.d - 3, x, 1 + i * 0.35, G.z)
  // Neonröhren an Decke und Wänden
  for (let i = 0; i < 5; i++) { const z = z0 + 3 + i * 4.5; b.box(white, 9, 0.07, 0.16, G.x, H - 0.22, z); b.box(dark, 9.3, 0.1, 0.3, G.x, H - 0.14, z) } for (const s of [-1, 1]) for (const y of [0.35, 4.6]) b.box(y < 1 ? cyan : pink, 0.06, 0.08, G.d - 2.4, G.x + s * (G.w / 2 - 0.9), y, G.z)
  // Schild
  const sign = (l1: string, w: number, h: number, fg: string, l2 = '') => { const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round(1024 * h / w); const g = c.getContext('2d'); if (g) { const q = c.height; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = fg; g.shadowBlur = q * 0.12; g.fillStyle = '#fff'; g.strokeStyle = fg; g.lineWidth = q * 0.05; g.font = `italic 900 ${q * (l2 ? 0.56 : 0.72)}px Arial, sans-serif`; g.strokeText(l1, 512, q * (l2 ? 0.38 : 0.52), 960); g.fillText(l1, 512, q * (l2 ? 0.38 : 0.52), 960); if (l2) { g.font = `700 ${q * 0.19}px Arial`; g.fillStyle = fg; g.fillText(l2, 512, q * 0.82, 940) } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false }) }
  b.box(dark, 15, 2.7, 0.3, G.x, H + 1.7, z0 + 0.3); for (const s of [-1, 1]) b.box(pink, 0.09, 2.8, 0.09, G.x + s * 7.55, H + 1.7, z0 + 0.12)
  const put = (m: T.Material, w: number, h: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.rotation.y = Math.PI; o.position.set(x, y, z); group.add(o) }
  put(sign('TUNER-BOX', 14, 2.4, '#ff3fa4', 'Lack · Licht · Leistung'), 14, 2.4, G.x, H + 1.7, z0 + 0.12); put(sign('BOX 1', 5, 1.1, '#35e6ff'), 5, 1.1, G.x, 5.5, z1 - 0.9)
  // Werkbank mit Werkzeugwand rechts, Reifenregal links
  const wx = G.x + 10.4; b.box(dark, 1.3, 0.95, 9, wx, 0.5, G.z + 4); b.box(steel, 1.4, 0.08, 9.1, wx, 1.02, G.z + 4); for (let i = 0; i < 6; i++) for (const y of [0.32, 0.62]) b.box(red, 0.03, 0.24, 1.3, wx - 0.67, y, G.z + 0.3 + i * 1.48); b.box(dark, 0.06, 1.9, 8.6, x1 - 0.95, 2.5, G.z + 4)
  for (let i = 0; i < 22; i++) b.box(i % 4 === 0 ? red : i % 4 === 1 ? yel : steel, 0.05, 0.3 + (i % 5) * 0.13, 0.07 + (i % 3) * 0.05, x1 - 1.02, 2.6 + (i % 3) * 0.3, G.z + 0.1 + i * 0.37); for (let i = 0; i < 7; i++) b.cyl([red, yel, steel, S(0x2f7bd0, 0.4)][i % 4], 0.11, 0.11, 0.26, wx + (i % 2) * 0.3 - 0.1, 1.2, G.z + 0.4 + i * 1.1, 16)
  const rx = G.x - 11, rim = S(0xc9ced4, 0.25, 0.9, 0.15); for (const y of [0.1, 0.98, 1.86]) b.box(steel, 1.1, 0.05, 8, rx, y, G.z + 5); for (const z of [1.1, 5, 8.9]) for (const x of [-0.5, 0.5]) b.box(steel, 0.06, 2.6, 0.06, rx + x, 1.3, G.z + z); for (let r = 0; r < 3; r++) for (let i = 0; i < 10; i++) { const z = G.z + 1.45 + i * 0.78, y = 0.5 + r * 0.88; b.geo(new THREE.TorusGeometry(0.28, 0.11, 10, 22), rubber, rx, y, z, i % 2 ? 0.25 : 0); b.cyl(rim, 0.2, 0.2, 0.16, rx, y, z, 14, Math.PI / 2) }
  b.box(red, 1.1, 1.3, 0.7, G.x - 9, 0.7, z1 - 1.5); for (let i = 0; i < 4; i++) b.box(steel, 0.9, 0.04, 0.03, G.x - 9, 0.3 + i * 0.3, z1 - 1.87)
  b.build(group)
  // Drehbühne
  const disc = new THREE.Group(), db = new Batch(THREE); db.cyl(steel, 4.1, 4.2, 0.02, 0, 0.034, 0, 64); db.cyl(dark, 3.9, 3.9, 0.02, 0, 0.038, 0, 64); for (let i = 0; i < 24; i++) { const a = i * 0.2618; db.box(i % 2 ? yel : dark, 0.5, 0.012, 0.16, Math.sin(a) * 3.98, 0.046, Math.cos(a) * 3.98, a) } db.build(disc); disc.position.set(TUNER.stand.x, 0, TUNER.stand.z); group.add(disc)
  // Lackierarme an der Decke
  const arms = [-1, 1].map((s) => { const a = new THREE.Group(), q = new Batch(THREE); q.cyl(steel, 0.12, 0.12, 1.2, 0, -0.6, 0, 16); q.box(yel, 0.24, 0.24, 1.7, 0, -1.2, 0.7); q.cyl(steel, 0.09, 0.09, 1.1, 0, -1.7, 1.45, 14); q.geo(new THREE.ConeGeometry(0.17, 0.35, 18), dark, 0, -2.35, 1.45); q.build(a); a.position.set(G.x + s * 3.6, H - 0.25, G.z); a.rotation.y = -s * Math.PI / 2; group.add(a); return a })
  // Rolltor aus Lamellen
  const door = new THREE.Group(), dg = new Batch(THREE); for (let i = 0; i < 18; i++) dg.box(i % 6 === 4 ? cyan : dark, G.gate, 0.27, 0.07, 0, 0.15 + i * 0.29, 0); dg.build(door); door.position.set(G.x, 0, z0 + 0.5); group.add(door)
  group.position.y = 0.24; setShadow(group)
  let k = 0, until = 0, col = '', turn = 0
  return {
    group,
    tick(now, dt, near, inside) {
      k = Math.max(0, Math.min(1, k + (near ? dt : -dt) * 1.1)); const q = k * k * (3 - 2 * k); door.scale.y = Math.max(0.02, 1 - q); door.position.y = G.lo * q; door.visible = q < 0.985
      if (inside) { turn += dt * 0.35; disc.rotation.y = turn }
      const on = now < until; arms.forEach((a, i) => { a.position.z += ((on ? G.z + Math.sin(now / 330 + i * Math.PI) * 2.1 : G.z + 7) - a.position.z) * Math.min(1, dt * 5) })
    },
    spray(c) { col = c; until = performance.now() + 1900 }, mist: () => (performance.now() < until ? col : null), turn: () => turn,
  }
}
