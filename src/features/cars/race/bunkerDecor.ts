import type * as T from 'three'
import { makeArmyModel } from './armyMesh'
import { BK, BUNKER, RANGE } from './bunker'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { armUp, holdGun, makeGunModel } from './gunMesh'
import { GUN_ORDER } from './guns'
import { makeHuman } from './humanMesh'
import { poseWalker } from './walkerMesh'
type THREE = typeof T

export interface BunkerDecor { tick: (t: number, dt: number) => void; /** Klappscheibe getroffen */ hit: (i: number) => void; up: (i: number) => boolean }

/** Ausbau der KSK-Halle: Betonwände mit Paneelen und Lichtbändern, Zonen mit Schildern, Waffenkammer, Schießstand, Serverraum, Fahrzeughalle, Quartier und Besatzung. */
export function decorateBunker(THREE: THREE, hall: T.Group): BunkerDecor {
  const Y = BUNKER.y, C = BUNKER.ceil, { x0, x1, z0, z1 } = BUNKER, W = x1 - x0, D = z1 - z0, cx = (x0 + x1) / 2, cz = (z0 + z1) / 2, b = new Batch(THREE)
  const M = (c: number, r = 0.7, m = 0.1, em = 0.22) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: em })
  const wall = withSurface(THREE, M(0x7b828a, 0.92, 0.02, 0.2), 'concrete', { bump: 0.02, tint: 0.5, macro: 0.35 }), floor = withSurface(THREE, M(0x565c63, 0.42, 0.15, 0.2), 'concrete', { bump: 0.005, tint: 0.35, macro: 0.4 })
  const panel = M(0x3a4048, 0.5, 0.55, 0.18), steel = M(0x969ea7, 0.35, 0.8, 0.12), dark = M(0x1d2126, 0.6, 0.4, 0.2), black = M(0x101215, 0.5, 0.4, 0.1), olive = M(0x4d5a3a, 0.8, 0.05, 0.22), sand = M(0x9a8a62, 0.85, 0.02, 0.2), wood = M(0x8a6238, 0.65, 0, 0.2), white = M(0xdfe2e5, 0.7, 0, 0.25), blanket = M(0x5b6a48, 0.95, 0, 0.22), red = M(0xb3261e, 0.55, 0.1, 0.3), yellow = M(0xe5b414, 0.6, 0.05, 0.3)
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff4dc }), cyan = new THREE.MeshBasicMaterial({ color: 0x46d7f5 }), led = new THREE.MeshBasicMaterial({ color: 0x3ee07a }), amber = new THREE.MeshBasicMaterial({ color: 0xffb02e }), glass = new THREE.MeshStandardMaterial({ color: 0x8fc7da, roughness: 0.05, metalness: 0.3, transparent: true, opacity: 0.2, depthWrite: false })
  // ── Boden: glänzender Industrieboden, farbige Zonen, Fahrwege, Wappenkreis ──
  b.box(floor, W, 0.02, D, cx, Y + 0.016, cz)
  const zone = (xa: number, xb: number, za: number, zb: number, m: T.Material) => { for (const z of [za, zb]) b.box(m, xb - xa, 0.012, 0.14, (xa + xb) / 2, Y + 0.034, z); for (const x of [xa, xb]) b.box(m, 0.14, 0.012, zb - za, x, Y + 0.034, (za + zb) / 2) }
  zone(54, 73, 1391, 1406.5, yellow); zone(51.8, 60, 1439, 1459, red); zone(119.8, 129.6, 1438.5, 1444, amber); zone(74, 106, 1439, 1457, cyan); zone(109, 129, 1389, 1407, olive)
  const txt = (s: string, sub: string, w: number, h: number, bg: string | null, fg: string, glow = 1): T.Mesh => {
    const c = document.createElement('canvas'); c.width = 1024; c.height = Math.round((1024 * h) / w); const g = c.getContext('2d'), H = c.height
    if (g) { if (bg) { g.fillStyle = bg; g.fillRect(0, 0, 1024, H); g.strokeStyle = fg; g.lineWidth = 8; g.strokeRect(12, 12, 1000, H - 24) } g.fillStyle = fg; g.textAlign = 'center'; g.textBaseline = 'middle'; g.font = `800 ${Math.round(H * (sub ? 0.46 : 0.6))}px system-ui, sans-serif`; g.fillText(s, 512, H * (sub ? 0.4 : 0.53), 940); if (sub) { g.font = `600 ${Math.round(H * 0.19)}px system-ui, sans-serif`; g.fillText(sub, 512, H * 0.78, 940) } }
    const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: tx, transparent: !bg, opacity: glow, side: bg ? THREE.FrontSide : THREE.DoubleSide, depthWrite: !!bg })); hall.add(m); return m
  }
  const sign = (s: string, sub: string, x: number, z: number, ry: number, bg = '#10161c', fg = '#ffc83a') => { for (const k of [0, Math.PI]) { const m = txt(s, sub, 5.6, 1.25, bg, fg); m.position.set(x + Math.sin(ry + k) * 0.09, Y + 5.6, z + Math.cos(ry + k) * 0.09); m.rotation.y = ry + k } b.box(dark, 5.8, 1.45, 0.14, x, Y + 5.6, z, ry); for (const o of [-2.4, 2.4]) b.cyl(steel, 0.025, 0.025, C - 6.3, x + Math.cos(ry) * o, Y + (6.3 + C) / 2, z - Math.sin(ry) * o, 6) }
  sign('WAFFENKAMMER', 'Ausgabe nur an Einsatzkräfte', 59.5, 1449, Math.PI / 2); sign('SCHIESSSTAND', 'Gehörschutz tragen', 124.8, 1441.5, Math.PI, '#10161c', '#ff8a5c'); sign('KOMMANDOZENTRALE', 'Lage · Drohnen · Funk', 90, 1439, Math.PI, '#0b1a22', '#5fe0fb'); sign('FAHRZEUGE', '', 65, 1407.4, 0); sign('QUARTIER', 'Ruhe bitte', 109.4, 1400, -Math.PI / 2, '#10161c', '#c9d6a6')
  { const e = txt('KSK', 'EINSATZBEREIT', 7, 3.4, null, '#e8edf2', 0.8); e.rotation.set(-Math.PI / 2, 0, Math.PI); e.position.set(90, Y + 0.045, 1411); const ring = new THREE.Mesh(new THREE.RingGeometry(4.6, 4.85, 64), new THREE.MeshBasicMaterial({ color: 0xe5b414 })); ring.rotation.x = -Math.PI / 2; ring.position.set(90, Y + 0.044, 1411); hall.add(ring) }
  // ── Wände: Betonfelder, dunkler Sockel, Lichtband, Stahlrippen; Decke: Kassetten und Lampenreihen ──
  for (const s of [0, 1]) { const x = s ? x1 : x0, k = s ? -1 : 1; b.box(wall, 0.1, C - 1.4, D, x + k * 0.05, Y + 1.4 + (C - 1.4) / 2, cz); b.box(panel, 0.14, 1.4, D, x + k * 0.07, Y + 0.7, cz); b.box(cyan, 0.05, 0.07, D - 2, x + k * 0.17, Y + 1.46, cz); for (let i = 0; i <= 10; i++) b.box(steel, 0.5, C, 0.35, x + k * 0.25, Y + C / 2, z0 + 1 + (i * (D - 2)) / 10) }
  b.box(wall, W, C - 1.4, 0.1, cx, Y + 1.4 + (C - 1.4) / 2, z0 + 0.05); b.box(panel, W, 1.4, 0.14, cx, Y + 0.7, z0 + 0.07); for (const [a, e] of [[x0 + 1, 85], [95, x1 - 1]]) b.box(cyan, e - a, 0.07, 0.05, (a + e) / 2, Y + 1.46, z0 + 0.17)
  for (let i = 0; i < 6; i++) for (let j = 0; j < 7; j++) { const x = 57 + i * 13.2, z = 1401 + j * 10; b.box(dark, 5, 0.22, 1.1, x, Y + C - 1.15, z); b.box(lamp, 4.7, 0.05, 0.7, x, Y + C - 1.28, z) }
  for (const x of [70, 110]) { b.cyl(steel, 0.55, 0.55, D - 12, x, Y + C - 1.7, cz + 4, 20, Math.PI / 2); for (let i = 0; i < 8; i++) { b.cyl(panel, 0.6, 0.6, 0.16, x, Y + C - 1.7, 1402 + i * 8.6, 20, Math.PI / 2); b.box(dark, 0.7, 0.35, 0.7, x, Y + C - 2.3, 1406 + i * 8.6) } }
  // ── Waffenkammer: beleuchtete Wandschränke mit echten Waffenmodellen, Theke, Munitionskisten ──
  for (let i = 0; i < 5; i++) {
    const z = 1441.8 + i * 3.6; b.box(black, 0.5, 3, 3.4, x0 + 0.55, Y + 1.7, z); b.box(panel, 0.1, 2.7, 3.1, x0 + 0.82, Y + 1.75, z); b.box(lamp, 0.1, 0.06, 3, x0 + 1, Y + 3.12, z); for (const q of [-1.68, 1.68]) b.box(steel, 0.75, 3.1, 0.08, x0 + 0.7, Y + 1.7, z + q); b.box(steel, 0.75, 0.08, 3.4, x0 + 0.7, Y + 3.24, z)
    for (let k = 0; k < 4; k++) { const g = makeGunModel(THREE, GUN_ORDER[(i * 2 + k) % GUN_ORDER.length]); g.scale.setScalar(1.35); g.position.set(x0 + 0.98, Y + 0.72 + k * 0.62, z + 0.35); g.rotation.y = Math.PI; hall.add(g); for (const q of [-0.35, 0.5]) b.box(steel, 0.14, 0.03, 0.03, x0 + 0.92, Y + 0.7 + k * 0.62, z - q) }
  }
  { const x = BK.armory.x - 1.6; b.box(dark, 0.9, 1.05, 11.8, x, Y + 0.53, 1449); b.box(steel, 1.05, 0.06, 12, x, Y + 1.08, 1449); b.box(red, 0.04, 0.12, 11.8, x + 0.47, Y + 0.85, 1449); for (let i = 0; i < 6; i++) { b.box(i % 2 ? olive : sand, 0.5, 0.28, 0.8, x, Y + 1.26, 1444.2 + i * 1.9, 0.1 * i); b.box(yellow, 0.51, 0.05, 0.3, x, Y + 1.27, 1444.2 + i * 1.9, 0.1 * i) } }
  // ── Schießstand: Bahnen, Kugelfang, Klappscheiben, Ladentisch mit Trennern ──
  const rx = (RANGE.x0 + x1) / 2, rw = x1 - RANGE.x0
  b.box(wall, 0.4, 3.2, 23.4, RANGE.x0 - 0.5, Y + 1.6, 1455.8); b.box(steel, 0.5, 0.1, 23.5, RANGE.x0 - 0.5, Y + 3.25, 1455.8); b.box(dark, rw, 1.05, 0.7, rx, Y + 0.53, RANGE.z0); b.box(steel, rw, 0.06, 0.85, rx, Y + 1.08, RANGE.z0)
  for (let i = 0; i <= 3; i++) b.box(panel, 0.08, 1.4, 1.1, RANGE.x0 + 0.3 + (i * (rw - 0.6)) / 3, Y + 1.8, RANGE.z0)
  b.box(black, rw - 0.2, 3.4, 0.4, rx, Y + 1.7, z1 - 0.7); for (let i = 0; i < 12; i++) b.box(dark, rw - 0.3, 0.12, 0.5, rx, Y + 0.25 + i * 0.28, z1 - 1, 0, 0.6); for (let i = 1; i < 5; i++) { b.box(yellow, rw - 0.4, 0.012, 0.1, rx, Y + 0.036, RANGE.z0 + i * 4.4); b.box(lamp, rw - 1.5, 0.05, 0.2, rx, Y + 3.5, RANGE.z0 + i * 4.4); b.box(dark, rw, 0.12, 0.35, rx, Y + 3.58, RANGE.z0 + i * 4.4) }
  const disc = (() => { const c = document.createElement('canvas'); c.width = 128; c.height = 192; const g = c.getContext('2d'); if (g) { g.fillStyle = '#e9e4d6'; g.fillRect(0, 0, 128, 192); g.fillStyle = '#23272d'; g.beginPath(); g.ellipse(64, 38, 20, 25, 0, 0, 7); g.fill(); g.beginPath(); g.roundRect(22, 62, 84, 130, 26); g.fill(); for (const [r0, col] of [[30, '#f4f1e8'], [21, '#d23a2c'], [11, '#ffd23e']] as const) { g.fillStyle = col; g.beginPath(); g.arc(64, 108, r0, 0, 7); g.fill() } } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, side: THREE.DoubleSide }) })()
  const targets = RANGE.targets.map(([x, z]) => { const g = new THREE.Group(), p = new THREE.Mesh(new THREE.PlaneGeometry(0.72, 1.08), disc); p.position.y = 0.85; p.rotation.y = Math.PI; const back = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.05), steel); back.position.set(0, 0.2, 0.04); g.add(p, back); g.position.set(x, Y + 0.35, z); hall.add(g); b.box(dark, 0.9, 0.35, 0.5, x, Y + 0.18, z + 0.1); return { g, down: 0, k: 0 } })
  // ── Serverschränke mit blinkenden Leuchten ──
  for (const x of [72, 108]) for (let i = 0; i < 9; i++) { const z = 1441.8 + i * 1.05, k = x < 90 ? 1 : -1; b.box(black, 1, 2.3, 1, x, Y + 1.15, z); b.box(glass, 0.02, 2.1, 0.9, x + k * 0.53, Y + 1.15, z); for (let q = 0; q < 7; q++) { b.box(panel, 0.03, 0.2, 0.84, x + k * 0.5, Y + 0.3 + q * 0.28, z); for (let w = 0; w < 4; w++) b.box((i * 7 + q * 3 + w) % 5 === 0 ? amber : (i + q + w) % 3 ? led : cyan, 0.02, 0.035, 0.05, x + k * 0.525, Y + 0.33 + q * 0.28, z - 0.3 + w * 0.11) } b.box(steel, 1.04, 0.05, 1.02, x, Y + 2.33, z) }
  const blink = [0, 1, 2].map((n) => { const g = new THREE.Group(), q = new Batch(THREE), m = new THREE.MeshBasicMaterial({ color: [0x7dffb0, 0xffd27a, 0x8fe9ff][n] }); for (const x of [72, 108]) for (let i = 0; i < 9; i++) for (let r = 0; r < 7; r++) if ((i * 5 + r * 3) % 7 === n) q.box(m, 0.02, 0.04, 0.09, x + (x < 90 ? 0.535 : -0.535), Y + 0.33 + r * 0.28, 1441.8 + i * 1.05 + 0.22); q.build(g); hall.add(g); return g })
  // ── Fahrzeughalle: zwei Einsatzwagen, Reifenstapel, Zapfsäule, Kanister ──
  for (const x of [61.5, 68.5]) { const m = makeArmyModel(THREE, 'armycar', x < 65 ? '#4d5d3a' : '#6d6548'); m.position.set(x, Y + 0.02, 1398.5); hall.add(m); for (const s of [-1, 1]) b.box(yellow, 0.12, 0.012, 7.4, x + s * 2, Y + 0.036, 1398.5) }
  for (let i = 0; i < 4; i++) for (let k = 0; k < 3; k++) b.geo(new THREE.TorusGeometry(0.42, 0.17, 10, 22), black, 73.4 + (i % 2) * 1.2, Y + 0.18 + k * 0.33, 1390.4 + Math.floor(i / 2) * 1.2, 0, Math.PI / 2)
  b.box(red, 0.8, 1.7, 0.6, 77, Y + 0.85, 1389.2); b.box(black, 0.6, 0.4, 0.05, 77, Y + 1.35, 1389.52); for (let i = 0; i < 6; i++) b.box(olive, 0.22, 0.5, 0.42, 78.4 + i * 0.34, Y + 0.25, 1389.2)
  // ── Quartier: Trennwand mit Fenster, Stockbetten, Spinde, Esstisch ──
  for (const [z, l] of [[1392.4, 8], [1404.4, 6]]) { b.box(wall, 0.3, 1.1, l, 108, Y + 0.55, z); b.box(glass, 0.06, 1.7, l, 108, Y + 1.95, z); b.box(steel, 0.32, 0.1, l, 108, Y + 2.85, z); for (const q of [-1, 1]) b.box(steel, 0.34, 2.9, 0.12, 108, Y + 1.45, z + (q * l) / 2) }
  for (const x of [114, 118.5, 123]) { for (const y of [0.5, 1.75]) { b.box(steel, 1.1, 0.08, 2.4, x, Y + y, 1390); b.box(white, 1, 0.18, 2.3, x, Y + y + 0.13, 1390); b.box(blanket, 1.02, 0.1, 1.5, x, Y + y + 0.2, 1390.35); b.box(white, 0.7, 0.13, 0.4, x, Y + y + 0.28, 1389.1) } for (const a of [-0.54, 0.54]) for (const q of [-1.18, 1.18]) b.box(steel, 0.07, 2.3, 0.07, x + a, Y + 1.15, 1390 + q); for (let i = 0; i < 4; i++) b.box(steel, 0.04, 0.04, 0.4, x + 0.6, Y + 0.5 + i * 0.35, 1390.9) }
  for (let i = 0; i < 9; i++) { b.box(i % 2 ? olive : panel, 0.6, 2, 0.95, x1 - 1.1, Y + 1, 1396 + i); b.box(black, 0.02, 0.3, 0.5, x1 - 1.42, Y + 1.65, 1396 + i); b.box(steel, 0.04, 0.12, 0.04, x1 - 1.43, Y + 1, 1396.3 + i) }
  b.box(wood, 4.6, 0.08, 1.4, 116.5, Y + 0.76, 1400.5); for (const s of [-1, 1]) { b.box(steel, 0.08, 0.74, 1.2, 116.5 + s * 1.9, Y + 0.37, 1400.5); b.box(wood, 4.4, 0.06, 0.36, 116.5, Y + 0.46, 1400.5 + s * 1.2); for (const q of [-1.8, 1.8]) b.box(steel, 0.06, 0.44, 0.3, 116.5 + q, Y + 0.22, 1400.5 + s * 1.2) } for (let i = 0; i < 5; i++) { b.cyl(white, 0.05, 0.045, 0.1, 114.9 + i * 0.8, Y + 0.85, 1400.2 + (i % 2) * 0.6, 12); b.cyl(steel, 0.13, 0.11, 0.03, 115.2 + i * 0.8, Y + 0.815, 1400.8 - (i % 2) * 0.6, 16) }
  setShadow(hall, false, true)
  b.build(hall)
  // ── Besatzung: Wachen, Techniker, Funker – atmen, schauen sich um ──
  const crew = ([[84.2, 1397.5, 0, 'g'], [95.8, 1397.5, 0, 'g'], [53.4, 1447, Math.PI / 2, 'w'], [80, 1459.3, 0, 'o'], [100, 1459.3, 0, 'o'], [90, 1436.4, Math.PI, 'o'], [70, 1424, -1.4, 'o'], [112.6, 1400.2, 1.6, 'o'], [106.4, 1452, Math.PI / 2, 'o']] as Array<[number, number, number, string]>).map(([x, z, h, role], i) => {
    const m = makeHuman(THREE, { shirt: role === 'o' ? '#3b4a3a' : '#2e3a2a', pants: '#2a3326', outfit: role === 'o' && i % 2 ? 'zivil' : 'soldat', seed: 60 + i * 7 }); m.position.set(x, Y + 0.02, z); m.rotation.y = h; if (role !== 'o') { holdGun(THREE, m, 'rifle'); m.userData.aim = 0 } hall.add(m); return { m, h, role, ph: i * 1.7 }
  })
  return {
    up: (i) => targets[i]?.down <= 0,
    hit: (i) => { const t = targets[i]; if (t) t.down = 1.8 },
    tick: (t, dt) => {
      blink.forEach((g, i) => { g.visible = Math.sin(t * (3.1 + i * 1.7) + i * 2) > 0 })
      for (const q of targets) { q.down = Math.max(0, q.down - dt); q.k += ((q.down > 0 ? 1 : 0) - q.k) * Math.min(1, dt * (q.down > 0 ? 18 : 5)); q.g.rotation.x = q.k * 1.5 }
      for (const c of crew) { poseWalker(c.m, t * 0.9 + c.ph, 0.12, 0, false); c.m.rotation.y = c.h + Math.sin(t * 0.35 + c.ph) * (c.role === 'g' ? 0.5 : 0.12); if (c.role !== 'o') armUp(c.m); else { const u = c.m.userData as Record<string, T.Group>; u.armL.rotation.x = -0.75 + Math.sin(t * 2.3 + c.ph) * 0.07; u.armR.rotation.x = -0.75 + Math.sin(t * 2.9 + c.ph) * 0.07; u.elbowL.rotation.x = u.elbowR.rotation.x = -0.8 } }
    },
  }
}
