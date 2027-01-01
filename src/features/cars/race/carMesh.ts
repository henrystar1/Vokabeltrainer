import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { auflage, cabRing, cockpit, hull, kasten, linie, querschnitt, scheibe, section, stufe, taster, type CarShape } from './karosserie'
export { cabRing, hull, section, type CarShape }

type THREE = typeof import('three')

interface Kit { body: T.BufferGeometry; glass: T.BufferGeometry | null; roof: T.BufferGeometry | null; trim: T.BufferGeometry; /** glänzend schwarze Teile, Farbe je Ecke */ gloss: T.BufferGeometry; light: T.BufferGeometry; tail: T.BufferGeometry; chrome: T.BufferGeometry; tyre: T.BufferGeometry; rimG: T.BufferGeometry; /** Dach ohne Säulen; Chromteile wahlweise ohne den linken Türgriff */ cap: T.BufferGeometry | null; chromeOf: (cut: boolean) => T.BufferGeometry }
const kits = new Map<string, Kit>()
/** Säulen [Winkel, halbe Breite]: 0 = rechts, 0,25 = vorn, 0,5 = links, 0,75 = hinten. Vorn schlank, hinten breit; die mittleren sind schwarz (gloss) */
export const saeulen = (s: CarShape): Array<[number, number]> => { const b = s.box ? 0.012 : s.rakeR > 1.1 ? 0.03 : 0.022; return [[0.155, 0.011], [0.345, 0.011], [0.655, b], [0.845, b]] }
function loft(THREE: THREE, rings: Array<Array<[number, number, number]>>, cap: boolean): T.BufferGeometry {
  const n = rings[0].length, pos: number[] = [], idx: number[] = []
  for (const r of rings) for (const p of r) pos.push(...p)
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n) }
  if (cap) { const r = rings[rings.length - 1], c = pos.length / 3, o = (rings.length - 1) * n; pos.push(r.reduce((a, p) => a + p[0], 0) / n, r[0][1] + 0.03, r.reduce((a, p) => a + p[2], 0) / n); for (let i = 0; i < n; i++) idx.push(o + i, c, o + ((i + 1) % n)) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** Säulen: schmale lackierte Streifen über dem Glas bei den Winkeln `at` (Bruchteil des Umlaufs, halbe Breite) */
export function pillars(THREE: THREE, s: CarShape, at: ReadonlyArray<readonly [number, number]>, grow = 0.012): T.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], lv = [0, 0.25, 0.5, 0.75, 0.9]
  for (const [f, w] of at) {
    const b = pos.length / 3
    for (const t of lv) { const r = cabRing(s, t, grow), n = r.length, at2 = (q: number) => { const i = ((q % 1) + 1) % 1 * n, a = r[Math.floor(i) % n], c = r[(Math.floor(i) + 1) % n], k = i - Math.floor(i); return [a[0] + (c[0] - a[0]) * k, a[1], a[2] + (c[2] - a[2]) * k] }; pos.push(...at2(f - w), ...at2(f + w)) }
    for (let k = 0; k < lv.length - 1; k++) { const a = b + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}


/** Form mit Farbe je Ecke (für Teile aus mehreren Farben in einem Zeichenaufruf) */
function farbig(THREE: THREE, l: Array<[T.BufferGeometry, number]>): T.BufferGeometry {
  const pos: number[] = [], nor: number[] = [], col: number[] = [], idx: number[] = [], c = new THREE.Color()
  for (const [g, f] of l) { const b = pos.length / 3, p = g.attributes.position, n = g.attributes.normal; c.set(f); for (let i = 0; i < p.count; i++) { pos.push(p.getX(i), p.getY(i), p.getZ(i)); nor.push(n.getX(i), n.getY(i), n.getZ(i)); col.push(c.r, c.g, c.b) } if (g.index) for (let i = 0; i < g.index.count; i++) idx.push(b + g.index.getX(i)); else for (let i = 0; i < p.count; i++) idx.push(b + i) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3)); g.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); g.setIndex(idx); return g
}
function wheelGeo(THREE: THREE, r: number, w: number, kind: CarShape['rim']): { tyre: T.BufferGeometry; rimG: T.BufferGeometry } {
  const M = new THREE.MeshBasicMaterial(), one = (f: (b: Batch) => void) => { const g = new THREE.Group(), b = new Batch(THREE); f(b); return b.build(g)[0].geometry }
  const ri = r * (kind === 'truck' ? 0.66 : kind === 'classic' ? 0.64 : 0.745), hw = w / 2, SL = 0x9da2a8, DU = 0x23262a
  const lathe = (p: Array<[number, number]>, seg = stufe.grob ? 12 : 32) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), seg).rotateZ(-Math.PI / 2)
  const d = r - ri, tyre = one((b) => {
    b.geo(lathe([[ri - 0.004, -hw * 0.8], [ri + d * 0.12, -hw * 0.95], [ri + d * 0.5, -hw], [ri + d * 0.82, -hw * 0.95], [r - 0.004, -hw * 0.8], [r, -hw * 0.66], [r, hw * 0.66], [r - 0.004, hw * 0.8], [ri + d * 0.82, hw * 0.95], [ri + d * 0.5, hw], [ri + d * 0.12, hw * 0.95], [ri - 0.004, hw * 0.8]]), M)
    if (kind === 'truck' && !stufe.grob) for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; for (const s of [-1, 1]) b.box(M, hw * 0.66, 0.014, r * 0.1, s * hw * 0.42, Math.cos(a) * (r + 0.002), Math.sin(a) * (r + 0.002), 0, a) }
  })
  // Felge: Horn, tiefes Bett, geschwungene Speichen, Nabe, Radmuttern; dahinter Bremsscheibe. Beide Seiten gleich, damit jedes Rad überall passt.
  const t: Array<[T.BufferGeometry, number]> = [[lathe([[ri * 0.93, hw * 0.5], [ri * 0.955, hw * 0.82], [ri, hw * 0.86], [ri + 0.006, hw * 0.8], [ri + 0.006, -hw * 0.8], [ri, -hw * 0.86], [ri * 0.955, -hw * 0.82], [ri * 0.93, -hw * 0.5]]), SL], [lathe([[ri * 0.925, hw * 0.52], [ri * 0.9, hw * 0.1], [ri * 0.9, -hw * 0.1], [ri * 0.925, -hw * 0.52]].reverse() as Array<[number, number]>), DU]]
  const ds = new THREE.CylinderGeometry(ri * 0.72, ri * 0.72, 0.03, 20).rotateZ(Math.PI / 2); t.push([ds, 0x6c7075], [new THREE.CylinderGeometry(ri * 0.9, ri * 0.9, 0.012, 20).rotateZ(Math.PI / 2), 0x0c0d0f])
  /** Speiche: schmal außen, breit innen, zur Nabe hin nach innen gewölbt; Keil mit schrägen Flanken */
  const speiche = (s: number, a: number, br0: number, br1: number, dreh: number, tief: number): T.BufferGeometry => {
    const N = stufe.grob ? 1 : 5, pos: number[] = [], idx: number[] = []
    for (let i = 0; i <= N; i++) { const q = i / N, rr = ri * (0.14 + 0.82 * q), b = br0 + (br1 - br0) * q ** 0.7, x = s * hw * (0.78 - tief * (1 - q) ** 1.6), aa = a + dreh * q, c = Math.cos(aa), z = Math.sin(aa); for (const [e, x2] of [[-1, x - s * 0.03], [-0.55, x], [0.55, x], [1, x - s * 0.03]] as const) pos.push(x2, c * rr - z * b * e, z * rr + c * b * e) }
    for (let i = 0; i < N; i++) for (let k = 0; k < 3; k++) { const p = i * 4 + k, q = p + 4; if (s > 0) idx.push(p, q, p + 1, p + 1, q, q + 1); else idx.push(p, p + 1, q, p + 1, q + 1, q) }
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); const h = g.toNonIndexed(); h.computeVertexNormals(); return h
  }
  // nur die Außenseite (+x); das rechte Rad trägt dieselbe Felge umgedreht
  for (const s of [1]) {
    if (kind === 'classic') { // Stahlfelge mit Chromkappe
      t.push([lathe((s > 0 ? [[0.001, hw * 0.74], [ri * 0.3, hw * 0.7], [ri * 0.52, hw * 0.55], [ri * 0.72, hw * 0.66], [ri * 0.94, hw * 0.5]] : [[ri * 0.94, -hw * 0.5], [ri * 0.72, -hw * 0.66], [ri * 0.52, -hw * 0.55], [ri * 0.3, -hw * 0.7], [0.001, -hw * 0.74]]) as Array<[number, number]>), SL]); for (let i = 0; i < 10; i++) { const a = (i / 10) * Math.PI * 2; t.push([new THREE.CircleGeometry(ri * 0.06, 10).rotateY((s * Math.PI) / 2).translate(s * hw * 0.625, Math.cos(a) * ri * 0.63, Math.sin(a) * ri * 0.63), DU]) }
    } else {
      const n = kind === 'truck' ? 6 : 5; for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; if (kind === 'truck') t.push([speiche(s, a, ri * 0.13, ri * 0.15, 0, 0.3), SL]); else for (const e of [-1, 1]) t.push([speiche(s, a + e * 0.13, ri * 0.075, ri * 0.05, e * 0.1, 0.42), SL]) }
      if (!stufe.grob) for (let i = 0; i < 5; i++) { const a = (i / 5) * Math.PI * 2 + 0.3; t.push([new THREE.CylinderGeometry(0.011, 0.011, 0.02, 6).rotateZ(Math.PI / 2).translate(s * hw * 0.44, Math.cos(a) * ri * 0.165, Math.sin(a) * ri * 0.165), DU]) }
    }
    t.push([new THREE.CylinderGeometry(ri * 0.2, ri * 0.2, 0.03, 20).rotateZ(Math.PI / 2).translate(s * hw * 0.37, 0, 0), SL], [new THREE.CylinderGeometry(ri * 0.1, ri * 0.12, 0.035, 16).rotateZ((-s * Math.PI) / 2).translate(s * hw * (kind === 'classic' ? 0.72 : 0.46), 0, 0), kind === 'classic' ? 0xd5d9dd : DU])
  }
  return { tyre, rimG: farbig(THREE, t) }
}

function makeKit(THREE: THREE, s: CarShape): Kit {
  const M = new THREE.MeshBasicMaterial(), h = s.len / 2, tmp = new THREE.Group(), body = hull(THREE, s)
  const one = (f: (b: Batch) => void): T.BufferGeometry => { const b = new Batch(THREE); b.box(M, 0.001, 0.001, 0.001, 0, s.floor + 0.1, 0); f(b); return b.build(tmp)[0].geometry }
  const vorn = taster(body, 'vorn'), hint = taster(body, 'hinten'), seit = taster(body, 'links'), ob = taster(body, 'oben')
  const F = section(s, h * 0.95), B = section(s, -h * 0.95), fw = F.w * 0.985, bw = B.w * 0.985, fy = (q: number) => F.bot + (F.top - F.bot) * q, by = (q: number) => B.bot + (B.top - B.bot) * q, mid = section(s, 0), R = kasten(s), vf = s.front ?? 'limo', hk = s.heck ?? 'block', renn = vf === 'sport' || vf === 'hyper'
  const GL: Array<[T.BufferGeometry, number]> = [], SW = 0x0b0c0e, spiegel = (g: T.BufferGeometry): T.BufferGeometry => { const o = g.clone(), p = o.attributes.position, n = o.attributes.normal; for (let i = 0; i < p.count; i++) { p.setX(i, -p.getX(i)); n.setX(i, -n.getX(i)) } const ix = o.index; if (ix) for (let i = 0; i < ix.count; i += 3) { const a = ix.getX(i + 1); ix.setX(i + 1, ix.getX(i + 2)); ix.setX(i + 2, a) } return o }
  const zwei = (b: Batch, g: T.BufferGeometry) => { b.geo(g, M); b.geo(spiegel(g), M) }, zweiG = (g: T.BufferGeometry, c: number) => { GL.push([g, c], [spiegel(g), c]) }
  /** Viereck auf Front oder Heck: innen x0 … außen x1, Höhen oben/unten innen und außen; `bauch` wölbt die Oberkante */
  const feld = (t: ReturnType<typeof taster>, x0: number, x1: number, o0: number, o1: number, u0: number, u1: number, ab = 0.006, bauch = 0, n = 12, m = 3) => auflage(THREE, t, n, m, (u, v) => { const x = x0 + (x1 - x0) * u, o = o0 + (o1 - o0) * u + Math.sin(u * Math.PI) * bauch, q = u0 + (u1 - u0) * u; return [x, q + (o - q) * v] }, ab)
  const trim = one((b) => {
    // Radhäuser: dunkler Kasten hinter dem Ausschnitt
    for (const z of [s.axF, s.axR]) { const q = section(s, z), a = Math.asin(Math.max(-0.6, Math.min(0.9, (q.bot - s.wheelR) / R))), r = R * 0.992, l = Math.min(0.42, q.w * 0.5), n = 18, pos: number[] = [], idx: number[] = []; if (s.spur) continue; for (let i = 0; i <= n; i++) { const w = a + ((Math.PI - 2 * a) * i) / n, L0 = querschnitt(s, z + Math.cos(w) * r)[0], y = Math.min(L0[1], s.wheelR + Math.sin(w) * r); pos.push(L0[0] - 0.004, y, z + Math.cos(w) * r, q.w - l, y, z + Math.cos(w) * r) } const c = pos.length / 3; pos.push(q.w - l, s.wheelR, z); for (let i = 0; i < n; i++) { const k = i * 2; idx.push(k, k + 2, k + 1, k + 1, k + 2, k + 3, k + 1, k + 3, c) }
      const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex([...idx, ...idx.flatMap((_, i) => (i % 3 ? [] : [idx[i], idx[i + 2], idx[i + 1]]))]); const e = g.toNonIndexed(); e.computeVertexNormals(); e.setIndex(Array.from({ length: e.attributes.position.count }, (_, i) => i)); b.geo(e, M); b.geo(spiegel(e), M) }
    if (!s.spur) { // Schweller, Unterboden
      for (const sx of [1, -1]) b.box(M, 0.05, 0.07, s.axF - s.axR - R * 1.985, sx * mid.w * 0.94, mid.bot + 0.012, (s.axF + s.axR) / 2)
      b.box(M, s.wid * 0.7, 0.06, s.len * 0.86, 0, s.floor + 0.01, 0) } else b.box(M, s.wid * 0.6, 0.25, s.len * 0.8, 0, s.floor - 0.1, 0)
    // Fugen: Türen, Haube, Kofferraum, Stoßstangen
    if (!s.box) {
      const H = mid.top - mid.bot, vz = Math.min(s.axF - s.wheelR * 1.25, s.cabZ + s.cabLen * (s.cabLen > 2.6 ? 0.34 : 0.36)), vier = s.cabLen > 2.6 && !renn && vf !== 'muscle' && !s.open, hz = vier ? s.cabZ - 0.1 : Math.max(vz - 1.25, s.cabZ - s.cabLen * 0.24), y0 = mid.bot + H * 0.13, y1 = mid.top - H * 0.04
      const tuer = (a: number, c: number) => zwei(b, linie(THREE, seit, [[a + 0.03, y1], [a, y1 - H * 0.3], [a - 0.02, y0 + 0.06], [a - 0.07, y0], [c + 0.05, y0], [c + 0.01, y0 + 0.05], [c, y1]], 0.009, 0.003)); tuer(vz, hz); if (vier) { const e = Math.max(hz - 0.95, s.axR + R + 0.04); zwei(b, linie(THREE, seit, [[hz, y0], [e + 0.06, y0], [e + 0.01, y0 + 0.06], [e, y1 - H * 0.25], [e - 0.05, y1]], 0.009, 0.003)) }
      const zc = s.cabZ + s.cabLen / 2 - 0.02, zv = h * 0.9, qw = section(s, h * 0.8).w; zwei(b, linie(THREE, ob, [[0, zv + 0.02], [qw * 0.55, zv], [qw * 0.8, zv - 0.1], [mid.w * 0.83, zc + 0.12]], 0.009, 0.003)); if (!renn && !s.bett && s.rakeR > 0.55) zwei(b, linie(THREE, ob, [[bw * 0.8, s.cabZ - s.cabLen / 2 + 0.12], [bw * 0.8, -h * 0.93], [0, -h * 0.965]], 0.009, 0.003))
      if (!s.spur && !renn) zwei(b, linie(THREE, seit, [[s.axF + R + 0.01, F.bot + (F.top - F.bot) * 0.55], [h - 0.22, F.bot + (F.top - F.bot) * 0.6]], 0.008, 0.003)); if (!renn && vf !== 'muscle' && !s.spur) b.geo(scheibe(THREE, seit, s.axR + 0.08, mid.bot + H * 0.74, 0.07, 0.003, 0.062), M)
    } else { for (const z of [s.cabZ + s.cabLen * 0.36, s.cabZ + s.cabLen * 0.36 - 1.05]) if (Math.abs(z - s.axF) > R + 0.03 && Math.abs(z - s.axR) > R + 0.03) for (const sx of [1, -1]) b.box(M, 0.012, (mid.top - mid.bot) * 0.84, 0.014, sx * mid.w, (mid.top + mid.bot) / 2, z) }
    // Lufteinlässe vorn
    const gitter = (x: number, o: number, u: number, e = 0.85) => b.geo(auflage(THREE, vorn, 16, 4, (p, v) => { const k = (p - 0.5) * 2; return [k * x * (e + (1 - e) * v), fy(u) + (fy(o) - fy(u)) * v] }, 0.004), M)
    if (vf === 'limo' || vf === 'klein') { gitter(fw * (vf === 'klein' ? 0.42 : 0.36), vf === 'klein' ? 0.62 : 0.7, vf === 'klein' ? 0.53 : 0.4, 0.8); gitter(fw * 0.62, 0.26, 0.08, 1.05); zwei(b, feld(vorn, fw * 0.7, fw * 0.92, fy(0.3), fy(0.34), fy(0.1), fy(0.12), 0.009)) }
    if (vf === 'suv') { gitter(fw * 0.5, 0.8, 0.44, 0.92); gitter(fw * 0.78, 0.26, 0.04, 1) }
    if (vf === 'muscle') { gitter(fw * 0.9, 0.84, 0.54, 1); gitter(fw * 0.6, 0.3, 0.08, 1.05) }
    if (renn) { gitter(fw * (vf === 'hyper' ? 0.44 : 0.52), 0.42, 0.06, vf === 'hyper' ? 0.7 : 1.1); zwei(b, feld(vorn, fw * 0.56, fw * 0.93, fy(0.46), fy(0.56), fy(0.06), fy(0.1), 0.011)) }
    if (vf === 'retro') gitter(fw * 0.52, 0.72, 0.4, 0.95)
    // Heckschürze, Kennzeichenmulde
    b.geo(auflage(THREE, hint, 18, 3, (p, v) => [(p - 0.5) * 2 * bw * 0.86, by(0) + (by(renn ? 0.34 : 0.2) - by(0)) * v], 0.005), M); if (!s.box) b.geo(auflage(THREE, hint, 8, 3, (p, v) => [(p - 0.5) * 0.6, by(0.15) + (by(renn ? 0.4 : 0.42) + 0.17 - by(0.15)) * v], 0.004), M)
    if (renn) for (let i = 0; i < 5; i++) b.box(M, 0.02, 0.13, 0.34, (i - 2) * bw * 0.26, B.bot + 0.04, -h + 0.16, 0, -0.25)
    if (s.bett) { const [z0, z1] = s.bett, w = mid.w * 0.84, t = section(s, (z0 + z1) / 2).top + 0.02, bo = s.wheelR * 2 + 0.02, l = z1 - z0, m = (z0 + z1) / 2; b.box(M, w * 2, 0.03, l, 0, bo, m); for (const sx of [1, -1]) { b.box(M, 0.03, t - bo, l, sx * w, (t + bo) / 2, m); b.box(M, 0.07, 0.03, l + 0.06, sx * (w + 0.02), t, m) } for (const z of [z0, z1]) { b.box(M, w * 2, t - bo, 0.03, 0, (t + bo) / 2, z); b.box(M, w * 2, 0.03, 0.06, 0, t, z) } for (let i = 0; i < 9; i++) b.box(M, 0.06, 0.015, l, -w + 0.15 + i * ((w * 2 - 0.3) / 8), bo + 0.02, m) }
    if (s.open) { const [z0, z1] = cockpit(s), w = mid.w * 0.82, l = z1 - z0, m = (z0 + z1) / 2, t = s.belt + 0.005, bo = s.floor + 0.05; b.box(M, w * 2, 0.03, l, 0, bo, m); for (const sx of [1, -1]) b.box(M, 0.04, t - bo, l, sx * w, (t + bo) / 2, m); b.box(M, w * 2, t - bo, 0.05, 0, (t + bo) / 2, z0); b.box(M, w * 2, t - bo, 0.05, 0, (t + bo) / 2, z1); b.box(M, w * 1.96, 0.2, 0.34, 0, t - 0.09, z1 - 0.2, 0, 0.15); b.box(M, 0.2, 0.24, l * 0.8, 0, bo + 0.12, m) }
  })
  // ── Scheinwerfer: dunkles Glas mit Linsen und Tagfahrlicht ──
  const LED: T.BufferGeometry[] = [], ROT: T.BufferGeometry[] = [], CH: Array<(b: Batch) => void> = []
  const lampe = (x0: number, x1: number, o0: number, o1: number, u0: number, u1: number, bauch = 0) => { zweiG(feld(vorn, fw * x0, fw * x1, fy(o0), fy(o1), fy(u0), fy(u1), 0.005, bauch, 14, 4), SW) }, led = (x0: number, x1: number, y0: number, y1: number, d: number, d1 = d) => LED.push(feld(vorn, fw * x0, fw * x1, fy(y0) + d / 2, fy(y1) + d1 / 2, fy(y0) - d / 2, fy(y1) - d1 / 2, 0.012, 0, 12, 1)), linse = (x: number, y: number, r: number) => { zweiG(scheibe(THREE, vorn, fw * x, fy(y), r * 1.35, 0.009, r), 0x8d949b); LED.push(scheibe(THREE, vorn, fw * x, fy(y), r, 0.012)) }
  if (vf === 'limo') { lampe(0.47, 0.97, 0.79, 0.86, 0.63, 0.66); led(0.49, 0.95, 0.655, 0.69, 0.016); linse(0.64, 0.735, 0.034); linse(0.8, 0.765, 0.034) }
  if (vf === 'klein') { lampe(0.54, 0.97, 0.78, 0.9, 0.56, 0.62, 0.02); led(0.58, 0.94, 0.79, 0.87, 0.016); linse(0.75, 0.7, 0.052) }
  if (vf === 'sport') { lampe(0.52, 0.97, 0.77, 0.92, 0.66, 0.72); led(0.54, 0.95, 0.69, 0.76, 0.016, 0.022); linse(0.72, 0.775, 0.026); linse(0.85, 0.82, 0.026) }
  if (vf === 'hyper') { lampe(0.5, 0.97, 0.78, 0.97, 0.68, 0.72); led(0.5, 0.95, 0.745, 0.9, 0.012, 0.018); led(0.62, 0.95, 0.7, 0.755, 0.012); for (const [x, y] of [[0.66, 0.765], [0.76, 0.795], [0.86, 0.825]]) linse(x, y, 0.017) }
  if (vf === 'suv') { lampe(0.54, 0.97, 0.84, 0.88, 0.65, 0.68); led(0.56, 0.95, 0.815, 0.85, 0.02); linse(0.67, 0.74, 0.042); linse(0.83, 0.755, 0.042) }
  if (vf === 'muscle') { for (const x of [0.5, 0.74]) linse(x, 0.69, 0.062) }
  if (vf === 'retro') { const r = Math.min(0.115, (F.top - F.bot) * 0.19); LED.push(scheibe(THREE, vorn, fw * 0.74, fy(0.66), r, 0.022)); CH.push((b) => zwei(b, scheibe(THREE, vorn, fw * 0.74, fy(0.66), r * 1.16, 0.026, r * 0.96))) }
  // ── Rücklichter ──
  const rot = (x0: number, x1: number, y0: number, y1: number, d: number, d1 = d, ab = 0.012) => ROT.push(feld(hint, bw * x0, bw * x1, by(y0) + d / 2, by(y1) + d1 / 2, by(y0) - d / 2, by(y1) - d1 / 2, ab, 0, 12, 1)), dklrot = (x0: number, x1: number, o0: number, o1: number, u0: number, u1: number, c = 0x4a0709) => zweiG(feld(hint, bw * x0, bw * x1, by(o0), by(o1), by(u0), by(u1), 0.005, 0, 14, 3), c)
  if (hk === 'block') { dklrot(0.5, 0.97, 0.86, 0.88, 0.68, 0.66); rot(0.52, 0.95, 0.825, 0.845, 0.022); rot(0.52, 0.95, 0.72, 0.705, 0.016); rot(0.9, 0.95, 0.775, 0.775, 0.085) }
  if (hk === 'band') { dklrot(0, 0.97, 0.86, 0.89, 0.74, 0.72, 0x1a0506); rot(0, 0.95, 0.8, 0.81, 0.018, 0.026); rot(0.6, 0.95, 0.755, 0.75, 0.01) }
  if (hk === 'rund') for (const x of [0.52, 0.8]) { zweiG(scheibe(THREE, hint, bw * x, by(0.72), 0.085, 0.006, 0.06), 0x0c0d0f); ROT.push(scheibe(THREE, hint, bw * x, by(0.72), 0.064, 0.01, 0.03)); zweiG(scheibe(THREE, hint, bw * x, by(0.72), 0.03, 0.01), 0x4a0709) }
  if (hk === 'hoch') { dklrot(0.8, 0.975, 0.94, 0.94, 0.58, 0.58); rot(0.83, 0.96, 0.9, 0.9, 0.02); rot(0.83, 0.96, 0.64, 0.64, 0.02); rot(0.93, 0.965, 0.77, 0.77, 0.2) }
  const halb = (l: T.BufferGeometry[]) => one((b) => { for (const g of l) zwei(b, g) }), light = halb(LED), tail = halb(ROT)
  // ── glänzend schwarz: Fensterleisten, Mittelsäulen, Spiegel, Gitterrahmen, Splitter, Kennzeichen ──
  const closed = !s.open && s.cabH > 0.2
  const kasten3 = (w: number, hh: number, l: number, x: number, y: number, z: number, c: number, ry = 0, rx = 0) => GL.push([new THREE.BoxGeometry(w, hh, l).rotateX(rx).rotateY(ry).translate(x, y, z), c])
  if (closed) {
    GL.push([loft(THREE, [0, 0.07].map((t) => cabRing(s, t, 0.007)), false), SW], [loft(THREE, [0.83, 0.875].map((t) => cabRing(s, t, 0.006)), false), SW])
    const mitte: Array<[number, number]> = s.box ? [0.04, -0.045, 0.085, -0.09].flatMap((q): Array<[number, number]> => [[q, 0.005], [0.5 - q, 0.005]]) : s.cabLen > 1.9 ? [[0.002, 0.008], [0.498, 0.008], ...(s.cabLen > 3.3 ? [[0.94, 0.007], [0.56, 0.007]] as Array<[number, number]> : [])] : []; if (mitte.length) GL.push([pillars(THREE, s, mitte, 0.005), SW])
  }
  const sy = s.belt + (s.box ? 0.5 : 0.085), sz = s.cabZ + s.cabLen / 2 - (s.open ? 0.1 : s.box ? 0.1 : 0.34), sx0 = s.wid / 2 * (s.box ? 1 : 0.9)
  for (const q of [1, -1]) { const g = new THREE.SphereGeometry(1, 12, 8).scale(0.1, 0.058, 0.07); GL.push([g.translate(q * (sx0 + 0.13), sy + 0.02, sz), vf === 'retro' ? 0xc9ced3 : SW], [new THREE.PlaneGeometry(0.15, 0.08).rotateY(Math.PI).translate(q * (sx0 + 0.13), sy + 0.02, sz - 0.071), 0x8fa3b0]); kasten3(0.12, 0.022, 0.045, q * (sx0 + 0.03), sy - 0.03, sz, SW) }
  const pz = vorn(0, fy(0.34)) ?? h, qz = hint(0, by(0.5)) ?? -h, py = renn ? fy(0.16) : vf === 'suv' ? fy(0.34) : vf === 'muscle' ? fy(0.43) : fy(0.33); kasten3(0.52, 0.112, 0.014, 0, py, (vorn(0, py) ?? pz) + 0.012, 0xe9ebec); kasten3(0.03, 0.112, 0.016, 0.245, py, (vorn(0, py) ?? pz) + 0.012, 0x1c48b0); { const y = s.box ? by(0.5) : by(renn ? 0.4 : 0.42) + 0.085; kasten3(0.52, 0.112, 0.014, 0, y, (hint(0, y) ?? qz) - 0.012, 0xe9ebec); kasten3(0.03, 0.112, 0.016, -0.245, y, (hint(0, y) ?? qz) - 0.012, 0x1c48b0) }
  if (!s.box && !s.spur && vf !== 'retro') GL.push([auflage(THREE, vorn, 20, 2, (p, v) => [(p - 0.5) * 2 * fw * 0.95, fy(0) + (fy(0.055) - fy(0)) * v], 0.012), SW])
  const lam = (x: number, o: number, u: number, n: number, c: number) => { for (let i = 0; i < n; i++) { const q = u + ((o - u) * (i + 0.5)) / n; GL.push([auflage(THREE, vorn, 14, 1, (p, v) => [(p - 0.5) * 2 * x, fy(q) + (v - 0.5) * 0.012], 0.012), c]) } }
  if (vf === 'limo') lam(fw * 0.31, 0.68, 0.42, 5, 0x3a3e43); if (vf === 'suv') lam(fw * 0.47, 0.78, 0.46, 4, 0x6a7077); if (vf === 'muscle') lam(fw * 0.34, 0.82, 0.56, 3, 0x202327)
  // ── Chrom: Türgriffe, Auspuff, Logo, Stoßstangen der Alten ──
  const chromeOf = (cut: boolean) => one((b) => {
    if (!renn) for (const q of [1, -1]) for (const z of [s.cabZ - 0.24, ...(s.cabLen > 2.6 && !s.box && !s.open && vf !== 'muscle' ? [s.cabZ - 1.02] : [])]) { if (cut && q > 0 && z > s.cabZ - 0.6) continue; const y = mid.bot + (mid.top - mid.bot) * 0.79, x = seit(z, y); if (x !== null && z > s.axR + 0.1) { b.box(M, 0.018, 0.022, 0.17, q * (x + 0.022), y, z); for (const e of [-1, 1]) b.box(M, 0.03, 0.02, 0.018, q * (x + 0.01), y, z + e * 0.07) } }
    for (const q of [1, -1]) for (const e of renn ? [0, 0.12] : [0]) b.geo(new THREE.CylinderGeometry(0.045, 0.045, 0.12, 20, 1, true).rotateX(Math.PI / 2), M, q * (s.wid * (renn ? 0.13 : 0.3) + e), by(renn ? 0.22 : 0.06), (hint(s.wid * 0.3, by(0.12)) ?? -h) + 0.015)
    if (!s.box) { b.geo(scheibe(THREE, vorn, 0, fy(renn ? 0.72 : vf === 'retro' ? 0.86 : 0.8), 0.038, 0.01, 0.024), M); b.geo(scheibe(THREE, hint, 0, by(renn ? 0.62 : 0.78), 0.04, 0.016, 0.025), M) }
    if (vf === 'retro') { for (const [t, y] of [[vorn, fy(0.24)], [hint, by(0.3)]] as const) { const V = t === vorn ? 1 : -1, H = 0.05; b.geo(auflage(THREE, t, 22, 3, (p, v) => [(p - 0.5) * 2 * fw * 0.99, y + (v - 0.5) * 2 * H], 0.06), M); for (const q of [1, -1]) b.geo(new THREE.CapsuleGeometry(0.03, 0.1, 4, 10), M, q * 0.38, y, (t(q * 0.38, y) ?? V * h) + V * 0.08) } for (let i = 0; i < 11; i++) { const x = (i - 5) * fw * 0.095; b.geo(linie(THREE, vorn, [[x, fy(0.41)], [x, fy(0.71)]], 0.012, 0.014), M) } b.geo(linie(THREE, vorn, [[-fw * 0.53, fy(0.72)], [fw * 0.53, fy(0.72)]], 0.02, 0.016), M); zwei(b, linie(THREE, seit, [[s.axF + 0.5, mid.bot + (mid.top - mid.bot) * 0.66], [-h * 0.92, mid.bot + (mid.top - mid.bot) * 0.66]], 0.016, 0.006)) }
    for (const g of CH) g(b)
    if (closed && !renn && vf !== 'klein') b.geo(loft(THREE, [0, 0.022].map((t) => cabRing(s, t, 0.011)), false), M)
  })
  let roof: T.BufferGeometry | null = null, top: T.BufferGeometry | null = null
  if (closed) {
    const cap = loft(THREE, [0.86, 0.92, 0.965, 0.99, 1].map((t, i) => cabRing(s, t, [0.012, 0.006, -0.02, -0.09, -0.22][i])), true)
    const pil = pillars(THREE, s, saeulen(s)); top = cap.clone(); roof = one((b) => { b.geo(cap, M); b.geo(pil, M); if (s.box && s.cabLen > 5) { const n = Math.round(s.cabLen / 1.35), x = s.wid * 0.5 * 0.884 + 0.006, k = Math.atan2(s.wid * 0.015, s.cabH); for (let i = 1; i < n; i++) for (const q of [-1, 1]) b.box(M, 0.03, s.cabH * 0.84, 0.085, q * x, s.belt + s.cabH * 0.44, s.cabZ - s.cabLen / 2 + (s.cabLen * i) / n, 0, 0, q * k) } })
  }
  return { body, glass: closed ? loft(THREE, [0, 0.2, 0.4, 0.6, 0.78, 0.9].map((t) => cabRing(s, t)), false) : null, roof, trim, gloss: farbig(THREE, GL), light, tail, chrome: chromeOf(false), cap: top, chromeOf, ...wheelGeo(THREE, s.wheelR, s.wheelW, s.rim) }
}

/** Teile, die beim Öffnen der Tür ausgetauscht werden */
export interface DoorSrc { key: string; shape: CarShape; body: T.Mesh; glass: T.Mesh | null; roof: T.Mesh | null; chrome: T.Mesh | null }
export const kitOf = (THREE: THREE, key: string, s: CarShape): Kit => { let k = kits.get(key); if (!k) kits.set(key, (k = makeKit(THREE, s))); return k }
/** Dieselbe Form mit wenigen Dreiecken: Ab etwa 50 m zeigt die Sichtweite nur noch diese (gfx/buendel.ts, `userData.klein`) */
const grobOf = (THREE: THREE, key: string, s: CarShape): Kit => { let k = kits.get(`${key}|fern`); if (!k) { stufe.grob = true; try { k = makeKit(THREE, s) } finally { stufe.grob = false } kits.set(`${key}|fern`, k) } return k }
export interface CarParts { door: DoorSrc; group: T.Group; body: T.Mesh; paint: T.MeshPhysicalMaterial; wheels: T.Group[]; dark: T.MeshStandardMaterial; glass: T.MeshStandardMaterial }
let shared: { glass: T.MeshStandardMaterial; dark: T.MeshStandardMaterial; light: T.MeshStandardMaterial; tail: T.MeshStandardMaterial; chrome: T.MeshStandardMaterial; tyre: T.MeshStandardMaterial; rim: T.MeshStandardMaterial; gloss: T.MeshStandardMaterial } | null = null
export function carMaterials(THREE: THREE): NonNullable<typeof shared> {
  return (shared ??= {
    glass: new THREE.MeshStandardMaterial({ color: 0x1a2127, roughness: 0.04, metalness: 0.75 }), dark: new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.65, metalness: 0.1 }),
    light: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.12, metalness: 0.3, emissive: 0xfff2d8, emissiveIntensity: 0.55 }), tail: new THREE.MeshStandardMaterial({ color: 0x9c0a0a, roughness: 0.2, metalness: 0.1, emissive: 0xff1408, emissiveIntensity: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.22, metalness: 0.95 }), tyre: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.92 }), rim: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.3, metalness: 0.85 }), gloss: new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.14, metalness: 0.15 }),
  })
}
/** Baut ein Auto: Karosserie aus Querschnitten, verglaste Zelle mit Säulen, Leuchten, Spiegel, Fugen, Profilreifen auf Alufelgen. Die Formen werden je Modell nur einmal gerechnet. */
export function buildCarParts(THREE: THREE, key: string, s: CarShape, color: string): CarParts {
  const k = kitOf(THREE, key, s), klein = (t: 'body' | 'glass' | 'roof' | 'trim' | 'gloss' | 'light' | 'tail' | 'chrome' | 'tyre' | 'rimG') => (g: T.BufferGeometry) => (g === k[t] ? grobOf(THREE, key, s)[t] : null)
  const m = carMaterials(THREE), group = new THREE.Group()
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06 })
  const add = (g: T.BufferGeometry | null, mt: T.Material) => { if (!g) return null; const o = new THREE.Mesh(g, mt); o.userData.klein = klein((Object.keys(k) as Array<'body'>).find((t) => k[t] === g)!); group.add(o); return o }
  const body = add(k.body, paint)!
  const glassM = add(k.glass, m.glass), roofM = add(k.roof, paint); add(k.trim, m.dark); add(k.gloss, m.gloss); add(k.light, m.light); add(k.tail, m.tail); const chromeM = add(k.chrome, m.chrome)
  const wheels: T.Group[] = []
  for (const [sx, z, n] of [[-1, s.axF, 'front'], [1, s.axF, 'front'], [-1, s.axR, 'rear'], [1, s.axR, 'rear']] as const) {
    const w = new THREE.Group(); w.add(new THREE.Mesh(k.tyre, m.tyre), new THREE.Mesh(k.rimG, m.rim)); if (sx < 0) w.children[1].rotation.y = Math.PI; w.children[0].userData.klein = klein('tyre'); w.children[1].userData.klein = klein('rimG')
    w.position.set(sx * (s.spur ?? section(s, z).w - s.wheelW * 0.5 - 0.008), s.wheelR, z); w.name = n; group.add(w); wheels.push(w)
  }
  return { group, body, paint, wheels, dark: m.dark, glass: m.glass, door: { key, shape: s, body, glass: glassM, roof: roofM, chrome: chromeM } }
}
