import * as THREE from 'three'
import { buildBauGroup, newDoc, parseDoc, type BauDoc, type Element, type Flaeche, type Lern, type Oeffnung, type Treppe, type Wand } from '../features/cars/race/bau'
import { ALTE_GEBAEUDE, SCHOOL_AREA, schulStart } from './schulStart'

type Tool = 'sel' | 'wand' | 'flaeche' | 'treppe' | 'tuer' | 'fenster' | 'lern'
type P = [number, number]
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const side = $('side'), c2 = $<HTMLCanvasElement>('c2'), c3 = $('c3'), info = $('info'), hint = $('hint')
const ctx = c2.getContext('2d')!

// ---------- Zustand ----------
let doc: BauDoc = newDoc('Neu')
let sel: { i: number; v?: number } | null = null // v = gegriffener Punkt (0/1 bei Wand/Treppe, Index bei Fläche)
let tool: Tool = 'sel'
let pend: P[] = []
let hover: P | null = null
let view = { vx: (SCHOOL_AREA.x0 + SCHOOL_AREA.x1) / 2, vz: (SCHOOL_AREA.z0 + SCHOOL_AREA.z1) / 2, k: 3 }
const def = { dicke: 0.3, h: 3.2, y0: 0, color: '#e8e2d4', glas: false, snap: 0.5, kette: false, oBreite: 1.2, oH: 2.1, oY0: 0, fDicke: 0.25, fY: 3.2, tBreite: 2, tY1: 3.4, cut: -1, alt: true, grid: true }
let under: { img: HTMLImageElement; x: number; z: number; w: number; a: number } | null = null
let mode3d = false
const undo: string[] = [], redo: string[] = []
const mat = () => (def.glas ? 'glas' : def.color)

const KEY = 'bau-editor-doc'
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(doc)) } catch { /* privat */ } }
const snapshot = () => { undo.push(JSON.stringify(doc)); if (undo.length > 100) undo.shift(); redo.length = 0 }
const commit = () => { save(); dirty3 = true; draw(); panel() }
const fmt = (v: number) => (Math.round(v * 100) / 100).toString()

// ---------- Koordinaten ----------
const W = () => c2.width, H = () => c2.height
const toS = (x: number, z: number): P => [W() / 2 - view.k * (x - view.vx), H() / 2 - view.k * (z - view.vz)]
const toW = (sx: number, sy: number): P => [view.vx - (sx - W() / 2) / view.k, view.vz - (sy - H() / 2) / view.k]

function snapPt(w: P, free: boolean, from?: P, angle = false): P {
  if (!free) {
    // an vorhandene Punkte einrasten
    let best: P | null = null, bd = 12 / view.k
    const test = (p: P) => { const d = Math.hypot(p[0] - w[0], p[1] - w[1]); if (d < bd) { bd = d; best = p } }
    for (const e of doc.elemente) {
      if (e.t === 'wand' || e.t === 'treppe') { test(e.a); test(e.b) } else if (e.t === 'flaeche') e.pts.forEach(test)
    }
    if (best) return best
  }
  let [x, z] = w
  if (angle && from) {
    const d = Math.hypot(x - from[0], z - from[1]), a = Math.round(Math.atan2(z - from[1], x - from[0]) / (Math.PI / 12)) * (Math.PI / 12)
    const L = def.snap > 0 ? Math.round(d / def.snap) * def.snap : d
    return [from[0] + Math.cos(a) * L, from[1] + Math.sin(a) * L]
  }
  if (!free && def.snap > 0) { x = Math.round(x / def.snap) * def.snap; z = Math.round(z / def.snap) * def.snap }
  return [x, z]
}

// ---------- Zeichnen ----------
function resize() { const r = c2.getBoundingClientRect(); c2.width = Math.max(1, Math.floor(r.width)); c2.height = Math.max(1, Math.floor(r.height)); if (r3) r3.setSize(r.width, r.height); draw() }
const poly = (pts: P[], close = true) => { ctx.beginPath(); pts.forEach(([x, z], i) => { const [sx, sy] = toS(x, z); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy) }); if (close) ctx.closePath() }
const wallQuad = (w: Wand | { a: P; b: P; dicke: number }): P[] => {
  const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, e = w.dicke / 2
  const ax = w.a[0] - ux * e, az = w.a[1] - uz * e, bx = w.b[0] + ux * e, bz = w.b[1] + uz * e
  return [[ax - uz * e, az + ux * e], [bx - uz * e, bz + ux * e], [bx + uz * e, bz - ux * e], [ax + uz * e, az - ux * e]]
}
const visible = (e: Element): boolean => {
  if (def.cut < 0) return true
  if (e.t === 'wand') return e.y0 <= def.cut && def.cut < e.y0 + e.h
  if (e.t === 'flaeche') return e.y + e.dicke <= def.cut + 0.001
  if (e.t === 'treppe') return Math.min(e.y0, e.y1) <= def.cut
  return true
}
const col = (m: string, a = 1) => { if (m === 'glas') return `rgba(120,200,240,${0.45 * a})`; const n = parseInt(m.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }

function draw() {
  if (mode3d) return
  ctx.fillStyle = '#0b1222'; ctx.fillRect(0, 0, W(), H())
  if (under) { const [sx, sy] = toS(under.x, under.z), wpx = under.w * view.k, hpx = wpx * (under.img.height / under.img.width); ctx.save(); ctx.globalAlpha = under.a; ctx.translate(sx, sy); ctx.scale(-1, -1); ctx.drawImage(under.img, -wpx / 2, -hpx / 2, wpx, hpx); ctx.restore() }
  // Gitter
  if (def.grid) {
    const step = view.k > 6 ? 1 : view.k > 2 ? 5 : 10, [x0, z1] = toW(0, 0), [x1, z0] = toW(W(), H())
    ctx.lineWidth = 1
    for (let x = Math.floor(Math.min(x0, x1) / step) * step; x <= Math.max(x0, x1); x += step) { const [sx] = toS(x, 0); ctx.strokeStyle = x % (step * 5) === 0 ? '#2a3b5c' : '#16233d'; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H()); ctx.stroke() }
    for (let z = Math.floor(Math.min(z0, z1) / step) * step; z <= Math.max(z0, z1); z += step) { const [, sy] = toS(0, z); ctx.strokeStyle = z % (step * 5) === 0 ? '#2a3b5c' : '#16233d'; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W(), sy); ctx.stroke() }
  }
  // Schulgrenze + alte Gebäude
  ctx.setLineDash([6, 5]); ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.5
  poly([[SCHOOL_AREA.x0, SCHOOL_AREA.z0], [SCHOOL_AREA.x1, SCHOOL_AREA.z0], [SCHOOL_AREA.x1, SCHOOL_AREA.z1], [SCHOOL_AREA.x0, SCHOOL_AREA.z1]]); ctx.stroke()
  if (def.alt) { ctx.strokeStyle = '#f59e0b88'; ctx.fillStyle = '#f59e0b'; ctx.font = '11px system-ui'; for (const b of ALTE_GEBAEUDE) { poly([[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]); ctx.stroke(); const [sx, sy] = toS((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); ctx.fillText('alt: ' + b.name, sx - 26, sy) } }
  ctx.setLineDash([])
  // Elemente: Flächen, dann Treppen, dann Wände
  const order = (t: Element['t']) => (t === 'flaeche' ? 0 : t === 'treppe' ? 1 : t === 'wand' ? 2 : 3)
  const idx = doc.elemente.map((_, i) => i).sort((a, b) => order(doc.elemente[a].t) - order(doc.elemente[b].t))
  for (const i of idx) {
    const e = doc.elemente[i]; if (!visible(e)) continue
    const isSel = sel?.i === i
    if (e.t === 'flaeche') { poly(e.pts); ctx.fillStyle = col(e.mat, e.y > 0.5 ? 0.55 : 0.9); ctx.fill(); ctx.strokeStyle = isSel ? '#38bdf8' : '#ffffff22'; ctx.lineWidth = isSel ? 2 : 1; ctx.stroke() }
    else if (e.t === 'treppe') {
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1, hw = e.breite / 2
      const q: P[] = [[e.a[0] - (dz / L) * hw, e.a[1] + (dx / L) * hw], [e.b[0] - (dz / L) * hw, e.b[1] + (dx / L) * hw], [e.b[0] + (dz / L) * hw, e.b[1] - (dx / L) * hw], [e.a[0] + (dz / L) * hw, e.a[1] - (dx / L) * hw]]
      poly(q); ctx.fillStyle = col(e.mat, 0.85); ctx.fill(); ctx.strokeStyle = isSel ? '#38bdf8' : '#000'; ctx.lineWidth = isSel ? 2 : 1; ctx.stroke()
      const n = Math.max(2, Math.ceil(Math.abs(e.y1 - e.y0) / 0.18)); ctx.strokeStyle = '#0006'; ctx.lineWidth = 1
      for (let k = 1; k < n; k++) { const t = k / n; poly([[q[0][0] + (q[1][0] - q[0][0]) * t, q[0][1] + (q[1][1] - q[0][1]) * t], [q[3][0] + (q[2][0] - q[3][0]) * t, q[3][1] + (q[2][1] - q[3][1]) * t]], false); ctx.stroke() }
      const [ax, ay] = toS(e.b[0], e.b[1]); ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.fillText('↑ ' + fmt(e.y1), ax + 4, ay - 4)
    } else if (e.t === 'wand') {
      if (e.dicke * view.k < 3) { poly([e.a, e.b], false); ctx.strokeStyle = col(e.mat === 'glas' ? e.mat : e.mat, 1); ctx.lineWidth = 3; ctx.stroke() }
      poly(wallQuad(e)); ctx.fillStyle = col(e.mat, e.mat === 'glas' ? 1 : 0.95); ctx.fill(); ctx.strokeStyle = isSel ? '#38bdf8' : '#000'; ctx.lineWidth = isSel ? 2 : 1; ctx.stroke()
      // Öffnungen
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L
      for (const o of e.auf ?? []) {
        const s0 = o.s - o.breite / 2, s1 = o.s + o.breite / 2, t = e.dicke / 2 + 0.02
        const q: P[] = [[e.a[0] + ux * s0 - uz * t, e.a[1] + uz * s0 + ux * t], [e.a[0] + ux * s1 - uz * t, e.a[1] + uz * s1 + ux * t], [e.a[0] + ux * s1 + uz * t, e.a[1] + uz * s1 - ux * t], [e.a[0] + ux * s0 + uz * t, e.a[1] + uz * s0 - ux * t]]
        poly(q); ctx.fillStyle = o.art === 'tuer' ? '#f8fafc' : '#7dd3fc'; ctx.fill()
      }
    } else if (e.t === 'lern') { const [sx, sy] = toS(e.x, e.z); ctx.fillStyle = isSel ? '#38bdf8' : '#22c55e'; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.fillText(e.name, sx + 9, sy + 4) }
  }
  // Griffe der Auswahl
  if (sel) {
    const e = doc.elemente[sel.i]; const pts: P[] = !e ? [] : e.t === 'wand' || e.t === 'treppe' ? [e.a, e.b] : e.t === 'flaeche' ? e.pts : []
    for (const p of pts) { const [sx, sy] = toS(p[0], p[1]); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.fillRect(sx - 4, sy - 4, 8, 8); ctx.strokeRect(sx - 4, sy - 4, 8, 8) }
  }
  // Vorschau beim Zeichnen
  if (pend.length && hover) {
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.setLineDash([5, 4])
    if (tool === 'wand') { poly(wallQuad({ a: pend[0], b: hover, dicke: def.dicke })); ctx.stroke() }
    else if (tool === 'treppe') { poly([pend[0], hover], false); ctx.stroke() }
    else if (tool === 'flaeche') { poly([...pend, hover], false); ctx.stroke() }
    ctx.setLineDash([])
    const last = pend[pend.length - 1], d = Math.hypot(hover[0] - last[0], hover[1] - last[1]), a = (Math.atan2(hover[1] - last[1], hover[0] - last[0]) * 180) / Math.PI
    const [sx, sy] = toS(hover[0], hover[1]); ctx.fillStyle = '#fff'; ctx.font = '12px system-ui'; ctx.fillText(`${fmt(d)} m · ${fmt(a)}°`, sx + 10, sy - 10)
  }
  if (hover) { const [sx, sy] = toS(hover[0], hover[1]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx + 7, sy); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx, sy + 7); ctx.stroke() }
  const hints: Record<Tool, string> = {
    sel: 'Auswahl: Element anklicken, Griffe ziehen, Entf löscht.', wand: pend.length ? 'Zweiten Punkt klicken (Shift = 15°-Winkel, Alt = ohne Raster, Esc bricht ab).' : 'Wand: ersten Punkt klicken.',
    flaeche: pend.length ? `Punkte setzen (${pend.length}), Enter / Doppelklick schließt die Fläche.` : 'Fläche (Boden/Decke/Dach): ersten Punkt klicken.', treppe: pend.length ? 'Ende der Treppe klicken.' : 'Treppe: Anfang klicken.',
    tuer: 'Tür: auf eine Wand klicken.', fenster: 'Fenster: auf eine Wand klicken.', lern: 'Lernplatz: Position klicken (für „Vokabeln lernen“).',
  }
  hint.textContent = (mode3d ? '3D-Vorschau: ziehen = drehen, Rad = zoomen, Rechtsklick = verschieben.' : hints[tool]) + (def.cut >= 0 ? `  [Schnitt bei y = ${fmt(def.cut)} m]` : '')
}

// ---------- Hit-Tests ----------
function hitElement(w: P): { i: number; v?: number } | null {
  const tol = 8 / view.k
  if (sel) { // Griffe der Auswahl zuerst
    const e = doc.elemente[sel.i]; const pts: P[] = !e ? [] : e.t === 'wand' || e.t === 'treppe' ? [e.a, e.b] : e.t === 'flaeche' ? e.pts : []
    for (let v = 0; v < pts.length; v++) if (Math.hypot(pts[v][0] - w[0], pts[v][1] - w[1]) < tol) return { i: sel.i, v }
  }
  for (let i = doc.elemente.length - 1; i >= 0; i--) {
    const e = doc.elemente[i]; if (!visible(e)) continue
    if (e.t === 'lern') { if (Math.hypot(e.x - w[0], e.z - w[1]) < tol * 1.2) return { i } }
    else if (e.t === 'wand') { if (distSeg(w, e.a, e.b) < Math.max(e.dicke / 2, tol * 0.6)) return { i } }
    else if (e.t === 'treppe') { if (distSeg(w, e.a, e.b) < e.breite / 2) return { i } }
    else if (inPoly(e.pts, w)) return { i }
  }
  return null
}
const distSeg = (p: P, a: P, b: P): number => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t)) }
const inPoly = (pts: P[], w: P): boolean => { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > w[1]) !== (zj > w[1]) && w[0] < ((xj - xi) * (w[1] - zi)) / (zj - zi) + xi) ins = !ins } return ins }
function wallAt(w: P): { i: number; s: number } | null {
  const tol = Math.max(0.3, 8 / view.k)
  for (let i = doc.elemente.length - 1; i >= 0; i--) {
    const e = doc.elemente[i]; if (e.t !== 'wand' || !visible(e)) continue
    if (distSeg(w, e.a, e.b) < Math.max(e.dicke / 2 + 0.1, tol)) { const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1; return { i, s: Math.max(0, Math.min(L, ((w[0] - e.a[0]) * dx + (w[1] - e.a[1]) * dz) / L)) } }
  }
  return null
}

// ---------- Eingabe ----------
let drag: { kind: 'pan' | 'handle'; sx: number; sy: number; moved: boolean; vx: number; vz: number } | null = null
let space = false
const evPt = (e: MouseEvent): P => { const r = c2.getBoundingClientRect(); return [(e.clientX - r.left) * (c2.width / r.width), (e.clientY - r.top) * (c2.height / r.height)] }
const worldOf = (e: MouseEvent): P => { const [sx, sy] = evPt(e); return toW(sx, sy) }

c2.addEventListener('contextmenu', (e) => e.preventDefault())
c2.addEventListener('wheel', (e) => { e.preventDefault(); const [sx, sy] = evPt(e), before = toW(sx, sy); view.k = Math.max(0.3, Math.min(80, view.k * (e.deltaY < 0 ? 1.15 : 1 / 1.15))); const after = toW(sx, sy); view.vx += before[0] - after[0]; view.vz += before[1] - after[1]; draw() }, { passive: false })
c2.addEventListener('mousedown', (e) => {
  const [sx, sy] = evPt(e)
  if (e.button === 1 || e.button === 2 || space) { drag = { kind: 'pan', sx, sy, moved: false, vx: view.vx, vz: view.vz }; return }
  if (e.button !== 0) return
  const free = e.altKey, w = worldOf(e)
  if (tool === 'sel') {
    const h = hitElement(w)
    if (h) { sel = h; if (h.v !== undefined) { snapshot(); drag = { kind: 'handle', sx, sy, moved: false, vx: 0, vz: 0 } } }
    else sel = null
    panel(); draw(); return
  }
  const from = pend.length ? pend[pend.length - 1] : undefined
  const p = snapPt(w, free, from, e.shiftKey)
  if (tool === 'wand') {
    if (!pend.length) pend = [p]
    else if (Math.hypot(p[0] - pend[0][0], p[1] - pend[0][1]) > 0.05) {
      snapshot(); doc.elemente.push({ t: 'wand', a: pend[0], b: p, y0: def.y0, h: def.h, dicke: def.dicke, mat: mat(), auf: [] }); sel = { i: doc.elemente.length - 1 }
      pend = def.kette ? [p] : []; commit()
    }
  } else if (tool === 'treppe') {
    if (!pend.length) pend = [p]
    else if (Math.hypot(p[0] - pend[0][0], p[1] - pend[0][1]) > 0.3) { snapshot(); doc.elemente.push({ t: 'treppe', a: pend[0], b: p, breite: def.tBreite, y0: def.y0, y1: def.tY1, mat: mat() }); sel = { i: doc.elemente.length - 1 }; pend = []; commit() }
  } else if (tool === 'flaeche') {
    if (e.detail >= 2) { finishPoly(); return }
    pend.push(p)
  } else if (tool === 'tuer' || tool === 'fenster') {
    const h = wallAt(w)
    if (h) {
      snapshot(); const wd = doc.elemente[h.i] as Wand, o: Oeffnung = tool === 'tuer' ? { art: 'tuer', s: Math.round(h.s * 10) / 10, breite: def.oBreite, y0: 0, h: def.oH } : { art: 'fenster', s: Math.round(h.s * 10) / 10, breite: def.oBreite, y0: def.oY0 || 0.9, h: Math.min(def.oH, 1.4) }
      wd.auf = [...(wd.auf ?? []), o]; sel = { i: h.i }; commit()
    }
  } else if (tool === 'lern') {
    const name = window.prompt('Name des Lernplatzes (z. B. Raum A1):', 'Klassenraum'); if (name) { snapshot(); doc.elemente.push({ t: 'lern', x: p[0], z: p[1], y: def.y0, name }); sel = { i: doc.elemente.length - 1 }; commit() }
  }
  draw()
})
window.addEventListener('mouseup', (e) => {
  if (drag?.kind === 'pan' && !drag.moved && e.button === 2) { pend = []; draw() }
  if (drag?.kind === 'handle') commit()
  drag = null
})
c2.addEventListener('mousemove', (e) => {
  const [sx, sy] = evPt(e)
  if (drag?.kind === 'pan') { if (Math.hypot(sx - drag.sx, sy - drag.sy) > 3) drag.moved = true; view.vx = drag.vx + (sx - drag.sx) / view.k; view.vz = drag.vz + (sy - drag.sy) / view.k; draw(); return }
  const w = toW(sx, sy), from = pend.length ? pend[pend.length - 1] : undefined
  hover = snapPt(w, e.altKey, from, e.shiftKey && !!from)
  if (drag?.kind === 'handle' && sel && sel.v !== undefined) {
    const el = doc.elemente[sel.i]; drag.moved = true
    if (el.t === 'wand' || el.t === 'treppe') (sel.v === 0 ? (el.a = hover) : (el.b = hover))
    else if (el.t === 'flaeche') el.pts[sel.v] = hover
    dirty3 = true; panelValues()
  }
  info.textContent = `x ${fmt(hover[0])}  z ${fmt(hover[1])}  ·  Zoom ${fmt(view.k)} px/m  ·  Raster ${def.snap || 'aus'} m`
  draw()
})
function finishPoly() {
  if (pend.length >= 3) { snapshot(); doc.elemente.push({ t: 'flaeche', pts: pend, y: def.fY, dicke: def.fDicke, mat: mat() }); sel = { i: doc.elemente.length - 1 }; pend = []; commit() } else { pend = []; draw() }
}
window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName
  if (tag === 'INPUT' || tag === 'SELECT') return
  if (e.code === 'Space') { space = true; e.preventDefault() }
  const k = e.key.toLowerCase()
  if ((e.ctrlKey || e.metaKey) && k === 'z') { e.preventDefault(); const s = undo.pop(); if (s) { redo.push(JSON.stringify(doc)); doc = parseDoc(JSON.parse(s)); sel = null; commit() } return }
  if ((e.ctrlKey || e.metaKey) && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); const s = redo.pop(); if (s) { undo.push(JSON.stringify(doc)); doc = parseDoc(JSON.parse(s)); sel = null; commit() } return }
  if (e.key === 'Escape') { pend = []; draw(); return }
  if (e.key === 'Enter' && tool === 'flaeche') { finishPoly(); return }
  if ((e.key === 'Delete' || e.key === 'Backspace') && sel) { snapshot(); doc.elemente.splice(sel.i, 1); sel = null; commit(); return }
  const map: Record<string, Tool> = { v: 'sel', w: 'wand', f: 'flaeche', t: 'treppe', d: 'tuer', n: 'fenster', l: 'lern' }
  if (map[k] && !e.ctrlKey) setTool(map[k])
})
window.addEventListener('keyup', (e) => { if (e.code === 'Space') space = false })
function setTool(t: Tool) { tool = t; pend = []; panel(); draw() }

// ---------- Panel ----------
const num = (id: string, label: string, v: number, step = 0.1) => `<div class="row"><label>${label}</label><input type="number" id="${id}" step="${step}" value="${fmt(v)}"></div>`
const matRow = (idc: string, idg: string, color: string, glas: boolean) => `<div class="row"><label>Material</label><input type="color" id="${idc}" value="${/^#/.test(color) ? color : '#9fd4ef'}"><label style="flex:0 0 auto"><input type="checkbox" id="${idg}" ${glas ? 'checked' : ''}> Glas</label></div>`
function panel() {
  const e = sel ? doc.elemente[sel.i] : null
  let selHtml = '<small>Nichts ausgewählt.</small>'
  if (e) {
    if (e.t === 'wand') selHtml = `<h2>Wand</h2>${num('s_ax', 'A x', e.a[0])}${num('s_az', 'A z', e.a[1])}${num('s_bx', 'B x', e.b[0])}${num('s_bz', 'B z', e.b[1])}<div class="row"><label>Länge</label><b id="s_len">${fmt(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]))} m</b></div>${num('s_dicke', 'Dicke (m)', e.dicke, 0.05)}${num('s_y0', 'Unterkante y', e.y0)}${num('s_h', 'Höhe (m)', e.h)}${matRow('s_col', 's_glas', e.mat, e.mat === 'glas')}<h2>Öffnungen</h2><div class="list">${(e.auf ?? []).map((o, k) => `<div class="row"><b>${o.art === 'tuer' ? 'Tür' : 'Fenster'}</b> s <input type="number" step="0.1" id="o${k}_s" value="${fmt(o.s)}" style="width:60px"> b <input type="number" step="0.1" id="o${k}_b" value="${fmt(o.breite)}" style="width:55px"> h <input type="number" step="0.1" id="o${k}_h" value="${fmt(o.h)}" style="width:55px"> y <input type="number" step="0.1" id="o${k}_y" value="${fmt(o.y0)}" style="width:55px"> <button data-del-o="${k}">✕</button></div>`).join('') || '<small>Keine. Werkzeug Tür/Fenster nutzen und auf die Wand klicken.</small>'}</div>`
    else if (e.t === 'flaeche') selHtml = `<h2>Fläche (${e.pts.length} Punkte)</h2>${num('s_y', 'Unterkante y', e.y)}${num('s_dicke', 'Dicke (m)', e.dicke, 0.05)}<small>Oberkante: <span id="s_top">${fmt(e.y + e.dicke)}</span> m (hier läuft man)</small>${matRow('s_col', 's_glas', e.mat, e.mat === 'glas')}`
    else if (e.t === 'treppe') selHtml = `<h2>Treppe</h2>${num('s_ax', 'A x', e.a[0])}${num('s_az', 'A z', e.a[1])}${num('s_bx', 'B x', e.b[0])}${num('s_bz', 'B z', e.b[1])}${num('s_breite', 'Breite (m)', e.breite)}${num('s_y0', 'Höhe unten', e.y0)}${num('s_y1', 'Höhe oben', e.y1)}${matRow('s_col', 's_glas', e.mat, e.mat === 'glas')}`
    else selHtml = `<h2>Lernplatz</h2><div class="row"><label>Name</label><input type="text" id="s_name" value="${e.name.replace(/"/g, '&quot;')}"></div>${num('s_x', 'x', e.x)}${num('s_z', 'z', e.z)}${num('s_y', 'y (Boden)', e.y)}`
    selHtml += '<div class="row"><button id="s_dup">Duplizieren</button><button id="s_del">Löschen</button></div>'
  }
  const tb = (t: Tool, l: string) => `<button data-tool="${t}" class="${tool === t ? 'on' : ''}">${l}</button>`
  side.innerHTML = `<h1>🏗 Bau-Editor</h1>
  <fieldset><h2>Werkzeuge</h2><div class="tools">${tb('sel', 'Auswahl (V)')}${tb('wand', 'Wand (W)')}${tb('flaeche', 'Fläche (F)')}${tb('treppe', 'Treppe (T)')}${tb('tuer', 'Tür (D)')}${tb('fenster', 'Fenster (N)')}${tb('lern', 'Lernplatz (L)')}</div></fieldset>
  <fieldset><h2>Vorgaben für Neues</h2>
    ${num('d_dicke', 'Wanddicke (m)', def.dicke, 0.05)}${num('d_h', 'Wandhöhe (m)', def.h)}${num('d_y0', 'Unterkante y', def.y0)}
    ${matRow('d_col', 'd_glas', def.color, def.glas)}
    <div class="row"><label>Etage</label><button data-etage="0">EG</button><button data-etage="1">1. OG</button><button data-etage="2">2. OG</button></div>
    ${num('d_fy', 'Fläche: Unterkante y', def.fY)}${num('d_fd', 'Fläche: Dicke', def.fDicke, 0.05)}
    ${num('d_ob', 'Tür/Fenster Breite', def.oBreite)}${num('d_oh', 'Tür/Fenster Höhe', def.oH)}${num('d_tb', 'Treppe Breite', def.tBreite)}${num('d_ty', 'Treppe: Höhe oben', def.tY1)}
    <div class="row"><label>Raster (m, 0 = aus)</label><select id="d_snap">${[0, 0.1, 0.25, 0.5, 1, 2].map((v) => `<option ${v === def.snap ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="row"><label><input type="checkbox" id="d_kette" ${def.kette ? 'checked' : ''}> Kette (Ende = nächster Anfang)</label></div>
  </fieldset>
  <fieldset><h2>Ansicht</h2>
    <div class="row"><button id="v_mode">${mode3d ? '2D-Plan' : '3D-Vorschau'}</button><label style="flex:0 0 auto"><input type="checkbox" id="v_grid" ${def.grid ? 'checked' : ''}> Gitter</label><label style="flex:0 0 auto"><input type="checkbox" id="v_alt" ${def.alt ? 'checked' : ''}> alte Gebäude</label></div>
    <div class="row"><label>Schnitt bei y (m)</label><input type="number" id="v_cut" step="0.5" value="${def.cut < 0 ? '' : fmt(def.cut)}" placeholder="aus"></div>
    <small>Schnitt: zeigt nur, was auf dieser Höhe steht (Grundriss einer Etage).</small>
  </fieldset>
  <fieldset id="sel">${selHtml}</fieldset>
  <fieldset><h2>Datei</h2>
    <div class="row"><label>Name</label><input type="text" id="f_name" value="${doc.name.replace(/"/g, '&quot;')}"></div>
    <div class="row"><button id="f_save">⬇ Speichern (.bau.json)</button><button id="f_glb">⬇ GLB (Blender)</button></div>
    <div class="row"><button id="f_load">⬆ Datei laden</button><button id="f_new">Neu: Schulfläche</button><button id="f_empty">Leer</button></div>
    <div class="row"><button id="f_img">🖼 Vorlagenbild</button>${under ? `<button id="f_imgx">Bild weg</button>` : ''}</div>
    ${under ? `${num('i_x', 'Bild Mitte x', under.x, 1)}${num('i_z', 'Bild Mitte z', under.z, 1)}${num('i_w', 'Bild Breite (m)', under.w, 1)}${num('i_a', 'Deckkraft', under.a, 0.05)}` : ''}
    <div class="row"><button id="u_undo">↶ Zurück</button><button id="u_redo">↷ Vor</button></div>
    <small>${doc.elemente.length} Elemente · Autospeichern im Browser · Datei nach <code>public/welt/</code> legen.</small>
  </fieldset>`
  wirePanel()
}
const val = (id: string) => parseFloat(($<HTMLInputElement>(id)).value)
const on = (id: string, fn: (el: HTMLInputElement) => void, ev = 'change') => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) el.addEventListener(ev, () => fn(el)) }
function panelValues() { const e = sel ? doc.elemente[sel.i] : null; if (!e) return; const set = (id: string, v: number) => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) el.value = fmt(v) }; if (e.t === 'wand' || e.t === 'treppe') { set('s_ax', e.a[0]); set('s_az', e.a[1]); set('s_bx', e.b[0]); set('s_bz', e.b[1]); const l = document.getElementById('s_len'); if (l) l.textContent = fmt(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1])) + ' m' } }
function wirePanel() {
  side.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool as Tool)))
  side.querySelectorAll<HTMLButtonElement>('[data-etage]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.etage); def.y0 = n * 3.4; def.fY = n * 3.4 + 3.2 - 0.0; def.tY1 = (n + 1) * 3.4; def.h = 3.2; panel() }))
  const D = (id: string, k: 'dicke' | 'h' | 'y0' | 'fY' | 'fDicke' | 'oBreite' | 'oH' | 'tBreite' | 'tY1') => on(id, () => { const v = val(id); if (isFinite(v)) def[k] = v })
  D('d_dicke', 'dicke'); D('d_h', 'h'); D('d_y0', 'y0'); D('d_fy', 'fY'); D('d_fd', 'fDicke'); D('d_ob', 'oBreite'); D('d_oh', 'oH'); D('d_tb', 'tBreite'); D('d_ty', 'tY1')
  on('d_col', (el) => { def.color = el.value; def.glas = false; panel() }); on('d_glas', (el) => { def.glas = el.checked })
  on('d_snap', (el) => { def.snap = parseFloat(el.value) }); on('d_kette', (el) => { def.kette = el.checked })
  on('v_grid', (el) => { def.grid = el.checked; draw() }); on('v_alt', (el) => { def.alt = el.checked; draw() })
  on('v_cut', (el) => { const v = parseFloat(el.value); def.cut = isFinite(v) ? v : -1; draw() })
  $<HTMLButtonElement>('v_mode').addEventListener('click', () => toggle3d())
  // Auswahl bearbeiten
  const e = sel ? doc.elemente[sel.i] : null
  if (e) {
    const S = (id: string, fn: (v: number) => void) => on(id, () => { const v = val(id); if (!isFinite(v)) return; snapshot(); fn(v); commit() })
    if (e.t === 'wand') {
      S('s_ax', (v) => (e.a[0] = v)); S('s_az', (v) => (e.a[1] = v)); S('s_bx', (v) => (e.b[0] = v)); S('s_bz', (v) => (e.b[1] = v))
      S('s_dicke', (v) => (e.dicke = Math.max(0.05, v))); S('s_y0', (v) => (e.y0 = v)); S('s_h', (v) => (e.h = Math.max(0.1, v)))
      ;(e.auf ?? []).forEach((o, k) => { S(`o${k}_s`, (v) => (o.s = v)); S(`o${k}_b`, (v) => (o.breite = Math.max(0.2, v))); S(`o${k}_h`, (v) => (o.h = Math.max(0.2, v))); S(`o${k}_y`, (v) => (o.y0 = Math.max(0, v))) })
      side.querySelectorAll<HTMLButtonElement>('[data-del-o]').forEach((b) => b.addEventListener('click', () => { snapshot(); (e.auf ?? []).splice(Number(b.dataset.delO), 1); commit() }))
    } else if (e.t === 'flaeche') { S('s_y', (v) => (e.y = v)); S('s_dicke', (v) => (e.dicke = Math.max(0.02, v))) }
    else if (e.t === 'treppe') { S('s_ax', (v) => (e.a[0] = v)); S('s_az', (v) => (e.a[1] = v)); S('s_bx', (v) => (e.b[0] = v)); S('s_bz', (v) => (e.b[1] = v)); S('s_breite', (v) => (e.breite = Math.max(0.5, v))); S('s_y0', (v) => (e.y0 = v)); S('s_y1', (v) => (e.y1 = v)) }
    else { on('s_name', (el) => { snapshot(); e.name = el.value || 'Klassenraum'; commit() }); S('s_x', (v) => (e.x = v)); S('s_z', (v) => (e.z = v)); S('s_y', (v) => (e.y = v)) }
    if (e.t !== 'lern') { on('s_col', (el) => { snapshot(); (e as Wand | Flaeche | Treppe).mat = el.value; commit() }); on('s_glas', (el) => { snapshot(); (e as Wand | Flaeche | Treppe).mat = el.checked ? 'glas' : (document.getElementById('s_col') as HTMLInputElement).value; commit() }) }
    $<HTMLButtonElement>('s_del').addEventListener('click', () => { snapshot(); doc.elemente.splice(sel!.i, 1); sel = null; commit() })
    $<HTMLButtonElement>('s_dup').addEventListener('click', () => { snapshot(); const c = JSON.parse(JSON.stringify(e)) as Element; const sh = (p: P) => { p[0] += 2; p[1] += 2 }; if (c.t === 'wand' || c.t === 'treppe') { sh(c.a); sh(c.b) } else if (c.t === 'flaeche') c.pts.forEach(sh); else { (c as Lern).x += 2; (c as Lern).z += 2 }; doc.elemente.push(c); sel = { i: doc.elemente.length - 1 }; commit() })
  }
  // Datei
  on('f_name', (el) => { doc.name = el.value || 'Neu'; save() })
  $<HTMLButtonElement>('f_save').addEventListener('click', () => download(new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), `${fileName()}.bau.json`))
  $<HTMLButtonElement>('f_glb').addEventListener('click', () => void exportGlb())
  $<HTMLButtonElement>('f_load').addEventListener('click', () => pick('.json,application/json', (f) => { void f.text().then((t) => { try { snapshot(); doc = parseDoc(JSON.parse(t)); sel = null; commit() } catch { alert('Die Datei ist keine gültige Bau-Datei.') } }) }))
  $<HTMLButtonElement>('f_new').addEventListener('click', () => { if (!doc.elemente.length || confirm('Aktuelles Projekt verwerfen und mit der Schulfläche neu beginnen?')) { snapshot(); doc = schulStart(); sel = null; commit() } })
  $<HTMLButtonElement>('f_empty').addEventListener('click', () => { if (!doc.elemente.length || confirm('Alles löschen?')) { snapshot(); doc = newDoc('Neu'); sel = null; commit() } })
  $<HTMLButtonElement>('f_img').addEventListener('click', () => pick('image/*', (f) => { const img = new Image(); img.onload = () => { under = { img, x: view.vx, z: view.vz, w: 200, a: 0.5 }; panel(); draw() }; img.src = URL.createObjectURL(f) }))
  const fi = document.getElementById('f_imgx'); if (fi) fi.addEventListener('click', () => { under = null; panel(); draw() })
  if (under) { on('i_x', () => { under!.x = val('i_x'); draw() }); on('i_z', () => { under!.z = val('i_z'); draw() }); on('i_w', () => { under!.w = Math.max(1, val('i_w')); draw() }); on('i_a', () => { under!.a = Math.max(0, Math.min(1, val('i_a'))); draw() }) }
  $<HTMLButtonElement>('u_undo').addEventListener('click', () => { const s = undo.pop(); if (s) { redo.push(JSON.stringify(doc)); doc = parseDoc(JSON.parse(s)); sel = null; commit() } })
  $<HTMLButtonElement>('u_redo').addEventListener('click', () => { const s = redo.pop(); if (s) { undo.push(JSON.stringify(doc)); doc = parseDoc(JSON.parse(s)); sel = null; commit() } })
}
const fileName = () => (doc.name || 'Neu').replace(/[^\w\-äöüÄÖÜß]+/g, '_')
function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
function pick(accept: string, fn: (f: File) => void) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => { if (i.files?.[0]) fn(i.files[0]) }; i.click() }
async function exportGlb() {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  const buf = (await new GLTFExporter().parseAsync(buildBauGroup(THREE, doc), { binary: true })) as ArrayBuffer
  download(new Blob([buf], { type: 'model/gltf-binary' }), `${fileName()}.glb`)
}

// ---------- 3D-Vorschau ----------
let r3: THREE.WebGLRenderer | null = null, sc3: THREE.Scene | null = null, cam3: THREE.PerspectiveCamera | null = null, ctl: { update: () => void; target: THREE.Vector3; dispose: () => void } | null = null, grp3: THREE.Group | null = null, dirty3 = true, raf = 0
async function toggle3d() {
  mode3d = !mode3d
  c3.style.display = mode3d ? 'block' : 'none'; c2.style.visibility = mode3d ? 'hidden' : 'visible'
  if (mode3d) {
    if (!r3) {
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
      r3 = new THREE.WebGLRenderer({ antialias: true }); r3.setPixelRatio(Math.min(2, devicePixelRatio)); c3.appendChild(r3.domElement)
      sc3 = new THREE.Scene(); sc3.background = new THREE.Color(0x9ec5e8)
      sc3.add(new THREE.HemisphereLight(0xffffff, 0x667766, 1.3)); const dl = new THREE.DirectionalLight(0xffffff, 1.6); dl.position.set(120, 220, -80); sc3.add(dl)
      const gr = new THREE.Mesh(new THREE.PlaneGeometry(4000, 4000).rotateX(-Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0x6b8f5a })); gr.position.y = -0.05; sc3.add(gr)
      cam3 = new THREE.PerspectiveCamera(50, 1, 0.5, 6000); cam3.position.set(view.vx + 90, 80, view.vz - 120)
      ctl = new OrbitControls(cam3, r3.domElement) as unknown as typeof ctl; ctl!.target.set(view.vx, 5, view.vz)
    }
    dirty3 = true; resize(); loop3()
  } else cancelAnimationFrame(raf)
  panel(); draw()
}
function loop3() {
  if (!mode3d || !r3 || !sc3 || !cam3 || !ctl) return
  if (dirty3) { if (grp3) { sc3.remove(grp3); grp3.traverse((o) => { const m = o as THREE.Mesh; if (m.isMesh) m.geometry.dispose() }) } grp3 = buildBauGroup(THREE, doc); sc3.add(grp3); dirty3 = false }
  const r = c3.getBoundingClientRect(); if (r.width && (r3.domElement.width !== Math.floor(r.width * r3.getPixelRatio()))) { r3.setSize(r.width, r.height); cam3.aspect = r.width / r.height; cam3.updateProjectionMatrix() }
  ctl.update(); r3.render(sc3, cam3); raf = requestAnimationFrame(loop3)
}

// ---------- Start ----------
try { const s = localStorage.getItem(KEY); if (s) doc = parseDoc(JSON.parse(s)); else doc = schulStart() } catch { doc = schulStart() }
window.addEventListener('resize', resize)
panel(); resize()
