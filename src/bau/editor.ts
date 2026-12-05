import * as THREE from 'three'
import { buildBauGroup, newDoc, parseDoc, type BauDoc, type Element, type Flaeche, type Moebel, type Oeffnung, type Treppe, type Wand } from '../features/cars/race/bau'
import { MOEBEL } from '../features/cars/race/moebel'
import { ALTE_GEBAEUDE, SCHOOL_AREA, schulStart } from './schulStart'
import { XF0, applyXf, boxOf, boxOfAll, type Box, type Xf } from './xform'
import { PLAYER_H, buildPlayer } from './vergleich'
import { initCarEditor, resizeCarEditor } from './carEditor'

type Tool = 'sel' | 'wand' | 'flaeche' | 'poly' | 'treppe' | 'tuer' | 'fenster' | 'lern' | 'moebel'
type P = [number, number]
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T
const side = $('side'), c2 = $<HTMLCanvasElement>('c2'), c3 = $('c3'), info = $('info'), hint = $('hint')
const ctx = c2.getContext('2d')!
const dpr = () => Math.min(2, window.devicePixelRatio || 1)
const coarse = () => window.matchMedia?.('(pointer: coarse)').matches ?? false

// ---------- Zustand ----------
let doc: BauDoc = newDoc('Neu')
/** Auswahl (Indizes in doc.elemente); bei genau einem Element kann ein Eckpunkt `vsel` gegriffen werden */
let ids: number[] = []
let vsel: number | null = null
let tool: Tool = 'sel'
let pend: P[] = []
let hover: P | null = null
let view = { vx: (SCHOOL_AREA.x0 + SCHOOL_AREA.x1) / 2, vz: (SCHOOL_AREA.z0 + SCHOOL_AREA.z1) / 2, k: 3 }
const def = { dicke: 0.3, h: 3.2, y0: 0, color: '#e8e2d4', glas: false, snap: 0.5, kette: false, oBreite: 1.2, oH: 2.1, oY0: 0, fDicke: 0.25, fY: 3.2, tBreite: 2, tY1: 3.4, cut: -1, alt: true, grid: true, mArt: 'bett', mRot: 0, mOwn: false, multi: false, box: false, step: 0.5, lock: false }
const ply = { on: false, x: 0, z: 0, y: 0 }
let under: { img: HTMLImageElement; x: number; z: number; w: number; a: number } | null = null
let mode3d = false
const undo: string[] = [], redo: string[] = []
const mat = () => (def.glas ? 'glas' : def.color)
const selEls = (): Element[] => ids.map((i) => doc.elemente[i]).filter(Boolean)
const isSel = (i: number) => ids.includes(i)

const KEY = 'bau-editor-doc'
const save = () => { try { localStorage.setItem(KEY, JSON.stringify(doc)) } catch { /* privat */ } }
const snapshot = () => { undo.push(JSON.stringify(doc)); if (undo.length > 100) undo.shift(); redo.length = 0 }
const commit = () => { save(); dirty3 = true; draw(); panel() }
const fmt = (v: number) => (Math.round(v * 100) / 100).toString()
const clearSel = () => { ids = []; vsel = null }
const pushEl = (e: Element) => { doc.elemente.push(e); ids = [doc.elemente.length - 1]; vsel = null }

// ---------- Koordinaten ----------
const W = () => c2.width / dpr(), H = () => c2.height / dpr()
const toS = (x: number, z: number): P => [W() / 2 - view.k * (x - view.vx), H() / 2 - view.k * (z - view.vz)]
const toW = (sx: number, sy: number): P => [view.vx - (sx - W() / 2) / view.k, view.vz - (sy - H() / 2) / view.k]

function snapPt(w: P, free: boolean, from?: P, angle = false): P {
  if (!free) {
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
/** Raster ohne Einrasten an Wänden (für Möbel, Rechtecke) */
function gridPt(w: P, free: boolean, max = 99): P { const s = Math.min(def.snap, max); return free || s <= 0 ? w : [Math.round(w[0] / s) * s, Math.round(w[1] / s) * s] }
const rectPts = (a: P, b: P): P[] => [[a[0], a[1]], [b[0], a[1]], [b[0], b[1]], [a[0], b[1]]]

// ---------- Zeichnen ----------
function resize() {
  const r = c2.getBoundingClientRect(); const d = dpr()
  c2.width = Math.max(1, Math.floor(r.width * d)); c2.height = Math.max(1, Math.floor(r.height * d))
  if (r3 && r.width > 0) r3.setSize(r.width, r.height); draw()
}
const poly = (pts: P[], close = true) => { ctx.beginPath(); pts.forEach(([x, z], i) => { const [sx, sy] = toS(x, z); if (i) ctx.lineTo(sx, sy); else ctx.moveTo(sx, sy) }); if (close) ctx.closePath() }
const wallQuad = (w: Wand | { a: P; b: P; dicke: number }): P[] => {
  const dx = w.b[0] - w.a[0], dz = w.b[1] - w.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L, e = w.dicke / 2
  const ax = w.a[0] - ux * e, az = w.a[1] - uz * e, bx = w.b[0] + ux * e, bz = w.b[1] + uz * e
  return [[ax - uz * e, az + ux * e], [bx - uz * e, bz + ux * e], [bx + uz * e, bz - ux * e], [ax + uz * e, az - ux * e]]
}
const moebelQuad = (e: Moebel): P[] => {
  const a = (e.rot * Math.PI) / 180, c = Math.cos(a), s = Math.sin(a)
  return ([[-1, -1], [1, -1], [1, 1], [-1, 1]] as P[]).map(([u, v]): P => [e.x + (u * e.w * c) / 2 - (v * e.d * s) / 2, e.z + (u * e.w * s) / 2 + (v * e.d * c) / 2])
}
const visible = (e: Element): boolean => {
  if (def.cut < 0) return true
  if (e.t === 'wand') return e.y0 <= def.cut && def.cut < e.y0 + e.h
  if (e.t === 'flaeche') return e.y + e.dicke <= def.cut + 0.001
  if (e.t === 'treppe') return Math.min(e.y0, e.y1) <= def.cut
  if (e.t === 'moebel') return e.y <= def.cut
  return true
}
const col = (m: string, a = 1) => { if (m === 'glas') return `rgba(120,200,240,${0.45 * a})`; const n = parseInt(m.slice(1), 16); return `rgba(${n >> 16},${(n >> 8) & 255},${n & 255},${a})` }
const order = (t: Element['t']) => (t === 'flaeche' ? 0 : t === 'treppe' ? 1 : t === 'wand' ? 2 : t === 'moebel' ? 3 : 4)

// Griffe (Bildschirm-Pixel)
const HS = () => (coarse() ? 15 : 8)
interface Gz { box: Box; c: P; ax: P; az: P; corners: P[] }
function gizmo(): Gz | null {
  if (tool !== 'sel' || !ids.length || mode3d) return null
  const box = boxOfAll(selEls()); if (!box) return null
  const [cx, cy] = toS((box.x0 + box.x1) / 2, (box.z0 + box.z1) / 2), L = coarse() ? 64 : 46
  const corners: P[] = [[box.x0, box.z0], [box.x1, box.z0], [box.x1, box.z1], [box.x0, box.z1]]
  return { box, c: [cx, cy], ax: [cx - L, cy], az: [cx, cy - L], corners }
}

function draw() {
  if (mode3d) return
  const d = dpr(); ctx.setTransform(d, 0, 0, d, 0, 0)
  ctx.fillStyle = '#0b1222'; ctx.fillRect(0, 0, W(), H())
  if (under) { const [sx, sy] = toS(under.x, under.z), wpx = under.w * view.k, hpx = wpx * (under.img.height / under.img.width); ctx.save(); ctx.globalAlpha = under.a; ctx.translate(sx, sy); ctx.scale(-1, -1); ctx.drawImage(under.img, -wpx / 2, -hpx / 2, wpx, hpx); ctx.restore() }
  if (def.grid) {
    const step = view.k > 6 ? 1 : view.k > 2 ? 5 : 10, [x0, z1] = toW(0, 0), [x1, z0] = toW(W(), H())
    ctx.lineWidth = 1
    for (let x = Math.floor(Math.min(x0, x1) / step) * step; x <= Math.max(x0, x1); x += step) { const [sx] = toS(x, 0); ctx.strokeStyle = x % (step * 5) === 0 ? '#2a3b5c' : '#16233d'; ctx.beginPath(); ctx.moveTo(sx, 0); ctx.lineTo(sx, H()); ctx.stroke() }
    for (let z = Math.floor(Math.min(z0, z1) / step) * step; z <= Math.max(z0, z1); z += step) { const [, sy] = toS(0, z); ctx.strokeStyle = z % (step * 5) === 0 ? '#2a3b5c' : '#16233d'; ctx.beginPath(); ctx.moveTo(0, sy); ctx.lineTo(W(), sy); ctx.stroke() }
  }
  ctx.setLineDash([6, 5]); ctx.strokeStyle = '#475569'; ctx.lineWidth = 1.5
  poly([[SCHOOL_AREA.x0, SCHOOL_AREA.z0], [SCHOOL_AREA.x1, SCHOOL_AREA.z0], [SCHOOL_AREA.x1, SCHOOL_AREA.z1], [SCHOOL_AREA.x0, SCHOOL_AREA.z1]]); ctx.stroke()
  if (def.alt) { ctx.strokeStyle = '#f59e0b88'; ctx.fillStyle = '#f59e0b'; ctx.font = '11px system-ui'; for (const b of ALTE_GEBAEUDE) { poly([[b.x0, b.z0], [b.x1, b.z0], [b.x1, b.z1], [b.x0, b.z1]]); ctx.stroke(); const [sx, sy] = toS((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2); ctx.fillText('alt: ' + b.name, sx - 26, sy) } }
  ctx.setLineDash([])
  const idx = doc.elemente.map((_, i) => i).sort((a, b) => order(doc.elemente[a].t) - order(doc.elemente[b].t))
  for (const i of idx) {
    const e = doc.elemente[i]; if (!visible(e)) continue
    const s = isSel(i), hi = '#38bdf8'
    if (e.t === 'flaeche') { poly(e.pts); ctx.fillStyle = col(e.mat, e.y > 0.5 ? 0.55 : 0.9); ctx.fill(); ctx.strokeStyle = s ? hi : '#ffffff22'; ctx.lineWidth = s ? 2 : 1; ctx.stroke() }
    else if (e.t === 'treppe') {
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1, hw = e.breite / 2
      const q: P[] = [[e.a[0] - (dz / L) * hw, e.a[1] + (dx / L) * hw], [e.b[0] - (dz / L) * hw, e.b[1] + (dx / L) * hw], [e.b[0] + (dz / L) * hw, e.b[1] - (dx / L) * hw], [e.a[0] + (dz / L) * hw, e.a[1] - (dx / L) * hw]]
      poly(q); ctx.fillStyle = col(e.mat, 0.85); ctx.fill(); ctx.strokeStyle = s ? hi : '#000'; ctx.lineWidth = s ? 2 : 1; ctx.stroke()
      const n = Math.max(2, Math.ceil(Math.abs(e.y1 - e.y0) / 0.18)); ctx.strokeStyle = '#0006'; ctx.lineWidth = 1
      for (let k = 1; k < n; k++) { const t = k / n; poly([[q[0][0] + (q[1][0] - q[0][0]) * t, q[0][1] + (q[1][1] - q[0][1]) * t], [q[3][0] + (q[2][0] - q[3][0]) * t, q[3][1] + (q[2][1] - q[3][1]) * t]], false); ctx.stroke() }
      const [ax, ay] = toS(e.b[0], e.b[1]); ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.fillText('↑ ' + fmt(e.y1), ax + 4, ay - 4)
    } else if (e.t === 'wand') {
      if (e.dicke * view.k < 3) { poly([e.a, e.b], false); ctx.strokeStyle = col(e.mat, 1); ctx.lineWidth = 3; ctx.stroke() }
      poly(wallQuad(e)); ctx.fillStyle = col(e.mat, e.mat === 'glas' ? 1 : 0.95); ctx.fill(); ctx.strokeStyle = s ? hi : '#000'; ctx.lineWidth = s ? 2 : 1; ctx.stroke()
      const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1, ux = dx / L, uz = dz / L
      for (const o of e.auf ?? []) {
        const s0 = o.s - o.breite / 2, s1 = o.s + o.breite / 2, t = e.dicke / 2 + 0.02
        const q: P[] = [[e.a[0] + ux * s0 - uz * t, e.a[1] + uz * s0 + ux * t], [e.a[0] + ux * s1 - uz * t, e.a[1] + uz * s1 + ux * t], [e.a[0] + ux * s1 + uz * t, e.a[1] + uz * s1 - ux * t], [e.a[0] + ux * s0 + uz * t, e.a[1] + uz * s0 - ux * t]]
        poly(q); ctx.fillStyle = o.art === 'tuer' ? '#f8fafc' : '#7dd3fc'; ctx.fill()
      }
    } else if (e.t === 'moebel') {
      const q = moebelQuad(e); poly(q); ctx.fillStyle = col(e.mat, 0.92); ctx.fill(); ctx.strokeStyle = s ? hi : '#000c'; ctx.lineWidth = s ? 2 : 1; ctx.stroke()
      const a = (e.rot * Math.PI) / 180, [c0x, c0y] = toS(e.x, e.z), [c1x, c1y] = toS(e.x - Math.sin(a) * e.d * 0.5, e.z + Math.cos(a) * e.d * 0.5)
      ctx.strokeStyle = '#0008'; ctx.lineWidth = 2; ctx.beginPath(); ctx.moveTo(c0x, c0y); ctx.lineTo(c1x, c1y); ctx.stroke() // Vorderseite
      if (view.k > 7) { ctx.fillStyle = '#fff'; ctx.font = '10px system-ui'; ctx.fillText(MOEBEL[e.art]?.name ?? e.art, c0x - 18, c0y + 3) }
    } else if (e.t === 'lern') { const [sx, sy] = toS(e.x, e.z); ctx.fillStyle = s ? hi : '#22c55e'; ctx.beginPath(); ctx.arc(sx, sy, 6, 0, 7); ctx.fill(); ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.fillText(e.name, sx + 9, sy + 4) }
  }
  // Griffe: Eckpunkte bei Einzelauswahl
  if (ids.length === 1) {
    const e = doc.elemente[ids[0]]; const pts: P[] = !e ? [] : e.t === 'wand' || e.t === 'treppe' ? [e.a, e.b] : e.t === 'flaeche' ? e.pts : []
    const r = HS() / 2 + 1
    for (const p of pts) { const [sx, sy] = toS(p[0], p[1]); ctx.fillStyle = '#fff'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.fillRect(sx - r, sy - r, 2 * r, 2 * r); ctx.strokeRect(sx - r, sy - r, 2 * r, 2 * r) }
  }
  // Pfeile + Skalierecken
  const gz = gizmo()
  if (gz) {
    const cs = gz.corners.map((p) => toS(p[0], p[1])), r = HS() / 2 + 1
    ctx.setLineDash([4, 4]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1; ctx.beginPath(); cs.forEach(([x, y], k) => (k ? ctx.lineTo(x, y) : ctx.moveTo(x, y))); ctx.closePath(); ctx.stroke(); ctx.setLineDash([])
    for (const [x, y] of cs) { ctx.fillStyle = '#0b1222'; ctx.strokeStyle = '#facc15'; ctx.lineWidth = 2; ctx.fillRect(x - r, y - r, 2 * r, 2 * r); ctx.strokeRect(x - r, y - r, 2 * r, 2 * r) }
    const arrow = (to: P, color: string, label: string) => {
      ctx.strokeStyle = color; ctx.fillStyle = color; ctx.lineWidth = 3; ctx.beginPath(); ctx.moveTo(gz.c[0], gz.c[1]); ctx.lineTo(to[0], to[1]); ctx.stroke()
      const a = Math.atan2(to[1] - gz.c[1], to[0] - gz.c[0]), h = coarse() ? 13 : 9
      ctx.beginPath(); ctx.moveTo(to[0] + Math.cos(a) * h, to[1] + Math.sin(a) * h); ctx.lineTo(to[0] + Math.cos(a + 2.5) * h, to[1] + Math.sin(a + 2.5) * h); ctx.lineTo(to[0] + Math.cos(a - 2.5) * h, to[1] + Math.sin(a - 2.5) * h); ctx.closePath(); ctx.fill()
      ctx.font = '11px system-ui'; ctx.fillText(label, to[0] + Math.cos(a) * (h + 4) - 3, to[1] + Math.sin(a) * (h + 8))
    }
    arrow(gz.ax, '#ef4444', 'x'); arrow(gz.az, '#22c55e', 'z')
    ctx.fillStyle = '#facc15'; ctx.beginPath(); ctx.arc(gz.c[0], gz.c[1], r + 1, 0, 7); ctx.fill()
  }
  // Auswahlrahmen
  if (drag?.k === 'box') { const a = toS(drag.a[0], drag.a[1]), b = toS(drag.b[0], drag.b[1]); ctx.fillStyle = '#38bdf822'; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1; ctx.fillRect(a[0], a[1], b[0] - a[0], b[1] - a[1]); ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]) }
  // Vorschau beim Zeichnen
  if (pend.length && hover) {
    ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.setLineDash([5, 4])
    if (tool === 'wand') { poly(wallQuad({ a: pend[0], b: hover, dicke: def.dicke })); ctx.stroke() }
    else if (tool === 'treppe') { poly([pend[0], hover], false); ctx.stroke() }
    else if (tool === 'flaeche') { poly(rectPts(pend[0], hover)); ctx.stroke() }
    else if (tool === 'poly') { poly([...pend, hover], false); ctx.stroke() }
    ctx.setLineDash([])
    const last = pend[pend.length - 1], dd = Math.hypot(hover[0] - last[0], hover[1] - last[1]), a = (Math.atan2(hover[1] - last[1], hover[0] - last[0]) * 180) / Math.PI
    const [sx, sy] = toS(hover[0], hover[1]); ctx.fillStyle = '#fff'; ctx.font = '12px system-ui'
    ctx.fillText(tool === 'flaeche' ? `${fmt(Math.abs(hover[0] - pend[0][0]))} × ${fmt(Math.abs(hover[1] - pend[0][1]))} m` : `${fmt(dd)} m · ${fmt(a)}°`, sx + 10, sy - 10)
  }
  if (tool === 'moebel' && hover) { const a = MOEBEL[def.mArt]; if (a) { const r = (def.mRot * Math.PI) / 180, q = moebelQuad({ t: 'moebel', art: def.mArt, x: hover[0], z: hover[1], y: 0, w: a.w, d: a.d, h: a.h, rot: def.mRot, mat: '#fff' }); void r; ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 2; ctx.setLineDash([4, 3]); poly(q); ctx.stroke(); ctx.setLineDash([]) } }
  if (ply.on) {
    const [sx, sy] = toS(ply.x, ply.z), r = Math.max(7, 0.3 * view.k)
    ctx.fillStyle = '#f97316'; ctx.strokeStyle = '#fff'; ctx.lineWidth = 2; ctx.beginPath(); ctx.arc(sx, sy, r, 0, 7); ctx.fill(); ctx.stroke()
    ctx.fillStyle = '#f1c27d'; ctx.beginPath(); ctx.arc(sx, sy, r * 0.45, 0, 7); ctx.fill()
    ctx.fillStyle = '#fff'; ctx.font = '11px system-ui'; ctx.fillText(`Spieler ${PLAYER_H} m`, sx + r + 4, sy + 4)
  }
  if (hover && !coarse()) { const [sx, sy] = toS(hover[0], hover[1]); ctx.strokeStyle = '#38bdf8'; ctx.lineWidth = 1; ctx.beginPath(); ctx.moveTo(sx - 7, sy); ctx.lineTo(sx + 7, sy); ctx.moveTo(sx, sy - 7); ctx.lineTo(sx, sy + 7); ctx.stroke() }
  const hints: Record<Tool, string> = {
    sel: 'Auswahl: antippen/klicken, Shift (oder „Mehrfach“) fügt hinzu, Rahmen aufziehen markiert mehrere. Pfeile = verschieben, gelbe Ecken = skalieren.',
    wand: pend.length ? 'Zweiten Punkt setzen (Shift = 15°-Winkel, Alt = ohne Raster, Esc / ✕ bricht ab).' : 'Wand: ersten Punkt setzen.',
    flaeche: pend.length ? 'Gegenüberliegende Ecke setzen – dazwischen entsteht das Rechteck.' : 'Fläche: erste Ecke setzen, dann die zweite. Danach Pfeile zum Bewegen oder Größe in %.',
    poly: pend.length ? `Punkte setzen (${pend.length}), ✓ Fertig / Enter / Doppelklick schließt die Fläche.` : 'Vieleck-Fläche: ersten Punkt setzen.',
    treppe: pend.length ? 'Ende der Treppe setzen.' : 'Treppe: Anfang setzen.',
    tuer: 'Tür: auf eine Wand tippen.', fenster: 'Fenster: auf eine Wand tippen.', lern: 'Lernplatz: Position setzen (für „Vokabeln lernen“).',
    moebel: `Möbel (${MOEBEL[def.mArt]?.name ?? ''}): Position setzen. R dreht.`,
  }
  hint.textContent = (mode3d ? '3D-Vorschau: ziehen = drehen, Rad/Pinch = zoomen, 2 Finger/Rechtsklick = verschieben.' : hints[tool]) + (def.cut >= 0 ? `  [Schnitt bei y = ${fmt(def.cut)} m]` : '')
  const dn = $('fab_done'); if (dn) dn.style.display = pend.length && (tool === 'poly' || tool === 'wand' ) ? '' : 'none'
}

// ---------- Hit-Tests ----------
const distSeg = (p: P, a: P, b: P): number => { const dx = b[0] - a[0], dz = b[1] - a[1], L2 = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((p[0] - a[0]) * dx + (p[1] - a[1]) * dz) / L2)); return Math.hypot(p[0] - (a[0] + dx * t), p[1] - (a[1] + dz * t)) }
const inPoly = (pts: P[], w: P): boolean => { let ins = false; for (let i = 0, j = pts.length - 1; i < pts.length; j = i++) { const [xi, zi] = pts[i], [xj, zj] = pts[j]; if ((zi > w[1]) !== (zj > w[1]) && w[0] < ((xj - xi) * (w[1] - zi)) / (zj - zi) + xi) ins = !ins } return ins }
function hitElement(w: P): number {
  const tol = HS() / view.k
  for (let pr = 4; pr >= 0; pr--) {
    for (let i = doc.elemente.length - 1; i >= 0; i--) {
      const e = doc.elemente[i]; if (order(e.t) !== pr || !visible(e)) continue
      if (e.t === 'lern') { if (Math.hypot(e.x - w[0], e.z - w[1]) < tol * 1.4) return i }
      else if (e.t === 'moebel') { if (inPoly(moebelQuad(e), w)) return i }
      else if (e.t === 'wand') { if (distSeg(w, e.a, e.b) < Math.max(e.dicke / 2, tol * 0.8)) return i }
      else if (e.t === 'treppe') { if (distSeg(w, e.a, e.b) < e.breite / 2) return i }
      else if (inPoly(e.pts, w)) return i
    }
  }
  return -1
}
function wallAt(w: P): { i: number; s: number } | null {
  const tol = Math.max(0.3, HS() / view.k)
  for (let i = doc.elemente.length - 1; i >= 0; i--) {
    const e = doc.elemente[i]; if (e.t !== 'wand' || !visible(e)) continue
    if (distSeg(w, e.a, e.b) < Math.max(e.dicke / 2 + 0.1, tol)) { const dx = e.b[0] - e.a[0], dz = e.b[1] - e.a[1], L = Math.hypot(dx, dz) || 1; return { i, s: Math.max(0, Math.min(L, ((w[0] - e.a[0]) * dx + (w[1] - e.a[1]) * dz) / L)) } }
  }
  return null
}

// ---------- Eingabe (Maus, Touch, Apple Pencil: Pointer-Events) ----------
type Drag =
  | { k: 'pan'; sx: number; sy: number; moved: boolean; vx: number; vz: number }
  | { k: 'tap'; sx: number; sy: number; vx: number; vz: number; w: P; mods: Mods }
  | { k: 'vertex'; moved: boolean }
  | { k: 'gizmo'; part: 'c' | 'mx' | 'mz' | 's0' | 's1' | 's2' | 's3'; base: string; w0: P; box: Box; moved: boolean; shift: boolean }
  | { k: 'box'; a: P; b: P; add: boolean }
  | { k: 'player'; moved: boolean }
interface Mods { shift: boolean; alt: boolean; multi: boolean; detail: number }
let drag: Drag | null = null
let space = false
const ptrs = new Map<number, { x: number; y: number }>()
let gest: { d0: number; k0: number; w0: P } | null = null
const evPt = (e: { clientX: number; clientY: number }): P => { const r = c2.getBoundingClientRect(); return [e.clientX - r.left, e.clientY - r.top] }
const modsOf = (e: PointerEvent | MouseEvent): Mods => ({ shift: e.shiftKey, alt: e.altKey, multi: e.shiftKey || e.ctrlKey || e.metaKey || def.multi, detail: e.detail })
function zoomAt(sx: number, sy: number, f: number) { const before = toW(sx, sy); view.k = Math.max(0.3, Math.min(80, view.k * f)); const after = toW(sx, sy); view.vx += before[0] - after[0]; view.vz += before[1] - after[1]; draw() }
function fitView() {
  const b = boxOfAll(doc.elemente) ?? { x0: SCHOOL_AREA.x0, x1: SCHOOL_AREA.x1, z0: SCHOOL_AREA.z0, z1: SCHOOL_AREA.z1, y0: 0, y1: 0 }
  view.vx = (b.x0 + b.x1) / 2; view.vz = (b.z0 + b.z1) / 2
  view.k = Math.max(0.5, Math.min(40, Math.min(W() / Math.max(5, (b.x1 - b.x0) * 1.2), H() / Math.max(5, (b.z1 - b.z0) * 1.2)))); draw()
}

c2.addEventListener('contextmenu', (e) => e.preventDefault())
c2.addEventListener('wheel', (e) => { e.preventDefault(); const [sx, sy] = evPt(e); zoomAt(sx, sy, e.deltaY < 0 ? 1.15 : 1 / 1.15) }, { passive: false })

function hitGizmo(sx: number, sy: number): 'c' | 'mx' | 'mz' | 's0' | 's1' | 's2' | 's3' | null {
  const gz = gizmo(); if (!gz) return null
  const r = HS() * 1.5 + 2, near = (p: P) => Math.hypot(p[0] - sx, p[1] - sy) < r
  if (near(gz.c)) return 'c'
  if (near(gz.ax)) return 'mx'
  if (near(gz.az)) return 'mz'
  for (let k = 0; k < 4; k++) if (near(toS(gz.corners[k][0], gz.corners[k][1]))) return (`s${k}`) as 's0'
  return null
}
function startGizmo(part: 'c' | 'mx' | 'mz' | 's0' | 's1' | 's2' | 's3', w: P, shift: boolean) {
  const box = boxOfAll(selEls()); if (!box) return
  snapshot(); drag = { k: 'gizmo', part, base: JSON.stringify(selEls()), w0: w, box, moved: false, shift }
}

c2.addEventListener('pointerdown', (e) => {
  try { c2.setPointerCapture(e.pointerId) } catch { /* synthetisch */ } ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (ptrs.size === 2) { // Zwei Finger: zoomen + verschieben
    cancelDrag()
    const [a, b] = [...ptrs.values()], mx = (a.x + b.x) / 2, my = (a.y + b.y) / 2, r = c2.getBoundingClientRect()
    gest = { d0: Math.hypot(a.x - b.x, a.y - b.y) || 1, k0: view.k, w0: toW(mx - r.left, my - r.top) }
    return
  }
  if (ptrs.size > 2) return
  const [sx, sy] = evPt(e), w = toW(sx, sy), mods = modsOf(e), touch = e.pointerType === 'touch'
  if ((e.pointerType === 'mouse' && (e.button === 1 || e.button === 2)) || space) { drag = { k: 'pan', sx, sy, moved: false, vx: view.vx, vz: view.vz }; return }
  if (e.pointerType === 'mouse' && e.button !== 0) return
  if (mode3d) return
  if (ply.on && Math.hypot(toS(ply.x, ply.z)[0] - sx, toS(ply.x, ply.z)[1] - sy) < Math.max(12, 0.35 * view.k) + HS()) { drag = { k: 'player', moved: false }; return }
  if (tool === 'sel') {
    if (ids.length === 1 && vsel === null) { /* Eckpunkt zuerst */ }
    if (ids.length === 1) {
      const el = doc.elemente[ids[0]]; const pts: P[] = !el ? [] : el.t === 'wand' || el.t === 'treppe' ? [el.a, el.b] : el.t === 'flaeche' ? el.pts : []
      for (let v = 0; v < pts.length; v++) { const [px, py] = toS(pts[v][0], pts[v][1]); if (Math.hypot(px - sx, py - sy) < HS() + 4) { vsel = v; snapshot(); drag = { k: 'vertex', moved: false }; return } }
    }
    const part = hitGizmo(sx, sy)
    if (part) { startGizmo(part, w, mods.shift); return }
  }
  if (tool === 'sel' && def.box) { drag = { k: 'box', a: w, b: w, add: mods.multi }; return }
  if (touch) { drag = { k: 'tap', sx, sy, vx: view.vx, vz: view.vz, w, mods }; return }
  clickAt(w, mods, e.pointerType)
})
function cancelDrag() { if (drag && (drag.k === 'gizmo' || drag.k === 'vertex') && !drag.moved) undo.pop(); drag = null }

c2.addEventListener('pointermove', (e) => {
  if (ptrs.has(e.pointerId)) ptrs.set(e.pointerId, { x: e.clientX, y: e.clientY })
  if (gest && ptrs.size >= 2) {
    const [a, b] = [...ptrs.values()], r = c2.getBoundingClientRect(), mx = (a.x + b.x) / 2 - r.left, my = (a.y + b.y) / 2 - r.top
    view.k = Math.max(0.3, Math.min(80, gest.k0 * (Math.hypot(a.x - b.x, a.y - b.y) / gest.d0)))
    view.vx = gest.w0[0] + (mx - W() / 2) / view.k; view.vz = gest.w0[1] + (my - H() / 2) / view.k; draw(); return
  }
  const [sx, sy] = evPt(e), w = toW(sx, sy)
  if (drag?.k === 'tap') { if (Math.hypot(sx - drag.sx, sy - drag.sy) > 9) drag = { k: 'pan', sx: drag.sx, sy: drag.sy, moved: true, vx: drag.vx, vz: drag.vz } }
  if (drag?.k === 'pan') { if (Math.hypot(sx - drag.sx, sy - drag.sy) > 3) drag.moved = true; view.vx = drag.vx + (sx - drag.sx) / view.k; view.vz = drag.vz + (sy - drag.sy) / view.k; draw(); return }
  if (e.pointerType !== 'touch') { const from = pend.length ? pend[pend.length - 1] : undefined; hover = tool === 'moebel' || tool === 'flaeche' ? gridPt(w, e.altKey, tool === 'moebel' ? 0.25 : 99) : snapPt(w, e.altKey, from, e.shiftKey && !!from) }
  else hover = null
  if (drag?.k === 'vertex' && ids.length === 1 && vsel !== null) {
    const el = doc.elemente[ids[0]], p = snapPt(w, e.altKey); drag.moved = true
    if (el.t === 'wand' || el.t === 'treppe') (vsel === 0 ? (el.a = p) : (el.b = p)); else if (el.t === 'flaeche') el.pts[vsel] = p
    dirty3 = true
  } else if (drag?.k === 'gizmo') moveGizmo(drag, w, e)
  else if (drag?.k === 'player') { drag.moved = true; ply.x = w[0]; ply.z = w[1] }
  else if (drag?.k === 'box') drag.b = w
  if (hover) info.textContent = `x ${fmt(hover[0])}  z ${fmt(hover[1])}  ·  Zoom ${fmt(view.k)} px/m  ·  Raster ${def.snap || 'aus'} m`
  draw()
})
function moveGizmo(dr: Extract<Drag, { k: 'gizmo' }>, w: P, e: PointerEvent) {
  const base = JSON.parse(dr.base) as Element[], b = dr.box, free = e.altKey
  const snap = (v: number) => (free || def.snap <= 0 ? v : Math.round(v / def.snap) * def.snap)
  let o: Xf = XF0((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.y0)
  if (dr.part === 'c' || dr.part === 'mx' || dr.part === 'mz') o = { ...o, dx: dr.part === 'mz' ? 0 : snap(w[0] - dr.w0[0]), dz: dr.part === 'mx' ? 0 : snap(w[1] - dr.w0[1]) }
  else {
    const k = Number(dr.part[1]), cx = [b.x0, b.x1, b.x1, b.x0][k], cz = [b.z0, b.z0, b.z1, b.z1][k], ox = k === 0 || k === 3 ? b.x1 : b.x0, oz = k < 2 ? b.z1 : b.z0
    const fx = Math.abs(cx - ox) < 0.05 ? 1 : Math.max(0.05, Math.min(60, (w[0] - ox) / (cx - ox))), fz = Math.abs(cz - oz) < 0.05 ? 1 : Math.max(0.05, Math.min(60, (w[1] - oz) / (cz - oz)))
    const u = Math.abs(fx - 1) > Math.abs(fz - 1) ? fx : fz
    o = { ...o, px: ox, pz: oz, sx: dr.shift ? u : fx, sz: dr.shift ? u : fz }
  }
  dr.moved = true
  base.forEach((el, n) => { applyXf(el, o); doc.elemente[ids[n]] = el })
  dirty3 = true
}
const endPtr = (e: PointerEvent) => {
  ptrs.delete(e.pointerId)
  if (gest) { if (ptrs.size < 2) { gest = null; drag = null }; return }
  const d = drag; drag = null
  if (!d) return
  if (d.k === 'tap') { if (e.type === 'pointerup') clickAt(d.w, d.mods, 'touch') }
  else if (d.k === 'vertex' || d.k === 'gizmo') { if (d.moved) commit(); else { undo.pop(); draw() } }
  else if (d.k === 'player') { if (d.moved) { panel() } }
  else if (d.k === 'box') {
    const small = Math.hypot(d.b[0] - d.a[0], d.b[1] - d.a[1]) * view.k < 6
    if (small) {
      const i = hitElement(d.a)
      if (i >= 0) { ids = d.add ? (isSel(i) ? ids.filter((q) => q !== i) : [...ids, i]) : [i] } else if (!d.add) clearSel()
      vsel = null; panel()
    } else {
      const x0 = Math.min(d.a[0], d.b[0]), x1 = Math.max(d.a[0], d.b[0]), z0 = Math.min(d.a[1], d.b[1]), z1 = Math.max(d.a[1], d.b[1])
      const hit = doc.elemente.map((el, i) => ({ el, i })).filter(({ el }) => { if (!visible(el)) return false; const b = boxOf(el); return b.x1 >= x0 && b.x0 <= x1 && b.z1 >= z0 && b.z0 <= z1 }).map((q) => q.i)
      ids = d.add ? [...new Set([...ids, ...hit])] : hit; vsel = null; panel()
    }
    draw()
  } else if (d.k === 'pan' && !d.moved && e.pointerType === 'mouse' && e.button === 2) { pend = []; draw() }
}
c2.addEventListener('pointerup', endPtr)
c2.addEventListener('pointercancel', endPtr)

/** Einmaliger Klick/Tipp an der Weltposition (Maus/Stift sofort, Finger beim Loslassen) */
function clickAt(w: P, mods: Mods, ptype: string) {
  const free = mods.alt
  if (tool === 'sel') {
    const i = hitElement(w), wasSel = i >= 0 && isSel(i)
    if (i >= 0) {
      if (mods.multi) ids = isSel(i) ? ids.filter((q) => q !== i) : [...ids, i]
      else if (!isSel(i)) ids = [i]
      vsel = null
      // Maus/Stift: Körper direkt ziehen (große Flächen erst, wenn sie schon gewählt waren – sonst ginge kein Rahmen)
      if (ptype !== 'touch' && isSel(i) && !(doc.elemente[i].t === 'flaeche' && !wasSel)) startGizmo('c', w, false)
    } else if (ptype !== 'touch') { drag = { k: 'box', a: w, b: w, add: mods.multi } }
    else if (!mods.multi) clearSel()
    panel(); draw(); return
  }
  const from = pend.length ? pend[pend.length - 1] : undefined
  const p = tool === 'moebel' || tool === 'flaeche' ? gridPt(w, free, tool === 'moebel' ? 0.25 : 99) : snapPt(w, free, from, mods.shift)
  if (tool === 'wand') {
    if (!pend.length) pend = [p]
    else if (Math.hypot(p[0] - pend[0][0], p[1] - pend[0][1]) > 0.05) {
      snapshot(); pushEl({ t: 'wand', a: pend[0], b: p, y0: def.y0, h: def.h, dicke: def.dicke, mat: mat(), auf: [] })
      pend = def.kette ? [p] : []; commit()
    }
  } else if (tool === 'treppe') {
    if (!pend.length) pend = [p]
    else if (Math.hypot(p[0] - pend[0][0], p[1] - pend[0][1]) > 0.3) { snapshot(); pushEl({ t: 'treppe', a: pend[0], b: p, breite: def.tBreite, y0: def.y0, y1: def.tY1, mat: mat() }); pend = []; commit() }
  } else if (tool === 'flaeche') {
    if (!pend.length) pend = [p]
    else if (Math.abs(p[0] - pend[0][0]) > 0.1 && Math.abs(p[1] - pend[0][1]) > 0.1) {
      snapshot(); pushEl({ t: 'flaeche', pts: rectPts(pend[0], p), y: def.fY, dicke: def.fDicke, mat: mat() }); pend = []
      tool = 'sel'; commit() // gleich Pfeile + Größe in % anbieten
    }
  } else if (tool === 'poly') {
    if (mods.detail >= 2) { finishPoly(); return }
    pend.push(p)
  } else if (tool === 'tuer' || tool === 'fenster') {
    const h = wallAt(w)
    if (h) {
      snapshot(); const wd = doc.elemente[h.i] as Wand, o: Oeffnung = tool === 'tuer' ? { art: 'tuer', s: Math.round(h.s * 10) / 10, breite: def.oBreite, y0: 0, h: def.oH } : { art: 'fenster', s: Math.round(h.s * 10) / 10, breite: def.oBreite, y0: def.oY0 || 0.9, h: Math.min(def.oH, 1.4) }
      wd.auf = [...(wd.auf ?? []), o]; ids = [h.i]; commit()
    }
  } else if (tool === 'lern') {
    const name = window.prompt('Name des Lernplatzes (z. B. Raum A1):', 'Klassenraum'); if (name) { snapshot(); pushEl({ t: 'lern', x: p[0], z: p[1], y: def.y0, name }); commit() }
  } else if (tool === 'moebel') {
    const a = MOEBEL[def.mArt]; if (!a) return
    snapshot(); pushEl({ t: 'moebel', art: def.mArt, x: p[0], z: p[1], y: def.y0 + (a.y ?? 0), w: a.w, d: a.d, h: a.h, rot: def.mRot, mat: def.mOwn ? mat() : a.main }); commit()
  }
  draw()
}
function finishPoly() {
  if (pend.length >= 3) { snapshot(); pushEl({ t: 'flaeche', pts: pend, y: def.fY, dicke: def.fDicke, mat: mat() }); pend = []; commit() } else { pend = []; draw() }
}
function finishOrCancel(ok: boolean) {
  if (ok) { if (tool === 'poly') finishPoly(); else { pend = []; draw() } } else { pend = []; draw() }
}

// ---------- Aktionen auf der Auswahl ----------
function xfSel(build: (b: Box) => Partial<Xf>) {
  const es = selEls(), b = boxOfAll(es); if (!b || !es.length) return
  snapshot(); const o: Xf = { ...XF0((b.x0 + b.x1) / 2, (b.z0 + b.z1) / 2, b.y0), ...build(b) }
  es.forEach((e) => applyXf(e, o)); commit()
}
function duplicateSel() {
  const es = selEls(); if (!es.length) return; snapshot()
  const first = doc.elemente.length
  for (const e of es) { const c = JSON.parse(JSON.stringify(e)) as Element; applyXf(c, { ...XF0(), dx: 1, dz: 1 }); doc.elemente.push(c) }
  ids = es.map((_, n) => first + n); vsel = null; commit()
}
function deleteSel() { if (!ids.length) return; snapshot(); const del = new Set(ids); doc.elemente = doc.elemente.filter((_, i) => !del.has(i)); clearSel(); commit() }
function setTool(t: Tool) { tool = t; pend = []; panel(); draw() }
function doUndo() { const s = undo.pop(); if (s) { redo.push(JSON.stringify(doc)); doc = parseDoc(JSON.parse(s)); clearSel(); commit() } }
function doRedo() { const s = redo.pop(); if (s) { undo.push(JSON.stringify(doc)); doc = parseDoc(JSON.parse(s)); clearSel(); commit() } }

window.addEventListener('keydown', (e) => {
  const tag = (e.target as HTMLElement).tagName
  if (tag === 'INPUT' || tag === 'SELECT' || tag === 'TEXTAREA' || $('carApp').style.display !== 'none') return
  if (e.code === 'Space') { space = true; e.preventDefault() }
  const k = e.key.toLowerCase(), cm = e.ctrlKey || e.metaKey
  if (cm && k === 'z' && !e.shiftKey) { e.preventDefault(); doUndo(); return }
  if (cm && (k === 'y' || (e.shiftKey && k === 'z'))) { e.preventDefault(); doRedo(); return }
  if (cm && k === 'a') { e.preventDefault(); ids = doc.elemente.map((_, i) => i).filter((i) => visible(doc.elemente[i])); tool = 'sel'; panel(); draw(); return }
  if (cm && k === 'd') { e.preventDefault(); duplicateSel(); return }
  if (e.key === 'Escape') { if (pend.length) pend = []; else clearSel(); panel(); draw(); return }
  if (e.key === 'Enter' && tool === 'poly') { finishPoly(); return }
  if ((e.key === 'Delete' || e.key === 'Backspace') && ids.length) { e.preventDefault(); deleteSel(); return }
  if (e.key.startsWith('Arrow') && ids.length) {
    e.preventDefault(); const st = e.shiftKey ? 0.05 : def.snap > 0 ? def.snap : 0.1
    xfSel(() => ({ dx: e.key === 'ArrowLeft' ? st : e.key === 'ArrowRight' ? -st : 0, dz: e.key === 'ArrowUp' ? st : e.key === 'ArrowDown' ? -st : 0 })); return
  }
  if (k === 'r' && !cm) { if (tool === 'moebel') { def.mRot = (def.mRot + 15) % 360; draw(); panel() } else if (ids.length) xfSel(() => ({ rot: ((e.shiftKey ? 90 : 15) * Math.PI) / 180 })); return }
  const map: Record<string, Tool> = { v: 'sel', w: 'wand', f: 'flaeche', p: 'poly', t: 'treppe', d: 'tuer', n: 'fenster', l: 'lern', m: 'moebel' }
  if (map[k] && !cm) setTool(map[k])
})
window.addEventListener('keyup', (e) => { if (e.code === 'Space') space = false })

// ---------- Panel ----------
const num = (id: string, label: string, v: number, step = 0.1) => `<div class="row"><label>${label}</label><input type="number" id="${id}" step="${step}" value="${fmt(v)}"></div>`
const matRow = (idc: string, idg: string, color: string, glas: boolean) => `<div class="row"><label>Material</label><input type="color" id="${idc}" value="${/^#/.test(color) ? color : '#9fd4ef'}"><label style="flex:0 0 auto"><input type="checkbox" id="${idg}" ${glas ? 'checked' : ''}> Glas</label></div>`
const esc = (s: string) => s.replace(/"/g, '&quot;')
function xfHtml(): string {
  const b = boxOfAll(selEls()); if (!b) return ''
  return `<h2>${ids.length > 1 ? `${ids.length} Elemente` : 'Größe & Position'}</h2>
  <small id="s_dims">Breite x ${fmt(b.x1 - b.x0)} m · Tiefe z ${fmt(b.z1 - b.z0)} m · Höhe ${fmt(b.y1 - b.y0)} m · Boden y ${fmt(b.y0)}</small>
  <div class="row"><label>Größe in %</label>x <input type="number" id="x_sx" value="100" style="width:58px"> z <input type="number" id="x_sz" value="100" style="width:58px"> y <input type="number" id="x_sy" value="100" style="width:58px"></div>
  <div class="row"><label style="flex:1 1 140px"><input type="checkbox" id="x_lock" ${def.lock ? 'checked' : ''}> gleichmäßig (x für alle)</label><button id="x_apply">Skalieren</button></div>
  <small>Skaliert um die Mitte; der Boden (tiefster Punkt) bleibt stehen.</small>
  <div class="row"><label>Verschieben um</label><input type="number" id="x_step" step="0.1" value="${fmt(def.step)}" style="width:58px"> m</div>
  <div class="pad"><span></span><button data-mv="0,1">↑</button><span></span><button data-mv="1,0">←</button><button data-mv="0,0" disabled>✥</button><button data-mv="-1,0">→</button><span></span><button data-mv="0,-1">↓</button><span></span></div>
  <div class="row"><button data-my="1">▲ höher</button><button data-my="-1">▼ tiefer</button><button data-rot="-90">↺ 90°</button><button data-rot="90">↻ 90°</button><button data-rot="15">↻ 15°</button></div>
  <div class="row"><button id="s_dup">Duplizieren</button><button id="s_del">Löschen</button></div>`
}
function panel() {
  const e = ids.length === 1 ? doc.elemente[ids[0]] : null
  let selHtml = ids.length ? '' : '<small>Nichts ausgewählt. Tippen/Klicken wählt aus, Rahmen aufziehen oder „Mehrfach“ wählt mehrere.</small>'
  if (e) {
    if (e.t === 'wand') selHtml = `<h2>Wand</h2>${num('s_ax', 'A x', e.a[0])}${num('s_az', 'A z', e.a[1])}${num('s_bx', 'B x', e.b[0])}${num('s_bz', 'B z', e.b[1])}<div class="row"><label>Länge</label><b id="s_len">${fmt(Math.hypot(e.b[0] - e.a[0], e.b[1] - e.a[1]))} m</b></div>${num('s_dicke', 'Dicke (m)', e.dicke, 0.05)}${num('s_y0', 'Unterkante y', e.y0)}${num('s_h', 'Höhe (m)', e.h)}${matRow('s_col', 's_glas', e.mat, e.mat === 'glas')}<h2>Öffnungen</h2><div class="list">${(e.auf ?? []).map((o, k) => `<div class="row"><b>${o.art === 'tuer' ? 'Tür' : 'Fenster'}</b> s <input type="number" step="0.1" id="o${k}_s" value="${fmt(o.s)}" style="width:60px"> b <input type="number" step="0.1" id="o${k}_b" value="${fmt(o.breite)}" style="width:55px"> h <input type="number" step="0.1" id="o${k}_h" value="${fmt(o.h)}" style="width:55px"> y <input type="number" step="0.1" id="o${k}_y" value="${fmt(o.y0)}" style="width:55px"> <button data-del-o="${k}">✕</button></div>`).join('') || '<small>Keine. Werkzeug Tür/Fenster nutzen und auf die Wand tippen.</small>'}</div>`
    else if (e.t === 'flaeche') selHtml = `<h2>Fläche (${e.pts.length} Punkte)</h2>${num('s_y', 'Unterkante y', e.y)}${num('s_dicke', 'Dicke (m)', e.dicke, 0.05)}<small>Oberkante: <span id="s_top">${fmt(e.y + e.dicke)}</span> m (hier läuft man)</small>${matRow('s_col', 's_glas', e.mat, e.mat === 'glas')}`
    else if (e.t === 'treppe') selHtml = `<h2>Treppe</h2>${num('s_ax', 'A x', e.a[0])}${num('s_az', 'A z', e.a[1])}${num('s_bx', 'B x', e.b[0])}${num('s_bz', 'B z', e.b[1])}${num('s_breite', 'Breite (m)', e.breite)}${num('s_y0', 'Höhe unten', e.y0)}${num('s_y1', 'Höhe oben', e.y1)}${matRow('s_col', 's_glas', e.mat, e.mat === 'glas')}`
    else if (e.t === 'moebel') selHtml = `<h2>Möbel</h2><div class="row"><label>Art</label><select id="s_art" style="width:150px">${artOptions(e.art)}</select></div>${num('s_x', 'x', e.x)}${num('s_z', 'z', e.z)}${num('s_y', 'Höhe über Boden y', e.y)}${num('s_w', 'Breite (m)', e.w, 0.05)}${num('s_d', 'Tiefe (m)', e.d, 0.05)}${num('s_h', 'Höhe (m)', e.h, 0.05)}${num('s_rot', 'Drehung (°)', e.rot, 15)}${matRow('s_col', 's_glas', e.mat, false)}`
    else selHtml = `<h2>Lernplatz</h2><div class="row"><label>Name</label><input type="text" id="s_name" value="${esc(e.name)}"></div>${num('s_x', 'x', e.x)}${num('s_z', 'z', e.z)}${num('s_y', 'y (Boden)', e.y)}`
  }
  selHtml += xfHtml()
  const tb = (t: Tool, l: string) => `<button data-tool="${t}" class="${tool === t ? 'on' : ''}">${l}</button>`
  const mGroups = [...new Set(Object.values(MOEBEL).map((m) => m.gruppe))]
  side.innerHTML = `<h1>🏗 Map-Editor</h1>
  <fieldset><h2>Werkzeuge</h2><div class="tools">${tb('sel', 'Auswahl (V)')}${tb('wand', 'Wand (W)')}${tb('flaeche', 'Fläche ▭ (F)')}${tb('poly', 'Vieleck (P)')}${tb('treppe', 'Treppe (T)')}${tb('tuer', 'Tür (D)')}${tb('fenster', 'Fenster (N)')}${tb('lern', 'Lernplatz (L)')}${tb('moebel', 'Möbel (M)')}</div>
    <div class="row"><label style="flex:1 1 200px"><input type="checkbox" id="v_multi" ${def.multi ? 'checked' : ''}> Mehrfach (Antippen fügt hinzu)</label></div>
    <div class="row"><label style="flex:1 1 200px"><input type="checkbox" id="v_box" ${def.box ? 'checked' : ''}> Rahmen-Auswahl (Ziehen markiert, auch auf Flächen/mit Finger)</label></div></fieldset>
  ${tool === 'moebel' ? `<fieldset><h2>Möbel wählen</h2><div class="row"><select id="d_mart" style="width:100%">${mGroups.map((g) => `<optgroup label="${g}">${Object.entries(MOEBEL).filter(([, m]) => m.gruppe === g).map(([k, m]) => `<option value="${k}" ${k === def.mArt ? 'selected' : ''}>${m.name}</option>`).join('')}</optgroup>`).join('')}</select></div>${num('d_mrot', 'Drehung (°, R dreht)', def.mRot, 15)}<div class="row"><label style="flex:1 1 200px"><input type="checkbox" id="d_mown" ${def.mOwn ? 'checked' : ''}> eigene Farbe (unten „Material“)</label></div><small>Höhe über dem Boden: „Unterkante y“ unten (Etage). Tafel/Spiegel hängen automatisch höher.</small></fieldset>` : ''}
  <fieldset id="sel">${selHtml}</fieldset>
  <fieldset><h2>Vorgaben für Neues</h2>
    ${num('d_dicke', 'Wanddicke (m)', def.dicke, 0.05)}${num('d_h', 'Wandhöhe (m)', def.h)}${num('d_y0', 'Unterkante y', def.y0)}
    ${matRow('d_col', 'd_glas', def.color, def.glas)}
    <div class="row"><label>Etage</label><button data-etage="0">EG</button><button data-etage="1">1. OG</button><button data-etage="2">2. OG</button></div>
    ${num('d_fy', 'Fläche: Unterkante y', def.fY)}${num('d_fd', 'Fläche: Dicke', def.fDicke, 0.05)}
    ${num('d_ob', 'Tür/Fenster Breite', def.oBreite)}${num('d_oh', 'Tür/Fenster Höhe', def.oH)}${num('d_tb', 'Treppe Breite', def.tBreite)}${num('d_ty', 'Treppe: Höhe oben', def.tY1)}
    <div class="row"><label>Raster (m, 0 = aus)</label><select id="d_snap">${[0, 0.1, 0.25, 0.5, 1, 2].map((v) => `<option ${v === def.snap ? 'selected' : ''}>${v}</option>`).join('')}</select></div>
    <div class="row"><label><input type="checkbox" id="d_kette" ${def.kette ? 'checked' : ''}> Kette (Ende = nächster Anfang)</label></div>
  </fieldset>
  <fieldset><h2>Alle Türen / Fenster</h2>
    <small>${countOpen('tuer')} Türen · ${countOpen('fenster')} Fenster im Projekt. Wirkt auf <b>alle</b> – auch nachträglich.</small>
    <div class="row"><label>Türen in %</label>b <input type="number" id="a_tb" value="100" style="width:58px"> h <input type="number" id="a_th" value="100" style="width:58px"> <button id="a_tscale">skalieren</button></div>
    <div class="row"><label>Türen auf (m)</label>b <input type="number" id="a_tbm" step="0.05" value="${fmt(def.oBreite)}" style="width:58px"> h <input type="number" id="a_thm" step="0.05" value="${fmt(def.oH)}" style="width:58px"> <button id="a_tset">setzen</button></div>
    <div class="row"><label>Fenster in %</label>b <input type="number" id="a_fb" value="100" style="width:58px"> h <input type="number" id="a_fh" value="100" style="width:58px"> <button id="a_fscale">skalieren</button></div>
  </fieldset>
  <fieldset><h2>Ansicht</h2>
    <div class="row"><button id="v_mode">${mode3d ? '2D-Plan' : '3D-Vorschau'}</button><label style="flex:0 0 auto"><input type="checkbox" id="v_grid" ${def.grid ? 'checked' : ''}> Gitter</label><label style="flex:0 0 auto"><input type="checkbox" id="v_alt" ${def.alt ? 'checked' : ''}> alte Gebäude</label></div>
    <div class="row"><label>Schnitt bei y (m)</label><input type="number" id="v_cut" step="0.5" value="${def.cut < 0 ? '' : fmt(def.cut)}" placeholder="aus"></div>
    <small>Schnitt: zeigt nur, was auf dieser Höhe steht (Grundriss einer Etage).</small>
    <div class="row"><label style="flex:1 1 200px"><input type="checkbox" id="p_on" ${ply.on ? 'checked' : ''}> Vergleichsspieler (${PLAYER_H} m)</label></div>
    ${ply.on ? `${num('p_x', 'Spieler x', ply.x, 0.5)}${num('p_z', 'Spieler z', ply.z, 0.5)}${num('p_y', 'Spieler y (Boden)', ply.y, 0.5)}<div class="row"><button id="p_mid">In Bildmitte</button></div><small>In der 2D-Ansicht den orangen Punkt ziehen.</small>` : ''}
  </fieldset>
  <fieldset><h2>Datei</h2>
    <div class="row"><label>Name</label><input type="text" id="f_name" value="${esc(doc.name)}"></div>
    <div class="row"><button id="f_save">⬇ Speichern (.bau.json)</button><button id="f_glb">⬇ GLB (Blender)</button></div>
    <div class="row"><button id="f_load">⬆ Datei laden</button><button id="f_new">Neu: Schulfläche</button><button id="f_empty">Leer</button></div>
    <div class="row"><button id="f_img">🖼 Vorlagenbild</button>${under ? `<button id="f_imgx">Bild weg</button>` : ''}</div>
    ${under ? `${num('i_x', 'Bild Mitte x', under.x, 1)}${num('i_z', 'Bild Mitte z', under.z, 1)}${num('i_w', 'Bild Breite (m)', under.w, 1)}${num('i_a', 'Deckkraft', under.a, 0.05)}` : ''}
    <div class="row"><button id="u_undo">↶ Zurück</button><button id="u_redo">↷ Vor</button></div>
    <small>${doc.elemente.length} Elemente · Autospeichern im Browser · Datei nach <code>public/welt/</code> legen.</small>
  </fieldset>`
  wirePanel()
}
const countOpen = (art: 'tuer' | 'fenster') => doc.elemente.reduce((n, e) => n + (e.t === 'wand' ? (e.auf ?? []).filter((o) => o.art === art).length : 0), 0)
/** Ändert alle Türen bzw. Fenster aller Wände: f bekommt die Öffnung und passt Breite/Höhe an */
function allOpenings(art: 'tuer' | 'fenster', f: (o: Oeffnung) => void) {
  if (!countOpen(art)) { alert('Keine ' + (art === 'tuer' ? 'Türen' : 'Fenster') + ' vorhanden.'); return }
  snapshot(); for (const e of doc.elemente) if (e.t === 'wand') for (const o of e.auf ?? []) if (o.art === art) { f(o); o.breite = Math.round(Math.max(0.3, Math.min(20, o.breite)) * 100) / 100; o.h = Math.round(Math.max(0.3, Math.min(10, o.h)) * 100) / 100 }
  commit()
}
const artOptions = (cur: string) => Object.entries(MOEBEL).map(([k, m]) => `<option value="${k}" ${k === cur ? 'selected' : ''}>${m.name}</option>`).join('')
const val = (id: string) => parseFloat(($<HTMLInputElement>(id)).value)
const on = (id: string, fn: (el: HTMLInputElement) => void, ev = 'change') => { const el = document.getElementById(id) as HTMLInputElement | null; if (el) el.addEventListener(ev, () => fn(el)) }
function wirePanel() {
  side.querySelectorAll<HTMLButtonElement>('[data-tool]').forEach((b) => b.addEventListener('click', () => setTool(b.dataset.tool as Tool)))
  side.querySelectorAll<HTMLButtonElement>('[data-etage]').forEach((b) => b.addEventListener('click', () => { const n = Number(b.dataset.etage); def.y0 = n * 3.4; def.fY = n * 3.4 + 3.2; def.tY1 = (n + 1) * 3.4; def.h = 3.2; panel() }))
  const D = (id: string, k: 'dicke' | 'h' | 'y0' | 'fY' | 'fDicke' | 'oBreite' | 'oH' | 'tBreite' | 'tY1' | 'mRot') => on(id, () => { const v = val(id); if (isFinite(v)) def[k] = v })
  D('d_dicke', 'dicke'); D('d_h', 'h'); D('d_y0', 'y0'); D('d_fy', 'fY'); D('d_fd', 'fDicke'); D('d_ob', 'oBreite'); D('d_oh', 'oH'); D('d_tb', 'tBreite'); D('d_ty', 'tY1'); D('d_mrot', 'mRot')
  on('d_col', (el) => { def.color = el.value; def.glas = false; panel() }); on('d_glas', (el) => { def.glas = el.checked })
  on('d_snap', (el) => { def.snap = parseFloat(el.value) }); on('d_kette', (el) => { def.kette = el.checked })
  on('d_mart', (el) => { def.mArt = el.value; draw() }); on('d_mown', (el) => { def.mOwn = el.checked }); on('v_multi', (el) => { def.multi = el.checked }); on('v_box', (el) => { def.box = el.checked })
  on('v_grid', (el) => { def.grid = el.checked; draw() }); on('v_alt', (el) => { def.alt = el.checked; draw() })
  on('v_cut', (el) => { const v = parseFloat(el.value); def.cut = isFinite(v) ? v : -1; draw() })
  on('p_on', (el) => { ply.on = el.checked; if (ply.on && !ply.x && !ply.z) { ply.x = view.vx; ply.z = view.vz } plyDirty(); panel(); draw() })
  on('p_x', () => { ply.x = val('p_x'); draw() }); on('p_z', () => { ply.z = val('p_z'); draw() }); on('p_y', () => { ply.y = val('p_y') })
  const pm = document.getElementById('p_mid'); if (pm) pm.addEventListener('click', () => { ply.x = view.vx; ply.z = view.vz; panel(); draw() })
  $<HTMLButtonElement>('v_mode').addEventListener('click', () => void toggle3d())
  // Auswahl bearbeiten
  const e = ids.length === 1 ? doc.elemente[ids[0]] : null
  if (e) {
    const S = (id: string, fn: (v: number) => void) => on(id, () => { const v = val(id); if (!isFinite(v)) return; snapshot(); fn(v); commit() })
    if (e.t === 'wand') {
      S('s_ax', (v) => (e.a[0] = v)); S('s_az', (v) => (e.a[1] = v)); S('s_bx', (v) => (e.b[0] = v)); S('s_bz', (v) => (e.b[1] = v))
      S('s_dicke', (v) => (e.dicke = Math.max(0.05, v))); S('s_y0', (v) => (e.y0 = v)); S('s_h', (v) => (e.h = Math.max(0.1, v)))
      ;(e.auf ?? []).forEach((o, k) => { S(`o${k}_s`, (v) => (o.s = v)); S(`o${k}_b`, (v) => (o.breite = Math.max(0.2, v))); S(`o${k}_h`, (v) => (o.h = Math.max(0.2, v))); S(`o${k}_y`, (v) => (o.y0 = Math.max(0, v))) })
      side.querySelectorAll<HTMLButtonElement>('[data-del-o]').forEach((b) => b.addEventListener('click', () => { snapshot(); (e.auf ?? []).splice(Number(b.dataset.delO), 1); commit() }))
    } else if (e.t === 'flaeche') { S('s_y', (v) => (e.y = v)); S('s_dicke', (v) => (e.dicke = Math.max(0.02, v))) }
    else if (e.t === 'treppe') { S('s_ax', (v) => (e.a[0] = v)); S('s_az', (v) => (e.a[1] = v)); S('s_bx', (v) => (e.b[0] = v)); S('s_bz', (v) => (e.b[1] = v)); S('s_breite', (v) => (e.breite = Math.max(0.5, v))); S('s_y0', (v) => (e.y0 = v)); S('s_y1', (v) => (e.y1 = v)) }
    else if (e.t === 'moebel') {
      S('s_x', (v) => (e.x = v)); S('s_z', (v) => (e.z = v)); S('s_y', (v) => (e.y = v)); S('s_w', (v) => (e.w = Math.max(0.05, v))); S('s_d', (v) => (e.d = Math.max(0.02, v))); S('s_h', (v) => (e.h = Math.max(0.02, v))); S('s_rot', (v) => (e.rot = v))
      on('s_art', (el) => { const a = MOEBEL[el.value]; if (!a) return; snapshot(); e.art = el.value; e.w = a.w; e.d = a.d; e.h = a.h; e.mat = a.main; commit() })
    } else { on('s_name', (el) => { snapshot(); e.name = el.value || 'Klassenraum'; commit() }); S('s_x', (v) => (e.x = v)); S('s_z', (v) => (e.z = v)); S('s_y', (v) => (e.y = v)) }
    if (e.t !== 'lern') {
      on('s_col', (el) => { snapshot(); (e as Wand | Flaeche | Treppe | Moebel).mat = el.value; commit() })
      on('s_glas', (el) => { snapshot(); (e as Wand | Flaeche | Treppe).mat = el.checked ? 'glas' : (document.getElementById('s_col') as HTMLInputElement).value; commit() })
    }
  }
  if (ids.length) {
    const lock = document.getElementById('x_lock') as HTMLInputElement | null
    if (lock) lock.addEventListener('change', () => { def.lock = lock.checked })
    on('x_step', (el) => { const v = parseFloat(el.value); if (isFinite(v) && v > 0) def.step = v })
    $<HTMLButtonElement>('x_apply').addEventListener('click', () => {
      const sx = val('x_sx') / 100, sz = val('x_sz') / 100, sy = val('x_sy') / 100
      if (![sx, sz, sy].every((v) => isFinite(v) && v > 0.01 && v < 100)) { alert('Bitte Prozentwerte zwischen 1 und 10000 eingeben.'); return }
      xfSel(() => (def.lock ? { sx, sz: sx, sy: sx } : { sx, sz, sy }))
    })
    side.querySelectorAll<HTMLButtonElement>('[data-mv]').forEach((b) => b.addEventListener('click', () => { const [a, c] = (b.dataset.mv as string).split(',').map(Number); if (a || c) xfSel(() => ({ dx: a * def.step, dz: c * def.step })) }))
    side.querySelectorAll<HTMLButtonElement>('[data-my]').forEach((b) => b.addEventListener('click', () => xfSel(() => ({ dy: Number(b.dataset.my) * def.step }))))
    side.querySelectorAll<HTMLButtonElement>('[data-rot]').forEach((b) => b.addEventListener('click', () => xfSel(() => ({ rot: (Number(b.dataset.rot) * Math.PI) / 180 }))))
    $<HTMLButtonElement>('s_del').addEventListener('click', deleteSel); $<HTMLButtonElement>('s_dup').addEventListener('click', duplicateSel)
  }
  const bp = (id: string, fn: () => void) => { const el = document.getElementById(id); if (el) el.addEventListener('click', fn) }
  bp('a_tscale', () => { const b = val('a_tb') / 100, h = val('a_th') / 100; if (![b, h].every((v) => isFinite(v) && v > 0)) return; allOpenings('tuer', (o) => { o.breite *= b; o.h *= h }) })
  bp('a_tset', () => { const b = val('a_tbm'), h = val('a_thm'); if (![b, h].every((v) => isFinite(v) && v > 0)) return; def.oBreite = b; def.oH = h; allOpenings('tuer', (o) => { o.breite = b; o.h = h }) })
  bp('a_fscale', () => { const b = val('a_fb') / 100, h = val('a_fh') / 100; if (![b, h].every((v) => isFinite(v) && v > 0)) return; allOpenings('fenster', (o) => { o.breite *= b; o.h *= h }) })
  // Datei
  on('f_name', (el) => { doc.name = el.value || 'Neu'; save() })
  $<HTMLButtonElement>('f_save').addEventListener('click', () => download(new Blob([JSON.stringify(doc, null, 1)], { type: 'application/json' }), `${fileName()}.bau.json`))
  $<HTMLButtonElement>('f_glb').addEventListener('click', () => void exportGlb())
  $<HTMLButtonElement>('f_load').addEventListener('click', () => pick('.json,application/json', (f) => { void f.text().then((t) => { try { snapshot(); doc = parseDoc(JSON.parse(t)); clearSel(); commit(); fitView() } catch { alert('Die Datei ist keine gültige Bau-Datei.') } }) }))
  $<HTMLButtonElement>('f_new').addEventListener('click', () => { if (!doc.elemente.length || confirm('Aktuelles Projekt verwerfen und mit der Schulfläche neu beginnen?')) { snapshot(); doc = schulStart(); clearSel(); commit() } })
  $<HTMLButtonElement>('f_empty').addEventListener('click', () => { if (!doc.elemente.length || confirm('Alles löschen?')) { snapshot(); doc = newDoc('Neu'); clearSel(); commit() } })
  $<HTMLButtonElement>('f_img').addEventListener('click', () => pick('image/*', (f) => { const img = new Image(); img.onload = () => { under = { img, x: view.vx, z: view.vz, w: 200, a: 0.5 }; panel(); draw() }; img.src = URL.createObjectURL(f) }))
  const fi = document.getElementById('f_imgx'); if (fi) fi.addEventListener('click', () => { under = null; panel(); draw() })
  if (under) { on('i_x', () => { under!.x = val('i_x'); draw() }); on('i_z', () => { under!.z = val('i_z'); draw() }); on('i_w', () => { under!.w = Math.max(1, val('i_w')); draw() }); on('i_a', () => { under!.a = Math.max(0, Math.min(1, val('i_a'))); draw() }) }
  $<HTMLButtonElement>('u_undo').addEventListener('click', doUndo); $<HTMLButtonElement>('u_redo').addEventListener('click', doRedo)
}
const fileName = () => (doc.name || 'Neu').replace(/[^\w\-äöüÄÖÜß]+/g, '_')
function download(b: Blob, name: string) { const a = document.createElement('a'); a.href = URL.createObjectURL(b); a.download = name; a.click(); setTimeout(() => URL.revokeObjectURL(a.href), 2000) }
function pick(accept: string, fn: (f: File) => void) { const i = document.createElement('input'); i.type = 'file'; i.accept = accept; i.onchange = () => { if (i.files?.[0]) fn(i.files[0]) }; i.click() }
async function exportGlb() {
  const { GLTFExporter } = await import('three/examples/jsm/exporters/GLTFExporter.js')
  const buf = (await new GLTFExporter().parseAsync(buildBauGroup(THREE, doc), { binary: true })) as ArrayBuffer
  download(new Blob([buf], { type: 'model/gltf-binary' }), `${fileName()}.glb`)
}

// ---------- Bedienknöpfe im Bild (für iPad: kein Rechtsklick / keine Tastatur nötig) ----------
const fab = $('fab')
fab.innerHTML = `<button id="fab_side" title="Seitenleiste">☰</button><button id="fab_in">＋</button><button id="fab_out">－</button><button id="fab_fit" title="alles zeigen">⌂</button><button id="fab_undo">↶</button><button id="fab_redo">↷</button><button id="fab_done" style="display:none">✓ Fertig</button><button id="fab_cancel">✕</button>`
$('fab_in').addEventListener('click', () => zoomAt(W() / 2, H() / 2, 1.4)); $('fab_out').addEventListener('click', () => zoomAt(W() / 2, H() / 2, 1 / 1.4)); $('fab_fit').addEventListener('click', fitView)
$('fab_undo').addEventListener('click', doUndo); $('fab_redo').addEventListener('click', doRedo)
$('fab_done').addEventListener('click', () => finishOrCancel(true)); $('fab_cancel').addEventListener('click', () => { if (pend.length) finishOrCancel(false); else { clearSel(); panel(); draw() } })
$('fab_side').addEventListener('click', () => { side.style.display = side.style.display === 'none' ? '' : 'none'; resize() })

// ---------- 3D-Vorschau ----------
let r3: THREE.WebGLRenderer | null = null, sc3: THREE.Scene | null = null, cam3: THREE.PerspectiveCamera | null = null, ctl: { update: () => void; target: THREE.Vector3; dispose: () => void } | null = null, grp3: THREE.Group | null = null, dirty3 = true, raf = 0
let plyGrp: THREE.Group | null = null
function plyDirty() { if (plyGrp && sc3) { sc3.remove(plyGrp); plyGrp = null } }
async function toggle3d() {
  mode3d = !mode3d
  c3.style.display = mode3d ? 'block' : 'none'; c2.style.visibility = mode3d ? 'hidden' : 'visible'
  if (mode3d) {
    if (!r3) {
      const { OrbitControls } = await import('three/examples/jsm/controls/OrbitControls.js')
      r3 = new THREE.WebGLRenderer({ antialias: true }); r3.setPixelRatio(Math.min(2, devicePixelRatio)); c3.appendChild(r3.domElement); r3.domElement.style.touchAction = 'none'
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
  if (ply.on) { if (!plyGrp) { plyGrp = buildPlayer(THREE); sc3.add(plyGrp) } plyGrp.position.set(ply.x, ply.y, ply.z) } else if (plyGrp) plyDirty()
  const r = c3.getBoundingClientRect(); if (r.width && (r3.domElement.width !== Math.floor(r.width * r3.getPixelRatio()))) { r3.setSize(r.width, r.height); cam3.aspect = r.width / r.height; cam3.updateProjectionMatrix() }
  ctl.update(); r3.render(sc3, cam3); raf = requestAnimationFrame(loop3)
}

// ---------- Reiter Map-Editor / Auto-Editor ----------
function showTab(t: 'map' | 'car') {
  $('mapApp').style.display = t === 'map' ? 'flex' : 'none'; $('carApp').style.display = t === 'car' ? 'flex' : 'none'
  $('tab_map').classList.toggle('on', t === 'map'); $('tab_car').classList.toggle('on', t === 'car')
  if (t === 'car') { initCarEditor(); resizeCarEditor() } else resize()
  try { localStorage.setItem('bau-editor-tab', t) } catch { /* privat */ }
}
$('tab_map').addEventListener('click', () => showTab('map')); $('tab_car').addEventListener('click', () => showTab('car'))

// ---------- Start ----------
try { const s = localStorage.getItem(KEY); if (s) doc = parseDoc(JSON.parse(s)); else doc = schulStart() } catch { doc = schulStart() }
window.addEventListener('resize', () => { resize(); resizeCarEditor() })
panel(); resize()
try { if (localStorage.getItem('bau-editor-tab') === 'car') showTab('car') } catch { /* privat */ }
