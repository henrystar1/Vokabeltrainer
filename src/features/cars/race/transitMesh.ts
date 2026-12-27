import type * as T from 'three'
import { CAR_LEN, CROSSINGS, LINES, PLATFORM, carPose, crossingClosed, lineLen, pointOn, stationSpot, trainAt, type TransitKind, type TransitLine } from './transit'
import { hillH } from './mountains'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T

/** Höhe von Bahnsteig und Wagenboden über dem Gelände */
const DECK = 0.95
const PAINT: Record<TransitKind, { body: number; band: number }> = { rail: { body: 0xb3161c, band: 0xe8e6e0 }, tram: { body: 0xe3b11a, band: 0x24272c }, metro: { body: 0xd8dade, band: 0x1f56a8 } }

/** Querschnitt des Wagenkastens (x, y) von unten rechts über das Dach nach unten links – gewölbt wie bei echten Triebzügen */
const profile = (h: number): Array<[number, number]> => [[1.34, 0.32], [1.43, 0.55], [1.45, 1.15], [1.42, h - 1.0], [1.3, h - 0.45], [0.98, h - 0.14], [0.5, h], [-0.5, h], [-0.98, h - 0.14], [-1.3, h - 0.45], [-1.42, h - 1.0], [-1.45, 1.15], [-1.43, 0.55], [-1.34, 0.32]]

/** Ein Wagen (Mitte im Ursprung, Fahrtrichtung +z, y = 0 am Gleis). front = Triebkopf mit Führerstand */
function carModel(THREE: THREE, kind: TransitKind, front: boolean): T.Group {
  const g = new THREE.Group(), b = new Batch(THREE), H = kind === 'tram' ? 3.75 : 4.1, L = CAR_LEN, c = PAINT[kind]
  const paint = new THREE.MeshPhysicalMaterial({ color: c.body, roughness: 0.35, metalness: 0.2, clearcoat: 0.6, clearcoatRoughness: 0.2, side: THREE.DoubleSide }), band = new THREE.MeshStandardMaterial({ color: c.band, roughness: 0.5 })
  const glass = new THREE.MeshStandardMaterial({ color: 0x11161c, roughness: 0.06, metalness: 0.85 }), dark = new THREE.MeshStandardMaterial({ color: 0x1b1d20, roughness: 0.85 }), steel = new THREE.MeshStandardMaterial({ color: 0x84888c, roughness: 0.35, metalness: 0.9 })
  const lamp = new THREE.MeshBasicMaterial({ color: 0xfff4d6 }), tail = new THREE.MeshBasicMaterial({ color: 0xd01818 }), roofM = new THREE.MeshStandardMaterial({ color: 0x6b6f73, roughness: 0.7 })
  // Kasten: Querschnitt entlang z, vorn läuft er schräg zu
  const pr = profile(H), zs: Array<[number, number, number]> = front ? [[-L / 2, 1, 1], [L / 2 - 2.6, 1, 1], [L / 2 - 1.1, 0.97, 0.93], [L / 2 - 0.25, 0.86, 0.66], [L / 2, 0.76, 0.46]] : [[-L / 2, 1, 1], [L / 2, 1, 1]]
  const pos: number[] = [], idx: number[] = [], n = pr.length
  for (const [z, sx, sy] of zs) for (const [x, y] of pr) pos.push(x * sx, 0.32 + (y - 0.32) * sy, z)
  for (let k = 0; k < zs.length - 1; k++) for (let i = 0; i < n - 1; i++) { const a = k * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
  for (const k of [0, zs.length - 1]) for (let i = 1; i < n - 1; i++) idx.push(k * n, k * n + i, k * n + i + 1)
  const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); sg.setIndex(idx); const sh = sg.toNonIndexed(); sh.computeVertexNormals(); b.geo(sh, paint)
  const wl = L - (front ? 4 : 1.4), wz = front ? -1.3 : 0
  for (const s of [-1, 1]) {
    b.box(glass, 0.05, 1.0, wl, s * 1.43, H - 1.55, wz); b.box(band, 0.05, 0.22, L - (front ? 3 : 0.1), s * 1.45, 1.28, front ? -1.4 : 0)
    for (let z = -wl / 2 + wz; z <= wl / 2 + wz + 0.01; z += wl / 7) b.box(paint, 0.07, 1.02, 0.16, s * 1.43, H - 1.55, z)
    // Doppeltüren mit Fenstern und Trittstufe
    for (const dz of front ? [-3.6, 1.6] : [-4, 0, 4]) { b.box(band, 0.07, 2.15, 1.5, s * 1.445, DECK + 1.05, dz); b.box(glass, 0.09, 1.05, 0.56, s * 1.45, DECK + 1.45, dz - 0.36); b.box(glass, 0.09, 1.05, 0.56, s * 1.45, DECK + 1.45, dz + 0.36); b.box(dark, 0.08, 2.15, 0.04, s * 1.452, DECK + 1.05, dz); b.box(steel, 0.3, 0.05, 1.5, s * 1.55, DECK - 0.06, dz) }
  }
  // Dachaufbauten, Drehgestelle mit Rädern
  b.box(roofM, 1.7, 0.3, 3.4, 0, H + 0.12, -2.6); b.box(roofM, 1.5, 0.24, 2.2, 0, H + 0.1, 2.2)
  if (front && kind !== 'metro') { b.box(steel, 1.5, 0.06, 0.08, 0, H + 1.15, -4.6); for (const s of [-1, 1]) { b.box(dark, 0.05, 0.05, 1.5, s * 0.5, H + 0.42, -5.1, 0, -0.45); b.box(dark, 0.05, 0.05, 1.3, s * 0.45, H + 0.88, -5.0, 0, 0.55) } }
  b.box(dark, 2.3, 0.35, L - 6.4, 0, 0.42, 0)
  for (const z of [-L * 0.32, L * 0.32]) { b.box(dark, 2.0, 0.36, 2.7, 0, 0.5, z); for (const dz of [-0.85, 0.85]) { b.cyl(steel, 0.42, 0.42, 1.62, 0, 0.42, z + dz, 18, 0, Math.PI / 2); b.cyl(dark, 0.08, 0.08, 2.1, 0, 0.42, z + dz, 8, 0, Math.PI / 2) } }
  if (front) {
    b.box(glass, 1.85, 0.95, 0.08, 0, H - 1.62, L / 2 - 0.62, 0, -0.78); b.box(dark, 1.7, 0.3, 0.5, 0, 0.48, L / 2 - 0.2)
    for (const s of [-1, 1]) { b.box(lamp, 0.3, 0.16, 0.08, s * 0.74, 1.18, L / 2 - 0.08); b.box(tail, 0.16, 0.1, 0.08, s * 0.98, 1.18, L / 2 - 0.12) }
    b.box(lamp, 1.1, 0.2, 0.06, 0, H - 0.72, L / 2 - 1.28, 0, -0.75)
  } else b.box(dark, 2.0, 2.6, 0.7, 0, 1.95, L / 2 + 0.35)
  b.build(g); return g
}

/** Gleise mit Schotter und Schwellen, Bahnsteige, Bahnübergänge und Züge. Die Züge werden pro Bild nach der Uhr positioniert. */
export function buildTransit(THREE: THREE, scene: T.Scene): { tick: (ms: number) => void; dispose: () => void } {
  const root = new THREE.Group(); scene.add(root)
  const ballast = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x5e5952, roughness: 1 }), 'rock', { scale: 2.2, bump: 0.06, tint: 0.9 })
  const steel = new THREE.MeshStandardMaterial({ color: 0x8b8f93, metalness: 0.85, roughness: 0.32 }), sleeper = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x77726a, roughness: 1 }), 'concrete', { scale: 2 })
  const plat = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0xa09d96, roughness: 0.95 }), 'concrete', { scale: 3, bump: 0.02, snow: true }), edge = new THREE.MeshStandardMaterial({ color: 0xe6e2d5, roughness: 0.8 })
  const roofM = new THREE.MeshStandardMaterial({ color: 0x3a4046, roughness: 0.6, metalness: 0.4 }), pole = new THREE.MeshStandardMaterial({ color: 0x565d63, metalness: 0.7, roughness: 0.5 }), glass = new THREE.MeshStandardMaterial({ color: 0xa8c4d0, transparent: true, opacity: 0.35, roughness: 0.05, metalness: 0.2 }), blue = new THREE.MeshStandardMaterial({ color: 0x1d4ea0, roughness: 0.5 })
  const trains: Array<{ l: TransitLine; k: number; cars: T.Group[] }> = []
  /** Band entlang der Strecke: Querschnitt [seitlich, Höhe] */
  const ribbon = (l: TransitLine, sect: Array<[number, number]>, mat: T.Material) => {
    const L = lineLen(l), pos: number[] = [], idx: number[] = [], n = sect.length
    let i = 0
    for (let d = -20; d <= L + 20.01; d += 5, i++) { const p = pointOn(l, d), y = hillH(p.x, p.z); for (const [w, h] of sect) pos.push(p.x - p.ez * w, y + h, p.z + p.ex * w); if (i) for (let k = 0; k < n - 1; k++) { const a = (i - 1) * n + k; idx.push(a, a + 1, a + n, a + 1, a + n + 1, a + n) } }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); const m = new THREE.Mesh(g, mat); m.receiveShadow = true; root.add(m)
  }
  for (const l of LINES) {
    const L = lineLen(l), b = new Batch(THREE)
    if (l.lift >= 0) {
      ballast.side = THREE.DoubleSide; steel.side = THREE.DoubleSide
      ribbon(l, [[2.5, 0.02], [1.75, 0.3], [-1.75, 0.3], [-2.5, 0.02]], ballast)
      for (const s of [-0.75, 0.75]) ribbon(l, [[s + 0.045, 0.32], [s + 0.045, 0.5], [s - 0.045, 0.5], [s - 0.045, 0.32]], steel)
      const n = Math.floor(L / 0.9), im = new THREE.InstancedMesh(new THREE.BoxGeometry(2.4, 0.14, 0.26), sleeper, n), o = new THREE.Object3D(); im.userData.kachel = true; im.userData.near = 420
      for (let i = 0; i < n; i++) { const p = pointOn(l, i * 0.9); o.position.set(p.x, hillH(p.x, p.z) + 0.33, p.z); o.rotation.y = Math.atan2(p.ex, p.ez); o.updateMatrix(); im.setMatrixAt(i, o.matrix) }
      im.computeBoundingSphere(); im.receiveShadow = true; root.add(im)
      // Fahrleitung: Masten mit Ausleger und Draht
      for (let d = 12; d < L; d += 45) { const p = pointOn(l, d), y = hillH(p.x, p.z), a = Math.atan2(p.ex, p.ez), s = -Math.sign(l.side); b.cyl(pole, 0.14, 0.1, 6.6, p.x - p.ez * 3.2 * s, y + 3.3, p.z + p.ex * 3.2 * s, 8); b.box(pole, 3.5, 0.08, 0.08, p.x - p.ez * 1.6 * s, y + 6.2, p.z + p.ex * 1.6 * s, a) }
      ribbon(l, [[0.02, 5.72], [-0.02, 5.72], [-0.02, 5.75]], pole)
    }
    l.stations.forEach((st, i) => {
      const p = stationSpot(l, i), gy = hillH(p.x, p.z), sg = Math.sign(l.side), at = (al: number, la: number): [number, number] => [p.x + Math.sin(p.h) * al - Math.cos(p.h) * la * sg, p.z + Math.cos(p.h) * al + Math.sin(p.h) * la * sg]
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
      } else {
        // U-Bahn: Glas-Eingang mit Treppenabgang und „U“-Würfel
        b.box(plat, 4.4, 0.25, 6.4, p.x, gy + 0.12, p.z, p.h); b.box(roofM, 4.2, 0.16, 6.2, p.x, gy + 3.1, p.z, p.h)
        for (const [al, la] of [[-2.9, -1.9], [2.9, -1.9], [-2.9, 1.9], [2.9, 1.9]]) { const [x, z] = at(al, la); b.box(pole, 0.14, 3, 0.14, x, gy + 1.6, z, p.h) }
        for (const la of [-1.9, 1.9]) { const [x, z] = at(0, la); b.box(glass, 0.05, 2.4, 5.6, x, gy + 1.5, z, p.h) }
        for (let k = 0; k < 6; k++) { const [x, z] = at(-1.6 + k * 0.6, 0); b.box(roofM, 3, 0.05, 0.55, x, gy + 0.27 - k * 0.001, z, p.h) }
        const u = stationSign(THREE, 'U'); u.scale.set(0.36, 1.35, 1); u.position.set(p.x, gy + 4.1, p.z); u.rotation.y = p.h + Math.PI / 2; root.add(u); b.cyl(pole, 0.06, 0.06, 1, p.x, gy + 3.5, p.z)
      }
    })
    b.build(root)
    for (let k = 0; k < l.trains; k++) {
      const cars: T.Group[] = []
      for (let j = 0; j < l.cars; j++) { const c = carModel(THREE, l.kind, j === 0 || j === l.cars - 1); root.add(c); cars.push(c) }
      trains.push({ l, k, cars })
    }
  }
  // Bahnübergänge: Bohlen im Gleis, Andreaskreuz mit Blinklicht, Schranken
  const red = new THREE.MeshStandardMaterial({ color: 0xb81d1d, roughness: 0.6 }), white = new THREE.MeshStandardMaterial({ color: 0xe4e2dc, roughness: 0.6 }), blinkM = new THREE.MeshBasicMaterial({ color: 0x2a0808 })
  const bars: Array<{ c: typeof CROSSINGS[number]; g: T.Group }> = []
  for (const c of CROSSINGS) {
    const b = new Batch(THREE), gy = hillH(c.x, c.z)
    b.box(plat, 17, 0.2, 5.2, c.x, gy + 0.4, c.z); for (const s of [-1, 1]) b.box(plat, 17, 0.16, 3.4, c.x, gy + 0.24, c.z + s * 4, 0, s * 0.12)
    for (const s of [-1, 1]) {
      const px = c.x - s * 9.4, pz = c.z + s * 6
      b.cyl(pole, 0.09, 0.09, 3.6, px, gy + 1.8, pz); for (const r of [-0.8, 0.8]) b.box(white, 1.5, 0.2, 0.05, px, gy + 3.3, pz + s * 0.1, 0, 0, r); b.box(blinkM, 0.35, 0.35, 0.12, px, gy + 2.5, pz + s * 0.1)
      const g = new THREE.Group(); g.position.set(px + s * 0.4, gy + 1.05, pz); g.rotation.order = 'YXZ'; g.rotation.y = s > 0 ? 0 : Math.PI; root.add(g)
      const q = new Batch(THREE); for (let k = 0; k < 9; k++) q.box(k % 2 ? white : red, 1, 0.12, 0.08, 0.5 + k, 0, 0); q.build(g); bars.push({ c, g })
    }
    b.build(root)
  }
  root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && !(m.material as T.Material).transparent) m.castShadow = true })
  const tick = (ms: number) => {
    for (const t of trains) {
      const st = trainAt(t.l, t.k, ms)
      t.cars.forEach((m, j) => { const c = carPose(t.l, st, j); m.position.set(c.x, c.y - DECK + 0.08, c.z); m.rotation.y = c.h + (j === t.cars.length - 1 && j > 0 ? Math.PI : 0) })
    }
    let on = false
    for (const q of bars) { const k = crossingClosed(q.c, ms); on ||= k > 0.05; q.g.rotation.z = (1 - k) * 1.45 }
    blinkM.color.setHex(on && Math.floor(ms / 450) % 2 ? 0xff2a1a : 0x2a0808)
  }
  return { tick, dispose: () => { scene.remove(root) } }
}

function stationSign(THREE: THREE, text: string): T.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = 96
  const g = c.getContext('2d')!; g.fillStyle = '#17448f'; g.fillRect(0, 0, 512, 96); g.strokeStyle = '#fff'; g.lineWidth = 5; g.strokeRect(6, 6, 500, 84); g.fillStyle = '#fff'; g.font = 'bold 54px sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(text, 256, 51)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(4.6, 0.86), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, side: THREE.DoubleSide }))
}
