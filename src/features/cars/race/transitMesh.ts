import type * as T from 'three'
import { CAR_LEN, CROSSINGS, GLEIS, LINES, PLATFORM, abfahrt, carPose, crossingClosed, dauer, gleisAt, lineLen, pointOn, seiten, stationSpot, trainAt, type TransitKind, type TransitLine } from './transit'
import { hillH } from './mountains'
import { forme, type Kiste } from './baumodus'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T

/** Höhe von Bahnsteig und Wagenboden über dem Gelände */
const DECK = 0.95
const PAINT: Record<TransitKind, { body: number; band: number }> = { rail: { body: 0xb3161c, band: 0xe8e6e0 }, tram: { body: 0xe3b11a, band: 0x24272c }, metro: { body: 0xd8dade, band: 0x1f56a8 } }

/** Querschnitt des Wagenkastens (x, y) von unten rechts über das Dach nach unten links – gewölbt wie bei echten Triebzügen */
const profile = (h: number): Array<[number, number]> => [[1.34, 0.32], [1.43, 0.55], [1.45, 1.15], [1.45, h - 1.05], [1.42, h - 0.75], [1.3, h - 0.45], [0.98, h - 0.14], [0.5, h], [-0.5, h], [-0.98, h - 0.14], [-1.3, h - 0.45], [-1.42, h - 0.75], [-1.45, h - 1.05], [-1.45, 1.15], [-1.43, 0.55], [-1.34, 0.32]]
const hoehe = (k: TransitKind) => (k === 'tram' ? 3.75 : 4.1)
/** Türmitten eines Wagens (längs) */
const tueren = (front: boolean): number[] => (front ? [-4, 0] : [-4, 0, 4])

/** Ein Wagen (Mitte im Ursprung, Fahrtrichtung +z, y = 0 am Gleis) mit echten Fenstern, Türöffnungen und Einrichtung. front = Triebkopf mit Führerstand */
function carModel(THREE: THREE, kind: TransitKind, front: boolean): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), H = hoehe(kind), L = CAR_LEN, c = PAINT[kind], ZE = front ? L / 2 - 2.6 : L / 2, SB = H - 2.05, SO = H - 1.05
  const paint = new THREE.MeshPhysicalMaterial({ color: c.body, roughness: 0.35, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }), band = new THREE.MeshStandardMaterial({ color: c.band, roughness: 0.5 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.06, metalness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.85 }), steel = new THREE.MeshStandardMaterial({ color: 0x84888c, roughness: 0.35, metalness: 0.9 })
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff4d6 }), tail = new THREE.MeshBasicMaterial({ color: 0xd01818 }), roofM = new THREE.MeshStandardMaterial({ color: 0x6b6f73, roughness: 0.7 })
  const hell = (color: number, r = 0.8) => new THREE.MeshStandardMaterial({ color, roughness: r, emissive: color, emissiveIntensity: 0.22 }), wand = hell(0xd9dbd8), boden = hell(0x4a5058, 0.9), sitz = hell({ rail: 0x8c2230, tram: 0x2f5d50, metro: 0x274b8f }[kind]), sitz2 = hell(0x2b2f36), gelb = hell(0xe8b620, 0.45), schirm = new THREE.MeshBasicMaterial({ color: 0x2f7dd1 })
  const scheibe = new THREE.MeshStandardMaterial({ color: 0x223340, transparent: true, opacity: 0.38, roughness: 0.05, metalness: 0.5, depthWrite: false })
  const zug = (pr: Array<[number, number]>, zs: Array<[number, number, number]>, m: T.Material, deckel: number[] = []) => {
    const pos: number[] = [], idx: number[] = [], n = pr.length
    for (const [z, sx, sy] of zs) for (const [x, y] of pr) pos.push(x * sx, 0.32 + (y - 0.32) * sy, z)
    for (let k = 0; k < zs.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
    for (const k of deckel) for (let i = 1; i < n - 1; i++) idx.push(k * n, k * n + i, k * n + i + 1)
    const q = new THREE.BufferGeometry(); q.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); q.setIndex(idx); const f = q.toNonIndexed(); f.computeVertexNormals(); b.geo(f, m)
  }
  const pr = profile(H); zug(pr.slice(3, 13), [[-L / 2, 1, 1], [ZE, 1, 1]], paint)
  if (front) zug(pr, [[ZE, 1, 1], [L / 2 - 1.1, 0.97, 0.93], [L / 2 - 0.25, 0.86, 0.66], [L / 2, 0.76, 0.46]], paint, [3])
  // Seitenwände: Brüstung, Pfosten und Scheiben zwischen den Türen
  const dz = tueren(front), ab: Array<[number, number]> = []; { let a = -L / 2; for (const d of dz) { ab.push([a, d - 0.75]); a = d + 0.75 } ab.push([a, ZE]) }
  for (const s of [-1, 1]) {
    for (const [z0, z1] of ab) {
      const w = z1 - z0, m = (z0 + z1) / 2; if (w < 0.1) continue
      b.box(paint, 0.05, SB - 0.32, w, s * 1.425, (SB + 0.32) / 2, m); b.box(wand, 0.03, SB - DECK, w, s * 1.385, (SB + DECK) / 2, m); b.box(band, 0.02, 0.22, w, s * 1.455, 1.28, m)
      const n = Math.max(1, Math.round(w / 1.8)); for (let i = 0; i <= n; i++) { const z = Math.min(z1 - 0.06, Math.max(z0 + 0.06, z0 + (w * i) / n)); b.box(paint, 0.05, SO - SB, 0.12, s * 1.425, (SO + SB) / 2, z); b.box(wand, 0.03, SO - SB, 0.12, s * 1.385, (SO + SB) / 2, z) }
      b.box(scheibe, 0.02, SO - SB, w, s * 1.42, (SO + SB) / 2, m); b.box(wand, 0.03, 0.34, w, s * 1.36, SO + 0.15, m, 0, 0, s * 0.12)
    }
    for (const d of dz) { b.box(steel, 0.3, 0.05, 1.5, s * 1.55, DECK - 0.06, d); b.box(schirm, 0.03, 0.18, 0.9, s * 1.33, SO + 0.16, d); for (const q of [-0.95, 0.95]) b.cyl(gelb, 0.022, 0.022, H - DECK - 0.35, s * 0.66, (H + DECK - 0.35) / 2, d + q, 8) }
    b.box(lamp, 0.12, 0.03, ZE + L / 2 - 0.5, s * 0.55, H - 0.13, (ZE - L / 2) / 2); b.cyl(gelb, 0.018, 0.018, ZE + L / 2 - 0.6, s * 0.66, H - 0.42, (ZE - L / 2) / 2, 8, Math.PI / 2)
    // Vierergruppen zwischen den Türen
    for (const [z0, z1] of ab) { const w = z1 - z0, m = (z0 + z1) / 2; if (w < 1.9) continue; for (const q of [-1, 1]) { b.box(sitz, 0.86, 0.13, 0.46, s * 0.93, DECK + 0.45, m + q * 0.62); b.box(sitz, 0.86, 0.62, 0.1, s * 0.93, DECK + 0.83, m + q * 0.9, 0, -q * 0.12); b.box(sitz2, 0.7, 0.4, 0.12, s * 0.95, DECK + 0.2, m + q * 0.7); b.box(sitz2, 0.86, 0.14, 0.12, s * 0.93, DECK + 1.2, m + q * 0.95) } }
  }
  b.box(boden, 2.78, 0.08, ZE + L / 2, 0, DECK - 0.04, (ZE - L / 2) / 2); b.box(wand, 1.8, 0.03, ZE + L / 2, 0, H - 0.09, (ZE - L / 2) / 2)
  // Stirnwände mit Durchgang und Faltenbalg zum nächsten Wagen; am Triebkopf die Wand zum Führerstand
  for (const e of front ? [-1] : [-1, 1]) { const z = e * (L / 2 - 0.04); for (const s of [-1, 1]) { b.box(paint, 0.88, H - 0.62, 0.06, s * 0.97, (H - 0.3) / 2 + 0.16, z); b.box(wand, 0.86, H - DECK - 0.3, 0.03, s * 0.96, (H + DECK - 0.3) / 2, z - e * 0.05); b.box(dark, 0.05, 2.1, 0.68, s * 0.56, DECK + 1.05, e * (L / 2 + 0.3)) } b.box(paint, 1.1, H - 0.2 - DECK - 2.1, 0.06, 0, (H - 0.2 + DECK + 2.1) / 2, z); b.box(dark, 1.16, 0.05, 0.68, 0, DECK + 2.1, e * (L / 2 + 0.3)); b.box(dark, 1.16, 0.06, 0.68, 0, DECK - 0.03, e * (L / 2 + 0.3)) }
  if (front) { b.box(wand, 2.7, H - DECK - 0.2, 0.05, 0, (H + DECK - 0.2) / 2, ZE - 0.05); b.box(dark, 0.75, 1.95, 0.06, 0, DECK + 0.98, ZE - 0.07); b.box(glass, 0.5, 0.6, 0.07, 0, DECK + 1.5, ZE - 0.075); b.box(schirm, 0.62, 0.36, 0.05, 0.86, DECK + 1.75, ZE - 0.09); b.box(gelb, 0.5, 0.05, 0.02, 0.84, DECK + 1.82, ZE - 0.12); b.box(lamp, 0.3, 0.04, 0.02, 0.76, DECK + 1.7, ZE - 0.12) }
  // Dachaufbauten, Drehgestelle mit Rädern
  b.box(roofM, 1.7, 0.3, 3.4, 0, H + 0.12, -2.6); b.box(roofM, 1.5, 0.24, 2.2, 0, H + 0.1, 2.2)
  if (front && kind !== 'metro') { b.box(steel, 1.5, 0.06, 0.08, 0, H + 1.15, -4.6); for (const s of [-1, 1]) { b.box(dark, 0.05, 0.05, 1.5, s * 0.5, H + 0.42, -5.1, 0, -0.45); b.box(dark, 0.05, 0.05, 1.3, s * 0.45, H + 0.88, -5.0, 0, 0.55) } }
  b.box(dark, 2.3, 0.35, L - 6.4, 0, 0.42, 0); b.box(dark, 2.6, 0.12, ZE + L / 2, 0, 0.62, (ZE - L / 2) / 2)
  for (const z of [-L * 0.32, L * 0.32]) { b.box(dark, 2.0, 0.36, 2.7, 0, 0.5, z); for (const q of [-0.85, 0.85]) { b.cyl(steel, 0.42, 0.42, 1.62, 0, 0.42, z + q, 18, 0, Math.PI / 2); b.cyl(dark, 0.08, 0.08, 2.1, 0, 0.42, z + q, 8, 0, Math.PI / 2) } }
  if (front) {
    b.box(glass, 1.85, 0.95, 0.08, 0, H - 1.62, L / 2 - 0.62, 0, -0.78); b.box(dark, 1.7, 0.3, 0.5, 0, 0.48, L / 2 - 0.2)
    for (const s of [-1, 1]) { b.box(lamp, 0.3, 0.16, 0.08, s * 0.74, 1.18, L / 2 - 0.08); b.box(tail, 0.16, 0.1, 0.08, s * 0.98, 1.18, L / 2 - 0.12); b.box(glass, 0.03, 0.8, 0.9, s * 1.44, H - 1.6, ZE + 0.6) }
    b.box(lamp, 1.1, 0.2, 0.06, 0, H - 0.72, L / 2 - 1.28, 0, -0.75)
  }
  b.build(g); g.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && m.material === scheibe) m.renderOrder = 2 })
  // Türflügel: je Seite zwei Gruppen, die auseinanderfahren
  const tm = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.45, metalness: 0.15, emissive: 0x777777, emissiveIntensity: 0.22 }), TH = SO - DECK
  for (const s of [-1, 1]) for (const r of [-1, 1]) {
    const l: Kiste[] = []; for (const d of dz) { const z = d + r * 0.375; l.push([0.05, TH - 1.2, 0.74, 0, DECK + (TH - 1.2) / 2, z, c.band], [0.05, 0.16, 0.74, 0, SO - 0.08, z, c.band]); for (const q of [-0.33, 0.33]) l.push([0.05, 1.05, 0.08, 0, SO - 0.68, z + q, c.band]); l.push([0.025, 1.05, 0.6, 0, SO - 0.68, z, 0x16202a], [0.06, 0.05, 0.05, 0, DECK + 0.95, d + r * 0.06, 0xe8b620]) }
    const m = new THREE.Mesh(forme(THREE, l), tm); m.position.x = s * 1.43; m.userData.tuer = [s, r]; g.add(m)
  }
  return g
}
const setzTueren = (g: T.Group, seite: number, auf: number) => { const k = auf * auf * (3 - 2 * auf); for (const o of g.children) { const t = o.userData.tuer as [number, number] | undefined; if (t) { const a = t[0] === seite ? k : 0; if (o.userData.a === a) continue; o.userData.a = a; o.position.set(t[0] * (1.43 + Math.min(1, a * 5) * 0.06), 0, t[1] * 0.72 * a) } } }

/** Gleise mit Schotter und Schwellen, Bahnsteige, Bahnübergänge und Züge. Die Züge werden pro Bild nach der Uhr positioniert. */
export function buildTransit(THREE: THREE, scene: T.Scene): { tick: (ms: number, cam?: { x: number; y: number; z: number }) => void; dispose: () => void } {
  const root = new THREE.Group(); scene.add(root)
  const ballast = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x5e5952, roughness: 1 }), 'rock', { scale: 2.2, bump: 0.06, tint: 0.9 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b8f93, metalness: 0.85, roughness: 0.32 }), sleeper = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x77726a, roughness: 1 }), 'concrete', { scale: 2 })
  const plat = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0xa09d96, roughness: 0.95 }), 'concrete', { scale: 3, bump: 0.02, snow: true }), edge = new THREE.MeshStandardMaterial({ color: 0xe6e2d5, roughness: 0.8 })
  const roofM = new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.6, metalness: 0.4 }), pole = new THREE.MeshStandardMaterial({ color: 0x565d63, metalness: 0.7, roughness: 0.5 }), glass = new THREE.MeshStandardMaterial({ color: 0xa8c4d0, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 }), blue = new THREE.MeshStandardMaterial({ color: 0x1d4ea0, roughness: 0.5 })
  /** Anzeigen am Bahnsteig: Linie, Ziel, Zeit bis zum nächsten Zug (nur neu gemalt, wenn man in der Nähe ist) */
  const tafeln: Array<{ m: T.Mesh; l: TransitLine; i: number; g: 1 | -1; x: number; z: number; text: string; c: CanvasRenderingContext2D; t: T.CanvasTexture }> = []
  const tafel = (l: TransitLine, i: number, g: 1 | -1, x: number, z: number) => { const c = document.createElement('canvas'); c.width = 512; c.height = 160; const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.userData.live = true; const m = new THREE.Mesh(new THREE.BoxGeometry(2.6, 0.81, 0.12), new THREE.MeshBasicMaterial({ map: t })), q = { m, l, i, g, x, z, text: '', c: c.getContext('2d')!, t }; tafeln.push(q); return m }
  const malTafel = (q: (typeof tafeln)[number], ms: number) => {
    const a = abfahrt(q.l, q.i, q.g, ms), oben = a ? `nach ${q.l.stations[a.nach].name}` : 'Kein Zug', unten = !a ? 'Betrieb gestört' : a.in <= 0 ? 'steht am Gleis' : `in ${dauer(Math.ceil(a.in / 5) * 5)}`, k = oben + unten; if (k === q.text) return; q.text = k
    const c = q.c; c.fillStyle = '#0a1622'; c.fillRect(0, 0, 512, 160); c.fillStyle = '#1d4ea0'; c.fillRect(0, 0, 512, 40); c.fillStyle = '#fff'; c.font = 'bold 26px sans-serif'; c.textBaseline = 'middle'; c.textAlign = 'left'; c.fillText(q.l.name, 16, 21); c.textAlign = 'right'; c.fillText(q.l.stations[q.i].name, 496, 21); c.textAlign = 'left'; c.fillStyle = '#ffd166'; c.font = 'bold 40px sans-serif'; c.fillText(oben, 16, 74, 480); c.fillStyle = a && a.in <= 0 ? '#7dffb0' : '#fff'; c.font = 'bold 36px sans-serif'; c.fillText(unten, 16, 125, 480); q.t.needsUpdate = true
  }
  const vorlage = new Map<string, T.Group>()
  const trains: Array<{ l: TransitLine; k: number; cars: T.Group[] }> = []
  /** Band entlang der Strecke: Querschnitt [seitlich, Höhe] */
  const ribbon = (l: TransitLine, sect: Array<[number, number]>, mat: T.Material, versatz: (d: number) => number = () => 0) => {
    const L = lineLen(l), pos: number[] = [], idx: number[] = [], n = sect.length
    let i = 0
    for (let d = -35; d <= L + 36.01; d += 5, i++) { const p = pointOn(l, d), y = hillH(p.x, p.z), v = versatz(d); for (const [w0, h] of sect) { const w = w0 + v; pos.push(p.x - p.ez * w, y + h, p.z + p.ex * w) } if (i) for (let k = 0; k < n - 1; k++) { const a = (i - 1) * n + k; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m)
  }
  for (const l of LINES) {
    const L = lineLen(l), b = new Batch(THREE)
    if (l.lift >= 0) {
      ballast.side = THREE.DoubleSide; steel.side = THREE.DoubleSide
      ribbon(l, [[4.7, 0.02], [3.7, 0.3], [-3.7, 0.3], [-4.7, 0.02]], ballast)
      for (const r of [1, -1] as const) for (const s of [-0.75, 0.75]) ribbon(l, [[s + 0.045, 0.32], [s + 0.045, 0.5], [s - 0.045, 0.5], [s - 0.045, 0.32]], steel, (d) => gleisAt(l, d, r))
      const n = Math.floor(L / 0.9), im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.14, 0.26), sleeper, n * 2), o = new THREE.Object3D(); im.userData.kachel = true; im.userData.near = 420
      for (let i = 0; i < n * 2; i++) { const d = (i >> 1) * 0.9, p = pointOn(l, d), v = gleisAt(l, d, i % 2 ? 1 : -1); o.position.set(p.x - p.ez * v, hillH(p.x, p.z) + 0.33, p.z + p.ex * v); o.rotation.y = Math.atan2(p.ex, p.ez); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }
      im.computeBoundingSphere(); im.receiveShadow = true; root.add(im)
      // Fahrleitung: Portale über beiden Gleisen, Draht über jedem Gleis
      for (let d = 12; d < L; d += 45) { if (l.stations.some((q) => Math.abs(q.d - d) < 33)) continue; const p = pointOn(l, d); if (CROSSINGS.some((c) => Math.hypot(c.x - p.x, c.z - p.z) < 13)) continue; const y = hillH(p.x, p.z), a = Math.atan2(p.ex, p.ez); for (const s of [-1, 1]) { b.cyl(pole, 0.14, 0.1, 6.6, p.x - p.ez * 4.5 * s, y + 3.3, p.z + p.ex * 4.5 * s, 8); b.box(pole, 0.07, 0.5, 0.07, p.x - p.ez * GLEIS * s, y + 6, p.z + p.ex * GLEIS * s, a) } b.box(pole, 9.1, 0.14, 0.12, p.x, y + 6.3, p.z, a) }
      for (const r of [1, -1] as const) ribbon(l, [[0.02, 5.72], [-0.02, 5.72], [-0.02, 5.75]], pole, (d) => gleisAt(l, d, r))
    }
    l.stations.forEach((st, i) => { for (const g of seiten(l, i)) {
      const p = stationSpot(l, i, g), gy = hillH(p.x, p.z), sg = Math.sign(l.side) * g, at = (al: number, la: number): [number, number] => [p.x + Math.sin(p.h) * al - Math.cos(p.h) * la * sg, p.z + Math.cos(p.h) * al + Math.sin(p.h) * la * sg]
      if (l.lift >= 0) {
        const W = PLATFORM.w, PL = PLATFORM.len
        b.box(plat, W, DECK, PL, p.x, gy + DECK / 2, p.z, p.h); const [ex, ez] = at(0, -W / 2 + 0.35); b.box(edge, 0.18, 0.02, PL, ex, gy + DECK + 0.012, ez, p.h)
        for (const s of [-1, 1]) { const [x, z] = at(s * (PL / 2 + PLATFORM.ramp / 2 - 0.05), 0); b.box(plat, W, 0.2, Math.hypot(PLATFORM.ramp, DECK), x, gy + DECK / 2 - 0.1, z, p.h, s * Math.atan2(DECK, PLATFORM.ramp)) }
        // Wartehalle mit Glasrückwand, Bänken und Stationsschild
        for (const al of [-9, 9]) {
          const [rx, rz] = at(al, 0.5); b.box(roofM, 3.4, 0.14, 11, rx, gy + DECK + 3.1, rz, p.h)
          for (const s of [-4.6, 0, 4.6]) { const [x, z] = at(al + s, 1.6); b.box(pole, 0.12, 3.1, 0.12, x, gy + DECK + 1.55, z, p.h) }
          const [wx, wz] = at(al, 1.62); b.box(glass, 0.04, 2.2, 9, wx, gy + DECK + 1.35, wz, p.h); const [bx, bz] = at(al, 1.1); b.box(blue, 0.45, 0.07, 5, bx, gy + DECK + 0.5, bz, p.h); b.box(pole, 0.1, 0.5, 4.4, bx, gy + DECK + 0.25, bz, p.h)
        }
        const [sx, sz] = at(0, 1.5), sign = stationSign(THREE, st.name); sign.position.set(sx, gy + DECK + 2.7, sz); sign.rotation.y = p.h - (Math.PI / 2) * sg; root.add(sign); b.cyl(pole, 0.07, 0.07, 2.4, sx + 0, gy + DECK + 1.2, sz)
        const tm = tafel(l, i, g, p.x, p.z); for (const al of [-14.9, 14.9]) { const [x, z] = at(al, 0.2), m = al < 0 ? tm : tm.clone(); m.position.set(x, gy + DECK + 2.7, z); m.rotation.y = p.h; root.add(m); b.box(pole, 2.7, 0.08, 0.1, x, gy + DECK + 3.2, z, p.h); const [px, pz] = at(al, 1.5); b.cyl(pole, 0.06, 0.06, 3.2, px, gy + DECK + 1.6, pz, 8) }
      } else {
        // U-Bahn: Glas-Eingang mit Treppenabgang und „U“-Würfel
        b.box(plat, 4.4, 0.25, 6.4, p.x, gy + 0.12, p.z, p.h); b.box(roofM, 4.2, 0.16, 6.2, p.x, gy + 3.1, p.z, p.h)
        for (const [al, la] of [[-2.9, -1.9], [2.9, -1.9], [-2.9, 1.9], [2.9, 1.9]]) { const [x, z] = at(al, la); b.box(pole, 0.14, 3, 0.14, x, gy + 1.6, z, p.h) }
        for (const la of [-1.9, 1.9]) { const [x, z] = at(0, la); b.box(glass, 0.05, 2.4, 5.6, x, gy + 1.5, z, p.h) }
        for (let k = 0; k < 6; k++) { const [x, z] = at(-1.6 + k * 0.6, 0); b.box(roofM, 3, 0.05, 0.55, x, gy + 0.27 - k * 0.001, z, p.h) }
        const u = stationSign(THREE, 'U'); u.scale.set(0.36, 1.35, 1); u.position.set(p.x, gy + 4.1, p.z); u.rotation.y = p.h + Math.PI / 2; root.add(u); b.cyl(pole, 0.06, 0.06, 1, p.x, gy + 3.5, p.z)
      }
    } })
    b.build(root)
    for (let k = 0; k < l.trains; k++) {
      const cars: T.Group[] = []
      for (let j = 0; j < l.cars; j++) { const front = j === 0 || j === l.cars - 1, key = `${l.kind}${front}`; let v = vorlage.get(key); if (!v) vorlage.set(key, (v = carModel(THREE, l.kind, front))); const c = v.clone(); c.rotation.order = 'YXZ'; root.add(c); cars.push(c) }
      trains.push({ l, k, cars })
    }
  }
  // Bahnübergänge: Bohlen im Gleis, Andreaskreuz mit Blinklicht, Schranken
  const red = new THREE.MeshStandardMaterial({ color: 0xb81d1d, roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.6 }), blinkM = new THREE.MeshBasicMaterial({ color: 0x2a0808 })
  const bars: Array<{ c: typeof CROSSINGS[number]; g: T.Group }> = []
  for (const c of CROSSINGS) {
    // im eigenen Maß: lx quer zur Straße, lz entlang der Straße
    const b = new Batch(THREE), gy = hillH(c.x, c.z), dreh = c.along === 'x' ? Math.PI / 2 : 0, W = c.along === 'x' ? 12 : 17, at = (lx: number, lz: number): [number, number] => (dreh ? [c.x + lz, c.z - lx] : [c.x + lx, c.z + lz])
    b.box(plat, W, 0.2, 9, c.x, gy + 0.4, c.z, dreh); for (const s of [-1, 1]) { const [x, z] = at(0, s * 6.1); b.box(plat, W, 0.16, 3.5, x, gy + 0.2, z, dreh, s * 0.147) }
    for (const s of [-1, 1]) {
      const [px, pz] = at(-s * (W / 2 + 0.9), s * 8.6), [qx, qz] = at(-s * (W / 2 + 0.9), s * 8.7), [gx, gz] = at(-s * (W / 2 + 0.5), s * 8.6)
      b.cyl(pole, 0.09, 0.09, 3.6, px, gy + 1.8, pz); for (const r of [-0.8, 0.8]) b.box(white, 1.5, 0.2, 0.05, qx, gy + 3.3, qz, dreh, 0, r); b.box(blinkM, 0.35, 0.35, 0.12, qx, gy + 2.5, qz, dreh)
      const g = new THREE.Group(); g.position.set(gx, gy + 1.05, gz); g.rotation.order = 'YXZ'; g.rotation.y = (s > 0 ? 0 : Math.PI) + dreh; root.add(g)
      const q = new Batch(THREE), n = Math.round(W / 2); for (let k = 0; k < n; k++) q.box(k % 2 ? white : red, 1, 0.12, 0.08, 0.5 + k, 0, 0); q.build(g); bars.push({ c, g })
    }
    b.build(root)
  }
  const roehre = tunnel(THREE, LINES.find((l) => l.lift < 0)!); scene.add(roehre)
  root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && !(m.material as T.Material).transparent) m.castShadow = true })
  let tafelAt = 0
  const tick = (ms: number, cam?: { x: number; y: number; z: number }) => {
    const unten = !!cam && cam.y < -4; roehre.visible = unten
    for (const t of trains) {
      const st = trainAt(t.l, t.k, ms), stop = st.stop === null ? null : pointOn(t.l, t.l.stations[st.stop].d), o = stop && st.stop !== null ? (t.l.lift < 0 ? t.l.side * st.dir : t.l.side * (st.stop === 0 ? -1 : st.stop === t.l.stations.length - 1 ? 1 : st.dir)) : 0
      t.cars.forEach((m, j) => {
        m.visible = t.l.lift >= 0 || unten; if (!m.visible) return
        const c = carPose(t.l, st, j); m.position.set(c.x, c.y - DECK + 0.08, c.z); m.rotation.y = c.h + (j === t.cars.length - 1 && j > 0 ? Math.PI : 0); m.rotation.z = (c.roll ?? 0) * (j === t.cars.length - 1 && j > 0 ? -1 : 1)
        setzTueren(m, stop ? Math.sign((-stop.ez * Math.cos(m.rotation.y) - stop.ex * Math.sin(m.rotation.y)) * o) || 1 : 0, stop ? st.auf : 0)
      })
    }
    if (cam && Math.abs(ms - tafelAt) > 1000) { tafelAt = ms; for (const q of tafeln) if (Math.hypot(q.x - cam.x, q.z - cam.z) < 80) malTafel(q, ms) }
    let on = false
    for (const q of bars) { const k = crossingClosed(q.c, ms); on ||= k > 0.05; q.g.rotation.z = (1 - k) * 1.45 }
    blinkM.color.setHex(on && Math.floor(ms / 450) % 2 ? 0xff2a1a : 0x2a0808)
  }
  return { tick, dispose: () => { scene.remove(root); scene.remove(roehre) } }
}

function stationSign(THREE: THREE, text: string): T.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const g = c.getContext('2d')!; g.fillStyle = '#17448f'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(6, 6, 500, 84); g.fillStyle = '#fff'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 51)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }))
}
/** U-Bahn-Röhre unter der Stadt: Betonwände mit Lampen, an den Haltestellen Bahnsteige, Fliesen und Namen. Nur sichtbar, wenn man unten ist. */
function tunnel(THREE: THREE, l: TransitLine): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), X = l.path[0].x, y0 = l.lift, a = l.path[0].z, L = lineLen(l), S = (color: number, e = 0.3, r = 0.9) => new THREE.MeshStandardMaterial({ color, roughness: r, emissive: color, emissiveIntensity: e })
  const beton = S(0x5a5f64, 0.12), boden = S(0x2c2e31, 0.12), fliese = S(0xd8d4c6, 0.35, 0.4), streif = S(0x1f56a8, 0.5, 0.4), platte = S(0x8e9196, 0.28), kante = S(0xf2c230, 0.5), licht = new THREE.MeshBasicMaterial({ color: 0xfff3d0 }), stahl = S(0x9aa0a6, 0.2, 0.4)
  const stop = l.stations.map((s) => a + s.d), H = 26, E0 = a - 60, E1 = a + L + 60, frei: Array<[number, number]> = []; { let z = E0; for (const s of stop) { frei.push([z, s - H]); z = s + H } frei.push([z, E1]) }
  b.box(boden, 9, 0.3, E1 - E0, X, y0 - 0.15, (E0 + E1) / 2); for (const t of [-GLEIS, GLEIS]) for (const s of [-0.75, 0.75]) b.box(stahl, 0.08, 0.16, E1 - E0, X + t + s, y0 + 0.4, (E0 + E1) / 2); for (const t of [-GLEIS, GLEIS]) b.box(beton, 2.5, 0.3, E1 - E0, X + t, y0 + 0.16, (E0 + E1) / 2)
  for (const [z0, z1] of frei) { const w = z1 - z0, m = (z0 + z1) / 2; if (w <= 0) continue; for (const s of [-1, 1]) { b.box(beton, 0.4, 5.6, w, X + s * 4.3, y0 + 2.7, m); b.box(stahl, 0.12, 0.12, w, X + s * 4.05, y0 + 2.2, m); for (let z = z0 + 6; z < z1; z += 12) { b.box(licht, 0.08, 0.14, 1.3, X + s * 4.06, y0 + 3.3, z); b.box(stahl, 0.3, 5.4, 0.35, X + s * 4.1, y0 + 2.7, z + 6) } } b.box(beton, 9, 0.4, w, X, y0 + 5.6, m) }
  stop.forEach((z, i) => {
    b.box(fliese, 20.6, 0.4, H * 2, X, y0 + 6.2, z)
    for (const s of [-1, 1]) {
      b.box(platte, 6, 0.95, H * 2, X + s * 6.75, y0 + 0.47, z); b.box(kante, 0.2, 0.02, H * 2, X + s * 3.95, y0 + 0.96, z); b.box(fliese, 0.4, 6.4, H * 2, X + s * 9.9, y0 + 3.1, z); b.box(streif, 0.05, 0.7, H * 2, X + s * 9.68, y0 + 2.7, z)
      for (const e of [-1, 1]) b.box(fliese, 5.8, 6.4, 0.4, X + s * 7.1, y0 + 3.1, z + e * H); for (let k = -2; k <= 2; k++) { b.cyl(stahl, 0.24, 0.24, 5.2, X + s * 6.6, y0 + 3.5, z + k * 9.6, 16); b.box(licht, 0.4, 0.06, 5.5, X + s * 5.4, y0 + 5.9, z + k * 9.6); b.box(streif, 0.5, 0.1, 2.4, X + s * 9.1, y0 + 1.42, z + k * 9.6 + 4.8) }
      for (const k of [-13, 0, 13]) { const t = stationSign(THREE, l.stations[i].name); (t.material as T.MeshStandardMaterial).emissive.setHex(0xffffff); (t.material as T.MeshStandardMaterial).emissiveMap = (t.material as T.MeshStandardMaterial).map; (t.material as T.MeshStandardMaterial).emissiveIntensity = 0.7; t.position.set(X + s * 9.6, y0 + 3.7, z + k); t.rotation.y = -s * Math.PI / 2; g.add(t) }
    }
  })
  b.build(g); g.visible = false; return g
}
