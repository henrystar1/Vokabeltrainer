import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { Batch } from './gfx/meshKit'
import { crownGeometry, leafMaterial } from './gfx/foliage'
import { withSurface } from './gfx/surfaces'
import type * as T from 'three'
import { ANIMALS, BARN_INNEN, FARM, FARM_NAME, NESTER, PARCOURS, TRACTOR_HOME, animalAt, type AnimalPose } from './farm'
import { bewegTier, tierBau, type Tier, type TierArt } from './farmTiere'

type THREE = typeof T

export interface FeldStand { phase: 'reif' | 'stoppeln' | 'saat'; p: number; /** gerade fertig geworden */ neu: boolean }
export interface FarmView {
  tick: (sec: number, dt?: number, auge?: { x: number; y: number; z: number }) => void
  /** Traktor (Blickrichtung +z); wird beim Fahren vom Spiel bewegt */
  tractor: T.Group
  /** Neues Reitpferd-Modell (Füße bei y = 0) und seine Bewegung */
  makeHorse: () => T.Group
  reitet: (m: T.Object3D, sp: number, dt: number, sec: number, luft: number) => void
  /** Tier für Aufträge (ausgerissene Schafe, Hofhund) */
  mach: (art: TierArt, n: number) => T.Group
  beweg: typeof bewegTier
  /** Tier festhalten (Melken, Scheren): bleibt stehen bis losgelassen; liefert seine Lage */
  halte: (i: number, an: boolean, frisst?: boolean) => { x: number; z: number; h: number }
  lage: (i: number) => { x: number; z: number; h: number }
  wolle: (i: number, v: number) => void
  /** Traktor auf dem Acker: erst ernten, dann pflügen, danach wächst neues Getreide. null = nicht auf dem Acker */
  feld: (x: number, z: number) => FeldStand | null
  /** Eier in den Nestern, Stangen im Parcours */
  ei: (i: number, da: boolean) => void
  stange: (i: number, liegt: boolean) => void
}

function signTexture(THREE: THREE): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 1024; c.height = 220
  const g = c.getContext('2d')!
  g.fillStyle = '#6b4423'; g.fillRect(0, 0, 1024, 220)
  for (let i = 0; i < 260; i++) { g.strokeStyle = `rgba(${i % 2 ? '30,15,5' : '190,140,90'},${0.05 + (i % 7) * 0.015})`; g.lineWidth = 1 + (i % 3); const y = (i * 37) % 220; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(300, y + ((i * 13) % 14) - 7, 700, y + ((i * 7) % 14) - 7, 1024, y); g.stroke() }
  g.strokeStyle = '#2e1b0c'; g.lineWidth = 5; for (const y of [73, 147]) { g.beginPath(); g.moveTo(0, y); g.lineTo(1024, y); g.stroke() }
  g.fillStyle = '#f7ecd2'; g.font = 'bold 118px Georgia, serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.shadowColor = '#1b0f06'; g.shadowBlur = 8
  g.fillText(FARM_NAME, 512, 116)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}
/** Halme mit Ähren auf durchsichtigem Grund */
function halmTexture(THREE: THREE): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256; const g = c.getContext('2d')!; let s = 7; const r = () => (s = (s * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 46; i++) { const x = 6 + r() * 244, h = 150 + r() * 70, b = (r() - 0.5) * 36, hell = r(); g.strokeStyle = `rgb(${176 + hell * 50},${140 + hell * 46},${58 + hell * 26})`; g.lineWidth = 2.4; g.beginPath(); g.moveTo(x, 256); g.quadraticCurveTo(x, 256 - h * 0.6, x + b, 256 - h); g.stroke(); g.fillStyle = `rgb(${206 + hell * 40},${166 + hell * 44},${72 + hell * 30})`; for (let k = 0; k < 7; k++) { g.beginPath(); g.ellipse(x + b + (k % 2 ? 3 : -3) + b * k * 0.03, 256 - h - k * 5, 3.4, 5.4, (k % 2 ? 0.5 : -0.5) + b * 0.01, 0, 7); g.fill() } }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}

/** Martinshof: begehbare Scheune, Silo, Fachwerkhaus, Hühnerstall, Zaun, Getreidefeld, Parcours, Traktor und Tiere. */
export function buildFarm(THREE: THREE, scene: T.Scene): FarmView {
  const root = new THREE.Group(); root.name = 'Bauernhof'; root.userData.fern = [164, 875, 1100]; scene.add(root)
  const b = new Batch(THREE), std = (c: number, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), sf = (c: number, k: Parameters<typeof withSurface>[2], r = 0.92) => withSurface(THREE, std(c, r), k)
  const rot = sf(0x9c3a2c, 'wood'), holz = sf(0x8a6440, 'wood'), dunkel = sf(0x4a3220, 'wood'), grau = sf(0x9d958a, 'wood'), weiss = std(0xefe9dc, 0.8), putz = sf(0xeee3cb, 'plaster'), stein = sf(0x9b948a, 'rock'), blech = std(0x6f777d, 0.42, 0.75), zink = std(0xb9c0c4, 0.32, 0.85), ziegel = std(0x9c4a30, 0.85), stroh = sf(0xb99c5e, 'grass', 1), glas = std(0x33424d, 0.12, 0.3), eisen = std(0x2b2d30, 0.6, 0.5), gruen = std(0x3f6b3a, 0.7), blumen = [std(0xc8323c, 0.7), std(0xe9e2d6, 0.7), std(0xd9689a, 0.7)]
  const flat = (m: T.Material, r: { x0: number; x1: number; z0: number; z1: number }, y: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0), m); o.rotation.x = -Math.PI / 2; o.position.set((r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2); o.receiveShadow = true; root.add(o); return o }
  const a = FARM.area, p = FARM.pen, g = FARM.gate, g2 = FARM.gate2
  flat(sf(0x64803c, 'grass'), a, 0.05)
  // Wege: ausgefahrener Kies mit weichem Rand
  const kies = sf(0xb9a27e, 'rock', 1), weg = (pts: Array<[number, number]>, y: number) => { const o = new THREE.Mesh(new THREE.ShapeGeometry(new THREE.Shape(new THREE.CatmullRomCurve3(pts.map(([x, z]) => new THREE.Vector3(x, 0, z)), true, 'catmullrom', 0.35).getPoints(pts.length * 9).map((q) => new THREE.Vector2(q.x, -q.z)))), kies); o.rotation.x = -Math.PI / 2; o.position.y = y; o.receiveShadow = true; root.add(o) }
  weg([[0, 893.5], [60, 893.4], [104, 892.8], [121, 892], [121.5, 880], [119, 866], [122, 849], [142, 843], [172, 843], [203, 847], [219, 846], [219, 856], [209, 865], [180, 864], [150, 865], [126, 864], [122.6, 880], [123, 902], [104, 901.2], [60, 900.6], [0, 900.5]], 0.075)
  weg([[206, 862], [220, 858], [221, 880], [222, 902], [221, 930], [216, 930], [214, 904], [205, 902], [205, 892], [214, 890], [215, 874]], 0.082)
  flat(sf(0x6d8c41, 'grass'), p, 0.1)
  const matsch = sf(0x7d6144, 'rock', 1)
  for (const [x, z, r] of [[p.x1 - 8, p.z0 + 5, 5], [p.x0 + 5, 897, 5.5], [p.x1 - 4, 897, 5], [150, 905, 3.4]] as const) { const o = new THREE.Mesh(new THREE.CircleGeometry(r, 26), matsch); o.scale.y = 0.72; o.rotation.x = -Math.PI / 2; o.position.set(x, 0.115 + r * 0.001, z); o.receiveShadow = true; root.add(o) }

  // Scheune: Holzwände auf Steinsockel, Mansarddach aus Blech, innen Balken, Boxen und Stroh
  { const q = FARM.barn, X = (q.x0 + q.x1) / 2, Z = (q.z0 + q.z1) / 2, W = q.x1 - q.x0, D = q.z1 - q.z0, H = 5.2, w = 0.28, t = FARM.tor
    const wand = (x0: number, x1: number, z: number, y0 = 0.5, y1 = H) => b.box(rot, x1 - x0, y1 - y0, w, (x0 + x1) / 2, (y0 + y1) / 2, z)
    wand(q.x0, q.x1, q.z0 + w / 2); wand(q.x0, t.x0, q.z1 - w / 2); wand(t.x1, q.x1, q.z1 - w / 2); wand(t.x0, t.x1, q.z1 - w / 2, 4.4)
    const prof = [[-D / 2, 0.5], [-D / 2, H], [-D / 2 + 3, H + 3.7], [0, H + 6.1], [D / 2 - 3, H + 3.7], [D / 2, H], [D / 2, 0.5]].map(([u, v]) => new THREE.Vector2(u, v)), giebel = new THREE.ExtrudeGeometry(new THREE.Shape(prof), { depth: w, bevelEnabled: false })
    b.geo(giebel, rot, q.x0, 0, Z, Math.PI / 2); b.geo(giebel, rot, q.x1 - w, 0, Z, Math.PI / 2)
    b.box(stein, W + 0.2, 0.55, 0.45, X, 0.27, q.z0 + 0.15); for (const [x0, x1] of [[q.x0, t.x0], [t.x1, q.x1]]) b.box(stein, x1 - x0 + 0.1, 0.55, 0.45, (x0 + x1) / 2, 0.27, q.z1 - 0.15); for (const x of [q.x0 + 0.15, q.x1 - 0.15]) b.box(stein, 0.45, 0.55, D + 0.2, x, 0.27, Z)
    for (const s of [-1, 1]) { // Dach: unten steil, oben flach, mit Falzen
      for (const [u0, v0, u1, v1] of [[D / 2 + 0.7, H - 0.75, D / 2 - 3, H + 3.75], [D / 2 - 3.05, H + 3.75, -0.05, H + 6.2]]) { const L = Math.hypot(u1 - u0, v1 - v0), an = Math.atan2(v1 - v0, u0 - u1); b.box(blech, W + 1.6, 0.09, L, X, (v0 + v1) / 2 + 0.08, Z + (s * (u0 + u1)) / 2, 0, s * an); for (let x = -W / 2 - 0.75; x <= W / 2 + 0.8; x += 0.75) b.box(blech, 0.05, 0.08, L, X + x, (v0 + v1) / 2 + 0.16, Z + (s * (u0 + u1)) / 2, 0, s * an) }
    } b.box(blech, W + 1.7, 0.18, 0.5, X, H + 6.36, Z)
    // weiße Kanten, Schiebetore, Heuluke, Lüfter mit Wetterhahn
    for (const x of [q.x0, q.x1]) for (const z of [q.z0, q.z1]) b.box(weiss, 0.34, H - 0.4, 0.34, x, H / 2 + 0.3, z); b.box(weiss, t.x1 - t.x0 + 0.5, 0.26, 0.12, (t.x0 + t.x1) / 2, 4.5, q.z1 + 0.06); for (const x of [t.x0, t.x1]) b.box(weiss, 0.26, 4.4, 0.12, x, 2.2, q.z1 + 0.06)
    b.box(eisen, 17, 0.12, 0.1, X, 4.78, q.z1 + 0.14); for (const s of [-1, 1]) { const x = X + s * 6.1; b.box(rot, 3.9, 4.35, 0.12, x, 2.32, q.z1 + 0.2); for (const y of [0.3, 4.35]) b.box(weiss, 3.9, 0.2, 0.05, x, y, q.z1 + 0.28); for (const u of [-1.85, 1.85]) b.box(weiss, 0.2, 4.2, 0.05, x + u, 2.32, q.z1 + 0.28); for (const k of [-1, 1]) b.box(weiss, 0.18, 5.4, 0.045, x, 2.32, q.z1 + 0.285, 0, 0, k * 0.72) }
    for (const x of [q.x0 - 0.04, q.x1 + 0.04]) { b.box(weiss, 0.1, 2.3, 2.3, x, 7.3, Z); b.box(dunkel, 0.12, 1.95, 1.95, x, 7.3, Z); for (const z of [-5, 5]) { b.box(weiss, 0.1, 1.5, 1.3, x, 2.6, Z + z); b.box(glas, 0.12, 1.25, 1.05, x, 2.6, Z + z); b.box(weiss, 0.14, 0.07, 1.05, x, 2.6, Z + z); b.box(weiss, 0.14, 1.25, 0.07, x, 2.6, Z + z) } }
    b.box(weiss, 1.8, 1.7, 1.8, X, H + 6.9, Z); for (let k = 0; k < 6; k++) for (const s of [-1, 1]) b.box(grau, 1.3, 0.05, 0.14, X, H + 6.5 + k * 0.22, Z + s * 0.92, 0, s * 0.5); b.geo(new THREE.ConeGeometry(1.6, 1.1, 4), blech, X, H + 8.25, Z, Math.PI / 4); b.cyl(eisen, 0.03, 0.03, 1.4, X, H + 9.4, Z); b.box(eisen, 0.9, 0.04, 0.03, X, H + 9.6, Z); b.geo(new THREE.ConeGeometry(0.12, 0.4, 3), eisen, X + 0.55, H + 9.6, Z, 0, 0, -Math.PI / 2)
    // innen: Boden, Ständer, Riegel, Dachbalken, Heuboden
    b.box(stroh, W - 0.6, 0.06, D - 0.6, X, 0.1, Z); for (const x of [-9, -3, 3, 9]) { for (const z of [-4.2, 4.2]) { b.box(holz, 0.3, H + 3, 0.3, X + x, (H + 3) / 2, Z + z); for (const s of [-1, 1]) b.box(holz, 0.18, 0.18, 1.7, X + x, H - 0.55, Z + z + s * 0.7, 0, s * 0.8) } b.box(holz, 0.28, 0.32, D - 0.6, X + x, H, Z); for (const s of [-1, 1]) b.box(holz, 0.2, 0.2, 6.6, X + x, H + 4.7, Z + s * 3, 0, s * 0.38) } for (const z of [-4.2, 4.2]) b.box(holz, W - 0.6, 0.26, 0.26, X, H + 2.9, Z + z)
    b.box(grau, 9, 0.12, D - 0.7, q.x0 + 4.8, H + 0.22, Z); const lt = (x: number, z: number) => { for (const s of [-0.3, 0.3]) b.box(holz, 0.08, 5.8, 0.08, x + s, 2.8, z, 0, -0.18); for (let k = 0; k < 11; k++) b.box(holz, 0.6, 0.05, 0.06, x, 0.4 + k * 0.48, z - 1.0 + (0.4 + k * 0.48) * -0.02 + 0.95 - k * 0.086 + 0.02) }; lt(q.x0 + 7.6, Z - 5.2)
    // Strohballen, Boxen mit Gattern, Geräte
    const e = BARN_INNEN[0]; for (let y = 0; y < 3; y++) for (let k = 0; k < 6 - y; k++) for (let n = 0; n < 2; n++) { const x = e.x0 + 1.3 + n * 2.4, z = e.z0 + 0.7 + y * 0.6 + k * 1.3; b.box(stroh, 2.3, 0.95, 1.22, x, 0.55 + y * 0.97, z, ((k * 7 + y * 3 + n) % 5 - 2) * 0.02); for (const s of [-0.6, 0.6]) b.box(dunkel, 0.03, 0.97, 1.24, x + s, 0.55 + y * 0.97, z) } for (let k = 0; k < 5; k++) b.box(stroh, 2.3, 0.95, 1.2, q.x0 + 2 + (k % 2) * 2.5, H + 0.76, q.z0 + 2.5 + k * 1.9, 0.1 * k)
    for (const r of BARN_INNEN.slice(1)) { const x = (r.x0 + r.x1) / 2; for (let k = 0; k < 5; k++) b.box(grau, 0.1, 0.22, r.z1 - r.z0, x, 0.45 + k * 0.32, (r.z0 + r.z1) / 2); for (const z of [r.z0 + 0.1, r.z1]) b.box(holz, 0.2, 2, 0.2, x, 1, z) } b.box(grau, 3.4, 0.7, 0.9, q.x1 - 5.6, 0.45, q.z0 + 0.9); b.box(stroh, 3.2, 0.2, 0.7, q.x1 - 5.6, 0.85, q.z0 + 0.9)
    for (let k = 0; k < 3; k++) { const x = t.x1 + 1.6 + k * 0.75, z = q.z1 - 1; b.cyl(zink, 0.24, 0.24, 0.6, x, 0.4, z, 18); b.cyl(zink, 0.24, 0.14, 0.14, x, 0.77, z, 18); b.cyl(zink, 0.15, 0.15, 0.1, x, 0.88, z, 18) } for (const [k, m] of [[0, eisen], [1, holz], [2, eisen]] as const) { b.cyl(holz, 0.022, 0.022, 1.7, t.x1 + 5 + k * 0.5, 1.2, q.z1 - 0.42, 8, -0.1); b.box(m, 0.28, 0.3, 0.04, t.x1 + 5 + k * 0.5, 0.35, q.z1 - 0.5) }
    const licht = new THREE.MeshBasicMaterial({ color: 0xffd99a }); for (const x of [-6, 6]) { b.cyl(eisen, 0.01, 0.01, 1.2, X + x, H - 0.6, Z, 6); b.cyl(licht, 0.1, 0.1, 0.24, X + x, H - 1.3, Z, 12); b.cyl(eisen, 0.24, 0.05, 0.12, X + x, H - 1.12, Z, 14) } }

  // Silo: Wellblech mit Ringen, Leiter und Kuppel
  { const s = FARM.silo, x = (s.x0 + s.x1) / 2, z = (s.z0 + s.z1) / 2; const prof: T.Vector2[] = []; for (let k = 0; k <= 64; k++) prof.push(new THREE.Vector2(3.8 + (k % 2) * 0.09, 0.8 + k * 0.235)); b.geo(new THREE.LatheGeometry(prof, 40), zink, x, 0, z); b.cyl(stein, 4.15, 4.1, 0.85, x, 0.42, z, 40); const d: T.Vector2[] = []; for (let k = 0; k <= 9; k++) d.push(new THREE.Vector2(4.05 * Math.cos((k / 9) * 1.42), 15.8 + 2.6 * Math.sin((k / 9) * 1.42))); b.geo(new THREE.LatheGeometry(d, 40), blech, x, 0, z); b.cyl(blech, 0.5, 0.35, 0.6, x, 18.6, z, 16)
    for (const y of [3.6, 6.9, 10.2, 13.5]) b.geo(new THREE.TorusGeometry(3.93, 0.06, 6, 48), blech, x, y, z, 0, Math.PI / 2); for (const q of [-0.25, 0.25]) b.box(eisen, 0.05, 15.4, 0.05, x + q, 8.2, z + 4.12); for (let y = 0.9; y < 15.6; y += 0.4) b.box(eisen, 0.5, 0.035, 0.035, x, y, z + 4.12); for (let y = 3; y < 15.5; y += 1.1) b.geo(new THREE.TorusGeometry(0.42, 0.018, 5, 14, Math.PI), eisen, x, y, z + 4.12, 0, Math.PI / 2); b.cyl(zink, 0.22, 0.22, 17, x + 3.2, 8.5, z + 2.9, 14) }

  // Wohnhaus: Fachwerk auf Steinsockel, Ziegeldach, Fensterläden, Blumenkästen, Vordach mit Bank
  { const h = FARM.house, X = (h.x0 + h.x1) / 2, Z = (h.z0 + h.z1) / 2, W = h.x1 - h.x0, D = h.z1 - h.z0, H = 5.6, R = 5.2
    b.box(putz, W, H - 0.7, D, X, (H + 0.7) / 2, Z); b.box(stein, W + 0.3, 0.8, D + 0.3, X, 0.4, Z); const gs = new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, H), new THREE.Vector2(0, H + R), new THREE.Vector2(D / 2, H)]), { depth: W, bevelEnabled: false }); b.geo(gs, putz, h.x0, 0, Z, Math.PI / 2)
    const L = Math.hypot(D / 2 + 0.9, R + 0.78), an = Math.atan2(R, D / 2); for (const s of [-1, 1]) { b.box(dunkel, W + 1.5, 0.14, L, X, H + R / 2 - 0.3, Z + s * (D / 4 + 0.42), 0, s * an); const n = 15, up = Math.cos(an), se = Math.sin(an); for (let k = 0; k < n; k++) { const u = -L / 2 + (k + 0.5) * (L / n); b.box(ziegel, W + 1.6, 0.11, L / n + 0.06, X, H + R / 2 - 0.3 + 0.13 * up - u * se * 1, Z + s * (D / 4 + 0.42 + 0.13 * se + u * up), 0, s * (an - 0.13)) } } b.geo(new THREE.CylinderGeometry(0.2, 0.2, W + 1.7, 10, 1, false, 0, Math.PI), ziegel, X, H + R + 0.12, Z, 0, 0, Math.PI / 2)
    const bal = (x: number, y: number, z: number, w: number, hh: number, dd: number, rz = 0, rx = 0) => b.box(dunkel, w, hh, dd, x, y, z, 0, rx, rz)
    for (const s of [-1, 1]) { const z = Z + s * (D / 2 + 0.03); for (const y of [0.9, 3.2, H - 0.12]) bal(X, y, z, W + 0.1, 0.24, 0.1); for (let k = 0; k <= 6; k++) bal(h.x0 + 0.12 + ((W - 0.24) * k) / 6, 3.2, z, 0.22, H - 0.8, 0.1); for (const k of [0, 5]) { bal(h.x0 + ((W) * (k + 0.5)) / 6, 2.05, z, 0.18, 3.6, 0.09, k ? 0.92 : -0.92) ; bal(h.x0 + (W * (k + 0.5)) / 6, 4.35, z, 0.18, 3.5, 0.09, k ? -0.95 : 0.95) } }
    for (const x of [h.x0 - 0.03, h.x1 + 0.03]) { for (const y of [0.9, 3.2, H, H + 2.4]) bal(x, y, Z, 0.1, 0.24, y > H + 1 ? D * 0.54 : D + 0.1); for (const z of [-0.5, -0.17, 0.17, 0.5]) bal(x, z * z > 0.1 ? 3.2 : H * 0.5 + 1.9, Z + z * (D - 0.24), 0.1, z * z > 0.1 ? H - 0.8 : H + 2.6, 0.22); for (const s of [-1, 1]) bal(x, H + R / 2, Z + s * D / 4, 0.1, L - 0.4, 0.22, 0, s * -(Math.PI / 2 - an)); for (const z of [-3, 3]) fenster(x, 4.3, Z + z, x < X ? -1 : 1, true); fenster(x, H + 1.2, Z, x < X ? -1 : 1, true) }
    function fenster(x: number, y: number, z: number, s: number, seite = false) { const q = (m: T.Material, u: number, v: number, w: number, hh: number, dd: number, o: number) => (seite ? b.box(m, dd, hh, w, x + s * o, y + v, z + u) : b.box(m, w, hh, dd, x + u, y + v, z + s * o)); q(glas, 0, 0, 1.15, 1.3, 0.1, 0.02); for (const v of [-0.68, 0, 0.68]) q(weiss, 0, v, 1.3, 0.09, 0.14, 0.04); for (const u of [-0.6, 0, 0.6]) q(weiss, u, 0, 0.09, 1.42, 0.14, 0.04); for (const u of [-1, 1]) { q(gruen, u * 0.96, 0, 0.58, 1.44, 0.07, 0.08); for (let k = 0; k < 6; k++) q(gruen, u * 0.96, -0.55 + k * 0.22, 0.46, 0.05, 0.12, 0.08) } if (y < 5) { q(holz, 0, -0.92, 1.4, 0.26, 0.3, 0.2); for (let k = 0; k < 9; k++) q(blumen[k % 3], -0.6 + k * 0.15, -0.72 + (k % 2) * 0.05, 0.17, 0.17, 0.17, 0.16 + (k % 3) * 0.05) } }
    const f = Z + D / 2; for (const x of [-7, -1, 2.2, 6.6]) fenster(X + x, 4.35, f, 1); for (const x of [2.2, 6.6]) fenster(X + x, 2.1, f, 1); fenster(X - 7.4, 2.1, f, 1)
    b.box(gruen, 1.3, 2.3, 0.12, X - 4, 1.35, f + 0.08); b.box(weiss, 1.56, 0.14, 0.18, X - 4, 2.56, f + 0.08); for (const s of [-0.71, 0.71]) b.box(weiss, 0.14, 2.35, 0.18, X - 4 + s, 1.38, f + 0.08); b.box(glas, 0.8, 0.6, 0.14, X - 4, 2.0, f + 0.09); b.geo(new THREE.SphereGeometry(0.05, 10, 8), zink, X - 3.5, 1.35, f + 0.2); b.box(stein, 2.6, 0.2, 1.4, X - 4, 0.1, f + 0.7)
    for (const s of [-1.5, 1.5]) b.box(holz, 0.16, 2.8, 0.16, X - 4 + s, 1.5, f + 1.7); b.box(ziegel, 3.8, 0.12, 2.2, X - 4, 3.05, f + 0.95, 0, 0.3); b.box(holz, 1.8, 0.07, 0.45, X + 4.4, 0.52, f + 0.6); b.box(holz, 1.8, 0.4, 0.06, X + 4.4, 0.9, f + 0.36, 0, -0.12); for (const s of [-0.75, 0.75]) b.box(holz, 0.08, 0.5, 0.42, X + 4.4 + s, 0.25, f + 0.6)
    b.box(sf(0x9a5a44, 'brick'), 1, 3.2, 1, X + 5, H + R - 0.4, Z - 1.2); b.box(stein, 1.25, 0.18, 1.25, X + 5, H + R + 1.25, Z - 1.2)
    for (let k = 0; k < 42; k++) b.cyl(k % 3 ? holz : dunkel, 0.13, 0.13, 0.9, h.x1 + 0.6, 0.2 + Math.floor(k / 9) * 0.25, Z - 3 + (k % 9) * 0.27 + (Math.floor(k / 9) % 2) * 0.13, 9, 0, Math.PI / 2) }

  // Hühnerstall mit Leiter, Hundehütte, Brunnen, Windrad, Schubkarre
  { const c = FARM.coop, X = (c.x0 + c.x1) / 2, Z = (c.z0 + c.z1) / 2, W = c.x1 - c.x0, D = c.z1 - c.z0; b.box(grau, W, 1.7, D, X, 1.55, Z); b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-D / 2, 2.4), new THREE.Vector2(0, 3.5), new THREE.Vector2(D / 2, 2.4)]), { depth: W, bevelEnabled: false }), grau, c.x0, 0, Z, Math.PI / 2); for (const s of [-1, 1]) b.box(rot, W + 0.7, 0.1, 2.25, X, 2.98, Z + s * 0.88, 0, s * 0.6); for (const x of [-1, 1]) for (const z of [-1, 1]) b.box(holz, 0.18, 0.8, 0.18, X + x * (W / 2 - 0.15), 0.4, Z + z * (D / 2 - 0.15)); b.box(dunkel, 0.7, 0.85, 0.06, X - 1.2, 1.25, c.z1 + 0.02); b.box(holz, 0.6, 0.06, 1.9, X - 1.2, 0.42, c.z1 + 0.8, 0, 0.46); for (let k = 0; k < 6; k++) b.box(dunkel, 0.6, 0.05, 0.05, X - 1.2, 0.72 - k * 0.13, c.z1 + 0.25 + k * 0.27); b.box(glas, 0.9, 0.7, 0.05, X + 1, 1.7, c.z1 + 0.02); b.box(weiss, 1.05, 0.08, 0.08, X + 1, 1.7, c.z1 + 0.04)
    const u = FARM.hut, ux = (u.x0 + u.x1) / 2, uz = (u.z0 + u.z1) / 2; b.box(holz, 1.5, 0.95, 1.8, ux, 0.55, uz); b.geo(new THREE.ExtrudeGeometry(new THREE.Shape([new THREE.Vector2(-0.75, 1.02), new THREE.Vector2(0, 1.6), new THREE.Vector2(0.75, 1.02)]), { depth: 1.8, bevelEnabled: false }), holz, ux, 0, uz - 0.9); for (const s of [-1, 1]) b.box(rot, 1.15, 0.08, 2.1, ux + s * 0.42, 1.38, uz, 0, 0, s * -0.66); b.box(eisen, 0.62, 0.72, 0.05, ux, 0.46, u.z1 - 0.08); b.geo(new THREE.CylinderGeometry(0.31, 0.31, 0.05, 20, 1, false, -Math.PI / 2, Math.PI), eisen, ux, 0.8, u.z1 - 0.08, 0, Math.PI / 2, 0)
    const w = FARM.brunnen; b.geo(new THREE.CylinderGeometry(1.05, 1.1, 0.95, 26, 1, true), stein, w.x, 0.48, w.z); b.geo(new THREE.CylinderGeometry(0.8, 0.8, 0.95, 26, 1, true), (() => { const m = std(0x4d4a45); m.side = THREE.BackSide; return m })(), w.x, 0.48, w.z); b.geo(new THREE.RingGeometry(0.8, 1.12, 26), stein, w.x, 0.96, w.z, 0, -Math.PI / 2); b.cyl(glas, 0.8, 0.8, 0.02, w.x, 0.5, w.z, 24); for (const s of [-1, 1]) { b.box(holz, 0.14, 2.3, 0.14, w.x + s * 1.0, 1.15, w.z); b.box(ziegel, 2.7, 0.08, 1.05, w.x, 2.5, w.z + s * 0.42, 0, s * 0.62) } b.cyl(holz, 0.09, 0.09, 1.9, w.x, 1.85, w.z, 12, 0, Math.PI / 2); b.cyl(grau, 0.008, 0.008, 0.6, w.x, 1.5, w.z, 5); b.cyl(holz, 0.14, 0.17, 0.3, w.x, 1.1, w.z, 14)
    b.box(eisen, 0.8, 0.35, 1.1, 170, 0.62, 861.6, 0.4); b.cyl(eisen, 0.2, 0.2, 0.1, 170.35, 0.22, 862.4, 14, 0, Math.PI / 2) }
  const rad = new THREE.Group()
  { const w = FARM.windrad, H = 10; for (const sx of [-1, 1]) for (const sz of [-1, 1]) b.box(zink, 0.1, H + 0.2, 0.1, w.x + sx * 0.6, H / 2, w.z + sz * 0.6, 0, -sz * 0.05, sx * 0.05); for (let y = 1.6; y < H; y += 1.9) { const r = 1.1 - y * 0.1; for (const s of [-1, 1]) { b.box(zink, r * 2, 0.05, 0.05, w.x, y, w.z + s * r); b.box(zink, 0.05, 0.05, r * 2, w.x + s * r, y, w.z); b.box(zink, r * 2.5, 0.04, 0.04, w.x, y + 0.9, w.z + s * r * 0.92, 0, 0, 0.75) } } const rb = new Batch(THREE); for (let k = 0; k < 16; k++) { const an = (k / 16) * Math.PI * 2; rb.box(zink, 0.36, 1.15, 0.02, Math.sin(an) * 1.15, Math.cos(an) * 1.15, 0, 0, 0, -an); } for (const r of [0.6, 1.6]) rb.geo(new THREE.TorusGeometry(r, 0.025, 6, 40), eisen, 0, 0, 0); rb.cyl(eisen, 0.14, 0.14, 0.3, 0, 0, 0, 14, Math.PI / 2); rb.build(rad); rad.position.set(w.x, H + 0.4, w.z + 0.75); root.add(rad); b.box(eisen, 0.1, 0.1, 2.4, w.x, H + 0.4, w.z - 0.4); b.box(rot, 0.05, 0.8, 1.1, w.x, H + 0.5, w.z - 1.9) }

  // Zaun: runde Pfosten, zwei Bretter je Feld; Tore stehen offen
  const zaun = (x0: number, z0: number, x1: number, z1: number) => { const L = Math.hypot(x1 - x0, z1 - z0), an = Math.atan2(x1 - x0, z1 - z0), n = Math.max(1, Math.round(L / 2.6)); for (let i = 0; i <= n; i++) b.cyl(grau, 0.09, 0.075, 1.4, x0 + ((x1 - x0) * i) / n, 0.68, z0 + ((z1 - z0) * i) / n, 8); for (let i = 0; i < n; i++) for (const y of [0.45, 0.8, 1.15]) b.box(grau, 0.045, 0.15, L / n + 0.06, x0 + ((x1 - x0) * (i + 0.5)) / n + Math.cos(an) * 0.08, y + ((i * 7) % 3 - 1) * 0.012, z0 + ((z1 - z0) * (i + 0.5)) / n - Math.sin(an) * 0.08, an, ((i * 5) % 3 - 1) * 0.008) }
  zaun(p.x0, p.z0, p.x1, p.z0); zaun(p.x0, p.z1, p.x1, p.z1); zaun(p.x1, p.z0, p.x1, g2.z0); zaun(p.x1, g2.z1, p.x1, p.z1); zaun(p.x0, p.z0, p.x0, g.z0); zaun(p.x0, g.z1, p.x0, p.z1)
  for (const [x, z, s] of [[p.x0, g.z0, -1], [p.x1, g2.z0, 1]] as const) for (let k = 0; k < 4; k++) b.box(holz, 4.4, 0.13, 0.05, x + s * 2.2, 0.4 + k * 0.27, z)
  // Tränke, Futterraufe, Rundballen
  const wasser = std(0x4a7f8c, 0.06, 0.1); b.box(grau, 5, 0.12, 1.3, p.x1 - 8, 0.2, p.z0 + 3); for (const s of [-1, 1]) { b.box(grau, 5, 0.6, 0.1, p.x1 - 8, 0.45, p.z0 + 3 + s * 0.6); b.box(grau, 0.1, 0.6, 1.3, p.x1 - 8 + s * 2.45, 0.45, p.z0 + 3) } b.box(wasser, 4.8, 0.02, 1.1, p.x1 - 8, 0.62, p.z0 + 3)
  for (const [x, z, y, r] of [[p.x0 + 5, p.z1 - 4, 0.75, 0.2], [p.x0 + 7, p.z1 - 4.2, 0.75, -0.1], [p.x0 + 6, p.z1 - 4.1, 2.05, 0.1], [162, 814, 0.75, 1.4], [165, 813, 0.75, 1.7], [168, 814.4, 0.75, 1.5], [163.6, 813.4, 2.05, 1.6], [171, 813, 0.75, 0.4], [290, 947, 0.75, 1], [246, 946, 0.75, 0.5]] as const) { const c = new THREE.CylinderGeometry(0.75, 0.75, 1.25, 28); c.rotateZ(Math.PI / 2); b.geo(c, stroh, x, y, z, r); for (const u of [-0.3, 0.3]) { const t = new THREE.TorusGeometry(0.755, 0.012, 5, 28); t.rotateY(Math.PI / 2); t.translate(u, 0, 0); b.geo(t, grau, x, y, z, r) } }

  // Gemüsegarten neben dem Haus
  { const erde = sf(0x5a4030, 'rock', 1), kohl = std(0x7fa35a, 0.8), kur = std(0xd9772a, 0.6), sal = std(0x4e8a3a, 0.8); for (let r = 0; r < 4; r++) { const z = 827 + r * 3.2; b.box(erde, 12, 0.2, 1.4, 235, 0.14, z); for (let k = 0; k < 11; k++) { const x = 229.6 + k * 1.08; if (r === 1) { b.geo(new THREE.SphereGeometry(0.3, 14, 10), kur, x, 0.42, z, k, 0, 0, [1, 0.75, 1]); b.cyl(sal, 0.03, 0.02, 0.12, x, 0.68, z, 6) } else if (r === 3) { for (let q = 0; q < 6; q++) b.box(sal, 0.05, 0.5, 0.12, x + Math.sin(q) * 0.12, 0.45, z + Math.cos(q) * 0.12, q, 0.45) } else { b.geo(new THREE.SphereGeometry(0.2, 10, 8), kohl, x, 0.38, z); for (let q = 0; q < 6; q++) b.geo(new THREE.SphereGeometry(0.2, 8, 6), r ? sal : kohl, x + Math.sin(q) * 0.16, 0.32, z + Math.cos(q) * 0.16, q, 0.6, 0, [1, 0.35, 1]) } } } }

  // Traktor (eigene Gruppe, damit man ihn fahren kann)
  const tractor = new THREE.Group(); tractor.name = 'Traktor'
  {
    const b = new Batch(THREE), m = (c: number, r = 0.5, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me })
    const green = m(0x2c6b34, 0.38, 0.15), dark = m(0x1c1f22, 0.75), steel = m(0x8f969c, 0.35, 0.8), rubber = m(0x17181a, 0.95), rim = m(0xd9a521, 0.45, 0.3), light = new THREE.MeshBasicMaterial({ color: 0xfff3cf }), rear = new THREE.MeshBasicMaterial({ color: 0xb3221b })
    const glass = new THREE.MeshPhysicalMaterial({ color: 0xa8c4cc, roughness: 0.05, metalness: 0.2, transparent: true, opacity: 0.28, depthWrite: false, side: THREE.DoubleSide })
    // Motorhaube mit Kühlergrill, Rahmen, Auspuff
    b.geo(new RoundedBoxGeometry(0.86, 0.78, 1.75, 4, 0.14), green, 0, 1.42, 1.05); b.box(dark, 0.62, 0.56, 0.05, 0, 1.4, 1.93); for (let k = 0; k < 6; k++) b.box(steel, 0.58, 0.02, 0.03, 0, 1.2 + k * 0.08, 1.965)
    for (const sx of [-1, 1]) { b.box(dark, 0.02, 0.36, 1.1, sx * 0.435, 1.38, 1.0); b.cyl(light, 0.085, 0.085, 0.03, sx * 0.27, 1.66, 1.93, 20, Math.PI / 2) }
    b.box(dark, 0.6, 0.42, 3.1, 0, 0.92, 0.35); b.cyl(steel, 0.05, 0.05, 1.05, 0.34, 2.25, 1.15, 14); b.cyl(steel, 0.075, 0.075, 0.45, 0.34, 2.05, 1.15, 14)
    // Kabine: Boden, Pfosten, Dach, Scheiben, Kotflügel, Trittstufen, Sitz, Lenkrad
    b.box(dark, 1.3, 0.1, 1.5, 0, 1.12, -0.6); b.geo(new RoundedBoxGeometry(1.5, 0.16, 1.7, 3, 0.07), green, 0, 2.86, -0.62)
    for (const sx of [-1, 1]) { b.box(dark, 0.06, 1.7, 0.06, sx * 0.66, 1.98, 0.12, 0, -0.06); b.box(dark, 0.06, 1.7, 0.06, sx * 0.66, 1.98, -1.32, 0, 0.05); b.box(glass, 0.01, 1.35, 1.36, sx * 0.67, 2.08, -0.6); b.geo(new THREE.CylinderGeometry(1.04, 1.04, 0.52, 28, 1, true, -Math.PI * 0.42, Math.PI * 0.8), green, sx * 0.98, 0.95, -0.9, 0, 0, Math.PI / 2); for (const y of [0.45, 0.78]) b.box(steel, 0.3, 0.04, 0.34, sx * 0.72, y, 0.16); b.box(rear, 0.12, 0.09, 0.03, sx * 0.62, 1.62, -1.42) }
    b.box(glass, 1.26, 1.25, 0.01, 0, 2.12, 0.14); b.box(glass, 1.26, 1.15, 0.01, 0, 2.16, -1.36); b.box(dark, 0.52, 0.12, 0.48, 0, 1.36, -0.78); b.box(dark, 0.5, 0.6, 0.1, 0, 1.68, -1.04); b.geo(new THREE.TorusGeometry(0.2, 0.022, 8, 26), dark, 0, 1.78, -0.12, 0, -0.9)
    // Pflug am Heck
    b.box(steel, 2.1, 0.12, 0.12, 0, 0.85, -2.25); b.box(steel, 0.12, 0.12, 0.9, 0, 0.85, -1.8); for (let k = 0; k < 4; k++) b.box(steel, 0.1, 0.75, 0.24, -0.9 + k * 0.6, 0.5, -2.3, 0.35, 0.4)
    green.side = THREE.DoubleSide; b.build(tractor)
    const wheels: T.Object3D[] = []
    for (const [sx, z, r, w] of [[-1, -0.9, 0.92, 0.46], [1, -0.9, 0.92, 0.46], [-1, 1.35, 0.56, 0.32], [1, 1.35, 0.56, 0.32]] as const) {
      const g = new THREE.Group(), wb = new Batch(THREE); g.position.set(sx * (r > 0.7 ? 0.98 : 0.82), r, z); g.userData.r = r
      wb.cyl(rubber, r * 0.95, r * 0.95, w, 0, 0, 0, 34, 0, Math.PI / 2); wb.cyl(rim, r * 0.58, r * 0.58, w + 0.02, 0, 0, 0, 26, 0, Math.PI / 2); wb.cyl(dark, r * 0.18, r * 0.18, w + 0.08, 0, 0, 0, 16, 0, Math.PI / 2)
      for (let k = 0; k < 20; k++) { const a = (k / 20) * Math.PI * 2; for (const q of [-1, 1]) wb.box(rubber, w * 0.55, 0.09, 0.07, q * w * 0.24, Math.cos(a + q * 0.08) * r * 0.965, Math.sin(a + q * 0.08) * r * 0.965, 0, a) }
      wb.build(g); tractor.add(g); wheels.push(g)
    }
    tractor.userData.wheels = wheels
    tractor.position.set(TRACTOR_HOME.x, 0, TRACTOR_HOME.z); root.add(tractor)
  }

  // Getreidefeld: Halme je Feldstück; der Traktor erntet erst, pflügt dann, danach wächst alles neu
  const f = FARM.field, fw = f.x1 - f.x0, fd = f.z1 - f.z0, CELL = 4, cols = Math.floor(fw / CELL), rows = Math.floor(fd / CELL), N = cols * rows, JE = 12
  flat(sf(0x6e5136, 'rock', 1), f, 0.1); flat(sf(0x7a5c3e, 'rock', 1), { x0: f.x0 + 1, x1: f.x1 - 1, z0: f.z0 + 1, z1: f.z1 - 1 }, 0.11)
  const halmM = new THREE.MeshStandardMaterial({ map: halmTexture(THREE), alphaTest: 0.42, roughness: 1 }), zeitU = { value: 0 }
  halmM.onBeforeCompile = (sh) => { sh.uniforms.uT = zeitU; sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nuniform float uT;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvec4 wq = instanceMatrix * vec4(0.,0.,0.,1.); transformed.x += position.y * (sin(uT*1.6 + wq.x*.22 + wq.z*.13)*.13 + sin(uT*3.7+wq.x)*.03);') }
  const hg = new THREE.BufferGeometry(); { const v: number[] = [], uv: number[] = [], nn: number[] = [], ix: number[] = []; for (const [k, an] of [0.1, 1.15, 2.2].entries()) { const c = Math.cos(an), s = Math.sin(an); for (const [u, y] of [[-1, 0], [1, 0], [1, 1], [-1, 1]]) { v.push(c * u * 1.0, y * 1.15, s * u * 1.0); uv.push((u + 1) / 2, y); nn.push(0, 1, 0.25) } ix.push(k * 4, k * 4 + 1, k * 4 + 2, k * 4, k * 4 + 2, k * 4 + 3, k * 4 + 2, k * 4 + 1, k * 4, k * 4 + 3, k * 4 + 2, k * 4) } hg.setAttribute('position', new THREE.Float32BufferAttribute(v, 3)); hg.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); hg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); hg.setIndex(ix) }
  const halme = new THREE.InstancedMesh(hg, halmM, N * JE), hoch = new Float32Array(N).fill(1), M = new THREE.Matrix4(), Q = new THREE.Quaternion(), oben = new THREE.Vector3(0, 1, 0), V = new THREE.Vector3(), S = new THREE.Vector3(); halme.receiveShadow = true; halme.userData.dynamic = true; halme.userData.fern = [(FARM.field.x0 + FARM.field.x1) / 2, (FARM.field.z0 + FARM.field.z1) / 2, 420]
  const zelle = (c: number) => { const cx = f.x0 + 1 + (c % cols) * CELL + ((fw - 2 - cols * CELL) / 2), cz = f.z0 + 1 + Math.floor(c / cols) * CELL + ((fd - 2 - rows * CELL) / 2), h = hoch[c]; for (let k = 0; k < JE; k++) { const r1 = Math.abs(Math.sin((c * 31 + k * 17) * 12.9)) % 1, r2 = Math.abs(Math.sin((c * 13 + k * 41) * 7.3)) % 1; M.compose(V.set(cx + ((k % 3) + 0.2 + r1 * 0.6) * (CELL / 3), 0.1, cz + (Math.floor(k / 3) + 0.2 + r2 * 0.6) * (CELL / 4)), Q.setFromAxisAngle(oben, r1 * 6), S.set(0.55 + h * 0.45, Math.max(0.001, h * (0.9 + r2 * 0.25)), 0.55 + h * 0.45)); halme.setMatrixAt(c * JE + k, M) } }
  for (let c = 0; c < N; c++) zelle(c); halme.computeBoundingSphere(); root.add(halme)
  const PX = 5, pc = document.createElement('canvas'); pc.width = Math.round(fw * PX); pc.height = Math.round(fd * PX)
  const pg = pc.getContext('2d')!, ptex = new THREE.CanvasTexture(pc); ptex.userData.live = true; ptex.colorSpace = THREE.SRGBColorSpace
  const plowMesh = new THREE.Mesh(new THREE.PlaneGeometry(fw, fd), new THREE.MeshStandardMaterial({ map: ptex, transparent: true, depthWrite: false, roughness: 1 })); plowMesh.rotation.x = -Math.PI / 2; plowMesh.position.set((f.x0 + f.x1) / 2, 0.14, (f.z0 + f.z1) / 2); root.add(plowMesh)
  let phase: FeldStand['phase'] = 'reif', getan = new Set<number>(), wuchs = 0
  const ZIEL = 0.6
  const feld = (x: number, z: number): FeldStand | null => {
    if (x < f.x0 || x > f.x1 || z < f.z0 || z > f.z1) return null
    if (phase === 'saat') return { phase, p: wuchs, neu: false }
    let neu = false
    for (let c = 0; c < N; c++) { const cx = f.x0 + 1 + ((c % cols) + 0.5) * CELL, cz = f.z0 + 1 + (Math.floor(c / cols) + 0.5) * CELL; if (Math.hypot(cx - x, cz - z) > 3.6 || getan.has(c)) continue; getan.add(c); neu = true; if (phase === 'reif') { hoch[c] = 0.13; zelle(c); halme.instanceMatrix.needsUpdate = true } else { hoch[c] = 0; zelle(c); halme.instanceMatrix.needsUpdate = true } }
    if (phase === 'stoppeln') { const px = (x - f.x0) * PX, py = (z - f.z0) * PX; for (let i = 0; i < 26; i++) { const a0 = i * 2.4, r = Math.sqrt(i / 26) * 2.4 * PX; pg.fillStyle = ['rgba(66,42,24,.5)', 'rgba(48,29,15,.5)', 'rgba(88,58,34,.35)'][i % 3]; pg.beginPath(); pg.arc(px + Math.cos(a0) * r, py + Math.sin(a0) * r, 3.4, 0, 7); pg.fill() } ptex.needsUpdate = true }
    const q = getan.size / N / ZIEL; if (q >= 1) { const war = phase; getan = new Set(); if (phase === 'reif') { phase = 'stoppeln'; for (let c = 0; c < N; c++) { hoch[c] = 0.13; zelle(c) } } else { phase = 'saat'; wuchs = 0; for (let c = 0; c < N; c++) { hoch[c] = 0; zelle(c) } pg.fillStyle = 'rgba(58,36,20,.85)'; pg.fillRect(4, 4, pc.width - 8, pc.height - 8); ptex.needsUpdate = true } halme.instanceMatrix.needsUpdate = true; return { phase: war, p: 1, neu: true } }
    return { phase, p: q, neu }
  }

  // Springparcours: weiß-rote Stangen zwischen Ständern
  const stangen = PARCOURS.map((q, i) => { const o = new THREE.Group(), sb = new Batch(THREE); for (const s of [-1, 1]) { b.box(weiss, 0.14, 1.5, 0.14, q.x + Math.cos(q.h) * s * 2.1, 0.75, q.z - Math.sin(q.h) * s * 2.1); b.box(weiss, 0.5, 0.08, 0.5, q.x + Math.cos(q.h) * s * 2.1, 0.08, q.z - Math.sin(q.h) * s * 2.1, q.h); b.geo(new THREE.SphereGeometry(0.16, 10, 8), blumen[i % 3], q.x + Math.cos(q.h) * s * 2.1, 1.58, q.z - Math.sin(q.h) * s * 2.1) } const rotL = std(0xc42a22, 0.5); for (let k = 0; k < 8; k++) sb.cyl(k % 2 ? weiss : rotL, 0.055, 0.055, 0.5, -1.75 + k * 0.5, 0, 0, 12, 0, Math.PI / 2); sb.build(o); const o2 = o.clone(); o.position.set(q.x, 0.72, q.z); o2.position.set(q.x, 0.4, q.z); o.rotation.y = o2.rotation.y = q.h; root.add(o, o2); return { o, y: 0.72, z: 0, fall: false } })

  // Eier
  const eiM = std(0xf0dcc0, 0.5), eier = NESTER.map((n, i) => { const o = new THREE.Group(); b.geo(new THREE.TorusGeometry(0.24, 0.09, 7, 16), stroh, n.x, 0.13, n.z, 0, Math.PI / 2); for (let k = 0; k < 2 + (i % 2); k++) { const e = new THREE.Mesh(new THREE.SphereGeometry(0.055, 10, 8), eiM); e.scale.y = 1.3; e.rotation.set(1.3, k * 2, 0); e.position.set(Math.sin(k * 2.2) * 0.08, 0.14, Math.cos(k * 2.2) * 0.08); o.add(e) } o.position.set(n.x, 0, n.z); root.add(o); return o })

  // Bäume
  const rinde = sf(0x6b5038, 'bark')
  for (const [x, z] of [[100, 818], [112, 812], [236, 806], [246, 850], [320, 806], [100, 944], [190, 942], [328, 900], [326, 850], [152, 808]] as const) {
    b.cyl(rinde, 0.42, 0.28, 3.6, x, 1.8, z, 10); for (let k = 0; k < 3; k++) b.cyl(dunkel, 0.12, 0.06, 1.8, x + Math.sin(k * 2.1) * 0.6, 3.9, z + Math.cos(k * 2.1) * 0.6, 7, Math.cos(k * 2.1) * 0.7, -Math.sin(k * 2.1) * 0.7)
    { const lm = leafMaterial(THREE, false); lm.color.set(0x6c8234); const cr = new THREE.Mesh(crownGeometry(THREE, 28, 5 + (x % 4)), lm); cr.scale.setScalar(3.1 + (z % 3) * 0.25); cr.position.set(x, 5.4, z); cr.castShadow = true; root.add(cr) }
  }

  // Schild-Bogen an der Zufahrt
  const ar = FARM.arch; for (const s of [-1, 1]) { b.cyl(holz, 0.28, 0.24, 6.6, ar.x, 3.3, ar.z + s * 6, 12); b.box(stein, 1.2, 0.8, 1.2, ar.x, 0.4, ar.z + s * 6); b.box(holz, 0.2, 0.2, 2, ar.x, 5.7, ar.z + s * 5.2, 0, s * 0.8) } b.cyl(holz, 0.24, 0.24, 13.6, ar.x, 6.6, ar.z, 12, Math.PI / 2)
  const sm = new THREE.MeshStandardMaterial({ map: signTexture(THREE), roughness: 0.85 }); for (const s of [-1, 1]) { const o = new THREE.Mesh(new THREE.PlaneGeometry(8, 1.72), sm); o.position.set(ar.x + s * 0.08, 5.35, ar.z); o.rotation.y = (s * Math.PI) / 2; root.add(o) } b.box(holz, 0.12, 1.76, 8.05, ar.x, 5.35, ar.z); for (const s of [-1, 1]) b.cyl(eisen, 0.02, 0.02, 0.5, ar.x, 6.35, ar.z + s * 3.4, 6)
  for (const o of b.build(root)) { o.castShadow = o.receiveShadow = true }

  // Tiere: Lage aus der Uhrzeit; festgehaltene bleiben stehen und schließen danach wieder auf
  const bau = tierBau(THREE), tiere = ANIMALS.map((an, i) => { const m = bau.mach(an.kind, i); root.add(m); return { m, p: animalAt(an, 0) as AnimalPose, fest: false, frisst: false, wo: 1, da: false } })
  let letzte = 0
  const tick = (sec: number, dt = 0.016, auge?: { x: number; y: number; z: number }): void => {
    const weit = auge ? Math.hypot(auge.x - 170, auge.z - 890) > 420 : false; if (weit) { if (tiere[0].m.visible) for (const q of tiere) q.m.visible = false; return }
    zeitU.value = sec % 1000; rad.rotation.z = -(sec * 1.4) % (Math.PI * 2); const gr = Math.min(0.1, Math.max(0, letzte ? dt : 0)); letzte = sec
    if (phase === 'saat') { const v = wuchs; wuchs = Math.min(1, wuchs + gr / 45); if (Math.floor(v * 45) !== Math.floor(wuchs * 45)) { const h = wuchs < 0.15 ? 0 : wuchs; for (let c = 0; c < N; c++) { hoch[c] = h; zelle(c) } halme.instanceMatrix.needsUpdate = true } if (wuchs >= 1) { phase = 'reif'; pg.clearRect(0, 0, pc.width, pc.height); ptex.needsUpdate = true } }
    for (const s of stangen) if (s.fall && s.o.position.y > 0.09) { s.o.position.y = Math.max(0.09, s.o.position.y - gr * 3); s.o.rotation.x += gr * 2 }
    tiere.forEach((q, i) => {
      const an = ANIMALS[i], z = animalAt(an, sec); q.m.visible = !auge || (auge.x - q.p.x) ** 2 + (auge.z - q.p.z) ** 2 < 230 * 230
      if (q.fest) q.p = { ...q.p, sp: 0, frisst: q.frisst ? Math.min(1, q.p.frisst + gr) : Math.max(0, q.p.frisst - gr), liegt: Math.max(0, q.p.liegt - gr) }
      else { const dx = z.x - q.p.x, dz = z.z - q.p.z, d = Math.hypot(dx, dz); if (d > 12 || !q.da) { q.p = z; q.da = true } else if (d > 0.4) { const v = Math.min(d, 2.2 * gr), h = Math.atan2(dx, dz), e = Math.atan2(Math.sin(h - q.p.h), Math.cos(h - q.p.h)); q.p = { ...q.p, x: q.p.x + (dx / d) * v, z: q.p.z + (dz / d) * v, h: q.p.h + e * Math.min(1, gr * 4), sp: 2.2, s: q.p.s + v, frisst: 0, liegt: 0 } } else { const e = Math.atan2(Math.sin(z.h - q.p.h), Math.cos(z.h - q.p.h)); q.p = { ...z, h: q.p.h + e * Math.min(1, gr * 6) } } }
      if (q.wo < 1) { q.wo = Math.min(1, q.wo + gr / 120); const w = (q.m.userData.tier as Tier).wolle; if (w) w.scale.set(0.62 + q.wo * 0.38, 0.62 + q.wo * 0.38, 0.8 + q.wo * 0.2) }
      if (!q.m.visible) return
      q.m.position.set(q.p.x, 0.1, q.p.z); q.m.rotation.y = q.p.h; bewegTier(q.m, { s: q.p.s, sp: q.p.sp, t: sec % 5000, frisst: q.p.frisst, liegt: q.p.liegt })
    })
  }
  tick(0)
  const lage = (i: number) => { const q = tiere[i].p; return { x: q.x, z: q.z, h: q.h } }
  return {
    tick, tractor, feld, lage, mach: bau.mach, beweg: bewegTier, makeHorse: () => { const m = bau.reitpferd(); m.userData.s = 0; return m },
    reitet: (m, sp, dt, sec, luft) => { m.userData.s = ((m.userData.s as number) ?? 0) + sp * dt; bewegTier(m, { s: m.userData.s as number, sp, t: sec % 5000, luft }) },
    halte: (i, an, frisst = false) => { tiere[i].fest = an; tiere[i].frisst = frisst; return lage(i) },
    wolle: (i, v) => { const w = (tiere[i].m.userData.tier as Tier).wolle; if (w) { tiere[i].wo = v; w.scale.set(0.62 + v * 0.38, 0.62 + v * 0.38, 0.8 + v * 0.2); w.visible = true } },
    ei: (i, da) => { eier[i].visible = da },
    stange: (i, liegt) => { const s = stangen[i]; s.fall = liegt; if (!liegt) { s.o.position.y = s.y; s.o.rotation.x = 0; s.o.rotation.y = PARCOURS[i].h } },
  }
}
