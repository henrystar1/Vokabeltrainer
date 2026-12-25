import type * as T from 'three'
import type { Batch } from './gfx/meshKit'
import type { FixKind } from './shopPlan'

interface Mats { M: (c: number, r?: number, m?: number, em?: number) => T.Material; dark: T.Material; chrome: T.Material; lamp: T.Material }
const HUES = [0x22d3ee, 0xd946ef, 0xfacc15, 0x4ade80, 0xfb7185, 0x818cf8]
/** Bildschirme: eigene kleine Pixel-Szenen, je Automat eine andere */
let screens: T.Material[] | null = null
function screen(THREE: typeof T, n: number): T.Material {
  screens ??= Array.from({ length: 6 }, (_, k) => {
    const c = document.createElement('canvas'); c.width = 64; c.height = 48; const g = c.getContext('2d')
    if (g) {
      const hex = (i: number) => `#${HUES[i % 6].toString(16).padStart(6, '0')}`; g.fillStyle = '#080b1c'; g.fillRect(0, 0, 64, 48); for (let i = 0; i < 26; i++) { g.fillStyle = '#ffffff66'; g.fillRect((i * 23 + k * 7) % 64, (i * 13) % 48, 1, 1) }
      if (k === 0) { for (let i = 0; i < 12; i++) { g.fillStyle = hex(1 + (i >> 2)); g.fillRect(6 + (i % 6) * 9, 6 + Math.floor(i / 6) * 7, 6, 4) } g.fillStyle = hex(0); g.fillRect(28, 41, 9, 3); g.fillRect(31, 24, 2, 5) }
      else if (k === 1) { g.fillStyle = '#334155'; g.beginPath(); g.moveTo(26, 16); g.lineTo(38, 16); g.lineTo(62, 48); g.lineTo(2, 48); g.fill(); g.fillStyle = hex(4); g.fillRect(27, 35, 11, 8); g.fillStyle = hex(2); g.fillRect(40, 6, 9, 9) }
      else if (k === 2) { for (let i = 0; i < 6; i++) { g.fillStyle = hex(i); g.fillRect(i * 11, 48 - 8 - ((i * 17) % 26), 9, 40) } }
      else if (k === 3) { g.fillStyle = hex(3); g.fillRect(0, 38, 64, 10); g.fillStyle = hex(2); g.fillRect(16, 25, 7, 13); g.fillStyle = hex(4); g.fillRect(43, 28, 8, 10); g.fillRect(30, 18, 14, 3) }
      else if (k === 4) { g.strokeStyle = hex(5); g.lineWidth = 3; for (let i = 0; i < 4; i++) g.strokeRect(5 + i * 7, 5 + i * 5, 54 - i * 14, 38 - i * 10) }
      else { g.fillStyle = hex(0); g.fillRect(4, 14, 3, 14); g.fillRect(57, 22, 3, 14); g.fillStyle = '#fff'; g.fillRect(33, 20, 4, 4); for (let i = 0; i < 6; i++) g.fillRect(31, i * 8 + 2, 1, 4) }
    }
    const t = new THREE.CanvasTexture(c); t.magFilter = THREE.NearestFilter; t.colorSpace = THREE.SRGBColorSpace; const m = new THREE.MeshBasicMaterial({ map: t }); m.userData.shared = true; return m
  })
  return screens[n % 6]
}
/** Automaten und Airhockey (Vorderseite −z) */
export function drawArcadeFix(THREE: typeof T, b: Batch, k: FixKind, [w, d, h]: readonly [number, number, number], n: number, q: Mats): void {
  const { M, dark, chrome, lamp } = q, c = M(HUES[n % 6], 0.35, 0.1, 0.5), c2 = M(HUES[(n + 2) % 6], 0.35, 0.1, 0.9)
  if (k === 'cab') {
    b.box(dark, w * 0.84, 0.86, d * 0.8, 0, 0.43, 0.06); b.box(dark, w * 0.84, h - 0.86, d * 0.5, 0, 0.86 + (h - 0.86) / 2, 0.21); for (const s of [-1, 1]) { b.box(c, 0.05, h, d * 0.62, s * w * 0.45, h / 2, 0.16); b.box(c, 0.05, 0.95, d * 0.92, s * w * 0.45, 0.47, 0) }
    b.box(c2, w * 0.86, 0.3, 0.12, 0, h - 0.18, -0.08); b.geo(new THREE.PlaneGeometry(w * 0.7, 0.52), screen(THREE, n), 0, 1.36, -0.075, Math.PI, 0.16); b.box(dark, w * 0.84, 0.1, 0.42, 0, 0.94, -0.24, 0, 0.14)
    b.cyl(chrome, 0.014, 0.014, 0.12, -0.2, 1.05, -0.26, 8); b.geo(new THREE.SphereGeometry(0.036, 12, 9), M(0xe11d48, 0.3, 0, 0.5), -0.2, 1.12, -0.26); for (let i = 0; i < 4; i++) b.cyl(M(HUES[(i + n) % 6], 0.3, 0, 0.9), 0.024, 0.024, 0.03, 0.05 + (i % 2) * 0.09, 1.0, -0.3 + Math.floor(i / 2) * 0.09, 12); b.box(lamp, 0.16, 0.1, 0.02, 0, 0.6, -0.35)
  } else if (k === 'kiosk') {
    // Info-Säule mit großem Leuchtbild
    b.box(dark, w, 0.08, d + 0.3, 0, 0.04, 0); b.box(dark, w, h, 0.16, 0, h / 2, 0.05); for (const s of [-1, 1]) b.box(c2, 0.05, h, 0.2, s * w * 0.5, h / 2, 0.05); b.box(M(0x0b2a4a, 0.2, 0, 1.2), w * 0.84, h * 0.6, 0.02, 0, h * 0.62, -0.045); for (let i = 0; i < 6; i++) b.box(M(HUES[i], 0.3, 0, 1.1), 0.24, 0.24, 0.02, ((i % 3) - 1) * 0.29, h * 0.72 - Math.floor(i / 3) * 0.32, -0.06); b.box(lamp, w * 0.6, 0.05, 0.02, 0, h * 0.4, -0.06)
  } else if (k === 'hockey') {
    for (const x of [-0.9, 0.9]) b.box(dark, 0.24, 0.7, d * 0.6, x, 0.35, 0); b.box(c, w, 0.16, d, 0, 0.78, 0); b.box(M(0xeef6ff, 0.12, 0, 0.6), w - 0.2, 0.03, d - 0.2, 0, 0.87, 0); b.box(M(0xe11d48, 0.3, 0, 0.7), 0.03, 0.032, d - 0.2, 0, 0.872, 0); for (const s of [-1, 1]) b.cyl(c2, 0.07, 0.07, 0.07, s * 0.7, 0.92, 0.1 * s, 18)
  }
}
