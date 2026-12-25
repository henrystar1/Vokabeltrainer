import type * as T from 'three'
import { Batch, setShadow } from '../cars/race/gfx/meshKit'
import { withSurface } from '../cars/race/gfx/surfaces'
import { armUp } from '../cars/race/gunMesh'
import { makeHuman } from '../cars/race/humanMesh'
import { poseWalker } from '../cars/race/walkerMesh'
import { HX, HZ, MAPS, type Mode, type Ob, type Team, type Unit } from './arena'

type THREE = typeof T
/** Teamfarben: Paintball Orange gegen Blau, Lasertag Pink gegen Türkis */
export const TEAM: Record<Mode, readonly [{ name: string; css: string; hex: number }, { name: string; css: string; hex: number }]> = {
  paintball: [{ name: 'Orange', css: '#ff8a1f', hex: 0xff7a10 }, { name: 'Blau', css: '#3d9bff', hex: 0x1f7bff }],
  lasertag: [{ name: 'Pink', css: '#ff4fc3', hex: 0xff2fb4 }, { name: 'Türkis', css: '#2ff3e0', hex: 0x18e8d8 }],
}
const canvas = (THREE: THREE, w: number, h: number, draw: (g: CanvasRenderingContext2D) => void): T.CanvasTexture => { const c = document.createElement('canvas'); c.width = w; c.height = h; const g = c.getContext('2d'); if (g) draw(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8; return t }

/** Marker bzw. Phaser (Lauf nach +z, Griff im Ursprung): eigene, klar als Spielgerät erkennbare Entwürfe */
export function makeMarker(THREE: THREE, mode: Mode, t: Team): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), c = TEAM[mode][t].hex, S = (k: number, r = 0.5, m = 0.2, e = 0) => new THREE.MeshStandardMaterial({ color: k, roughness: r, metalness: m, emissive: k, emissiveIntensity: e }), dark = S(0x17191e, 0.55, 0.3), col = S(c, 0.35, 0.2, 0.15), steel = S(0xa7adb5, 0.25, 0.9)
  const cy = (m: T.Material, r: number, l: number, y: number, z: number, x = 0) => b.cyl(m, r, r, l, x, y, z, 18, Math.PI / 2)
  b.box(dark, 0.034, 0.11, 0.045, 0, -0.045, -0.012, 0, 0.25); b.box(dark, 0.012, 0.04, 0.05, 0, 0.004, 0.05)
  if (mode === 'paintball') {
    b.box(col, 0.052, 0.075, 0.27, 0, 0.055, 0.06); b.box(dark, 0.056, 0.02, 0.24, 0, 0.028, 0.06); cy(dark, 0.019, 0.3, 0.068, 0.34); cy(col, 0.024, 0.05, 0.068, 0.23); cy(steel, 0.021, 0.02, 0.068, 0.49); b.box(dark, 0.034, 0.12, 0.04, 0, -0.03, 0.2, 0, -0.1)
    // Behälter mit Farbkugeln, Druckluftflasche als Schulterstütze
    b.geo(new THREE.SphereGeometry(1, 22, 16), new THREE.MeshPhysicalMaterial({ color: 0x20242b, transparent: true, opacity: 0.55, roughness: 0.12, clearcoat: 1 }), 0, 0.185, 0.09, 0, 0, 0, [0.058, 0.055, 0.095]); b.cyl(dark, 0.018, 0.02, 0.05, 0, 0.115, 0.09, 14); for (let i = 0; i < 14; i++) b.geo(new THREE.SphereGeometry(0.017, 10, 8), col, Math.sin(i * 2.4) * 0.028, 0.165 + (i % 3) * 0.017, 0.09 + Math.cos(i * 2.4) * 0.055)
    cy(steel, 0.036, 0.2, 0.03, -0.19); b.geo(new THREE.SphereGeometry(0.036, 18, 12), steel, 0, 0.03, -0.29); cy(dark, 0.02, 0.05, 0.03, -0.075)
  } else {
    const glow = new THREE.MeshBasicMaterial({ color: c }), white = S(0xd7dde6, 0.3, 0.35)
    b.box(white, 0.054, 0.09, 0.3, 0, 0.06, 0.04); b.box(dark, 0.058, 0.03, 0.31, 0, 0.022, 0.04); b.box(dark, 0.044, 0.07, 0.2, 0, 0.06, 0.28); for (const s of [-1, 1]) { b.box(glow, 0.004, 0.012, 0.42, s * 0.0285, 0.068, 0.12); b.box(glow, 0.004, 0.03, 0.05, s * 0.0285, 0.045, -0.06) }
    for (let i = 0; i < 4; i++) b.geo(new THREE.TorusGeometry(0.03, 0.006, 8, 22), glow, 0, 0.062, 0.3 + i * 0.042); cy(dark, 0.022, 0.2, 0.062, 0.38); b.cyl(glow, 0.014, 0.014, 0.01, 0, 0.062, 0.482, 16, Math.PI / 2); b.box(dark, 0.03, 0.028, 0.09, 0, 0.125, 0.02); b.box(glow, 0.02, 0.018, 0.004, 0, 0.125, 0.067); b.box(white, 0.04, 0.07, 0.13, 0, 0.03, -0.17); b.box(dark, 0.034, 0.1, 0.045, 0, -0.03, 0.22, 0, -0.1)
  }
  b.build(g); g.userData.info = { kind: 'smg', muz: [0.5, 0.066], fore: [0.21, -0.03], port: [0.05, 0.08] }; return g
}
/** Spielfigur: Overall in Teamfarbe, Maske, Weste, Marker */
export function makePlayer(THREE: THREE, mode: Mode, t: Team, seed: number): T.Group {
  const c = TEAM[mode][t], m = makeHuman(THREE, { shirt: mode === 'paintball' ? c.css : '#161a26', pants: mode === 'paintball' ? '#2b2f38' : '#0e1119', seed }), inner = m.children[0] as T.Group, b = new Batch(THREE)
  const S = (k: number, r = 0.6, me = 0.1, e = 0) => new THREE.MeshStandardMaterial({ color: k, roughness: r, metalness: me, emissive: k, emissiveIntensity: e }), dark = S(0x14161c, 0.6), col = S(c.hex, 0.4, 0.1, 0.12), glow = new THREE.MeshBasicMaterial({ color: c.hex })
  // Weste
  b.box(dark, 0.35, 0.4, 0.09, 0, 1.2, 0.14); b.box(dark, 0.35, 0.42, 0.09, 0, 1.2, -0.145); for (const s of [-1, 1]) { b.box(dark, 0.055, 0.2, 0.25, s * 0.19, 1.12, 0); b.box(dark, 0.075, 0.05, 0.29, s * 0.115, 1.43, 0) }
  if (mode === 'paintball') {
    for (const x of [-0.11, 0, 0.11]) b.cyl(col, 0.035, 0.035, 0.17, x, 1.09, 0.215, 14); for (const x of [-0.1, 0.1]) b.cyl(dark, 0.037, 0.037, 0.02, x, 1.18, 0.215, 14); b.box(col, 0.2, 0.09, 0.02, 0, 1.34, 0.19); for (const x of [-0.11, 0, 0.11]) b.cyl(dark, 0.036, 0.036, 0.2, x, 1.06, -0.22, 14)
    // Vollmaske mit großer Scheibe
    b.geo(new THREE.SphereGeometry(1, 24, 18, 0, Math.PI * 2, 0, Math.PI * 0.62), dark, 0, 1.68, -0.006, 0, 0, 0, [0.117, 0.132, 0.14]); b.geo(new THREE.SphereGeometry(1, 22, 14, 0.25, Math.PI - 0.5, 1.0, 0.75), new THREE.MeshPhysicalMaterial({ color: 0xffb347, roughness: 0.04, metalness: 0.7, clearcoat: 1 }), 0, 1.675, 0.014, 0, 0, 0, [0.118, 0.135, 0.142]); b.box(col, 0.13, 0.085, 0.07, 0, 1.555, 0.115, 0, 0.25); for (let i = 0; i < 3; i++) b.box(dark, 0.09, 0.008, 0.01, 0, 1.535 + i * 0.022, 0.156, 0, 0.25); b.box(dark, 0.14, 0.012, 0.09, 0, 1.755, 0.14, 0, 0.1)
  } else {
    for (const z of [0.192, -0.198]) { b.geo(new THREE.TorusGeometry(0.072, 0.011, 8, 28), glow, 0, 1.24, z); b.cyl(glow, 0.03, 0.03, 0.012, 0, 1.24, z, 18, Math.PI / 2); for (const s of [-1, 1]) { b.box(glow, 0.014, 0.3, 0.012, s * 0.145, 1.2, z); b.box(glow, 0.1, 0.012, 0.012, s * 0.09, 1.05, z) } } for (const s of [-1, 1]) b.box(glow, 0.012, 0.03, 0.2, s * 0.222, 1.42, 0)
    b.geo(new THREE.SphereGeometry(1, 22, 14, 0.2, Math.PI - 0.4, 1.12, 0.42), glow, 0, 1.68, 0.012, 0, 0, 0, [0.106, 0.125, 0.128]); b.geo(new THREE.TorusGeometry(0.108, 0.01, 8, 30), dark, 0, 1.69, 0, 0, Math.PI / 2, 0, [1, 1.16, 1])
  }
  b.build(inner); const gun = makeMarker(THREE, mode, t); inner.add(gun); m.userData.gunMesh = gun; m.userData.gunned = true; m.userData.gunThree = THREE; m.userData.glow = glow; return m
}

const splatTex = (THREE: THREE): T.CanvasTexture => canvas(THREE, 128, 128, (g) => { g.fillStyle = '#fff'; let s = 11; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; g.beginPath(); for (let i = 0; i <= 40; i++) { const a = (i / 40) * 6.2832, r = 27 + Math.sin(a * 5 + 1) * 6 + Math.sin(a * 9) * 5 + R() * 5; g.lineTo(64 + Math.cos(a) * r, 64 + Math.sin(a) * r) } g.fill(); for (let i = 0; i < 26; i++) { const a = R() * 6.2832, r = 34 + R() * 26, q = 1.5 + R() * 5; g.beginPath(); g.ellipse(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, q * 1.6, q, a, 0, 7); g.fill() } })

export interface View {
  scene: T.Scene; camera: T.PerspectiveCamera
  shot: (u: Unit, x: number, y: number, z: number, dx: number, dy: number, dz: number, len: number, mine: boolean) => void
  splat: (x: number, y: number, z: number, nx: number, ny: number, nz: number, t: Team) => void; body: (u: Unit, x: number, y: number, z: number, t: Team) => void
  clean: (id: string) => void
  frame: (s: { units: readonly Unit[]; balls: ReadonlyArray<{ x: number; y: number; z: number; t: Team }>; me: string; dt: number; now: number; low: number; bob: number; load: number; zoom: boolean; spec: Unit | null }) => void
  dispose: () => void
}
const SPLATS = 420, BALLS = 160, BEAMS = 26, BITS = 260
export function buildArena(THREE: THREE, mode: Mode, lite: boolean): View {
  const pb = mode === 'paintball', scene = new THREE.Scene(), camera = new THREE.PerspectiveCamera(74, 1, 0.03, 160), b = new Batch(THREE), root = new THREE.Group(), /** Dach und Wände: werfen keinen Schatten */ top = new Batch(THREE), topG = new THREE.Group(); scene.add(root, topG)
  const S = (c: number, r = 0.7, m = 0, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: e }), L = (c: number) => new THREE.MeshBasicMaterial({ color: c, toneMapped: false }), A = TEAM[mode][0], B = TEAM[mode][1], H = 9.5
  const moving: Array<(now: number) => void> = []
  scene.background = new THREE.Color(pb ? 0x9aa6b4 : 0x04030c); scene.fog = pb ? new THREE.Fog(0x9aa6b4, 45, 120) : new THREE.FogExp2(0x0a0620, 0.021)
  const text = (txt: string, w: number, h: number, fg: string, bg: string, glow = false) => new THREE.MeshBasicMaterial({ map: canvas(THREE, 1024, Math.round((1024 * h) / w), (g) => { const q = g.canvas.height; if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 1024, q) } g.font = `italic 900 ${q * 0.72}px "Arial Black", Arial, sans-serif`; const k = Math.min(1, 960 / g.measureText(txt).width); g.font = `italic 900 ${q * 0.72 * k}px "Arial Black", Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; if (glow) { g.shadowColor = fg; g.shadowBlur = q * 0.2 } g.fillStyle = glow ? '#fff' : fg; g.fillText(txt, 512, q * 0.54) }), transparent: !bg, toneMapped: false })
  const sign = (m: T.Material, w: number, h: number, x: number, y: number, z: number, ry: number) => { const o = new THREE.Mesh(new THREE.PlaneGeometry(w, h), m); o.position.set(x, y, z); o.rotation.y = ry; root.add(o); return o }
  if (pb) {
    // Kunstrasen mit Mäh-Streifen, Linien und Mittelkreis
    const turf = canvas(THREE, 2048, 1280, (g) => { const W = 2048, Q = 1280, px = W / (HX * 2); for (let i = 0; i < 12; i++) { g.fillStyle = i % 2 ? '#3f8a3c' : '#479645'; g.fillRect((i * W) / 12, 0, W / 12 + 1, Q) } let s = 5; const R = () => (s = (s * 16807) % 2147483647) / 2147483647; for (let i = 0; i < 60000; i++) { g.fillStyle = ['#356f33', '#5aa956', '#2f6a30', '#4f9d4b'][i % 4]; g.globalAlpha = 0.5; g.fillRect(R() * W, R() * Q, 1.4, 4 + R() * 5) } g.globalAlpha = 0.95; g.strokeStyle = '#f4f7f2'; g.lineWidth = 5; g.strokeRect(12, 12, W - 24, Q - 24); g.beginPath(); g.moveTo(W / 2, 12); g.lineTo(W / 2, Q - 12); g.stroke(); g.beginPath(); g.arc(W / 2, Q / 2, 4.6 * px, 0, 7); g.stroke(); for (const [x, c] of [[0, A.css], [1, B.css]] as const) { g.fillStyle = c; g.globalAlpha = 0.45; g.fillRect(x ? W - 3.2 * px : 0, 0, 3.2 * px, Q); g.globalAlpha = 0.95; g.strokeRect(x ? W - 3.2 * px : 12, 12, 3.2 * px - 12, Q - 24) } })
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), new THREE.MeshStandardMaterial({ map: turf, roughness: 0.95 })); fl.rotation.x = -Math.PI / 2; fl.receiveShadow = true; root.add(fl)
    const conc = withSurface(THREE, S(0x596069, 0.9), 'concrete', { bump: 0.02, tint: 0.7, macro: 0.6 }), wall = withSurface(THREE, S(0xb4bcc6, 0.85), 'concrete', { bump: 0.02, tint: 0.5, macro: 0.4 }), steel = S(0x2a3038, 0.5, 0.6), pad = [S(A.hex, 0.5, 0, 0.06), S(B.hex, 0.5, 0, 0.06)], white = S(0xe9edf1, 0.7), dark = S(0x15181d, 0.8)
    b.box(conc, 74, 0.1, 54, 0, -0.07, 0); for (const s of [-1, 1]) { top.box(wall, 74, H, 0.6, 0, H / 2, s * 24); top.box(wall, 0.6, H, 48, s * 36, H / 2, 0); for (const [y, k, c] of [[1.4, 2.8, 0x2b3a52], [2.95, 0.3, 0xf2f4f6]] as const) { top.box(S(c, 0.8), 73, k, 0.1, 0, y, s * 23.65); top.box(S(c, 0.8), 0.1, k, 47, s * 35.65, y, 0) } } top.box(new THREE.MeshBasicMaterial({ color: 0x66707d }), 74, 0.3, 54, 0, H + 0.2, 0)
    // Bande mit Polstern, darüber Netz an Masten
    for (const s of [-1, 1]) { for (let i = 0; i < 24; i++) { const x = -HX + 1 + i * 2; b.box(x < 0 ? pad[0] : pad[1], 1.94, 0.95, 0.22, x, 0.48, s * (HZ + 0.14)); b.box(white, 1.94, 0.1, 0.24, x, 0.98, s * (HZ + 0.14)) } for (let i = 0; i < 15; i++) { b.box(pad[s < 0 ? 0 : 1], 0.22, 0.95, 1.94, s * (HX + 0.14), 0.48, -HZ + 1 + i * 2); b.box(white, 0.24, 0.1, 1.94, s * (HX + 0.14), 0.98, -HZ + 1 + i * 2) } for (let i = 0; i <= 8; i++) b.cyl(steel, 0.07, 0.07, 6, -HX + i * 6, 3, s * (HZ + 0.3), 12); for (let i = 1; i < 5; i++) b.cyl(steel, 0.07, 0.07, 6, s * (HX + 0.3), 3, -HZ + i * 6, 12); b.cyl(steel, 0.05, 0.05, HX * 2 + 0.6, 0, 6, s * (HZ + 0.3), 10, 0, Math.PI / 2); b.cyl(steel, 0.05, 0.05, HZ * 2 + 0.6, s * (HX + 0.3), 6, 0, 10, Math.PI / 2) }
    const net = canvas(THREE, 64, 64, (g) => { g.clearRect(0, 0, 64, 64); g.strokeStyle = 'rgba(12,14,18,.85)'; g.lineWidth = 3; g.strokeRect(0, 0, 64, 64) }); net.wrapS = net.wrapT = THREE.RepeatWrapping; for (const [w, x, z, ry] of [[HX * 2, 0, HZ + 0.28, 0], [HX * 2, 0, -HZ - 0.28, 0], [HZ * 2, HX + 0.28, 0, Math.PI / 2], [HZ * 2, -HX - 0.28, 0, Math.PI / 2]] as const) { const t = net.clone(); t.repeat.set(w * 4, 20); t.needsUpdate = true; const o = new THREE.Mesh(new THREE.PlaneGeometry(w, 5), new THREE.MeshBasicMaterial({ map: t, transparent: true, side: THREE.DoubleSide, depthWrite: false, opacity: 0.55 })); o.position.set(x, 3.5, z); o.rotation.y = ry; root.add(o) }
    // Tribüne mit Zuschauern
    const fan = [0xd9584a, 0x3a78c9, 0xe8b23a, 0x54a35f, 0xe7e3da, 0x8a5bb0].map((c) => S(c, 0.9)), skin = [0xe0b592, 0x9a6845, 0xc99068].map((c) => S(c, 0.8)); for (let r = 0; r < 4; r++) { b.box(conc, 46, 0.55 + r * 0.55, 1.1, 0, (0.55 + r * 0.55) / 2, HZ + 2.4 + r * 1.1); b.box(dark, 45, 0.08, 0.4, 0, 0.6 + r * 0.55, HZ + 2.3 + r * 1.1); for (let i = 0; i < 38; i++) if ((i * 7 + r * 11) % 5) { const x = -22 + i * 1.18 + ((i * 13) % 5) * 0.07, y = 0.64 + r * 0.55, z = HZ + 2.35 + r * 1.1; b.geo(new THREE.CapsuleGeometry(0.17, 0.34, 3, 8), fan[(i * 3 + r) % 6], x, y + 0.34, z); b.geo(new THREE.SphereGeometry(0.11, 8, 6), skin[(i + r) % 3], x, y + 0.76, z) } }
    // Dachträger, Strahler, Banner
    for (let i = 0; i < 7; i++) { const x = -27 + i * 9; for (const y of [H - 0.4, H - 1.3]) top.box(steel, 0.14, 0.12, 47, x, y, 0); for (let k = 0; k < 16; k++) top.box(steel, 0.07, 1.25, 0.07, x, H - 0.85, -22.5 + k * 3, 0, k % 2 ? 0.75 : -0.75); for (const z of [-13, -4.5, 4.5, 13]) { top.box(dark, 0.9, 0.2, 0.6, x, H - 1.5, z); top.box(L(0xfff8e4), 0.8, 0.03, 0.5, x, H - 1.61, z) } }
    sign(text('PAINTBALL', 20, 3.2, '#ffffff', '#141a24'), 20, 3.2, 0, 6.2, 23.65, Math.PI); sign(text('PAINTBALL', 20, 3.2, '#ffffff', '#141a24'), 20, 3.2, 0, 4.6, -23.65, 0); sign(text(`TEAM ${A.name.toUpperCase()}`, 12, 2, '#fff', A.css), 12, 2, -35.6, 5, 0, Math.PI / 2); sign(text(`TEAM ${B.name.toUpperCase()}`, 12, 2, '#fff', B.css), 12, 2, 35.6, 5, 0, -Math.PI / 2)
    // Aufblasbare Deckungen: glänzende Folie mit Nähten, Ventil und Spanngurten
    const vinyl = [A.hex, B.hex, 0xf0c419].map((c) => new THREE.MeshPhysicalMaterial({ color: c, roughness: 0.32, clearcoat: 0.8, clearcoatRoughness: 0.25 })), seam = S(0xf5f6f7, 0.45), strap = S(0x1c2027, 0.7)
    for (const o of MAPS.paintball) bunker(THREE, b, o, vinyl[o.c], seam, strap)
    scene.add(new THREE.HemisphereLight(0xf2f6ff, 0x7c9a74, 1.75)); const sun = new THREE.DirectionalLight(0xfff4de, 2.3); sun.position.set(-9, 22, -12); sun.castShadow = !lite; sun.shadow.mapSize.set(2048, 2048); const c = sun.shadow.camera; c.left = -30; c.right = 30; c.top = 22; c.bottom = -22; c.near = 4; c.far = 50; sun.shadow.bias = -0.0006; sun.shadow.normalBias = 0.03; scene.add(sun)
  } else {
    // Boden: dunkle Platten mit leuchtendem Raster und Teamzonen
    const grid = canvas(THREE, 2048, 1280, (g) => { const W = 2048, Q = 1280, px = W / (HX * 2); g.fillStyle = '#070612'; g.fillRect(0, 0, W, Q); g.lineWidth = 2; for (let i = 0; i <= HX * 2; i += 2) { const k = i / (HX * 2); g.strokeStyle = k < 0.5 ? `rgba(255,60,190,${0.55 - k * 0.5})` : `rgba(40,240,225,${k * 0.5 + 0.05})`; g.beginPath(); g.moveTo(i * px, 0); g.lineTo(i * px, Q); g.stroke() } for (let i = 0; i <= HZ * 2; i += 2) { const q = g.createLinearGradient(0, 0, W, 0); q.addColorStop(0, 'rgba(255,60,190,.55)'); q.addColorStop(0.5, 'rgba(120,90,255,.3)'); q.addColorStop(1, 'rgba(40,240,225,.55)'); g.strokeStyle = q; g.beginPath(); g.moveTo(0, i * px); g.lineTo(W, i * px); g.stroke() } g.lineWidth = 7; g.strokeStyle = '#8a6bff'; g.beginPath(); g.arc(W / 2, Q / 2, 3.4 * px, 0, 7); g.stroke(); for (const [x, c] of [[0, A.css], [1, B.css]] as const) { g.fillStyle = c; g.globalAlpha = 0.2; g.fillRect(x ? W - 3.2 * px : 0, 0, 3.2 * px, Q); g.globalAlpha = 1; g.fillRect(x ? W - 3.2 * px : 3.2 * px - 6, 0, 6, Q) } })
    const fl = new THREE.Mesh(new THREE.PlaneGeometry(HX * 2, HZ * 2), new THREE.MeshStandardMaterial({ map: grid, emissive: 0xffffff, emissiveMap: grid, emissiveIntensity: 0.9, roughness: 0.22, metalness: 0.55 })); fl.rotation.x = -Math.PI / 2; root.add(fl)
    const blk = S(0x0c0b18, 0.55, 0.45, 0.1), pan = S(0x15132a, 0.4, 0.5, 0.15), na = L(A.hex), nb = L(B.hex), vio = L(0x8a5cff), Hh = 7
    for (const s of [-1, 1]) { b.box(blk, HX * 2 + 1, Hh, 0.5, 0, Hh / 2, s * (HZ + 0.25)); b.box(blk, 0.5, Hh, HZ * 2 + 1, s * (HX + 0.25), Hh / 2, 0); for (let i = 0; i < 12; i++) { const x = -HX + 2 + i * 4, m = x < 0 ? na : nb; b.box(pan, 3.5, 4.4, 0.08, x, 3, s * (HZ - 0.02)); b.box(m, 0.07, 4.6, 0.06, x + 2, 3, s * (HZ - 0.04)); b.box(m, 1.5, 0.05, 0.06, x, 2 + (i % 3), s * (HZ - 0.07), 0, 0, i % 2 ? 0.55 : -0.55) } for (const y of [0.12, 5.6]) { b.box(na, HX, 0.07, 0.07, -HX / 2, y, s * (HZ - 0.06)); b.box(nb, HX, 0.07, 0.07, HX / 2, y, s * (HZ - 0.06)); b.box(s < 0 ? na : nb, 0.07, 0.07, HZ * 2, s * (HX - 0.06), y, 0) } for (let i = 0; i < 7; i++) b.box(s < 0 ? na : nb, 0.06, 2.4, 0.09, s * (HX - 0.05), 2.4, -12 + i * 4, 0, i % 2 ? 0.5 : -0.5) }
    b.box(blk, HX * 2 + 1, 0.3, HZ * 2 + 1, 0, Hh + 0.15, 0); for (let i = 0; i < 8; i++) b.box(i < 4 ? na : nb, 0.1, 0.06, HZ * 2 - 2, -21 + i * 6, Hh - 0.05, 0); for (const z of [-10, 0, 10]) b.box(vio, HX * 2 - 2, 0.06, 0.1, 0, Hh - 0.06, z)
    const gl = [na, nb, vio]; for (const o of MAPS.lasertag) neon(THREE, b, o, blk, pan, gl[o.c])
    sign(text('LASERTAG', 15, 2.6, '#a98bff', '', true), 15, 2.6, 0, 4.6, -HZ + 0.12, 0); sign(text('LASERTAG', 15, 2.6, '#a98bff', '', true), 15, 2.6, 0, 4.6, HZ - 0.12, Math.PI); sign(text(A.name.toUpperCase(), 8, 1.8, A.css, '', true), 8, 1.8, -HX + 0.12, 4.4, 0, Math.PI / 2); sign(text(B.name.toUpperCase(), 8, 1.8, B.css, '', true), 8, 1.8, HX - 0.12, 4.4, 0, -Math.PI / 2)
    scene.add(new THREE.HemisphereLight(0x9a90ff, 0x4a2f8a, 2.6)); for (const [x, z, c, i] of [[-17, 0, A.hex, 90], [17, 0, B.hex, 90], [0, 0, 0x7b5cff, 60], [-8, -9, A.hex, 34], [8, 9, B.hex, 34]] as const) { const l = new THREE.PointLight(c, i, 30, 1.7); l.position.set(x, 5, z); scene.add(l) }
    // schwenkende Lichtkegel im Nebel
    const cone = new THREE.ConeGeometry(1.5, 7.4, 40, 6, true).translate(0, -3.7, 0); { const q = cone.getAttribute('position'), c = new Float32Array(q.count * 3); for (let i = 0; i < q.count; i++) c.fill(Math.max(0, 1 + q.getY(i) / 6.6) ** 1.6, i * 3, i * 3 + 3); cone.setAttribute('color', new THREE.BufferAttribute(c, 3)) } for (let i = 0; i < 8; i++) { const m = new THREE.Mesh(cone, new THREE.MeshBasicMaterial({ color: [A.hex, 0x7b5cff, B.hex, 0x7b5cff][i % 4], transparent: true, opacity: 0.2, vertexColors: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, fog: false })); m.position.set(-18 + i * 5.2, Hh - 0.1, i % 2 ? 7 : -7); root.add(m); moving.push((n) => { m.rotation.set(Math.sin(n / 1300 + i * 1.7) * 0.55, 0, Math.cos(n / 1700 + i) * 0.55) }) }
    const dust = new THREE.BufferGeometry(), dp = new Float32Array(420 * 3); for (let i = 0; i < 420; i++) { dp[i * 3] = ((i * 7.31) % (HX * 2)) - HX; dp[i * 3 + 1] = (i * 3.17) % 6; dp[i * 3 + 2] = ((i * 5.77) % (HZ * 2)) - HZ } dust.setAttribute('position', new THREE.BufferAttribute(dp, 3)); const dm = new THREE.Points(dust, new THREE.PointsMaterial({ color: 0xb8a6ff, size: 0.035, transparent: true, opacity: 0.5, depthWrite: false })); root.add(dm); moving.push((n) => { dm.position.y = Math.sin(n / 4000) * 0.3; dm.position.x = Math.sin(n / 5200) * 0.6 })
  }
  b.build(root); top.build(topG); if (pb) setShadow(root); root.traverse((o) => { if ((o as T.Mesh).isMesh) o.matrixAutoUpdate = moving.length > 0; o.updateMatrix() })

  // ── Bewegliches ──
  const cols = [new THREE.Color(A.hex), new THREE.Color(B.hex)], o3 = new THREE.Object3D(), up = new THREE.Vector3(0, 0, 1), nv = new THREE.Vector3(), q0 = new THREE.Quaternion(), HIDE = new THREE.Matrix4().makeScale(0, 0, 0)
  const inst = (g: T.BufferGeometry, m: T.Material, n: number) => { const i = new THREE.InstancedMesh(g, m, n); i.frustumCulled = false; for (let k = 0; k < n; k++) { i.setMatrixAt(k, HIDE); i.setColorAt(k, cols[0]) } scene.add(i); return i }
  const splats = pb ? inst(new THREE.PlaneGeometry(1, 1), new THREE.MeshStandardMaterial({ map: splatTex(THREE), transparent: true, depthWrite: false, roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -4 }), SPLATS) : null, balls = pb ? inst(new THREE.SphereGeometry(0.045, 10, 8), new THREE.MeshStandardMaterial({ roughness: 0.25, emissive: 0x222222 }), BALLS) : null
  const beams = pb ? [] : Array.from({ length: BEAMS }, () => { const g = new THREE.Group(), core = new THREE.Mesh(new THREE.CylinderGeometry(0.012, 0.012, 1, 6).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, depthWrite: false, fog: false })), halo = new THREE.Mesh(new THREE.CylinderGeometry(0.045, 0.045, 1, 8, 1, true).rotateX(Math.PI / 2).translate(0, 0, 0.5), new THREE.MeshBasicMaterial({ transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, fog: false })); g.add(core, halo); g.visible = false; scene.add(g); return { g, core: core.material, halo: halo.material, t: 9 } })
  const bits = inst(new THREE.SphereGeometry(1, 6, 5), pb ? new THREE.MeshStandardMaterial({ roughness: 0.3 }) : new THREE.MeshBasicMaterial({ toneMapped: false }), BITS), bit = Array.from({ length: BITS }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, s: 0 })); let nS = 0, nB = 0, nP = 0
  const spray = (x: number, y: number, z: number, nx: number, ny: number, nz: number, t: Team, n: number, v: number) => { for (let i = 0; i < n; i++) { const k = nP++ % BITS, e = bit[k]; e.x = x; e.y = y; e.z = z; e.vx = (nx + Math.random() * 1.6 - 0.8) * v; e.vy = (ny + Math.random() * 1.4 - 0.3) * v; e.vz = (nz + Math.random() * 1.6 - 0.8) * v; e.t = 0.25 + Math.random() * 0.4; e.s = 0.012 + Math.random() * (pb ? 0.03 : 0.014); bits.setColorAt(k, cols[t]) } if (bits.instanceColor) bits.instanceColor.needsUpdate = true }
  const men = new Map<string, { m: T.Group; ph: number; team: Team; marks: T.Mesh[]; fall: number; name: T.Sprite }>(), markG = new THREE.CircleGeometry(0.075, 14), markM = [0, 1].map((t) => new THREE.MeshStandardMaterial({ color: cols[t], roughness: 0.25, polygonOffset: true, polygonOffsetFactor: -3, side: THREE.DoubleSide }))
  const tagOf = (txt: string, css: string) => { const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: canvas(THREE, 256, 56, (g) => { g.font = 'bold 34px Arial'; g.textAlign = 'center'; g.fillStyle = '#000a'; g.fillText(txt, 129, 40); g.fillStyle = css; g.fillText(txt, 128, 38) }), transparent: true, depthWrite: false })); s.scale.set(1.4, 0.31, 1); s.position.y = 2.08; return s }
  // Marker in der eigenen Hand
  const hand = new THREE.Group(); camera.add(hand); scene.add(camera); let mine: T.Group | null = null, mineT: Team | null = null, kick = 0; const muz = new THREE.Vector3()
  const handLight = new THREE.PointLight(0xffffff, pb ? 0 : 0.5, 2.5); handLight.position.set(0.1, 0.1, -0.2); camera.add(handLight)
  return {
    scene, camera,
    shot(u, x, y, z, dx, dy, dz, len, own) {
      if (own) kick = 1; if (pb) return
      const q = beams[nB++ % BEAMS]; let sx = x, sy = y - 0.12, sz = z; if (own && mine) { mine.updateWorldMatrix(true, false); muz.set(0, 0.062, 0.48).applyMatrix4(mine.matrixWorld); sx = muz.x; sy = muz.y; sz = muz.z }
      const ex = x + dx * len, ey = y + dy * len, ez = z + dz * len; q.g.position.set(sx, sy, sz); q.g.lookAt(ex, ey, ez); q.g.scale.set(1, 1, Math.hypot(ex - sx, ey - sy, ez - sz)); q.halo.color.copy(cols[u.team]); q.t = 0; q.g.visible = true
    },
    splat(x, y, z, nx, ny, nz, t) {
      spray(x, y, z, nx, ny, nz, t, pb ? 5 : 7, pb ? 1.8 : 3); if (!splats) return
      const k = nS++ % SPLATS; o3.position.set(x + nx * 0.012, y + ny * 0.012, z + nz * 0.012); q0.setFromUnitVectors(up, nv.set(nx, ny, nz).normalize()); o3.quaternion.copy(q0); o3.rotateZ(Math.random() * 6.28); o3.scale.setScalar(0.3 + Math.random() * 0.28); o3.updateMatrix(); splats.setMatrixAt(k, o3.matrix); splats.setColorAt(k, cols[t]); splats.instanceMatrix.needsUpdate = true; if (splats.instanceColor) splats.instanceColor.needsUpdate = true
    },
    body(u, x, y, z, t) {
      spray(x, y, z, 0, 0.4, 0, t, pb ? 16 : 22, pb ? 2.4 : 3.6); const q = men.get(u.id); if (!q || !pb || q.marks.length > 8) return
      const a = Math.atan2(x - u.x, z - u.z) - u.h, m = new THREE.Mesh(markG, markM[t]); m.position.set(Math.sin(a) * 0.2, Math.max(0.85, Math.min(1.45, y - u.y)), Math.cos(a) * 0.2); m.rotation.y = a; m.scale.set(1.2, 0.9 + Math.random() * 0.5, 1); (q.m.children[0] as T.Group).add(m); q.marks.push(m)
    },
    clean(id) { const q = men.get(id); if (!q) return; for (const m of q.marks) m.parent?.remove(m); q.marks = []; q.fall = 0 },
    frame({ units, balls: bl, me, dt, now, low, bob, load, zoom, spec }) {
      for (const f of moving) f(now)
      const ids = new Set(units.map((u) => u.id)); for (const [id, q] of men) if (!ids.has(id)) { scene.remove(q.m); men.delete(id) }
      const self = units.find((u) => u.id === me)
      for (const [i, u] of units.entries()) {
        let q = men.get(u.id); if (q && q.team !== u.team) { scene.remove(q.m); men.delete(u.id); q = undefined }
        if (!q) { const m = makePlayer(THREE, mode, u.team, i * 7 + 3); setShadow(m, pb && !lite); const name = tagOf(u.name, TEAM[mode][u.team].css); m.add(name); scene.add(m); men.set(u.id, (q = { m, ph: i, team: u.team, marks: [], fall: 0, name })) }
        // Ausgeschieden: Paintballer heben die Hand und gehen vom Feld, Laser-Westen gehen aus
        const out = u.life <= 0; q.fall = Math.max(0, Math.min(1, q.fall + (out ? dt * 2.4 : -dt * 6))); q.ph += dt * (3 + u.v * 1.55); q.m.visible = u.id !== me && u.id !== spec?.id; q.m.position.set(u.x, u.y, u.z); q.m.rotation.y = u.h; q.name.visible = !!self && u.team === self.team && !out
        const d = q.m.userData as Record<string, unknown>, inner = q.m.children[0] as T.Group; poseWalker(q.m, q.ph, out ? 0 : u.v, 0, u.y > 0.05 && u.v > 0, 0); d.aim = 1 - q.fall; d.aimP = u.p
        const crouch = u.low && !out ? 1 : 0, k = d as Record<string, T.Group>; inner.position.y -= crouch * 0.42; if (crouch) { k.legL.rotation.x = -1.25; k.kneeL.rotation.x = 1.75; k.legR.rotation.x = -0.35; k.kneeR.rotation.x = 1.85 }
        armUp(q.m); if (out) { inner.rotation.x = 0.16 * q.fall; k.armL.rotation.set(-2.75 * q.fall, 0, 0.12); k.elbowL.rotation.x = -0.1 }
        ;(d.glow as T.MeshBasicMaterial).color.copy(cols[u.team]).multiplyScalar(out ? 0.12 + (Math.floor(now / 160) % 2) * 0.25 : u.safe > 0 && Math.floor(now / 120) % 2 ? 0.4 : 1)
      }
      if (balls) { for (let i = 0; i < BALLS; i++) { const p = bl[i]; if (p) { o3.position.set(p.x, p.y, p.z); o3.quaternion.identity(); o3.scale.setScalar(1); o3.updateMatrix(); balls.setMatrixAt(i, o3.matrix); balls.setColorAt(i, cols[p.t]) } else balls.setMatrixAt(i, HIDE) } balls.instanceMatrix.needsUpdate = true; if (balls.instanceColor) balls.instanceColor.needsUpdate = true }
      for (const q of beams) if (q.g.visible) { q.t += dt; const a = 1 - q.t / 0.16; if (a <= 0) q.g.visible = false; q.core.opacity = Math.max(0, a); q.halo.opacity = Math.max(0, a * 0.7) }
      bit.forEach((e, k) => { if (e.t <= 0) return; e.t -= dt; e.x += e.vx * dt; e.y += e.vy * dt; e.z += e.vz * dt; e.vy -= 9 * dt; if (e.t <= 0 || e.y < 0) { e.t = 0; bits.setMatrixAt(k, HIDE) } else { o3.position.set(e.x, e.y, e.z); o3.quaternion.identity(); o3.scale.setScalar(e.s * Math.min(1, e.t * 5)); o3.updateMatrix(); bits.setMatrixAt(k, o3.matrix) } }); bits.instanceMatrix.needsUpdate = true
      // Kamera: eigene Augen oder Zuschauerblick
      const see = spec ?? self; if (see) { const eye = 1.62 - (spec ? (see.low ? 0.5 : 0) : low * 0.57); camera.position.set(see.x, see.y + eye + Math.sin(bob * 2) * 0.022 * Math.min(1, see.v / 5), see.z); camera.rotation.order = 'YXZ'; camera.rotation.set(see.p, see.h + Math.PI, 0) }
      const wantF = zoom ? 46 : 74; if (Math.abs(camera.fov - wantF) > 0.1) { camera.fov += (wantF - camera.fov) * Math.min(1, dt * 14); camera.updateProjectionMatrix() }
      if (see && mineT !== see.team) { if (mine) hand.remove(mine); mine = makeMarker(THREE, mode, see.team); mine.rotation.y = Math.PI; mine.scale.setScalar(0.86); hand.add(mine); mineT = see.team; const sl = new Batch(THREE), sm = new THREE.MeshStandardMaterial({ color: pb ? cols[see.team] : 0x161a26, roughness: 0.8 }), gm = new THREE.MeshStandardMaterial({ color: 0x15171c, roughness: 0.7 }); sl.cyl(sm, 0.05, 0.036, 0.32, 0.05, -0.12, -0.2, 14, 1.25); sl.geo(new THREE.SphereGeometry(1, 14, 10), gm, 0.004, -0.045, -0.005, 0, 0, 0, [0.034, 0.045, 0.04]); sl.cyl(sm, 0.05, 0.036, 0.4, -0.07, -0.16, 0.07, 14, 0.95, -0.35); sl.geo(new THREE.SphereGeometry(1, 14, 10), gm, 0.012, -0.045, 0.21, 0, 0, 0, [0.036, 0.042, 0.042]); sl.build(mine) }
      kick = Math.max(0, kick - dt * 9); const ld = load > 0 ? Math.sin(Math.min(1, load) * Math.PI) : 0, w = see ? Math.min(1, see.v / 5) : 0; hand.visible = !!see && see.life > 0; hand.position.set((zoom ? 0 : 0.2) + Math.sin(bob) * 0.012 * w, (zoom ? (pb ? -0.2 : -0.115) : -0.215) - Math.abs(Math.cos(bob)) * 0.012 * w - ld * 0.16, -0.5 + kick * 0.04); hand.rotation.set(kick * 0.05 - ld * 0.7, 0, ld * 0.4)
    },
    dispose() { scene.traverse((o) => { const m = o as T.Mesh; if (m.geometry) m.geometry.dispose(); const mt = m.material as T.Material | T.Material[] | undefined; for (const x of Array.isArray(mt) ? mt : mt ? [mt] : []) { (x as T.MeshStandardMaterial).map?.dispose(); x.dispose() } }) },
  }
}
/** Aufblasbare Deckung */
function bunker(THREE: THREE, b: Batch, o: Ob, m: T.Material, seam: T.Material, strap: T.Material): void {
  const { x, z, w, d, h } = o, ring = (r: number, y: number, t = 0.022) => b.geo(new THREE.TorusGeometry(r, t, 8, 34), seam, x, y, z, 0, Math.PI / 2)
  if (o.k === 'zyl') { const r = w / 2; b.geo(new THREE.LatheGeometry([[0, 0], [r * 0.96, 0], [r * 1.02, h * 0.08], [r, h * 0.32], [r * 1.03, h * 0.5], [r, h * 0.7], [r * 1.02, h * 0.92], [r * 0.9, h * 0.985], [0, h]].map(([a, y]) => new THREE.Vector2(a, y)), 36), m, x, 0, z); for (const k of [0.32, 0.7]) ring(r * 1.0, h * k); ring(r * 0.92, h * 0.97) }
  else if (o.k === 'kegel') { const r = w / 2; b.geo(new THREE.LatheGeometry([[0, 0], [r, 0], [r * 1.02, h * 0.06], [r * 0.64, h * 0.5], [r * 0.3, h * 0.92], [r * 0.18, h * 0.99], [0, h]].map(([a, y]) => new THREE.Vector2(a, y)), 34), m, x, 0, z); ring(r * 0.86, h * 0.24); ring(r * 0.55, h * 0.61) }
  else if (o.k === 'wurst') { const al = w >= d, l = al ? w : d, r = (al ? d : w) / 2; b.geo(new THREE.CapsuleGeometry(r, l - 2 * r, 10, 28), m, x, h / 2, z, 0, al ? 0 : Math.PI / 2, al ? Math.PI / 2 : 0, [h / (2 * r), 1, 1].map((v, i) => (al ? (i === 0 ? v : 1) : i === 2 ? v : 1)) as [number, number, number]); for (const k of [-0.3, 0, 0.3]) b.geo(new THREE.TorusGeometry(r * 1.005, 0.02, 8, 30), seam, x + (al ? k * l : 0), h / 2, z + (al ? 0 : k * l), al ? Math.PI / 2 : 0, 0, 0, [1, h / (2 * r), 1]) }
  else { const s = new THREE.Shape(), q = 0.16, W = w / 2 - q, D = d / 2 - q; s.moveTo(-W, -D - q); s.lineTo(W, -D - q); s.quadraticCurveTo(W + q, -D - q, W + q, -D); s.lineTo(W + q, D); s.quadraticCurveTo(W + q, D + q, W, D + q); s.lineTo(-W, D + q); s.quadraticCurveTo(-W - q, D + q, -W - q, D); s.lineTo(-W - q, -D); s.quadraticCurveTo(-W - q, -D - q, -W, -D - q); b.geo(new THREE.ExtrudeGeometry(s, { depth: h - 0.24, bevelEnabled: true, bevelSize: 0.1, bevelThickness: 0.12, bevelSegments: 4, bevelOffset: -0.1, curveSegments: 6 }), m, x, 0.12, z, 0, -Math.PI / 2); for (const y of [0.33, 0.67]) { for (const e of [-1, 1]) { b.box(seam, w + 0.02, 0.035, 0.02, x, h * y, z + (e * d) / 2); b.box(seam, 0.02, 0.035, d + 0.02, x + (e * w) / 2, h * y, z) } } }
  b.cyl(strap, 0.05, 0.05, 0.06, x + (o.k === 'wurst' ? 0 : w * 0.3), Math.min(h * 0.14, 0.25), z - d / 2 - 0.02, 12, Math.PI / 2)
  for (const a of [0.7, 2.4, 3.9, 5.5]) b.box(strap, 0.05, 0.012, 0.5, x + Math.cos(a) * (w / 2 + 0.16), 0.012, z + Math.sin(a) * (d / 2 + 0.16), Math.PI / 2 - a)
}
/** Lasertag-Deckung: dunkler Block mit Leuchtkanten */
function neon(THREE: THREE, b: Batch, o: Ob, blk: T.Material, pan: T.Material, gl: T.Material): void {
  const { x, z, w, d, h } = o, e = 0.035
  if (o.k === 'saeule') { const r = w / 2; b.cyl(blk, r, r, 7, x, 3.5, z, 40); for (const y of [0.1, 1.1, 2.1, 3.1, 4.1, 5.1]) b.geo(new THREE.TorusGeometry(r + 0.01, 0.028, 8, 44), gl, x, y, z, 0, Math.PI / 2); for (let i = 0; i < 10; i++) { const a = i * 0.6283; b.box(pan, 0.24, 6, 0.05, x + Math.sin(a) * r, 3, z + Math.cos(a) * r, a) } return }
  b.box(blk, w, h, d, x, h / 2, z)
  for (const y of [0.05, h]) { for (const s of [-1, 1]) { b.box(gl, w + e * 2, e, e, x, y, z + s * (d / 2 + e / 2)); b.box(gl, e, e, d + e * 2, x + s * (w / 2 + e / 2), y, z) } } for (const s of [-1, 1]) for (const q of [-1, 1]) b.box(gl, e, h, e, x + s * (w / 2 + e / 2), h / 2, z + q * (d / 2 + e / 2))
  const al = w >= d, l = al ? w : d, n = Math.max(1, Math.round(l / 1.8)); for (const s of [-1, 1]) for (let i = 0; i < n; i++) { const k = -l / 2 + (i + 0.5) * (l / n), px = al ? x + k : x + s * (w / 2 + 0.012), pz = al ? z + s * (d / 2 + 0.012) : z + k; b.box(pan, al ? l / n - 0.25 : 0.03, h - 0.5, al ? 0.03 : l / n - 0.25, px, h / 2, pz); b.box(gl, al ? 0.5 : 0.04, 0.03, al ? 0.04 : 0.5, px, h * 0.72, pz) }
}
