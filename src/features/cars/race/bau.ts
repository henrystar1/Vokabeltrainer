import type * as T from 'three'
import { MOEBEL } from './moebel'

/** Baukasten-Dokument (vom Editor `editor.html` erzeugt, vom Spiel geladen). Koordinaten = Spielkoordinaten in Metern, y nach oben. */
export type Mat = string // '#rrggbb' oder 'glas'
export interface Oeffnung { art: 'tuer' | 'fenster'; /** Abstand der Mitte vom Wandanfang A in m */ s: number; breite: number; /** Unterkante über der Wand-Unterkante */ y0: number; h: number }
export interface Wand { t: 'wand'; a: [number, number]; b: [number, number]; y0: number; h: number; dicke: number; mat: Mat; auf?: Oeffnung[] }
/** Boden / Decke / Dach: waagerechte Fläche; y = Unterkante, Oberkante = y + dicke */
export interface Flaeche { t: 'flaeche'; pts: Array<[number, number]>; y: number; dicke: number; mat: Mat }
/** Treppe/Rampe von A (Höhe y0) nach B (Höhe y1), begehbar */
export interface Treppe { t: 'treppe'; a: [number, number]; b: [number, number]; breite: number; y0: number; y1: number; mat: Mat }
export interface Lern { t: 'lern'; x: number; z: number; y: number; name: string }
/** Möbelstück (siehe moebel.ts): Mitte x/z, Höhe über Boden y, Größe w (Breite) × d (Tiefe) × h, Drehung rot in Grad */
export interface Moebel { t: 'moebel'; art: string; x: number; z: number; y: number; w: number; d: number; h: number; rot: number; mat: Mat }
export type Element = Wand | Flaeche | Treppe | Lern | Moebel
export interface BauDoc { version: 1; name: string; elemente: Element[] }

export const newDoc = (name = 'Neu'): BauDoc => ({ version: 1, name, elemente: [] })

const num = (v: unknown, d: number): number => (typeof v === 'number' && isFinite(v) ? v : d)
const pt = (v: unknown): [number, number] | null => (Array.isArray(v) && v.length >= 2 && typeof v[0] === 'number' && typeof v[1] === 'number' && isFinite(v[0]) && isFinite(v[1]) ? [v[0], v[1]] : null)
const mat = (v: unknown): Mat => (typeof v === 'string' && (v === 'glas' || /^#[0-9a-fA-F]{6}$/.test(v)) ? v : '#cccccc')

/** Liest unbekanntes JSON in ein sauberes Dokument (kaputte Einträge werden übersprungen). */
export function parseDoc(raw: unknown): BauDoc {
  const o = (raw ?? {}) as { name?: unknown; elemente?: unknown }
  const doc = newDoc(typeof o.name === 'string' ? o.name : 'Neu')
  if (!Array.isArray(o.elemente)) return doc
  for (const e0 of o.elemente) {
    const e = e0 as Record<string, unknown>
    if (e?.t === 'wand') {
      const a = pt(e.a), b = pt(e.b); if (!a || !b) continue
      const auf = Array.isArray(e.auf) ? (e.auf as Array<Record<string, unknown>>).map((q): Oeffnung => ({ art: q.art === 'fenster' ? 'fenster' : 'tuer', s: num(q.s, 1), breite: Math.max(0.2, num(q.breite, 1.2)), y0: Math.max(0, num(q.y0, 0)), h: Math.max(0.2, num(q.h, 2.1)) })) : []
      doc.elemente.push({ t: 'wand', a, b, y0: num(e.y0, 0), h: Math.max(0.1, num(e.h, 3)), dicke: Math.max(0.05, num(e.dicke, 0.3)), mat: mat(e.mat), auf })
    } else if (e?.t === 'flaeche') {
      const pts = Array.isArray(e.pts) ? e.pts.map(pt).filter((p): p is [number, number] => !!p) : []
      if (pts.length < 3) continue
      doc.elemente.push({ t: 'flaeche', pts, y: num(e.y, 0), dicke: Math.max(0.02, num(e.dicke, 0.2)), mat: mat(e.mat) })
    } else if (e?.t === 'treppe') {
      const a = pt(e.a), b = pt(e.b); if (!a || !b) continue
      doc.elemente.push({ t: 'treppe', a, b, breite: Math.max(0.5, num(e.breite, 2)), y0: num(e.y0, 0), y1: num(e.y1, 3), mat: mat(e.mat) })
    } else if (e?.t === 'moebel') {
      const art = typeof e.art === 'string' ? MOEBEL[e.art] : undefined; if (!art) continue
      doc.elemente.push({ t: 'moebel', art: e.art as string, x: num(e.x, 0), z: num(e.z, 0), y: num(e.y, art.y ?? 0), w: Math.max(0.05, num(e.w, art.w)), d: Math.max(0.02, num(e.d, art.d)), h: Math.max(0.02, num(e.h, art.h)), rot: num(e.rot, 0), mat: mat(e.mat === undefined ? art.main : e.mat) })
    } else if (e?.t === 'lern') {
      doc.elemente.push({ t: 'lern', x: num(e.x, 0), z: num(e.z, 0), y: num(e.y, 0), name: typeof e.name === 'string' && e.name ? e.name : 'Klassenraum' })
    }
  }
  return doc
}

/** Ein Wandstück (orientierter Quader): Mitte, Halblängen entlang/quer, Winkel (Richtung der Wand), y-Bereich */
export interface Piece { cx: number; cz: number; hx: number; hz: number; ux: number; uz: number; y0: number; y1: number; glass?: boolean; pane?: boolean }

/** Zerlegt eine Wand in Stücke um Türen/Fenster herum. Die Wand ragt an beiden Enden um die halbe Dicke hinaus (saubere Ecken). */
export function wallPieces(w: Wand, tuerExtra = 0): Piece[] {
  const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz)
  if (L < 1e-6) return []
  const ux = dx / L, uz = dz / L, e = w.dicke / 2, total = L + 2 * e
  const at = (s: number) => ({ x: w.a[0] + ux * (s - e), z: w.a[1] + uz * (s - e) }) // s ∈ [0, total], 0 = e vor A
  const ops = (w.auf ?? []).map((o) => { const x = o.art === 'tuer' ? tuerExtra : 0; return { ...o, s0: Math.max(0, o.s + e - o.breite / 2 - x), s1: Math.min(total, o.s + e + o.breite / 2 + x) } }).filter((o) => o.s1 > o.s0).sort((p, q) => p.s0 - q.s0)
  const out: Piece[] = []
  const glass = w.mat === 'glas'
  const add = (s0: number, s1: number, y0: number, y1: number, pane = false) => {
    if (s1 - s0 < 0.01 || y1 - y0 < 0.01) return
    const c = at((s0 + s1) / 2)
    out.push({ cx: c.x, cz: c.z, hx: (s1 - s0) / 2, hz: pane ? Math.min(0.04, w.dicke / 2) : w.dicke / 2, ux, uz, y0, y1, glass: glass || pane, pane })
  }
  const top = w.y0 + w.h
  let s = 0
  for (const o of ops) {
    add(s, o.s0, w.y0, top)
    const oy0 = Math.min(top, w.y0 + o.y0), oy1 = Math.min(top, oy0 + o.h)
    add(o.s0, o.s1, w.y0, oy0)
    add(o.s0, o.s1, oy1, top)
    if (o.art === 'fenster') add(o.s0, o.s1, oy0, oy1, true)
    s = Math.max(s, o.s1)
  }
  add(s, total, w.y0, top)
  return out
}

export interface Surface { kind: 'flat' | 'ramp'; poly?: number[]; h?: number; cx?: number; cz?: number; ux?: number; uz?: number; len?: number; hw?: number; ya?: number; yb?: number; x0: number; x1: number; z0: number; z1: number }

/** Die Spielfigur/das Auto hat einen Kollisionsradius (~0.6 m) – eine 1,8-m-Tür ließ nur 0,6 m Spielraum. Für die Kollision wird die Türöffnung je Seite um so viel breiter (nur Kollision, nicht die Optik). */
const TUER_SPIEL = 0.5

/** Alles, was das Spiel für Kollision und Begehen braucht */
export function deriveBau(doc: BauDoc): { obbs: Piece[]; surfaces: Surface[]; lern: Array<{ x: number; z: number; y: number; name: string }> } {
  const obbs: Piece[] = [], surfaces: Surface[] = [], lern: Array<{ x: number; z: number; y: number; name: string }> = []
  for (const e of doc.elemente) {
    if (e.t === 'wand') for (const p of wallPieces(e, TUER_SPIEL)) { if (!p.pane) obbs.push(p) }
    else if (e.t === 'flaeche') {
      const poly: number[] = []; let x0 = Infinity, x1 = -Infinity, z0 = Infinity, z1 = -Infinity
      for (const [x, z] of e.pts) { poly.push(x, z); x0 = Math.min(x0, x); x1 = Math.max(x1, x); z0 = Math.min(z0, z); z1 = Math.max(z1, z) }
      surfaces.push({ kind: 'flat', poly, h: e.y + e.dicke, x0, x1, z0, z1 })
    } else if (e.t === 'treppe') {
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz); if (L < 0.1) continue
      const ux = dx / L, uz = dz / L, hw = e.breite / 2
      const xs = [e.a[0] - uz * hw, e.a[0] + uz * hw, e.b[0] - uz * hw, e.b[0] + uz * hw], zs = [e.a[1] + ux * hw, e.a[1] - ux * hw, e.b[1] + ux * hw, e.b[1] - ux * hw]
      surfaces.push({ kind: 'ramp', cx: e.a[0], cz: e.a[1], ux, uz, len: L, hw, ya: e.y0, yb: e.y1, x0: Math.min(...xs), x1: Math.max(...xs), z0: Math.min(...zs), z1: Math.max(...zs) })
    } else if (e.t === 'moebel') {
      if (MOEBEL[e.art]?.solid) { const r = (e.rot * Math.PI) / 180; obbs.push({ cx: e.x, cz: e.z, hx: e.w / 2, hz: e.d / 2, ux: Math.cos(r), uz: Math.sin(r), y0: e.y, y1: e.y + e.h }) }
    } else lern.push({ x: e.x, z: e.z, y: e.y, name: e.name })
  }
  return { obbs, surfaces, lern }
}

const inPoly = (poly: number[], x: number, z: number): boolean => {
  let ins = false
  for (let i = 0, j = poly.length - 2; i < poly.length; j = i, i += 2) {
    const xi = poly[i], zi = poly[i + 1], xj = poly[j], zj = poly[j + 1]
    if ((zi > z) !== (zj > z) && x < ((xj - xi) * (z - zi)) / (zj - zi) + xi) ins = !ins
  }
  return ins
}
/** Höhe der begehbaren Fläche bei (x, z) oder −Infinity */
export function surfaceHeight(s: Surface, x: number, z: number): number {
  if (x < s.x0 || x > s.x1 || z < s.z0 || z > s.z1) return -Infinity
  if (s.kind === 'flat') return inPoly(s.poly!, x, z) ? s.h! : -Infinity
  const dx = x - s.cx!, dz = z - s.cz!, u = dx * s.ux! + dz * s.uz!, v = -dx * s.uz! + dz * s.ux!
  if (u < 0 || u > s.len! || Math.abs(v) > s.hw!) return -Infinity
  return s.ya! + (s.yb! - s.ya!) * (u / s.len!)
}

const css = (m: Mat) => (m === 'glas' ? 0x9fd4ef : parseInt(m.slice(1), 16))

/** Baut die 3D-Gruppe (Spiel und Editor-Vorschau nutzen dasselbe) */
export function buildBauGroup(THREE: typeof T, doc: BauDoc): T.Group {
  const g = new THREE.Group(); g.name = doc.name
  const cache = new Map<string, T.MeshStandardMaterial>()
  const material = (m: Mat, pane = false): T.MeshStandardMaterial => {
    const k = (pane ? 'p' : '') + m
    let q = cache.get(k)
    if (!q) {
      q = m === 'glas' || pane ? new THREE.MeshStandardMaterial({ color: 0x9fd4ef, transparent: true, opacity: 0.32, roughness: 0.05, metalness: 0.2, depthWrite: false, side: THREE.DoubleSide }) : new THREE.MeshStandardMaterial({ color: css(m), roughness: 0.85 })
      cache.set(k, q)
    }
    return q
  }
  doc.elemente.forEach((e, i) => {
    if (e.t === 'wand') {
      const grp = new THREE.Group(); grp.name = `wand_${i}`
      for (const p of wallPieces(e)) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(p.hx * 2, p.y1 - p.y0, p.hz * 2), material(e.mat, p.pane))
        m.position.set(p.cx, (p.y0 + p.y1) / 2, p.cz); m.rotation.y = -Math.atan2(p.uz, p.ux); m.castShadow = false; grp.add(m)
      }
      g.add(grp)
    } else if (e.t === 'flaeche') {
      const sh = new THREE.Shape(e.pts.map(([x, z]) => new THREE.Vector2(x, -z)))
      const geo = new THREE.ExtrudeGeometry(sh, { depth: e.dicke, bevelEnabled: false }); geo.rotateX(-Math.PI / 2); geo.translate(0, e.y, 0)
      const m = new THREE.Mesh(geo, material(e.mat)); m.name = `flaeche_${i}`; g.add(m)
    } else if (e.t === 'treppe') {
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz); if (L < 0.1) return
      const dh = e.y1 - e.y0, n = Math.max(1, Math.ceil(Math.abs(dh) / 0.18)), grp = new THREE.Group(); grp.name = `treppe_${i}`
      const ang = -Math.atan2(dz, dx)
      for (let k = 0; k < n; k++) {
        const top = e.y0 + (dh * (k + 1)) / n, bot = Math.min(e.y0, top) - 0.0, hgt = Math.max(0.05, Math.abs(top - bot))
        const s0 = (L * k) / n, s1 = (L * (k + 1)) / n, c = (s0 + s1) / 2
        const m = new THREE.Mesh(new THREE.BoxGeometry(L / n, hgt, e.breite), material(e.mat))
        m.position.set(e.a[0] + (dx / L) * c, bot + hgt / 2, e.a[1] + (dz / L) * c); m.rotation.y = ang; grp.add(m)
      }
      g.add(grp)
    } else if (e.t === 'moebel') {
      const art = MOEBEL[e.art]; if (!art) return
      const grp = new THREE.Group(); grp.name = `moebel_${e.art}_${i}`
      for (const [cx, cz, sx, sz, y0, y1, c] of art.parts) {
        const m = new THREE.Mesh(new THREE.BoxGeometry(sx * e.w, (y1 - y0) * e.h, sz * e.d), material(c ?? e.mat))
        m.position.set(cx * e.w, ((y0 + y1) / 2) * e.h, cz * e.d); grp.add(m)
      }
      grp.position.set(e.x, e.y, e.z); grp.rotation.y = (-e.rot * Math.PI) / 180
      g.add(grp)
    }
  })
  return g
}
