import type * as T from 'three'
import { AIRPORT, AIRPORT_SW, BODEN, HANGAR, rollen } from './airport'
import { makeAircraft } from './aircraftMesh'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T

/** Schrift auf durchsichtigem oder farbigem Grund */
function schrift(THREE: THREE, t: string, o: { w?: number; h?: number; px?: number; farbe?: string; grund?: string; rand?: string } = {}): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = o.w ?? 512; c.height = o.h ?? 128; const g = c.getContext('2d')!
  if (o.grund) { g.fillStyle = o.grund; g.fillRect(0, 0, c.width, c.height) } if (o.rand) { g.strokeStyle = o.rand; g.lineWidth = 8; g.strokeRect(5, 5, c.width - 10, c.height - 10) }
  g.fillStyle = o.farbe ?? '#f8fafc'; g.font = `bold ${o.px ?? Math.round(c.height * 0.72)}px Arial, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(t, c.width / 2, c.height * 0.54, c.width - 24)
  const x = new THREE.CanvasTexture(c); x.colorSpace = THREE.SRGBColorSpace; x.anisotropy = 8; return x
}

/** Flughafen „Martinsfeld“: lange Bahn mit echten Markierungen und Feuern, geschwungene Rollwege mit Haltelinien und Schildern, Vorfelder aus Betonplatten, Terminal mit Glasfront und gewölbtem Dach, Tower, zwei begehbare Hangars, Tanklager, Feuerwache und Bodenfahrzeuge. Alles steht in wenigen großen Meshes. */
export function buildAirport(THREE: THREE, scene: T.Scene): { dispose: () => void } {
  const root = new THREE.Group(); root.name = 'Flughafen'; root.userData.fern = [800, 1985, 1500]; scene.add(root)
  const M = (c: number, r = 0.75, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), L = (c: number) => new THREE.MeshBasicMaterial({ color: c })
  /** Farbe auf dem Boden: liegt immer sichtbar über dem Belag, auch aus großer Höhe */
  const farbe = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.7, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -6, ...o })
  const gras = withSurface(THREE, M(0x6f7f45, 1), 'grass'), asphalt = withSurface(THREE, M(0x3a3c40, 0.95), 'asphalt'), rollA = withSurface(THREE, M(0x4b4d50, 0.95), 'asphalt'), beton = withSurface(THREE, M(0x8f908c, 0.92), 'concrete'), putz = withSurface(THREE, M(0xe7e8e6, 0.85), 'plaster', { tint: 0.2 }), betonH = withSurface(THREE, M(0xc9cac6, 0.85), 'concrete', { tint: 0.3 })
  const weiss = farbe(0xf1f3f2), gelb = farbe(0xf2c21a), fuge = farbe(0x5e605e), gummi = farbe(0x101113, { transparent: true, opacity: 0.32, depthWrite: false }), oel = farbe(0x1b1a18, { transparent: true, opacity: 0.25, depthWrite: false })
  const stahl = M(0x8a949b, 0.4, 0.7), dunkel = M(0x262b30, 0.6, 0.3), blech = M(0x9fabb2, 0.5, 0.45), blau = M(0x1f4e9c, 0.5, 0.1), rot = M(0xc62f26, 0.5, 0.05), hell = M(0xf0f2f3, 0.45), lack = M(0xf0b51d, 0.42), reifen = M(0x15171a, 0.9), glasD = M(0x12222e, 0.06, 0.6), gruen = M(0x44694f, 0.7), holz = withSurface(THREE, M(0x8d6b46, 0.85), 'wood')
  const glas = new THREE.MeshPhysicalMaterial({ color: 0x9cc6d6, roughness: 0.04, metalness: 0.15, transparent: true, opacity: 0.34, side: THREE.DoubleSide, depthWrite: false })
  const lG = L(0xffe9a8), lGr = L(0x3dff8a), lR = L(0xff3b30), lW = L(0xffffff), lB = L(0x3f7bff), roehre = L(0xf4faff)
  const b = new Batch(THREE), A = AIRPORT.area, r = AIRPORT.runway, zN = r.z - r.w / 2, zS = r.z + r.w / 2
  const flaeche = (m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number) => { const g = new THREE.PlaneGeometry(x1 - x0, z1 - z0); g.rotateX(-Math.PI / 2); b.geo(g, m, (x0 + x1) / 2, y, (z0 + z1) / 2) }
  /** Schild oder Bodenschrift */
  const tafel = (t: T.Texture, w: number, h: number, x: number, y: number, z: number, ry: number, boden = false, leucht = true) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, h), boden ? farbe(0xffffff, { map: t, transparent: true, depthWrite: false }) : leucht ? new THREE.MeshBasicMaterial({ map: t, transparent: true }) : new THREE.MeshStandardMaterial({ map: t, roughness: 0.6 })); if (boden) { m.rotation.order = 'YXZ'; m.rotation.x = -Math.PI / 2 } m.rotation.y = ry; m.position.set(x, y, z); root.add(m); return m }
  /** Band entlang einer Linie (Rollwege, gelbe Leitlinien) */
  const band = (m: T.Material, pts: ReadonlyArray<[number, number]>, br: number, y: number) => {
    const p: number[] = [], n: number[] = [], ix: number[] = []; pts.forEach(([x, z], i) => { const a = pts[Math.max(0, i - 1)], c = pts[Math.min(pts.length - 1, i + 1)], l = Math.hypot(c[0] - a[0], c[1] - a[1]) || 1, nx = -(c[1] - a[1]) / l, nz = (c[0] - a[0]) / l; for (const s of [-1, 1]) { p.push(x + nx * s * br / 2, y, z + nz * s * br / 2); n.push(0, 1, 0) } if (i) { const k = i * 2; ix.push(k - 2, k - 1, k, k - 1, k + 1, k) } })
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(p.map((_, i) => i % 2).slice(0, (p.length / 3) * 2), 2)); g.setIndex(ix)
    // Vorderseite nach oben
    const q = g.attributes.position, i0 = ix[0], i1 = ix[1], i2 = ix[2], ux = q.getX(i1) - q.getX(i0), uz = q.getZ(i1) - q.getZ(i0), vx = q.getX(i2) - q.getX(i0), vz = q.getZ(i2) - q.getZ(i0); if (uz * vx - ux * vz < 0) for (let k = 0; k < ix.length; k += 3) { const h = ix[k + 1]; ix[k + 1] = ix[k + 2]; ix[k + 2] = h } g.setIndex(ix); b.geo(g, m)
  }

  // ── Wiese, Bahn und Markierungen ──
  flaeche(gras, A.x0, A.x1, A.z0, A.z1, 0.03)
  flaeche(rollA, r.x0 - 26, r.x1 + 12, zN - 4, zS + 4, 0.055); flaeche(asphalt, r.x0, r.x1, zN, zS, 0.075)
  for (const s of [-1, 1]) flaeche(weiss, r.x0 + 2, r.x1 - 2, r.z + s * (r.w / 2 - 1) - 0.45, r.z + s * (r.w / 2 - 1) + 0.45, 0.09)
  for (let x = r.x0 + 74; x < r.x1 - 80; x += 34) flaeche(weiss, x, x + 20, r.z - 0.45, r.z + 0.45, 0.09)
  for (const [k, s, nr] of [[r.x0, 1, '09'], [r.x1, -1, '27']] as const) {
    const F = (a0: number, a1: number, z0: number, z1: number, m: T.Material = weiss) => flaeche(m, Math.min(k + s * a0, k + s * a1), Math.max(k + s * a0, k + s * a1), z0, z1, 0.09)
    F(3, 4.2, zN + 1.5, zS - 1.5); for (const q of [-1, 1]) for (let i = 0; i < 6; i++) { const z = r.z + q * (2.6 + i * 2.7); F(7, 33, z - 0.9, z + 0.9) }
    tafel(schrift(THREE, nr, { w: 256, h: 256, px: 220 }), 13, 17, k + s * 47, 0.1, r.z, s > 0 ? -Math.PI / 2 : Math.PI / 2, true)
    // Zielpunkt und Aufsetzzone
    for (const q of [-1, 1]) { F(150, 190, r.z + q * 8 - 3, r.z + q * 8 + 3); for (const [d, n] of [[85, 3], [120, 2], [225, 2], [265, 1]] as const) for (let i = 0; i < n; i++) { const z = r.z + q * (6 + i * 2.6); F(d, d + 18, z - 0.9, z + 0.9) } }
    // Gummiabrieb
    for (let i = 0; i < 26; i++) { const h = Math.sin(i * 91.7) * 0.5 + 0.5, z = r.z + (i % 2 ? 3.2 : -3.2) + Math.sin(i * 7.1) * 2.4, a = 100 + h * 130; flaeche(gummi, Math.min(k + s * a, k + s * (a + 30 + h * 50)), Math.max(k + s * a, k + s * (a + 30 + h * 50)), z - 0.35, z + 0.35, 0.095 + i * 0.0004) }
    // Pfeile vor der Schwelle
    for (let i = 0; i < 2; i++) for (const q of [-1, 1]) { const g = new THREE.BufferGeometry(), x = k - s * (18 - i * 8); g.setAttribute('position', new THREE.Float32BufferAttribute(s > 0 ? [x, 0.09, r.z + q * 9 - 5, x, 0.09, r.z + q * 9 + 5, x + 5, 0.09, r.z + q * 9] : [x, 0.09, r.z + q * 9 + 5, x, 0.09, r.z + q * 9 - 5, x - 5, 0.09, r.z + q * 9], 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute([0, 1, 0, 0, 1, 0, 0, 1, 0], 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute([0, 0, 1, 0, 0, 1], 2)); if (s > 0) b.geo(g, gelb) }
  }
  // Feuer: Rand, Mittellinie, Schwelle, Anflug, PAPI
  const kugel = new THREE.SphereGeometry(0.2, 10, 6), feuer = (m: T.Material, x: number, z: number, y = 0.42) => { b.cyl(dunkel, 0.09, 0.14, y - 0.05, x, (y - 0.05) / 2 + 0.03, z, 8); b.geo(kugel, m, x, y, z) }
  for (let x = r.x0 + 15; x < r.x1; x += 30) for (const s of [-1, 1]) feuer(x > r.x1 - 160 ? lG : lW, x, r.z + s * (r.w / 2 + 2.2))
  for (let x = r.x0 + 20; x < r.x1 - 10; x += 15) b.cyl(x > r.x1 - 90 ? lR : lW, 0.13, 0.13, 0.03, x, 0.1, r.z, 10)
  for (let i = -7; i <= 7; i++) { feuer(lGr, r.x0 - 1.5, r.z + i * 2.6); feuer(lR, r.x1 + 1.5, r.z + i * 2.6) }
  for (let i = 0; i < 4; i++) for (let j = -2; j <= 2; j++) feuer(lW, r.x0 - 5.5 - i * 6, r.z + j * (i === 1 ? 2.6 : 1.1))
  for (let j = 0; j < 4; j++) { b.box(lack, 0.9, 0.5, 1.1, r.x0 + 168, 0.5, zN - 8 - j * 4); b.box(j < 2 ? lR : lW, 0.05, 0.24, 0.8, r.x0 + 167.5, 0.52, zN - 8 - j * 4) }

  // ── Rollwege ──
  const kurve = (pts: Array<[number, number]>) => rollen(pts).pts, zR = 1957
  const wege = [kurve([[484, zR + 8], [484, zR - 4], [484, zS + 6], [492, r.z + 6], [518, r.z]]), kurve([[710, zR + 8], [710, zR - 4], [710, zS + 6], [718, r.z + 6], [744, r.z]]), kurve([[710, zS + 14], [710, zS + 4], [702, r.z + 6], [676, r.z]])]
  flaeche(rollA, 466, 502, zS, AIRPORT.apron.z0 + 1, 0.065); flaeche(rollA, 694, 726, zS, AIRPORT.apron2.z0 + 1, 0.065)
  for (const w of wege) band(gelb, w, 0.35, 0.1)
  for (const x of [484, 710]) { for (let i = 0; i < 2; i++) { flaeche(gelb, x - 13, x + 13, zS + 2.4 + i * 0.7, zS + 2.7 + i * 0.7, 0.1); for (let k = 0; k < 13; k++) flaeche(gelb, x - 13 + k * 2, x - 11.8 + k * 2, zS + 1 - i * 0.7, zS + 1.3 - i * 0.7, 0.1) } for (const s of [-1, 1]) for (let z = zS + 4; z < AIRPORT.apron.z0; z += 3) feuer(lB, x + s * (x === 484 ? 18.6 : 16.6), z, 0.35) }
  const schild = (t: string, x: number, z: number, ry: number, rotS: boolean) => { const w = 1 + t.length * 0.55; b.box(dunkel, w + 0.15, 1.1, 0.22, x, 0.95, z, ry); for (const s of [-1, 1]) b.box(stahl, 0.08, 0.45, 0.08, x + s * w * 0.35 * Math.cos(ry), 0.22, z - s * w * 0.35 * Math.sin(ry)); for (const s of [0, Math.PI]) tafel(schrift(THREE, t, { w: 64 + t.length * 60, h: 128, farbe: rotS ? '#fff' : '#111', grund: rotS ? '#b91c1c' : '#f5c518' }), w, 0.95, x + Math.sin(ry + s) * 0.12, 0.95, z + Math.cos(ry + s) * 0.12, ry + s) }
  schild('09-27', 505, zS + 5, 0, true); schild('A', 463.5, zS + 5, 0, false); schild('09-27', 729, zS + 5, 0, true); schild('B', 691.5, zS + 5, 0, false); schild('B →', 676, zS + 6.5, -Math.PI / 2, false)

  // ── Vorfelder: Betonplatten mit Fugen, Stellplätze ──
  const v1 = AIRPORT.apron, v2 = AIRPORT.apron2
  for (const v of [v1, v2]) { flaeche(beton, v.x0, v.x1, v.z0, v.z1, 0.07); for (let x = v.x0 + 10; x < v.x1; x += 10) flaeche(fuge, x - 0.04, x + 0.04, v.z0, v.z1, 0.08); for (let z = v.z0 + 10; z < v.z1; z += 10) flaeche(fuge, v.x0, v.x1, z - 0.04, z + 0.04, 0.081) }
  flaeche(beton, 486, 636, v1.z1 - 0.1, 2023, 0.068); band(gelb, [[478, zR], [890, zR]], 0.3, 0.1)
  AIRPORT.jetSlots.forEach((s, i) => { band(gelb, kurve([[s.x - 10, zR], [s.x - 4, zR + 0.6], [s.x, zR + 6], [s.x, s.z + 8]]), 0.25, 0.1); for (const q of [-1, 1]) { flaeche(weiss, s.x + q * 8 - 0.12, s.x + q * 8 + 0.12, s.z - 8, s.z + 10, 0.1); b.box(lack, 0.5, 0.25, 0.3, s.x + q * 0.9, 0.2, s.z + 3.6) } flaeche(weiss, s.x - 8, s.x + 8, s.z + 9.8, s.z + 10.05, 0.1); tafel(schrift(THREE, String(i + 1), { w: 128, h: 128, px: 110, farbe: '#f2c21a' }), 3, 3, s.x + 5.6, 0.1, s.z - 5.6, Math.PI, true); flaeche(oel, s.x - 0.9, s.x + 0.7, s.z + 1, s.z + 3.4, 0.09) })
  band(gelb, kurve([[760, zR], [782, zR + 0.8], [790, zR + 8], [790, 2003]]), 0.3, 0.1); for (const s of [-1, 1]) band(rot, [[790 + s * 21, 1962], [790 + s * 21, 2008]], 0.22, 0.1)
  // Lichtmasten
  for (const [x, z] of [[478, 1998], [645, 1999], [704, 2002], [886, 2004], [886, 1956]] as const) { b.cyl(betonH, 0.8, 0.8, 0.5, x, 0.25, z, 16); b.cyl(stahl, 0.32, 0.16, 20, x, 10, z, 14); b.box(dunkel, 4.4, 0.2, 0.9, x, 20, z); for (let i = 0; i < 4; i++) { b.box(dunkel, 0.85, 0.6, 0.4, x - 1.6 + i * 1.07, 20.4, z - 0.2, 0, 0.5); b.box(lW, 0.7, 0.45, 0.06, x - 1.6 + i * 1.07, 20.3, z - 0.42, 0, 0.5) } }

  // ── Terminal (die Halle innen zeichnet der Innenraum-Betrachter) ──
  const t = AIRPORT.terminal, mx = (t.x0 + t.x1) / 2, mz = (t.z0 + t.z1) / 2, tw = t.x1 - t.x0, td = t.z1 - t.z0, dX = t.x0 + 10
  for (const s of [-1, 1]) { b.box(putz, 0.5, 9, td + 1.1, s < 0 ? t.x0 - 0.3 : t.x1 + 0.3, 4.5, mz); b.box(blau, 0.56, 0.9, td + 1.14, s < 0 ? t.x0 - 0.3 : t.x1 + 0.3, 1, mz) } b.box(putz, tw + 1.1, 9, 0.5, mx, 4.5, t.z1 + 0.3)
  for (let x = t.x0 + 4; x < t.x1 - 2; x += 6) { b.box(glasD, 3.6, 1.6, 0.1, x + 1, 6.2, t.z1 + 0.58); b.box(hell, 3.8, 0.1, 0.24, x + 1, 5.35, t.z1 + 0.6) }
  // Glasfront mit Pfosten und Riegeln, Eingang mit Rahmen
  const zF = t.z0 - 0.35; for (const [a, c] of [[t.x0 - 0.5, dX - 1.7], [dX + 1.7, t.x1 + 0.5]] as const) { b.box(betonH, c - a, 0.6, 0.5, (a + c) / 2, 0.3, zF + 0.05); b.box(glasD, c - a, 8.4, 0.12, (a + c) / 2, 4.8, zF); const n = Math.max(1, Math.round((c - a) / 2.6)); for (let i = 0; i <= n; i++) b.box(hell, 0.12, 8.4, 0.34, a + ((c - a) * i) / n, 4.8, zF - 0.12); for (const y of [0.65, 3.3, 5.9, 8.8]) b.box(hell, c - a, 0.12, 0.3, (a + c) / 2, y, zF - 0.1) }
  b.box(glasD, 3.4, 5.6, 0.12, dX, 6.2, zF); for (const s of [-1, 1]) b.box(hell, 0.25, 3.5, 0.7, dX + s * 1.72, 1.75, zF - 0.1); b.box(hell, 3.8, 0.35, 0.8, dX, 3.4, zF - 0.1); b.box(blau, 5.4, 0.18, 2.6, dX, 3.75, zF - 1.4)
  // gewölbtes Dach auf Y-Stützen
  { const n = 26, d = td + 11, ob: number[] = [], sh = new THREE.Shape(), X = (i: number) => -tw / 2 - 3 + ((tw + 6) * i) / n, Y = (i: number) => 1.1 + 2.6 * Math.sin((i / n) * Math.PI) + 0.5 * Math.sin((i / n) * Math.PI * 2); for (let i = 0; i <= n; i++) ob.push(Y(i)); sh.moveTo(X(0), ob[0]); for (let i = 1; i <= n; i++) sh.lineTo(X(i), ob[i]); for (let i = n; i >= 0; i--) sh.lineTo(X(i), ob[i] - 0.55); const g = new THREE.ExtrudeGeometry(sh, { depth: d, bevelEnabled: false, steps: 1 }); b.geo(g, hell, mx, 8.4, t.z0 - 8.5)
    const gi = new THREE.Shape(); gi.moveTo(-tw / 2 - 0.4, 0); for (let i = 1; i < n; i++) gi.lineTo(X(i), Math.max(0.1, ob[i] - 0.5)); gi.lineTo(tw / 2 + 0.4, 0); const gg = new THREE.ExtrudeGeometry(gi, { depth: td + 0.6, bevelEnabled: false }); b.geo(gg, glasD, mx, 8.4, t.z0 - 0.3)
    b.box(betonH, tw + 1, 0.3, td + 1, mx, 9.05, mz); for (let x = t.x0 + 6; x < t.x1; x += 13.6) if (Math.abs(x - 790) > 5) { b.cyl(hell, 0.32, 0.26, 5.6, x, 2.8, t.z0 - 6, 16); const i = Math.round(((x - mx + tw / 2 + 3) / (tw + 6)) * n), h = 8.4 + ob[i] - 0.6 - 5.4; for (const s of [-1, 1]) b.cyl(hell, 0.2, 0.14, Math.hypot(h, 2.6), x + s * 1.3, 5.4 + h / 2, t.z0 - 6, 12, 0, -s * Math.atan2(2.6, h)) } }
  tafel(schrift(THREE, 'FLUGHAFEN MARTINSFELD', { w: 1024, h: 72, px: 56 }), 30, 2.1, mx + 18, 7.4, zF - 0.72, Math.PI); b.box(blau, 31, 2.2, 0.3, mx + 18, 7.4, zF - 0.5)
  for (const [n, x] of [['Eingang', dX], ['Gate 1', 784], ['Gate 2', 797]] as const) { b.box(blau, 4, 0.9, 0.12, x, 4.5, zF - (n === 'Eingang' ? 2.75 : 0.5)); tafel(schrift(THREE, n, { w: 512, h: 112 }), 3.8, 0.83, x, 4.5, zF - (n === 'Eingang' ? 2.83 : 0.58), Math.PI) }
  // Fluggastbrücke: Rotunde, zwei Teleskopteile, Kabine auf Rädern
  { const g = new Batch(THREE), o = new THREE.Group(); g.cyl(hell, 2.1, 2.1, 3.2, 0, 5.2, 0, 24); g.cyl(stahl, 0.7, 0.7, 3.7, 0, 1.85, 0, 16); g.box(blech, 2.5, 2.7, 8.5, 0, 5.2, -4.6); g.box(hell, 2.9, 3.1, 6.5, 0, 5.2, -10.5); for (const s of [-1, 1]) { g.box(glasD, 0.06, 1.2, 7, s * 1.27, 5.5, -4.6); g.box(glasD, 0.06, 1.2, 5.4, s * 1.47, 5.5, -10.5); g.box(stahl, 0.3, 3.6, 0.3, s * 0.9, 1.9, -11.5); g.cyl(reifen, 0.5, 0.5, 0.4, s * 1.1, 0.5, -11.5, 16, 0, Math.PI / 2) } g.box(blau, 2.96, 0.35, 6.6, 0, 6.6, -10.5); g.box(dunkel, 3.2, 3.3, 1.4, 0, 5.2, -14.2); g.build(o); o.position.set(797, 0, t.z0 - 2.6); o.rotation.y = 0.16; root.add(o) }
  const al = makeAircraft(THREE, 'airliner'); al.position.set(AIRPORT.airliner.x, 3.9, AIRPORT.airliner.z); al.rotation.y = Math.PI; root.add(al)

  // ── Tower ──
  const to = AIRPORT.tower, tx = (to.x0 + to.x1) / 2, tz = (to.z0 + to.z1) / 2
  { const pr: Array<[number, number]> = [[4.6, 0], [4.2, 1], [3.3, 6], [2.9, 14], [3, 22], [4.4, 26.5], [6, 28.2], [6.4, 28.6]]; b.geo(new THREE.LatheGeometry(pr.map(([q, y]) => new THREE.Vector2(q, y)), 32), betonH, tx, 0, tz); for (let i = 0; i < 3; i++) b.box(glasD, 0.9, 19, 0.3, tx + Math.sin(i * 2.1 + Math.PI) * 3.06, 12.5, tz + Math.cos(i * 2.1 + Math.PI) * 3.06, i * 2.1 + Math.PI)
    b.cyl(stahl, 7.2, 7.2, 0.3, tx, 28.7, tz, 32); for (let i = 0; i < 24; i++) { const a = (i / 24) * Math.PI * 2; b.cyl(hell, 0.05, 0.05, 1.1, tx + Math.sin(a) * 7, 29.4, tz + Math.cos(a) * 7, 6) } for (const y of [29.4, 29.95]) b.geo(new THREE.TorusGeometry(7, 0.05, 6, 40), hell, tx, y, tz, 0, Math.PI / 2)
    b.cyl(betonH, 5, 5, 1.1, tx, 29.4, tz, 12); const ka = new THREE.CylinderGeometry(6.1, 5, 3.2, 12, 1, true); b.geo(ka, glas, tx, 31.5, tz); for (let i = 0; i < 12; i++) { const a = (i / 12) * Math.PI * 2; b.box(dunkel, 0.16, 3.38, 0.16, tx + Math.sin(a) * 5.55, 31.5, tz + Math.cos(a) * 5.55, a, 0.33) } b.cyl(M(0x2f3a42, 0.8), 3.4, 3.4, 0.9, tx, 30.3, tz, 12); b.cyl(dunkel, 4.4, 4.4, 0.06, tx, 29.98, tz, 24)
    b.cyl(hell, 6.6, 6.9, 0.6, tx, 33.4, tz, 12); b.cyl(blau, 6.95, 6.95, 0.25, tx, 33.2, tz, 12); b.cyl(hell, 2.2, 1.8, 1.2, tx, 34.2, tz, 20); b.cyl(stahl, 0.1, 0.05, 6, tx + 3.6, 36.6, tz + 1, 8); b.cyl(stahl, 0.08, 0.04, 4, tx - 3.4, 35.6, tz - 2, 8); b.geo(kugel, lR, tx + 3.6, 39.7, tz + 1, 0, 0, 0, [1.4, 1.4, 1.4])
    b.box(putz, 9.4, 3.6, 9.4, tx, 1.8, tz); b.box(hell, 9.8, 0.3, 9.8, tx, 3.7, tz); b.box(glasD, 6.4, 1.3, 0.1, tx + 0.8, 2.1, tz - 4.74); b.box(blau, 1.1, 2.2, 0.12, tx - 3.6, 1.1, tz - 4.74)
    const dreh = new THREE.Group(), d = new Batch(THREE), sch = new THREE.CylinderGeometry(3.2, 3.2, 1.5, 20, 1, true, -0.75, 1.5); d.geo(sch, new THREE.MeshStandardMaterial({ color: 0xe2592a, roughness: 0.5, side: THREE.DoubleSide }), 0, 1, -2.4); d.box(stahl, 0.2, 0.2, 2, 0, 0.8, 0); d.cyl(stahl, 0.25, 0.25, 0.9, 0, 0.3, 0, 12); const bl = d.build(dreh); for (const m of bl) m.onBeforeRender = () => { dreh.rotation.y = performance.now() / 900 }; dreh.position.set(tx, 34.9, tz); root.add(dreh) }

  // ── Hangars: begehbar, offene Tore ──
  HANGAR.forEach((h, i) => {
    const w = h.x1 - h.x0, d = h.z1 - h.z0, cx = (h.x0 + h.x1) / 2, cz = (h.z0 + h.z1) / 2, W2 = w / 2, bogen = (u: number) => 5 + 8 * Math.sqrt(Math.max(0, 1 - (u / W2) ** 2)), n = 28
    // Schale außen und innen
    for (const [aus, m] of [[0, blech], [0.35, hell]] as const) { const p: number[] = [], nn: number[] = [], uv: number[] = [], ix: number[] = []; for (let k = 0; k <= n; k++) { const a = Math.PI * (k / n), x = -Math.cos(a) * (W2 - aus), y = 5 + Math.sin(a) * (8 - aus), s = aus ? -1 : 1, nx = -Math.cos(a) * 0.5, ny = Math.sin(a), l = Math.hypot(nx, ny); for (const z of [-d / 2 + aus, d / 2 - aus]) { p.push(x, y, z); nn.push((s * nx) / l, (s * ny) / l, 0); uv.push(k / n, z) } if (k) { const q = k * 2; ix.push(...(aus ? [q - 2, q, q - 1, q - 1, q, q + 1] : [q - 2, q - 1, q, q - 1, q + 1, q])) } } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nn, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); g.setIndex(ix); b.geo(g, m, cx, 0, cz) }
    for (const s of [-1, 1]) { b.box(blech, 0.4, 5, d, cx + s * (W2 - 0.2), 2.5, cz); b.box(betonH, 0.5, 1, d + 0.1, cx + s * (W2 - 0.2), 0.5, cz) } flaeche(beton, h.x0, h.x1, h.z0, h.z1, 0.075)
    const giebel = (tor: boolean) => { const s = new THREE.Shape(); s.moveTo(-W2, tor ? 0 : 0); for (let k = 0; k <= n; k++) { const u = -Math.cos(Math.PI * (k / n)) * W2; s.lineTo(u, bogen(u)) } s.lineTo(W2, 0); if (tor) { s.lineTo(20, 0); s.lineTo(20, 9); s.lineTo(-20, 9); s.lineTo(-20, 0) } s.closePath(); return new THREE.ExtrudeGeometry(s, { depth: 0.4, bevelEnabled: false }) }
    b.geo(giebel(true), blech, cx, 0, h.z0); b.geo(giebel(false), blech, cx, 0, h.z1 - 0.4)
    for (let k = 1; k < 6; k++) for (let j = 0; j < 14; j++) { const a0 = Math.PI * (j / 14), a1 = Math.PI * ((j + 1) / 14), x0 = -Math.cos(a0) * (W2 - 0.7), y0 = 5 + Math.sin(a0) * 7.3, x1 = -Math.cos(a1) * (W2 - 0.7), y1 = 5 + Math.sin(a1) * 7.3; b.box(stahl, Math.hypot(x1 - x0, y1 - y0) + 0.05, 0.35, 0.22, cx + (x0 + x1) / 2, (y0 + y1) / 2, h.z0 + (d * k) / 6, 0, 0, Math.atan2(y1 - y0, x1 - x0)) }
    for (const s of [-1, 1]) for (let k = 0; k < 2; k++) { b.box(k ? hell : blau, 4, 9.2, 0.22, cx + s * (22.2 + k * 1.2), 4.6, h.z0 - 0.25 - k * 0.3); for (let q = 0; q < 6; q++) b.box(stahl, 0.08, 9, 0.06, cx + s * (22.2 + k * 1.2) - 1.7 + q * 0.68, 4.6, h.z0 - 0.39 - k * 0.3) } b.box(dunkel, 50, 0.4, 0.9, cx, 9.3, h.z0 - 0.4)
    tafel(schrift(THREE, `HANGAR ${i + 1}`, { w: 512, h: 112, farbe: '#14325f' }), 11, 2.3, cx, 11.1, h.z0 - 0.06, Math.PI)
    for (const x of [-12, 0, 12]) for (const z of [-9, 2, 11]) { b.box(dunkel, 3.2, 0.14, 0.6, cx + x, 10.6, cz + z); b.box(roehre, 3, 0.06, 0.4, cx + x, 10.51, cz + z) }
    for (const s of [-1, 1]) for (let k = 0; k < 3; k++) b.box(roehre, 0.06, 0.16, 6, cx + s * (W2 - 0.46), 4.6, cz - 10 + k * 10)
    // Werkbank, Regale, Werkzeugwagen, Fässer
    b.box(holz, 14, 0.12, 1.2, cx - 6, 0.95, h.z1 - 1.3); for (let k = 0; k < 5; k++) b.box(stahl, 0.1, 0.9, 1, cx - 12.6 + k * 3.3, 0.45, h.z1 - 1.3); b.box(dunkel, 13, 1.6, 0.08, cx - 6, 2.2, h.z1 - 0.5); for (let k = 0; k < 18; k++) b.box(k % 3 ? stahl : rot, 0.08, 0.3 + (k % 4) * 0.14, 0.05, cx - 12 + k * 0.7, 2.2, h.z1 - 0.58)
    for (let k = 0; k < 3; k++) { const x = cx + 6 + k * 3.4; for (const y of [0.3, 1.3, 2.3]) b.box(stahl, 3, 0.06, 1, x, y, h.z1 - 1.1); for (const s of [-1, 1]) b.box(blau, 0.08, 3, 1, x + s * 1.5, 1.5, h.z1 - 1.1); for (let q = 0; q < 7; q++) b.box([holz, gruen, lack, blech][(q + k) % 4], 0.5 + (q % 3) * 0.12, 0.5, 0.6, x - 1.1 + (q % 3) * 1.05, 0.58 + Math.floor(q / 3) * 1, h.z1 - 1.1) }
    for (let k = 0; k < 5; k++) b.cyl(k % 2 ? blau : rot, 0.3, 0.3, 0.9, cx + W2 - 1.6 - (k % 2) * 0.7, 0.52, cz + 9 + k * 0.6, 16); b.box(rot, 1.1, 0.95, 0.6, cx - W2 + 2.4, 0.6, cz + 6); for (let k = 0; k < 4; k++) b.box(stahl, 0.9, 0.03, 0.04, cx - W2 + 2.4, 0.3 + k * 0.2, cz + 5.68)
    band(gelb, [[cx, h.z0 - 14], [cx, cz + 6]], 0.25, 0.1)
    if (i === 0) { const j = makeAircraft(THREE, 'jet'); j.position.set(cx - 9, 1.85, cz + 1); j.rotation.y = Math.PI; root.add(j); for (const s of [-1, 1]) b.box(lack, 0.3, 2.6, 0.3, cx - 9 + s * 3.4, 1.3, cz + 6); b.box(stahl, 7, 0.1, 1.1, cx - 9, 2.6, cz + 6) }
    else for (const [x, z, c] of [[-10, 3, rot], [9, 4, blau]] as const) sport(cx + x, cz + z, c)
  })
  /** Kleines Propellerflugzeug, Nase nach −z */
  function sport(x: number, z: number, c: T.Material) {
    const g = new THREE.Group(), q = new Batch(THREE), ru = new THREE.LatheGeometry([[0.12, -3.6], [0.3, -2.6], [0.55, -0.8], [0.62, 0.6], [0.56, 1.8], [0.42, 2.3], [0.1, 2.45]].map(([w, y]) => new THREE.Vector2(w, y)), 24); ru.rotateX(Math.PI / 2); q.geo(ru, hell, 0, 1.5, 0); q.box(c, 1.12, 0.16, 5.2, 0, 1.45, -0.6)
    const fl = new THREE.SphereGeometry(1, 28, 10); q.geo(fl, hell, 0, 2.3, 0.5, 0, 0, 0, [4.9, 0.1, 0.75]); for (const s of [-1, 1]) { q.geo(fl, c, s * 4.3, 2.31, 0.5, 0, 0, 0, [0.62, 0.105, 0.76]); q.cyl(stahl, 0.04, 0.04, 2.1, s * 1.5, 1.85, 0.5, 8, 0, s * 1.12); q.cyl(stahl, 0.05, 0.05, 1.1, s * 0.75, 0.8, 0.4, 8, 0, s * 0.75); q.cyl(reifen, 0.26, 0.26, 0.18, s * 1.12, 0.33, 0.4, 18, 0, Math.PI / 2) } q.geo(fl, hell, 0, 1.6, -3.2, 0, 0, 0, [1.6, 0.06, 0.4]); q.geo(fl, c, 0, 2.15, -3.3, 0, 0, 0, [0.06, 0.75, 0.45])
    q.geo(fl, glasD, 0, 1.95, 0.3, 0, 0, 0, [0.58, 0.45, 1.1]); q.cyl(stahl, 0.05, 0.05, 0.9, 0, 0.8, 1.9, 8); q.cyl(reifen, 0.2, 0.2, 0.14, 0, 0.27, 1.9, 16, 0, Math.PI / 2); q.geo(fl, dunkel, 0, 1.5, 2.55, 0, 0, 0.6, [1, 0.09, 0.03]); q.geo(fl, c, 0, 1.5, 2.55, 0, 0, 0, [0.16, 0.16, 0.24])
    for (const m of q.build(g)) m.castShadow = true; g.position.set(x, 0, z); g.rotation.y = Math.PI; root.add(g)
  }

  // ── Tanklager und Feuerwache ──
  const f = AIRPORT.fuel, fx = (f.x0 + f.x1) / 2, fz = (f.z0 + f.z1) / 2
  b.box(betonH, f.x1 - f.x0, 0.9, 0.4, fx, 0.45, f.z0); b.box(betonH, f.x1 - f.x0, 0.9, 0.4, fx, 0.45, f.z1); for (const x of [f.x0, f.x1]) b.box(betonH, 0.4, 0.9, f.z1 - f.z0, x, 0.45, fz); flaeche(beton, f.x0, f.x1, f.z0, f.z1, 0.07)
  for (const s of [-1, 1]) { const x = fx + s * 8.6; b.cyl(hell, 6.6, 6.6, 8.4, x, 4.2, fz, 40); for (const y of [2.8, 5.6]) b.geo(new THREE.TorusGeometry(6.62, 0.05, 6, 48), stahl, x, y, fz, 0, Math.PI / 2); b.cyl(rot, 6.64, 6.64, 0.9, x, 7.2, fz, 40); b.cyl(blech, 6.6, 0.8, 1.3, x, 9.05, fz, 40); for (let i = 0; i < 20; i++) { const a = (i / 20) * Math.PI * 2; b.cyl(hell, 0.04, 0.04, 1, x + Math.sin(a) * 6.4, 8.9, fz + Math.cos(a) * 6.4, 6) } b.geo(new THREE.TorusGeometry(6.4, 0.05, 6, 40), hell, x, 9.4, fz, 0, Math.PI / 2); for (let i = 0; i < 26; i++) { const a = 3.6 + i * 0.075; b.box(stahl, 0.9, 0.05, 0.4, x + Math.sin(a) * 7.05, 0.35 + i * 0.31, fz + Math.cos(a) * 7.05, a) } tafel(schrift(THREE, 'KEROSIN', { w: 512, h: 128, farbe: '#b91c1c' }), 5, 1.25, x, 4.4, fz - 6.75, Math.PI) }
  for (const y of [0.7, 1.1]) b.cyl(lack, 0.14, 0.14, 26, fx, y, f.z0 + 3, 12, 0, Math.PI / 2); for (const x of [-6, 0, 6]) { b.cyl(stahl, 0.3, 0.3, 1.5, fx + x, 0.75, f.z0 + 3, 12); b.geo(new THREE.TorusGeometry(0.3, 0.05, 8, 18), rot, fx + x, 1.7, f.z0 + 3, 0, Math.PI / 2) }
  const s = AIRPORT.fire, sx = (s.x0 + s.x1) / 2, sz = (s.z0 + s.z1) / 2, sw = s.x1 - s.x0
  b.box(withSurface(THREE, M(0xa8412f, 0.9), 'brick'), sw, 6.2, s.z1 - s.z0, sx, 3.1, sz); b.box(hell, sw + 0.7, 0.45, s.z1 - s.z0 + 0.7, sx, 6.4, sz); for (const k of [-1, 0, 1]) { b.box(hell, 6.6, 4.9, 0.12, sx + k * 8, 2.45, s.z0 - 0.04); b.box(rot, 6, 4.5, 0.12, sx + k * 8, 2.25, s.z0 - 0.09); for (let y = 0; y < 4; y++) b.box(y === 2 ? glasD : dunkel, 5.6, y === 2 ? 0.7 : 0.05, 0.06, sx + k * 8, 0.6 + y * 1.1, s.z0 - 0.16) } tafel(schrift(THREE, 'FLUGHAFENFEUERWEHR', { w: 1024, h: 100, px: 74 }), 12, 1.1, sx, 5.6, s.z0 - 0.06, Math.PI); flaeche(beton, s.x0 - 1, s.x1 + 1, 2014, s.z0, 0.068)

  // ── Bodenfahrzeuge ──
  for (const q of BODEN) {
    const g = new THREE.Group(), v = new Batch(THREE), R = (x: number, z: number, d = 0.45, w = 0.32) => { v.cyl(reifen, d, d, w, x, d, z, 18, 0, Math.PI / 2); v.cyl(blech, d * 0.5, d * 0.5, w + 0.03, x, d, z, 12, 0, Math.PI / 2) }
    /** Fahrerhaus aus einem Seitenprofil */
    const haus = (m: T.Material, w: number, pr: Array<[number, number]>, z: number, y: number) => { const p = new THREE.Shape(); pr.forEach(([a, c], i) => (i ? p.lineTo(a, c) : p.moveTo(a, c))); const e = new THREE.ExtrudeGeometry(p, { depth: w - 0.12, bevelEnabled: true, bevelSize: 0.06, bevelThickness: 0.06, bevelSegments: 3 }); e.translate(0, 0, -(w - 0.12) / 2); e.rotateY(-Math.PI / 2); v.geo(e, m, 0, y, z) }
    const kab = (m: T.Material, w: number, z: number, y = 0.55) => { haus(m, w, [[-1, 0], [1.05, 0], [1.1, 0.9], [0.7, 1.95], [-1, 1.95]], z, y); v.box(glasD, w - 0.3, 0.85, 0.05, 0, y + 1.42, z + 0.95, 0, -0.36); for (const u of [-1, 1]) { v.box(glasD, 0.04, 0.75, 1.1, u * (w / 2 + 0.005), y + 1.4, z + 0.05); v.box(lW, 0.32, 0.18, 0.05, u * (w / 2 - 0.35), y + 0.4, z + 1.15); v.box(dunkel, 0.1, 0.35, 0.2, u * (w / 2 + 0.2), y + 1.4, z + 0.8) } v.box(dunkel, w + 0.05, 0.25, 0.2, 0, y - 0.05, z + 1.1) }
    if (q.art === 'tank') { v.box(dunkel, 2.2, 0.3, 9.4, 0, 0.85, 0); kab(hell, 2.5, 3.6); const k = new THREE.CapsuleGeometry(1.12, 4.6, 10, 24); v.geo(k, hell, 0, 2.15, -1.3, 0, Math.PI / 2); v.box(rot, 2.3, 0.2, 5.6, 0, 2.15, -1.3); v.box(stahl, 0.6, 0.06, 5, 0, 3.32, -1.3); for (const u of [-1, 1]) { R(u * 1.05, 3.3, 0.5); R(u * 1.05, -2.4, 0.5); R(u * 1.05, -3.6, 0.5) } }
    if (q.art === 'feuer') { v.box(dunkel, 2.4, 0.35, 9, 0, 0.9, 0); kab(rot, 2.8, 3.2, 0.75); v.box(rot, 2.8, 2.2, 6, 0, 2.05, -1.1); v.box(hell, 2.84, 0.28, 6.02, 0, 1.5, -1.1); for (const u of [-1, 1]) { for (let i = 0; i < 3; i++) v.box(blech, 0.04, 1.1, 1.6, u * 1.41, 2.35, -3.1 + i * 1.9); for (const z of [3, -1.6, -3.1]) R(u * 1.15, z, 0.62, 0.42) } v.cyl(rot, 0.14, 0.1, 2, 0, 3.6, 2.6, 12, Math.PI / 2 - 0.25); v.box(lB, 1.6, 0.18, 0.3, 0, 2.85, 2.5); v.box(stahl, 0.7, 0.08, 5, 0.6, 3.24, -1.1) }
    if (q.art === 'bus') { v.box(hell, 2.7, 2.5, 11, 0, 1.75, 0); v.box(blau, 2.74, 0.5, 11.04, 0, 0.9, 0); for (const u of [-1, 1]) { v.box(glasD, 0.05, 1.15, 10.2, u * 1.36, 2.1, 0); for (let i = 0; i < 5; i++) v.box(hell, 0.08, 1.2, 0.12, u * 1.36, 2.1, -4 + i * 2); R(u * 1.15, 3.6, 0.5); R(u * 1.15, -3.4, 0.5); v.box(lW, 0.35, 0.2, 0.05, u * 0.95, 0.95, 5.53) } v.box(glasD, 2.4, 1.5, 0.05, 0, 2.05, 5.52); v.box(dunkel, 2.2, 0.25, 2.2, 0, 3.1, -2) }
    if (q.art === 'treppe') { v.box(dunkel, 2, 0.35, 5.6, 0, 0.65, 0); kab(hell, 2, 2.2, 0.4); for (let i = 0; i < 12; i++) v.box(stahl, 1.4, 0.07, 0.34, 0, 0.95 + i * 0.25, -2.8 + i * 0.32 - 0.3); for (const u of [-1, 1]) { v.box(blau, 0.08, 0.5, 4.8, u * 0.75, 2.35, -1.1, 0, -0.66); v.box(hell, 0.05, 0.05, 4.8, u * 0.75, 3.2, -1.1, 0, -0.66); R(u * 0.85, 1.9, 0.38); R(u * 0.85, -1.9, 0.38) } v.box(stahl, 1.6, 0.08, 1.4, 0, 3.9, 1.4) }
    if (q.art === 'zug') { v.box(lack, 1.5, 0.7, 2.4, 0, 0.75, 4.2); v.box(dunkel, 1.2, 0.5, 0.6, 0, 1.25, 3.7); v.cyl(dunkel, 0.18, 0.18, 0.04, 0, 1.5, 4.4, 16, 1); for (const u of [-1, 1]) for (const z of [3.4, 5]) R(u * 0.68, z, 0.34, 0.26); for (let i = 0; i < 3; i++) { const z = 1.2 - i * 3; v.box(stahl, 1.6, 0.12, 2.4, 0, 0.55, z); v.box(stahl, 0.07, 0.07, 0.8, 0, 0.5, z + 1.5); v.box(blau, 1.7, 0.08, 2.4, 0, 2, z); for (const u of [-1, 1]) for (const w of [-1.1, 1.1]) { v.box(stahl, 0.06, 1.45, 0.06, u * 0.78, 1.28, z + w); R(u * 0.65, z + w * 0.7, 0.25, 0.18) } for (let k = 0; k < 6; k++) v.box([rot, gruen, blau, dunkel, lack][(k + i) % 5], 0.6, 0.38 + (k % 2) * 0.12, 0.55, -0.36 + (k % 2) * 0.72, 0.85 + Math.floor(k / 4) * 0.45, z - 0.7 + (k % 3) * 0.7) } }
    if (q.art === 'fracht') for (let i = 0; i < 6; i++) { const x = (i % 3) * 2.3 - 2.3, y = Math.floor(i / 3) * 2.05; v.box([blech, blau, blech, hell][i % 4], 2.15, 1.9, 2.1, x, 1.05 + y, 0); for (const u of [-1, 1]) v.box(stahl, 0.1, 1.92, 0.1, x + u * 1.04, 1.05 + y, -1.04); v.box(rot, 1.5, 0.12, 0.04, x, 1.2 + y, -1.07) }
    for (const m of v.build(g)) m.castShadow = m.receiveShadow = true; g.position.set(q.x, 0.05, q.z); g.rotation.y = q.h; root.add(g)
  }

  // ── Parkplatz, Zaun, Windsack ──
  flaeche(asphalt, 735, 843, 2046, 2070, 0.07); for (let x = 738; x < 842; x += 3) for (const [z0, z1] of [[2047, 2052.5], [2063.5, 2069]] as const) flaeche(weiss, x - 0.06, x + 0.06, z0, z1, 0.08)
  for (let i = 0; i < 24; i++) { const h = Math.abs(Math.sin(i * 12.9) * 43758.5) % 1; if (h < 0.35) continue; const x = 739.5 + (i % 12) * 9 + (i > 11 ? 3 : 0), z = i > 11 ? 2066.3 : 2049.7, m = [rot, blau, hell, dunkel, lack, blech][Math.floor(h * 97) % 6], p = new THREE.Shape(); [[-2.1, 0.35], [2.1, 0.35], [2.15, 0.8], [1.2, 0.95], [0.55, 1.45], [-1.2, 1.48], [-2, 1], [-2.15, 0.8]].forEach(([u, y], k) => (k ? p.lineTo(u, y) : p.moveTo(u, y))); const g = new THREE.ExtrudeGeometry(p, { depth: 1.6, bevelEnabled: true, bevelSize: 0.08, bevelThickness: 0.08, bevelSegments: 2 }); g.translate(0, 0, -0.8); g.rotateY(Math.PI / 2); b.geo(g, m, x, 0, z); b.box(glasD, 1.78, 0.36, 1.9, x, 1.2, z + 0.3); for (const u of [-1, 1]) for (const w of [-1.3, 1.3]) b.cyl(reifen, 0.33, 0.33, 0.24, x + u * 0.8, 0.36, z + w, 16, 0, Math.PI / 2) }
  const draht = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.strokeStyle = '#aeb6bb'; g.lineWidth = 3; for (let i = -64; i < 128; i += 16) { g.beginPath(); g.moveTo(i, 0); g.lineTo(i + 64, 64); g.moveTo(i + 64, 0); g.lineTo(i, 64); g.stroke() } const x = new THREE.CanvasTexture(c); x.wrapS = x.wrapT = THREE.RepeatWrapping; x.colorSpace = THREE.SRGBColorSpace; return x })()
  const zaun = (x0: number, z0: number, x1: number, z1: number) => { const l = Math.hypot(x1 - x0, z1 - z0), n = Math.round(l / 5), ry = Math.atan2(x1 - x0, z1 - z0), tex = draht.clone(); tex.repeat.set(l / 1.2, 2); const m = new THREE.Mesh(new THREE.PlaneGeometry(l, 2.3), new THREE.MeshStandardMaterial({ map: tex, alphaTest: 0.35, side: THREE.DoubleSide, metalness: 0.4, roughness: 0.6 })); m.position.set((x0 + x1) / 2, 1.2, (z0 + z1) / 2); m.rotation.y = ry + Math.PI / 2; root.add(m); b.box(stahl, 0.05, 0.05, l, (x0 + x1) / 2, 2.35, (z0 + z1) / 2, ry); for (let i = 0; i <= n; i++) b.cyl(stahl, 0.05, 0.05, 2.6, x0 + ((x1 - x0) * i) / n, 1.3, z0 + ((z1 - z0) * i) / n, 8) }
  zaun(A.x0 + 4, A.z0 + 4, A.x1 - 4, A.z0 + 4); zaun(A.x1 - 4, A.z0 + 4, A.x1 - 4, A.z1 - 4); zaun(A.x0 + 4, A.z1 - 4, A.x1 - 4, A.z1 - 4)
  b.cyl(hell, 0.1, 0.07, 7, 560, 3.5, 1898, 12); { const g = new THREE.CylinderGeometry(0.3, 0.6, 0.8, 16, 1, true); g.rotateZ(Math.PI / 2); for (let i = 0; i < 5; i++) b.geo(g, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xf6f6f4 : 0xf2641c, side: THREE.DoubleSide, roughness: 0.9 }), 560.6 + i * 0.78, 6.8 - i * i * 0.03, 1898, 0, 0, -i * 0.03, [1, 1 - i * 0.09, 1 - i * 0.09]) }

  for (const m of b.build(root)) { const q = m.material as T.Material; m.receiveShadow = true; m.castShadow = !q.transparent && !q.polygonOffset && !(q as T.MeshBasicMaterial).isMeshBasicMaterial && q !== gras && q !== asphalt && q !== beton && q !== rollA; if (q === glas) m.renderOrder = 3 }
  // ── geparkte Maschinen ──
  AIRPORT.jetSlots.forEach((q, i) => { const j = makeAircraft(THREE, 'jet'); j.position.set(q.x, 1.85, q.z); j.rotation.y = Math.PI; j.name = `Kampfjet ${i}`; root.add(j) })
  for (const q of AIRPORT_SW) { const j = makeAircraft(THREE, q.kind); j.position.set(q.x, q.kind === 'tie' ? 3.2 : 1.6, q.z); j.rotation.y = Math.PI; root.add(j) }

  return { dispose: () => { scene.remove(root) } }
}
