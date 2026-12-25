import type * as T from 'three'
import { layoutOf } from './interior'
import { pois, type Poi, type PoiKind } from './poi'
import { FIX, LOOT_NAME, vaultRoom, type Fix, type LootKind } from './shopPlan'
import type { Stages } from './gfx/stages'
import { Batch, mergeSame, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { makeGunModel } from './gunMesh'
import { GUN_ORDER } from './guns'
import { makeHuman } from './humanMesh'
import { buildBicycle } from './bicycleMesh'
import { buildFactoryFx, drawFactoryFix, type FabMats, type FactoryFx } from './factoryMesh'
import { drawCasinoFix } from './casinoMesh'
import { drawArcadeFix } from './arcadeMesh'
import { drawModeFix } from './modeMesh'
import { drawHallFix, hallDecor } from './hallMesh'
import type { StationId } from './factory'

type THREE = typeof T
/** Oberkante des Bodens in Läden */
const FL = 0.27
export type LootState = 'da' | 'offen' | 'weg'
export interface ShopFx {
  /** Vitrine einschlagen („offen“), Beute mitnehmen („weg“), alles wieder auffüllen (null) */
  loot: (id: string | null, st: LootState) => void
  setVault: (open: boolean) => void
  /** Bohrer am Tresor: Fortschritt 0–1, null = weg */
  drill: (p: number | null, jam: boolean, now: number) => void
  tick: (now: number, dt: number) => void
  /** Maschine in der Fabrik reagiert auf einen Treffer */
  fab: (st: StationId) => void
}

function canvasTex(THREE: THREE, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (g) draw(g)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
/** Regalböden voller Packungen, Flaschen und Dosen (erfundene Marken, nur Farben und Formen) */
function goods(THREE: THREE, seed: number, rows: number, cold = false): T.CanvasTexture {
  let s = seed * 7919 + 13; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  return canvasTex(THREE, 512, 256, (g) => {
    g.fillStyle = cold ? '#dfeaf0' : '#3a3a3d'; g.fillRect(0, 0, 512, 256); const rh = 256 / rows
    for (let r = 0; r < rows; r++) {
      let x = 4; const base = (r + 1) * rh - 9
      while (x < 505) {
        const w = 13 + R() * 17, h = rh * (0.42 + R() * 0.38), n = 2 + Math.floor(R() * 4), hue = R() * 360, kind = R(), li = 34 + R() * 28
        for (let k = 0; k < n && x < 505; k++) {
          const gr = g.createLinearGradient(x, 0, x + w, 0); gr.addColorStop(0, `hsl(${hue},62%,${li - 12}%)`); gr.addColorStop(0.35, `hsl(${hue},66%,${li + 10}%)`); gr.addColorStop(1, `hsl(${hue},62%,${li - 16}%)`); g.fillStyle = gr
          if (kind < 0.35) { g.beginPath(); g.roundRect(x + 1, base - h * 0.72, w - 2, h * 0.72, 3); g.fill(); g.fillRect(x + w * 0.34, base - h, w * 0.32, h * 0.32); g.fillStyle = '#f2f2ee'; g.fillRect(x + w * 0.32, base - h - 2, w * 0.36, 4) }
          else if (kind < 0.55) { g.beginPath(); g.roundRect(x + 1, base - h * 0.66, w - 2, h * 0.66, 4); g.fill(); g.fillStyle = 'rgba(235,235,235,.75)'; g.fillRect(x + 1, base - h * 0.66, w - 2, 2.5) }
          else g.fillRect(x + 0.5, base - h, w - 1, h)
          g.fillStyle = `hsl(${(hue + 40) % 360},75%,86%)`; g.fillRect(x + w * 0.16, base - h * 0.55, w * 0.68, h * 0.2); g.fillStyle = `hsl(${hue},70%,24%)`; g.fillRect(x + w * 0.24, base - h * 0.49, w * 0.52, 2)
          x += w
        }
        x += R() * 5
      }
      g.fillStyle = cold ? '#b9c4ca' : '#c9ccd0'; g.fillRect(0, base, 512, 9); for (let i = 0; i < 9; i++) { g.fillStyle = i % 3 ? '#fdf6c8' : '#e43b2f'; g.fillRect(10 + i * 57 + R() * 14, base + 1.5, 19, 6) }
    }
  })
}

const LOOK: Partial<Record<PoiKind, { wall: number; trim: number; sign: string; fg: string; floor: number; text: string; sub: string; surf: 'plaster' | 'brick' | 'concrete' | 'wood' }>> = {
  shop: { wall: 0xe6e2d8, trim: 0x1f7a4d, sign: '#17613d', fg: '#fff7d6', floor: 0xcfd0cc, text: 'SUPERMARKT', sub: 'Frisch · Günstig · Nah', surf: 'plaster' },
  gym: { wall: 0x34363b, trim: 0xe0457b, sign: '#17181c', fg: '#ff5c93', floor: 0x74777d, text: 'FITNESS', sub: 'Kraft · Ausdauer · Boxen', surf: 'concrete' },
  weapons: { wall: 0x6e3f2c, trim: 0xc97a1c, sign: '#1d1a17', fg: '#ffb340', floor: 0x7c6a58, text: 'WAFFENLADEN', sub: 'Schützenbedarf und Schutzausrüstung', surf: 'brick' },
  bikes: { wall: 0x9b5d43, trim: 0x79ab1f, sign: '#24331a', fg: '#c8f06a', floor: 0xa98258, text: 'FAHRRADLÄDLE', sub: 'Räder · Werkstatt · Probefahrt', surf: 'brick' },
  jewel: { wall: 0xd9d2c5, trim: 0xb8923a, sign: '#1b1526', fg: '#f0d288', floor: 0x54483f, text: 'JUWELIER', sub: 'Diamanten · Gold · Uhren', surf: 'plaster' },
  cars: { wall: 0xdfe2e5, trim: 0x1d6fa5, sign: '#0f2a40', fg: '#e9f6ff', floor: 0xb9bdc1, text: 'AUTOHAUS', sub: 'Abholung · Probesitzen · Service', surf: 'concrete' },
  factory: { wall: 0x7b8790, trim: 0xe08a1e, sign: '#1a2733', fg: '#ffd24a', floor: 0x8f9498, text: 'FABRIK', sub: 'Pressen · Schweißen · Lackieren', surf: 'concrete' },
  arcade: { wall: 0x241447, trim: 0xd946ef, sign: '#0d0620', fg: '#5ff2ff', floor: 0x1d1738, text: 'SPIELHALLE', sub: 'Arcade · Online · Parkour', surf: 'plaster' },
  paintball: { wall: 0x4a566e, trim: 0xf97316, sign: '#0c111b', fg: '#ffffff', floor: 0x3a404c, text: 'PAINTBALL & LASERTAG', sub: 'Leihgeräte · Teams · Turniere', surf: 'concrete' },
  clothes: { wall: 0xe9dcd6, trim: 0xc2506a, sign: '#2a1620', fg: '#ffd7df', floor: 0xb9a48f, text: 'KLAMOTTENLADEN', sub: 'Mode · Schuhe · Helme · Masken', surf: 'plaster' },
  casino: { wall: 0x4a1024, trim: 0xd9a520, sign: '#1c060d', fg: '#ffd873', floor: 0x5b1a2a, text: 'CASINO', sub: 'Glück · Karten · Show', surf: 'plaster' },
}

export function buildShops(THREE: THREE, scene: T.Scene, stages: Stages): ShopFx {
  const root = new THREE.Group(); root.name = 'Läden'; scene.add(root)
  const cacheM = new Map<string, T.MeshStandardMaterial>()
  /** Innenmaterial: leuchtet minimal selbst, weil im Haus kein Sonnenlicht ankommt */
  const M = (c: number, r = 0.7, m = 0, em = 0.26) => { const k = `${c}|${r}|${m}|${em}`; let x = cacheM.get(k); if (!x) { x = new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: em }); x.userData.shared = true; cacheM.set(k, x) } return x }
  const glass = new THREE.MeshStandardMaterial({ color: 0xa9cbdc, transparent: true, opacity: 0.2, roughness: 0.04, metalness: 0.5, depthWrite: false, side: THREE.DoubleSide }); glass.userData.shared = true
  const lampM = new THREE.MeshBasicMaterial({ color: 0xfff6df }), steel = M(0xaab0b6, 0.3, 0.85, 0.08), dark = M(0x1c1d20, 0.6, 0.2), chrome = M(0xd5d9dd, 0.15, 0.95, 0.08), wood = M(0x8a5a34, 0.55), oak = M(0xb98c5c, 0.6), white = M(0xe9e8e3, 0.6), rubber = M(0x232427, 0.95), red = M(0xb9261f, 0.55), gold = M(0xe2b13c, 0.22, 0.95, 0.22), velvet = M(0x23264d, 0.95), leather = M(0x2a211d, 0.5)
  const texM = (t: T.Texture, em = 0.4) => { const m = new THREE.MeshStandardMaterial({ map: t, roughness: 0.55, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: em }); m.userData.shared = true; return m }
  const goodsM = [0, 1, 2, 3].map((i) => texM(goods(THREE, i + 1, 5))), coldM = [0, 1].map((i) => texM(goods(THREE, i + 11, 5, true), 0.6))
  const sphere = new THREE.SphereGeometry(1, 12, 9)
  const text = (l1: string, l2: string, w: number, h: number, bg: string, fg: string, glow = false) => { const t = canvasTex(THREE, 1024, Math.round((1024 * h) / w), (g) => { const H = g.canvas.height; g.fillStyle = bg; g.fillRect(0, 0, 1024, H); g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(H * (l2 ? 0.54 : 0.66))}px "Trebuchet MS", sans-serif`; if (glow) { g.shadowColor = fg; g.shadowBlur = H * 0.12 } g.fillText(l1, 512, H * (l2 ? 0.4 : 0.54), 960); g.shadowBlur = 0; if (l2) { g.font = `600 ${Math.round(H * 0.17)}px "Trebuchet MS", sans-serif`; g.globalAlpha = 0.85; g.fillText(l2, 512, H * 0.82, 960) } }); return new THREE.MeshBasicMaterial({ map: t }) }

  let bits: T.Material | null = null, fabFx: FactoryFx | null = null, fabIn: T.Group | null = null
  const fabM: FabMats = { M, steel, dark, chrome, lamp: lampM, glass, sign: (a, b2, w, h, bg, fg) => text(a, b2, w, h, bg, fg) }
  // ── Beute ──
  const lootAt = new Map<string, { item: T.Group; glass?: T.Mesh; shards?: T.Mesh; st: LootState; spin: boolean }>()
  const gem = new THREE.MeshPhysicalMaterial({ color: 0xdff4ff, roughness: 0.02, metalness: 0.1, clearcoat: 1, emissive: 0x9fd8ff, emissiveIntensity: 0.35, flatShading: true }), ruby = new THREE.MeshPhysicalMaterial({ color: 0xc41230, roughness: 0.05, clearcoat: 1, emissive: 0x7a0018, emissiveIntensity: 0.5, flatShading: true }), cash = M(0x6f9a63, 0.85), band = M(0xe8dfc4, 0.8)
  for (const m of [gem, ruby]) m.userData.shared = true
  const lootModel = (k: LootKind): T.Group => {
    const g = new THREE.Group(), b = new Batch(THREE)
    const cut = (s: number, m: T.Material, x: number, y: number, z: number) => { b.geo(new THREE.CylinderGeometry(s * 0.55, s, s * 0.35, 8), m, x, y + s * 0.17, z); b.geo(new THREE.ConeGeometry(s, s * 0.95, 8), m, x, y - s * 0.47, z, 0, Math.PI) }
    if (k === 'diamant') { cut(0.13, gem, 0, 0.17, 0); b.geo(new THREE.TorusGeometry(0.07, 0.012, 8, 20), gold, 0, 0.05, 0, 0, Math.PI / 2) }
    else if (k === 'krone') { b.geo(new THREE.CylinderGeometry(0.15, 0.135, 0.07, 24, 1, true), gold, 0, 0.05, 0); b.geo(new THREE.TorusGeometry(0.137, 0.012, 8, 28), gold, 0, 0.02, 0, 0, Math.PI / 2); for (let i = 0; i < 8; i++) { const a = i * 0.785; b.geo(new THREE.ConeGeometry(0.03, i % 2 ? 0.1 : 0.15, 4), gold, Math.cos(a) * 0.147, 0.14, Math.sin(a) * 0.147); b.geo(sphere, i % 2 ? gem : ruby, Math.cos(a) * 0.147, i % 2 ? 0.2 : 0.23, Math.sin(a) * 0.147, 0, 0, 0, [0.016, 0.016, 0.016]) } }
    else if (k === 'kette') { b.geo(new THREE.CylinderGeometry(0.05, 0.12, 0.24, 18), velvet, 0, 0.12, 0); b.geo(sphere, velvet, 0, 0.24, 0, 0, 0, 0, [0.05, 0.04, 0.05]); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, dip = Math.max(0, -Math.sin(a)); b.geo(sphere, i % 2 ? gold : gem, Math.cos(a) * 0.09, 0.19 - dip * 0.09, Math.sin(a) * (0.075 + dip * 0.05), 0, 0, 0, [0.011, 0.011, 0.011]) } cut(0.028, ruby, 0, 0.09, -0.135) }
    else if (k === 'ring') { b.box(velvet, 0.2, 0.08, 0.16, 0, 0.04, 0); b.box(velvet, 0.2, 0.15, 0.03, 0, 0.13, 0.085, 0, 0.25); b.geo(new THREE.TorusGeometry(0.045, 0.008, 8, 24), gold, 0, 0.115, 0); cut(0.026, gem, 0, 0.18, 0) }
    else if (k === 'uhr') { b.geo(sphere, velvet, 0, 0.06, 0, 0, 0, 0, [0.09, 0.06, 0.07]); b.geo(new THREE.TorusGeometry(0.072, 0.017, 8, 26), gold, 0, 0.09, 0, 0, 0.3, 0, [1, 1, 1.9]); b.geo(new THREE.CylinderGeometry(0.047, 0.047, 0.02, 24), gold, 0, 0.165, -0.02, 0, -0.35); b.geo(new THREE.CylinderGeometry(0.039, 0.039, 0.022, 24), white, 0, 0.167, -0.021, 0, -0.35); b.box(dark, 0.005, 0.004, 0.03, 0, 0.18, -0.03, 0.5, -0.35); b.box(dark, 0.005, 0.004, 0.02, 0.007, 0.18, -0.018, -1.2, -0.35) }
    else if (k === 'gold') { for (let r = 0; r < 3; r++) for (let i = 0; i < 4 - r; i++) b.geo(new THREE.CylinderGeometry(0.052, 0.082, 0.07, 4, 1).rotateY(Math.PI / 4), gold, -0.24 + i * 0.16 + r * 0.08, 0.035 + r * 0.071, 0, 0, 0, 0, [1, 1, 2.1]) }
    else { for (let r = 0; r < 3; r++) for (let i = 0; i < 2; i++) { b.box(cash, 0.165, 0.055, 0.08, -0.09 + i * 0.18, 0.03 + r * 0.057, 0, r * 0.05); b.box(band, 0.035, 0.057, 0.082, -0.09 + i * 0.18, 0.03 + r * 0.057, 0, r * 0.05) } }
    b.build(g); return g
  }

  // ── Einrichtung: jedes Teil im eigenen Koordinatensystem, Vorderseite −z ──
  const draw = (f: Fix, g: T.Group, kind: PoiKind): void => {
    const o = new THREE.Group(); o.position.set(f.u, FL, f.v); o.rotation.y = (f.t * Math.PI) / 2; g.add(o)
    const b = new Batch(THREE), [w, d, h] = FIX[f.k], n = f.n
    const box = (m: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0) => b.box(m, sx, sy, sz, x, y, z, ry, rx, rz)
    const face = (m: T.Material, x: number, y: number, z: number, sx: number, sy: number, back = false) => b.geo(new THREE.PlaneGeometry(sx, sy), m, x, y, z, back ? 0 : Math.PI)
    const tube = (m: T.Material, x: number, y: number, z: number, r: number, l: number, ax: 'x' | 'y' | 'z') => b.geo(new THREE.CylinderGeometry(r, r, l, 12), m, x, y, z, 0, ax === 'z' ? Math.PI / 2 : 0, ax === 'x' ? Math.PI / 2 : 0)
    const plate = (m: T.Material, x: number, y: number, z: number, r: number, t: number) => b.geo(new THREE.CylinderGeometry(r, r, t, 22), m, x, y, z, 0, 0, Math.PI / 2)
    switch (f.k) {
      case 'terminal': case 'steelrack': case 'press': case 'weldcell': case 'paintbooth': case 'shipping': case 'line': drawFactoryFix(THREE, b, f.k, FIX[f.k], fabM); break
      case 'cab': case 'hockey': case 'kiosk': drawArcadeFix(THREE, b, f.k, FIX[f.k], n, { M, dark, chrome, lamp: lampM }); break
      case 'bunker': case 'neonwall': case 'markerwall': case 'barrier': case 'arch': drawHallFix(THREE, b, f.k, FIX[f.k], n, { M, dark, chrome, lamp: lampM, sign: (a, w2, h2, bg, fg) => text(a, '', w2, h2, bg, fg, true) }); break
      case 'rail': case 'shoewall': case 'model': case 'cabin': case 'spiegel': case 'tisch': drawModeFix(THREE, b, f.k, FIX[f.k], n, { M, dark, chrome, lamp: lampM }); break
      case 'slot': case 'roulette': case 'cardtable': case 'bar': case 'barwall': drawCasinoFix(THREE, b, f.k, FIX[f.k], n, { M, dark, chrome, gold, lamp: lampM, glass }); break
      case 'gondola': box(M(0x4c4f54, 0.6), 0, h / 2, 0, w, h, 0.5); box(M(0x4c4f54, 0.6), 0, 0.09, 0, w, 0.18, d); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) box(steel, 0, 0.42 + i * 0.4, s * 0.42, w, 0.025, 0.36); for (let i = 0; i < 2; i++) { const x = (i - 0.5) * w * 0.5; face(goodsM[(n + i) % 4], x, h / 2 + 0.09, -0.5, w / 2, h - 0.18); face(goodsM[(n + i + 2) % 4], x, h / 2 + 0.09, 0.5, w / 2, h - 0.18, true) } box(M(LOOK[kind]!.trim, 0.5), 0, h + 0.06, 0, w, 0.12, 0.54); for (const s of [-1, 1]) { box(white, s * (w / 2 + 0.02), h / 2, 0, 0.04, h, d); face(goodsM[(n + 3) % 4], s * w * 0.499, 0, 0, 0.01, 0.01) } break
      case 'fridge': box(M(0x35383c, 0.5), 0, h / 2, 0.06, w, h, d - 0.12); face(coldM[n % 2], 0, h / 2 + 0.05, -d / 2 + 0.1, w - 0.14, h - 0.42); for (const s of [-1, 1]) { b.box(glass, w / 2 - 0.05, h - 0.34, 0.03, s * w * 0.25, h / 2 + 0.05, -d / 2 + 0.02); tube(chrome, s * 0.08, h / 2, -d / 2 - 0.03, 0.014, 0.8, 'y') } box(lampM, 0, h - 0.13, -d / 2 + 0.05, w - 0.2, 0.06, 0.05); box(dark, 0, 0.09, -d / 2 + 0.08, w, 0.18, 0.05); break
      case 'fruit': { box(oak, 0, 0.35, 0, w, 0.7, d); const cols = [0xd23b2a, 0xe08a1e, 0x7fae2e, 0xe5c52f, 0x8c2f57, 0x4d8a35, 0xc96f2a, 0xb8242f]; for (let i = 0; i < 4; i++) for (let j = 0; j < 2; j++) { const x = (i - 1.5) * w * 0.245, z = (j - 0.5) * d * 0.48, y = 0.76 + j * 0.16; box(wood, x, y, z, w * 0.235, 0.14, d * 0.46, 0, -0.18); const m = M(cols[(i + j * 4 + n) % 8], 0.5); for (let k = 0; k < 15; k++) b.geo(new THREE.SphereGeometry(0.062, 8, 6), m, x - 0.22 + (k % 5) * 0.11, y + 0.1 + Math.floor(k / 5) * 0.02, z - 0.2 + Math.floor(k / 5) * 0.19) } for (const s of [-1, 1]) tube(wood, s * (w / 2 - 0.05), 1.4, d / 2 - 0.05, 0.035, 1.5, 'y'); for (let i = 0; i < 8; i++) box(i % 2 ? white : M(0x2f7d46, 0.8), (i - 3.5) * (w / 8), 2.14, 0, w / 8, 0.03, d, 0, 0.22); break }
      case 'checkout': box(M(0xdedcd5, 0.6), 0, 0.42, 0, w * 0.62, 0.84, d); box(rubber, 0, 0.86, -0.4, w * 0.5, 0.05, d * 0.68); box(steel, 0, 0.87, d * 0.32, w * 0.6, 0.05, d * 0.3); box(M(LOOK[kind]!.trim, 0.5), 0, 0.16, 0, w * 0.64, 0.1, d + 0.02); tube(dark, 0.32, 1.1, d * 0.2, 0.025, 0.5, 'y'); box(dark, 0.32, 1.36, d * 0.2, 0.05, 0.28, 0.38, 0.4); b.geo(new THREE.PlaneGeometry(0.33, 0.23), lampM, 0.29, 1.36, d * 0.2, -Math.PI / 2 + 0.4); tube(steel, -0.3, 1.5, -d * 0.42, 0.03, 1.7, 'y'); box(new THREE.MeshBasicMaterial({ color: 0x3ddc6b }), -0.3, 2.4, -d * 0.42, 0.34, 0.34, 0.1); for (let i = 0; i < 4; i++) box(M([0xc2352b, 0x2d6cc0, 0xe4b32c, 0x4f9a4f][i], 0.6), -0.1 + (i % 2) * 0.2, 0.96, -1.2 + i * 0.34, 0.16, 0.16, 0.2, i); break
      case 'freezer': box(white, 0, 0.42, 0, w, 0.84, d); box(M(0x9fc7dc, 0.7), 0, 0.72, 0, w - 0.18, 0.1, d - 0.18); for (let i = 0; i < 10; i++) box(M([0x2f74b5, 0xd9d9dd, 0x4d9a57, 0xc7362c, 0xe0b23a][i % 5], 0.6), -w / 2 + 0.3 + i * 0.23, 0.79, (i % 2 - 0.5) * 0.5, 0.2, 0.1, 0.34, 0.1 * (i % 3)); b.box(glass, w, 0.03, d, 0, 0.9, 0); tube(chrome, 0, 0.93, -d / 2, 0.02, w, 'x'); break
      case 'carts': for (let i = 0; i < 6; i++) { const z = -d / 2 + 0.55 + i * 0.42; for (let k = 0; k < 5; k++) box(steel, 0, 0.55 + k * 0.09, z, 0.52, 0.012, 0.012); for (const s of [-1, 1]) { for (let k = 0; k < 3; k++) box(steel, s * 0.26, 0.55 + k * 0.17, z + 0.25, 0.012, 0.012, 0.62); b.geo(sphere, rubber, s * 0.22, 0.06, z, 0, 0, 0, [0.03, 0.06, 0.06]); box(steel, s * 0.24, 0.3, z + 0.1, 0.02, 0.5, 0.02) } tube(red, 0, 1.02, z + 0.5, 0.02, 0.56, 'x') } break
      case 'treadmill': box(dark, 0, 0.12, 0.1, w, 0.16, d); box(rubber, 0, 0.215, 0.15, w * 0.62, 0.03, d - 0.3); for (const s of [-1, 1]) { box(steel, s * w * 0.4, 0.24, 0.12, 0.09, 0.04, d - 0.1); tube(steel, s * w * 0.42, 0.75, -d / 2 + 0.24, 0.03, 1.15, 'y'); b.geo(new THREE.CylinderGeometry(0.022, 0.022, 0.8, 10), rubber, s * w * 0.42, 1.06, -d / 2 + 0.58, 0, Math.PI / 2 - 0.12) } box(dark, 0, 1.34, -d / 2 + 0.22, w * 0.9, 0.42, 0.08, 0, 0.35); b.geo(new THREE.PlaneGeometry(0.42, 0.24), new THREE.MeshBasicMaterial({ color: 0x2fb7e0 }), 0, 1.37, -d / 2 + 0.268, 0, -0.35); break
      case 'spin': for (const z of [-0.5, 0.5]) box(dark, 0, 0.05, z, 0.5, 0.06, 0.09); box(M(LOOK[kind]!.trim, 0.4), 0, 0.42, 0, 0.07, 0.09, 1, 0, 0.35); plate(steel, 0, 0.42, -0.36, 0.25, 0.05); plate(dark, 0, 0.42, 0.06, 0.1, 0.07); tube(steel, 0, 0.78, 0.36, 0.025, 0.5, 'y'); box(leather, 0, 1.04, 0.38, 0.16, 0.06, 0.28); tube(steel, 0, 0.82, -0.34, 0.025, 0.62, 'y'); tube(dark, 0, 1.14, -0.42, 0.02, 0.5, 'x'); for (const s of [-1, 1]) tube(dark, s * 0.22, 1.16, -0.52, 0.018, 0.22, 'z'); break
      case 'bench': box(leather, 0, 0.45, 0.2, 0.34, 0.1, 1.35); box(steel, 0, 0.22, 0.2, 0.08, 0.36, 1.1); for (const s of [-1, 1]) { box(steel, s * 0.56, 0.55, -0.36, 0.07, 1.1, 0.07); box(steel, s * 0.56, 0.03, -0.1, 0.07, 0.06, 0.8); box(dark, s * 0.56, 1.09, -0.42, 0.06, 0.06, 0.14) } tube(chrome, 0, 1.13, -0.42, 0.016, 2.2, 'x'); for (const s of [-1, 1]) for (const [x, r, m] of [[0.8, 0.23, dark], [0.86, 0.23, M(LOOK[kind]!.trim, 0.5)], [0.92, 0.17, dark]] as const) plate(m, s * x, 1.13, -0.42, r, 0.05); break
      case 'rack': for (const x of [-0.62, 0.62]) for (const z of [-0.5, 0.5]) box(dark, x, h / 2, z, 0.08, h, 0.08); for (const z of [-0.5, 0.5]) box(dark, 0, h - 0.05, z, 1.32, 0.08, 0.08); for (const x of [-0.62, 0.62]) { box(dark, x, h - 0.05, 0, 0.08, 0.08, 1); box(dark, x, 0.05, 0, 0.08, 0.08, 1.4); tube(chrome, x, 0.75, 0, 0.02, 0.95, 'z') } tube(steel, 0, h - 0.16, -0.5, 0.02, 1.3, 'x'); tube(chrome, 0, 1.42, -0.6, 0.016, 2.2, 'x'); for (const s of [-1, 1]) for (let k = 0; k < 3; k++) plate(k === 1 ? red : dark, s * (0.78 + k * 0.06), 1.42, -0.6, 0.24 - (k === 2 ? 0.06 : 0), 0.05); break
      case 'dumbbells': for (const x of [-1, 1]) box(dark, x * (w / 2 - 0.1), 0.55, 0.1, 0.08, 1.1, 0.7); for (let r = 0; r < 3; r++) { const y = 0.24 + r * 0.38, z = 0.18 * r - 0.16; box(steel, 0, y, z, w - 0.1, 0.05, 0.32, 0, 0.2); for (let i = 0; i < 9; i++) { const x = -w / 2 + 0.28 + i * 0.355, q = 0.055 + (i % 5) * 0.007 + (2 - r) * 0.012; tube(chrome, x, y + 0.1, z, 0.015, 0.16, 'z'); for (const s of [-1, 1]) b.geo(new THREE.CylinderGeometry(q, q, 0.09, 8), dark, x, y + 0.1, z + s * 0.1, 0, Math.PI / 2) } } break
      case 'ring': { box(dark, 0, 0.42, 0, w, 0.84, d); box(M(0xcfd3d8, 0.95), 0, 0.87, 0, w - 0.1, 0.08, d - 0.1); box(M(LOOK[kind]!.trim, 0.8), 0, 0.915, 0, 2.2, 0.01, 2.2, Math.PI / 4); const e = w / 2 - 0.35; for (const x of [-1, 1]) for (const z of [-1, 1]) { tube(steel, x * e, 1.5, z * e, 0.06, 1.4, 'y'); box(x === z ? red : M(0x2352a8, 0.7), x * (e - 0.12), 1.65, z * (e - 0.12), 0.2, 1, 0.2, Math.PI / 4) } for (let k = 0; k < 4; k++) for (const s of [-1, 1]) { const m = [red, white, M(0x2352a8, 0.7), white][k]; tube(m, 0, 1.2 + k * 0.29, s * e, 0.024, 2 * e, 'x'); tube(m, s * e, 1.2 + k * 0.29, 0, 0.024, 2 * e, 'z') } break }
      case 'bag': tube(steel, 0, 3.6, 0, 0.012, 2.6, 'y'); b.geo(new THREE.CapsuleGeometry(0.2, 1, 6, 18), leather, 0, 1.45, 0); for (const y of [1.0, 1.45, 1.9]) b.geo(new THREE.TorusGeometry(0.202, 0.012, 6, 24), red, 0, y, 0, 0, Math.PI / 2); break
      case 'reception': box(M(LOOK[kind]!.trim, 0.5), 0, 0.5, -0.1, w, 1, d - 0.35); box(oak, 0, 1.06, -0.1, w + 0.2, 0.08, d - 0.1); for (let i = 0; i < 9; i++) box(dark, -w / 2 + 0.28 + i * 0.48, 0.5, -d / 2 + 0.06, 0.07, 0.9, 0.03); box(lampM, 0, 0.98, -d / 2 + 0.05, w, 0.03, 0.03); box(dark, 1.1, 1.36, 0.1, 0.62, 0.4, 0.04, 0.2); tube(dark, 1.1, 1.14, 0.12, 0.03, 0.14, 'y'); b.geo(new THREE.CylinderGeometry(0.1, 0.07, 0.22, 14), white, -1.5, 1.2, -0.1); for (let i = 0; i < 5; i++) b.geo(sphere, M(0x4c7f37, 0.9), -1.5 + Math.cos(i * 1.3) * 0.08, 1.38, -0.1 + Math.sin(i * 1.3) * 0.08, 0, 0, 0, [0.08, 0.1, 0.08]); break
      case 'lockers': for (let i = 0; i < 8; i++) { const x = -w / 2 + 0.2 + i * 0.4; box(i % 2 ? M(0x5b6470, 0.4, 0.4) : M(LOOK[kind]?.trim ?? 0x445566, 0.45, 0.2), x, h / 2, 0, 0.385, h, d); for (let k = 0; k < 4; k++) box(dark, x, h - 0.22 - k * 0.05, -d / 2 - 0.004, 0.2, 0.012, 0.01); tube(chrome, x + 0.13, h / 2, -d / 2 - 0.02, 0.012, 0.14, 'y') } break
      case 'gunwall': { box(M(0x3b2a1f, 0.8), 0, 1.5, 0.12, w, 2.9, 0.12); for (let i = 0; i < 9; i++) box(M(0x4a3527, 0.8), 0, 0.2 + i * 0.32, 0.05, w, 0.02, 0.02); box(lampM, 0, 2.94, -0.1, w - 0.4, 0.04, 0.12); const L = ['rifle', 'shotgun', 'sniper', 'smg'] as const; for (let r = 0; r < 4; r++) for (let i = 0; i < (r === 3 ? 4 : 2); i++) { const kd = r === 3 ? GUN_ORDER[(i + n) % 2] : L[(r + i + n) % 4], gm = makeGunModel(THREE, kd), S = 1.3; for (const c of [...gm.children] as T.Mesh[]) b.geo(c.geometry, c.material as T.Material, (r === 3 ? -1.5 + i * 1 : -1 + i * 2.05) + 0.3, 2.45 - r * 0.55, -0.02, -Math.PI / 2, 0, 0, [S, S, S]); for (const s of [-0.1, 0.12]) box(steel, (r === 3 ? -1.5 + i : -1 + i * 2.05) + s + 0.2, 2.42 - r * 0.55, 0.02, 0.02, 0.03, 0.1) } break }
      case 'glasscounter': box(M(0x2f241c, 0.5), 0, 0.3, 0, w, 0.6, d); b.box(glass, w - 0.02, 0.42, d - 0.02, 0, 0.82, 0); box(steel, 0, 1.04, 0, w, 0.02, d); box(velvet, 0, 0.62, 0, w - 0.1, 0.03, d - 0.1); box(lampM, 0, 1.0, -d / 2 + 0.05, w - 0.1, 0.02, 0.03); for (let i = 0; i < 4; i++) { const gm = makeGunModel(THREE, GUN_ORDER[(i + n) % 3]); for (const c of gm.children as T.Mesh[]) b.geo(c.geometry, c.material as T.Material, -1.1 + i * 0.72, 0.68, 0.06, -Math.PI / 2, 0, Math.PI / 2 * 0.96, [1.25, 1.25, 1.25]) } break
      case 'dummy': { tube(steel, 0, 0.5, 0, 0.03, 0.9, 'y'); b.geo(new THREE.CylinderGeometry(0.28, 0.3, 0.05, 20), dark, 0, 0.03, 0); b.geo(new THREE.CapsuleGeometry(0.2, 0.38, 6, 16), M(0x8b7a66, 0.8), 0, 1.2, 0, 0, 0, 0, [1.05, 1, 0.72]); box(n % 2 ? M(0x3f4730, 0.9) : dark, 0, 1.2, -0.14, 0.38, 0.44, 0.08); box(n % 2 ? M(0x3f4730, 0.9) : dark, 0, 1.2, 0.14, 0.38, 0.44, 0.08); for (const x of [-0.11, 0, 0.11]) box(M(0x2b2f24, 0.9), x, 1.08, -0.2, 0.09, 0.15, 0.05); b.geo(sphere, M(0x8b7a66, 0.8), 0, 1.68, 0, 0, 0, 0, [0.09, 0.12, 0.1]); b.geo(new THREE.SphereGeometry(0.14, 20, 10, 0, 6.3, 0, 1.7), n % 2 ? M(0x3f4730, 0.7) : dark, 0, 1.71, 0); break }
      case 'crate': for (let i = 0; i < 3; i++) { const y = i < 2 ? 0.25 : 0.72, x = i < 2 ? (i - 0.5) * 0.72 : 0.05; box(M(0x4d5637, 0.85), x, y, 0, 0.68, 0.46, d - 0.1, i === 2 ? 0.2 : 0); box(M(0x3a412a, 0.85), x, y + 0.05, 0, 0.7, 0.04, d - 0.08, i === 2 ? 0.2 : 0); box(steel, x, y + 0.08, -d / 2 + 0.04, 0.1, 0.08, 0.02, i === 2 ? 0.2 : 0) } break
      case 'vitrine': box(M(0x1f1a26, 0.35, 0.2), 0, 0.42, 0, w, 0.84, d); box(gold, 0, 0.86, 0, w + 0.05, 0.05, d + 0.05); box(gold, 0, 0.04, 0, w + 0.03, 0.06, d + 0.03); b.geo(new THREE.CylinderGeometry(0.18, 0.24, 0.12, 24), velvet, 0, 0.94, 0); for (const x of [-1, 1]) for (const z of [-1, 1]) box(gold, x * (w / 2 - 0.01), 1.22, z * (d / 2 - 0.01), 0.025, 0.7, 0.025); for (const z of [-1, 1]) box(gold, 0, 1.57, z * (d / 2 - 0.01), w, 0.025, 0.025); for (const x of [-1, 1]) box(gold, x * (w / 2 - 0.01), 1.57, 0, 0.025, 0.025, d); box(lampM, 0, 1.55, 0, w - 0.3, 0.015, 0.05); break
      case 'showcase': box(M(0x2a2233, 0.4), 0, h / 2, 0.2, w, h, 0.2); box(M(0x2a2233, 0.4), 0, 0.35, 0, w, 0.7, d); box(gold, 0, h - 0.04, 0, w, 0.08, d); for (const s of [-1, 1]) box(gold, s * (w / 2 - 0.02), h / 2, 0, 0.04, h, d); for (const y of [0.98, 1.55]) box(steel, 0, y, 0, w - 0.1, 0.02, d - 0.2); for (const y of [0.72, 1.0, 1.57]) for (let i = 0; i < 4; i++) if (!(y === 1 && (i === 1 || i === 2))) { b.geo(new THREE.CylinderGeometry(0.035, 0.09, 0.18, 14), velvet, -0.9 + i * 0.6, y + 0.1, 0.02); b.geo(new THREE.TorusGeometry(0.06, 0.008, 6, 18), i % 2 ? gold : chrome, -0.9 + i * 0.6, y + 0.11, 0.0, 0, 1.0) } box(lampM, 0, h - 0.1, -0.1, w - 0.3, 0.02, 0.04); break
      case 'jewelcounter': box(M(0x241d2e, 0.35, 0.1), 0, 0.5, 0, w, 1, d - 0.2); box(M(0xe7e0d3, 0.25), 0, 1.03, 0, w + 0.1, 0.07, d); for (let i = 0; i < 6; i++) box(gold, -w / 2 + 0.42 + i * 0.83, 0.5, -d / 2 + 0.09, 0.6, 0.02, 0.02); box(gold, 0, 0.05, 0, w + 0.02, 0.06, d - 0.16); box(velvet, -1, 1.09, -0.1, 0.5, 0.04, 0.34); b.geo(new THREE.TorusGeometry(0.05, 0.007, 6, 18), gold, -1, 1.125, -0.1, 0, Math.PI / 2); tube(gold, 1.6, 1.25, 0.1, 0.015, 0.4, 'y'); b.geo(new THREE.ConeGeometry(0.12, 0.13, 18, 1, true), gold, 1.6, 1.46, 0.1); break
      case 'workbench': box(oak, 0, 0.92, 0, w, 0.09, d); for (const x of [-1, 0, 1]) box(steel, x * (w / 2 - 0.1), 0.45, 0, 0.09, 0.88, d - 0.2); box(M(0xb13a24, 0.5), w / 2 - 0.75, 0.5, 0, 0.7, 0.72, d - 0.2); for (let i = 0; i < 4; i++) box(chrome, w / 2 - 0.75, 0.24 + i * 0.17, -d / 2 + 0.08, 0.4, 0.02, 0.03); box(M(0x51565c, 0.7), 0, 1.75, d / 2 - 0.05, w, 1.4, 0.05); for (let i = 0; i < 15; i++) { const x = -w / 2 + 0.3 + i * 0.29, y = 1.5 + (i % 3) * 0.3; if (i % 3 === 0) b.geo(new THREE.TorusGeometry(0.07, 0.016, 6, 16), chrome, x, y, d / 2 - 0.1); else { box(i % 2 ? red : dark, x, y - 0.1, d / 2 - 0.1, 0.035, 0.14, 0.03); box(chrome, x, y + 0.06, d / 2 - 0.1, 0.018, 0.2, 0.012) } } b.geo(new THREE.TorusGeometry(0.32, 0.025, 8, 30), rubber, -1.2, 0.99, 0, 0, Math.PI / 2); box(dark, 0.3, 1.06, 0, 0.24, 0.16, 0.2); break
      case 'repair': { tube(steel, 0.32, 0.8, 0.1, 0.035, 1.6, 'y'); box(dark, 0.32, 0.03, 0.1, 0.6, 0.05, 0.7); tube(steel, 0.16, 1.45, 0.1, 0.025, 0.34, 'x'); const m = buildBicycle(THREE, n % 2 ? 'rennrad' : 'fully', n % 2 ? '#c2352b' : '#2f6db3'); const rider = m.userData.rider as T.Object3D | undefined; if (rider) rider.visible = false; m.position.set(0, 0.55, 0); o.add(m); break }
      case 'accwall': { box(M(0x46505a, 0.8), 0, h / 2, 0.24, w, h, 0.1); for (let r = 0; r < 4; r++) box(oak, 0, 0.3 + r * 0.62, 0, w, 0.04, 0.42); const cs = [0xd93a2b, 0x2a66b8, 0xe7c32c, 0x1e1f22, 0x3f9a4f, 0xf0efea]; for (let i = 0; i < 8; i++) { const x = -w / 2 + 0.3 + i * 0.54; b.geo(new THREE.SphereGeometry(0.15, 16, 9, 0, 6.3, 0, 1.6), M(cs[(i + n) % 6], 0.35), x, 1.58, 0, 0, 0, 0, [0.85, 0.8, 1.15]); box(M(cs[(i * 2 + n) % 6], 0.7), x, 1.1, 0, 0.34, 0.28, 0.2); b.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 12), M(cs[(i + 3) % 6], 0.4), x - 0.1, 0.46, 0); b.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.24, 12), M(cs[(i + 1) % 6], 0.4), x + 0.08, 0.46, 0) } for (let i = 0; i < 6; i++) b.geo(new THREE.TorusGeometry(0.29, 0.026, 8, 30), rubber, -w / 2 + 0.45 + i * 0.7, 2.42, 0.05 + (i % 2) * 0.08); break }
      case 'plant': b.geo(new THREE.CylinderGeometry(0.26, 0.18, 0.5, 20), white, 0, 0.25, 0); for (let i = 0; i < 16; i++) { const a = i * 2.4, r = 0.1 + (i % 4) * 0.05; b.geo(sphere, M(i % 3 ? 0x3f7033 : 0x56883f, 0.9), Math.cos(a) * r, 0.8 + (i % 5) * 0.11, Math.sin(a) * r, a, 0.5, 0, [0.05, 0.24, 0.11]) } break
      case 'sofa': box(M(0x3f4652, 0.95), 0, 0.27, 0, w, 0.3, d); box(M(0x3f4652, 0.95), 0, 0.6, d / 2 - 0.12, w, 0.5, 0.22, 0, 0.12); for (const s of [-1, 1]) { box(M(0x3f4652, 0.95), s * (w / 2 - 0.11), 0.44, 0, 0.22, 0.4, d); box(M(0x4d5563, 0.95), s * 0.54, 0.46, -0.08, 1.02, 0.14, 0.7); box(M(0xc79a4b, 0.95), s * 0.85, 0.64, 0.18, 0.36, 0.34, 0.12, 0, 0.3) } break
      case 'teller': box(M(0x5a3a24, 0.4), 0, 0.52, 0, w, 1.04, d - 0.3); box(M(0xe4dfd4, 0.2), 0, 1.07, 0, w, 0.07, d); for (const x of [-1, 0, 1]) box(gold, x * (w / 2 - 0.04), 1.7, -0.1, 0.05, 1.25, 0.05); for (const x of [-1, 1]) b.box(glass, w / 2 - 0.1, 1.05, 0.03, x * w * 0.25, 1.75, -0.1); box(gold, 0, 2.32, -0.1, w, 0.05, 0.05); for (const x of [-1.5, 1.5]) { box(dark, x + 0.6, 1.32, 0.3, 0.5, 0.34, 0.04); tube(dark, x + 0.6, 1.14, 0.32, 0.025, 0.1, 'y'); box(steel, x, 1.12, -0.1, 0.4, 0.03, 0.24) } for (let i = 0; i < 7; i++) box(gold, -w / 2 + 0.45 + i * 0.85, 0.52, -d / 2 + 0.14, 0.03, 0.9, 0.02); break
      case 'boxes': for (let i = 0; i < 12; i++) for (let k = 0; k < 7; k++) { const x = -w / 2 + 0.25 + i * 0.5, y = 0.3 + k * 0.42; box((i + k) % 5 ? M(0xa4a9ae, 0.28, 0.85, 0.12) : M(0x8d9298, 0.3, 0.85, 0.12), x, y, 0, 0.47, 0.39, d); b.geo(new THREE.CylinderGeometry(0.03, 0.03, 0.02, 12), gold, x + 0.13, y, -d / 2 - 0.01, 0, Math.PI / 2); box(dark, x - 0.08, y + 0.08, -d / 2 - 0.004, 0.14, 0.05, 0.01) } break
      case 'goldshelf': for (const y of [0.35, 0.98]) box(steel, 0, y, 0, w, 0.04, d); for (const x of [-1, 1]) for (const z of [-1, 1]) tube(steel, x * (w / 2 - 0.04), 0.5, z * (d / 2 - 0.04), 0.025, 1, 'y'); for (let i = 0; i < 5; i++) b.geo(new THREE.CylinderGeometry(0.05, 0.08, 0.07, 4).rotateY(Math.PI / 4), gold, -0.8 + i * 0.4, 0.41, 0, 0, 0, 0, [1, 1, 2]); break
      case 'trolley': for (const y of [0.3, 0.92]) box(chrome, 0, y, 0, w, 0.03, d); for (const x of [-1, 1]) for (const z of [-1, 1]) { tube(chrome, x * (w / 2 - 0.03), 0.55, z * (d / 2 - 0.03), 0.018, 0.9, 'y'); b.geo(sphere, rubber, x * (w / 2 - 0.03), 0.06, z * (d / 2 - 0.03), 0, 0, 0, [0.03, 0.06, 0.06]) } for (let i = 0; i < 8; i++) box(cash, -0.6 + (i % 4) * 0.38, 0.36 + Math.floor(i / 4) * 0.08, 0, 0.3, 0.07, 0.5); break
      case 'desk': box(M(0x5a3a24, 0.4), 0, 0.74, 0, w, 0.06, d); for (const s of [-1, 1]) box(M(0x4a2f1d, 0.5), s * (w / 2 - 0.25), 0.36, 0, 0.42, 0.7, d - 0.15); box(dark, 0.4, 1.02, -0.1, 0.6, 0.38, 0.04); tube(dark, 0.4, 0.82, -0.08, 0.025, 0.12, 'y'); box(white, -0.45, 0.78, 0.1, 0.3, 0.01, 0.4, 0.2); box(M(0x23262c, 0.9), 0, 0.5, 0.95, 0.5, 0.09, 0.5); box(M(0x23262c, 0.9), 0, 0.88, 1.2, 0.48, 0.62, 0.08); tube(steel, 0, 0.25, 0.95, 0.03, 0.45, 'y'); break
    }
    b.build(o)
  }

  const fx: { pivot?: T.Group; wheel?: T.Group; ang: number; open: number; want: number; rig?: T.Group; bit?: T.Object3D } = { ang: 0, open: 0, want: 0 }
  // je Laden ein Auftrag (nächster zuerst)
  for (const p of [...pois()].sort((a, b) => Math.hypot(a.x, a.z) - Math.hypot(b.x, b.z))) if (p.fix) stages.add(() => {
    const b = p.b, swap = (p.rot ?? 0) % 2 === 1, W = (swap ? b.d : b.w) / 2, D = (swap ? b.w : b.d) / 2, H = b.h
    const g = new THREE.Group(); g.position.set(b.x, 0, b.z); g.rotation.y = ((p.rot ?? 0) * Math.PI) / 2; root.add(g)
    const inside = new THREE.Group(); inside.position.copy(g.position); inside.rotation.copy(g.rotation); root.add(inside); inside.userData.lod = [0, p.kind === 'bank' ? 140 : 110, b.x, b.z]
    for (const f of p.fix!) draw(f, inside, p.kind)
    if (b.shop) shell(p, g, inside, W, D, H); else vault(g, W, D)
    if (p.kind === 'paintball') hallDecor(THREE, g, inside, W, D, H, FL, (a, w2, h2, bg, fg) => text(a, '', w2, h2, bg, fg, true))
    // Personal hinter dem Tresen
    const staff: Array<[number, number, string, number]> = p.kind === 'shop' ? [[2.9, -D + 6.6, '#2f7d46', 5], [11.7, -D + 6.6, '#2f7d46', 9]] : p.kind === 'gym' ? [[-W + 17.6, -D + 7.9, '#e0457b', 12]] : p.kind === 'weapons' ? [[-1, D - 4.4, '#4a3b2a', 20]] : p.kind === 'jewel' ? [[2, D - 2, '#1c1a24', 27], [7, D - 2, '#1c1a24', 14]] : p.kind === 'bikes' ? [[-W + 14.5, D - 4.6, '#79ab1f', 8]] : p.kind === 'cars' ? [[10, D - 4.6, '#1d4f78', 6], [18, D - 4.6, '#1d4f78', 15]] : p.kind === 'factory' ? [[-W + 16, -D + 8.4, '#e08a1e', 4], [17, -D + 4.6, '#2b5f8f', 13], [4, D - 9.6, '#2b5f8f', 21], [-12, D - 9.6, '#e08a1e', 9]] : [[-12, -D + 13, '#23304f', 3], [0, -D + 13, '#23304f', 17], [12, -D + 13, '#23304f', 22]]
    for (const [u, v, shirt, seed] of staff) { const m = makeHuman(THREE, { shirt, pants: '#20242c', seed }); m.position.set(u, FL, v); m.rotation.y = Math.PI; const q = m.userData as Record<string, T.Group>; for (const s of ['L', 'R']) { q[`arm${s}`].rotation.x = -0.55; q[`elbow${s}`].rotation.x = -0.95 } inside.add(m) }
    mergeSame(THREE, inside)
    const shared = new THREE.Group(); inside.add(shared)
    if (p.kind === 'factory') { const at = (k: string) => { const f = p.fix!.find((q) => q.k === k)!; return { u: f.u, v: f.v } }; fabFx = buildFactoryFx(THREE, FL, { presse: at('press'), schweiss: at('weldcell'), band: at('line') }, 58, fabM); fabIn = inside; inside.add(fabFx.group) }
    // Beute: eigene Teile, damit sie einzeln verschwinden können
    for (const [i, l] of (p.loot ?? []).entries()) {
      const c = Math.cos(-g.rotation.y), s = Math.sin(-g.rotation.y), dx = l.x - b.x, dz = l.z - b.z, u = dx * c + dz * s, v = -dx * s + dz * c, item = lootModel(l.kind)
      item.position.set(u, FL + l.y - (l.glass && l.y < 1.2 ? 0.11 : 0.05), v); const e: { item: T.Group; glass?: T.Mesh; shards?: T.Mesh; st: LootState; spin: boolean } = { item, st: 'da', spin: l.kind === 'diamant' || l.kind === 'krone' }; shared.add(item)
      if (l.glass) {
        const show = p.kind === 'jewel' && Math.abs(u) > W - 2, gw = show ? 0.5 : 1.44, gd = show ? 2.4 : 0.84, gy = show ? 1.5 : 1.22, gh = show ? 1.5 : 0.66
        e.glass = new THREE.Mesh(new THREE.BoxGeometry(gw, gh, gd), glass); e.glass.position.set(u, FL + gy, v); shared.add(e.glass)
        const sb = new Batch(THREE), sg = new THREE.Group(); for (let k = 0; k < 34; k++) { const a = k * 2.4, r = 0.15 + (k % 9) * 0.1; sb.geo(new THREE.CircleGeometry(0.03 + (k % 4) * 0.018, 3), glassBits(), Math.cos(a) * r * 1.2, k % 3 ? 0.012 : gy - gh / 2 - 0.02, Math.sin(a) * r, a, -Math.PI / 2 + 0.1 * (k % 3)) }
        sb.build(sg); e.shards = sg.children[0] as T.Mesh; e.shards.position.set(u, FL, v); e.shards.visible = false; shared.add(e.shards)
      }
      lootAt.set(l.id, e); void i
    }
    setShadow(g); setShadow(inside, false, true)
  })
  function glassBits(): T.Material { return (bits ??= new THREE.MeshStandardMaterial({ color: 0xd8eef8, roughness: 0.05, metalness: 0.4, side: THREE.DoubleSide, transparent: true, opacity: 0.7 })) }

  /** Ladenbau: Glasfront mit Sprossen, Wände, Decke mit Leuchten, Dach mit Technik, Schriftzug, Vordach */
  function shell(p: Poi, g: T.Group, inside: T.Group, W: number, D: number, H: number): void {
    const K = LOOK[p.kind]!, o = new THREE.Group(), n = new THREE.Group(); g.add(o); inside.add(n)
    const b = new Batch(THREE), q = new Batch(THREE), L = layoutOf(p.b), T0 = 0.5
    const wallM = withSurface(THREE, new THREE.MeshStandardMaterial({ color: K.wall, roughness: 0.9 }), K.surf, { bump: 0.02, tint: 0.5, macro: 0.3 }), trim = new THREE.MeshStandardMaterial({ color: K.trim, roughness: 0.45, metalness: 0.25 }), frame = new THREE.MeshStandardMaterial({ color: 0x24272b, roughness: 0.4, metalness: 0.7 }), roofM = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x77797a, roughness: 0.95 }), 'concrete', { bump: 0.01, snow: true })
    const inner = M(p.kind === 'gym' ? 0x8b8f97 : p.kind === 'jewel' ? 0x9a8a92 : p.kind === 'weapons' ? 0xb09a80 : 0xe4e1d8, 0.9, 0, 0.12), ceil = M(p.kind === 'gym' ? 0x5b5e64 : 0xefeee9, 0.95, 0, 0.2)
    const floorM = new THREE.MeshStandardMaterial({ color: K.floor, roughness: p.kind === 'jewel' ? 0.25 : 0.55, emissive: K.floor, emissiveIntensity: 0.1 }); withSurface(THREE, floorM, p.kind === 'bikes' || p.kind === 'weapons' ? 'wood' : 'concrete', { bump: 0.004, tint: 0.35, macro: 0.2 })
    // Boden, Seiten- und Rückwand (außen Putz/Klinker, innen eigener Anstrich)
    b.box(floorM, W * 2 - 0.2, 0.1, D * 2 - 0.2, 0, FL - 0.05, 0); b.box(frame, W * 2 + 0.5, 0.42, D * 2 + 0.5, 0, 0.03, 0)
    b.box(wallM, W * 2, H, T0 * 0.6, 0, H / 2, D - T0 * 0.3); q.box(inner, W * 2 - 0.6, H - 0.4, 0.05, 0, H / 2, D - T0 * 0.6 - 0.03)
    for (const s of [-1, 1]) { b.box(wallM, T0 * 0.6, H, D * 2, s * (W - T0 * 0.3), H / 2, 0); q.box(inner, 0.05, H - 0.4, D * 2 - 0.6, s * (W - T0 * 0.6 - 0.03), H / 2, 0) }
    // Glasfront: Türöffnung bei u0, Sprossen alle ~3 m, Sockel, Oberlicht
    const u0 = -W + 10, dh = 3, top = Math.min(4.4, H - 1.5), z = -D + 0.18, panes = (a: number, c: number) => { const k = Math.max(1, Math.round((c - a) / 3)); for (let i = 0; i < k; i++) { const x0 = a + ((c - a) * i) / k, x1 = a + ((c - a) * (i + 1)) / k; b.box(glass, x1 - x0 - 0.06, top - 0.75, 0.04, (x0 + x1) / 2, FL + 0.4 + (top - 0.75) / 2, z); b.box(frame, 0.09, top, 0.16, x1, FL + top / 2, z) } b.box(frame, 0.09, top, 0.16, a, FL + top / 2, z); b.box(trim, c - a, 0.42, 0.24, (a + c) / 2, FL + 0.2, z); b.box(frame, c - a, 0.07, 0.14, (a + c) / 2, FL + dh, z) }
    panes(-W + 0.35, u0 - 1.6); panes(u0 + 1.6, W - 0.35)
    for (const s of [-1, 1]) { b.box(frame, 0.16, dh, 0.22, u0 + s * 1.62, FL + dh / 2, z); b.box(glass, 1.3, dh - 0.12, 0.05, u0 + s * 1.62 + s * -0.02, FL + dh / 2, z + 0.7, Math.PI / 2 - s * 0.25); b.cyl(chrome, 0.02, 0.02, 0.9, u0 + s * 1.5, FL + 1.2, z + 0.95, 10) }
    b.box(glass, 3.2, top - dh - 0.1, 0.04, u0, FL + dh + (top - dh) / 2, z); b.box(frame, 3.4, 0.12, 0.24, u0, FL + dh, z); b.box(rubber, 2.8, 0.02, 1.6, u0, FL + 0.012, -D + 1.6)
    // Blende mit Schriftzug, Vordach, Lichtleiste
    b.box(wallM, W * 2, H - top - FL + 0.02, 0.5, 0, (H + top + FL) / 2, -D + 0.25); b.box(trim, W * 2 + 0.2, 0.28, 0.36, 0, FL + top, -D + 0.02); b.box(frame, W * 2 + 0.4, 0.14, 1.9, 0, FL + top - 0.14, -D - 0.75); b.box(lampM, W * 2 - 1, 0.03, 0.12, 0, FL + top - 0.23, -D - 1.2)
    const sh = Math.min(1.9, H - top - FL + 0.5), sw = Math.min(W * 1.2, sh * 7.2)
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(sw, sh), text(K.text, K.sub, sw, sh, K.sign, K.fg, true)); sg.rotation.y = Math.PI; sg.position.set(0, H - sh / 2 + 0.75, -D - 0.36); o.add(sg); b.box(frame, sw + 0.24, sh + 0.24, 0.24, 0, H - sh / 2 + 0.75, -D - 0.23)
    // Flachdach mit Attika, Lüftung und Oberlichtern
    b.box(roofM, W * 2 - 0.3, 0.3, D * 2 - 0.3, 0, H - 0.17, 0); for (const s of [-1, 1]) { b.box(trim, 0.4, 0.7, D * 2 + 0.2, s * W, H + 0.12, 0); b.box(trim, W * 2 + 0.2, 0.7, 0.4, 0, H + 0.12, s * D) }
    b.box(M(0xb6babd, 0.5, 0.4, 0), 3.2, 1.5, 2.2, W * 0.45, H + 0.75, D * 0.35); b.geo(new THREE.CylinderGeometry(0.75, 0.75, 0.1, 24), dark, W * 0.45, H + 1.53, D * 0.35); b.box(M(0xb6babd, 0.5, 0.4, 0), 1.6, 1, 1.6, -W * 0.5, H + 0.5, D * 0.5); for (let i = 0; i < 3; i++) b.box(M(0x9fc4d6, 0.1, 0.4, 0.1), 2, 0.35, 1.4, -W * 0.5 + i * W * 0.35, H + 0.12, -D * 0.25)
    // Decke mit Leuchtfeldern
    const cy = H - 0.36, kx = Math.max(2, Math.round(W / 4.5)), kz = Math.max(2, Math.round(D / 4.5)); q.box(ceil, W * 2 - 0.7, 0.06, D * 2 - 0.7, 0, cy, 0); for (let i = 0; i < kx; i++) for (let j = 0; j < kz; j++) q.box(lampM, p.kind === 'gym' ? 0.16 : 1.2, 0.04, p.kind === 'gym' ? 3.4 : 0.5, -W + ((i + 0.5) * 2 * W) / kx, cy - 0.05, -D + ((j + 0.5) * 2 * D) / kz)
    // Obergeschoss (Fahrradlädle): Platte mit Treppenloch und Stufen
    if (L.floors > 1) { const c = new THREE.Group(); c.rotation.y = -g.rotation.y; o.add(c); floors(c, p) }
    // Besonderheiten je Laden
    const pic = (t1: string, t2: string, w: number, h: number, x: number, y: number, zz: number, ry: number, bg: string, fg: string) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), text(t1, t2, w, h, bg, fg)); m.position.set(x, y, zz); m.rotation.y = ry; n.add(m) }
    if (p.kind === 'shop') { pic('MILCH & KÄSE', 'gekühlt', 8, 1, -6, 3.4, D - 0.4, Math.PI, '#1d5f86', '#eaf7ff'); pic('GETRÄNKE', '', 6, 1, 8, 3.4, D - 0.4, Math.PI, '#8a2b20', '#fff3dd'); pic('OBST & GEMÜSE', 'täglich frisch', 7, 1.1, -W + 0.4, 3.4, 1.4, Math.PI / 2, '#2f7d46', '#fdf9dc'); for (let i = 0; i < 3; i++) { b.box(chrome, 0.05, 0.05, 1.8, W - 8 + i * 0.6, 0.9, -D - 2.2) } for (let i = 0; i < 6; i++) q.box(M(i % 2 ? 0xe8b923 : 0xc9372c, 0.7), 1.5, 0.7, 0.03, -W + 6 + i * 4.6, 4.4, -2.6) }
    else if (p.kind === 'gym') { const mir = new THREE.MeshStandardMaterial({ color: 0xb9c6cf, roughness: 0.03, metalness: 1 }); mir.userData.shared = true; for (let i = 0; i < 6; i++) q.box(mir, 2.8, 2.9, 0.04, -11.5 + i * 2.9, 2.5, D - 0.42); q.box(M(0xe0457b, 0.6, 0, 0.6), W * 1.7, 0.12, 0.05, 0, 4.4, D - 0.43); pic('NUR NOCH EINE WIEDERHOLUNG', '', 12, 1.1, W - 0.4, 4.4, 0, -Math.PI / 2, '#26282d', '#ff7aa8'); q.box(M(0x55585e, 0.95), W * 1.9, 0.02, D * 1.5, 0, FL + 0.01, 2) }
    else if (p.kind === 'weapons') { pic('ERST DENKEN, DANN HANDELN', 'Verkauf nur an Inhaber eines Waffenscheins', 7, 1, 0, H - 0.95, D - 0.4, Math.PI, '#2a2019', '#ffce7a'); for (const s of [-1, 1]) for (let i = 0; i < 6; i++) b.box(frame, 0.05, top - 0.7, 0.05, s > 0 ? 1 + i * 2.1 : -W + 1 + i * 1.1, FL + top / 2 + 0.1, z + 0.1) }
    else if (p.kind === 'jewel') { q.box(M(0x6e1f33, 0.95), 2.6, 0.02, 15, u0, FL + 0.012, -D + 9); for (const [x, zz] of [[-4.5, -1], [5, -1]] as const) { q.cyl(gold, 0.015, 0.015, 1.1, x, H - 0.9, zz, 8); q.geo(new THREE.TorusGeometry(0.62, 0.025, 8, 36), gold, x, H - 1.45, zz, 0, Math.PI / 2); q.geo(new THREE.TorusGeometry(0.34, 0.02, 8, 30), gold, x, H - 1.75, zz, 0, Math.PI / 2); for (let i = 0; i < 26; i++) { const a = i * 0.483, r = i % 2 ? 0.62 : 0.34; q.geo(new THREE.OctahedronGeometry(0.045), lampM, x + Math.cos(a) * r, H - (i % 2 ? 1.56 : 1.86), zz + Math.sin(a) * r, 0, 0, 0, [0.7, 1.6, 0.7]) } } for (const s of [-1, 1]) for (const x of s < 0 ? [-W + 0.7, u0 - 2] : [u0 + 2, W - 0.7]) b.geo(new THREE.CylinderGeometry(0.26, 0.3, top, 20), M(0xe8e2d5, 0.35, 0, 0.05), x, FL + top / 2, -D - 0.25) }
    else if (p.kind === 'factory') { const y = M(0xe8b21e, 0.5, 0.2); for (const v of [-9, 9]) q.box(steel, W * 2 - 1, 0.3, 0.25, 0, H - 1.5, v); q.box(y, 0.7, 0.6, 18.6, 6, H - 1.15, 0); q.box(dark, 1, 0.5, 1, 6, H - 1.6, -5); q.cyl(steel, 0.03, 0.03, 2.2, 6, H - 2.9, -5, 8); for (let i = 0; i < 7; i++) for (const v of [-9, 9]) q.box(steel, 0.25, 1, 0.25, -W + 5 + i * 10.4, H - 0.9, v); pic('SICHERHEIT GEHT VOR', 'Helm · Handschuhe · Köpfchen', 14, 1.6, 0, 5.6, D - 0.4, Math.PI, '#1a2733', '#ffd24a'); for (const v of [-7.2, -6.9]) q.box(y, W * 1.7, 0.012, 0.12, 0, FL + 0.012, v); for (const x of [-W * 0.55, -W * 0.38]) { b.cyl(M(0x9a5a44, 0.9, 0, 0), 1.1, 1.4, 9, x, H + 4.4, D * 0.45, 20); b.cyl(M(0xd9d2c5, 0.9, 0, 0), 1.14, 1.16, 1, x, H + 7.6, D * 0.45, 20) } }
    else if (p.kind === 'bikes') { for (let i = 0; i < 4; i++) { const m = buildBicycle(THREE, ['rennrad', 'gravel', 'hardtail', 'fully'][i], ['#c2352b', '#2f6db3', '#79ab1f', '#e0a020'][i]); const r = m.userData.rider as T.Object3D | undefined; if (r) r.visible = false; m.position.set(-W + 19 + i * 3.4, 3.35, D - 1.2); m.rotation.y = Math.PI / 2; m.rotation.z = 0; n.add(m) } for (let i = 0; i < 5; i++) b.geo(new THREE.TorusGeometry(0.42, 0.03, 8, 24, Math.PI), chrome, u0 + 4 + i * 1, 0.27, -D - 2.6, Math.PI / 2) }
    for (const s of p.solids) if (!s.ghost && s.h > 0.01) { const c = Math.cos(-g.rotation.y), sn = Math.sin(-g.rotation.y), dx = (s.x0 + s.x1) / 2 - p.b.x, dz = (s.z0 + s.z1) / 2 - p.b.z, sx = s.x1 - s.x0, sz = s.z1 - s.z0, sw2 = (p.rot ?? 0) % 2 === 1; q.box(M(s.color, 0.7), sw2 ? sz : sx, s.h, sw2 ? sx : sz, dx * c + dz * sn, (s.y0 ?? 0) + s.h / 2 + (s.y0 ? 0 : FL), -dx * sn + dz * c) }
    // Hof hinter dem Laden
    b.box(M(0x6c5a48, 0.9, 0, 0), 2.6, 1.3, 1.4, W - 3, 0.85, D + 1.6); b.box(M(0x35604a, 0.7, 0, 0), 1.8, 1.3, 1.1, W - 6.4, 0.85, D + 1.4); b.box(frame, 1.3, 2.3, 0.08, -W + 4, 1.4, D + 0.02)
    b.build(o); q.build(n)
  }
  function floors(c: T.Group, p: Poi): void {
    const L = layoutOf(p.b), b = new Batch(THREE), B = p.b, x0 = -B.w / 2 + 0.3, x1 = B.w / 2 - 0.3, z0 = -B.d / 2 + 0.3, z1 = B.d / 2 - 0.3, m = M(0xa98258, 0.6), rail = steel
    for (const f of L.flights) {
      const ax = f.lane.x1 - f.lane.x0 > f.lane.z1 - f.lane.z0, a = f.lo + (f.dir === 1 ? 0.38 : 0) * (f.hi - f.lo), e = f.lo + (f.dir === 1 ? 1 : 0.62) * (f.hi - f.lo), y1 = (f.k + 1) * L.fh
      const h = ax ? { x0: a - B.x, x1: e - B.x, z0: f.lane.z0 - B.z, z1: f.lane.z1 - B.z } : { x0: f.lane.x0 - B.x, x1: f.lane.x1 - B.x, z0: a - B.z, z1: e - B.z }
      const slab = (xa: number, xb: number, za: number, zb: number) => { if (xb - xa > 0.02 && zb - za > 0.02) b.box(m, xb - xa, 0.3, zb - za, (xa + xb) / 2, y1 - 0.15, (za + zb) / 2) }
      slab(x0, x1, z0, h.z0); slab(x0, x1, h.z1, z1); slab(x0, h.x0, h.z0, h.z1); slab(h.x1, x1, h.z0, h.z1)
      const N = 25, len = f.hi - f.lo; for (let i = 0; i < N; i++) { const t0 = i / N, t1 = (i + 1) / N, p0 = f.lo + (f.dir === 1 ? t0 : 1 - t1) * len + len / N / 2, y = f.k * L.fh + ((i + 1) / N) * L.fh; const lw = ax ? f.lane.z1 - f.lane.z0 : f.lane.x1 - f.lane.x0; b.box(oak, ax ? len / N + 0.03 : lw, 0.07, ax ? lw : len / N + 0.03, ax ? p0 - B.x : (f.lane.x0 + f.lane.x1) / 2 - B.x, y - 0.035, ax ? (f.lane.z0 + f.lane.z1) / 2 - B.z : p0 - B.z); if (i % 4 === 0) for (const s of [-1, 1]) b.box(rail, 0.04, 0.95, 0.04, ax ? p0 - B.x : (s < 0 ? f.lane.x0 : f.lane.x1) - B.x, y + 0.47, ax ? (s < 0 ? f.lane.z0 : f.lane.z1) - B.z : p0 - B.z) }
      for (const [xa, xb, za, zb] of [[h.x0, h.x1, h.z0, h.z0], [h.x0, h.x1, h.z1, h.z1]]) { b.box(rail, xb - xa || 0.05, 0.05, zb - za || 0.05, (xa + xb) / 2, y1 + 1, (za + zb) / 2) }
    }
    b.build(c)
  }

  /** Tresorraum der Bank: Stahlbeton, Decke, runde Tür mit Bolzen und Drehkreuz, Bohrer */
  function vault(g: T.Group, W: number, D: number): void {
    const R = vaultRoom(W, D), b = new Batch(THREE), conc = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x7d8186, roughness: 0.7, metalness: 0.2, emissive: 0x7d8186, emissiveIntensity: 0.12 }), 'concrete', { bump: 0.01, tint: 0.4 }), st = M(0x8f969d, 0.28, 0.9, 0.1)
    for (const [a, c, v0, v1] of R.walls) b.box(conc, c - a, R.h, v1 - v0, (a + c) / 2, FL + R.h / 2, (v0 + v1) / 2)
    const u0 = R.walls[0][0], [g0, g1, v0, v1] = R.gate, gu = (g0 + g1) / 2, dh = 3.3, cw = W - 0.5 - u0; b.box(conc, cw, 0.4, D - 0.5 - v0, u0 + cw / 2, FL + R.h + 0.2, (v0 + D - 0.5) / 2); b.box(conc, g1 - g0, R.h - dh, v1 - v0, gu, FL + dh + (R.h - dh) / 2, (v0 + v1) / 2)
    b.box(M(0x565b60, 0.35, 0.6, 0.1), cw - 0.8, 0.02, D - 1.6 - v0, u0 + cw / 2 + 0.2, FL + 0.02, (v0 + 0.8 + D - 0.5) / 2); for (const x of [-3.4, 3.4]) b.box(lampM, 0.4, 0.05, 8, u0 + cw / 2 + x, FL + R.h - 0.05, v0 + 7.5)
    for (const s of [-1, 1]) b.box(st, 0.35, dh, 1.02, gu + s * 2.1, FL + dh / 2, (v0 + v1) / 2); b.box(st, 4.55, 0.35, 1.02, gu, FL + dh + 0.1, (v0 + v1) / 2)
    const sg = new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.62), text('TRESOR', '', 4.6, 0.62, '#2b2f34', '#f2c14e')); sg.rotation.y = Math.PI; sg.position.set(gu, FL + R.h - 0.36, v0 - 0.03); g.add(sg); b.build(g)
    const pivot = new THREE.Group(); pivot.position.set(g1 + 0.02, FL, v0 + 0.1); g.add(pivot); const db = new Batch(THREE), cx = -(g1 - g0) / 2
    db.box(st, g1 - g0 - 0.08, dh - 0.06, 0.55, cx, dh / 2, 0.05); db.geo(new THREE.CylinderGeometry(1.45, 1.45, 0.16, 48), M(0xa7adb3, 0.22, 0.95, 0.1), cx, dh / 2, -0.28, 0, Math.PI / 2); db.geo(new THREE.TorusGeometry(1.45, 0.07, 10, 48), chrome, cx, dh / 2, -0.34); db.geo(new THREE.TorusGeometry(1.0, 0.03, 8, 40), gold, cx, dh / 2, -0.37)
    for (let i = 0; i < 16; i++) { const a = (i / 16) * 6.283; db.geo(new THREE.SphereGeometry(0.05, 10, 8), gold, cx + Math.cos(a) * 1.24, dh / 2 + Math.sin(a) * 1.24, -0.36) } for (const y of [0.6, 1.65, 2.7]) db.geo(new THREE.CylinderGeometry(0.09, 0.09, 0.7, 14), chrome, cx * 2 + 0.1, y, 0.08, 0, 0, Math.PI / 2); for (const y of [0.7, 2.6]) db.geo(new THREE.CylinderGeometry(0.13, 0.13, 0.5, 14), st, 0, y, -0.3)
    db.build(pivot)
    const wheel = new THREE.Group(); wheel.position.set(cx, dh / 2, -0.52); const wb = new Batch(THREE); wb.geo(new THREE.TorusGeometry(0.5, 0.045, 10, 34), chrome); for (let i = 0; i < 3; i++) wb.geo(new THREE.CylinderGeometry(0.03, 0.03, 1.2, 10), chrome, 0, 0, 0, 0, 0, (i * Math.PI) / 3); wb.geo(new THREE.CylinderGeometry(0.13, 0.13, 0.2, 18), gold, 0, 0, 0, 0, Math.PI / 2); wb.build(wheel); pivot.add(wheel)
    // Bohrgestell
    const rig = new THREE.Group(); rig.visible = false; rig.position.set(gu + 0.75, FL, v0 - 0.95); const rb = new Batch(THREE), y = 1.1; for (const [x, z] of [[-0.4, -0.45], [0.4, -0.45], [0, 0.35]] as const) rb.geo(new THREE.CylinderGeometry(0.025, 0.025, 1.22, 8), steel, x * 0.6, 0.55, z * 0.6, 0, -z * 0.55, x * 0.55); rb.box(M(0xe2921c, 0.45), 0.26, 0.3, 0.62, 0, y, -0.1); rb.box(dark, 0.28, 0.08, 0.3, 0, y + 0.19, -0.2); rb.geo(new THREE.CylinderGeometry(0.09, 0.07, 0.2, 16), dark, 0, y, 0.3, 0, Math.PI / 2); rb.box(new THREE.MeshBasicMaterial({ color: 0x46ff8a }), 0, y + 0.04, -0.415, 0.16, 0.1, 0.01); rb.build(rig)
    const bit = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.03, 0.45, 6), chrome); bit.rotation.x = Math.PI / 2; bit.position.set(0, y, 0.6); rig.add(bit); g.add(rig)
    Object.assign(fx, { pivot, wheel, rig, bit })
  }

  let last = 0
  return {
    loot(id, st) {
      for (const [k, e] of id === null ? lootAt : ([[id, lootAt.get(id)]] as const)) { if (!e) continue; void k; e.st = st; e.item.visible = st !== 'weg'; if (e.glass) e.glass.visible = st === 'da'; if (e.shards) e.shards.visible = st !== 'da' }
    },
    setVault(open) { fx.want = open ? 1 : 0 },
    drill(q, jam, now) { if (!fx.rig || !fx.bit) return; fx.rig.visible = q !== null; if (q === null) return; if (!jam) fx.bit.rotation.y = now * 0.05; fx.bit.position.z = 0.52 + q * 0.3; fx.rig.position.x += 0; fx.rig.rotation.z = jam ? 0 : Math.sin(now * 0.09) * 0.006 },
    fab(st) { fabFx?.pulse(st) },
    tick(now, dt) {
      if (fabFx && fabIn?.visible) fabFx.tick(now, dt)
      if (fx.pivot && fx.open !== fx.want) { fx.open += Math.max(-dt * 0.45, Math.min(dt * 0.45, fx.want - fx.open)); const k = Math.max(0, (fx.open - 0.35) / 0.65); if (fx.wheel) fx.wheel.rotation.z = Math.min(1, fx.open / 0.35) * 5; fx.pivot.rotation.y = -1.95 * k * k * (3 - 2 * k) }
      if (now - last > 60) { last = now; for (const e of lootAt.values()) if (e.spin && e.st !== 'weg') e.item.rotation.y = now * 0.0006 }
    },
  }
}
export const lootLabel = (k: LootKind): string => LOOT_NAME[k]
