import type * as T from 'three'
import { SEA, SEA_Y, coastX } from './lake'
import { waterMaterial } from './gfx/water'
import { withSurface } from './gfx/surfaces'
import { Batch, bakeStatic } from './gfx/meshKit'
import { CB } from './meer'
import { reling, rumpfTeile, schiffBau } from './schiffe'
import { PORT, ROWS, COLS, CT, SHIP, SHIPS, SHIP_X, GANGWAY, SLOT_CODES, codeOf, containerPos, deskOf, forkliftHome, gangwayY, isSlotBusy, isTaken, padOf, padQueue, portVersion, slotPos, warehouseOf, yardStacks, type Ship } from './port'
import { lageVon, type FrachterId } from './port'
import { KRAN_X, LADUNG, L_CODES, haken, hubAn, kaiPlatz, vonBord, type Hub } from './frachter'
import { CRANE, activeCrane, craneTick, truckOf } from './crane'
import { activeForklift } from './forklift'
import { TRUCKS, cranePose, forkPose, pickOf, setBotsOff, truckPose } from './portBots'
import { partKit } from './gfx/partKit'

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
  const bed = new THREE.Mesh(new THREE.PlaneGeometry(9000, 12000), new THREE.MeshStandardMaterial({ color: 0x0a1c22, roughness: 1 })); bed.rotation.x = -Math.PI / 2; bed.position.set(SEA.x0 + 4500, -64, 0); g.add(bed)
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
  for (let z = PORT.z0 + 20; z < PORT.z1; z += 40) box(g, 0.9, 0.9, 0.9, mat(0x111827), PORT.x1 - 0.5, 0.9, z) // Poller auf der Kaimauer, neben der Fahrspur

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
    x.fillStyle = '#fff'; x.font = `bold ${Math.round(c.height * 0.62)}px sans-serif`; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(txt, c.width / 2, c.height / 2 + 2, c.width - 16)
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
  const deckM = new THREE.MeshStandardMaterial({ color: 0x6d3b30, roughness: 0.95, side: THREE.DoubleSide }), whiteM = mat(0xf1f5f9, 0.7)
  const FLOTTE: Array<Omit<Ship, 'id'> & { id: FrachterId }> = [...SHIPS, { id: 'fern', name: 'MS Fernweh', z: 220, color: 0x0f766e }], fahrend: Array<{ id: FrachterId; o: T.Object3D[]; steg: T.Object3D; x: number; z: number; h: number }> = []
  const tracked: Array<{ ship: { id: FrachterId }; mesh: { visible: boolean; material: T.Material | T.Material[] }; code: string }> = []
  interface Rig { ship: Ship; cr: T.Group; trolley: T.Group; rope: T.Mesh; spreader: T.Mesh; carried: T.Mesh; truck: T.Group; truckLoad: T.Mesh; slotCt: Array<{ code: string; mesh: T.Mesh }>; padCt: T.Mesh }
  const rigs: Rig[] = []
  const ctColor = (code: string): T.Material[] => ctMats[[...code].reduce((a, ch) => a + ch.charCodeAt(0), 0) % PALETTE.length]
  const halfL = SHIP.len / 2, halfW = SHIP.wid / 2
  const rotM = new THREE.MeshStandardMaterial({ color: 0x7a2c22, roughness: 0.85, side: THREE.DoubleSide }), passM = new THREE.MeshStandardMaterial({ color: 0xe6e8e6, roughness: 0.6, side: THREE.DoubleSide }), orangeM = mat(0xe8641c, 0.5)
  const namen = (t: string, w: number, h: number): T.Mesh => { const c = document.createElement('canvas'); c.width = 1024; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#f1f4f6'; x.font = 'bold 104px Arial, sans-serif'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t.toUpperCase(), 512, 70, 1000); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: q, transparent: true, roughness: 0.6 })) }
  const ctG = new THREE.BoxGeometry(CT.wid, CT.hei, CT.len), ctI = ctG.clone(); ctI.clearGroups(); ctI.addGroup(0, 12, 0); ctI.addGroup(12, 6, 1); ctI.addGroup(24, 12, 2)
  const bau = schiffBau(THREE)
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
  for (const s of FLOTTE) {
    const nrS = FLOTTE.indexOf(s), sg = new THREE.Group(); sg.position.set(SHIP_X, 0, s.z); g.add(sg) // lokal: +z = Bug
    { const b = new Batch(THREE), D = SHIP.hull, bord = new THREE.MeshStandardMaterial({ color: s.color, roughness: 0.5, metalness: 0.15, side: THREE.DoubleSide }), L = SHIP.len + 6, hb = (z: number) => { const t = Math.max(0, Math.min(1, z / L + 0.5)); return halfW * (t < 0.1 ? 0.9 + t : t < 0.78 ? 1 : Math.sqrt(Math.max(0, 1 - ((t - 0.78) / 0.22) ** 2.5))) }, w = whiteM, X = 0, Z = -halfL + 14, dn = mat(0x20262c, 0.5), gl = new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.08, metalness: 0.5 })
      const hg = new THREE.Group(); hg.position.z = 3; sg.add(hg); rumpfTeile(THREE, { L, W: SHIP.wid, tief: 8.5, deck: (t) => D + 0.05 + Math.max(0, (t - 0.86) / 0.14) ** 1.4 * 3.2, bugAb: 0.66, steven: 7, hb, wulst: 6 }, { bord, unten: rotM, pass: passM, deck: deckM }, b); reling(b, w, hb, (z) => D + 0.05 + Math.max(0, (z / L + 0.5 - 0.86) / 0.14) ** 1.4 * 3.2, -L / 2 + 1, L / 2 - 6, 5, 1.05, [-45.5, -40.5, -1]); for (const o of b.build(hg)) o.castShadow = o.receiveShadow = true
      // Aufbau: sechs Decks mit Fenstern, Brücke über die ganze Breite, Schornstein, Mast, Rettungsboote
      for (let k = 0; k < 6; k++) { b.box(w, 27 - k * 0.5, 2.5, 16 - k * 0.4, X, D + 1.3 + k * 2.7, Z); b.box(mat(0xcfd6da, 0.6), 28 - k * 0.5, 0.18, 17 - k * 0.4, X, D + 2.64 + k * 2.7, Z); for (const zz of [1, -1]) for (let i = 0; i < 9; i++) b.box(gl, 1.1, 0.85, 0.08, -10.8 + i * 2.7, D + 1.6 + k * 2.7, Z + zz * (8 - k * 0.2)); for (const x of [-1, 1]) for (let i = 0; i < 5; i++) b.box(gl, 0.08, 0.85, 1.1, x * (13.5 - k * 0.25), D + 1.6 + k * 2.7, Z - 5.6 + i * 2.8) }
      bau.bruecke(b, w, CB.x, CB.z0, CB.z1, CB.y, CB.h, false); bau.pult(b, 0, CB.y, CB.z1 - 1, 14, 12, 1.1); bau.steuer(b, 0, CB.y, CB.z1 - 2.8); for (const x of [-4, 4]) bau.stuhl(b, x, CB.y, CB.z1 - 3); for (const x of [-16, 16]) bau.pult(b, x, CB.y, CB.z1 - 1, 1.6, 1, 1); b.box(dn, 2.6, 0.9, 1.5, -8, CB.y + 0.45, CB.z0 + 1.6); b.geo(new THREE.PlaneGeometry(2.3, 1.3), bau.schirme[1], -8, CB.y + 0.92, CB.z0 + 1.6, 0, -Math.PI / 2); b.box(dn, 1.7, 2.2, 0.12, 0, CB.y + 1.1, CB.z0 + 0.25); b.box(w, 3.4, 2.6, 0.3, 0, D + 1.3, Z + 8.2); b.box(dn, 1.5, 2.2, 0.12, 0, D + 1.15, Z + 8.4); b.box(orangeM, 1.7, 0.16, 0.14, 0, D + 2.4, Z + 8.42); b.cyl(w, 0.45, 0.25, 9, X, D + 24, Z + 3, 12); for (const y of [22.5, 25, 27]) b.box(w, 6 - (y - 22) * 0.6, 0.12, 0.12, X, D + y, Z + 3); b.box(dn, 4, 0.5, 0.35, X, D + 23.6, Z + 3.6); for (const x of [-6, 6]) b.geo(new THREE.SphereGeometry(1.1, 18, 14), w, x, D + 20.8, Z + 2)
      b.box(bord, 8, 11, 6.5, X, D + 21, Z - 6); b.box(w, 8.1, 1.6, 6.6, X, D + 23.4, Z - 6); for (const x of [-2.2, 0, 2.2]) b.cyl(dn, 0.7, 0.7, 1.8, x, D + 27.2, Z - 6, 14)
      for (const x of [-1, 1]) { const g0 = new THREE.SphereGeometry(1, 18, 12); g0.scale(1.5, 1.35, 4.2); b.geo(g0, orangeM, x * 15.6, D + 6.2, Z); b.box(gl, 1.5, 0.45, 1.2, x * 15.6, D + 7.35, Z + 1.6); for (const q of [-2.8, 2.8]) { b.box(dn, 0.25, 3.6, 0.25, x * 14.1, D + 7, Z + q); b.box(dn, 1.9, 0.25, 0.25, x * 15, D + 8.8, Z + q) } }
      // Laschbrücken zwischen den Containerreihen, Lukenrand, Ankerspill und Ankertaschen
      for (let r = 0; r <= ROWS.length; r += 2) { const z = (r - ROWS.length / 2) * (CT.len + CT.gapL); for (let i = 0; i <= 9; i++) b.box(dn, 0.22, 5.2, 0.3, -14.85 + i * 3.3, D + 2.6, z); b.box(dn, 30, 0.16, 0.42, X, D + 2.9, z); b.box(dn, 30, 0.16, 0.42, X, D + 5.2, z) }
      for (const x of [-1, 1]) { b.cyl(dn, 0.9, 0.9, 1.8, x * 4, D + 2.6, 80, 16, 0, Math.PI / 2); b.box(dn, 0.3, 1.6, 1.3, x * 9.3, D - 1.6, 86.5, x * 0.62) } b.cyl(w, 0.35, 0.2, 9, X, D + 6, 90, 10)
      const [n1, n2] = [namen(s.name, 26, 3.2), namen(s.name, 26, 3.2)]; for (const [m, x] of [[n1, -1], [n2, 1]] as const) { m.position.set(x * 18.06, 6, 30); m.rotation.y = (x * Math.PI) / 2; sg.add(m) }
      for (const o of b.build(sg)) o.castShadow = o.receiveShadow = true }
    // Container: 11 Reihen (A–K) × 9 Spalten (1–9)
    // je Farbe ein Instanz-Mesh mit drei Materialien (Seiten, Dach, Türen) statt 99 einzelner Container mit je sechs
    const farb: Array<Array<{ x: number; y: number; z: number; code: string }>> = PALETTE.map(() => [])
    ROWS.forEach((_, r) => COLS.forEach((_c, c) => {
      const p = containerPos(s as Ship, r, c)
      farb[(r * 3 + c * 5 + nrS) % PALETTE.length].push({ x: p.x - SHIP_X, y: p.y + CT.hei / 2 + 0.1, z: p.z - s.z, code: codeOf(r, c) })
    }))
    // von weitem: ein einziger Aufruf für alle Container des Schiffs
    const fernM = new THREE.InstancedMesh(ctG, new THREE.MeshStandardMaterial({ roughness: 0.75 }), ROWS.length * COLS.length); fernM.position.set(SHIP_X, 0, s.z); fernM.userData.lod = [420, 1e9, SHIP_X, s.z]; fernM.userData.noTile = true; let nr = 0; const fc = new THREE.Color()
    const teile: T.Object3D[] = [sg, fernM]
    farb.forEach((l, fi) => {
      if (!l.length) return
      const nr0 = nr; nr += l.length; l.forEach((q, i) => { fernM.setMatrixAt(nr0 + i, new THREE.Matrix4().makeTranslation(q.x, q.y, q.z)); fernM.setColorAt(nr0 + i, fc.set(PALETTE[fi]).multiplyScalar(0.85)) })
      const im = new THREE.InstancedMesh(ctI, [ctMats[fi][0], ctMats[fi][2], ctMats[fi][4]], l.length), m4 = new THREE.Matrix4(); l.forEach((q, i) => im.setMatrixAt(i, m4.makeTranslation(q.x, q.y, q.z))); im.computeBoundingSphere(); im.castShadow = im.receiveShadow = true; im.userData.noTile = true; im.position.set(SHIP_X, 0, s.z); im.userData.lod = [0, 420, SHIP_X, s.z]; scene.add(im); teile.push(im)
      l.forEach((q, i) => { let an = true; tracked.push({ ship: s, code: q.code, mesh: { material: ctMats[fi], get visible() { return an }, set visible(v: boolean) { if (v === an) return; an = v; const w = v ? m4.makeTranslation(q.x, q.y, q.z) : m4.makeScale(0, 0, 0); im.setMatrixAt(i, w); im.instanceMatrix.needsUpdate = true; fernM.setMatrixAt(nr0 + i, w); fernM.instanceMatrix.needsUpdate = true } } }) })
    })
    fernM.computeBoundingSphere(); scene.add(fernM)
    const lab = new THREE.Group(); lab.position.set(SHIP_X, 0, s.z); lab.userData.fern = [SHIP_X, s.z, 260]; scene.add(lab)
    // Beschriftung: Buchstaben längs (Kaiseite), Zahlen am Bug
    ROWS.forEach((l, r) => { const p = containerPos(s as Ship, r, 0); const sp = label(l, '#0f172a', 4, 2); sp.position.set(-halfW + 0.5, SHIP.hull + CT.hei + 2.2, p.z - s.z); lab.add(sp) })
    numGeo.forEach((n, c) => { const p = containerPos(s as Ship, 0, c); const sp = label(n, '#0f172a', 4, 2); sp.position.set(p.x - SHIP_X, SHIP.hull + CT.hei + 2.2, 72); lab.add(sp) })

    // Gangway: liegt nur an, solange das Schiff vertäut ist
    {
      const gx0 = GANGWAY.x0, gx1 = GANGWAY.x1 + 0.5, y0 = gangwayY(gx0), y1 = gangwayY(gx1), len = Math.hypot(gx1 - gx0, y1 - y0), b = new Batch(THREE), gw = new THREE.Group(), gelb = mat(0xfacc15), tritt = mat(0x4b5563)
      gw.position.set((gx0 + gx1) / 2, (y0 + y1) / 2, s.z + GANGWAY.lz); gw.rotation.z = Math.atan2(y1 - y0, gx1 - gx0); g.add(gw); b.box(mat(0x9ca3af, 0.6), len, 0.3, GANGWAY.hw * 2, 0, -0.15, 0)
      for (let k = 1; k < len / 1.2; k++) b.box(tritt, 0.12, 0.04, GANGWAY.hw * 2 - 0.2, -len / 2 + k * 1.2, 0.02, 0); for (const sz of [-1, 1]) for (const y of [1, 0.5]) b.box(gelb, len, 0.08, 0.08, 0, y, sz * (GANGWAY.hw - 0.05)); for (const o of b.build(gw)) o.castShadow = o.receiveShadow = true
      fahrend.push({ id: s.id, o: [...teile, lab], steg: gw, x: SHIP_X, z: s.z, h: 0 })
    }
    if (s.id === 'fern') continue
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

    // Lagerhalle mit Aufschrift; davor die schon gelieferten Container
    const wh = warehouseOf(s as Ship), slotCt: Array<{ code: string; mesh: T.Mesh }> = []
    {
      const ww = wh.x1 - wh.x0, wd = wh.z1 - wh.z0
      box(g, ww, 9, wd, mat(0x94a3b8, 0.8), (wh.x0 + wh.x1) / 2, 4.5, (wh.z0 + wh.z1) / 2)
      box(g, ww + 1, 0.8, wd + 1, mat(0x475569), (wh.x0 + wh.x1) / 2, 9.4, (wh.z0 + wh.z1) / 2)
      box(g, 0.3, 6, 14, mat(0x1e293b), wh.x1 + 0.1, 3, (wh.z0 + wh.z1) / 2)
      const ls = label('LAGER', '#334155', 12, 6, 256); ls.position.set(wh.x1 + 0.5, 11.5, (wh.z0 + wh.z1) / 2); g.add(ls)
      // Hof mit Codierung: Stellplätze H-A1 … H-C4 (Code am Boden), belegte Plätze zeigen einen Container
      SLOT_CODES.forEach((code, i) => {
        const p = slotPos(s as Ship, code)!
        const mark = new THREE.Mesh(new THREE.PlaneGeometry(CT.wid + 0.6, CT.len + 0.6), slotMat(code)); mark.rotation.x = -Math.PI / 2; mark.position.set(p.x, 0.09, p.z); g.add(mark)
        const m = new THREE.Mesh(ctG, ctMats[(i * 3 + nrS) % PALETTE.length]); m.position.set(p.x, 0.05 + CT.hei / 2, p.z); m.visible = false; g.add(m); slotCt.push({ code, mesh: m })
      })
      // Übergabeplatz (gelb) am Kai: hier legt der Transporter ab, der Gabelstapler holt
      const pp = padOf(s as Ship)
      const pad = new THREE.Mesh(new THREE.PlaneGeometry(CT.wid + 1, CT.len + 1), padMat); pad.rotation.x = -Math.PI / 2; pad.position.set(pp.x, 0.09, pp.z); g.add(pad)
      const padCt = new THREE.Mesh(ctG, ctMats[0]); padCt.position.set(pp.x, 0.05 + CT.hei / 2, pp.z); padCt.visible = false; g.add(padCt)
      padCtOf.set(s.id as Ship['id'], padCt)
    }
    // Transporter (Lkw) am Kai
    const truck = new THREE.Group(); truck.position.set(CRANE.truckX, 0, s.z); g.add(truck)
    box(truck, 2.6, 0.5, 11, mat(0x334155), 0, CRANE.bed - 0.45, -0.5)
    box(truck, 2.5, 1.6, 2.4, mat(0xf59e0b), 0, 1.0, 5.4); box(truck, 2.3, 0.7, 0.1, mat(0x7dd3fc, 0.2), 0, 1.6, 6.6)
    for (const wz of [-4, -2.6, 4.8]) for (const wx of [-1.2, 1.2]) { const wh2 = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 0.4, 12), mat(0x0f172a)); wh2.rotation.z = Math.PI / 2; wh2.position.set(wx, 0.55, wz); truck.add(wh2) }
    const truckLoad = new THREE.Mesh(ctG, ctMats[0]); truckLoad.position.set(0, CRANE.bed + CT.hei / 2 + 0.05, -0.5); truckLoad.visible = false; truck.add(truckLoad)
    rigs.push({ ship: s as Ship, cr, trolley, rope, spreader, carried, truck, truckLoad, slotCt, padCt: padCtOf.get(s.id as Ship['id'])! })

    // Kranpult auf dem Kai
    const d = deskOf(s as Ship), dk = new THREE.Group(); staticParts.push(dk); dk.position.set(d.x, 0, d.z); g.add(dk)
    box(dk, 4.2, 1.1, 1.8, mat(0x1e293b), 0, 0.6, 0); box(dk, 3.6, 0.9, 0.12, mat(0x0f172a), 0, 1.55, 0.2).rotation.x = -0.4
    box(dk, 3.2, 0.7, 0.05, new THREE.MeshBasicMaterial({ color: 0x22d3ee }), 0, 1.56, 0.27).rotation.x = -0.4
    box(dk, 4.8, 0.2, 2.6, mat(0xf59e0b), 0, 3.4, 0); for (const sx of [-2.2, 2.2]) box(dk, 0.2, 3.4, 0.2, dark, sx, 1.7, -1)
    const pl = label('KRAN', '#b45309', 5, 2.5, 256); pl.position.set(0, 5, 0); dk.add(pl)
  }

  // Stapler: Rahmen mit Gegengewicht, Kabine mit Schutzdach, Hubmast, Räder mit Felgen; `mast` trägt Gabel und Last
  const paintY = mat(0xf2b41c, 0.45), ink = mat(0x14171c, 0.7), rubber = mat(0x0e0f11, 0.95), rimM = new THREE.MeshStandardMaterial({ color: 0xb9c0c9, roughness: 0.35, metalness: 0.8 }), glassM = new THREE.MeshStandardMaterial({ color: 0x23323f, roughness: 0.08, metalness: 0.5 }), steelM = new THREE.MeshStandardMaterial({ color: 0x8d96a1, roughness: 0.4, metalness: 0.8 })
  const headM = new THREE.MeshBasicMaterial({ color: 0xfff3cf }), tailM = new THREE.MeshBasicMaterial({ color: 0xff3024 })
  const kit = partKit(THREE)
  const wheel = (rad: number, w: number): T.Group => { const q = new THREE.Group(), k = partKit(THREE); k.disc(rubber, rad, w, 0, 0, 0, 24); k.disc(rimM, rad * 0.58, w + 0.02, 0, 0, 0, 18); for (let i = 0; i < 5; i++) k.box(ink, w + 0.03, rad * 0.16, rad * 0.16, 0, Math.cos(i * 1.257) * rad * 0.36, Math.sin(i * 1.257) * rad * 0.36); k.flush(q); return q }
  const forklift = (): T.Group => {
    const f = new THREE.Group(), mast = new THREE.Group(), k = kit
    k.slab(paintY, [[-1.75, 0.5], [-1.8, 1.25], [-1.55, 1.5], [-0.9, 1.5], [-0.8, 1.0], [0.75, 0.95], [1.0, 0.75], [1.0, 0.4], [-1.2, 0.36]], 1.75, 0, 0.09); k.box(ink, 1.5, 0.25, 0.5, 0, 0.62, -1.6); k.box(ink, 1.3, 0.12, 0.6, 0, 1.05, -0.1); k.slab(ink, [[-0.45, 1.05], [-0.62, 1.75], [-0.5, 1.78], [-0.3, 1.18], [0.15, 1.16], [0.15, 1.05]], 0.6, 0, 0.04)
    for (const x of [-0.78, 0.78]) { k.tube(ink, 0.05, [[x, 0.95, 0.75], [x * 0.92, 2.35, 0.45]]); k.tube(ink, 0.05, [[x, 1.45, -1.2], [x * 0.92, 2.35, -0.95]]); k.tube(ink, 0.05, [[x * 0.92, 2.35, 0.45], [x * 0.92, 2.35, -0.95]]) }
    for (let i = 0; i < 6; i++) k.box(ink, 1.5, 0.05, 0.05, 0, 2.38, -0.9 + i * 0.27); k.put(mat(0xff8a1e), new THREE.CylinderGeometry(0.09, 0.09, 0.16, 12).translate(0, 2.48, -0.8)); k.tube(ink, 0.025, [[0, 1.0, 0.65], [0, 1.4, 0.4]]); k.put(ink, new THREE.TorusGeometry(0.17, 0.022, 8, 20).rotateX(-1.0).translate(0, 1.42, 0.38))
    for (const x of [-0.6, 0.6]) { k.box(steelM, 0.11, 3.0, 0.16, x, 1.75, 1.22); k.box(headM, 0.16, 0.12, 0.05, x * 1.2, 1.12, 1.0); k.box(tailM, 0.16, 0.1, 0.04, x * 1.2, 1.2, -1.84) } k.box(steelM, 1.3, 0.12, 0.14, 0, 3.2, 1.22); k.box(steelM, 0.12, 2.4, 0.1, 0, 1.5, 1.2)
    k.flush(f)
    k.box(ink, 1.5, 0.12, 0.1, 0, 0.1, 1.36); k.box(ink, 1.5, 0.12, 0.1, 0, 0.6, 1.36); for (const x of [-0.45, 0.45]) { k.box(steelM, 0.16, 0.9, 0.08, x, 0.3, 1.42); k.slab(steelM, [[1.4, -0.16], [1.4, -0.06], [2.9, -0.12], [2.9, -0.15]], 0.16, x, 0.005) }
    k.flush(mast); mast.position.y = 0.4; f.add(mast); f.userData.mast = mast
    const wh: T.Group[] = []; for (const [z, rad] of [[0.75, 0.46], [-1.2, 0.38]] as const) for (const x of [-0.82, 0.82]) { const w = wheel(rad, 0.32); w.position.set(x, rad, z); w.userData.r = rad; f.add(w); wh.push(w) }
    f.userData.wh = wh; return f
  }
  // Sattelzug: Zugmaschine mit Windleitblech, Spiegeln, Stoßfänger; Containerauflieger mit Drehschemeln und drei Achsen
  const semi = (col: number): { cab: T.Group; trailer: T.Group; load: T.Mesh; wh: T.Group[] } => {
    const cab = new THREE.Group(), tr = new THREE.Group(), k = kit, paint = new THREE.MeshPhysicalMaterial({ color: col, roughness: 0.35, metalness: 0.2, clearcoat: 0.8, clearcoatRoughness: 0.2 }), wh: T.Group[] = []
    k.box(ink, 1.0, 0.28, 6.2, 0, 0.85, -0.7); k.slab(paint, [[0.35, 0.75], [0.35, 3.0], [0.7, 3.3], [1.75, 3.2], [2.3, 2.0], [2.4, 0.75]], 2.4, 0, 0.08); k.slab(ink, [[1.4, 0.45], [1.4, 0.8], [2.52, 0.8], [2.5, 0.45]], 2.48, 0, 0.05); k.box(ink, 2.0, 0.42, 0.05, 0, 1.25, 2.47); for (let i = 0; i < 4; i++) k.box(steelM, 1.9, 0.035, 0.03, 0, 1.12 + i * 0.09, 2.5)
    k.put(glassM, new THREE.BoxGeometry(2.1, 1.05, 0.05).rotateX(-0.43).translate(0, 2.42, 2.17)); for (const x of [-1, 1]) { k.slab(glassM, [[1.0, 1.95], [1.0, 2.75], [1.65, 2.75], [1.98, 1.95]], 0.03, x * 1.27, 0.004); k.box(ink, 0.1, 0.55, 0.22, x * 1.5, 2.3, 2.0); k.box(headM, 0.38, 0.2, 0.05, x * 0.92, 0.95, 2.52); k.box(steelM, 0.5, 0.55, 1.1, x * 0.95, 0.75, -0.9); k.box(ink, 0.4, 0.06, 0.3, x * 1.15, 0.55, 1.2); k.box(ink, 0.5, 0.05, 1.1, x * 1.0, 1.12, -2.5) }
    k.slab(paint, [[0.4, 3.0], [0.4, 3.85], [0.7, 3.9], [1.5, 3.25]], 2.0, 0, 0.06); k.tube(steelM, 0.07, [[1.0, 0.9, 0.2], [1.0, 3.4, 0.2]]); k.put(ink, new THREE.CylinderGeometry(0.5, 0.5, 0.1, 20).translate(0, 1.08, -2.5)); k.flush(cab)
    for (const z of [1.5, -2.5]) for (const x of [-1, 1]) { const w = wheel(0.5, z < 0 ? 0.6 : 0.34); w.position.set(x * (z < 0 ? 0.95 : 1.05), 0.5, z); cab.add(w); wh.push(w); w.userData.r = 0.5 }
    for (const x of [-0.45, 0.45]) k.slab(ink, [[6.1, 1.2], [6.1, 1.42], [-6.1, 1.42], [-6.1, 1.1], [3.0, 1.1]], 0.16, x, 0.01); for (const z of [-5.9, -2, 2, 5.9]) k.box(ink, CT.wid - 0.1, 0.16, 0.26, 0, 1.36, z); for (const x of [-1.05, 1.05]) { k.box(ink, 0.14, 0.85, 0.14, x * 0.75, 0.7, 2.7); k.box(steelM, 0.06, 0.35, 3.2, x * 1.2, 0.8, 0.3) }
    k.box(ink, 2.5, 0.22, 0.12, 0, 0.75, -6.1); for (const x of [-1, 1]) k.box(tailM, 0.4, 0.12, 0.05, x * 0.95, 0.78, -6.18); k.box(new THREE.MeshBasicMaterial({ color: 0xf5c518 }), 1.1, 0.16, 0.04, 0, 1.0, -6.16); k.flush(tr)
    for (const z of [-2.6, -3.85, -5.1]) for (const x of [-1, 1]) { const w = wheel(0.48, 0.4); w.position.set(x * 1.05, 0.48, z); w.userData.r = 0.48; tr.add(w); wh.push(w) }
    const load = new THREE.Mesh(ctG, ctMats[0]); load.position.y = 1.5 + CT.hei / 2; load.castShadow = true; tr.add(load); g.add(cab, tr); return { cab, trailer: tr, load, wh }
  }
  const crew = SHIPS.map((s, n) => {
    const fork = forklift(), load = new THREE.Mesh(ctG, ctMats[0]); load.rotation.y = Math.PI / 2; load.position.set(0, CT.hei / 2 - 0.05, 1.5 + CT.wid / 2); (fork.userData.mast as T.Group).add(load); g.add(fork)
    // Tor an der Nordseite der Halle: dunkle Öffnung mit Rahmen, Streifenvorhang oben und Beschriftung
    const w = warehouseOf(s), k = kit; k.box(new THREE.MeshBasicMaterial({ color: 0x06080b }), 15, 6.6, 0.12, 752, 3.3, w.z1 + 0.06); for (const x of [-7.8, 7.8]) k.box(paintY, 0.6, 7, 0.5, 752 + x, 3.5, w.z1 + 0.25); k.box(paintY, 16.2, 0.6, 0.5, 752, 6.9, w.z1 + 0.25); for (let i = 0; i < 15; i++) k.box(mat(i % 2 ? 0x2b3138 : 0x3a424b, 0.9), 0.98, 1.0, 0.05, 745 + i, 6.1, w.z1 + 0.16); k.flush(g)
    return { s, fork, load, trucks: Array.from({ length: TRUCKS }, (_, i) => semi([0x1f5fae, 0xb3261e, 0x2f7d46, 0xd9dde2, 0x5b3a8c][(n * 2 + i) % 5])), hide: '' }
  })
  setBotsOff((id) => { const a = activeCrane(), t = truckOf(id); return (!!a && a.ship === id) || t.state !== 'wait' || !!t.load })

  // Fahrbarer Gabelstapler (Spieler 2): steht am Übergabeplatz, bis jemand einsteigt
  const pfk = SHIPS.map((s) => {
    const f = forklift(); const h = forkliftHome(s); f.position.set(h.x, 0.05, h.z); f.rotation.y = h.h; g.add(f)
    const load = new THREE.Mesh(ctG, ctMats[0]); load.rotation.y = Math.PI / 2; load.position.set(0, 1.75, 2.9); load.visible = false; f.add(load)
    return { s, f, load }
  })

  // Fahrbare Hafenkräne an Platz 2 und 4 mit dem Containerstapel, den sie gerade auf- oder abbauen
  const mobil = [220, -220].map((z0, n) => {
    const fuss = new THREE.Group(), ober = new THREE.Group(), arm = new THREE.Group(), b = new Batch(THREE), blau = mat(0x1d4ed8, 0.5), dn = mat(0x20262c, 0.6), stahl = mat(0xf59e0b, 0.5), hell = mat(0xe5e7eb, 0.6); fuss.position.set(KRAN_X, 0, z0); ober.position.y = 3.2; g.add(fuss); fuss.add(ober); ober.add(arm)
    b.box(blau, 5, 1.3, 11, 0, 1.75, 0); for (const z of [-4.2, -2, 0, 2, 4.2]) for (const x of [-2.3, 2.3]) b.cyl(dn, 0.8, 0.8, 0.7, x, 0.8, z, 18, 0, Math.PI / 2); for (const z of [-6, 6]) { b.box(stahl, 8, 0.5, 0.8, 0, 1.5, z); for (const x of [-3.8, 3.8]) { b.box(dn, 0.4, 1.4, 0.4, x, 0.8, z); b.box(dn, 1.2, 0.12, 1.2, x, 0.12, z) } } b.cyl(dn, 1.7, 1.7, 0.7, 0, 2.75, 0, 24); for (const o of b.build(fuss)) o.castShadow = o.receiveShadow = true
    // oben: +z zeigt zum Haken
    const o1 = new Batch(THREE); o1.box(blau, 4.2, 3, 7, 0, 1.6, -2.2); o1.box(dn, 4.4, 1.6, 2, 0, 1.2, -5.6); o1.box(stahl, 2.2, 16, 2.2, 0, 11, 0); o1.box(hell, 1.9, 2, 2, 2.1, 12.5, 1.2); o1.box(new THREE.MeshStandardMaterial({ color: 0x14202a, roughness: 0.1, metalness: 0.5 }), 1.7, 1.2, 0.1, 2.1, 12.7, 2.25); for (const o of o1.build(ober)) o.castShadow = o.receiveShadow = true
    // Gittermast der Länge 1, wird auf die Ausladung gestreckt
    const a1 = new Batch(THREE); for (const x of [-0.8, 0.8]) for (const y of [-0.7, 0.7]) a1.box(stahl, 0.22, 0.22, 1, x, y, 0.5); for (let i = 0; i < 9; i++) { a1.box(stahl, 1.7, 0.14, 0.008, 0, i % 2 ? 0.7 : -0.7, (i + 0.5) / 9); for (const x of [-0.8, 0.8]) a1.box(stahl, 0.12, 1.5, 0.008, x, 0, (i + 0.5) / 9) } for (const o of a1.build(arm)) o.castShadow = true; arm.position.y = 13
    const seil = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1, 6), dn), sp = new THREE.Group(); { const c = new Batch(THREE); c.box(stahl, CT.wid, 0.4, CT.len * 0.9, 0, 0.25, 0); c.box(dn, 1.2, 0.8, 1.6, 0, 0.8, 0); c.build(sp) } const last = new THREE.Mesh(ctG, ctMats[0]); last.position.y = -CT.hei / 2; last.castShadow = true; sp.add(last); g.add(seil, sp)
    const stapel = new THREE.InstancedMesh(boxG, new THREE.MeshStandardMaterial({ roughness: 0.65, metalness: 0.2, map: ribMap }), LADUNG), nf = (i: number) => (i * 5 + 2) % PALETTE.length; for (let i = 0; i < LADUNG; i++) { const p = kaiPlatz(i, z0); dummy.position.set(p.x, p.y, p.z); dummy.scale.set(CT.wid, CT.hei, CT.len); dummy.updateMatrix(); stapel.setMatrixAt(i, dummy.matrix); stapel.setColorAt(i, col.setHex(PALETTE[nf(i)])) } stapel.computeBoundingSphere(); stapel.count = 0; stapel.userData.noTile = true; stapel.castShadow = stapel.receiveShadow = true; g.add(stapel)
    const ruhe: Hub = { n: 0, u: 0, rueck: false, aktiv: false }, A = new THREE.Vector3(), B = new THREE.Vector3(); void n
    return () => {
      const h = hubAn(z0) ?? ruhe, k = haken(h, z0), dx = k.x - KRAN_X, dz = k.z - z0, w = Math.atan2(dx, dz), aus = Math.max(6, Math.hypot(dx, dz)), hoch = 14; ober.rotation.y = w; arm.scale.z = Math.hypot(aus, hoch); arm.rotation.x = -Math.atan2(hoch, aus)
      A.set(KRAN_X + Math.sin(w) * aus, 3.2 + 13 + hoch, z0 + Math.cos(w) * aus); B.set(k.x, k.y + CT.hei / 2 + 1.1, k.z); seil.position.copy(A).add(B).multiplyScalar(0.5); seil.scale.y = A.distanceTo(B); seil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), A.sub(B).normalize())
      sp.position.set(k.x, k.y + CT.hei / 2, k.z); last.visible = k.last; if (k.last) last.material = ctMats[nf(k.i)]; stapel.count = h.rueck ? h.n + (h.aktiv && !k.last && h.u < 0.3 ? 1 : 0) : h.n + (h.aktiv && !k.last && h.u > 0.7 ? 1 : 0); stapel.visible = stapel.count > 0
    }
  })
  let bordAlt = ''
  const tickFlotte = () => {
    for (const q of fahrend) {
      const f = lageVon(q.id); if (q.steg.visible !== f.fest) q.steg.visible = f.fest; if (f.fest && q.steg.position.z !== f.z + GANGWAY.lz) q.steg.position.z = f.z + GANGWAY.lz; for (const o of q.o) if (o.visible !== f.da) o.visible = f.da
      if (q.x === f.x && q.z === f.z && q.h === f.h) continue; q.x = f.x; q.z = f.z; q.h = f.h; for (const o of q.o) { o.position.x = f.x; o.position.z = f.z; o.rotation.y = f.h; const l = (o.userData.lod ?? o.userData.fern) as number[] | undefined; if (l) { const e = o.userData.lod ? 2 : 0; l[e] = f.x; l[e + 1] = f.z } }
    }
    const b = L_CODES.filter(vonBord).join(); if (b !== bordAlt) { bordAlt = b; lastCheck = 0 }
    for (const m of mobil) m()
  }

  let lastV = -1, lastCheck = 0, lastRev = -1, lastMs = -1
  const refresh = (now: number) => {
    const a = activeCrane(); for (const t of tracked) if (t.code) t.mesh.visible = !isTaken(t.ship.id, t.code, now) && !(t.ship.id === 'fern' && vonBord(t.code)) && !(a && a.ship === t.ship.id && a.carry === t.code)
    for (const r of rigs) for (const sc of r.slotCt) sc.mesh.visible = isSlotBusy(r.ship.id, sc.code, now)
  }
  refresh(Date.now())
  const tick = (ms: number) => {
    wat.tick(ms / 1000)
    craneTick(lastMs < 0 ? 0 : (ms - lastMs) / 1000)
    lastMs = ms; tickFlotte()
    const v = portVersion(), now = Date.now(), a = activeCrane(), rev = a ? a.rev : -2
    if (v !== lastV || rev !== lastRev || now - lastCheck > 2000) { lastV = v; lastRev = rev; lastCheck = now; refresh(now) }
    const sec = now / 1000
    for (const c of crew) {
      const busy = (!!a && a.ship === c.s.id) || truckOf(c.s.id).state !== 'wait' || !!truckOf(c.s.id).load // Spieler am Kran: der Betrieb macht Pause
      const n = Math.floor(sec / 40), q0 = lageVon(c.s.id), leer = !q0.fest || q0.z !== c.s.z // kein Schiff am Platz: die Lkw fahren leer weiter
      c.trucks.forEach((t, i) => {
        t.cab.visible = t.trailer.visible = !busy; if (busy) return
        const p = truckPose(c.s, i, sec); if (leer) p.loaded = false; const sx = Math.sin(p.h), cz = Math.cos(p.h)
        t.cab.position.set(p.x + sx * 2.5, 0.05, p.z + cz * 2.5); t.cab.rotation.y = p.h; t.trailer.position.set(p.tx, 0.05, p.tz); t.trailer.rotation.y = p.th
        if (p.loaded && !t.load.visible) t.load.material = ctMats[(n * 3 + i) % PALETTE.length]
        t.load.visible = p.loaded; for (const w of t.wh) w.rotation.x = (p.d / (w.userData.r as number)) % (Math.PI * 2)
      })
      const f = forkPose(c.s, sec); c.fork.visible = !busy && !leer && !f.hidden
      if (c.fork.visible) { const z0 = c.fork.position.z; c.fork.position.set(f.x, 0.05, f.z); c.fork.rotation.y = f.h; (c.fork.userData.mast as T.Group).position.y = f.lift; if (f.carry && !c.load.visible) { const from = c.trucks.reduce((m, t) => (Math.hypot(t.trailer.position.x - f.x, t.trailer.position.z - f.z) < Math.hypot(m.trailer.position.x - f.x, m.trailer.position.z - f.z) ? t : m)); c.load.material = from.load.material as T.Material[] } c.load.visible = f.carry; for (const w of c.fork.userData.wh as T.Group[]) w.rotation.x += ((f.z - z0) * Math.cos(f.h)) / (w.userData.r as number) }
      // Container auf dem Schiff verschwindet, solange der Kran ihn trägt
      const code = !busy && !leer && cranePose(c.s, sec).carry ? pickOf(c.s, sec).code : ''
      if (code !== c.hide) { for (const t of tracked) if (t.ship.id === c.s.id && (t.code === code || t.code === c.hide)) t.mesh.visible = t.code !== code && !isTaken(t.ship.id, t.code, now); c.hide = code }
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
      const tk = truckOf(r.ship.id), idle = !mine && tk.state === 'wait' && !tk.load, q0 = lageVon(r.ship.id), cp = idle && q0.fest && q0.z === r.ship.z ? cranePose(r.ship, sec) : null
      const sy = mine ? mine.sy : cp ? cp.sy : CRANE.top, len = 36 - (sy + 0.3)
      if (mine) { r.cr.position.z = mine.z; r.trolley.position.x = mine.x }
      else { r.cr.position.z = r.ship.z; r.trolley.position.x = cp ? cp.x : SHIP_X - 8 }
      r.rope.scale.y = len / 20; r.rope.position.y = -len / 2; r.spreader.position.y = sy - 36
      r.carried.visible = !!mine?.carry || !!cp?.carry; r.truck.visible = !idle
      if (cp?.carry) { const t = tracked.find((q) => q.ship.id === r.ship.id && q.code === pickOf(r.ship, sec).code); if (t) r.carried.material = t.mesh.material as T.Material[] }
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
