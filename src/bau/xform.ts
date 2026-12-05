import type { Element } from '../features/cars/race/bau'

/** Verschieben / Skalieren / Drehen von Bau-Elementen (reine Mathematik, vom Editor und von Tests genutzt). */
export interface Box { x0: number; x1: number; z0: number; z1: number; y0: number; y1: number }
export interface Xf {
  /** Mittelpunkt (x/z), um den skaliert/gedreht wird */ px: number; pz: number
  /** Boden: Höhen werden um diesen y-Wert skaliert – er selbst bleibt stehen */ fy: number
  sx: number; sz: number; sy: number; dx: number; dz: number; dy: number; rot: number
}
export const XF0 = (px = 0, pz = 0, fy = 0): Xf => ({ px, pz, fy, sx: 1, sz: 1, sy: 1, dx: 0, dz: 0, dy: 0, rot: 0 })

export function boxOf(e: Element): Box {
  const pts: Array<[number, number]> = []
  let y0 = 0, y1 = 0
  if (e.t === 'wand') { const r = e.dicke / 2; for (const p of [e.a, e.b]) for (const [ax, az] of [[-r, -r], [r, -r], [-r, r], [r, r]]) pts.push([p[0] + ax, p[1] + az]); y0 = e.y0; y1 = e.y0 + e.h }
  else if (e.t === 'flaeche') { pts.push(...e.pts); y0 = e.y; y1 = e.y + e.dicke }
  else if (e.t === 'treppe') { const r = e.breite / 2; for (const p of [e.a, e.b]) for (const [ax, az] of [[-r, -r], [r, -r], [-r, r], [r, r]]) pts.push([p[0] + ax, p[1] + az]); y0 = Math.min(e.y0, e.y1); y1 = Math.max(e.y0, e.y1) }
  else if (e.t === 'moebel') {
    const a = (e.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
    for (const [u, v] of [[-1, -1], [1, -1], [-1, 1], [1, 1]]) pts.push([e.x + (u * e.w * c) / 2 - (v * e.d * s) / 2, e.z + (u * e.w * s) / 2 + (v * e.d * c) / 2])
    y0 = e.y; y1 = e.y + e.h
  } else { pts.push([e.x, e.z]); y0 = e.y; y1 = e.y }
  const b: Box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0, y1 }
  for (const [x, z] of pts) { b.x0 = Math.min(b.x0, x); b.x1 = Math.max(b.x1, x); b.z0 = Math.min(b.z0, z); b.z1 = Math.max(b.z1, z) }
  return b
}
export function boxOfAll(es: Element[]): Box | null {
  if (!es.length) return null
  const r: Box = { x0: Infinity, x1: -Infinity, z0: Infinity, z1: -Infinity, y0: Infinity, y1: -Infinity }
  for (const e of es) { const b = boxOf(e); r.x0 = Math.min(r.x0, b.x0); r.x1 = Math.max(r.x1, b.x1); r.z0 = Math.min(r.z0, b.z0); r.z1 = Math.max(r.z1, b.z1); r.y0 = Math.min(r.y0, b.y0); r.y1 = Math.max(r.y1, b.y1) }
  return r
}

const round = (v: number) => Math.round(v * 1000) / 1000
/** Verändert `e` direkt: erst skalieren (x/z um den Mittelpunkt, y um den Boden), dann drehen, dann verschieben. */
export function applyXf(e: Element, o: Xf): void {
  const c = Math.cos(o.rot), s = Math.sin(o.rot)
  const pt = (p: [number, number]) => {
    const x = (p[0] - o.px) * o.sx, z = (p[1] - o.pz) * o.sz
    p[0] = round(o.px + c * x - s * z + o.dx); p[1] = round(o.pz + s * x + c * z + o.dz)
  }
  const yy = (y: number) => round(o.fy + (y - o.fy) * o.sy + o.dy)
  /** Länge einer Strecke mit Richtung (ux,uz) nach der Skalierung */
  const len = (ux: number, uz: number) => Math.hypot(ux * o.sx, uz * o.sz)
  if (e.t === 'wand') {
    const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1
    const ratio = len(dx / L, dz / L)
    e.dicke = round(Math.max(0.05, e.dicke * len(-dz / L, dx / L)))
    for (const q of e.auf ?? []) q.s = round(q.s * ratio)
    pt(e.a); pt(e.b)
    const top = yy(e.y0 + e.h); e.y0 = yy(e.y0); e.h = round(Math.max(0.1, top - e.y0))
  } else if (e.t === 'flaeche') {
    e.pts.forEach(pt); e.y = yy(e.y)
  } else if (e.t === 'treppe') {
    const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1
    e.breite = round(Math.max(0.5, e.breite * len(-dz / L, dx / L)))
    pt(e.a); pt(e.b); e.y0 = yy(e.y0); e.y1 = yy(e.y1)
  } else if (e.t === 'moebel') {
    const a = (e.rot * Math.PI) / 180, ux = Math.cos(a), uz = Math.sin(a)
    e.w = round(Math.max(0.05, e.w * len(ux, uz))); e.d = round(Math.max(0.02, e.d * len(-uz, ux)))
    const top = yy(e.y + e.h), p: [number, number] = [e.x, e.z]; pt(p); e.x = p[0]; e.z = p[1]
    e.y = yy(e.y); e.h = round(Math.max(0.02, top - e.y)); e.rot = round(e.rot + (o.rot * 180) / Math.PI)
  } else {
    const p: [number, number] = [e.x, e.z]; pt(p); e.x = p[0]; e.z = p[1]; e.y = yy(e.y)
  }
}
