import type * as T from 'three'
import { SEA, SEA_Y, coastX } from './lake'
import { waterMaterial } from './gfx/water'
import { withSurface } from './gfx/surfaces'
import { bakeStatic } from './gfx/meshKit'
import { PORT, ROWS, COLS, CT, SHIP, SHIPS, SHIP_X, GANGWAY, SLOT_CODES, codeOf, containerPos, deskOf, forkliftHome, gangwayY, isSlotBusy, isTaken, padOf, padQueue, portVersion, slotPos, warehouseOf, yardStacks, type Ship } from './port'
import { CRANE, activeCrane, craneTick, truckOf } from './crane'
import { activeForklift } from './forklift'

type THREE = typeof T
const PALETTE = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xca8a04, 0xea580c, 0x6b7280, 0x0e7490, 0x7e22ce]


const hex = (c: number): string => '#' + c.toString(16).padStart(6, '0')
const shade = (c: number, f: number): string => { const k = (sh: number) => Math.max(0, Math.min(255, Math.round(((c >> sh) & 255) * f))); return `rgb(${k(16)},${k(8)},${k(0)})` }
/** Wellblech-Seitenwand eines Containers mit Rippen, Eckbeschlägen und Kennung */
function ctSideTex(THREE: THREE, color: number, id: string): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 512; c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = hex(color); g.fillRect(0, 0, 512, 128)
  for (let x = 14; x < 498; x += 8) { g.fillStyle = shade(color, 0.72); g.fillRect(x, 8, 3, 112); g.fillStyle = shade(color, 1.25); g.fillRect(x + 3, 8, 1, 112) }
  g.fillStyle = shade(color, 0.55); g.fillRect(0, 0, 512, 8); g.fillRect(0, 120, 512, 8); g.fillRect(0, 0, 14, 128); g.fillRect(498, 0, 14, 128)
  g.fillStyle = 'rgba(255,255,255,0.92)'; g.fillRect(150, 44, 212, 40)
  g.fillStyle = '#111827'; g.font = 'bold 30px monospace'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(id, 256, 65)
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
/** Stirnseite mit zwei Türflügeln, Verschlussstangen und Griffen (aufklappbar: Tür-Spalt als Linie) */
function ctDoorTex(THREE: THREE, color: number): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 128
  const g = c.getContext('2d')!
  g.fillStyle = shade(color, 0.85); g.fillRect(0, 0, 128, 128)
  g.fillStyle = shade(color, 0.5); g.fillRect(0, 0, 128, 8); g.fillRect(0, 120, 128, 8); g.fillRect(0, 0, 8, 128); g.fillRect(120, 0, 8, 128)
  g.fillStyle = '#0b0f19'; g.fillRect(63, 8, 2, 112)
  for (const x of [26, 44, 84, 102]) { g.fillStyle = '#cbd5e1'; g.fillRect(x, 12, 3, 104); g.fillStyle = '#475569'; g.fillRect(x - 3, 60, 9, 8) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t
}

/** Offenes Meer: Streifen entlang der Küstenlinie bis zum Horizont */
function seaGeometry(THREE: THREE): T.BufferGeometry {
  const off: Array<[number, number]> = [[-14, 1], [0, 1], [10, 0.72], [26, 0.4], [60, 0.12], [140, 0], [500, 0], [1600, 0], [5200, 0]], pos: number[] = [], sh: number[] = [], idx: number[] = [], zs: number[] = []
  for (let z = -5200; z < -1700; z += 700) zs.push(z)
  for (let z = -1700; z <= 1720; z += 20) zs.push(z)
  for (let z = 2400; z <= 5400; z += 750) zs.push(z)
  for (const z of zs) for (const [o, s] of off) { const quay = Math.abs(z) <= SEA.z1; pos.push(coastX(z) + (quay ? Math.max(o, -0.6) : o + 14), SEA_Y, z); sh.push(quay ? s * 0.55 : s) }
  const n = off.length
  for (let j = 0; j < zs.length - 1; j++) for (let i = 0; i < n - 1; i++) { const a = j * n + i; idx.push(a, a + n, a + 1, a + 1, a + n, a + n + 1) }
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setAttribute('shore', new THREE.Float32BufferAttribute(sh, 1)); g.setIndex(idx); g.computeVertexNormals(); return g
}

/** Meer, Kai, Containerstapel, drei Containerschiffe mit je 99 Containern (A1–K9), Kräne und Kranpulte. Die Container verschwinden vom Schiff, wenn sie per Kran geholt wurden (port.ts). */
export function buildPort(THREE: THREE, scene: T.Scene, night: boolean): { tick: (ms: number) => void } {
  const g = new THREE.Group(); scene.add(g)
  const mat = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough })
  const box = (par: T.Object3D, w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); par.add(b); return b }

  // Meer (nach Osten offen) und dunkler Grund an der Kaimauer
  const wat = waterMaterial(THREE, { deep: 0x06222f, shallow: 0x3b8790, wave: 0.26 })
  const water = new THREE.Mesh(seaGeometry(THREE), wat.mat); water.renderOrder = 2; water.frustumCulled = false; g.add(water)
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(9000, 12000), new THREE.MeshStandardMaterial({ color: 0x0a1c22, roughness: 1 })); bed.rotation.x = -Math.PI / 2; bed.position.set(SEA.x0 + 4500, -9.4, 0); g.add(bed)
  // Land hinter dem Kartenrand (aus der Luft sichtbar)
  const far = new THREE.MeshStandardMaterial({ color: 0x55663f, roughness: 1 })
  for (const [x, z, w, d] of [[-1765, 5000, 6470, 5000], [-1765, -4400, 6470, 5000], [-3900, 300, 5000, 4400]] as const) { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, d), far); m.rotation.x = -Math.PI / 2; m.position.set(x, -3, z); g.add(m) }
  const wall = new THREE.Mesh(new THREE.BoxGeometry(1.6, 10, SEA.z1 - SEA.z0), withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x6d6b66, roughness: 0.95 }), 'concrete', { bump: 0.05 })); wall.position.set(SEA.x0 - 0.8, -4.95, 0); g.add(wall)
  const staticParts: T.Object3D[] = []

  // Kai: Beton, Kaimauer, gelbe Linie
  const pw = PORT.x1 - PORT.x0, pd = PORT.z1 - PORT.z0
  const quay = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x7f7d77, roughness: 0.95 }), 'concrete', { bump: 0.03, macro: 0.6, snow: true })); quay.rotation.x = -Math.PI / 2; quay.position.set((PORT.x0 + PORT.x1) / 2, 0.05, (PORT.z0 + PORT.z1) / 2); g.add(quay)
  box(g, 1.4, 0.6, pd, mat(night ? 0x374151 : 0x6b7280, 1), PORT.x1 - 0.7, 0.3, 0)
  box(g, 0.5, 0.02, pd, new THREE.MeshBasicMaterial({ color: 0xfacc15 }), PORT.x1 - 3, 0.08, 0)
  for (let z = PORT.z0 + 20; z < PORT.z1; z += 40) box(g, 0.9, 0.9, 0.9, mat(0x111827), PORT.x1 - 1.4, 0.5, z) // Poller

  const ribMap = ctSideTex(THREE, 0xffffff, '')
  // Containerstapel auf dem Kai (Instanzen, bunt), mit Gassen zu den Pulten
  const boxG = new THREE.BoxGeometry(1, 1, 1)
  const stacks = yardStacks().flatMap((q) => Array.from({ length: q.n }, (_, k): [number, number, number, number] => [q.x, q.z, k, (q.seed + k) % PALETTE.length]))
  const yard = new THREE.InstancedMesh(boxG, new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.2, map: ribMap }), stacks.length)
  const dummy = new THREE.Object3D(), col = new THREE.Color()
  stacks.forEach(([x, z, k, ci], i) => { dummy.position.set(x, 0.05 + CT.hei / 2 + k * CT.hei, z); dummy.scale.set(CT.wid, CT.hei, CT.len); dummy.updateMatrix(); yard.setMatrixAt(i, dummy.matrix); yard.setColorAt(i, col.setHex(PALETTE[ci])) })
  yard.instanceMatrix.needsUpdate = true; if (yard.instanceColor) yard.instanceColor.needsUpdate = true; g.add(yard)

  const label = (txt: string, color: string, w: number, h: number, px = 128): T.Sprite => {
    const c = document.createElement('canvas'); c.width = px; c.height = px / 2
    const x = c.getContext('2d')!; x.fillStyle = color; x.fillRect(0, 0, c.width, c.height); x.strokeStyle = '#fff'; x.lineWidth = 4; x.strokeRect(2, 2, c.width - 4, c.height - 4)
    x.fillStyle = '#fff'; x.font = `bold ${Math.round(c.height * 0.62)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, c.width / 2, c.height / 2 + 2)
    const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
    const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: t })); s.scale.set(w, h, 1); return s
  }

  // Schiffe
  // Container: Wellblech-Seiten mit Kennung, Türen an den Stirnseiten, Dach (BoxGeometry-Reihenfolge: +x −x +y −y +z −z)
  const ctMats: T.Material[][] = PALETTE.map((c, i) => {
    const side = new THREE.MeshStandardMaterial({ map: ctSideTex(THREE, c, `HAFU ${String(4100000 + i * 137).padStart(7, '0')}`), roughness: 0.65, metalness: 0.25 })
    const sideR = new THREE.MeshStandardMaterial({ map: side.map, roughness: 0.65, metalness: 0.25 })
    const door = new THREE.MeshStandardMaterial({ map: ctDoorTex(THREE, c), roughness: 0.6, metalness: 0.3 })
    const roof = mat(c, 0.8), floor = mat(0x1f2937)
    return [side, sideR, roof, floor, door, door]
  })
  const hullTop = mat(0x374151, 0.9), deckM = mat(0x78716c, 1), whiteM = mat(0xf1f5f9, 0.7)
  const tracked: Array<{ ship: Ship; mesh: T.Mesh; code: string }> = []
  interface Rig { ship: Ship; cr: T.Group; trolley: T.Group; rope: T.Mesh; spreader: T.Mesh; carried: T.Mesh; truck: T.Group; truckLoad: T.Mesh; slotCt: Array<{ code: string; mesh: T.Mesh }>; padCt: T.Mesh }
  const rigs: Rig[] = []
  const ctColor = (code: string): T.Material[] => ctMats[[...code].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETTE.length]
  const halfL = SHIP.len / 2, halfW = SHIP.wid / 2
  const outline = new THREE.Shape([new THREE.Vector2(-halfW, halfL), new THREE.Vector2(halfW, halfL), new THREE.Vector2(halfW, -halfL + 40), new THREE.Vector2(halfW * 0.45, -halfL + 8), new THREE.Vector2(0, -halfL - 6), new THREE.Vector2(-halfW * 0.45, -halfL + 8), new THREE.Vector2(-halfW, -halfL + 40)])
  const hullG = new THREE.ExtrudeGeometry(outline, { depth: SHIP.hull + 3, bevelEnabled: false })
  const ctG = new THREE.BoxGeometry(CT.wid, CT.hei, CT.len)
  const numGeo = COLS.map((n) => String(n))
  const slotTex = new Map<string, T.CanvasTexture>()
  const slotMat = (code: string): T.Material => {
    let t = slotTex.get(code)
    if (!t) {
      const c = document.createElement('canvas'); c.width = 128; c.height = 512
      const x = c.getContext('2d')!; x.fillStyle = 'rgba(30,41,59,0.55)'; x.fillRect(0, 0, 128, 512)
      x.strokeStyle = '#facc15'; x.lineWidth = 8; x.strokeRect(6, 6, 116, 500)
      x.fillStyle = '#fff'; x.font = 'bold 44px monospace'; x.textAlign = 'center'; x.textBaseline = 'middle'
      x.translate(64, 256); x.rotate(-Math.PI / 2); x.fillText(code, 0, 0)
      t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; slotTex.set(code, t)
    }
    return new THREE.MeshBasicMaterial({ map: t, transparent: true })
  }
  const padMat = new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55 })
  const padCtOf = new Map<Ship['id'], T.Mesh>()
  for (const s of SHIPS) {
    const sg = new THREE.Group(); sg.position.set(SHIP_X, 0, s.z); g.add(sg) // lokal: +z = Bug
    const hull = new THREE.Mesh(hullG, mat(s.color, 0.7)); hull.rotation.x = -Math.PI / 2; hull.position.y = -3; sg.add(hull)
    const deck = new THREE.Mesh(new THREE.ShapeGeometry(outline), deckM); deck.rotation.x = -Math.PI / 2; deck.position.y = SHIP.hull + 0.05; sg.add(deck)
    box(sg, SHIP.wid + 0.4, 0.9, SHIP.len - 10, hullTop, 0, SHIP.hull + 0.4, -3) // Reling-Streifen
    box(sg, halfW * 2 - 3, 0.1, 0.1, hullTop, 0, SHIP.hull + 1, 0)
    // Brücke am Heck + Schornstein
    box(sg, 28, 16, 18, whiteM, 0, SHIP.hull + 8, -halfL + 14)
    box(sg, 30, 2, 20, mat(0x1f2937), 0, SHIP.hull + 17, -halfL + 14)
    box(sg, 24, 3, 12, mat(0x0ea5e9, 0.3), 0, SHIP.hull + 13, -halfL + 14 + 6.2)
    box(sg, 6, 9, 6, mat(s.color), 0, SHIP.hull + 21.5, -halfL + 18)
    // Container: 11 Reihen (A–K) × 9 Spalten (1–9)
    ROWS.forEach((_, r) => COLS.forEach((_c, c) => {
      const p = containerPos(s, r, c)
      const m = new THREE.Mesh(ctG, ctMats[(r * 3 + c * 5 + SHIPS.indexOf(s)) % PALETTE.length])
      m.position.set(p.x - SHIP_X, p.y + CT.hei / 2 + 0.1, p.z - s.z); sg.add(m); tracked.push({ ship: s, mesh: m, code: codeOf(r, c) })
    }))
    // Beschriftung: Buchstaben längs (Kaiseite), Zahlen am Bug
    ROWS.forEach((l, r) => { const p = containerPos(s, r, 0); const sp = label(l, '#0f172a', 4, 2); sp.position.set(-halfW + 0.5, SHIP.hull + CT.hei + 2.2, p.z - s.z); sg.add(sp) })
    numGeo.forEach((n, c) => { const p = containerPos(s, 0, c); const sp = label(n, '#0f172a', 4, 2); sp.position.set(p.x - SHIP_X, SHIP.hull + CT.hei + 2.2, 72); sg.add(sp) })
    const nm = label(s.name, '#' + s.color.toString(16).padStart(6, '0'), 22, 5.5, 512); nm.position.set(0, SHIP.hull + 28, -halfL + 14); sg.add(nm)

    // Portalkran auf dem Kai über dem Schiff: Beine, Ausleger, Laufkatze mit Spreader
    const cr = new THREE.Group(); cr.position.set(0, 0, s.z); g.add(cr)
    const steel = mat(0xea580c, 0.6), dark = mat(0x374151)
    const bx = SEA.x0 - 7
    for (const dz of [-13, 13]) for (const dx of [-3, 3]) box(cr, 1.2, 36, 1.2, steel, bx + dx, 18, dz)
    box(cr, 8, 1.4, 30, steel, bx, 36, 0)
    box(cr, SHIP_X - bx + 22, 1.6, 2.2, steel, (SHIP_X + 22 + bx - 12) / 2 + 0, 37.2, 0) // Ausleger über das Schiff
    const trolley = new THREE.Group(); trolley.position.set(SHIP_X - 8, 36, 0); cr.add(trolley)
    box(trolley, 3, 1.4, 3, dark, 0, 0, 0)
    const rope = box(trolley, 0.12, 20, 0.12, dark, 0, -10, 0)
    const spreader = box(trolley, CT.wid + 0.6, 0.6, CT.len + 0.6, mat(0xfacc15), 0, -20, 0)
    const carried = new THREE.Mesh(ctG, ctMats[0]); carried.position.set(0, -0.3 - CT.hei / 2, 0); carried.visible = false; spreader.add(carried)

    // Gangway: Rampe vom Kai aufs Deck
    {
      const gx0 = GANGWAY.x0, gx1 = GANGWAY.x1 + 0.5, y0 = gangwayY(gx0), y1 = gangwayY(gx1)
      const len = Math.hypot(gx1 - gx0, y1 - y0), ang = Math.atan2(y1 - y0, gx1 - gx0)
      const gw = new THREE.Group(); staticParts.push(gw); gw.position.set((gx0 + gx1) / 2, (y0 + y1) / 2, s.z + GANGWAY.lz); gw.rotation.z = ang; g.add(gw)
      box(gw, len, 0.3, GANGWAY.hw * 2, mat(0x9ca3af, 0.6), 0, -0.15, 0)
      for (let k = 1; k < len / 1.2; k++) box(gw, 0.12, 0.04, GANGWAY.hw * 2 - 0.2, mat(0x4b5563), -len / 2 + k * 1.2, 0.02, 0)
      for (const sz of [-1, 1]) { box(gw, len, 0.08, 0.08, mat(0xfacc15), 0, 1.0, sz * (GANGWAY.hw - 0.05)); box(gw, len, 0.08, 0.08, mat(0xfacc15), 0, 0.5, sz * (GANGWAY.hw - 0.05)) }
    }
    // Lagerhalle mit Aufschrift; davor die schon gelieferten Container
    const wh = warehouseOf(s), slotCt: Array<{ code: string; mesh: T.Mesh }> = []
    {
      const ww = wh.x1 - wh.x0, wd = wh.z1 - wh.z0
      box(g, ww, 9, wd, mat(0x94a3b8, 0.8), (wh.x0 + wh.x1) / 2, 4.5, (wh.z0 + wh.z1) / 2)
      box(g, ww + 1, 0.8, wd + 1, mat(0x475569), (wh.x0 + wh.x1) / 2, 9.4, (wh.z0 + wh.z1) / 2)
      box(g, 0.3, 6, 14, mat(0x1e293b), wh.x1 + 0.1, 3, (wh.z0 + wh.z1) / 2)
      const ls = label('LAGER', '#334155', 12, 6, 256); ls.position.set(wh.x1 + 0.5, 11.5, (wh.z0 + wh.z1) / 2); g.add(ls)
      // Hof mit Codierung: Stellplätze H-A1 … H-C4 (Code am Boden), belegte Plätze zeigen einen Container
      SLOT_CODES.forEach((code, i) => {
        const p = slotPos(s, code)!
        const mark = new THREE.Mesh(new THREE.PlaneGeometry(CT.wid + 0.6, CT.len + 0.6), slotMat(code)); mark.rotation.x = -Math.PI / 2; mark.position.set(p.x, 0.09, p.z); g.add(mark)
        const m = new THREE.Mesh(ctG, ctMats[(i * 3 + SHIPS.indexOf(s)) % PALETTE.length]); m.position.set(p.x, 0.05 + CT.hei / 2, p.z); m.visible = false; g.add(m); slotCt.push({ code, mesh: m })
      })
      // Übergabeplatz (gelb) am Kai: hier legt der Transporter ab, der Gabelstapler holt
      const pp = padOf(s)
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(CT.wid + 1, CT.len + 1), padMat); pad.rotation.x = -Math.PI / 2; pad.position.set(pp.x, 0.09, pp.z); g.add(pad)
      const padCt = new THREE.Mesh(ctG, ctMats[0]); padCt.position.set(pp.x, 0.05 + CT.hei / 2, pp.z); padCt.visible = false; g.add(padCt)
      padCtOf.set(s.id, padCt)
    }
    // Transporter (Lkw) am Kai
    const truck = new THREE.Group(); truck.position.set(CRANE.truckX, 0, s.z); g.add(truck)
    box(truck, 2.6, 0.5, 11, mat(0x334155), 0, CRANE.bed - 0.45, -0.5)
    box(truck, 2.5, 1.6, 2.4, mat(0xf59e0b), 0, 1.0, 5.4); box(truck, 2.3, 0.7, 0.1, mat(0x7dd3fc, 0.2), 0, 1.6, 6.6)
    for (const wz of [-4, -2.6, 4.8]) for (const wx of [-1.2, 1.2]) { const wh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), mat(0x0f172a)); wh2.rotation.z = Math.PI / 2; wh2.position.set(wx, 0.55, wz); truck.add(wh2) }
    const truckLoad = new THREE.Mesh(ctG, ctMats[0]); truckLoad.position.set(0, CRANE.bed + CT.hei / 2 + 0.05, -0.5); truckLoad.visible = false; truck.add(truckLoad)
    rigs.push({ ship: s, cr, trolley, rope, spreader, carried, truck, truckLoad, slotCt, padCt: padCtOf.get(s.id)! })

    // Kranpult auf dem Kai
    const d = deskOf(s), dk = new THREE.Group(); staticParts.push(dk); dk.position.set(d.x, 0, d.z); g.add(dk)
    box(dk, 4.2, 1.1, 1.8, mat(0x1e293b), 0, 0.6, 0); box(dk, 3.6, 0.9, 0.12, mat(0x0f172a), 0, 1.55, 0.2).rotation.x = -0.4
    box(dk, 3.2, 0.7, 0.05, new THREE.MeshBasicMaterial({ color: 0x22d3ee }), 0, 1.56, 0.27).rotation.x = -0.4
    box(dk, 4.8, 0.2, 2.6, mat(0xf59e0b), 0, 3.4, 0); for (const sx of [-2.2, 2.2]) box(dk, 0.2, 3.4, 0.2, dark, sx, 1.7, -1)
    const pl = label('KRAN', '#b45309', 5, 2.5, 256); pl.position.set(0, 5, 0); dk.add(pl)
  }

  // Bot-Gabelstapler: pendeln zwischen Containerstapel und wartendem Lkw und beladen ihn
  const forklift = (): T.Group => {
    const f = new THREE.Group()
    box(f, 1.8, 1.0, 3.0, mat(0xfacc15, 0.6), 0, 0.9, 0)
    box(f, 1.7, 0.1, 0.1, mat(0x111827), 0, 2.4, 0.4).scale.x = 1
    for (const sx of [-0.8, 0.8]) { box(f, 0.12, 2.6, 0.12, mat(0x111827), sx, 1.7, 1.6); box(f, 0.14, 0.1, 1.3, mat(0x9ca3af), sx * 0.7, 0.45, 2.2); box(f, 0.1, 2.2, 0.1, mat(0x111827), sx, 1.9, -0.4) }
    box(f, 1.7, 0.1, 1.6, mat(0x111827), 0, 2.4, -0.4)
    box(f, 0.4, 0.2, 0.4, mat(0xf97316), 0, 2.55, -0.4)
    for (const wz of [-1, 1]) for (const wx of [-0.95, 0.95]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.45, 0.45, 0.35, 12), mat(0x0f172a)); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.45, wz); f.add(w) }
    return f
  }
  const bots: Array<{ f: T.Group; load: T.Mesh; truck: T.Group; z0: number; ph: number }> = []
  for (const s of SHIPS) for (let k = 0; k < 2; k++) {
    const f = forklift(); g.add(f)
    const load = new THREE.Mesh(ctG, ctMats[(k * 2 + SHIPS.indexOf(s)) % PALETTE.length]); load.scale.setScalar(0.9); load.position.set(0, 1.9, 3.8); load.rotation.y = 0; f.add(load)
    // Abholender Lkw mit Auflieger, wartet westlich der Lagerhalle
    const truck = new THREE.Group(); truck.position.set(PORT.x0 + 8 + k * 6, 0, s.z + 60 + k * 30); truck.rotation.y = Math.PI / 2; g.add(truck)
    box(truck, 2.6, 0.5, 12, mat(0x334155), 0, 1.0, -1); box(truck, 2.5, 2.2, 2.4, mat(k ? 0x2563eb : 0xdc2626), 0, 1.6, 6); box(truck, 2.3, 0.8, 0.1, mat(0x7dd3fc, 0.2), 0, 2.2, 7.25)
    for (const wz of [-5, -3.5, 5]) for (const wx of [-1.2, 1.2]) { const w = new THREE.Mesh(new THREE.CylinderGeometry(0.6, 0.6, 0.4, 12), mat(0x0f172a)); w.rotation.z = Math.PI / 2; w.position.set(wx, 0.6, wz); truck.add(w) }
    bots.push({ f, load, truck, z0: s.z, ph: k * 3.1 + SHIPS.indexOf(s) })
  }

  // Fahrbarer Gabelstapler (Spieler 2): steht am Übergabeplatz, bis jemand einsteigt
  const pfk = SHIPS.map((s) => {
    const f = forklift(); const h = forkliftHome(s); f.position.set(h.x, 0.05, h.z); f.rotation.y = h.h; g.add(f)
    const load = new THREE.Mesh(ctG, ctMats[0]); load.scale.setScalar(0.9); load.position.set(0, 1.9, 3.8); load.visible = false; f.add(load)
    return { s, f, load }
  })

  let lastV = -1, lastCheck = 0, lastRev = -1, lastMs = -1
  const refresh = (now: number) => {
    const a = activeCrane(); for (const t of tracked) if (t.code) t.mesh.visible = !isTaken(t.ship.id, t.code, now) && !(a && a.ship === t.ship.id && a.carry === t.code)
    for (const r of rigs) for (const sc of r.slotCt) sc.mesh.visible = isSlotBusy(r.ship.id, sc.code, now)
  }
  refresh(Date.now())
  const tick = (ms: number) => {
    wat.tick(ms / 1000)
    craneTick(lastMs < 0 ? 0 : (ms - lastMs) / 1000)
    lastMs = ms
    const v = portVersion(), now = Date.now(), a = activeCrane(), rev = a ? a.rev : -2
    if (v !== lastV || rev !== lastRev || now - lastCheck > 2000) { lastV = v; lastRev = rev; lastCheck = now; refresh(now) }
    for (const b of bots) {
      // Zyklus 24 s: leer zum Stapel (0–8), Container greifen/zum Lkw fahren (8–16), absetzen und zurück (16–24)
      const u = (((ms / 1000 + b.ph * 4) % 24) + 24) % 24, yx = PORT.x0 + 22, tx = b.truck.position.x + 5, tz = b.truck.position.z
      const sz = b.z0 + 40 + (b.ph % 3) * 4
      const mix = (a: number, c: number, t: number) => a + (c - a) * t
      let x: number, z: number, carry = false
      if (u < 8) { x = mix(tx, yx, u / 8); z = mix(tz, sz, u / 8) } else if (u < 16) { x = mix(yx, tx, (u - 8) / 8); z = mix(sz, tz, (u - 8) / 8); carry = true } else { x = tx; z = tz }
      const dx = (u < 8 ? yx : tx) - (u < 8 ? tx : yx), dz = (u < 8 ? sz : tz) - (u < 8 ? tz : sz)
      if (u < 16) b.f.rotation.y = Math.atan2(dx, dz)
      b.f.position.set(x, 0.05, z); b.load.visible = carry
      b.truck.children[0].visible = true
    }
    {
      const fk = activeForklift()
      for (const p of pfk) {
        const mine = fk && fk.ship === p.s.id ? fk : null, h = forkliftHome(p.s)
        if (mine) { p.f.position.set(mine.x, 0.05, mine.z); p.f.rotation.y = mine.h; p.load.visible = !!mine.carry; if (mine.carry) p.load.material = ctColor(mine.carry.code) }
        else if (!p.f.userData.parked) { p.f.position.set(h.x, 0.05, h.z); p.f.rotation.y = h.h; p.load.visible = false; p.f.userData.parked = true }
        if (mine) p.f.userData.parked = false
      }
    }
    for (const r of rigs) {
      const mine = a && a.ship === r.ship.id ? a : null
      const sy = mine ? mine.sy : CRANE.top, len = 36 - (sy + 0.3)
      if (mine) { r.cr.position.z = mine.z; r.trolley.position.x = mine.x }
      else { r.cr.position.z = r.ship.z; r.trolley.position.x = SHIP_X - 8 + Math.sin(ms / 4000 + r.ship.z) * 6 }
      r.rope.scale.y = len / 20; r.rope.position.y = -len / 2; r.spreader.position.y = sy - 36
      r.carried.visible = !!mine?.carry
      if (mine?.carry) r.carried.material = ctColor(mine.carry)
      const t = truckOf(r.ship.id)
      r.truck.position.z = t.z; r.truckLoad.visible = !!t.load
      if (t.load) r.truckLoad.material = ctColor(t.load)
      const q = padQueue(r.ship.id); r.padCt.visible = q.length > 0; if (q.length) r.padCt.material = ctColor(q[0].code)
    }
  }
  bakeStatic(THREE, staticParts, g)
  return { tick }
}
