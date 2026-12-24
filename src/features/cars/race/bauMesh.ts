import type * as T from 'three'
import { MOEBEL } from './moebel'
import { deriveBau, surfaceHeight, wallPieces, type BauDoc, type Element, type Mat, type Moebel, type Piece } from './bau'
import { Batch, setShadow } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
import { crownGeometry, leafMaterial } from './gfx/foliage'

type THREE = typeof T
/** Abstand eines Punkts zum nächsten Wandstück auf Höhe y (m) */
const wallGap = (ps: Piece[], x: number, z: number, y: number): number => {
  let d = 99
  for (const p of ps) { if (p.y0 > y + 1.8 || p.y1 < y + 0.2) continue; const dx = x - p.cx, dz = z - p.cz, u = Math.abs(dx * p.ux + dz * p.uz) - p.hx, v = Math.abs(-dx * p.uz + dz * p.ux) - p.hz; d = Math.min(d, Math.hypot(Math.max(u, 0), Math.max(v, 0))) }
  return d
}
/** Klassenzimmer einrichten: Bänke mit Stühlen rund um jeden Lernplatz (der Platz selbst und die Wege bleiben frei). */
export function furnish(doc: BauDoc): BauDoc {
  const { obbs } = deriveBau(doc), add: Element[] = []
  const put = (art: string, x: number, z: number, y: number, rot: number): void => { const m = MOEBEL[art]; if (m) add.push({ t: 'moebel', art, x, z, y, w: m.w, d: m.d, h: m.h, rot, mat: m.main } as Moebel) }
  for (const e of doc.elemente) {
    if (e.t !== 'lern' || doc.elemente.some((q) => q.t === 'moebel' && Math.hypot(q.x - e.x, q.z - e.z) < 8)) continue
    // Ausrichtung der nächsten Wand übernehmen, damit die Reihen gerade im Raum stehen
    const near = obbs.filter((p) => p.y0 < e.y + 1 && !p.glass).sort((a, b) => Math.hypot(a.cx - e.x, a.cz - e.z) - Math.hypot(b.cx - e.x, b.cz - e.z))[0]
    const ux = near?.ux ?? 1, uz = near?.uz ?? 0, rot = (Math.atan2(uz, ux) * 180) / Math.PI
    for (const u of [-4.2, -1.9, 1.9, 4.2]) for (const v of [-4.4, -2.4, 2.4, 4.4]) {
      const x = e.x + ux * u - uz * v, z = e.z + uz * u + ux * v
      if (wallGap(obbs, x, z, e.y) < 1.5) continue
      put('schulbank', x, z, e.y, rot)
      const sx = x - uz * 0.8, sz = z + ux * 0.8; if (wallGap(obbs, sx, sz, e.y) > 0.9) put('stuhl', sx, sz, e.y, rot + 180)
    }
    // Tafel an der nächsten festen Wand
    if (near && near.hx > 1.6) { const u = Math.max(1.3 - near.hx, Math.min(near.hx - 1.3, (e.x - near.cx) * ux + (e.z - near.cz) * uz)), sd = Math.sign(-(e.x - near.cx) * uz + (e.z - near.cz) * ux) || 1, o = sd * (near.hz + 0.06); put('tafel', near.cx + ux * u - uz * o, near.cz + uz * u + ux * o, MOEBEL.tafel.y ?? 0.9, rot + (sd < 0 ? 180 : 0)) }
  }
  return add.length ? { ...doc, elemente: [...doc.elemente, ...add] } : doc
}

/** Bäume, Bänke und Laternen auf freien Rasenflächen. Liefert auch die Hitboxen dazu. */
function grounds(doc: BauDoc, ps: Piece[]): { trees: Array<[number, number, number]>; lamps: Array<[number, number]>; benches: Array<[number, number, number]>; solid: Piece[] } {
  const { surfaces } = deriveBau(doc), lawn = doc.elemente.find((e) => e.t === 'flaeche' && isGreen(e.mat) && e.y < 1)
  const trees: Array<[number, number, number]> = [], lamps: Array<[number, number]> = [], benches: Array<[number, number, number]> = [], solid: Piece[] = []
  if (!lawn || lawn.t !== 'flaeche') return { trees, lamps, benches, solid }
  const xs = lawn.pts.map((p) => p[0]), zs = lawn.pts.map((p) => p[1]), x0 = Math.min(...xs) + 6, x1 = Math.max(...xs) - 6, z0 = Math.min(...zs) + 6, z1 = Math.max(...zs) - 6
  const paved = surfaces.filter((s) => (s.h ?? 0) > 0.28 || s.kind === 'ramp'), hash = (i: number, k: number) => { const s = Math.sin(i * 127.1 + k * 311.7) * 43758.5453; return s - Math.floor(s) }
  const onPath = (x: number, z: number, r: number) => paved.some((s) => [[0, 0], [r, 0], [-r, 0], [0, r], [0, -r]].some(([a, b]) => surfaceHeight(s, x + a, z + b) > -1)) || doc.elemente.some((e) => e.t === 'flaeche' && e !== lawn && e.y < 1 && Math.max(...e.pts.map((p) => p[0])) > x - r && Math.min(...e.pts.map((p) => p[0])) < x + r && Math.max(...e.pts.map((p) => p[1])) > z - r && Math.min(...e.pts.map((p) => p[1])) < z + r)
  const post = (x: number, z: number, r: number, h: number) => solid.push({ cx: x, cz: z, hx: r, hz: r, ux: 1, uz: 0, y0: 0, y1: h })
  for (let i = 0; i < 260 && trees.length < 70; i++) { const x = x0 + hash(i, 1) * (x1 - x0), z = z0 + hash(i, 2) * (z1 - z0); if (onPath(x, z, 5) || wallGap(ps, x, z, 0) < 7 || trees.some((t) => Math.hypot(t[0] - x, t[1] - z) < 8)) continue; trees.push([x, z, 0.8 + hash(i, 3) * 0.6]); post(x, z, 0.35, 4) }
  // Laternen und Bänke entlang der gepflasterten Flächen
  for (const e of doc.elemente) if (e.t === 'flaeche' && e !== lawn && e.y < 1) {
    const cx = e.pts.reduce((a, p) => a + p[0], 0) / e.pts.length, cz = e.pts.reduce((a, p) => a + p[1], 0) / e.pts.length
    e.pts.forEach((a, i) => { const b = e.pts[(i + 1) % e.pts.length], L = Math.hypot(b[0] - a[0], b[1] - a[1]); for (let s = 9; s < L - 4; s += 18) {
      const px = a[0] + ((b[0] - a[0]) * s) / L, pz = a[1] + ((b[1] - a[1]) * s) / L, d = Math.hypot(cx - px, cz - pz) || 1, x = px + ((cx - px) / d) * 1.2, z = pz + ((cz - pz) / d) * 1.2
      if (wallGap(ps, x, z, 0) < 2.6 || lamps.some((q) => Math.hypot(q[0] - x, q[1] - z) < 14)) continue
      lamps.push([x, z]); post(x, z, 0.12, 5)
      const bx = x + ((b[0] - a[0]) / L) * 3.2, bz = z + ((b[1] - a[1]) / L) * 3.2; if (wallGap(ps, bx, bz, 0) > 2) { benches.push([bx, bz, -Math.atan2(b[1] - a[1], b[0] - a[0])]); solid.push({ cx: bx, cz: bz, hx: 0.95, hz: 0.28, ux: (b[0] - a[0]) / L, uz: (b[1] - a[1]) / L, y0: 0, y1: 0.95 }) }
    } })
  }
  return { trees, lamps, benches, solid }
}
const isGreen = (m: Mat): boolean => { if (m === 'glas') return false; const n = parseInt(m.slice(1), 16), r = n >> 16, g = (n >> 8) & 255, b = n & 255; return g > r * 1.25 && g > b * 1.25 }

/** Baut ein Editor-Dokument fürs Spiel: verputzte und geklinkerte Wände, Glasfassaden mit Pfosten, Fensterrahmen und -bänke, Dachkanten, Geländer, Bäume, Laternen. (Der Editor selbst zeigt weiter die schlichte Vorschau aus bau.ts.) */
export function buildBauReal(THREE: THREE, doc: BauDoc): { group: T.Group; solid: Piece[] } {
  const g = new THREE.Group(), b = new Batch(THREE), cache = new Map<string, T.Material>(); g.name = doc.name
  const std = (key: string, color: number, roughness = 0.8, metalness = 0) => { let m = cache.get(key); if (!m) cache.set(key, (m = new THREE.MeshStandardMaterial({ color, roughness, metalness }))); return m }
  const surf = (key: string, color: number, kind: Parameters<typeof withSurface>[2], o: Parameters<typeof withSurface>[3]) => { let m = cache.get(key); if (!m) cache.set(key, (m = withSurface(THREE, new THREE.MeshStandardMaterial({ color, roughness: 0.9 }), kind, o))); return m }
  const frame = std('rahmen', 0x32373d, 0.35, 0.7), sill = std('bank', 0xb9bcbd, 0.6, 0.1), steel = std('stahl', 0x9aa1a8, 0.3, 0.85)
  const glass = new THREE.MeshPhysicalMaterial({ color: 0xa9c9d4, transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.35, envMapIntensity: 1.6, depthWrite: false, side: THREE.DoubleSide })
  const wallMat = (m: Mat, thick: number): T.Material => {
    const c = parseInt(m.slice(1), 16), r = c >> 16, gr = (c >> 8) & 255, bl = c & 255, lum = (r + gr + bl) / 3
    if (lum < 40) return surf('klinker', 0x6b4a40, 'brick', { bump: 0.02, tint: 0.7, snow: true }) // „Schwarz“ gezeichnete Außenwände: dunkler Klinker
    if (lum > 235) return thick > 0.6 ? surf('putz', 0xe4ded0, 'plaster', { bump: 0.012, tint: 0.45, macro: 0.5 }) : surf('innen', 0xeeebe4, 'plaster', { bump: 0.006, tint: 0.25 })
    if (Math.max(r, gr, bl) - Math.min(r, gr, bl) < 14) return surf('beton', 0x8d8f8e, 'concrete', { bump: 0.02 })
    return surf('w' + m, c, 'plaster', { bump: 0.01, tint: 0.4 })
  }
  const box = (m: T.Material, p: Piece, s0: number, s1: number, y0: number, y1: number, hz: number, off = 0) => { const c = (s0 + s1) / 2; b.box(m, s1 - s0, y1 - y0, hz * 2, p.cx + p.ux * c - p.uz * off, (y0 + y1) / 2, p.cz + p.uz * c + p.ux * off, -Math.atan2(p.uz, p.ux)) }
  const walls: Piece[] = [], led = new THREE.MeshBasicMaterial({ color: 0xfff8e8 })
  for (const e of doc.elemente) {
    if (e.t === 'wand') {
      for (const p of wallPieces(e)) {
        if (!p.pane) walls.push(p)
        if (p.pane) { // Fenster: Scheibe, Rahmen, Kreuz, Fensterbank
          box(glass, p, -p.hx, p.hx, p.y0, p.y1, 0.012); const f = 0.055, z = Math.min(0.09, e.dicke / 2)
          for (const [a, c] of [[-p.hx, -p.hx + f], [p.hx - f, p.hx], [-f / 2, f / 2]]) box(frame, p, a, c, p.y0, p.y1, z)
          for (const [a, c] of [[p.y0, p.y0 + f], [p.y1 - f, p.y1]]) box(frame, p, -p.hx, p.hx, a, c, z)
          box(sill, p, -p.hx - 0.08, p.hx + 0.08, p.y0 - 0.05, p.y0, e.dicke / 2 + 0.09)
        } else if (e.mat === 'glas') { // Glasfassade: Pfosten und Riegel
          box(glass, p, -p.hx, p.hx, p.y0, p.y1, 0.03); const n = Math.max(1, Math.round((p.hx * 2) / 1.8))
          for (let i = 0; i <= n; i++) { const s = -p.hx + (p.hx * 2 * i) / n; box(frame, p, Math.max(-p.hx, s - 0.04), Math.min(p.hx, s + 0.04), p.y0, p.y1, 0.09) }
          const rows = [p.y0, ...(p.y1 - p.y0 > 3 ? [p.y0 + 1.05] : []), p.y1 - 0.1]; for (let y = p.y0 + 3.1; y < p.y1 - 1; y += 1.6) rows.push(y)
          for (const y of rows) box(frame, p, -p.hx, p.hx, y, y + 0.1, 0.1)
        } else {
          box(wallMat(e.mat, e.dicke), p, -p.hx, p.hx, p.y0, p.y1, p.hz)
          if (e.dicke > 0.6 && p.y0 < 0.1 && p.y1 > 1) box(surf('sockel', 0x6f716f, 'concrete', { bump: 0.02 }), p, -p.hx, p.hx, p.y0, p.y0 + 0.55, p.hz + 0.03)
        }
      }
      // Türrahmen
      const L = Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]) || 1, ux = (e.b[0] - e.a[0]) / L, uz = (e.b[1] - e.a[1]) / L
      for (const o of e.auf ?? []) if (o.art === 'tuer') { const p: Piece = { cx: e.a[0] + ux * o.s, cz: e.a[1] + uz * o.s, hx: o.breite / 2, hz: e.dicke / 2, ux, uz, y0: e.y0, y1: e.y0 + Math.min(o.h, e.h) }; for (const [a, c] of [[-p.hx, -p.hx + 0.08], [p.hx - 0.08, p.hx]]) box(frame, p, a, c, p.y0, p.y1, p.hz + 0.03); box(frame, p, -p.hx, p.hx, p.y1 - 0.08, p.y1, p.hz + 0.03) }
    } else if (e.t === 'flaeche') {
      const geo = new THREE.ExtrudeGeometry(new THREE.Shape(e.pts.map(([x, z]) => new THREE.Vector2(x, -z))), { depth: e.dicke, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, e.y, 0)
      const green = isGreen(e.mat), roof = e.y > 2.5
      b.geo(geo, green ? surf(roof ? 'gruendach' : 'rasen', roof ? 0x5d7440 : 0x5f7a3c, 'grass', { bump: 0.05, macro: 1, snow: true }) : roof ? surf('dach', 0x9b9c98, 'concrete', { bump: 0.02, snow: true }) : e.y < 0.25 ? surf('weg', 0x54575a, 'asphalt', { bump: 0.02, macro: 0.7, snow: true }) : surf('hof', 0x9a958b, 'concrete', { bump: 0.03, macro: 0.7, snow: true }))
      const edge = roof ? steel : green ? null : std('bord', 0xb0aea6, 0.9)
      if (edge) e.pts.forEach((a, i) => { const c = e.pts[(i + 1) % e.pts.length], L = Math.hypot(c[0] - a[0], c[1] - a[1]); if (L > 0.2) b.box(edge, L + 0.16, roof ? e.dicke + 0.22 : e.dicke + 0.04, 0.16, (a[0] + c[0]) / 2, e.y + (roof ? e.dicke / 2 + 0.03 : e.dicke / 2), (a[1] + c[1]) / 2, -Math.atan2(c[1] - a[1], c[0] - a[0])) })
    } else if (e.t === 'treppe') {
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz); if (L < 0.1) continue
      const dh = e.y1 - e.y0, n = Math.max(1, Math.ceil(Math.abs(dh) / 0.17)), ang = -Math.atan2(dz, dx), ux = dx / L, uz = dz / L, stone = surf('stufe', 0xa9a8a2, 'concrete', { bump: 0.02 }), nose = std('kante', 0x3a3d40, 0.7)
      for (let k = 0; k < n; k++) { const top = e.y0 + (dh * (k + 1)) / n, c = (L * (k + 0.5)) / n, h = Math.max(0.05, Math.abs(top - e.y0)), y = Math.min(e.y0, top); b.box(stone, L / n, h, e.breite, e.a[0] + ux * c, y + h / 2, e.a[1] + uz * c, ang); b.box(nose, 0.05, 0.02, e.breite, e.a[0] + ux * (c - (L / n) * 0.45), top + 0.008, e.a[1] + uz * (c - (L / n) * 0.45), ang) }
      const sl = Math.atan2(dh, L), len = Math.hypot(L, dh)
      for (const sd of [-1, 1]) { const ox = -uz * sd * (e.breite / 2 - 0.08), oz = ux * sd * (e.breite / 2 - 0.08); for (const y of [0.55, 1.0]) b.box(steel, len, 0.045, 0.045, (e.a[0] + e.b[0]) / 2 + ox, (e.y0 + e.y1) / 2 + y, (e.a[1] + e.b[1]) / 2 + oz, ang, 0, sl); for (let s = 0.1; s <= L; s += 1.5) b.cyl(steel, 0.022, 0.022, 1.0, e.a[0] + ux * s + ox, e.y0 + (dh * s) / L + 0.5, e.a[1] + uz * s + oz, 8) }
    } else if (e.t === 'moebel') {
      const art = MOEBEL[e.art]; if (!art) continue
      const r = (-e.rot * Math.PI) / 180, cs = Math.cos(r), sn = Math.sin(r)
      for (const [cx, cz, sx, sz, y0, y1, c] of art.parts) { const lx = cx * e.w, lz = cz * e.d, col = c ?? e.mat; b.box(col === 'glas' ? glass : std('m' + col, parseInt(col.slice(1), 16), 0.65), sx * e.w, (y1 - y0) * e.h, sz * e.d, e.x + lx * cs + lz * sn, e.y + ((y0 + y1) / 2) * e.h, e.z - lx * sn + lz * cs, r) }
    }
  }
  // Innenräume: Boden unter den Dächern, Deckenleuchten in den Klassenzimmern
  let nf = 0
  for (const e of doc.elemente) {
    if (e.t === 'flaeche' && e.y > 2.5 && e.y < 6 && !isGreen(e.mat)) { const geo = new THREE.ShapeGeometry(new THREE.Shape(e.pts.map(([x, z]) => new THREE.Vector2(x, -z)))); geo.rotateX(-Math.PI / 2); geo.translate(0, 0.262 + nf++ * 0.003, 0); b.geo(geo, surf('linoleum', 0xa39c8c, 'plaster', { bump: 0.002, tint: 0.2, macro: 0.3 })) }
    if (e.t === 'lern') for (const u of [-2.6, 2.6]) for (const v of [-2.4, 2.4]) if (wallGap(walls, e.x + u, e.z + v, e.y) > 1.2) b.box(led, 1.3, 0.05, 0.3, e.x + u, e.y + 4.72, e.z + v)
  }
  // Außenanlagen
  const o = grounds(doc, walls), bark = surf('stamm', 0x5a4633, 'bark', { bump: 0.04 }), wood = std('holz', 0x8a5f38, 0.75), lamp = std('schirm', 0xf4f1e6, 0.4)
  const crownG = crownGeometry(THREE, 26, 11), crownM = [0x6c8234, 0x5d7a30, 0x7f8d3c].map((c) => { const m = leafMaterial(THREE, false); m.color.set(c); return m })
  crownM.forEach((m, k) => { const l = o.trees.filter((_, i) => i % 3 === k); if (!l.length) return; const im = new THREE.InstancedMesh(crownG, m, l.length), q = new THREE.Object3D(); l.forEach(([x, z, s], i) => { q.position.set(x, 4.9 * s + 0.2, z); q.scale.setScalar(2.9 * s); q.rotation.y = x; q.updateMatrix(); im.setMatrixAt(i, q.matrix) }); im.castShadow = true; g.add(im) })
  for (const [x, z, s] of o.trees) b.cyl(bark, 0.26 * s, 0.15 * s, 4.4 * s, x, 2.2 * s + 0.2, z, 9)
  for (const [x, z] of o.lamps) { b.cyl(frame, 0.07, 0.045, 4.6, x, 2.5, z, 10); b.cyl(frame, 0.24, 0.24, 0.05, x, 4.95, z, 18); b.cyl(lamp, 0.15, 0.2, 0.2, x, 4.82, z, 18) }
  for (const [x, z, h] of o.benches) { const cs = Math.cos(h), sn = Math.sin(h), at = (lx: number, lz: number): [number, number] => [x + lx * cs + lz * sn, z - lx * sn + lz * cs]; for (const lz of [-0.14, 0, 0.14]) { const [a, c] = at(0, lz); b.box(wood, 1.8, 0.04, 0.11, a, 0.76, c, h) } for (const y of [0.98, 1.12]) { const [a, c] = at(0, -0.24); b.box(wood, 1.8, 0.1, 0.03, a, y, c, h) } for (const lx of [-0.75, 0.75]) { const [a, c] = at(lx, 0); b.box(frame, 0.05, 0.46, 0.4, a, 0.52, c, h) } }
  b.build(g); setShadow(g)
  return { group: g, solid: o.solid }
}
