import type * as T from 'three'
import { SEA } from './lake'
import { PORT, ROWS, COLS, CT, SHIP, SHIPS, SHIP_X, GANGWAY, codeOf, containerPos, deskOf, gangwayY, isTaken, portVersion, warehouseOf, type Ship } from './port'
import { CRANE, activeCrane, craneTick, stored, truckOf } from './crane'

type THREE = typeof T
const PALETTE = [0xb91c1c, 0x1d4ed8, 0x15803d, 0xca8a04, 0xea580c, 0x6b7280, 0x0e7490, 0x7e22ce]

function seaTex(THREE: THREE): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#ffffff'; g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 50; i++) {
    const y0 = (i * 41) % 256, a = 2 + (i % 6), ph = i * 1.3
    g.strokeStyle = i % 2 ? 'rgba(210,235,255,0.55)' : 'rgba(140,180,225,0.45)'; g.lineWidth = 1 + (i % 3) * 0.7
    g.beginPath()
    for (let x = 0; x <= 256; x += 8) { const y = y0 + Math.sin((x / 256) * Math.PI * 2 * (1 + (i % 2)) + ph) * a; if (x === 0) g.moveTo(x, y); else g.lineTo(x, y) }
    g.stroke()
  }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  t.repeat.set((SEA.x1 - SEA.x0) / 30, (SEA.z1 - SEA.z0) / 30)
  return t
}

/** Meer, Kai, Containerstapel, drei Containerschiffe mit je 99 Containern (A1–K9), Kräne und Kranpulte. Die Container verschwinden vom Schiff, wenn sie per Kran geholt wurden (port.ts). */
export function buildPort(THREE: THREE, scene: T.Scene, night: boolean): { tick: (ms: number) => void; setNight: (n: number) => void } {
  const g = new THREE.Group(); scene.add(g)
  const mat = (color: number, rough = 0.85) => new THREE.MeshStandardMaterial({ color, roughness: rough })
  const box = (par: T.Object3D, w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); par.add(b); return b }
  const W = SEA.x1 - SEA.x0, D = SEA.z1 - SEA.z0, cx = (SEA.x0 + SEA.x1) / 2, cz = (SEA.z0 + SEA.z1) / 2

  // Meer
  const tex = seaTex(THREE)
  const wm = new THREE.MeshStandardMaterial({ color: night ? 0x143e66 : 0x1f7fb8, map: tex, roughness: 0.15, metalness: 0.3, transparent: true, opacity: 0.9, emissive: 0x0a3a5e, emissiveIntensity: 0.2 })
  const water = new THREE.Mesh(new THREE.PlaneGeometry(W, D), wm); water.rotation.x = -Math.PI / 2; water.position.set(cx, 0.08, cz); water.renderOrder = 2; g.add(water)
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(W, D), new THREE.MeshBasicMaterial({ color: 0x082f49 })); bed.rotation.x = -Math.PI / 2; bed.position.set(cx, 0.02, cz); g.add(bed)

  // Kai: Beton, Kaimauer, gelbe Linie
  const pw = PORT.x1 - PORT.x0, pd = PORT.z1 - PORT.z0
  const quay = new THREE.Mesh(new THREE.PlaneGeometry(pw, pd), mat(night ? 0x4b5563 : 0x8b939f, 1)); quay.rotation.x = -Math.PI / 2; quay.position.set((PORT.x0 + PORT.x1) / 2, 0.05, (PORT.z0 + PORT.z1) / 2); g.add(quay)
  box(g, 1.4, 0.6, pd, mat(night ? 0x374151 : 0x6b7280, 1), PORT.x1 - 0.7, 0.3, 0)
  box(g, 0.5, 0.02, pd, new THREE.MeshBasicMaterial({ color: 0xfacc15 }), PORT.x1 - 3, 0.08, 0)
  for (let z = PORT.z0 + 20; z < PORT.z1; z += 40) box(g, 0.9, 0.9, 0.9, mat(0x111827), PORT.x1 - 1.4, 0.5, z) // Poller

  // Containerstapel auf dem Kai (Instanzen, bunt), mit Gassen zu den Pulten
  const boxG = new THREE.BoxGeometry(1, 1, 1)
  const stacks: Array<[number, number, number, number]> = []
  for (let zi = 0; zi < 26; zi++) for (let xi = 0; xi < 3; xi++) {
    const z = PORT.z0 + 40 + zi * 50, x = PORT.x0 + 16 + xi * 18
    if (SHIPS.some((s) => Math.abs(z - s.z) < 22)) continue
    const n = 1 + ((zi * 7 + xi * 3) % 3)
    for (let k = 0; k < n; k++) stacks.push([x, z, k, (zi * 5 + xi * 11 + k) % PALETTE.length])
  }
  const yard = new THREE.InstancedMesh(boxG, new THREE.MeshStandardMaterial({ roughness: 0.8 }), stacks.length)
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
  const ctMats = PALETTE.map((c) => mat(c, 0.7))
  const hullTop = mat(0x374151, 0.9), deckM = mat(0x78716c, 1), whiteM = mat(0xf1f5f9, 0.7)
  const tracked: Array<{ ship: Ship; mesh: T.Mesh; code: string }> = []
  interface Rig { ship: Ship; cr: T.Group; trolley: T.Group; rope: T.Mesh; spreader: T.Mesh; carried: T.Mesh; truck: T.Group; truckLoad: T.Mesh; yardCt: T.Mesh[] }
  const rigs: Rig[] = []
  const ctColor = (code: string): T.Material => ctMats[[...code].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETTE.length]
  const halfL = SHIP.len / 2, halfW = SHIP.wid / 2
  const outline = new THREE.Shape([new THREE.Vector2(-halfW, halfL), new THREE.Vector2(halfW, halfL), new THREE.Vector2(halfW, -halfL + 40), new THREE.Vector2(halfW * 0.45, -halfL + 8), new THREE.Vector2(0, -halfL - 6), new THREE.Vector2(-halfW * 0.45, -halfL + 8), new THREE.Vector2(-halfW, -halfL + 40)])
  const hullG = new THREE.ExtrudeGeometry(outline, { depth: SHIP.hull + 3, bevelEnabled: false })
  const ctG = new THREE.BoxGeometry(CT.wid, CT.hei, CT.len)
  const numGeo = COLS.map((n) => String(n))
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
      const gw = new THREE.Group(); gw.position.set((gx0 + gx1) / 2, (y0 + y1) / 2, s.z + GANGWAY.lz); gw.rotation.z = ang; g.add(gw)
      box(gw, len, 0.3, GANGWAY.hw * 2, mat(0x9ca3af, 0.6), 0, -0.15, 0)
      for (let k = 1; k < len / 1.2; k++) box(gw, 0.12, 0.04, GANGWAY.hw * 2 - 0.2, mat(0x4b5563), -len / 2 + k * 1.2, 0.02, 0)
      for (const sz of [-1, 1]) { box(gw, len, 0.08, 0.08, mat(0xfacc15), 0, 1.0, sz * (GANGWAY.hw - 0.05)); box(gw, len, 0.08, 0.08, mat(0xfacc15), 0, 0.5, sz * (GANGWAY.hw - 0.05)) }
    }
    // Lagerhalle mit Aufschrift; davor die schon gelieferten Container
    const wh = warehouseOf(s), yardCt: T.Mesh[] = []
    {
      const ww = wh.x1 - wh.x0, wd = wh.z1 - wh.z0
      box(g, ww, 9, wd, mat(0x94a3b8, 0.8), (wh.x0 + wh.x1) / 2, 4.5, (wh.z0 + wh.z1) / 2)
      box(g, ww + 1, 0.8, wd + 1, mat(0x475569), (wh.x0 + wh.x1) / 2, 9.4, (wh.z0 + wh.z1) / 2)
      box(g, 0.3, 6, 14, mat(0x1e293b), wh.x1 + 0.1, 3, (wh.z0 + wh.z1) / 2)
      const ls = label('LAGER', '#334155', 12, 6, 256); ls.position.set(wh.x1 + 0.5, 11.5, (wh.z0 + wh.z1) / 2); g.add(ls)
      for (let i = 0; i < 6; i++) {
        const m = new THREE.Mesh(ctG, ctMats[(i * 3 + SHIPS.indexOf(s)) % PALETTE.length]); m.position.set(wh.x0 - 3 - Math.floor(i / 2) * 3.3, 0.05 + CT.hei / 2, wh.z0 + 8 + (i % 2) * 13); m.visible = false; g.add(m); yardCt.push(m)
      }
    }
    // Transporter (Lkw) am Kai
    const truck = new THREE.Group(); truck.position.set(CRANE.truckX, 0, s.z); g.add(truck)
    box(truck, 2.6, 0.5, 11, mat(0x334155), 0, CRANE.bed - 0.45, -0.5)
    box(truck, 2.5, 1.6, 2.4, mat(0xf59e0b), 0, 1.0, 5.4); box(truck, 2.3, 0.7, 0.1, mat(0x7dd3fc, 0.2), 0, 1.6, 6.6)
    for (const wz of [-4, -2.6, 4.8]) for (const wx of [-1.2, 1.2]) { const wh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), mat(0x0f172a)); wh2.rotation.z = Math.PI / 2; wh2.position.set(wx, 0.55, wz); truck.add(wh2) }
    const truckLoad = new THREE.Mesh(ctG, ctMats[0]); truckLoad.position.set(0, CRANE.bed + CT.hei / 2 + 0.05, -0.5); truckLoad.visible = false; truck.add(truckLoad)
    rigs.push({ ship: s, cr, trolley, rope, spreader, carried, truck, truckLoad, yardCt })

    // Kranpult auf dem Kai
    const d = deskOf(s), dk = new THREE.Group(); dk.position.set(d.x, 0, d.z); g.add(dk)
    box(dk, 4.2, 1.1, 1.8, mat(0x1e293b), 0, 0.6, 0); box(dk, 3.6, 0.9, 0.12, mat(0x0f172a), 0, 1.55, 0.2).rotation.x = -0.4
    box(dk, 3.2, 0.7, 0.05, new THREE.MeshBasicMaterial({ color: 0x22d3ee }), 0, 1.56, 0.27).rotation.x = -0.4
    box(dk, 4.8, 0.2, 2.6, mat(0xf59e0b), 0, 3.4, 0); for (const sx of [-2.2, 2.2]) box(dk, 0.2, 3.4, 0.2, dark, sx, 1.7, -1)
    const pl = label('KRAN', '#b45309', 5, 2.5, 256); pl.position.set(0, 5, 0); dk.add(pl)
  }

  let lastV = -1, lastCheck = 0, lastRev = -1, lastMs = -1
  const refresh = (now: number) => { const a = activeCrane(); for (const t of tracked) if (t.code) t.mesh.visible = !isTaken(t.ship.id, t.code, now) && !(a && a.ship === t.ship.id && a.carry === t.code) }
  refresh(Date.now())
  const tick = (ms: number) => {
    tex.offset.set((ms / 1000) * 0.005, (ms / 1000) * 0.003)
    craneTick(lastMs < 0 ? 0 : (ms - lastMs) / 1000)
    lastMs = ms
    const v = portVersion(), now = Date.now(), a = activeCrane(), rev = a ? a.rev : -2
    if (v !== lastV || rev !== lastRev || now - lastCheck > 2000) { lastV = v; lastRev = rev; lastCheck = now; refresh(now) }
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
      const n = stored(r.ship.id); r.yardCt.forEach((m, i) => { m.visible = n > i })
    }
  }
  const setNight = (n: number) => { wm.color.setHex(n > 0.5 ? 0x143e66 : 0x1f7fb8); wm.emissiveIntensity = 0.2 * (1 - 0.6 * n) }
  return { tick, setNight }
}
