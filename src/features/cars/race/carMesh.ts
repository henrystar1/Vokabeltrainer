import type * as T from 'three'
import { Batch } from './gfx/meshKit'

type THREE = typeof import('three')

/** Maße und Form einer Karosserie. Längen in Metern, Blickrichtung +z. */
export interface CarShape {
  len: number; wid: number
  /** Bodenfreiheit und Höhe der Gürtellinie über dem Boden */
  floor: number; belt: number
  /** Fahrgastzelle: Länge an der Gürtellinie, Höhe, Mitte */
  cabLen: number; cabH: number; cabZ: number
  /** Neigung von Front- und Heckscheibe (Meter, die das Dach vorn/hinten kürzer ist) */
  rakeF: number; rakeR: number
  /** Höhe von Bug und Heck als Anteil der Gürtellinie */
  nose: number; tail: number
  wheelR: number; wheelW: number
  /** Achsen (z) */
  axF: number; axR: number
  /** Cabrio/Buggy: keine geschlossene Zelle */
  open?: boolean
  /** Kastenwagen: senkrechte Front, kaum Rundung */
  box?: boolean
  rim?: 'sport' | 'classic' | 'truck'
}

interface Kit { body: T.BufferGeometry; glass: T.BufferGeometry | null; roof: T.BufferGeometry | null; trim: T.BufferGeometry; light: T.BufferGeometry; tail: T.BufferGeometry; chrome: T.BufferGeometry; tyre: T.BufferGeometry; rimG: T.BufferGeometry; disc: T.BufferGeometry; /** Dach ohne Säulen; Chromteile wahlweise ohne den linken Türgriff */ cap: T.BufferGeometry | null; chromeOf: (cut: boolean) => T.BufferGeometry }
const kits = new Map<string, Kit>()
const sm = (t: number) => { const u = Math.max(0, Math.min(1, t)); return u * u * (3 - 2 * u) }

/** Halbe Breite, Oberkante und Unterkante der Karosserie an der Stelle z */
export function section(s: CarShape, z: number): { w: number; top: number; bot: number } {
  const h = s.len / 2, u = z / h, ends = s.box ? 0.045 : 0.2, tip = Math.max(0, (Math.abs(u) - (1 - ends)) / ends)
  const w = (s.wid / 2) * (1 - (s.box ? 0.05 : 0.17) * tip * tip) * (s.box ? 1 : 1 - 0.03 * Math.max(0, u))
  const k = u > 0 ? sm((u - 0.18) / 0.82) * (1 - s.nose) : sm((-u - 0.35) / 0.65) * (1 - s.tail)
  const top = s.floor + (s.belt - s.floor) * (1 - k) - (s.box ? 0.05 : 0.14) * tip * tip * tip
  return { w, top, bot: s.floor + (s.box ? 0.02 : 0.1) * tip * tip }
}
/** Rumpf: Querschnitte entlang der Länge mit Schulterlinie und leicht gewölbter Haube */
export function hull(THREE: THREE, s: CarShape, cut?: { /** Tür links */ zf: number; zb: number; /** Fahrgastzelle: Deckfläche weg, damit man hineinsieht */ z0: number; z1: number }): T.BufferGeometry {
  const N = 30, pos: number[] = [], idx: number[] = [], h = s.len / 2
  const prof = (z: number): Array<[number, number]> => { const { w, top, bot } = section(s, z), H = top - bot; return [[0, bot], [w * 0.86, bot], [w * 0.97, bot + H * 0.1], [w, bot + H * 0.34], [w * 0.985, bot + H * 0.6], [w * 0.995, bot + H * 0.72], [w * 0.955, top - H * 0.12], [w * 0.86, top - H * 0.02], [w * 0.5, top + 0.025], [0, top + 0.035]] }
  const zs = Array.from({ length: N + 1 }, (_, i) => { const t = (i / N) * 2 - 1; return Math.sign(t) * (1 - Math.pow(1 - Math.abs(t), 1.5)) * h })
  if (cut) { zs.push(cut.zf, cut.zb, ...(cut.z1 > cut.z0 ? [cut.z0, cut.z1] : [])); zs.sort((a, b) => a - b) }
  const gone = (sg: number, za: number, zb: number, k: number) => { if (!cut) return false; const m = (za + zb) / 2; return (sg > 0 && k >= 2 && k <= 6 && m > cut.zb && m < cut.zf) || (k >= 7 && m > cut.z0 && m < cut.z1) }
  for (const sg of [1, -1]) {
    const base = pos.length / 3; let n = 0
    for (const z of zs) { const p = prof(z); n = p.length; for (const [x, y] of p) pos.push(x * sg, y, z) }
    for (let i = 0; i < zs.length - 1; i++) for (let k = 0; k < n - 1; k++) { if (gone(sg, zs[i], zs[i + 1], k)) continue; const a = base + i * n + k, b = a + n; if (sg > 0) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1) }
    // Bug und Heck schließen
    for (const [row, f] of [[0, -1], [zs.length - 1, 1]] as const) { const o = base + row * n; for (let k = 1; k < n - 1; k++) if (f * sg > 0) idx.push(o, o + k, o + k + 1); else idx.push(o, o + k + 1, o + k) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** Ring der Fahrgastzelle auf Höhe t (0 Gürtellinie … 1 Dach) */
export function cabRing(s: CarShape, t: number, grow = 0): Array<[number, number, number]> {
  const n = 40, e = s.box ? 9 : 5, hw = s.wid * 0.5 * (0.9 - (s.box ? 0.03 : 0.17) * t) + grow, zf = s.cabZ + s.cabLen / 2 - s.rakeF * Math.pow(t, 0.92) + grow, zr = s.cabZ - s.cabLen / 2 + s.rakeR * Math.pow(t, 1.15) - grow, y = s.belt - 0.03 + (s.cabH + 0.03) * t
  const zm = (zf + zr) / 2, hz = (zf - zr) / 2
  return Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, c = Math.cos(a), q = Math.sin(a); return [Math.sign(c) * Math.pow(Math.abs(c), 2 / e) * hw, y, zm + Math.sign(q) * Math.pow(Math.abs(q), 2 / e) * hz] as [number, number, number] })
}
function loft(THREE: THREE, rings: Array<Array<[number, number, number]>>, cap: boolean): T.BufferGeometry {
  const n = rings[0].length, pos: number[] = [], idx: number[] = []
  for (const r of rings) for (const p of r) pos.push(...p)
  for (let k = 0; k < rings.length - 1; k++) for (let i = 0; i < n; i++) { const a = k * n + i, b = k * n + ((i + 1) % n); idx.push(a, a + n, b, b, a + n, b + n) }
  if (cap) { const r = rings[rings.length - 1], c = pos.length / 3, o = (rings.length - 1) * n; pos.push(r.reduce((a, p) => a + p[0], 0) / n, r[0][1] + 0.03, r.reduce((a, p) => a + p[2], 0) / n); for (let i = 0; i < n; i++) idx.push(o + i, c, o + ((i + 1) % n)) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}
/** Säulen: schmale lackierte Streifen über dem Glas bei den Winkeln `at` (Bruchteil des Umlaufs) */
export function pillars(THREE: THREE, s: CarShape, at: number[], w: number): T.BufferGeometry {
  const pos: number[] = [], idx: number[] = [], lv = [0, 0.25, 0.5, 0.75, 0.9]
  for (const f of at) {
    const b = pos.length / 3
    for (const t of lv) { const r = cabRing(s, t, 0.012), n = r.length, at2 = (q: number) => { const i = ((q % 1) + 1) % 1 * n, a = r[Math.floor(i) % n], c = r[(Math.floor(i) + 1) % n], k = i - Math.floor(i); return [a[0] + (c[0] - a[0]) * k, a[1], a[2] + (c[2] - a[2]) * k] }; pos.push(...at2(f - w), ...at2(f + w)) }
    for (let k = 0; k < lv.length - 1; k++) { const a = b + k * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}

function wheelGeo(THREE: THREE, r: number, w: number, kind: CarShape['rim']): { tyre: T.BufferGeometry; rimG: T.BufferGeometry; disc: T.BufferGeometry } {
  const M = new THREE.MeshBasicMaterial(), one = (f: (b: Batch) => void) => { const g = new THREE.Group(), b = new Batch(THREE); f(b); return b.build(g)[0].geometry }
  const ri = r * (kind === 'truck' ? 0.58 : 0.72), hw = w / 2
  const lathe = (p: Array<[number, number]>, seg = 32) => new THREE.LatheGeometry(p.map(([x, y]) => new THREE.Vector2(x, y)), seg).rotateZ(-Math.PI / 2)
  const tyre = one((b) => {
    b.geo(lathe([[ri, -hw * 0.86], [ri + (r - ri) * 0.45, -hw], [r - 0.03, -hw * 0.94], [r, -hw * 0.78], [r, hw * 0.78], [r - 0.03, hw * 0.94], [ri + (r - ri) * 0.45, hw], [ri, hw * 0.86]]), M)
    for (let i = 0; i < 26; i++) { const a = (i / 26) * Math.PI * 2; for (const s of [-1, 1]) b.box(M, hw * 0.66, 0.012, r * 0.1, s * hw * 0.42, Math.cos(a) * (r + 0.002), Math.sin(a) * (r + 0.002), 0, a) }
  })
  const rimG = one((b) => {
    b.geo(lathe([[ri * 0.9, hw * 0.55], [ri * 0.96, hw * 0.88], [ri + 0.005, hw * 0.9], [ri + 0.005, -hw * 0.9], [ri * 0.9, -hw * 0.88]]), M)
    const n = kind === 'truck' ? 8 : kind === 'classic' ? 12 : 5
    for (let i = 0; i < n; i++) { const a = (i / n) * Math.PI * 2; for (const d of kind === 'sport' || !kind ? [-0.11, 0.11] : [0]) for (const s of [-1, 1]) b.box(M, 0.035, ri * 0.92, kind === 'classic' ? 0.03 : ri * 0.13, s * hw * 0.72, Math.cos(a + d) * ri * 0.5, Math.sin(a + d) * ri * 0.5, 0, a + d * 0.6) }
    for (const s of [-1, 1]) b.cyl(M, ri * 0.2, ri * 0.2, 0.05, s * hw * 0.76, 0, 0, 14, 0, Math.PI / 2)
  })
  const disc = one((b) => { b.cyl(M, ri * 0.7, ri * 0.7, 0.03, 0, 0, 0, 24, 0, Math.PI / 2); b.cyl(M, ri * 0.88, ri * 0.88, hw * 0.3, 0, 0, 0, 20, 0, Math.PI / 2) })
  return { tyre, rimG, disc }
}

function makeKit(THREE: THREE, s: CarShape): Kit {
  const M = new THREE.MeshBasicMaterial(), h = s.len / 2, tmp = new THREE.Group()
  const one = (f: (b: Batch) => void): T.BufferGeometry => { const b = new Batch(THREE); f(b); return b.build(tmp)[0].geometry }
  const front = section(s, h * 0.985), rear = section(s, -h * 0.985), mid = section(s, 0)
  const trim = one((b) => {
    // Radhäuser: dunkle Scheiben über den Rädern, nur oberhalb des Unterbodens
    for (const z of [s.axF, s.axR]) { const q = section(s, z), R = s.wheelR * 1.17, a = Math.asin(Math.max(-0.98, Math.min(0.98, (q.bot - s.wheelR) / R))); for (const sx of [1, -1]) { const c = new THREE.CircleGeometry(R, 30, a, Math.PI - 2 * a); b.geo(c, M, sx * (q.w + 0.006), s.wheelR, z, sx * Math.PI / 2) } }
    // Kühlergrill, untere Lufteinlässe, Heckschürze, Schweller
    const fw = front.w * 2, fh = front.top - front.bot
    b.box(M, fw * 0.62, fh * 0.26, 0.05, 0, front.bot + fh * 0.5, h - 0.012); b.box(M, fw * 0.9, fh * 0.2, 0.09, 0, front.bot + fh * 0.13, h - 0.02)
    b.box(M, rear.w * 1.8, (rear.top - rear.bot) * 0.24, 0.09, 0, rear.bot + (rear.top - rear.bot) * 0.12, -h + 0.02)
    for (const sx of [1, -1]) b.box(M, 0.05, 0.09, s.axF - s.axR - s.wheelR * 2.4, sx * (mid.w * 0.985), mid.bot + 0.05, (s.axF + s.axR) / 2)
    // Fugen: Türen, Haube, Kofferraum
    const doors = s.cabLen > 2.6 && !s.box ? [s.cabZ + s.cabLen * 0.34, s.cabZ - 0.1, s.cabZ - s.cabLen * 0.36] : [s.cabZ + s.cabLen * 0.36, s.cabZ - s.cabLen * 0.24]
    for (const z of doors) { const q = section(s, z), H = q.top - q.bot; for (const sx of [1, -1]) b.box(M, 0.012, H * 0.8, 0.014, sx * (q.w * 0.992), q.bot + H * 0.48, z) }
    if (!s.box) { const zh = s.cabZ + s.cabLen / 2 + 0.06, q = section(s, zh); b.box(M, q.w * 1.5, 0.008, 0.02, 0, q.top + 0.034, zh); for (const sx of [1, -1]) { const zf = h * 0.86, qf = section(s, zf); b.box(M, 0.014, 0.008, zf - zh, sx * q.w * 0.76, (q.top + qf.top) / 2 + 0.012, (zf + zh) / 2, 0, Math.atan2(q.top - qf.top, zf - zh)) } }
    // Nummernschilder-Rahmen, Scheibenwischer
    b.box(M, 0.56, 0.15, 0.03, 0, front.bot + fh * 0.33, h + 0.02); b.box(M, 0.56, 0.15, 0.03, 0, rear.bot + (rear.top - rear.bot) * 0.46, -h - 0.01)
    // Unterboden
    b.box(M, s.wid * 0.84, 0.1, s.len * 0.9, 0, s.floor - 0.02, 0)
  })
  const lamp = (b: Batch, q: typeof front, z: number, wf: number) => { for (const sx of [1, -1]) { b.box(M, q.w * wf, (q.top - q.bot) * (s.box ? 0.16 : 0.15), 0.1, sx * q.w * (1 - wf * 0.56), q.bot + (q.top - q.bot) * 0.74, z, -sx * (s.box ? 0 : 0.22) * Math.sign(z)); b.box(M, q.w * wf * 0.9, 0.022, 0.1, sx * q.w * (1 - wf * 0.56), q.bot + (q.top - q.bot) * 0.62, z, -sx * (s.box ? 0 : 0.22) * Math.sign(z)) } }
  const light = one((b) => lamp(b, front, h - 0.035, 0.36))
  const tail = one((b) => { lamp(b, rear, -h + 0.035, 0.42); if (!s.box) b.box(M, rear.w * 1.3, 0.025, 0.06, 0, rear.bot + (rear.top - rear.bot) * 0.76, -h + 0.008) })
  const chromeOf = (cut: boolean) => one((b) => {
    for (const sx of [1, -1]) { // Außenspiegel, Türgriffe, Auspuff
      b.box(M, 0.16, 0.12, 0.09, sx * (s.wid / 2 * 0.98 + 0.05), s.belt + 0.07, s.cabZ + s.cabLen / 2 - 0.42); b.box(M, 0.1, 0.03, 0.05, sx * (s.wid / 2 * 0.93), s.belt + 0.02, s.cabZ + s.cabLen / 2 - 0.42)
      if (!cut || sx < 0) b.box(M, 0.03, 0.025, 0.17, sx * (mid.w * 0.995), s.floor + (s.belt - s.floor) * 0.76, s.cabZ - 0.22)
      b.cyl(M, 0.045, 0.05, 0.14, sx * s.wid * 0.3, rear.bot + 0.06, -h - 0.02, 12, Math.PI / 2)
    }
    b.box(M, 0.5, 0.1, 0.02, 0, front.bot + (front.top - front.bot) * 0.33, h + 0.035); b.box(M, 0.5, 0.1, 0.02, 0, rear.bot + (rear.top - rear.bot) * 0.46, -h - 0.025)
  })
  const closed = !s.open && s.cabH > 0.2
  let roof: T.BufferGeometry | null = null, top: T.BufferGeometry | null = null
  if (closed) {
    const cap = loft(THREE, [0.86, 0.92, 0.965, 0.99, 1].map((t, i) => cabRing(s, t, [0.012, 0.006, -0.02, -0.09, -0.22][i])), true)
    // Winkel 0 = rechts, 0,25 = vorn, 0,5 = links, 0,75 = hinten
    const pil = pillars(THREE, s, [0.155, 0.345, 0.655, 0.845, ...(s.cabLen > 1.9 ? [0.005, 0.495] : [])], 0.013)
    top = cap.clone(); const m1 = new THREE.MeshBasicMaterial(); roof = one((b) => { b.geo(cap, m1); b.geo(pil, m1) })
  }
  return { body: hull(THREE, s), glass: closed ? loft(THREE, [0, 0.2, 0.4, 0.6, 0.78, 0.9].map((t) => cabRing(s, t)), false) : null, roof, trim, light, tail, chrome: chromeOf(false), cap: top, chromeOf, ...wheelGeo(THREE, s.wheelR, s.wheelW, s.rim) }
}

/** Teile, die beim Öffnen der Tür ausgetauscht werden */
export interface DoorSrc { key: string; shape: CarShape; body: T.Mesh; glass: T.Mesh | null; roof: T.Mesh | null; chrome: T.Mesh | null }
export const kitOf = (THREE: THREE, key: string, s: CarShape): Kit => { let k = kits.get(key); if (!k) kits.set(key, (k = makeKit(THREE, s))); return k }
export interface CarParts { door: DoorSrc; group: T.Group; body: T.Mesh; paint: T.MeshPhysicalMaterial; wheels: T.Group[]; dark: T.MeshStandardMaterial; glass: T.MeshStandardMaterial }
let shared: { glass: T.MeshStandardMaterial; dark: T.MeshStandardMaterial; light: T.MeshStandardMaterial; tail: T.MeshStandardMaterial; chrome: T.MeshStandardMaterial; tyre: T.MeshStandardMaterial; rim: T.MeshStandardMaterial; disc: T.MeshStandardMaterial } | null = null
export function carMaterials(THREE: THREE): NonNullable<typeof shared> {
  return (shared ??= {
    glass: new THREE.MeshStandardMaterial({ color: 0x1a2127, roughness: 0.04, metalness: 0.75 }), dark: new THREE.MeshStandardMaterial({ color: 0x0c0d0f, roughness: 0.65, metalness: 0.1 }),
    light: new THREE.MeshStandardMaterial({ color: 0xf4f6f8, roughness: 0.12, metalness: 0.3, emissive: 0xfff2d8, emissiveIntensity: 0.55 }), tail: new THREE.MeshStandardMaterial({ color: 0x9c0a0a, roughness: 0.2, metalness: 0.1, emissive: 0xff1408, emissiveIntensity: 0.45 }),
    chrome: new THREE.MeshStandardMaterial({ color: 0xb9bec4, roughness: 0.22, metalness: 0.95 }), tyre: new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.92 }), rim: new THREE.MeshStandardMaterial({ color: 0x9da2a8, roughness: 0.28, metalness: 0.95 }), disc: new THREE.MeshStandardMaterial({ color: 0x3a3c3f, roughness: 0.5, metalness: 0.8 }),
  })
}
/** Baut ein Auto: Karosserie aus Querschnitten, verglaste Zelle mit Säulen, Leuchten, Spiegel, Fugen, Profilreifen auf Alufelgen. Die Formen werden je Modell nur einmal gerechnet. */
export function buildCarParts(THREE: THREE, key: string, s: CarShape, color: string): CarParts {
  const k = kitOf(THREE, key, s)
  const m = carMaterials(THREE), group = new THREE.Group()
  const paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.34, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.06 })
  const add = (g: T.BufferGeometry | null, mt: T.Material) => { if (!g) return null; const o = new THREE.Mesh(g, mt); group.add(o); return o }
  const body = add(k.body, paint)!
  const glassM = add(k.glass, m.glass), roofM = add(k.roof, paint); add(k.trim, m.dark); add(k.light, m.light); add(k.tail, m.tail); const chromeM = add(k.chrome, m.chrome)
  const wheels: T.Group[] = []
  for (const [sx, z, n] of [[-1, s.axF, 'front'], [1, s.axF, 'front'], [-1, s.axR, 'rear'], [1, s.axR, 'rear']] as const) {
    const w = new THREE.Group(); w.add(new THREE.Mesh(k.tyre, m.tyre), new THREE.Mesh(k.rimG, m.rim), new THREE.Mesh(k.disc, m.disc))
    w.position.set(sx * (section(s, z).w - s.wheelW * 0.42), s.wheelR, z); w.name = n; group.add(w); wheels.push(w)
  }
  return { group, body, paint, wheels, dark: m.dark, glass: m.glass, door: { key, shape: s, body, glass: glassM, roof: roofM, chrome: chromeM } }
}
