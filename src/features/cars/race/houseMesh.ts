import type * as T from 'three'
import { setExtraSolids } from './interior'
import { makeFurnKit } from './furnMesh'
import { FURNITURE, furnDef, furnRects, garageDoor, houseById, houseStyles, poolRect, type Furn, type GarageDoor, type HouseData, type HouseStyle } from './house'
import { layoutOf } from './interior'
import { yardSides } from './houseDecor'
import { windowFloors, windowSlots, winY } from './windows'
import { setPools } from './lake'
import type { Bld } from './city'

type THREE = typeof T

/** Garagentore (Rolltor, animiert) und Möbel der gekauften Häuser. */
export interface HouseWorld {
  setHouses: (list: HouseData[]) => void
  /** Möbel eines Hauses sofort neu zeichnen (Editor) */
  setFurn: (bld: number, f: Furn[]) => void
  setDoor: (bld: number, open: boolean) => void
  /** Haustyp (Stadthaus, Landhaus, Villa) */
  setStyle: (bld: number, style: HouseStyle) => void
  /** Wandfarbe eines Hauses (null = Original) */
  setWall: (bld: number, color: string | null) => void
  /** Haus, in dem man gerade steht (-1 = keins): Außenfarbhülle ausblenden */
  setInside: (bld: number) => void
  tick: (px: number, pz: number, dt: number) => void
  doorK: (bld: number) => number
  dispose: () => void
}

export interface HouseHooks { /** Original-Hülle ausblenden (Villa) */ hide?: (b: Bld, on: boolean) => void; /** Standard-Garten ausblenden */ decor?: (b: Bld, on: boolean) => void; /** Innenansicht neu bauen (Wandmaterial) */ refresh?: () => void }

export function makeHouseWorld(THREE: THREE, scene: T.Scene, hooks: HouseHooks = {}): HouseWorld {
  const root = new THREE.Group(); scene.add(root)
  const geo = new THREE.BoxGeometry(1, 1, 1)
  const mats = new Map<number, T.MeshStandardMaterial>()
  const mat = (c: number) => { let m = mats.get(c); if (!m) { m = new THREE.MeshStandardMaterial({ color: c, roughness: 0.8 }); mats.set(c, m) } return m }
  interface Entry { bld: number; door: GarageDoor; panel: T.Group; k: number; want: number; furn: T.Group; cx: number; cz: number; shell: T.Mesh | null; style: HouseStyle; ext: T.Group | null; pool: { x0: number; x1: number; z0: number; z1: number } | null }
  let inside = -1
  const entries = new Map<number, Entry>()
  const kit = makeFurnKit(THREE)
  const buildFurn = (g: T.Group, f: Furn[], b: Bld) => {
    g.clear()
    const fh = layoutOf(b).fh
    for (const it of f) {
      const d = furnDef(it.k) ?? FURNITURE[0]
      const m = kit.build(d.id, d.w, d.d, d.h)
      m.position.set(it.x, (it.f ?? 0) * fh + (it.f ? 0.06 : 0.3), it.z); m.rotation.y = it.r ? Math.PI / 2 : 0
      g.add(m)
    }
  }
  const makeDoor = (d: GarageDoor): { frame: T.Group; panel: T.Group } => {
    const frame = new THREE.Group()
    const rot = Math.atan2(d.nx, d.nz)
    frame.position.set(d.x + d.nx * 0.12, 0, d.z + d.nz * 0.12); frame.rotation.y = rot
    const post = (x: number) => { const m = new THREE.Mesh(geo, mat(0xd1d5db)); m.scale.set(0.3, d.h + 0.3, 0.3); m.position.set(x, (d.h + 0.3) / 2, 0); frame.add(m) }
    post(-d.w / 2 - 0.15); post(d.w / 2 + 0.15)
    const lintel = new THREE.Mesh(geo, mat(0xd1d5db)); lintel.scale.set(d.w + 0.6, 0.3, 0.3); lintel.position.set(0, d.h + 0.15, 0); frame.add(lintel)
    const dark = new THREE.Mesh(geo, mat(0x0b0f17)); dark.scale.set(d.w, d.h, 0.06); dark.position.set(0, d.h / 2, -0.05); frame.add(dark)
    const panel = new THREE.Group(); panel.position.set(0, d.h, 0.05)
    const n = 8
    for (let i = 0; i < n; i++) {
      const s = new THREE.Mesh(geo, mat(i % 2 ? 0x9ca3af : 0xb6bcc6)); s.scale.set(d.w, d.h / n - 0.02, 0.1); s.position.set(0, -(i + 0.5) * (d.h / n), 0); panel.add(s)
    }
    frame.add(panel)
    return { frame, panel }
  }
  const shellMat = new THREE.MeshStandardMaterial({ roughness: 0.9, polygonOffset: true, polygonOffsetFactor: -1, polygonOffsetUnits: -1 })
  const paintShell = (e: Entry, color: string | null) => {
    const b = houseById(e.bld); if (!b) return
    if (!color || e.style === 'villa') { if (e.shell) { root.remove(e.shell); e.shell.material instanceof THREE.Material && e.shell.material.dispose(); e.shell = null } return }
    if (!e.shell) { const m = new THREE.Mesh(geo, shellMat.clone()); m.scale.set(b.w + 0.04, b.h - 0.06, b.d + 0.04); m.position.set(b.x, (b.h - 0.06) / 2, b.z); root.add(m); e.shell = m }
    ;(e.shell.material as T.MeshStandardMaterial).color.set(color)
  }

  // ---- Haustypen: Landhaus (Satteldach) und Glas-Villa (mit Pool) ----
  const lm = (c: number, o: Partial<T.MeshStandardMaterialParameters> = {}) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.8, ...o })
  const addBox = (g: T.Object3D, m: T.Material, w: number, h: number, d: number, x: number, y: number, z: number) => { const o = new THREE.Mesh(geo, m); o.scale.set(w, h, d); o.position.set(x, y, z); g.add(o); return o }
  const tileTex = (() => { const c = document.createElement('canvas'); c.width = c.height = 64; const g = c.getContext('2d')!; g.fillStyle = '#9a3b2a'; g.fillRect(0, 0, 64, 64); for (let y = 0; y < 64; y += 8) { g.fillStyle = y % 16 ? '#8a3324' : '#a8442f'; g.fillRect(0, y, 64, 7); g.fillStyle = 'rgba(0,0,0,0.25)'; g.fillRect(0, y + 7, 64, 1) } const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; return t })()
  const buildLandhaus = (b: Bld): T.Group => {
    const g = new THREE.Group()
    const L = layoutOf(b), long = b.w >= b.d, rw = (long ? b.w : b.d) + 1.8, rd = (long ? b.d : b.w) + 1.8, rh = Math.min(6.5, Math.min(b.w, b.d) * 0.3)
    const sh = new THREE.Shape(); sh.moveTo(-rd / 2, 0); sh.lineTo(rd / 2, 0); sh.lineTo(0, rh); sh.closePath()
    const eg = new THREE.ExtrudeGeometry(sh, { depth: rw, bevelEnabled: false })
    eg.translate(0, 0, -rw / 2)
    const mat = new THREE.MeshStandardMaterial({ map: tileTex, roughness: 0.85 }); tileTex.repeat.set(rw / 6, 1.2)
    const roof = new THREE.Mesh(eg, mat)
    roof.position.set(b.x, L.floors * L.fh > b.h ? b.h : b.h, b.z); roof.rotation.y = long ? Math.PI / 2 : 0
    g.add(roof)
    const brick = lm(0x8b4a3a, { roughness: 0.95 })
    const cx = b.x + (long ? rw * 0.28 : 0), cz = b.z + (long ? 0 : rw * 0.28)
    addBox(g, brick, 1.4, rh * 0.9 + 1.2, 1.4, cx, b.h + rh * 0.45 + 0.6, cz); addBox(g, lm(0x374151), 1.7, 0.2, 1.7, cx, b.h + rh * 0.9 + 1.25, cz)
    // Fensterläden an allen Fenstern (eine Instanz-Gruppe)
    const slots = [...windowSlots(b, true), ...windowSlots(b, false)], nf = windowFloors(b)
    const sm = lm(0x2f6f4f, { roughness: 0.7 })
    const im = new THREE.InstancedMesh(geo, sm, Math.max(1, slots.length * nf * 2)); let n = 0
    const o = new THREE.Object3D()
    for (let k = 0; k < nf; k++) for (const sl of k === 0 ? windowSlots(b, true) : windowSlots(b, false)) {
      const tx = sl.nz !== 0 ? 1 : 0, tz = sl.nx !== 0 ? 1 : 0
      for (const sg of [-1, 1]) { o.position.set(sl.x + sl.nx * 0.22 + tx * sg * 1.55, winY(b, k), sl.z + sl.nz * 0.22 + tz * sg * 1.55); o.rotation.set(0, 0, 0); o.scale.set(tx ? 0.55 : 0.12, 1.9, tz ? 0.55 : 0.12); o.updateMatrix(); im.setMatrixAt(n++, o.matrix) }
    }
    im.count = n; im.frustumCulled = false; g.add(im)
    return g
  }
  const buildVilla = (b: Bld, pool: { x0: number; x1: number; z0: number; z1: number } | null): T.Group => {
    const g = new THREE.Group()
    const L = layoutOf(b), FH = L.fh, top = L.floors * FH
    const glass = lm(0x9fd8f0, { transparent: true, opacity: 0.3, roughness: 0.04, metalness: 0.55, emissive: 0xffe2b0, emissiveIntensity: 0.12, depthWrite: false })
    const slab = lm(0xf1efe9, { roughness: 0.6 }), dark = lm(0x23272e, { roughness: 0.5, metalness: 0.3 }), wood = lm(0xa9764a, { roughness: 0.8 }), stone = lm(0x4a4f57, { roughness: 0.9 })
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2
    const sh = new THREE.Group(); g.add(sh); g.userData.shell = sh
    // Glasflächen
    addBox(sh, glass, b.w, top, 0.12, b.x, top / 2, z1); addBox(sh, glass, b.w, top, 0.12, b.x, top / 2, z0)
    addBox(sh, glass, 0.12, top, b.d, x1, top / 2, b.z); addBox(sh, glass, 0.12, top, b.d, x0, top / 2, b.z)
    // Geschossplatten mit Überstand, Dachplatte dick
    for (let k = 0; k <= L.floors; k++) {
      const r = k === L.floors
      addBox(sh, slab, b.w + (r ? 2.8 : 1.2), r ? 0.7 : 0.4, b.d + (r ? 2.8 : 1.2), b.x, k * FH + (r ? 0.1 : -0.1), b.z)
      if (r) addBox(sh, dark, b.w + 2.9, 0.12, b.d + 2.9, b.x, k * FH - 0.28, b.z)
    }
    // Pfosten alle ~4,5 m und Eckpfosten
    const posts = (len: number, fixed: number, alongX: boolean) => { const n = Math.max(1, Math.round(len / 4.5)); for (let i = 0; i <= n; i++) { const u = -len / 2 + (len * i) / n; addBox(sh, dark, 0.2, top, 0.2, alongX ? b.x + u : fixed, top / 2, alongX ? fixed : b.z + u) } }
    posts(b.w, z1, true); posts(b.w, z0, true); posts(b.d, x1, false); posts(b.d, x0, false)
    // Holzlamellen-Band neben der Haustür und Steinsockel
    const d = L.door, tx = d.nz !== 0 ? 1 : 0, tz = d.nx !== 0 ? 1 : 0
    addBox(sh, wood, tx ? 2.2 : 0.3, top, tz ? 2.2 : 0.3, d.x + tx * 3.2 + d.nx * 0.2, top / 2, d.z + tz * 3.2 + d.nz * 0.2)
    addBox(sh, stone, b.w + 0.3, 0.5, b.d + 0.3, b.x, 0.25, b.z)
    // Dachterrasse: Glasgeländer
    for (const [w, dd, x, z] of [[b.w + 2.8, 0.08, b.x, z1 + 1.4], [b.w + 2.8, 0.08, b.x, z0 - 1.4], [0.08, b.d + 2.8, x1 + 1.4, b.z], [0.08, b.d + 2.8, x0 - 1.4, b.z]] as const) addBox(sh, glass, w, 1.0, dd, x, top + 0.95, z)
    // Garten: Rasen, niedrige Mauer mit Tor, Palmen, Pool, Terrasse
    const grass = lm(0x3f8f3f, { roughness: 1 }), wall = lm(0xe5e7eb, { roughness: 0.7 })
    const sides = yardSides(b)
    sides.forEach((s, si) => {
      const o2 = (u: number, v: number) => ({ x: s.wx + s.tx * u + s.nx * v, z: s.wz + s.tz * u + s.nz * v })
      const hasDoor = d.nx === s.nx && d.nz === s.nz
      const doorU = hasDoor ? (d.x - s.wx) * s.tx + (d.z - s.wz) * s.tz : 1e9
      const lw = s.len + 2 * Math.min(s.gap, 6), c0 = o2(0, s.gap / 2)
      addBox(g, grass, s.tx ? lw : s.gap, 0.1, s.tx ? s.gap : lw, c0.x, 0.27, c0.z)
      const seg = (u0: number, u1: number) => { if (u1 - u0 < 0.3) return; const m2 = o2((u0 + u1) / 2, s.gap); addBox(g, wall, s.tx ? u1 - u0 : 0.3, 1.0, s.tx ? 0.3 : u1 - u0, m2.x, 0.8, m2.z); addBox(g, dark, s.tx ? u1 - u0 : 0.34, 0.08, s.tx ? 0.34 : u1 - u0, m2.x, 1.34, m2.z) }
      if (hasDoor) { seg(-lw / 2, doorU - 1.8); seg(doorU + 1.8, lw / 2); const p = o2(doorU, s.gap / 2 + 0.5); addBox(g, lm(0xcfc9bd), s.tx ? 2.2 : s.gap + 1, 0.06, s.tx ? s.gap + 1 : 2.2, p.x, 0.33, p.z) } else seg(-lw / 2, lw / 2)
      for (let t = 0; t < 2; t++) {
        const u = (t ? 0.3 : -0.3) * s.len
        if (hasDoor && Math.abs(u - doorU) < 5) continue
        const p = o2(u, s.gap * 0.45), hgt = 5 + t * 1.2
        addBox(g, lm(0x7a5a3a), 0.3, hgt, 0.3, p.x, hgt / 2 + 0.3, p.z)
        for (let l = 0; l < 7; l++) { const lf = addBox(g, lm(0x2f9a4a), 2.6, 0.06, 0.45, p.x, hgt + 0.4, p.z); lf.rotation.set(0, (l / 7) * Math.PI * 2, -0.35); lf.translateX(1.2) }
      }
      void si
    })
    if (pool) {
      const cx = (pool.x0 + pool.x1) / 2, cz = (pool.z0 + pool.z1) / 2, pw = pool.x1 - pool.x0, pd = pool.z1 - pool.z0
      addBox(g, wood, pw + 3.2, 0.07, pd + 3.2, cx, 0.34, cz)
      const tile = lm(0xe0f2fe, { roughness: 0.3 })
      for (const [w, dd, x, z] of [[pw + 0.7, 0.35, cx, pool.z0 - 0.17], [pw + 0.7, 0.35, cx, pool.z1 + 0.17], [0.35, pd, pool.x0 - 0.17, cz], [0.35, pd, pool.x1 + 0.17, cz]] as const) addBox(g, tile, w, 0.3, dd, x, 0.5, z)
      addBox(g, lm(0x7dd3fc, { roughness: 0.4 }), pw, 0.02, pd, cx, 0.36, cz)
      const water = addBox(g, lm(0x2cc3f0, { transparent: true, opacity: 0.72, roughness: 0.05, metalness: 0.2, emissive: 0x0a7aa0, emissiveIntensity: 0.35 }), pw, 0.02, pd, cx, 0.44, cz)
      water.renderOrder = 2
      for (const sg of [-1, 1]) { // Liegen
        const lx = pw >= pd ? cx + sg * pw * 0.28 : cx + (pd >= pw ? pw / 2 + 1.5 : 0), lz = pw >= pd ? cz + pd / 2 + 1.5 : cz + sg * pd * 0.28
        const lg = new THREE.Group(); lg.position.set(lx, 0.4, lz); lg.rotation.y = pw >= pd ? 0 : Math.PI / 2
        addBox(lg, lm(0xf8fafc), 0.7, 0.12, 1.9, 0, 0.25, 0); const bk = addBox(lg, lm(0xf8fafc), 0.7, 0.1, 0.8, 0, 0.5, -0.9); bk.rotation.x = 0.7
        addBox(lg, lm(0x0ea5e9), 0.72, 0.03, 1.7, 0, 0.32, 0); g.add(lg)
      }
    }
    return g
  }
  const buildExt = (e: Entry) => {
    if (e.ext) { root.remove(e.ext); e.ext.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && m.geometry !== geo) m.geometry.dispose() }); e.ext = null }
    const b = houseById(e.bld); if (!b) return
    const villa = e.style === 'villa'
    hooks.hide?.(b, villa); hooks.decor?.(b, villa)
    if (e.style === 'landhaus') e.ext = buildLandhaus(b)
    else if (villa) e.ext = buildVilla(b, e.pool)
    if (e.ext) root.add(e.ext)
    houseStyles.set(e.bld, e.style)
    paintShell(e, e.shell ? '#' + (e.shell.material as T.MeshStandardMaterial).color.getHexString() : null)
  }
  const syncPools = () => setPools([...entries.values()].flatMap((e) => (e.style === 'villa' && e.pool ? [e.pool] : [])))
  const clear = () => { for (const e of entries.values()) { root.remove(e.panel.parent!, e.furn); if (e.ext) root.remove(e.ext); if (e.shell) { root.remove(e.shell); (e.shell.material as T.Material).dispose() } const b = houseById(e.bld); if (b) { hooks.hide?.(b, false); hooks.decor?.(b, false) } houseStyles.delete(e.bld) } entries.clear(); setPools([]) }
  return {
    setHouses(list) {
      clear()
      for (const h of list) {
        const b = houseById(h.bld); if (!b) continue
        const d = garageDoor(b), { frame, panel } = makeDoor(d)
        const furn = new THREE.Group(); furn.position.set(b.x, 0, b.z); buildFurn(furn, h.furn, b)
        root.add(frame, furn)
        const en: Entry = { bld: h.bld, door: d, panel, k: 0, want: 0, furn, cx: b.x, cz: b.z, shell: null, style: h.style, ext: null, pool: poolRect(b) }
        entries.set(h.bld, en); paintShell(en, h.wall); buildExt(en); setExtraSolids(b, furnRects(b, h.furn))
      }
      syncPools()
    },
    setFurn(bld, f) { const e = entries.get(bld); const b = houseById(bld); if (e && b) { buildFurn(e.furn, f, b); setExtraSolids(b, furnRects(b, f)) } },
    setStyle(bld, style) { const e = entries.get(bld); if (!e || e.style === style) return; e.style = style; buildExt(e); syncPools(); hooks.refresh?.() },
    setWall(bld, color) { const e = entries.get(bld); if (e) paintShell(e, color) },
    setInside(bld) { inside = bld },
    setDoor(bld, open) { const e = entries.get(bld); if (e) e.want = open ? 1 : 0 },
    tick(px, pz, dt) {
      for (const e of entries.values()) {
        e.k += Math.sign(e.want - e.k) * Math.min(Math.abs(e.want - e.k), dt / 1.4)
        e.panel.scale.y = Math.max(0.06, 1 - e.k)
        e.furn.visible = Math.hypot(px - e.cx, pz - e.cz) < 80
        if (e.shell) e.shell.visible = e.bld !== inside
        if (e.ext) { if (e.style === 'villa') { const sh = e.ext.userData.shell as T.Object3D | undefined; if (sh) sh.visible = e.bld !== inside } else e.ext.visible = e.bld !== inside }
      }
    },
    doorK: (bld) => entries.get(bld)?.k ?? 0,
    dispose() { clear(); scene.remove(root); kit.dispose(); geo.dispose(); shellMat.dispose(); for (const m of mats.values()) m.dispose() },
  }
}

/** Alle Wandkameras als drei InstancedMeshes (Halterung, Gehäuse, Linse) */
export function makeWallCamMeshes(THREE: THREE, scene: T.Scene, cams: ReadonlyArray<{ x: number; y: number; z: number; yaw: number }>): () => void {
  const geo = new THREE.BoxGeometry(1, 1, 1)
  const mk = (color: number, emissive = 0) => new THREE.MeshStandardMaterial({ color, roughness: 0.5, metalness: 0.3, emissive, emissiveIntensity: emissive ? 1 : 0 })
  const mats = [mk(0x6b7280), mk(0xd1d5db), mk(0x0b1226, 0x2563eb)]
  const meshes = mats.map((m) => { const im = new THREE.InstancedMesh(geo, m, cams.length); im.frustumCulled = false; scene.add(im); return im })
  const o = new THREE.Object3D()
  cams.forEach((c, i) => {
    const place = (k: number, lx: number, ly: number, lz: number, sx: number, sy: number, sz: number) => {
      o.position.set(c.x, c.y, c.z); o.rotation.set(0.28, c.yaw, 0, 'YXZ'); o.updateMatrix()
      const m = o.matrix.clone(); o.position.set(lx, ly, lz); o.rotation.set(0, 0, 0); o.scale.set(sx, sy, sz); o.updateMatrix()
      meshes[k].setMatrixAt(i, m.multiply(o.matrix)); o.scale.set(1, 1, 1)
    }
    place(0, 0, 0.1, -0.35, 0.14, 0.5, 0.14)
    place(1, 0, 0, 0.1, 0.4, 0.34, 0.95)
    place(2, 0, 0, 0.6, 0.26, 0.26, 0.08)
  })
  meshes.forEach((m) => { m.instanceMatrix.needsUpdate = true })
  return () => { for (const m of meshes) { scene.remove(m); m.dispose() } geo.dispose(); mats.forEach((m) => m.dispose()) }
}
