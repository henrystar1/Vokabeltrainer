import type * as T from 'three'
import type { Batch } from './gfx/meshKit'
import { buildCarParts, type CarShape } from './carMesh'
import type { FixKind } from './shopPlan'
import type { StationId } from './factory'

type THREE = typeof T
export interface FabMats { M: (c: number, r?: number, m?: number, em?: number) => T.Material; steel: T.Material; dark: T.Material; chrome: T.Material; lamp: T.Material; glass: T.Material; sign: (a: string, b: string, w: number, h: number, bg: string, fg: string) => T.Material }
const YEL = 0xe8b21e, BLUE = 0x2b5f8f

/** Feste Teile der Maschinen (eigenes Koordinatensystem, Vorderseite −z) */
export function drawFactoryFix(THREE: THREE, b: Batch, k: FixKind, [w, d, h]: readonly [number, number, number], q: FabMats): void {
  const { M, steel, dark, chrome, lamp } = q, body = M(BLUE, 0.5, 0.25), yel = M(YEL, 0.55), grey = M(0x8b9197, 0.5, 0.4)
  const box = (m: T.Material, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry = 0, rx = 0, rz = 0) => b.box(m, sx, sy, sz, x, y, z, ry, rx, rz)
  const stripes = (sx: number, sz: number) => { const n = Math.round(sx / 0.5); for (let i = 0; i < n; i++) for (const s of [-1, 1]) box(i % 2 ? dark : yel, -sx / 2 + (i + 0.5) * (sx / n), 0.012, s * sz / 2, sx / n, 0.012, 0.16) }
  const plate = (t: string, sub: string, y: number, z: number, sw: number) => b.geo(new THREE.PlaneGeometry(sw, sw / 5), q.sign(t, sub, sw, sw / 5, '#1a2733', '#ffd24a'), 0, y, z, Math.PI)
  if (k === 'terminal') { box(grey, 0, 0.5, 0, w * 0.8, 1, d * 0.7); box(dark, 0, 1.12, -0.05, w, 0.1, d, 0, 0.35); for (const s of [-0.45, 0.45]) box(M(0x2ec4d6, 0.3, 0, 0.9), s, 1.6, 0.2, 0.78, 0.5, 0.03, 0, 0.12); for (const s of [-0.45, 0.45]) box(dark, s, 1.6, 0.235, 0.86, 0.58, 0.05, 0, 0.12); for (let i = 0; i < 6; i++) box(i % 3 ? yel : M(0xc8322a, 0.5, 0, 0.5), -0.6 + i * 0.24, 1.19, -0.14, 0.1, 0.05, 0.1, 0, 0.35); plate('AUFTRÄGE', '', 2.35, 0.1, 1.9); box(steel, 0, 2.1, 0.16, 0.06, 0.9, 0.06) }
  else if (k === 'steelrack') { for (const x of [-1, 0, 1]) for (const z of [-1, 1]) box(M(0x2f5d9b, 0.5, 0.3), x * (w / 2 - 0.06), h / 2, z * (d / 2 - 0.06), 0.12, h, 0.12); for (let r = 0; r < 4; r++) { const y = 0.35 + r * 0.9; box(yel, 0, y, 0, w, 0.09, d); for (let i = 0; i < 7; i++) { const x = -w / 2 + 0.55 + i * ((w - 1.1) / 6); if ((i + r) % 3 === 0) box(M(0xa97b4a, 0.85), x, y + 0.3, 0, 0.7, 0.5, d * 0.7); else if ((i + r) % 3 === 1) for (let c = 0; c < 5; c++) box(steel, x, y + 0.08 + c * 0.05, 0, 0.75, 0.035, d * 0.8); else for (let c = 0; c < 3; c++) b.geo(new THREE.CylinderGeometry(0.09, 0.09, d * 0.9, 14), chrome, x - 0.2 + c * 0.2, y + 0.14, 0, 0, Math.PI / 2) } } plate('MATERIAL', '', h + 0.35, -d / 2, 2.6) }
  else if (k === 'press') { stripes(w + 0.8, d + 0.8); box(body, 0, 0.45, 0, w, 0.9, d); box(steel, 0, 0.95, 0, w * 0.72, 0.12, d * 0.7); for (const x of [-1, 1]) { box(body, x * (w / 2 - 0.35), h / 2, 0, 0.7, h, d * 0.85); b.geo(new THREE.CylinderGeometry(0.1, 0.1, h - 2, 14), chrome, x * (w / 2 - 0.95), h / 2 + 0.4, -d * 0.2) } box(body, 0, h - 0.6, 0, w, 1.2, d); b.geo(new THREE.CylinderGeometry(0.45, 0.45, 1, 22), dark, 0, h + 0.3, 0); box(yel, 0, h - 1.15, -d / 2 - 0.01, w, 0.16, 0.04); plate('PRESSE', '400 t', h - 0.55, -d / 2 - 0.03, 2.4); for (const s of [-1, 1]) box(lamp, s * (w / 2 - 0.2), h + 0.12, -d / 2 + 0.2, 0.2, 0.24, 0.2) }
  else if (k === 'weldcell') { stripes(w + 0.6, d + 0.6); box(grey, 0, 0.4, 0, 2.2, 0.8, 1.4); box(steel, 0, 0.84, 0, 2.4, 0.08, 1.6); for (const x of [-1, 1]) { box(yel, x * (w / 2 - 0.06), h / 2, -d / 2 + 0.06, 0.12, h, 0.12); box(yel, x * (w / 2 - 0.06), h / 2, d / 2 - 0.06, 0.12, h, 0.12); b.box(q.glass, 0.04, h - 0.6, d - 0.3, x * (w / 2 - 0.06), h / 2, 0) } b.box(M(0x9a5b16, 0.6), w - 0.3, h - 0.6, 0.05, 0, h / 2, d / 2 - 0.06); box(yel, 0, h, -d / 2 + 0.06, w, 0.12, 0.12); box(yel, 0, h, d / 2 - 0.06, w, 0.12, 0.12); plate('SCHWEISSEN', '', h + 0.35, -d / 2, 2.8); box(M(0xb3261e, 0.5), 2, 0.75, 1.5, 0.5, 1.5, 0.5); b.geo(new THREE.CylinderGeometry(0.16, 0.16, 1.3, 16), M(0x3f7f5a, 0.4, 0.3), -2, 0.65, 1.5) }
  else if (k === 'paintbooth') { const wall = M(0xd9dde0, 0.6); box(wall, 0, h / 2, d / 2 - 0.08, w, h, 0.16); for (const x of [-1, 1]) box(wall, x * (w / 2 - 0.08), h / 2, 0.2, 0.16, h, d - 0.4); box(wall, 0, h - 0.08, 0, w, 0.16, d); box(M(0x4a4e52, 0.9), 0, 0.02, 0, w - 0.4, 0.03, d - 0.3); for (let i = 0; i < 14; i++) box(dark, -w / 2 + 0.4 + i * ((w - 0.8) / 13), 0.045, 0, 0.05, 0.02, d - 0.5); for (const x of [-1.6, 1.6]) box(lamp, x, h - 0.2, 0, 0.3, 0.06, d - 1); box(steel, 0, 0.5, 0.2, 0.12, 1, 0.12); box(steel, 0, 1, 0.2, 1.5, 0.08, 1); for (let i = 0; i < 5; i++) b.geo(new THREE.CylinderGeometry(0.16, 0.16, 0.34, 16), M([0xc81e1e, 0x1d5fd0, 0xe0a020, 0x15803d, 0xf2f2ee][i], 0.4), -w / 2 + 0.6 + i * 0.42, 0.2, d / 2 - 0.5); b.geo(new THREE.CylinderGeometry(0.35, 0.35, 5.4, 16), steel, w / 2 - 0.9, h + 2.6, d / 2 - 0.9); plate('LACKIEREREI', '', h + 0.4, -d / 2 + 0.02, 3) }
  else if (k === 'shipping') { stripes(w, d); for (let i = 0; i < 9; i++) b.geo(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 12), chrome, 0, 0.8, -d / 2 + 0.4 + i * 0.42, 0, 0, Math.PI / 2); for (const x of [-0.82, 0.82]) { box(body, x, 0.72, 0, 0.1, 0.2, d - 0.3); for (const z of [-1, 1]) box(body, x, 0.35, z * (d / 2 - 0.5), 0.1, 0.7, 0.1) } for (const [x, y, z] of [[1.5, 0.35, 0.9], [1.5, 1.0, 0.9], [-1.5, 0.35, 1.1]] as const) { box(M(0xb98a55, 0.85), x, y, z, 0.7, 0.6, 0.8); box(M(0xe6d3a8, 0.8), x, y + 0.305, z, 0.12, 0.01, 0.82) } plate('VERSAND', '', 2.4, d / 2 - 0.2, 2.4); box(steel, 0, 1.6, d / 2 - 0.14, 0.08, 1.5, 0.08) }
  else if (k === 'line') { box(M(0x33373c, 0.8), 0, 0.12, 0, w, 0.24, d * 0.55); for (const s of [-1, 1]) { box(yel, 0, 0.16, s * d * 0.3, w, 0.2, 0.1) } const n = Math.round(w / 1.2); for (let i = 0; i < n; i++) box(steel, -w / 2 + (i + 0.5) * (w / n), 0.25, 0, 0.5, 0.02, d * 0.5); for (let i = 0; i < 4; i++) { const x = -w / 2 + 7 + i * ((w - 14) / 3); for (const s of [-1, 1]) box(grey, x, 1.9, s * (d / 2 - 0.1), 0.2, 3.8, 0.2); box(grey, x, 3.8, 0, 0.2, 0.2, d); box(lamp, x, 3.68, 0, 0.12, 0.05, d - 1) } }
}

export interface FactoryFx { group: T.Group; /** Maschine reagiert auf einen Treffer */ pulse: (st: StationId) => void; tick: (now: number, dt: number) => void }
/** Bewegliche Teile: Pressstempel, Schweißroboter, Autos auf dem Montageband */
export function buildFactoryFx(THREE: THREE, fl: number, at: Record<'presse' | 'schweiss' | 'band', { u: number; v: number }>, len: number, q: FabMats): FactoryFx {
  const group = new THREE.Group(), pulseT: Partial<Record<StationId, number>> = {}
  const head = new THREE.Mesh(new THREE.BoxGeometry(2.5, 0.7, 1.9), q.steel); head.position.set(at.presse.u, fl + 3.3, at.presse.v); const ram = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.3, 1.8, 20), q.chrome); ram.position.y = 1.2; head.add(ram); group.add(head)
  const robot = (color: number): { g: T.Group; a: T.Group; b: T.Group } => {
    const g = new THREE.Group(), a = new THREE.Group(), b = new THREE.Group(), m = q.M(color, 0.45, 0.1), add = (p: T.Object3D, geo: T.BufferGeometry, mt: T.Material, x: number, y: number, z: number, rx = 0, rz = 0) => { const o = new THREE.Mesh(geo, mt); o.position.set(x, y, z); o.rotation.set(rx, 0, rz); p.add(o) }
    add(g, new THREE.CylinderGeometry(0.34, 0.4, 0.5, 20), q.dark, 0, 0.25, 0); add(g, new THREE.CylinderGeometry(0.28, 0.3, 0.5, 20), m, 0, 0.72, 0); a.position.y = 0.95; g.add(a); add(a, new THREE.BoxGeometry(0.26, 1.15, 0.3), m, 0, 0.5, 0); add(a, new THREE.CylinderGeometry(0.2, 0.2, 0.4, 18), q.dark, 0, 0, 0, 0, Math.PI / 2); add(a, new THREE.CylinderGeometry(0.17, 0.17, 0.38, 18), q.dark, 0, 1.05, 0, 0, Math.PI / 2)
    b.position.y = 1.05; a.add(b); add(b, new THREE.BoxGeometry(0.2, 0.22, 1.1), m, 0, 0.02, -0.5); add(b, new THREE.CylinderGeometry(0.05, 0.02, 0.34, 10), q.chrome, 0, -0.16, -1.08); return { g, a, b }
  }
  const weld = robot(0xe8761a); weld.g.position.set(at.schweiss.u, fl, at.schweiss.v + 1.35); group.add(weld.g)
  const arms = [-1, 1].flatMap((s) => [0, 1].map((i) => { const r = robot(0xe8761a); r.g.position.set(at.band.u - len / 2 + 13 + i * (len - 26) * 0.6 + (s > 0 ? 2.4 : 0), fl, at.band.v - s * 2.1); r.g.rotation.y = s > 0 ? Math.PI : 0; r.g.userData.y0 = r.g.rotation.y; group.add(r.g); return r }))
  const S: CarShape = { len: 4.4, wid: 1.8, floor: 0.23, belt: 0.95, cabLen: 2.7, cabH: 0.6, cabZ: -0.25, rakeF: 0.8, rakeR: 0.6, nose: 0.76, tail: 0.92, wheelR: 0.36, wheelW: 0.24, axF: 1.5, axR: -1.5 }, COL = ['#b91c1c', '#1d4ed8', '#e2e8f0', '#15803d', '#ca8a04']
  const cars = COL.map((c) => { const p = buildCarParts(THREE, 'fabrik', S, c); p.group.rotation.y = Math.PI / 2; p.group.position.y = fl + 0.14; group.add(p.group); return { ...p, base: p.paint.color.clone(), raw: new THREE.Color(0x8d949a) } })
  return {
    group, pulse: (st) => { pulseT[st] = performance.now() },
    tick(now) {
      const s = now / 1000, k = (st: StationId, ms: number) => { const e = (now - (pulseT[st] ?? -1e9)) / ms; return e >= 0 && e < 1 ? Math.sin(e * Math.PI) : 0 }
      head.position.y = fl + 3.3 - k('presse', 700) * 1.75
      const w = k('schweiss', 800); weld.a.rotation.x = -0.25 - w * 0.3; weld.b.rotation.x = -0.15 - w * 0.22; weld.g.rotation.y = Math.sin(s * 0.7) * 0.16 + Math.sin(s * 22) * 0.02 * w
      arms.forEach((r, i) => { const t = s * 1.1 + i * 1.7; r.a.rotation.x = -0.3 + Math.sin(t) * 0.22; r.b.rotation.x = -0.25 + Math.sin(t * 1.6) * 0.25; r.g.rotation.y = (r.g.userData.y0 as number) + Math.sin(t * 0.6) * 0.45 })
      // Montageband: vorn rohes Blech, nach der ersten Station lackiert, dann Räder
      cars.forEach((c, i) => { const f = ((s * 0.9 + (i * len) / cars.length) % len) / len; c.group.position.x = at.band.u - len / 2 + f * len; c.group.position.z = at.band.v; c.group.scale.setScalar(f < 0.03 ? f / 0.03 + 0.001 : f > 0.97 ? (1 - f) / 0.03 + 0.001 : 1); c.paint.color.copy(f > 0.4 ? c.base : c.raw); for (const x of c.wheels) x.visible = f > 0.65 })
    },
  }
}
