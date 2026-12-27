import type * as T from 'three'
import { cabRing, carMaterials, hull, kitOf, pillars, section, type CarShape, type DoorSrc } from './carMesh'
import { Batch } from './gfx/meshKit'
import { isSwat, swatRig } from './swatDoors'

type THREE = typeof T

/** Fahrertür (links, +x): wird aus der Karosserie herausgeschnitten. Solange sie benutzt wird, trägt das Auto eine Karosserie mit Loch, Innenraum und ein schwenkbares Türblatt; danach wieder die geschlossene. */
export interface DoorSpan { /** Vorder- und Hinterkante */ zf: number; zb: number }
export function doorSpan(s: CarShape): DoorSpan | null {
  const arch = s.axF - s.wheelR * 1.25
  const zf = Math.min(arch, s.box ? arch : s.cabZ + s.cabLen * (s.cabLen > 2.6 ? 0.34 : 0.36))
  const zb = Math.max(zf - (s.box ? 1.05 : 1.25), s.box ? -9 : s.cabLen > 2.6 ? s.cabZ - 0.1 : s.cabZ - s.cabLen * 0.24)
  return zf - zb < 0.62 || s.floor > 0.75 ? null : { zf, zb }
}
/** Hintere Tür, gleich hinter der vorderen; null, wenn dort kein Platz ist (Sportwagen, Bus) */
export function rearSpan(s: CarShape): DoorSpan | null {
  const f = doorSpan(s); if (!f || s.box || s.open) return null
  const zf = f.zb - 0.1, zb = Math.max(zf - 0.92, s.axR + s.wheelR * 0.8, s.cabZ - s.cabLen / 2 + 0.12)
  return zf - zb < 0.55 ? null : { zf, zb }
}
/** Fahrersitz (Mitte der Sitzfläche) und Dachhöhe im Autosystem */
export function seatOf(s: CarShape, d: DoorSpan): { x: number; y: number; z: number; top: number } {
  return { x: s.wid * 0.2, y: s.open ? s.belt + 0.14 : s.box ? s.floor + 0.62 : s.floor + 0.24, z: (d.zf + d.zb) / 2 - 0.16, top: s.open ? 9 : s.belt + s.cabH }
}

type V = [number, number, number]
interface CabLine { hw: number; e: number; zm: number; hz: number; y: number }
const cab = (s: CarShape, t: number): CabLine => {
  const zf = s.cabZ + s.cabLen / 2 - s.rakeF * Math.pow(t, 0.92), zr = s.cabZ - s.cabLen / 2 + s.rakeR * Math.pow(t, 1.15)
  return { hw: s.wid * 0.5 * (0.9 - (s.box ? 0.03 : 0.17) * t), e: s.box ? 9 : 5, zm: (zf + zr) / 2, hz: (zf - zr) / 2, y: s.belt - 0.03 + (s.cabH + 0.03) * t }
}
/** Scheibenfläche links auf Höhe t an der Stelle z */
const sideX = (c: CabLine, z: number) => c.hw * Math.pow(Math.max(0, 1 - Math.pow(Math.min(1, Math.abs(z - c.zm) / c.hz), c.e)), 1 / c.e)
const angOf = (c: CabLine, z: number) => { const u = Math.max(-1, Math.min(1, (z - c.zm) / c.hz)); return Math.asin(Math.sign(u) * Math.pow(Math.abs(u), c.e / 2)) }
const winEnds = (c: CabLine, d: DoorSpan): [number, number] => [Math.max(d.zb, c.zm - c.hz * 0.84), Math.min(d.zf, c.zm + c.hz * 0.84)]
/** Gitterfläche aus Reihen gleich vieler Punkte; `flip` dreht die Vorderseite */
function sheet(THREE: THREE, rows: V[][], flip = false): T.BufferGeometry {
  const n = rows[0].length, pos = rows.flat(2), idx: number[] = []
  for (let r = 0; r < rows.length - 1; r++) for (let i = 0; i < n - 1; i++) { const a = r * n + i, b = a + n; if (flip) idx.push(a, a + 1, b, a + 1, b + 1, b); else idx.push(a, b, a + 1, a + 1, b, b + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals(); return g
}

interface DoorKit { span: DoorSpan; body: T.BufferGeometry; glass: T.BufferGeometry | null; roof: T.BufferGeometry | null; chrome: T.BufferGeometry; leafPaint: T.BufferGeometry; leafDark: T.BufferGeometry; leafGlass: T.BufferGeometry | null; leafChrome: T.BufferGeometry; inside: T.BufferGeometry; seats: T.BufferGeometry }
const kits = new Map<string, DoorKit | null>()
const LV = [0, 0.2, 0.4, 0.6, 0.78, 0.9]
const mix = (a: number, b: number, k: number) => a + (b - a) * k

function makeDoorKit(THREE: THREE, key: string, s: CarShape, back = false): DoorKit | null {
  const d = back ? rearSpan(s) : doorSpan(s), front = doorSpan(s); if (!d || !front) return null
  const tmp = new THREE.Group(), M = new THREE.MeshBasicMaterial(), base = kitOf(THREE, key, s)
  const one = (f: (b: Batch) => void): T.BufferGeometry => { const b = new Batch(THREE); f(b); return b.build(tmp)[0].geometry }
  const closed = !s.open && s.cabH > 0.2, { zf, zb } = d, hx = section(s, zf).w
  const body = hull(THREE, s, { zf, zb, z0: closed ? s.cabZ - s.cabLen / 2 + 0.12 : 0, z1: closed ? s.cabZ + s.cabLen / 2 - 0.2 : 0 })
  // Scheiben und Säulen ohne den Ausschnitt der Tür
  let glass: T.BufferGeometry | null = null, roof = base.roof, leafGlass: T.BufferGeometry | null = null
  const paint: Array<(b: Batch) => void> = []
  if (closed) {
    const ring = (t: number): V[] => { const c = cab(s, t), [wb, wf] = winEnds(c, d), a0 = angOf(c, wf), a1 = Math.PI * 2 + angOf(c, wb), N = 48; return Array.from({ length: N + 1 }, (_, i) => { const a = mix(a0, a1, i / N), x = Math.cos(a), z = Math.sin(a); return [Math.sign(x) * Math.pow(Math.abs(x), 2 / c.e) * c.hw, c.y, c.zm + Math.sign(z) * Math.pow(Math.abs(z), 2 / c.e) * c.hz] as V }) }
    glass = sheet(THREE, LV.map(ring))
    const cap = base.cap!, pil = pillars(THREE, s, [0.155, 0.345, 0.655, 0.845, ...(s.cabLen > 1.9 ? [0.495] : [])], 0.013)
    // Holm hinter der Tür
    const strip = (from: (c: CabLine) => number, to: (c: CabLine) => number, out: number) => sheet(THREE, LV.map((t) => { const c = cab(s, t); return Array.from({ length: 6 }, (_, i) => { const z = mix(from(c), to(c), i / 5); return [sideX(c, z) + out, c.y, z] as V }) }))
    const jamb = strip((c) => winEnds(c, d)[0] - 0.09, (c) => winEnds(c, d)[0], 0.012)
    roof = one((b) => { b.geo(cap.clone(), M); b.geo(pil, M); b.geo(jamb, M) })
    // Fensterrahmen am Türblatt; der hintere ist so breit wie die Mittelsäule des geschlossenen Autos
    const pillarF = (t: number) => { const r = cabRing(s, t), f = 0.018 * r.length, k = f - Math.floor(f), i = Math.floor(f); return mix(r[i][2], r[i + 1][2], k) }
    const rearTo = LV.map((t) => { const [wb, wf] = winEnds(cab(s, t), d); return s.cabLen > 1.9 && !s.box && !back ? Math.min(wf - 0.3, Math.max(wb + 0.05, pillarF(t))) : wb + 0.05 })
    const at = (i: number) => { const c = cab(s, LV[i]), [wb, wf] = winEnds(c, d); return { c, wb, wf, r: Math.max(wb + 0.05, rearTo[i]) } }
    const band = (f: (i: number) => [number, number], o: number, flip = false) => sheet(THREE, LV.map((_, i) => { const { c } = at(i), [a, b] = f(i); return Array.from({ length: 6 }, (_, k) => { const z = mix(a, b, k / 5); return [sideX(c, z) + o, c.y, z] as V }) }), flip)
    for (const [o, fl] of [[0.013, false], [-0.02, true]] as const) { paint.push((b) => b.geo(band((i) => [at(i).wb, at(i).r], o, fl), M)); paint.push((b) => b.geo(band((i) => [at(i).wf - 0.045, at(i).wf], o, fl), M)) }
    { const c = cab(s, 0.9), c2 = cab(s, 0.85), [wb, wf] = winEnds(c, d); for (const [o, fl] of [[0.013, false], [-0.02, true]] as const) paint.push((b) => b.geo(sheet(THREE, [c2, c].map((q) => Array.from({ length: 8 }, (_, k) => { const z = mix(wb, wf, k / 7); return [sideX(q, z) + o, q.y, z] as V })), fl), M)) }
    leafGlass = one((b) => { b.geo(band((i) => [at(i).r - 0.01, at(i).wf - 0.03], 0, false), M); b.geo(band((i) => [at(i).r - 0.01, at(i).wf - 0.03], -0.006, true), M) }).translate(-hx, 0, -zf)
  }
  // Außenhaut der Tür folgt genau der Karosserie, innen Verkleidung, ringsum geschlossen
  const row = (z: number, inn: number): V[] => { const { w, top, bot } = section(s, z), H = top - bot; return ([[0.97, 0.1], [1, 0.34], [0.985, 0.6], [0.995, 0.72], [0.955, 0.88], [0.86, 0.98]] as const).map(([k, y]) => [w * k - inn, bot + H * y, z] as V) }
  const zs = Array.from({ length: 9 }, (_, i) => mix(zb + 0.006, zf - 0.006, i / 8)), out = zs.map((z) => row(z, 0)), inn = zs.map((z) => row(z, 0.07))
  const mv = (g: T.BufferGeometry) => g.translate(-hx, 0, -zf)
  const leafPaint = mv(one((b) => { b.geo(sheet(THREE, out, true), M); for (const f of paint) f(b) }))
  const both = (b: Batch, r: V[][]) => { b.geo(sheet(THREE, r), M); b.geo(sheet(THREE, r, true), M) }
  const midZ = (zf + zb) / 2, q = section(s, midZ), H = q.top - q.bot
  const leafDark = mv(one((b) => {
    b.geo(sheet(THREE, inn), M); for (const i of [0, 8]) both(b, [out[i], inn[i]])
    for (const k of [0, 5]) both(b, [out.map((r) => r[k]), inn.map((r) => r[k])])
    // Armlehne, Ablage
    b.box(M, 0.07, 0.05, (zf - zb) * 0.5, q.w * 0.985 - 0.1, q.bot + H * 0.62, midZ); b.box(M, 0.05, 0.12, (zf - zb) * 0.62, q.w * 0.97 - 0.09, q.bot + H * 0.24, midZ)
  }))
  const leafChrome = mv(one((b) => { b.box(M, 0.03, 0.025, 0.17, q.w * 0.995, s.floor + (s.belt - s.floor) * 0.76, zb + 0.17); b.box(M, 0.02, 0.03, 0.1, q.w * 0.985 - 0.09, q.bot + H * 0.76, zf - 0.3); b.cyl(M, 0.012, 0.012, (zf - zb) * 0.72, q.w * 0.955 - 0.05, q.bot + H * 0.9, midZ, 6, Math.PI / 2) }))
  const chrome = base.chromeOf(true)
  // Innenraum: Boden, Armaturenbrett, Lenkrad, Mitteltunnel, zwei Sitze
  const st = seatOf(s, front), inside = one((b) => {
    const { zf, zb } = front, midZ = (zf + zb) / 2
    if (closed) {
      const zr = Math.max(-s.len / 2 + 0.3, s.cabZ - s.cabLen / 2 + 0.25)
      b.box(M, s.wid * 0.84, 0.05, zf + 0.25 - zr, 0, s.floor + 0.08, (zf + 0.25 + zr) / 2); b.box(M, s.wid * 0.86, 0.3, 0.42, 0, s.belt - 0.14, zf + 0.12); b.box(M, 0.18, 0.2, zf - zb, 0, s.floor + 0.18, midZ)
      b.box(M, 0.3, 0.12, 0.12, st.x, s.belt + 0.02, zf - 0.06)
      b.geo(new THREE.TorusGeometry(0.18, 0.018, 8, 22).rotateX(-0.42), M, st.x, Math.max(st.y + 0.34, s.belt - 0.06), zf - 0.24); b.box(M, 0.3, 0.03, 0.02, st.x, Math.max(st.y + 0.34, s.belt - 0.06), zf - 0.24, 0, -0.42); b.cyl(M, 0.025, 0.025, 0.22, st.x, Math.max(st.y + 0.3, s.belt - 0.1), zf - 0.15, 8, Math.PI / 2 - 0.42)
    } else b.box(M, 0.01, 0.01, 0.01, 0, s.floor + 0.1, 0)
  }), seats = one((b) => {
    // Rückbank
    if (back) { const z = seatOf(s, d).z; b.box(M, s.wid * 0.78, 0.15, 0.5, 0, st.y - 0.09, z + 0.03); b.box(M, s.wid * 0.78, 0.56, 0.14, 0, st.y + 0.26, z - 0.27, 0, -0.14) }
    if (closed) for (const x of [st.x, -st.x]) { const hb = Math.min(0.66, st.top - st.y - 0.34); b.box(M, 0.5, 0.15, 0.52, x, st.y - 0.09, st.z + 0.05); b.box(M, 0.48, hb, 0.14, x, st.y + hb / 2 - 0.02, st.z - 0.27, 0, -0.14); b.box(M, 0.26, 0.16, 0.1, x, st.y + hb + 0.1, st.z - 0.34, 0, -0.14); b.box(M, 0.08, 0.22, 0.44, x + 0.23, st.y - 0.03, st.z + 0.02); b.box(M, 0.08, 0.22, 0.44, x - 0.23, st.y - 0.03, st.z + 0.02) }
    else b.box(M, 0.01, 0.01, 0.01, 0, s.floor + 0.1, 0)
  })
  return { span: d, body, glass, roof, chrome, leafPaint, leafDark, leafGlass, leafChrome, inside, seats }
}

let mats: { shell: T.Material; sky: T.Material; seat: T.Material; panel: T.Material; glass: T.Material } | null = null
const matsOf = (THREE: THREE) => (mats ??= {
  shell: new THREE.MeshStandardMaterial({ color: 0x23262b, roughness: 0.95, side: THREE.BackSide }), sky: new THREE.MeshStandardMaterial({ color: 0x8ea4b2, roughness: 0.9, side: THREE.BackSide }),
  seat: new THREE.MeshStandardMaterial({ color: 0x4a3a30, roughness: 0.8 }), panel: new THREE.MeshStandardMaterial({ color: 0x1d2024, roughness: 0.85 }), glass: new THREE.MeshStandardMaterial({ color: 0x3a4c57, roughness: 0.05, metalness: 0.5, transparent: true, opacity: 0.55 }),
})

/** Maße, nach denen die Figur einsteigt (Autosystem, links = +x) */
export interface DoorDims { w: number; zf: number; zb: number; seat: { x: number; y: number; z: number; top: number } }
export interface DoorRig { dims: DoorDims; /** 0 = zu, 1 = ganz offen */ set(k: number): void; drop(): void }
/** Hat dieses Auto eine Tür zum Öffnen? */
export const hasDoor = (mesh: T.Object3D): boolean => { const u = mesh.userData; return !!u.door ? !!doorSpan((u.door as DoorSrc).shape) : !!u.spec && !!u.win && !u.lean }

/** Netz an der Mittelebene spiegeln (Beifahrerseite) */
function mirrored(g: T.BufferGeometry | null): T.BufferGeometry | null {
  if (!g?.index) return g
  const o = g.clone(), p = o.attributes.position.array, n = o.attributes.normal.array, ix = o.index!.array
  for (let i = 0; i < p.length; i += 3) { p[i] = -p[i]; n[i] = -n[i] }
  for (let i = 0; i < ix.length; i += 3) { const a = ix[i + 1]; ix[i + 1] = ix[i + 2]; ix[i + 2] = a }
  return o
}
/** `back`: Hecktüren statt Fahrertür (nur SWAT-Wagen). `side` −1 = Beifahrerseite, `second` = hintere Tür. Die Maße gelten immer für die linke Seite; rechts wird gespiegelt. */
export function openRig(THREE: THREE, mesh: T.Object3D, back = false, side: 1 | -1 = 1, second = false): DoorRig | null {
  if (isSwat(mesh)) return swatRig(THREE, mesh, back)
  if (!hasDoor(mesh)) return null
  ;(mesh.userData.doorRig as DoorRig | undefined)?.drop()
  const src = mesh.userData.door as DoorSrc | undefined, rig = src ? (second ? cutRig(THREE, mesh, src, side, true) : null) ?? cutRig(THREE, mesh, src, side) : panelRig(THREE, mesh, side, second)
  if (rig) mesh.userData.doorRig = rig
  return rig
}
function cutRig(THREE: THREE, mesh: T.Object3D, src: DoorSrc, side: 1 | -1 = 1, second = false): DoorRig | null {
  const id = `${src.key}${second ? '|h' : ''}`; let k = kits.get(id); if (k === undefined) kits.set(id, (k = makeDoorKit(THREE, src.key, src.shape, second)))
  if (!k) return null
  if (side < 0) { const l = k; let r = kits.get(`${id}|r`); if (!r) kits.set(`${id}|r`, (r = { ...l, body: mirrored(l.body)!, glass: mirrored(l.glass), roof: mirrored(l.roof), chrome: mirrored(l.chrome)! })); k = r }
  const m = matsOf(THREE), cm = carMaterials(THREE), s = src.shape, add = new THREE.Group(), leaf = new THREE.Group(), { zf, zb } = k.span, w = section(s, zf).w
  const old = [src.body, src.glass, src.roof, src.chrome].map((o) => (o ? { o, g: o.geometry } : null))
  src.body.geometry = k.body; if (src.glass && k.glass) src.glass.geometry = k.glass; if (src.roof && k.roof) src.roof.geometry = k.roof; if (src.chrome) src.chrome.geometry = k.chrome
  const mk = (g: T.BufferGeometry | null, mt: T.Material, p: T.Object3D) => { if (g) { const o = new THREE.Mesh(g, mt); o.castShadow = p === leaf; o.receiveShadow = true; p.add(o) } }
  mk(k.body, m.shell, add); mk(k.glass, m.sky, add); mk(k.inside, m.panel, add); mk(k.seats, m.seat, add)
  const half = new THREE.Group(); half.scale.x = side; add.add(half)
  mk(k.leafPaint, src.body.material as T.Material, leaf); mk(k.leafDark, m.panel, leaf); mk(k.leafGlass, m.glass, leaf); mk(k.leafChrome, cm.chrome, leaf)
  leaf.position.set(w, 0, zf); half.add(leaf); mesh.add(add)
  // Flügeltür: dreht sich um die Dachkante nach oben statt nach vorn; die Zahl auf der Tür fährt mit
  const wing = !!mesh.userData.wingDoor, px = s.wid * 0.3, py = s.belt + s.cabH, badge = wing && side > 0 ? mesh.children.find((q) => q.userData.badge === 1) : undefined; if (badge) leaf.attach(badge)
  const up = (o: number) => { const a = 1.25 * o, c = Math.cos(a), q = Math.sin(a), dx = w - px, dy = -py; leaf.rotation.z = a; leaf.position.set(px + dx * c - dy * q, py + dx * q + dy * c, zf) }
  return { dims: { w, zf, zb, seat: seatOf(s, k.span) }, set: (o) => { if (wing) up(o); else leaf.rotation.y = -1.18 * o }, drop: () => { if (badge) { up(0); mesh.attach(badge) } for (const q of old) if (q) q.o.geometry = q.g; mesh.remove(add); if (mesh.userData.doorRig) mesh.userData.doorRig = undefined } }
}
/** Selbst gebaute Autos bestehen aus freien Teilen: Türblatt in Wagenfarbe mit Rahmen vor der Karosserie, dahinter der dunkle Einstieg */
function panelRig(THREE: THREE, mesh: T.Object3D, side: 1 | -1 = 1, second = false): DoorRig {
  const win = mesh.userData.win as { x: number; y: number; z: number }, m = matsOf(THREE), cm = carMaterials(THREE), add = new THREE.Group(), leaf = new THREE.Group()
  const y0 = Math.max(0.22, win.y * 0.32), y1 = win.y, top = y1 + 0.42, L = 1.02, zf = win.z + 0.48, zb = zf - L, w = win.x + 0.03, paint = (mesh.userData.paint as T.Material | undefined) ?? m.panel
  const box = (p: T.Object3D, mt: T.Material, a: number, b: number, c: number, x: number, y: number, z: number, rx = 0) => { const o = new THREE.Mesh(new THREE.BoxGeometry(a, b, c), mt); o.position.set(x, y, z); o.rotation.x = rx; o.castShadow = p === leaf; p.add(o) }
  // Einstieg: dunkle Öffnung, Schweller, Sitz
  box(add, m.panel, 0.03, top - y0, L - 0.04, w - 0.02, (top + y0) / 2, (zf + zb) / 2); box(add, cm.chrome, 0.05, 0.03, L - 0.06, w, y0 + 0.01, (zf + zb) / 2); box(add, m.seat, 0.06, 0.16, 0.5, w + 0.005, y0 + 0.24, zb + 0.4); box(add, m.seat, 0.06, 0.6, 0.14, w + 0.005, y0 + 0.56, zb + 0.16, -0.16)
  box(leaf, paint, 0.05, y1 - y0, L, 0.03, (y1 + y0) / 2, -L / 2); box(leaf, m.panel, 0.03, y1 - y0 - 0.06, L - 0.08, -0.01, (y1 + y0) / 2, -L / 2); box(leaf, m.panel, 0.07, 0.05, L * 0.5, -0.05, y0 + (y1 - y0) * 0.66, -L / 2)
  box(leaf, m.glass, 0.015, top - y1 - 0.03, L - 0.2, 0.02, (top + y1) / 2, -L / 2 - 0.02); box(leaf, paint, 0.035, 0.04, L - 0.16, 0.02, top, -L / 2 - 0.06); box(leaf, paint, 0.035, top - y1, 0.05, 0.02, (top + y1) / 2, -L + 0.03); box(leaf, paint, 0.035, (top - y1) * 1.06, 0.05, 0.02, (top + y1) / 2, -0.09, -0.32)
  box(leaf, cm.chrome, 0.03, 0.03, 0.17, 0.06, y0 + (y1 - y0) * 0.78, -L + 0.17)
  const dz = second ? -1.0 : 0; add.scale.x = side; add.position.z = dz
  leaf.position.set(w, 0, zf); add.add(leaf); mesh.add(add)
  return { dims: { w: win.x, zf: zf + dz, zb: zb + dz, seat: { x: win.x * 0.5, y: Math.max(0.35, y1 - 0.55), z: (zf + zb) / 2 - 0.1 + dz, top: top + 0.15 } }, set: (o) => { leaf.rotation.y = -1.18 * o }, drop: () => { mesh.remove(add); add.traverse((o) => { (o as T.Mesh).geometry?.dispose() }); if (mesh.userData.doorRig) mesh.userData.doorRig = undefined } }
}
