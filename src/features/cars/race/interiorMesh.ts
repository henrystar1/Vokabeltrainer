import type * as T from 'three'
import type { Bld } from './city'
import { layoutOf, type Rect } from './interior'
import { houseId, houseStyles, wallColors } from './house'
import { WIN, windowSlots, windowsWanted, type WinSlot } from './windows'

type THREE = typeof T

/** Sichtbarer Innenraum eines Hauses: wird nur für das Haus gebaut, in dem die Figur steht; die Außenhaut des Hauses wird dann ausgeblendet. */
export function makeInteriorViewer(THREE: THREE, scene: T.Scene, ext: { geo: T.BufferGeometry; ranges: Map<Bld, [number, number]> }, night: boolean) {
  let cur: Bld | null = null
  let lastWall: T.Material | null = null
  let group: T.Group | null = null
  let saved: { b: Bld; arr: Float32Array } | null = null
  const dim = night ? 0.6 : 1
  const mat = (c: number, o = 1, side: T.Side = THREE.DoubleSide) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(dim), emissive: new THREE.Color(c).multiplyScalar(0.35 * dim), roughness: 0.9, side, transparent: o < 1, opacity: o })
  const mats = { marble: mat(0xe9e4da), floor: mat(0xb08968), roof: mat(0xe5e7eb), part: mat(0xf1efe8, 0.5), beton: mat(0x9b9a95), putz: mat(0xf0eee8), holz: mat(0x8a5a34), stab: mat(0x2a2e34), leiste: mat(0xf7f6f2), stahl: new THREE.MeshStandardMaterial({ color: 0x5c2e1a, roughness: 0.8 }) }
  /** Dicke der Geschossdecken und des Belags darauf */
  const DECKE = 0.42, BELAG = 0.07
  /** eine Lage im Inneren (nur bei Ruinen sichtbar) */
  const lage = (g: T.Group, r: Rect, y: number, m: T.Material) => { if (r.x1 - r.x0 < 0.05 || r.z1 - r.z0 < 0.05) return; const q = new THREE.Mesh(new THREE.PlaneGeometry(r.x1 - r.x0, r.z1 - r.z0).rotateX(-Math.PI / 2), m); q.position.set((r.x0 + r.x1) / 2, y, (r.z0 + r.z1) / 2); g.add(q) }

  /** Dauerhaft ausgeblendete Außenhüllen (Villa: eigene Glasfassade): Original der Eckpunkte */
  const hiddenOrig = new Map<Bld, Float32Array>()
  const restore = () => {
    if (!saved) return
    const [a] = ext.ranges.get(saved.b)!
    const p = ext.geo.getAttribute('position') as T.BufferAttribute
    if (!hiddenOrig.has(saved.b)) { ;(p.array as Float32Array).set(saved.arr, a * 3); p.needsUpdate = true }
    saved = null
  }
  const setHidden = (b: Bld, on: boolean) => {
    const r = ext.ranges.get(b); if (!r) return
    const p = ext.geo.getAttribute('position') as T.BufferAttribute, arr = p.array as Float32Array
    if (on) {
      if (hiddenOrig.has(b)) return
      hiddenOrig.set(b, saved && saved.b === b ? saved.arr : arr.slice(r[0] * 3, r[1] * 3))
      arr.fill(0, r[0] * 3, r[1] * 3); p.needsUpdate = true
    } else {
      const o = hiddenOrig.get(b); if (!o) return
      hiddenOrig.delete(b)
      if (!(saved && saved.b === b)) { arr.set(o, r[0] * 3); p.needsUpdate = true }
    }
  }
  const clear = () => {
    if (group) { scene.remove(group); group.traverse((o) => { const m = o as T.Mesh; if (m.geometry) m.geometry.dispose() }); group = null }
  }
  const box = (g: T.Group, r: Rect, y0: number, y1: number, m: T.Material) => {
    if (r.x1 - r.x0 < 0.01 || r.z1 - r.z0 < 0.01 || y1 - y0 < 0.01) return
    const mesh = new THREE.Mesh(new THREE.BoxGeometry(r.x1 - r.x0, y1 - y0, r.z1 - r.z0), m)
    mesh.position.set((r.x0 + r.x1) / 2, (y0 + y1) / 2, (r.z0 + r.z1) / 2); g.add(mesh)
  }
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x9cc7e8, transparent: true, opacity: 0.22, roughness: 0.1, metalness: 0.1, side: THREE.DoubleSide, depthWrite: false })
  const frameMat = new THREE.MeshStandardMaterial({ color: 0xf2f2ee, roughness: 0.7 })
  /** Wandstück mit Fensteröffnungen (Brüstung, Sturz, Rahmen und leicht getöntes Glas); Fenster außerhalb des Stücks werden übersprungen */
  const wallWin = (g: T.Group, r: Rect, y0: number, y1: number, slots: WinSlot[], m: T.Material, fine = true) => {
    const alongX = r.x1 - r.x0 > r.z1 - r.z0
    const c = alongX ? (r.z0 + r.z1) / 2 : (r.x0 + r.x1) / 2
    const lo = alongX ? r.x0 : r.z0, hi = alongX ? r.x1 : r.z1
    const mine = slots.filter((s) => (alongX ? s.nz !== 0 && Math.abs(s.z - c) < 0.9 : s.nx !== 0 && Math.abs(s.x - c) < 0.9)).map((s) => (alongX ? s.x : s.z)).filter((u) => u - 1.2 > lo && u + 1.2 < hi).sort((a, b) => a - b)
    const seg = (a: number, z: number, ya: number, yb: number) => box(g, alongX ? { x0: a, x1: z, z0: r.z0, z1: r.z1 } : { x0: r.x0, x1: r.x1, z0: a, z1: z }, ya, yb, m)
    const sill = y0 + WIN.mid - WIN.fh / 2 + 0.1, head = y0 + WIN.mid + WIN.fh / 2 - 0.1
    let cur0 = lo
    for (const u of mine) {
      seg(cur0, u - 1.1, y0, y1)
      seg(u - 1.1, u + 1.1, y0, sill); seg(u - 1.1, u + 1.1, head, y1)
      const pm = (w: number, h: number, d: number, px: number, py: number, mat: T.Material) => { const q = new THREE.Mesh(new THREE.BoxGeometry(alongX ? w : d, h, alongX ? d : w), mat); q.position.set(alongX ? px : c, py, alongX ? c : px); g.add(q) }
      pm(2.0, head - sill, 0.04, u, (sill + head) / 2, glassMat)
      if (fine) { pm(2.2, 0.08, 0.14, u, sill + 0.04, frameMat); pm(2.2, 0.08, 0.14, u, head - 0.04, frameMat)
      pm(0.08, head - sill, 0.14, u - 1.06, (sill + head) / 2, frameMat); pm(0.08, head - sill, 0.14, u + 1.06, (sill + head) / 2, frameMat); pm(0.06, head - sill, 0.14, u, (sill + head) / 2, frameMat) }
      cur0 = u + 1.1
    }
    seg(cur0, hi, y0, y1)
  }
  const build = (b: Bld, wallMat0: T.Material, ruine = false) => {
    const L = layoutOf(b)
    const villa = houseStyles.get(houseId(b)) === 'villa'
    const wc = villa ? undefined : wallColors.get(houseId(b))
    const wallMat: T.Material = wc ? new THREE.MeshStandardMaterial({ color: new THREE.Color(wc).multiplyScalar(dim), roughness: 0.9, side: THREE.DoubleSide }) : wallMat0
    const g = new THREE.Group()
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2
    const FH = L.fh, top = L.floors * FH
    // Decken: Belag, Estrich und dicke Betonplatte, unten weiß verputzt; an der Treppe sieht man die Schichten
    for (let k = 0; k <= L.floors; k++) {
      // Platte k, über dem Lauf k−1 mit Loch (oberer Teil)
      const f = k >= 1 ? L.flights[k - 1] : undefined
      // Erdgeschoss: Boden knapp über dem Gehweg (Oberkante 0,25), sonst bliebe er unsichtbar
      const m = k === L.floors ? mats.roof : villa ? mats.marble : mats.floor
      const platte = (r0: Rect) => {
        // etwas eingerückt, damit die Stirnseite nicht mit der Außenwand flimmert
        const r: Rect = { x0: Math.max(r0.x0, x0 + 0.08), x1: Math.min(r0.x1, x1 - 0.08), z0: Math.max(r0.z0, z0 + 0.08), z1: Math.min(r0.z1, z1 - 0.08) }
        if (k === 0) { box(g, r, 0, 0.28, m); return } const y = k * FH
        box(g, r, y - BELAG, y, m); box(g, r, y - DECKE + 0.03, y - BELAG, mats.beton); box(g, r, y - DECKE, y - DECKE + 0.03, mats.putz)
        if (!ruine) return
        // Bruchstelle: Innenleben der Platte (gefüllt, mit Bewehrung aus Stahl)
        for (const t of [0.3, 0.55, 0.8]) lage(g, r, y - DECKE * t, mats.beton)
        for (let x = r.x0 + 0.4; x < r.x1; x += 0.8) box(g, { x0: x - 0.017, x1: x + 0.017, z0: r.z0, z1: r.z1 }, y - 0.3, y - 0.266, mats.stahl)
        for (let z = r.z0 + 0.4; z < r.z1; z += 0.8) box(g, { x0: r.x0, x1: r.x1, z0: z - 0.017, z1: z + 0.017 }, y - 0.266, y - 0.232, mats.stahl)
      }
      if (!f) { platte({ x0, x1, z0, z1 }); continue }
      const axisX = f.lane.x1 - f.lane.x0 > f.lane.z1 - f.lane.z0
      const a = f.lo + (f.dir === 1 ? 0.38 : 0) * (f.hi - f.lo), c = f.lo + (f.dir === 1 ? 1 : 0.62) * (f.hi - f.lo)
      const hole: Rect = axisX ? { x0: a, x1: c, z0: f.lane.z0, z1: f.lane.z1 } : { x0: f.lane.x0, x1: f.lane.x1, z0: a, z1: c }
      platte({ x0, x1, z0, z1: hole.z0 }); platte({ x0, x1, z0: hole.z1, z1 })
      platte({ x0, x1: hole.x0, z0: hole.z0, z1: hole.z1 }); platte({ x0: hole.x1, x1, z0: hole.z0, z1: hole.z1 })
      // Geländer an den langen Seiten der Öffnung, dazu eine Holzleiste auf der Kante
      const y = k * FH, zuAx = (u0: number, u1: number, v: number, w: number): Rect => (axisX ? { x0: u0, x1: u1, z0: v - w, z1: v + w } : { x0: v - w, x1: v + w, z0: u0, z1: u1 }), v0 = axisX ? f.lane.z0 : f.lane.x0, v1 = axisX ? f.lane.z1 : f.lane.x1, lo = axisX ? x0 : z0, hi = axisX ? x1 : z1, q0 = axisX ? z0 : x0, q1 = axisX ? z1 : x1
      for (const [v, s] of [[v0, -1], [v1, 1]] as const) {
        box(g, zuAx(a, c, v, 0.045), y - 0.02, y + 0.03, mats.holz); if (k === L.floors || Math.min(v - q0, q1 - v) < 0.7) continue
        const vg = v + s * 0.05, e0 = Math.max(lo + 0.3, a), e1 = Math.min(hi - 0.3, c); box(g, zuAx(e0, e1, vg, 0.035), y + 0.95, y + 1.01, mats.holz); box(g, zuAx(e0, e1, vg, 0.012), y + 0.1, y + 0.13, mats.stab)
        const n = Math.max(2, Math.round((e1 - e0) / (ruine ? 0.6 : 0.16))); for (let i = 0; i <= n; i++) { const u = e0 + ((e1 - e0) * i) / n, d = i % 8 ? 0.009 : 0.022; box(g, zuAx(u - d, u + d, vg, d), y + 0.02, y + 0.96, mats.stab) }
      }
    }
    // Außenwände: Erdgeschoss mit Türöffnung, darüber geschlossen
    if (windowsWanted(b) || b.kind === 'army') {
      const sG = windowSlots(b, true), sU = windowSlots(b, false), nf = L.floors
      for (const r of L.outerG) wallWin(g, r, 0, FH, sG, wallMat)
      for (const r of L.outerUp) { for (let k = 1; k < L.floors; k++) { if (k < nf) wallWin(g, r, k * FH, (k + 1) * FH, sU, wallMat, k < WIN.floorCap); else box(g, r, k * FH, (k + 1) * FH, wallMat) } }
    } else {
      for (const r of L.outerG) box(g, r, 0, FH, wallMat)
      for (const r of L.outerUp) box(g, r, FH, top, wallMat)
    }
    // Zwischenwände je Geschoss
    for (let k = 0; k < L.floors; k++) for (const r of L.inner) box(g, r, k * FH, (k + 1) * FH - DECKE, mats.part)
    // Fußleisten
    if (!ruine) for (let k = 0; k < L.floors; k++) { const y = k * FH + (k ? 0 : 0.28); for (const r of k ? L.outerUp : L.outerG) if (r.x1 - r.x0 > 0.6 || r.z1 - r.z0 > 0.6) box(g, r.x1 - r.x0 > r.z1 - r.z0 ? ((r.z0 + r.z1) / 2 < b.z ? { ...r, z0: r.z1, z1: r.z1 + 0.025 } : { ...r, z0: r.z0 - 0.025, z1: r.z0 }) : (r.x0 + r.x1) / 2 < b.x ? { ...r, x0: r.x1, x1: r.x1 + 0.025 } : { ...r, x0: r.x0 - 0.025, x1: r.x0 }, y, y + 0.11, mats.leiste) }
    // Treppen: Trittstufen mit Überstand, helle Setzstufen, Wangen, verputzte Unterseite und Geländer
    for (const f of L.flights) {
      const axisX = f.lane.x1 - f.lane.x0 > f.lane.z1 - f.lane.z0, len = f.hi - f.lo, n = Math.max(16, Math.round(FH / 0.2)), st = len / n, v0 = axisX ? f.lane.z0 : f.lane.x0, v1 = axisX ? f.lane.z1 : f.lane.x1
      const R = (u0: number, u1: number, a: number, c: number): Rect => (axisX ? { x0: Math.min(u0, u1), x1: Math.max(u0, u1), z0: a, z1: c } : { x0: a, x1: c, z0: Math.min(u0, u1), z1: Math.max(u0, u1) }), U = (t: number) => (f.dir === 1 ? f.lo + t * len : f.hi - t * len), y0 = f.k * FH
      for (let i = 0; i < n; i++) {
        const y1 = y0 + ((i + 1) / n) * FH, vorn = U(i / n), hinten = U((i + 1) / n)
        box(g, R(vorn - f.dir * 0.035, hinten, v0 + 0.05, v1 - 0.05), y1 - 0.055, y1, villa ? mats.marble : mats.holz)
        box(g, R(vorn, vorn + f.dir * 0.03, v0 + 0.05, v1 - 0.05), y1 - FH / n, y1 - 0.055, mats.putz)
      }
      // schräge Teile: Wangen, Unterseite, Handläufe
      const ang = Math.atan2(FH, len), lang = Math.hypot(FH, len), schraeg = (v: number, w: number, h: number, ab: number, m: T.Material) => { const q = new THREE.Mesh(new THREE.BoxGeometry(axisX ? lang : w, h, axisX ? w : lang), m); q.position.set(axisX ? (f.lo + f.hi) / 2 : v, y0 + FH / 2 + ab, axisX ? v : (f.lo + f.hi) / 2); if (axisX) q.rotation.z = ang * f.dir; else q.rotation.x = -ang * f.dir; g.add(q) }
      schraeg((v0 + v1) / 2, v1 - v0 - 0.1, 0.12, -0.16, mats.putz); for (const v of [v0 + 0.03, v1 - 0.03]) schraeg(v, 0.06, 0.34, 0.0, mats.leiste)
      for (const v of [v0 + 0.03, v1 - 0.03]) { schraeg(v, 0.07, 0.06, 1.02, mats.holz); const m = ruine ? n / 4 : n; for (let i = 0; i < m; i++) { const t = (i + 0.5) / m, u = U(t), y = y0 + t * FH, d = i % 8 ? 0.01 : 0.025; box(g, R(u - d, u + d, v - d, v + d), y + 0.1, y + 1.0, mats.stab) } }
      void st
    }
    // Einrichtung
    for (const s of L.solids) {
      const y0 = s.y0 ?? 0
      if (s.h < 0.01 || s.ghost) continue
      const m = new THREE.Mesh(new THREE.BoxGeometry(s.x1 - s.x0, s.h, s.z1 - s.z0), new THREE.MeshStandardMaterial({ color: new THREE.Color(s.color).multiplyScalar(dim), roughness: 0.7 }))
      m.position.set((s.x0 + s.x1) / 2, y0 + s.h / 2, (s.z0 + s.z1) / 2); g.add(m)
    }
    return g
  }
  const show = (b: Bld | null, wallMat: T.Material) => {
    if (b === cur) return
    restore(); clear(); cur = b; lastWall = wallMat
    if (!b) return
    const r = ext.ranges.get(b)
    if (r) {
      const p = ext.geo.getAttribute('position') as T.BufferAttribute
      const arr = p.array as Float32Array
      saved = { b, arr: hiddenOrig.get(b) ?? arr.slice(r[0] * 3, r[1] * 3) }
      arr.fill(0, r[0] * 3, r[1] * 3); p.needsUpdate = true
    }
    group = build(b, wallMat); scene.add(group)
  }
  const refresh = (wf?: (b: Bld) => T.Material) => { const b = cur; if (!b || !lastWall) return; cur = null; show(b, wf ? wf(b) : lastWall) }
  return { show, refresh, setHidden, /** Innenraum ohne ihn zu zeigen (Ruinen) */ bauen: build }
}
