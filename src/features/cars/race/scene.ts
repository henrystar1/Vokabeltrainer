import { windowSlots, windowsWanted, winY, WIN } from './windows'
import { makeArmyModel } from './armyMesh'
import { makeBoatModel } from './boatMesh'
import { LAKE, isBoat, inLakeArea } from './lake'
import { buildLake } from './lakeMesh'
import { buildPort } from './portMesh'
import { buildSnow, type Snow } from './snowMesh'
import { buildHeadlights, buildStreetLamps, type Headlights } from './lights'
import { buildHouseDecor } from './houseDecor'
import { buildShops, type ShopFx } from './shopMesh'
import { pois } from './poi'
import { houseId, houseStyles } from './house'
import { makeQuadModel } from './quad'
import type * as T from 'three'
import { buildCarParts, carMaterials, type CarShape } from './carMesh'
import { isBike } from '../stats'
import { isBicycle } from '../bicycles'
import { buildBicycle } from './bicycleMesh'
import { buildSkier, buildSkiArea } from './skiMesh'
import { buildTransit } from './transitMesh'
import { buildSpecCar, getSpec } from '../customCar'
import { RoundedBoxGeometry } from 'three/examples/jsm/geometries/RoundedBoxGeometry.js'
import { roadProximity, type Track } from './track'
import { addGlassHole, clearGlassHoles } from './glass'
import { buildFront, frontOf, isHome, SIGNS, type Front, type Win } from './houseFronts'
import { addBox, facadeFor, wantsFacade, type Geo as FacadeGeo } from './facade'
import { ARMY, BRIDGES, CITY, type Bld, BANK, FIRE, GARAGES, HOSPITAL, POLICE, TUNNELS, bridgeH, city, tunnelD } from './city'
import { PARK, PARK_TOP, PARK_TUNNEL } from './parkhaus'
import { buildSchool } from './schoolMesh'
import { outlandJobs } from './outlandMesh'
import { Stages } from './gfx/stages'
import { baked, setShadow } from './gfx/meshKit'
import { cityLift, groundGrid, walkSlab } from './gfx/lift'
import { makeVisibility, type Visibility } from './gfx/visible'
import { makeTiler, type Tiler } from './gfx/tiles'
import { makeFarCull, type FarCull } from './gfx/farCull'
import { buildSky } from './gfx/sky'
import { withSurface } from './gfx/surfaces'
import { crownGeometry, leafMaterial } from './gfx/foliage'
import { QUALITY, type Quality } from './gfx/quality'
import { buildFarm, type FarmView } from './farmMesh'
import { buildAirport } from './airportMesh'
import { makeSkinWalker, makeWalkerModel, skinCanvas } from './walkerMesh'
import type { Outfit } from './humanMesh'
import { makeInteriorViewer } from './interiorMesh'
import { layoutOf } from './interior'
import { RAMPS, STUNT, loopPoint } from './stunt'

type THREE = typeof import('three')

interface Theme { sky: number; fog: number; ground: number; road: number; hill: number; tree: number[]; sun: number; night?: boolean }
const THEMES: Record<string, Theme> = {
  gras: { sky: 0x7ec8ff, fog: 0xbfe3ff, ground: 0x3f8f3a, road: 0x3a3d45, hill: 0x4c7a4a, tree: [0x2f7d32, 0x3f9142, 0x256f2c], sun: 1.25 },
  herbst: { sky: 0xf0b078, fog: 0xf3cfa0, ground: 0x7a8a3a, road: 0x3b3a40, hill: 0x8a6a3a, tree: [0xc8651b, 0xd9922e, 0xa84a1a], sun: 1.1 },
  schnee: { sky: 0xb9d7f2, fog: 0xe2eef8, ground: 0xeaf2f8, road: 0x454a52, hill: 0xc9d8e6, tree: [0x2c5d4a, 0x3a7260, 0x244d3e], sun: 1.15 },
  stadt: { sky: 0x8fb4d8, fog: 0xc4d2e0, ground: 0x6b6f73, road: 0x2f3136, hill: 0x8f98a3, tree: [0x4a8a4a, 0x5c9a58, 0x3d7b3d], sun: 1.1 },
  wueste: { sky: 0xffd9a0, fog: 0xf7dfb8, ground: 0xd9b46b, road: 0x4a4540, hill: 0xb98a4e, tree: [0x6f8f3a, 0x7d9a45, 0x5d7a30], sun: 1.4 },
  nacht: { sky: 0x0b1030, fog: 0x121a45, ground: 0x182338, road: 0x22252d, hill: 0x1b2748, tree: [0x1a3a40, 0x1d4a4f, 0x15343a], sun: 0.35, night: true },
}

function stripeTex(THREE: THREE, a: string, b: string, n = 2): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 8 * n; c.height = 64
  const g = c.getContext('2d')!
  g.fillStyle = a; g.fillRect(0, 0, c.width, 32); g.fillStyle = b; g.fillRect(0, 32, c.width, 32)
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace
  return t
}

function roadTex(THREE: THREE, base: number): T.CanvasTexture {
  const c = document.createElement('canvas'); c.width = 256; c.height = 256
  const g = c.getContext('2d')!
  g.fillStyle = '#' + base.toString(16).padStart(6, '0'); g.fillRect(0, 0, 256, 256)
  for (let i = 0; i < 1400; i++) { g.fillStyle = `rgba(${Math.random() < 0.5 ? '255,255,255' : '0,0,0'},${Math.random() * 0.07})`; g.fillRect(Math.random() * 256, Math.random() * 256, 2, 2) }
  g.fillStyle = '#e9edf5'
  g.fillRect(6, 0, 5, 256); g.fillRect(245, 0, 5, 256)             // Randlinien
  for (let y = 0; y < 256; y += 64) g.fillRect(125, y, 6, 32)        // gestrichelte Mittellinie
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 8
  return t
}

/** Band entlang der Strecke zwischen zwei seitlichen Versätzen (lat0 → lat1) in Höhe y; v-Wiederholung pro `tile` Meter. */
/** Band entlang der Strecke. Die Versätze sind für die Grundbreite gedacht: Werte bis zur halben Breite wachsen mit der Kurvenbreite mit, Werte weiter außen
 *  rücken um denselben Betrag nach außen. Auf der Innenseite einer engen Kurve wird der Versatz begrenzt, damit sich das Band nie überschlägt.
 *  `gravel`: Außenband des Schotterfelds (Versatz 0 = Außenkante der Fahrbahn+Randstein, 1 = Leitplanke), nur dort sichtbar, wo es Schotter gibt. */
function ribbon(THREE: THREE, t: Track, lat0: number, lat1: number, y: number, tile: number, y1 = y, gravel = false): T.BufferGeometry {
  const n = t.n
  const half = t.def.width / 2
  const pos: number[] = [], uv: number[] = [], idx: number[] = []
  const off = (k: number, l: number) => {
    if (gravel) return 0
    const a = Math.abs(l)
    let v = a <= half + 1e-6 ? l * (t.hw[k] / half) : Math.sign(l) * (t.hw[k] + (a - half))
    const kk = t.k[k]
    if (kk * v > 0 && Math.abs(kk) > 1e-5) { const lim = 0.88 / Math.abs(kk); if (Math.abs(v) > lim) v = Math.sign(v) * lim }
    return v
  }
  for (let i = 0; i <= n; i++) {
    const k = i % n
    const nx = -t.tz[k], nz = t.tx[k]
    let a0 = off(k, lat0), a1 = off(k, lat1)
    if (gravel) { const sg = t.gs[k], g = t.gr[k]; a0 = sg * (t.hw[k] + 1.6); a1 = sg * (t.hw[k] + 4.5 + g); if (g <= 0) a1 = a0 }
    pos.push(t.x[k] + nx * a0, y, t.z[k] + nz * a0, t.x[k] + nx * a1, y1, t.z[k] + nz * a1)
    const v = (i * (t.length / n)) / tile
    uv.push(0, v, 1, v)
    if (i < n) { const a = i * 2; idx.push(a, a + 2, a + 1, a + 1, a + 2, a + 3) }
  }
  const g = new THREE.BufferGeometry()
  g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  g.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2))
  g.setIndex(idx)
  g.computeVertexNormals()
  return g
}

export interface RaceScene {
  scene: T.Scene
  sun: T.DirectionalLight
  theme: Theme
  /** Auto-Modell (Blickrichtung +z). */
  makeCar: (kind: string, color: string, name: string, isMe: boolean) => T.Group
  /** Himmelskugel (wird im Weltall ausgeblendet) */
  sky: T.Mesh
  /** Pro Bild: Sonne und Schatten auf den Blickpunkt ausrichten, Wolken ziehen lassen, Spiegelungen bei Tag-/Nachtwechsel erneuern */
  frame: (r: T.WebGLRenderer, x: number, y: number, z: number, sec: number, fov?: number) => void
  /** Grafikstufe einstellen (Schatten, Auflösung) */
  setQuality: (r: T.WebGLRenderer, q: Quality) => void
  /** Schatten für ein neu gebautes Teil einschalten */
  shadow: (o: T.Object3D) => void
  /** Himmel, Boden und Berge: wandert jedes Bild mit der Kamera mit (große Strecken). */
  follow: T.Group
  /** Aufbau fortsetzen (höchstens etwa `ms`); true, wenn etwas gebaut wurde */
  grow: (ms: number) => boolean
  /** nur Sichtbares zeichnen (Stadt) */
  vis?: Visibility
  /** Nur beim Übungsfeld: Boden-Markierungen an der Kamera ausrichten (damit der Asphalt „festsitzt“). */
  focus?: (x: number, z: number) => void
  /** Schaden (0–100), Driftwinkel und Zeit sichtbar machen: dunkler, verbeult, Rauch, Reifenqualm. */
  damageCar: (g: T.Group, dmg: number, slip: number, v: number, time: number) => void
  /** Blaulicht aufs Dach setzen (Polizei). */
  addSiren: (g: T.Group) => void
  /** Blaulicht blinken lassen (Zeit in ms). */
  tickSiren: (g: T.Group, ms: number) => void
  /** Spielfigur zu Fuß (Hemdfarbe). */
  /** `skin`: Minecraft-Skin als PNG-Daten-URL (optional, kommt asynchron an: dann wird das Modell im Group ausgetauscht) */
  makeWalker: (shirt: string, pants?: string, name?: string, skin?: string, outfit?: Outfit, seed?: number) => T.Group
  /** Innenraum des Hauses zeigen, in dem die Figur steht (null = keins). */
  /** zerschlägt Glasscheiben der Bank im Umkreis r um (x,z); liefert die Anzahl */
  smashGlass: (x: number, z: number, r: number, y?: number) => number
  showInterior: (b: { x: number; z: number; w: number; d: number; h: number; c: number } | null) => void
  /** Tag/Nacht stufenlos (0 = Tag, 1 = Nacht), nur Stadt */
  setNight: (n: number) => void
  /** Scheinwerfer-Lichtkegel (nur Stadt) */
  headlights?: Headlights
  /** Schnee (nur Stadt): Decke 0–1, Schneefall 0–1, Flocken zeigen */
  /** Martinshof mit laufenden Tieren (nur Stadt) */
  farm?: FarmView
  /** Flughafen am Kartenrand (nur Stadt) */
  airport?: { dispose: () => void }
  snow?: Snow
  /** Innenraum des aktuellen Hauses neu aufbauen (z. B. nach Wandfarbe) */
  refreshInterior: () => void
  /** Tresortür der Bank öffnen/schließen */
  setVault: (open: boolean) => void
  /** Läden, Bank und Juwelier: Beute, Tresor, Bohrer */
  shops?: ShopFx
  /** Rest der Welt, der nach dem Start stückweise dazukommt */
  stages: Stages
  /** See: Wellen bewegen (Zeit in ms), nur Stadt */
  tickLake: (ms: number) => void
  /** Garten und Balkone eines Hauses aus-/einblenden */
  decorHide: (b: Bld, on: boolean) => void
  /** Haus-Außenhülle (Mauern, Fenster, Dachrand) dauerhaft ausblenden: ersetzt durch eigenes Modell (Villa) */
  hideBuilding: (b: Bld, on: boolean) => void
}

/** Sichtweite in der Stadt (m) */
export const CITY_FOG = 5200
export function buildScene(THREE: THREE, t: Track): RaceScene {
  const th = THEMES[t.def.theme] ?? THEMES.gras
  const scene = new THREE.Scene()
  scene.background = new THREE.Color(th.sky)
  scene.fog = new THREE.Fog(th.fog, t.def.mode === 'city' ? 500 : 200, t.def.mode === 'city' ? CITY_FOG : 1100)
  const follow = new THREE.Group()
  scene.add(follow)
  const isCity = t.def.mode === 'city'
  const hemi = new THREE.HemisphereLight(0xcfe0f2, th.ground, 0.55)
  scene.add(hemi)
  const sun = new THREE.DirectionalLight(0xfff0d8, 3.1)
  scene.add(sun, sun.target)
  // Himmel mit Sonne, Wolken und Sternen; daraus kommen auch die Spiegelungen auf Lack, Glas und Wasser
  const sky = buildSky(THREE, 900)
  follow.add(sky.mesh)

  const ground = new THREE.Mesh(new THREE.PlaneGeometry(9000, 9000), new THREE.MeshStandardMaterial({ color: th.ground, roughness: 1 }))
  ground.rotation.x = -Math.PI / 2; ground.position.y = -0.05
  follow.add(ground)

  // Straße, Randsteine, Leitplanken
  const half = t.def.width / 2
  const mode = t.def.mode
  const mark = scene.children.length
  let focus: RaceScene['focus']
  if (mode === 'free') {
    // Endloses Übungsfeld: riesige Asphaltfläche mit Übungskreisen, folgt der Kamera, Markierungen bleiben an der Welt
    const TILE = 120, px = 512
    const cvs = document.createElement('canvas'); cvs.width = cvs.height = px
    const g = cvs.getContext('2d')!
    g.fillStyle = '#3a3d45'; g.fillRect(0, 0, px, px)
    for (let i = 0; i < 1800; i++) { g.fillStyle = `rgba(${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},${i % 2 ? 255 : 0},0.04)`; g.fillRect(Math.random() * px, Math.random() * px, 2, 2) }
    g.strokeStyle = 'rgba(248,250,252,0.85)'; g.lineWidth = 3
    g.beginPath(); g.arc(px / 2, px / 2, 128, 0, Math.PI * 2); g.stroke()
    g.beginPath(); g.arc(px / 2, px / 2, 64, 0, Math.PI * 2); g.stroke()
    g.fillStyle = '#facc15'; g.beginPath(); g.arc(px / 2, px / 2, 8, 0, Math.PI * 2); g.fill()
    g.strokeStyle = 'rgba(248,250,252,0.35)'; g.lineWidth = 2; g.strokeRect(1, 1, px - 2, px - 2)
    const ft = new THREE.CanvasTexture(cvs); ft.colorSpace = THREE.SRGBColorSpace
    ft.wrapS = ft.wrapT = THREE.RepeatWrapping; ft.repeat.set(9000 / TILE, 9000 / TILE); ft.anisotropy = 8
    ground.material = new THREE.MeshStandardMaterial({ map: ft, roughness: 0.95 })
    focus = (x, z) => { const f = (v: number) => v - Math.floor(v); ft.offset.set(f((x - 4500) / TILE), f((-z - 4500) / TILE)) }
  }
  const tex = roadTex(THREE, th.road)
  const rt = tex.clone(); rt.needsUpdate = true
  const road = new THREE.Mesh(ribbon(THREE, t, -half, half, 0.02, 24), new THREE.MeshStandardMaterial({ map: rt, roughness: 0.92, side: THREE.DoubleSide }))
  scene.add(road)
  // Schotterfeld (außen in manchen Kurven)
  if (!mode && t.gr.some((g) => g > 0)) {
    const gc = document.createElement('canvas'); gc.width = gc.height = 128
    const gg = gc.getContext('2d')!
    gg.fillStyle = th.night ? '#7c6f58' : '#c9b48a'; gg.fillRect(0, 0, 128, 128)
    for (let i = 0; i < 900; i++) { gg.fillStyle = `rgba(${i % 2 ? 255 : 60},${i % 2 ? 245 : 50},${i % 2 ? 220 : 30},0.35)`; gg.fillRect(Math.random() * 128, Math.random() * 128, 2, 2) }
    const gt = new THREE.CanvasTexture(gc); gt.colorSpace = THREE.SRGBColorSpace; gt.wrapS = gt.wrapT = THREE.RepeatWrapping
    const gm = new THREE.Mesh(ribbon(THREE, t, 0, 0, 0.035, 14, 0.035, true), new THREE.MeshStandardMaterial({ map: gt, roughness: 1, side: THREE.DoubleSide }))
    scene.add(gm)
  }
  const curbTex = stripeTex(THREE, '#e11d48', '#f8fafc')
  for (const sgn of (mode === 'disc' ? [] : [-1, 1]) as Array<-1 | 1>) {
    const a = sgn * half, b = sgn * (half + 1.6)
    scene.add(new THREE.Mesh(ribbon(THREE, t, Math.min(a, b), Math.max(a, b), 0.05, 2.4), new THREE.MeshStandardMaterial({ map: curbTex, roughness: 0.8, side: THREE.DoubleSide })))
    const gA = sgn * (half + 4.5)
    scene.add(new THREE.Mesh(ribbon(THREE, t, gA, gA, 0, 6, 1.1), new THREE.MeshStandardMaterial({ color: th.night ? 0x4a5a8a : 0xb8c2cc, roughness: 0.5, metalness: 0.4, side: THREE.DoubleSide })))
    // Randstreifen neben der Leitplanke
    const shoulder = sgn * (half + 1.6)
    scene.add(new THREE.Mesh(ribbon(THREE, t, Math.min(shoulder, sgn * (half + 4.5)), Math.max(shoulder, sgn * (half + 4.5)), 0.01, 40), new THREE.MeshStandardMaterial({ color: new THREE.Color(th.ground).multiplyScalar(0.85), roughness: 1, side: THREE.DoubleSide })))
  }

  // Startlinie (Schachbrett) und Torbogen
  const cv = document.createElement('canvas'); cv.width = 128; cv.height = 32
  const cg = cv.getContext('2d')!
  for (let y = 0; y < 4; y++) for (let x = 0; x < 16; x++) { cg.fillStyle = (x + y) % 2 ? '#0b0b0b' : '#f8fafc'; cg.fillRect(x * 8, y * 8, 8, 8) }
  const ct = new THREE.CanvasTexture(cv); ct.colorSpace = THREE.SRGBColorSpace
  const line = new THREE.Mesh(new THREE.PlaneGeometry(t.def.width, 4), new THREE.MeshBasicMaterial({ map: ct }))
  line.position.set(t.x[0], 0.06, t.z[0])
  line.rotation.order = 'YXZ'
  line.rotation.set(-Math.PI / 2, Math.atan2(t.tx[0], t.tz[0]), 0)
  scene.add(line)
  const gate = new THREE.Group()
  const poleM = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  for (const sgn of [-1, 1]) { const p = new THREE.Mesh(new THREE.BoxGeometry(1.2, 9, 1.2), poleM); p.position.set(sgn * (half + 2.5), 4.5, 0); gate.add(p) }
  const bar = new THREE.Mesh(new THREE.BoxGeometry(t.def.width + 7, 2.6, 1.2), new THREE.MeshBasicMaterial({ map: ct }))
  bar.position.set(0, 9, 0); gate.add(bar)
  gate.position.set(t.x[0], 0, t.z[0])
  gate.rotation.y = Math.atan2(t.tx[0], t.tz[0])
  if (mode !== 'disc') scene.add(gate)
  if (mode === 'disc') {
    // Kreisfläche: weiße Randlinie außen und eine dünne Linie auf der Ideallinie (kein Rand, keine Barriere)
    const edge = new THREE.Mesh(new THREE.RingGeometry(half - 4.5, half - 3.5, 160), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide }))
    edge.rotation.x = -Math.PI / 2; edge.position.set(0, 0.04, 0); scene.add(edge)
    const mid = new THREE.Mesh(new THREE.RingGeometry(149.6, 150.4, 160), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.55, side: THREE.DoubleSide }))
    mid.rotation.x = -Math.PI / 2; mid.position.set(0, 0.04, 0); scene.add(mid)
  }

  // Kurvenschilder: Pfeile außen in engen Kurven (zeigen die Kurvenrichtung schon von Weitem)
  const arrowCv = document.createElement('canvas'); arrowCv.width = 128; arrowCv.height = 128
  const ag = arrowCv.getContext('2d')!
  ag.fillStyle = '#facc15'; ag.fillRect(0, 0, 128, 128); ag.fillStyle = '#111'; ag.fillRect(8, 8, 112, 112); ag.fillStyle = '#facc15'
  ag.beginPath(); ag.moveTo(34, 24); ag.lineTo(94, 64); ag.lineTo(34, 104); ag.lineTo(52, 64); ag.closePath(); ag.fill()
  const arrowTex = new THREE.CanvasTexture(arrowCv); arrowTex.colorSpace = THREE.SRGBColorSpace
  const signGeo = new THREE.PlaneGeometry(4, 4)
  const signMat = new THREE.MeshBasicMaterial({ map: arrowTex, side: THREE.DoubleSide, fog: true })
  const signMatL = signMat.clone(); const tl = arrowTex.clone(); tl.repeat.x = -1; tl.offset.x = 1; tl.needsUpdate = true; signMatL.map = tl
  const step = Math.max(1, Math.round(10 / (t.length / t.n)))
  for (let i = 0; i < t.n; i += step) {
    const kk = t.k[i]
    if (Math.abs(kk) < 0.0075) continue
    const outer = kk > 0 ? -1 : 1   // Rechtskurve → außen = links
    const nx = -t.tz[i], nz = t.tx[i]
    const lat = outer * (t.hw[i] + (t.gs[i] === outer ? t.gr[i] : 0) + 7)
    const s = new THREE.Mesh(signGeo, kk > 0 ? signMat : signMatL)
    s.position.set(t.x[i] + nx * lat, 3.6, t.z[i] + nz * lat)
    s.lookAt(s.position.x - t.tx[i] * 20, 3.6, s.position.z - t.tz[i] * 20)
    scene.add(s)
    const post = new THREE.Mesh(new THREE.CylinderGeometry(0.15, 0.15, 3.6, 6), new THREE.MeshStandardMaterial({ color: 0x555b66 }))
    post.position.set(s.position.x, 1.8, s.position.z)
    scene.add(post)
  }

  // Landschaft: Bäume/Felsen/Häuser abseits der Strecke, Berge am Horizont
  const rnd = (() => { let a = 1234 + t.def.id * 977; return () => { a = (a * 1664525 + 1013904223) >>> 0; return a / 4294967296 } })()
  const trunk = new THREE.MeshStandardMaterial({ color: 0x6b4a2b, roughness: 1 })
  const coneGeo = new THREE.ConeGeometry(3.2, 9, 7), trunkGeo = new THREE.CylinderGeometry(0.5, 0.7, 3, 6)
  const rockGeo = new THREE.DodecahedronGeometry(3, 0), rockMat = new THREE.MeshStandardMaterial({ color: th.hill, roughness: 1, flatShading: true })
  const houseGeo = new RoundedBoxGeometry(12, 14, 12, 2, 0.6)
  const cityMats = [0x9aa5b4, 0xb7a58f, 0x8896ab].map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85 }))
  // Bäume, Felsen, Häuser entlang der Strecke (als Instanzen: wenige Zeichenaufrufe, auch bei 15 km)
  // Abstand zu JEDEM Streckenpunkt (nicht nur in der Nähe von i): sonst stehen Häuser/Bäume auf Streckenteilen, die an anderer Stelle vorbeilaufen
  const nearRoad = roadProximity(t)
  const spacing = Math.max(14, t.length / 700)
  const slots: Array<{ x: number; z: number; i: number }> = []
  for (let s0 = 0; s0 < t.length; s0 += spacing) {
    const i = Math.min(t.n - 1, Math.floor((s0 / t.length) * t.n))
    const side = rnd() < 0.5 ? -1 : 1
    const lat = side * (half + 14 + rnd() * (t.def.theme === 'stadt' ? 70 : 150))
    const x = t.x[i] - t.tz[i] * lat, z = t.z[i] + t.tx[i] * lat
    if (nearRoad(x, z, half + 14 + (t.def.theme === 'stadt' ? 30 : 16))) continue
    slots.push({ x, z, i })
  }
  const dummy = new THREE.Object3D()
  const place = (mesh: T.InstancedMesh, k: number, x: number, y: number, z: number, sx: number, sy: number, sz: number, ry: number) => {
    dummy.position.set(x, y, z); dummy.scale.set(sx, sy, sz); dummy.rotation.set(0, ry, 0); dummy.updateMatrix(); mesh.setMatrixAt(k, dummy.matrix)
  }
  const trees: typeof slots = [], rocks: typeof slots = [], houses: typeof slots = []
  for (const sl of slots) {
    if (t.def.theme === 'stadt') houses.push(sl)
    else if (t.def.theme === 'wueste' && rnd() < 0.5) rocks.push(sl)
    else trees.push(sl)
  }
  if (trees.length) {
    const cones = new THREE.InstancedMesh(coneGeo, new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.9 }), trees.length)
    const trunks = new THREE.InstancedMesh(trunkGeo, trunk, trees.length)
    trees.forEach((tr, k) => {
      const s3 = 0.7 + rnd() * 0.9
      place(cones, k, tr.x, 7.5 * s3, tr.z, s3, s3, s3, 0); place(trunks, k, tr.x, 1.5 * s3, tr.z, s3, s3, s3, 0)
      cones.setColorAt(k, new THREE.Color(th.tree[Math.floor(rnd() * th.tree.length)]))
    })
    scene.add(cones, trunks)
  }
  if (rocks.length) {
    const im = new THREE.InstancedMesh(rockGeo, rockMat, rocks.length)
    rocks.forEach((r, k) => { const s2 = 0.6 + rnd() * 2; place(im, k, r.x, s2, r.z, s2, s2 * (0.7 + rnd()), s2, rnd() * 6) })
    scene.add(im)
  }
  if (houses.length) {
    const im = new THREE.InstancedMesh(houseGeo, cityMats[0], houses.length)
    houses.forEach((h, k) => { const s2 = 0.8 + rnd() * 1.6; place(im, k, h.x, 7 * s2, h.z, 1, s2, 1, Math.atan2(t.tx[h.i], t.tz[h.i])); im.setColorAt(k, new THREE.Color(cityMats[Math.floor(rnd() * 3)].color)) })
    scene.add(im)
  }
  const hillMat = new THREE.MeshStandardMaterial({ color: th.hill, roughness: 1, flatShading: true })
  if (!isCity) for (let i = 0; i < 26; i++) {
    const a = (i / 26) * Math.PI * 2 + rnd() * 0.2, d = 620 + rnd() * 160
    const h = 90 + rnd() * 160
    const m = new THREE.Mesh(new THREE.ConeGeometry(120 + rnd() * 90, h, 7), hillMat)
    m.position.set(Math.cos(a) * d, h / 2 - 4, Math.sin(a) * d)
    follow.add(m)
  }
  if (th.night) {
    // Leuchtstreifen am Rand
    const glowGeo = new THREE.BoxGeometry(0.5, 0.5, 1.8)
    const cnt = Math.ceil(t.n / 3) * 2
    const gl = new THREE.InstancedMesh(glowGeo, new THREE.MeshBasicMaterial({ color: 0x38f8ff }), cnt)
    let q = 0
    for (let i = 0; i < t.n; i += 3) for (const sgn of [-1, 1]) {
      place(gl, q++, t.x[i] - t.tz[i] * sgn * (half + 1.9), 0.4, t.z[i] + t.tx[i] * sgn * (half + 1.9), 1, 1, 1, Math.atan2(t.tx[i], t.tz[i]))
    }
    gl.count = q
    scene.add(gl)
  }

  // Übungsfeld: keine Strecke, keine Szenerie – nur der endlose Asphalt
  if (mode === 'free' || mode === 'fill' || mode === 'city' || mode === 'stunt') while (scene.children.length > mark) scene.remove(scene.children[mark])
  if (mode === 'stunt') buildStunt(THREE, scene, ground)
  let showInterior: RaceScene['showInterior'] = () => {}
  let smashGlass: RaceScene['smashGlass'] = () => 0
  let setVault: RaceScene['setVault'] = () => {}
  let cityNight: (n: number) => void = () => undefined
  let tickLake: (ms: number) => void = () => undefined
  let decorHide: (b: Bld, on: boolean) => void = () => undefined
  let hideBuilding: (b: Bld, on: boolean) => void = () => undefined
  let refreshInterior: () => void = () => undefined
  let shops: ShopFx | undefined
  const stages = new Stages()
  if (mode === 'city') ({ showInterior, setVault, shops, smashGlass, setNight: cityNight, refreshInterior, tickLake, decorHide, hideBuilding } = buildCity(THREE, scene, ground, !!th.night, stages))
  if (mode === 'fill') {
    // ausgefüllte Fläche: Asphalt im Vieleck, weiße Randlinie, keine Barriere
    const P = t.def.pts
    const shape = new THREE.Shape(P.map(([px, pz]) => new THREE.Vector2(px, -pz)))
    const fl = new THREE.Mesh(new THREE.ShapeGeometry(shape), new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.92, side: THREE.DoubleSide }))
    fl.rotation.x = -Math.PI / 2; fl.position.y = 0.03; scene.add(fl)
    const ln = new THREE.LineLoop(new THREE.BufferGeometry().setFromPoints(P.map(([px, pz]) => new THREE.Vector3(px, 0.06, pz))), new THREE.LineBasicMaterial({ color: 0xf8fafc }))
    scene.add(ln)
  }
  const makeCar = (kind: string, color: string, name: string, isMe: boolean) => { const g = buildCar(THREE, kind, color, name, isMe); setShadow(g); return g }
  // Tag-Nacht-Übergang: Himmel, Nebel, Licht, Boden, Fenster
  let tiler: Tiler | null = null, farCull: FarCull | null = null
  let shadowN = 0
  let nightN = 0, envN = -1, cloud = 0.45
  let env: T.WebGLRenderTarget | null = null, pm: T.PMREMGenerator | null = null
  const cDay = new THREE.Color(th.ground), cNight = new THREE.Color(THEMES.nacht.ground)
  const setNight = (n: number) => {
    nightN = Math.max(0, Math.min(1, n))
    sky.update(nightN, 0, cloud)
    ;(scene.background as T.Color).copy(sky.horizon); (scene.fog as T.Fog).color.copy(sky.horizon)
    hemi.intensity = 0.3 + 0.5 * nightN; hemi.color.set(0xcfe0f2).lerp(new THREE.Color(0x5a6fae), nightN)
    sun.color.set(0xfff0d8).lerp(new THREE.Color(0x93a9e8), nightN); sun.intensity = 3.1 - 2.2 * nightN
    if (!isCity) (ground.material as T.MeshStandardMaterial).color.copy(cDay).lerp(cNight, nightN)
    cityNight(nightN)
  }
  if (th.night) setNight(1)
  let cfg = QUALITY.mittel, shadowOn: boolean | null = null
  const setQuality: RaceScene['setQuality'] = (r, q) => {
    cfg = QUALITY[q]
    r.shadowMap.enabled = cfg.shadow > 0; r.shadowMap.type = THREE.PCFSoftShadowMap
    sun.castShadow = cfg.shadow > 0
    if (cfg.shadow > 0) {
      const c = sun.shadow.camera, R = cfg.shadowR
      c.left = c.bottom = -R; c.right = c.top = R; c.near = 20; c.far = 620; c.updateProjectionMatrix()
      sun.shadow.mapSize.set(cfg.shadow, cfg.shadow); sun.shadow.bias = -0.0004; sun.shadow.normalBias = 0.06; sun.shadow.map?.dispose(); sun.shadow.map = null
    }
    if (shadowOn !== cfg.shadow > 0) scene.traverse((o) => { const m = (o as T.Mesh).material; if (m) for (const q2 of Array.isArray(m) ? m : [m]) q2.needsUpdate = true })
    shadowOn = cfg.shadow > 0
  }
  const frame: RaceScene['frame'] = (r, x, y, z, sec, fov = 66) => {
    // Schatten nur jedes zweite (mittel: dritte) Bild neu zeichnen
    if (isCity) { r.shadowMap.autoUpdate = false; if (++shadowN % (cfg.shadow >= 2048 ? 2 : cfg.shadow > 512 ? 3 : 5) === 0) r.shadowMap.needsUpdate = true }
    sky.update(nightN, sec, cloud)
    // auf Schattenpixel einrasten, sonst flimmern die Kanten beim Fahren
    const g = cfg.shadow > 0 ? (2 * cfg.shadowR) / cfg.shadow * 8 : 1, sx = Math.round(x / g) * g, sz = Math.round(z / g) * g, sy = Math.round(y / 4) * 4
    tiler?.tick(sx, sz, y < 12 && fov > 50 ? 0.6 : 1); farCull?.tick(sx, sy, sz, fov)
    const ly = sy + (isCity ? cityLift(sx, sz, sy) : 0); sun.position.set(sx + sky.sunDir.x * 300, ly + sky.sunDir.y * 300, sz + sky.sunDir.z * 300); sun.target.position.set(sx, ly, sz); sun.target.updateMatrixWorld()
    if (envN < 0 || Math.abs(nightN - envN) > 0.14) {
      envN = nightN; pm ??= new THREE.PMREMGenerator(r)
      const s2 = sky.envScene(), rt = pm.fromScene(s2, 0.01); env?.dispose(); env = rt; scene.environment = rt.texture; scene.environmentIntensity = 0.62
    }
  }
  const extra: Pick<RaceScene, 'headlights' | 'snow' | 'farm' | 'airport'> = isCity ? { headlights: buildHeadlights(THREE, scene), snow: buildSnow(THREE, scene, follow) } : {}
  if (mode === 'city') stages.add(() => { buildSchool(THREE, scene, !!th.night) }, () => { out.farm = buildFarm(THREE, scene) }, () => { out.airport = buildAirport(THREE, scene) })
  if (isCity) for (const o of scene.children) if (o !== follow) dress(THREE, o)
  // Fenster, Zäune, Balkone, Büsche: in Kacheln, damit nur das Sichtbare gezeichnet wird. Kleinteile verschwinden in der Ferne und werfen keinen Schatten.
  if (isCity) farCull = makeFarCull(THREE, scene.children.filter((o) => o !== follow && o !== sky.mesh))
  const tileUp = (l: T.Object3D[]) => { for (const o of l as T.InstancedMesh[]) if (o.isInstancedMesh && o.count > 900 && !o.userData.noTile) { const box = o.geometry.type === 'BoxGeometry'; tiler!.add(o, (o.userData.near as number | undefined) ?? (box && o.userData.fine ? 520 : 1700), o.castShadow && !o.userData.fine) } }
  if (isCity) { tiler = makeTiler(THREE, scene, 120); tileUp([...scene.children]) }
  const lit = <G extends T.Object3D>(o: G): G => { setShadow(o); return o }
  const vis = isCity ? makeVisibility(THREE, scene, city().buildings.filter((b) => !b.hid && b.kind !== 'bank' && b.lo === undefined && b.w > 6 && b.d > 6 && b.h > 4), new Set<T.Object3D>([follow, sun, sun.target])) : undefined
  const flatNoCast = (l: T.Object3D[]) => { for (const o of l) { const m = o as T.Mesh; if (m.isMesh && !(m as unknown as T.InstancedMesh).isInstancedMesh && m.castShadow) { m.geometry.computeBoundingBox(); const b = m.geometry.boundingBox!; if (m.userData.noCast || m === ground || (b.max.y - b.min.y < 0.12 && m.position.y < 0.5)) m.castShadow = false } } }
  if (isCity) flatNoCast(scene.children)
  if (vis) { scene.matrixWorldAutoUpdate = false; vis.rebuild() }
  /** Neue Teile aus einem Aufbauschritt genauso behandeln wie die ersten */
  const grow = (ms: number): boolean => {
    const before = new Set(scene.children); if (!stages.step(ms)) return false
    const add = scene.children.filter((o) => !before.has(o)); for (const o of add) dress(THREE, o)
    if (add.length) { farCull?.add(add.filter((o) => !(o as T.Light).isLight)); tileUp(add); flatNoCast(add); vis?.rebuild() }
    if (stages.done) cityNight(nightN)
    return true
  }
  const out: RaceScene = { grow, stages, vis, scene, sun, theme: th, sky: sky.mesh, frame, setQuality, shadow: lit, ...extra, makeCar, follow, focus, damageCar: (g, dmg, slip, v, time) => damageCar(THREE, g, dmg, slip, v, time), addSiren: (g) => addSiren(THREE, g), tickSiren, makeWalker: (shirt, pants, name, skin, outfit, seed) => {
    const g = makeWalkerModel(THREE, shirt, pants, outfit, seed)
    if (name) g.add(nameSprite(THREE, name, 2.35))
    setShadow(g)
    if (skin) {
      const img = new Image()
      // Skin kommt asynchron: das Körpermodell (Kind 0) wird dann ausgetauscht, Haltungs-Daten (Beine/Arme) übernommen
      img.onload = () => {
        const c = skinCanvas(img, img.naturalWidth, img.naturalHeight); if (!c) return
        const sg = makeSkinWalker(THREE, c), si = sg.children[0]
        sg.remove(si); g.remove(g.children[0]); g.add(si); g.children.splice(g.children.indexOf(si), 1); g.children.unshift(si)
        for (const k of ['human', 'kneeL', 'kneeR', 'elbowL', 'elbowR', 'space']) g.userData[k] = undefined
        Object.assign(g.userData, sg.userData); setShadow(g)
        // Der Körper wurde ausgetauscht: Anzug, Weste, Helm, Stock und Waffe hingen am alten Körper und werden neu angelegt
        g.userData.suit = undefined; g.userData.gr = 0; g.userData.bt = undefined; g.userData.gunBit = 0; g.userData.gunMesh = undefined; g.userData.skinned = true
      }
      img.src = skin
    }
    return g
  }, showInterior, setVault, shops, smashGlass, setNight, refreshInterior, tickLake, decorHide, hideBuilding }
  return out
}

/** Letzter Schliff für die gebaute Welt: einfarbige matte Flächen bekommen ein passendes Oberflächenmuster (Rasen, Putz, Beton), grelle Farben werden natürlicher, Schatten werden eingeschaltet. */
function dress(THREE: THREE, root: T.Object3D): void {
  const hsl = { h: 0, s: 0, l: 0 }, GRASS = new THREE.Color()
  root.traverse((o) => {
    const m = o as T.Mesh; if (!m.isMesh) return
    if (!m.userData.keepShadow) { const mt0 = (Array.isArray(m.material) ? m.material[0] : m.material) as T.Material, solid = !mt0.transparent && mt0.type !== 'MeshBasicMaterial'; if (m.castShadow === false) m.castShadow = solid && !m.userData.noCast; m.receiveShadow = solid }
    for (const mt of (Array.isArray(m.material) ? m.material : [m.material]) as T.MeshStandardMaterial[]) {
      if (mt.type !== 'MeshStandardMaterial' || mt.userData.shared || mt.userData.dressed) continue
      mt.userData.dressed = true
      const c = mt.color; c.getHSL(hsl)
      const green = hsl.h > 0.2 && hsl.h < 0.42 && hsl.s > 0.18
      if (!mt.vertexColors && !mt.map && mt.metalness < 0.5) c.setHSL(hsl.h, hsl.s * (hsl.s > 0.5 ? 0.62 : 0.8), hsl.l * (hsl.l > 0.75 ? 0.86 : 0.92))
      if (mt.map || mt.transparent || mt.metalness >= 0.35 || mt.roughness < 0.6) continue
      if (green && mt.roughness > 0.6 && !mt.vertexColors) c.lerp(GRASS.set(0x4d6230), 0.72)
      if (green && mt.roughness > 0.6) withSurface(THREE, mt, 'grass', { bump: 0.04, macro: 0.5, tint: 0.7, snow: true })
      else withSurface(THREE, mt, mt.vertexColors || hsl.s > 0.25 ? 'plaster' : 'concrete', { bump: 0.012, tint: 0.4, macro: 0.3 })
      mt.needsUpdate = true
    }
  })
}

interface Body { swat?: boolean; amb?: boolean; fire?: boolean; len: number; wid: number; hgt: number; cabLen: number; cabH: number; cabZ: number; wheelR: number; spoiler?: boolean; bed?: boolean; open?: boolean; tall?: boolean; cage?: boolean; scoop?: boolean; formula?: boolean; track?: number; wheelW?: number; stripe?: boolean }
const BODIES: Record<string, Body> = {
  kleinwagen: { len: 3.9, wid: 1.8, hgt: 0.75, cabLen: 2.1, cabH: 0.7, cabZ: -0.1, wheelR: 0.36 },
  limousine: { len: 4.8, wid: 1.9, hgt: 0.72, cabLen: 2.5, cabH: 0.62, cabZ: -0.2, wheelR: 0.38 },
  kombi: { len: 4.8, wid: 1.9, hgt: 0.78, cabLen: 3.2, cabH: 0.7, cabZ: -0.45, wheelR: 0.38 },
  suv: { len: 4.7, wid: 2.0, hgt: 0.95, cabLen: 3.0, cabH: 0.78, cabZ: -0.35, wheelR: 0.5, tall: true },
  pickup: { len: 5.3, wid: 2.0, hgt: 0.95, cabLen: 1.9, cabH: 0.75, cabZ: 0.7, wheelR: 0.5, bed: true },
  cabrio: { len: 4.3, wid: 1.85, hgt: 0.65, cabLen: 1.4, cabH: 0.4, cabZ: 0.1, wheelR: 0.38, open: true },
  sportwagen: { len: 4.5, wid: 1.95, hgt: 0.55, cabLen: 1.9, cabH: 0.5, cabZ: -0.1, wheelR: 0.37, spoiler: true },
  bus: { len: 6.6, wid: 2.2, hgt: 1.7, cabLen: 6.2, cabH: 0.3, cabZ: 0, wheelR: 0.5, tall: true },
  oldtimer: { len: 4.4, wid: 1.8, hgt: 0.85, cabLen: 1.8, cabH: 0.8, cabZ: -0.2, wheelR: 0.42, tall: true },
  buggy: { len: 3.4, wid: 1.9, hgt: 0.4, cabLen: 1.2, cabH: 0, cabZ: -0.1, wheelR: 0.55, open: true, cage: true },
  monstertruck: { len: 4.8, wid: 2.4, hgt: 1.15, cabLen: 2.1, cabH: 0.85, cabZ: -0.3, wheelR: 1.15, tall: true },
  muscle: { len: 4.9, wid: 1.95, hgt: 0.68, cabLen: 1.9, cabH: 0.5, cabZ: -0.55, wheelR: 0.41, scoop: true, stripe: true },
  rallye: { len: 4.1, wid: 1.85, hgt: 0.82, cabLen: 2.2, cabH: 0.6, cabZ: -0.2, wheelR: 0.41, spoiler: true, scoop: true },
  gt: { len: 4.7, wid: 2.0, hgt: 0.5, cabLen: 1.8, cabH: 0.45, cabZ: -0.1, wheelR: 0.39, spoiler: true, stripe: true },
  hypercar: { len: 4.6, wid: 2.05, hgt: 0.42, cabLen: 1.6, cabH: 0.4, cabZ: 0, wheelR: 0.39, spoiler: true, stripe: true },
  rennwagen: { len: 5.0, wid: 0.9, hgt: 0.42, cabLen: 0.8, cabH: 0.35, cabZ: -0.2, wheelR: 0.42, formula: true, track: 1.85, wheelW: 0.55 },
  roadster: { len: 4.2, wid: 1.85, hgt: 0.5, cabLen: 1.0, cabH: 0.3, cabZ: -0.1, wheelR: 0.37, open: true, stripe: true },
  swat: { len: 6.4, wid: 2.5, hgt: 1.3, cabLen: 3.4, cabH: 0.8, cabZ: 0.5, wheelR: 0.62, tall: true, swat: true },
  firetruck: { len: 9.4, wid: 2.5, hgt: 1.75, cabLen: 2.6, cabH: 0.75, cabZ: 3.0, wheelR: 0.62, tall: true, fire: true },
  ambulance: { len: 6.2, wid: 2.3, hgt: 1.45, cabLen: 3.6, cabH: 0.5, cabZ: -0.5, wheelR: 0.5, tall: true, amb: true },
}

/** SWAT-Panzerwagen: Panzerplatten, Rammbügel, Lichtbalken, Dachgeschütz und große „SWAT“-Schriftzüge (Seiten, Dach, Motorhaube, Heck) */
/** Polizeiblock: Parkplatz mit Parkbuchten, Garage mit Boden und Schild, Schild und Lichtbalken an der Wache, weißes Band um das Dach */
/** Armee-Gelände: Zaun mit Maschendraht und Stacheldraht, Kaserne, Wachtürme, Bunker, Fahrzeughalle, Tanks, Fahne, Tor mit Schranke */
export function armyDecor(THREE: THREE, scene: T.Scene, night: boolean, buildings: Bld[]): void {
  const k = night ? 0.6 : 1
  const A = ARMY, H = A.half
  const col = (c: number, o: { rough?: number; metal?: number } = {}) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(k), roughness: o.rough ?? 0.85, metalness: o.metal ?? 0.05 })
  const bx = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b }
  const cy = (r: number, h: number, m: T.Material, x: number, y: number, z: number, seg = 14) => { const c = new THREE.Mesh(new THREE.CylinderGeometry(r, r, h, seg), m); c.position.set(x, y, z); scene.add(c); return c }
  const asphalt = bx(2 * H - 2, 0.06, 2 * H - 2, col(0x3a3f36, { rough: 0.95 }), A.cx, 0.28, A.cz)
  void asphalt
  for (const v of A.vehicles) {
    if (v.kind !== 'heli') continue
    const ring = new THREE.Mesh(new THREE.RingGeometry(6.2, 7, 28), new THREE.MeshBasicMaterial({ color: 0xf8fafc, side: THREE.DoubleSide })); ring.rotation.x = -Math.PI / 2; ring.position.set(v.x, 0.33, v.z); scene.add(ring)
    const t = swatText(THREE, 5, 5, 'H', '#f8fafc'); t.rotation.x = -Math.PI / 2; t.rotation.z = Math.PI; t.position.set(v.x, 0.34, v.z); scene.add(t)
  }
  // Fahrspuren-Markierung zum Tor
  for (let i = 0; i < 6; i++) bx(0.35, 0.02, 3, new THREE.MeshBasicMaterial({ color: 0xfacc15 }), A.cx, 0.33, A.cz - H + 4 + i * 6)
  // Zaun: Pfosten alle 4 m, Maschendraht (Rautenmuster), drei Stacheldrahtreihen auf Auslegern
  const lat = document.createElement('canvas'); lat.width = 64; lat.height = 64
  const lg = lat.getContext('2d')
  if (lg) { lg.strokeStyle = 'rgba(210,218,226,0.85)'; lg.lineWidth = 3; for (let i = -64; i <= 128; i += 16) { lg.beginPath(); lg.moveTo(i, 0); lg.lineTo(i + 64, 64); lg.stroke(); lg.beginPath(); lg.moveTo(i + 64, 0); lg.lineTo(i, 64); lg.stroke() } }
  const post = col(0x6b7280, { metal: 0.7, rough: 0.4 }), wire = col(0x9ca3af, { metal: 0.8, rough: 0.35 })
  const segs: Array<[number, number, number, number]> = [[A.cx - H, A.cz + H, A.cx + H, A.cz + H], [A.cx - H, A.cz - H, A.cx - H, A.cz + H], [A.cx + H, A.cz - H, A.cx + H, A.cz + H], [A.cx - H, A.cz - H, A.cx - A.gate, A.cz - H], [A.cx + A.gate, A.cz - H, A.cx + H, A.cz - H]]
  for (const [x0, z0, x1, z1] of segs) {
    const len = Math.hypot(x1 - x0, z1 - z0), n = Math.max(1, Math.round(len / 4)), ux = (x1 - x0) / len, uz = (z1 - z0) / len, ang = Math.atan2(ux, uz)
    for (let i = 0; i <= n; i++) {
      const x = x0 + ux * len * i / n, z = z0 + uz * len * i / n
      bx(0.16, 3.2, 0.16, post, x, 1.6, z)
    }
    const tex = new THREE.CanvasTexture(lat); tex.wrapS = tex.wrapT = THREE.RepeatWrapping; tex.repeat.set(len / 2, 1.3)
    const pane = new THREE.Mesh(new THREE.PlaneGeometry(len, 2.8), new THREE.MeshBasicMaterial({ map: tex, transparent: true, side: THREE.DoubleSide, depthWrite: false, color: new THREE.Color(k, k, k) }))
    pane.position.set((x0 + x1) / 2, 1.5, (z0 + z1) / 2); pane.rotation.y = ang - Math.PI / 2; scene.add(pane)
    for (const y of [2.95, 3.12, 3.3]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.05, len), wire); w.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); w.rotation.y = ang; scene.add(w) }
    for (const y of [0.1, 1.5]) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.07, len), post); w.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); w.rotation.y = ang; scene.add(w) }
  }
  // Wachtürme an den Ecken: vier Beine, Kabine mit Fensterband, Dach, Suchscheinwerfer
  for (const sx of [-1, 1]) for (const sz of [-1, 1]) {
    const x = A.cx + sx * H, z = A.cz + sz * H
    for (const [dx, dz] of [[-1.4, -1.4], [1.4, -1.4], [-1.4, 1.4], [1.4, 1.4]]) bx(0.3, 8, 0.3, col(0x4b5563, { metal: 0.5 }), x + dx, 4, z + dz)
    for (const y of [2.5, 5]) { bx(3.2, 0.14, 0.14, post, x, y, z - 1.4); bx(3.2, 0.14, 0.14, post, x, y, z + 1.4) }
    bx(4.2, 0.3, 4.2, col(0x3f4a2f), x, 8.1, z)
    bx(3.8, 1.6, 3.8, col(0x4d5d3a), x, 9, z)
    bx(3.9, 0.7, 3.9, col(0x1e3a5f, { rough: 0.1, metal: 0.6 }), x, 9.2, z)
    bx(4.6, 0.25, 4.6, col(0x2b3320), x, 10, z)
    cy(0.28, 0.5, col(0xe5e7eb, { metal: 0.6 }), x + sx * -1.6, 10.4, z + sz * -1.6)
  }
  // Kaserne: Betonbau mit Fensterbändern, Dachkante, Klimaanlagen, Tür mit Vordach, Schild und Tarnstreifen
  const bk = buildings.find((q) => q.kind === 'army')
  if (bk) {
    const B = A.barracks, hgt = bk.h
    bx(B.w, hgt, B.d, col(0x6b7660), B.x, hgt / 2, B.z)
    bx(B.w + 0.6, 0.6, B.d + 0.6, col(0x2b3320), B.x, hgt + 0.3, B.z)
    for (let i = 0; i < 8; i++) { bx(3.4, 1.4, 0.06, col(0x1e3a5f, { rough: 0.1, metal: 0.6 }), B.x - B.w / 2 + 3.2 + i * 5.7, 6.6, B.z - B.d / 2 - 0.04); bx(3.4, 1.4, 0.06, col(0x1e3a5f, { rough: 0.1, metal: 0.6 }), B.x - B.w / 2 + 3.2 + i * 5.7, 2.9, B.z - B.d / 2 - 0.04) }
    bx(B.w, 0.9, 0.08, col(0x3f4a2f), B.x, 4.7, B.z - B.d / 2 - 0.05)
    for (let i = 0; i < 4; i++) bx(1.8, 0.9, 1.4, col(0x9ca3af, { metal: 0.5 }), B.x - 16 + i * 10, hgt + 1.0, B.z)
    const dr = layoutOf(bk).door
    bx(3.6, 3.2, 0.1, col(0x1f2937), dr.x, 1.6, dr.z - 0.06); bx(5, 0.25, 2.6, col(0x3f4a2f), dr.x, 3.7, dr.z - 1.2)
    for (const dx of [-2.3, 2.3]) bx(0.25, 3.7, 0.25, col(0x3f4a2f), dr.x + dx, 1.85, dr.z - 2.3)
    const sg = swatText(THREE, 10, 1.6, 'KASERNE', '#f8fafc'); sg.rotation.y = Math.PI; sg.position.set(B.x, 8.6, B.z - B.d / 2 - 0.12); scene.add(sg)
  }
  // Bunker (Kommando), Fahrzeughalle mit offenen Seiten, Tanks, Fahnenmast, Flutlicht, Sandsäcke, Kisten
  bx(14, 3.2, 9, col(0x7c8470), A.cx - 34, 1.6, A.cz - 24); bx(14.8, 0.5, 9.8, col(0x4b5563), A.cx - 34, 3.4, A.cz - 24)
  bx(2.4, 2.2, 0.15, col(0x111827), A.cx - 34, 1.1, A.cz - 28.5)
  for (const [dx, dz] of [[-9, 3.8], [9, 3.8], [-9, -3.8], [9, -3.8]]) bx(0.4, 4.6, 0.4, col(0x4b5563, { metal: 0.5 }), A.cx - 26 + dx * 0.0 + (dx > 0 ? 8 : -8), 2.3, A.cz + 8 + dz)
  bx(22, 0.5, 10, col(0x3f4a2f), A.cx - 26, 4.8, A.cz + 8)
  for (let i = 0; i < 4; i++) bx(2, 0.12, 9.6, col(0x2b3320), A.cx - 34 + i * 5.5, 5.12, A.cz + 8)
  for (const [x, z] of [[A.cx + 16, A.cz + 36], [A.cx + 20, A.cz - 30]]) { cy(2.4, 5, col(0x9ca3af, { metal: 0.6, rough: 0.4 }), x, 2.8, z, 18); cy(2.5, 0.3, col(0x4b5563), x, 5.4, z, 18); bx(1, 1, 1, col(0xdc2626), x + 2.8, 1, z) }
  cy(0.14, 12, col(0xe5e7eb, { metal: 0.6 }), A.cx + 6, 6, A.cz - 20)
  const flag = new THREE.Mesh(new THREE.PlaneGeometry(3.2, 2), new THREE.MeshBasicMaterial({ color: new THREE.Color(0x15803d).multiplyScalar(k), side: THREE.DoubleSide })); flag.position.set(A.cx + 7.7, 10.8, A.cz - 20); scene.add(flag)
  const star = new THREE.Mesh(new THREE.CircleGeometry(0.5, 5), new THREE.MeshBasicMaterial({ color: 0xfacc15, side: THREE.DoubleSide })); star.position.set(A.cx + 7.7, 10.8, A.cz - 20.02); scene.add(star)
  for (const [x, z] of [[-30, -4], [30, -20], [-30, 36], [10, 4]]) { cy(0.16, 9, col(0x6b7280, { metal: 0.6 }), A.cx + x, 4.5, A.cz + z); bx(1.2, 0.5, 0.8, col(0xfef9c3), A.cx + x, 9.1, A.cz + z) }
  for (const sx of [-1, 1]) for (let i = 0; i < 6; i++) bx(1.6, 0.5, 0.7, col(0xa89f7a), A.cx + sx * (A.gate + 3) + (i % 3) * 1.4 * sx, 0.55 + Math.floor(i / 3) * 0.5, A.cz - H + 7)
  for (let i = 0; i < 6; i++) bx(1.4, 1.1, 1.1, col(i % 2 ? 0x57534e : 0x3f4a2f), A.cx + 36 + (i % 2) * 1.5, 0.9 + Math.floor(i / 2) * 1.1, A.cz - 8 + (i % 2) * 0.2)
  // Tor: Pfosten, rot-weiße Schranke, Wachhäuschen
  for (const sx of [-1, 1]) bx(0.7, 4.2, 0.7, col(0x4b5563, { metal: 0.5 }), A.cx + sx * A.gate, 2.1, A.cz - H)
  for (let i = 0; i < 7; i++) bx(1, 0.3, 0.3, new THREE.MeshStandardMaterial({ color: i % 2 ? 0xdc2626 : 0xf8fafc }), A.cx + A.gate + 0.2, 4.6, A.cz - H + 0.6 + i * 1.0)
  bx(4, 3, 4, col(0x4d5d3a), A.cx + A.gate + 4.5, 1.5, A.cz - H + 3); bx(4.4, 0.3, 4.4, col(0x2b3320), A.cx + A.gate + 4.5, 3.1, A.cz - H + 3); bx(3, 1, 0.06, col(0x1e3a5f, { rough: 0.1, metal: 0.6 }), A.cx + A.gate + 4.5, 1.9, A.cz - H + 1)
  const sign = swatText(THREE, 12, 2.4, 'ARMEE – BETRETEN VERBOTEN', '#facc15'); sign.rotation.y = Math.PI; sign.position.set(A.cx, 7, A.cz - H - 0.3); scene.add(sign)
  const grd = swatText(THREE, 18, 3.6, 'ARMEE', '#f8fafc'); grd.rotation.x = -Math.PI / 2; grd.rotation.z = Math.PI; grd.position.set(A.cx, 0.35, A.cz - 24); scene.add(grd)
}
/** Bank: Parkplatz, goldenes Dach-Band und Schilder, Geldautomaten an der Fassade und große Glasscheiben, die man zerschlagen kann */
export function bankDecor(THREE: THREE, scene: T.Scene, night: boolean): RaceScene['smashGlass'] {
  const k = night ? 0.6 : 1
  const { lot, station: st } = BANK
  const asphalt = new THREE.Mesh(new THREE.BoxGeometry(lot.x1 - lot.x0, 0.06, lot.z1 - lot.z0), new THREE.MeshStandardMaterial({ color: new THREE.Color(0x2b2f36).multiplyScalar(k), roughness: 0.9 }))
  asphalt.position.set((lot.x0 + lot.x1) / 2, 0.28, (lot.z0 + lot.z1) / 2); scene.add(asphalt)
  const white = new THREE.MeshBasicMaterial({ color: 0xe5e7eb }), gold = new THREE.MeshBasicMaterial({ color: 0xfacc15 })
  const bar = (m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number, h = 0.02) => { const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, h, z1 - z0), m); b.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(b) }
  for (let i = 0; i <= 12; i++) { const x = lot.x0 + 1 + i * 3.4; bar(white, x - 0.08, x + 0.08, lot.z0 + 0.5, lot.z0 + 6.5, 0.32) }
  bar(gold, lot.x0, lot.x1, lot.z1 - 0.6, lot.z1, 0.32)
  const txt = swatText(THREE, 12, 3.6, 'BANK', '#facc15'); txt.rotation.x = -Math.PI / 2; txt.rotation.z = Math.PI; txt.position.set(st.x - 25, 0.33, lot.z1 - 8); scene.add(txt)
  const fz = st.z - st.d / 2
  const plate = (w: number, h: number, t: string, x: number, y: number, z: number, bg: number, fg: string) => {
    const p = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.4, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(bg).multiplyScalar(k) })); p.position.set(x, y, z); scene.add(p)
    const tx = swatText(THREE, w, h, t, fg); tx.rotation.y = Math.PI; tx.position.set(x, y, z - 0.2); scene.add(tx)
  }
  plate(16, 2.8, 'BANK', st.x, 14.4, fz - 0.2, 0x14532d, '#facc15')
  plate(9, 1.4, 'TRESOR & KASSE', st.x - 25, 4.7, fz - 0.2, 0x14532d, '#f8fafc')
  // Säulen am Eingang
  const stone = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xf3f4f6).multiplyScalar(k), roughness: 0.6 })
  for (const dx of [-30, -20]) { const c = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.8, 8, 16), stone); c.position.set(st.x + dx, 4.3, fz - 2.2); scene.add(c) }
  const roof = new THREE.Mesh(new THREE.BoxGeometry(14, 0.6, 5), stone); roof.position.set(st.x - 25, 8.6, fz - 2.2); scene.add(roof)
  // Geldautomaten an der Fassade
  const dkBlue = new THREE.MeshStandardMaterial({ color: 0x1e3a8a, roughness: 0.5, metalness: 0.4 })
  for (const du of [8, 22]) {
    const a = new THREE.Mesh(new THREE.BoxGeometry(1.4, 2.2, 0.9), dkBlue); a.position.set(st.x + du, 1.4, fz - 0.55); scene.add(a)
    const scr = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.6, 0.05), new THREE.MeshBasicMaterial({ color: 0x22c55e })); scr.position.set(st.x + du, 1.9, fz - 1.03); scene.add(scr)
    const slot = new THREE.Mesh(new THREE.BoxGeometry(0.7, 0.12, 0.06), new THREE.MeshBasicMaterial({ color: 0x111827 })); slot.position.set(st.x + du, 1.2, fz - 1.03); scene.add(slot)
    const lab = swatText(THREE, 1.2, 0.3, 'ATM', '#facc15'); lab.rotation.y = Math.PI; lab.position.set(st.x + du, 2.4, fz - 1.03); scene.add(lab)
  }
  // Moderne Bank aus Stahlträgern und Glas: Stützen, Riegel, Decken und eine Glasfassade aus zerschlagbaren Scheiben (2 Reihen)
  const crack = document.createElement('canvas'); crack.width = 128; crack.height = 128
  const cg = crack.getContext('2d')
  if (cg) {
    cg.strokeStyle = 'rgba(225,242,255,0.95)'; cg.lineWidth = 2
    for (let i = 0; i < 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.3; cg.beginPath(); cg.moveTo(64, 64); cg.lineTo(64 + Math.cos(a) * 90, 64 + Math.sin(a) * 90); cg.stroke() }
    for (const rr of [18, 36]) { cg.beginPath(); for (let i = 0; i <= 11; i++) { const a = (i / 11) * Math.PI * 2 + 0.3; cg.lineTo(64 + Math.cos(a) * rr * (0.85 + (i % 3) * 0.1), 64 + Math.sin(a) * rr * (0.85 + (i % 2) * 0.12)) } cg.stroke() }
    cg.fillStyle = 'rgba(190,225,255,0.5)'; for (const [x, y] of [[4, 4], [100, 6], [8, 100], [104, 98]]) { cg.beginPath(); cg.moveTo(x, y); cg.lineTo(x + 20, y + 6); cg.lineTo(x + 6, y + 22); cg.fill() }
  }
  const crackMat = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(crack), transparent: true, side: THREE.DoubleSide, depthWrite: false })
  const glassMat = new THREE.MeshStandardMaterial({ color: 0x8ec9f5, transparent: true, opacity: 0.32, roughness: 0.04, metalness: 0.55, side: THREE.DoubleSide, depthWrite: false })
  const steel = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x9aa3ad).multiplyScalar(k), metalness: 0.85, roughness: 0.35 })
  const darkSteel = new THREE.MeshStandardMaterial({ color: new THREE.Color(0x3b4048).multiplyScalar(k), metalness: 0.7, roughness: 0.5 })
  clearGlassHoles()
  const H = 16, X0 = st.x - st.w / 2, X1 = st.x + st.w / 2, Z0 = st.z - st.d / 2, Z1 = st.z + st.d / 2
  const bx = (w: number, h: number, d: number, m: T.Material, x: number, y: number, z: number) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b }
  const nx = Math.round(st.w / 7), nz = Math.round(st.d / 7.6)
  const xs = Array.from({ length: nx + 1 }, (_, i) => X0 + (st.w / nx) * i), zs = Array.from({ length: nz + 1 }, (_, i) => Z0 + (st.d / nz) * i)
  // Stützen (Doppel-T-Look: Steg + zwei Flansche) an allen Rastern des Umfangs
  const column = (x: number, z: number) => { bx(0.5, H, 0.2, steel, x, H / 2, z); bx(0.2, H, 0.5, steel, x, H / 2, z); bx(0.62, H, 0.62, darkSteel, x, H / 2, z).scale.set(0.5, 1, 0.5) }
  for (const x of xs) { column(x, Z0); column(x, Z1) }
  for (const z of zs.slice(1, -1)) { column(X0, z); column(X1, z) }
  // Riegel in drei Höhen rundum, Geschossdecken und Dach mit Überstand
  for (const y of [0.35, 8, H - 0.2]) { bx(st.w + 0.5, 0.45, 0.45, steel, st.x, y, Z0); bx(st.w + 0.5, 0.45, 0.45, steel, st.x, y, Z1); bx(0.45, 0.45, st.d, steel, X0, y, st.z); bx(0.45, 0.45, st.d, steel, X1, y, st.z) }
  bx(st.w - 0.4, 0.4, st.d - 0.4, new THREE.MeshStandardMaterial({ color: new THREE.Color(0xb9b2a4).multiplyScalar(k), roughness: 0.25, emissive: 0xb9b2a4, emissiveIntensity: 0.1 }), st.x, 0.07, st.z)
  bx(st.w - 0.4, 0.5, st.d - 0.4, new THREE.MeshStandardMaterial({ color: new THREE.Color(0x6b7280).multiplyScalar(k), roughness: 0.8 }), st.x, 7.9, st.z)
  bx(st.w + 4, 0.6, st.d + 4, darkSteel, st.x, H + 0.3, st.z)
  bx(st.w + 4.2, 0.5, 0.35, new THREE.MeshStandardMaterial({ color: 0xfacc15, metalness: 0.6, roughness: 0.35 }), st.x, H + 0.35, Z0 - 2.1)
  for (let i = 0; i <= 8; i++) bx(0.3, 0.5, st.d + 3.4, steel, X0 - 1.5 + (st.w + 3) * i / 8, H - 0.3, st.z)
  // X-Verstrebungen in je zwei Feldern der Seitenwände
  for (const sz of [Z0, Z1]) for (const i of [2, nx - 3]) {
    const ln = Math.hypot(st.w / nx, 7.5), ang = Math.atan2(7.5, st.w / nx)
    for (const sg of [-1, 1]) { const br = bx(ln, 0.22, 0.22, steel, (xs[i] + xs[i + 1]) / 2, 11.9, sz); br.rotation.z = sg * ang }
  }
  // Deckenlampen und Schreibtische im Obergeschoss (Schalterhalle und Tresorraum: shopMesh.ts)
  for (let i = 0; i < 6; i++) bx(1.4, 0.12, 5, new THREE.MeshBasicMaterial({ color: 0xfff7d6 }), X0 + 6 + i * 11, 7.6, st.z)
  for (let i = 0; i < 6; i++) bx(1.4, 0.12, 5, new THREE.MeshBasicMaterial({ color: 0xfff7d6 }), X0 + 6 + i * 11, 15.6, st.z)
  for (let i = 0; i < 4; i++) { bx(3.2, 0.1, 1.6, stone, X0 + 10 + i * 14, 9.2, st.z + 5); bx(0.1, 1.2, 0.1, steel, X0 + 10 + i * 14, 8.6, st.z + 5) }
  // Glasfassade: pro Raster zwei Scheiben übereinander (unten 0,6–7,6, oben 8,4–15,6); am Eingang bleibt unten ein Durchgang
  const panes: Array<{ m: T.Mesh; x: number; y: number; z: number; broken: boolean; hw: number; alongX: boolean }> = []
  const doorX = st.x - 25
  const addPane = (cx: number, cz: number, w: number, row: 0 | 1, alongX: boolean) => {
    const hgt = 7, cy = row ? 12 : 4.1
    const m = new THREE.Mesh(new THREE.PlaneGeometry(w - 0.4, hgt), glassMat)
    if (!alongX) m.rotation.y = Math.PI / 2
    m.position.set(cx, cy, cz); scene.add(m)
    panes.push({ m, x: cx, y: cy, z: cz, broken: false, hw: w / 2 - 0.3, alongX })
  }
  for (const [i, z] of [[0, Z0], [0, Z1]] as const) for (let b = 0; b < nx; b++) {
    const cx = (xs[b] + xs[b + 1]) / 2, w = xs[b + 1] - xs[b]
    void i
    if (!(z === Z0 && Math.abs(cx - doorX) < w * 0.7)) addPane(cx, z, w, 0, true)
    addPane(cx, z, w, 1, true)
  }
  for (const x of [X0, X1]) for (let b = 0; b < nz; b++) { const cz = (zs[b] + zs[b + 1]) / 2, w = zs[b + 1] - zs[b]; addPane(x, cz, w, 0, false); addPane(x, cz, w, 1, false) }
  return (x, z, r, y) => {
    let n = 0
    for (const p of panes) {
      if (p.broken || Math.hypot(p.x - x, p.z - z) > r) continue
      if (y !== undefined ? Math.abs(p.y - y) > 4.2 : p.y > 8) continue
      p.broken = true; p.m.material = crackMat; n++
      addGlassHole(p.x, p.z, p.y, p.hw, p.alongX)
    }
    return n
  }
}
function blockDecor(THREE: THREE, scene: T.Scene, night: boolean, L: typeof POLICE, hosp: boolean, fire = false): void {
  const k = night ? 0.6 : 1
  const mat = (c: number) => new THREE.MeshStandardMaterial({ color: new THREE.Color(c).multiplyScalar(k), roughness: 0.9 })
  const flat = (m: T.Material, x0: number, x1: number, z0: number, z1: number, y: number, hgt = 0.05) => {
    const b = new THREE.Mesh(new THREE.BoxGeometry(x1 - x0, hgt, z1 - z0), m); b.position.set((x0 + x1) / 2, y, (z0 + z1) / 2); scene.add(b); return b
  }
  const { lot, garage: g, station: st } = L
  const ACC = hosp ? 0xdc2626 : fire ? 0xb91c1c : 0x1e3a8a, ACC2 = hosp ? '#fecaca' : fire ? '#fde68a' : '#60a5fa', NAME = hosp ? 'KRANKENHAUS' : fire ? 'FEUERWEHR' : 'POLIZEI'
  flat(mat(0x2b2f36), lot.x0, lot.x1, lot.z0, lot.z1, 0.28, 0.06)
  const white = new THREE.MeshBasicMaterial({ color: 0xe5e7eb })
  // Parkbuchten an der Südkante und an der Westkante
  for (let i = 0; i <= 12; i++) { const x = lot.x0 + 1 + i * 3.4; flat(white, x - 0.08, x + 0.08, lot.z0 + 0.5, lot.z0 + 6.5, 0.32, 0.02) }
  for (let i = 0; i <= 4; i++) { const z = lot.z0 + 12 + i * 3.4; flat(white, lot.x0 + 0.5, lot.x0 + 6.5, z - 0.08, z + 0.08, 0.32, 0.02) }
  flat(new THREE.MeshBasicMaterial({ color: hosp ? 0xef4444 : 0x3b82f6 }), lot.x0, lot.x1, lot.z1 - 0.6, lot.z1, 0.32, 0.02)
  const grd = swatText(THREE, hosp ? 26 : 20, 3.6, NAME, ACC2); grd.rotation.x = -Math.PI / 2; grd.rotation.z = Math.PI; grd.position.set(st.x - 25, 0.33, lot.z1 - 7); scene.add(grd)
  // Garage: Boden, Streifen, Schild über der Einfahrt
  flat(mat(0x4b5563), g.x0, g.x1, g.z0, g.z1, 0.28, 0.06)
  flat(new THREE.MeshBasicMaterial({ color: 0xfacc15 }), g.x0 - 1, g.x0 + 0.5, g.z0 + 1, g.z1 - 1, 0.33, 0.02)
  const gz = (g.z0 + g.z1) / 2
  const sign = (w: number, h: number, txt: string, x: number, y: number, z: number, nx: number, nz: number, bg = 0x1e3a8a, fg = '#f8fafc') => {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(w + 0.6, h + 0.4, 0.3), new THREE.MeshBasicMaterial({ color: new THREE.Color(bg).multiplyScalar(k) }))
    plate.position.set(x, y, z); plate.rotation.y = Math.atan2(nx, nz)
    const t = swatText(THREE, w, h, txt, fg); t.position.set(x + nx * 0.2, y, z + nz * 0.2); t.rotation.y = Math.atan2(nx, nz)
    scene.add(plate, t)
  }
  sign(14, 1.3, hosp ? 'RETTUNGSWAGEN' : fire ? 'LÖSCHZÜGE' : 'POLIZEI GARAGE', g.x0 - 0.2, 6.3, gz, -1, 0, ACC)
  sign(hosp ? 12 : 9, 1.5, hosp ? 'NOTAUFNAHME' : fire ? 'NOTRUF 112' : 'POLIZEI', st.x - 25, 4.7, st.z - st.d / 2 - 0.2, 0, -1, ACC)
  sign(hosp ? 34 : fire ? 28 : 24, 2.6, NAME, st.x, 14.2, st.z - st.d / 2 - 0.2, 0, -1, ACC)
  // Dach: weißes Band, Lichtbalken
  const band = new THREE.Mesh(new THREE.BoxGeometry(st.w + 0.5, 1.2, st.d + 0.5), mat(hosp ? 0xdc2626 : fire ? 0xfacc15 : 0xf1f5f9)); band.position.set(st.x, 12.6, st.z); scene.add(band)
  const red = new THREE.MeshBasicMaterial({ color: 0xef4444 }), blue = new THREE.MeshBasicMaterial({ color: hosp ? 0xef4444 : 0x3b82f6 })
  if (hosp) {
    // großes rotes Kreuz auf dem Dach
    const w = new THREE.MeshBasicMaterial({ color: 0xffffff })
    const b0 = new THREE.Mesh(new THREE.BoxGeometry(14, 0.5, 14), w); b0.position.set(st.x, 16.25, st.z)
    const a1 = new THREE.Mesh(new THREE.BoxGeometry(11, 0.6, 3.4), red); a1.position.set(st.x, 16.5, st.z)
    const a2 = new THREE.Mesh(new THREE.BoxGeometry(3.4, 0.6, 11), red); a2.position.set(st.x, 16.5, st.z)
    scene.add(b0, a1, a2)
  } else if (fire) {
    // Schlauchturm mit rot-weißen Streifen und Blaulicht obenauf, Alarmleuchte über der Garage
    for (let i = 0; i < 6; i++) { const seg = new THREE.Mesh(new THREE.BoxGeometry(6, 4, 6), mat(i % 2 ? 0xf8fafc : 0xdc2626)); seg.position.set(st.x - st.w / 2 + 5, 16 + 2 + i * 4, st.z + st.d / 2 - 5); scene.add(seg) }
    const beacon = new THREE.Mesh(new THREE.SphereGeometry(1.6, 12, 8), blue); beacon.position.set(st.x - st.w / 2 + 5, 16 + 26, st.z + st.d / 2 - 5); scene.add(beacon)
    const alarm = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.8, 1.4), red); alarm.position.set(g.x0 - 0.4, 7.4, gz); scene.add(alarm)
    // Hydranten am Hof
    for (let i = 0; i < 4; i++) { const h = new THREE.Mesh(new THREE.CylinderGeometry(0.28, 0.34, 0.9, 10), red); h.position.set(lot.x0 + 8 + i * 9, 0.75, lot.z1 + 1.2); scene.add(h) }
  } else for (const [dx, m] of [[-2, red], [2, blue]] as const) { const l = new THREE.Mesh(new THREE.BoxGeometry(4, 0.8, 1.6), m); l.position.set(st.x + dx * 2, 16.5, st.z); scene.add(l) }
}
/** Löschzug: roter Aufbau, Geräteklappen, Schlauchtrommeln, Blaulichter und eine ausfahrbare Drehleiter auf dem Dach (`setFireLadder`). */
function addFireParts(THREE: THREE, g: T.Group, b: Body, clearance: number): void {
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.35, metalness: 0.3 })
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.4 })
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcbd5e1, roughness: 0.25, metalness: 0.8 })
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  const top = clearance + b.hgt, W = b.wid, L = b.len
  // Aufbau hinten (Geräteraum) – höher als der Rahmen, Klappen mit Griffen
  const body = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 1.0, L * 0.58), red); body.position.set(0, top + 0.5, -L * 0.2); g.add(body)
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 + 0.02)
    const band = new THREE.Mesh(new THREE.BoxGeometry(0.05, 0.14, L * 0.98), yellow); band.position.set(x, clearance + 0.55, 0); g.add(band)
    for (let i = 0; i < 4; i++) {
      const z = -L * 0.2 - L * 0.22 + i * (L * 0.15)
      const door = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.8, L * 0.12), dark); door.position.set(sx * (W * 0.49 + 0.02), top + 0.5, z); g.add(door)
      const handle = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.05, L * 0.06), chrome); handle.position.set(sx * (W * 0.49 + 0.06), top + 0.5, z); g.add(handle)
    }
    const t = swatText(THREE, 3.4, 0.5, 'FEUERWEHR', '#f8fafc'); t.rotation.y = sx * Math.PI / 2; t.position.set(sx * (W / 2 + 0.06), clearance + 1.0, -L * 0.1); g.add(t)
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.24, 0.08), dark); mir.position.set(sx * (W / 2 + 0.2), top + 0.1, L / 2 - 2.1); g.add(mir)
  }
  // Heck: Warnstreifen rot-weiß
  for (let i = 0; i < 8; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(W / 8, 0.5, 0.05), i % 2 ? white : red); st.position.set(-W / 2 + W / 16 + i * (W / 8), clearance + 0.55, -L / 2 - 0.02); g.add(st) }
  // Front: Stoßstange, Grill, Schrift
  const bump = new THREE.Mesh(new THREE.BoxGeometry(W * 0.99, 0.28, 0.22), chrome); bump.position.set(0, clearance + 0.3, L / 2 + 0.06); g.add(bump)
  const front = swatText(THREE, 2.2, 0.4, 'FEUERWEHR', '#f8fafc'); front.scale.x = -1; front.position.set(0, top - 0.2, L / 2 + 0.04); g.add(front)
  // Blaulichter (Dachbalken über dem Fahrerhaus) + Sirenen am Bug
  const roofY = top + b.cabH
  const bar = new THREE.Mesh(new THREE.BoxGeometry(W * 0.8, 0.14, 0.34), dark); bar.position.set(0, roofY + 0.1, L / 2 - 1.6); g.add(bar)
  for (const [dx, col] of [[-1, 0x2a6bff], [1, 0x2a6bff], [0, 0xff2a2a]] as const) { const l = new THREE.Mesh(new THREE.BoxGeometry(W * 0.22, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: col })); l.position.set(dx * W * 0.28, roofY + 0.2, L / 2 - 1.6); g.add(l) }
  // Schlauchtrommel und Pumpenarmaturen am Heck
  const reel = new THREE.Mesh(new THREE.CylinderGeometry(0.34, 0.34, 0.4, 14), yellow); reel.rotation.z = Math.PI / 2; reel.position.set(0, top + 1.18, -L * 0.42); g.add(reel)
  // Drehleiter: Drehkranz auf dem Aufbau, Leiter (Holme + Sprossen) in drei Teilen, die sich ausfahren
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.6, 0.3, 16), dark); turret.position.set(0, top + 1.15, -L * 0.38); g.add(turret)
  const pivot = new THREE.Group(); pivot.position.set(0, top + 1.5, -L * 0.38); g.add(pivot)
  const secs: T.Group[] = []
  const LEN = L * 0.55
  for (let k = 0; k < 3; k++) {
    const sec = new THREE.Group(), w = 0.9 - k * 0.14
    for (const sx of [-1, 1]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.07, 0.14, LEN), k % 2 ? chrome : red); r.position.set(sx * w / 2, 0, LEN / 2); sec.add(r) }
    for (let i = 0; i <= 8; i++) { const rung = new THREE.Mesh(new THREE.BoxGeometry(w, 0.04, 0.05), chrome); rung.position.set(0, 0.02, (i / 8) * LEN); sec.add(rung) }
    sec.position.y = k * 0.16
    pivot.add(sec); secs.push(sec)
  }
  // Rettungskorb am Ende der Leiter
  const basket = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.5, 1.0), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })); basket.position.set(0, 0.25, LEN + 0.4); secs[2].add(basket)
  g.userData.ladder = { pivot, secs, LEN }
  setFireLadder(g, 0)
}

/** Drehleiter einstellen: k = 0 eingeklappt auf dem Dach, k = 1 steil aufgerichtet und voll ausgefahren (zielt nach vorn). */
export function setFireLadder(g: T.Group, k: number): void {
  const l = g.userData.ladder as { pivot: T.Group; secs: T.Group[]; LEN: number } | undefined
  if (!l) return
  const e = Math.max(0, Math.min(1, k))
  l.pivot.rotation.x = -e * 0.95 // hoch (Spitze nach vorn oben, Blick in +z)
  // Teile schieben sich nach vorn auseinander
  l.secs[1].position.z = e * l.LEN * 0.8
  l.secs[2].position.z = e * l.LEN * 1.6
}

function swatText(THREE: THREE, w: number, h: number, txt: string, fg = '#f8fafc'): T.Mesh {
  const c = document.createElement('canvas'); c.width = 512; c.height = Math.round(512 * h / w)
  const g = c.getContext('2d')
  if (g) { g.clearRect(0, 0, c.width, c.height); g.fillStyle = fg; g.font = `900 ${Math.round(c.height * 0.92)}px Arial Black, Impact, sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(txt, c.width / 2, c.height / 2 + c.height * 0.04) }
  const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace
  return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -2 }))
}
/** Krankenwagen: rote Warnstreifen, große Kreuze, Schrift (vorn gespiegelt), Blaulichtbalken vorn/hinten, Hecktüren, Trittbretter, Spiegel */
function addAmbulanceParts(THREE: THREE, g: T.Group, b: Body, clearance: number): void {
  const red = new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.5 })
  const white = new THREE.MeshStandardMaterial({ color: 0xf8fafc, roughness: 0.4 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x111827, roughness: 0.6, metalness: 0.3 })
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.5 })
  const top = clearance + b.hgt, W = b.wid, L = b.len
  for (const sx of [-1, 1]) {
    const x = sx * (W / 2 + 0.02)
    const s1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.26, L * 0.96), red); s1.position.set(x, clearance + 0.62, 0); g.add(s1)
    const s2 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.07, L * 0.96), yellow); s2.position.set(x, clearance + 0.42, 0); g.add(s2)
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.07, L * 0.4), dark); step.position.set(sx * (W / 2 + 0.1), clearance + 0.12, -0.6); g.add(step)
    const mir = new THREE.Mesh(new THREE.BoxGeometry(0.28, 0.2, 0.08), dark); mir.position.set(sx * (W / 2 + 0.2), top - 0.2, L / 2 - 1.5); g.add(mir)
    const t = swatText(THREE, 2.2, 0.5, 'AMBULANZ', '#dc2626'); t.rotation.y = sx * Math.PI / 2; t.position.set(sx * (W / 2 + 0.06), clearance + 1.0, 0.1); g.add(t)
    // Kreuz an der Seite
    const c1 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.5, 0.16), red), c2 = new THREE.Mesh(new THREE.BoxGeometry(0.03, 0.16, 0.5), red)
    c1.position.set(sx * (W / 2 + 0.05), clearance + 1.0, -1.8); c2.position.copy(c1.position); g.add(c1, c2)
  }
  // Dach: großes Kreuz, Lichtbalken vorn und hinten, Dachluke
  const rc1 = new THREE.Mesh(new THREE.BoxGeometry(0.4, 0.03, 1.4), red), rc2 = new THREE.Mesh(new THREE.BoxGeometry(1.4, 0.03, 0.4), red)
  const roofY = top + b.cabH
  rc1.position.set(0, roofY + 0.02, -1.0); rc2.position.copy(rc1.position); g.add(rc1, rc2)
  for (const [z, w] of [[L / 2 - 1.4, W * 0.8], [-L / 2 + 0.5, W * 0.7]] as const) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(w, 0.16, 0.34), dark); bar.position.set(0, roofY + 0.1, z); g.add(bar)
    const r = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); r.position.set(-w * 0.22, roofY + 0.2, z)
    const bl = new THREE.Mesh(new THREE.BoxGeometry(w * 0.4, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0x2a6bff })); bl.position.set(w * 0.22, roofY + 0.2, z)
    g.add(r, bl)
  }
  // Front: Schrift gespiegelt (lesbar im Rückspiegel), Stoßstange mit Rotlicht-Streifen, Kühlergrill
  const front = swatText(THREE, 1.9, 0.4, 'AMBULANZ', '#dc2626'); front.scale.x = -1; front.position.set(0, top - 0.55, L / 2 + 0.03); g.add(front)
  const bump = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.22, 0.2), dark); bump.position.set(0, clearance + 0.28, L / 2 + 0.05); g.add(bump)
  const stripe = new THREE.Mesh(new THREE.BoxGeometry(W * 0.98, 0.1, 0.05), red); stripe.position.set(0, top - 0.3, L / 2 + 0.02); g.add(stripe)
  // Heck: Doppeltüren mit Fenstern, Kreuz, Warnstreifen
  const rear = new THREE.Mesh(new THREE.BoxGeometry(W * 0.94, b.hgt * 0.8, 0.05), white); rear.position.set(0, clearance + b.hgt * 0.5, -L / 2 - 0.03); g.add(rear)
  for (const sx of [-1, 1]) { const win = new THREE.Mesh(new THREE.BoxGeometry(W * 0.3, 0.42, 0.04), dark); win.position.set(sx * W * 0.23, clearance + b.hgt * 0.65, -L / 2 - 0.07); g.add(win) }
  const gap = new THREE.Mesh(new THREE.BoxGeometry(0.03, b.hgt * 0.8, 0.06), dark); gap.position.set(0, clearance + b.hgt * 0.5, -L / 2 - 0.06); g.add(gap)
  const k1 = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.5, 0.04), red), k2 = new THREE.Mesh(new THREE.BoxGeometry(0.5, 0.14, 0.04), red)
  k1.position.set(0, clearance + 0.45, -L / 2 - 0.08); k2.position.copy(k1.position); g.add(k1, k2)
  for (let i = 0; i < 6; i++) { const st = new THREE.Mesh(new THREE.BoxGeometry(W * 0.16, 0.12, 0.04), i % 2 ? white : red); st.position.set(-W * 0.4 + i * W * 0.16, clearance + 0.16, -L / 2 - 0.1); g.add(st) }
}
function addSwatParts(THREE: THREE, g: T.Group, b: Body, clearance: number): void {
  const steel = new THREE.MeshStandardMaterial({ color: 0x1f2937, roughness: 0.45, metalness: 0.7 })
  const black = new THREE.MeshStandardMaterial({ color: 0x0a0c10, roughness: 0.6, metalness: 0.4 })
  const yellow = new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.4 })
  const top = clearance + b.hgt
  // Panzerplatten an den Seiten und Radkästen
  for (const sx of [-1, 1]) {
    const plate = new THREE.Mesh(new THREE.BoxGeometry(0.12, 0.55, b.len * 0.62), steel); plate.position.set(sx * (b.wid / 2 + 0.04), clearance + 0.55, 0.1); g.add(plate)
    const step = new THREE.Mesh(new THREE.BoxGeometry(0.3, 0.08, b.len * 0.5), black); step.position.set(sx * (b.wid / 2 + 0.12), clearance + 0.1, 0.1); g.add(step)
    const yl = new THREE.Mesh(new THREE.BoxGeometry(0.14, 0.07, b.len * 0.9), yellow); yl.position.set(sx * (b.wid / 2 + 0.03), clearance + 0.95, 0); g.add(yl)
  }
  // Rammbügel vorn, Heckklappe hinten
  const bull = new THREE.Mesh(new THREE.BoxGeometry(b.wid * 0.96, 0.7, 0.35), steel); bull.position.set(0, clearance + 0.45, b.len / 2 + 0.15); g.add(bull)
  for (const sx of [-0.7, -0.25, 0.25, 0.7]) { const bar = new THREE.Mesh(new THREE.BoxGeometry(0.1, 0.7, 0.1), black); bar.position.set(sx, clearance + 0.45, b.len / 2 + 0.36); g.add(bar) }
  const rear = new THREE.Mesh(new THREE.BoxGeometry(b.wid * 0.9, 0.9, 0.2), steel); rear.position.set(0, clearance + 0.8, -b.len / 2 - 0.05); g.add(rear)
  // Lichtbalken (rot/blau) und Dachgeschütz
  const bar = new THREE.Mesh(new THREE.BoxGeometry(b.wid * 0.8, 0.16, 0.34), black); bar.position.set(0, top + b.cabH + 0.12, b.cabZ + b.cabLen / 2 - 0.2); g.add(bar)
  const red = new THREE.Mesh(new THREE.BoxGeometry(b.wid * 0.38, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); red.position.set(-b.wid * 0.2, top + b.cabH + 0.24, b.cabZ + b.cabLen / 2 - 0.2)
  const blue = new THREE.Mesh(new THREE.BoxGeometry(b.wid * 0.38, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0x2a6bff })); blue.position.set(b.wid * 0.2, top + b.cabH + 0.24, b.cabZ + b.cabLen / 2 - 0.2)
  g.add(red, blue)
  const turret = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.46, 0.3, 14), steel); turret.position.set(0, top + b.cabH + 0.2, b.cabZ - 1.1); g.add(turret)
  const gun = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.07, 1.5, 8), black); gun.rotation.x = Math.PI / 2; gun.position.set(0, top + b.cabH + 0.32, b.cabZ - 0.45); g.add(gun)
  const muzzle = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.18, 8), steel); muzzle.rotation.x = Math.PI / 2; muzzle.position.set(0, top + b.cabH + 0.32, b.cabZ + 0.35); g.add(muzzle)
  // SWAT-Schriftzüge
  for (const sx of [-1, 1]) {
    const t = swatText(THREE, 3.0, 0.8, 'SWAT'); t.rotation.y = sx * Math.PI / 2; t.position.set(sx * (b.wid / 2 + 0.11), clearance + 0.55 + 0.05, 0.1); g.add(t)
  }
  const roof = swatText(THREE, 2.0, 0.9, 'SWAT', '#facc15'); roof.rotation.x = -Math.PI / 2; roof.rotation.z = Math.PI; roof.position.set(0, top + b.cabH + 0.02, b.cabZ - 0.1); g.add(roof)
  const hood = swatText(THREE, 1.9, 0.6, 'SWAT', '#f8fafc'); hood.rotation.x = -Math.PI / 2; hood.position.set(0, top + 0.012, b.len / 2 - 1.1); g.add(hood)
  const back = swatText(THREE, 1.8, 0.5, 'SWAT'); back.rotation.y = Math.PI; back.position.set(0, clearance + 0.85, -b.len / 2 - 0.17); g.add(back)
}

/** Flugdüsen unter dem Auto (zeigen nach unten): nur im Flug sichtbar. */
function addJets(THREE: THREE, g: T.Group, len: number, wid: number): void {
  const jets = new THREE.Group()
  const flame = new THREE.MeshBasicMaterial({ color: 0x60e6ff, transparent: true, opacity: 0.9 })
  const core = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.95 })
  for (const sx of [-wid * 0.3, wid * 0.3]) for (const z of [-len * 0.28, len * 0.22]) {
    const f = new THREE.Mesh(new THREE.ConeGeometry(0.2, 1.6, 10), flame); f.rotation.x = Math.PI; f.position.set(sx, -0.45, z); jets.add(f)
    const c = new THREE.Mesh(new THREE.ConeGeometry(0.09, 1.0, 8), core); c.rotation.x = Math.PI; c.position.set(sx, -0.25, z); jets.add(c)
  }
  const glow = new THREE.Mesh(new THREE.PlaneGeometry(wid * 1.1, len * 0.9), new THREE.MeshBasicMaterial({ color: 0x60e6ff, transparent: true, opacity: 0.3, depthWrite: false }))
  glow.rotation.x = -Math.PI / 2; glow.position.y = 0.1; jets.add(glow)
  jets.visible = false
  g.add(jets); g.userData.jets = jets
}

function nameSprite(THREE: THREE, name: string, y: number): T.Sprite {
  const c = document.createElement('canvas'); c.width = 256; c.height = 64
  const g = c.getContext('2d')!
  g.font = 'bold 32px sans-serif'; g.textAlign = 'center'; g.fillStyle = '#000b'; g.fillText(name.slice(0, 14), 129, 44); g.fillStyle = '#fff'; g.fillText(name.slice(0, 14), 128, 42)
  const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c), depthTest: false, transparent: true }))
  s.scale.set(5, 1.25, 1); s.position.y = y; s.renderOrder = 10
  return s
}

/** Schönes Auto aus abgerundeten Teilen: Karosserie, Kabine mit Glas, Räder mit Felgen, Lichter, je Art Besonderheiten. */
function buildCar(THREE: THREE, kind: string, color: string, name: string, isMe: boolean): T.Group {
  if (isBoat(kind)) { const b = makeBoatModel(THREE, kind, color); if (!isMe) b.add(nameSprite(THREE, name, 3)); return b }
  if (kind === 'quad') { const q = makeQuadModel(THREE, color); if (!isMe) q.add(nameSprite(THREE, name, 2.8)); return q }
  if (kind === 'tank' || kind === 'heli' || kind === 'armycar') { const ag = makeArmyModel(THREE, kind, color); if (!isMe) ag.add(nameSprite(THREE, name, kind === 'heli' ? 5.5 : 4)); return ag }
  const sp = getSpec(kind)
  if (sp) {
    const g = buildSpecCar(THREE, sp, color)
    if (sp.fly) addJets(THREE, g, sp.len, sp.wid)
    if (!isMe) g.add(nameSprite(THREE, name, 2.6))
    return g
  }
  if (kind === 'ski') return buildSkierNamed(THREE, color, name, isMe)
  if (isBicycle(kind)) { const bc = buildBicycle(THREE, kind, color); if (!isMe) bc.add(nameSprite(THREE, name, 2.2)); return bc }
  if (isBike(kind)) return buildBike(THREE, kind, color, name, isMe)
  if (kind === 'supercar') { const sc = buildSupercar(THREE, color, name, isMe); sc.userData.win = { x: 0.88, y: 0.76, z: -0.05 }; return sc }
  const b = BODIES[kind] ?? BODIES.kleinwagen
  const g = new THREE.Group()
  const clearance = b.wheelR * 0.75
  const mt = carMaterials(THREE), dark = mt.dark
  let paint: T.MeshStandardMaterial, body: T.Mesh, wheels: T.Group[]
  if (b.formula || b.cage) {
    // Formelwagen und Buggy: schmaler Rumpf mit freistehenden Rädern
    paint = new THREE.MeshPhysicalMaterial({ color, roughness: 0.3, metalness: 0.45, clearcoat: 1, clearcoatRoughness: 0.08 })
    body = new THREE.Mesh(new RoundedBoxGeometry(b.wid, b.hgt, b.len, 4, 0.22), paint); body.position.y = clearance + b.hgt / 2; g.add(body)
    wheels = []
  } else {
    const p = buildCarParts(THREE, kind, shapeOf(kind, b), color)
    paint = p.paint; body = p.body; wheels = p.wheels; g.add(...p.group.children)
  }
  if (b.open) {
    // Cockpit: Sitze, Armaturenbrett, Lenkrad, flache Scheibe
    const y = clearance + b.hgt, seatM = new THREE.MeshStandardMaterial({ color: 0x3a2a20, roughness: 0.75 })
    const tub = new THREE.Mesh(new RoundedBoxGeometry(b.wid * 0.74, 0.1, b.cabLen + 0.5, 2, 0.05), dark); tub.position.set(0, y + 0.03, b.cabZ); g.add(tub)
    for (const sx of [-0.38, 0.38]) { const st = new THREE.Mesh(new RoundedBoxGeometry(0.52, 0.16, 0.55, 3, 0.07), seatM); st.position.set(sx, y + 0.08, b.cabZ - 0.1); const bk = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.6, 0.16, 3, 0.07), seatM); bk.position.set(sx, y + 0.32, b.cabZ - 0.42); bk.rotation.x = -0.18; g.add(st, bk) }
    const ws = new THREE.Mesh(new RoundedBoxGeometry(b.wid * 0.84, 0.44, 0.03, 2, 0.015), new THREE.MeshStandardMaterial({ color: 0x9fb4bf, transparent: true, opacity: 0.35, roughness: 0.03, metalness: 0.3 })); ws.position.set(0, y + 0.22, b.cabZ + b.cabLen / 2 + 0.12); ws.rotation.x = -0.62; g.add(ws)
    const lw = new THREE.Mesh(new THREE.TorusGeometry(0.17, 0.02, 8, 20), dark); lw.position.set(-0.38, y + 0.26, b.cabZ + b.cabLen / 2 - 0.12); lw.rotation.x = -0.4; g.add(lw)
  }
  if (b.bed) {
    const bed = new THREE.Mesh(new RoundedBoxGeometry(b.wid * 0.92, 0.5, 2.2, 2, 0.06), dark)
    bed.position.set(0, clearance + b.hgt + 0.1, -1.4)
    g.add(bed)
  }
  if (b.spoiler) {
    const w = new THREE.Mesh(new RoundedBoxGeometry(b.wid * 0.95, 0.07, 0.5, 2, 0.03), dark); w.position.set(0, clearance + b.hgt + 0.55, -b.len / 2 + 0.3)
    for (const sx of [-0.7, 0.7]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.45, 0.14), dark); p.position.set(sx, clearance + b.hgt + 0.3, -b.len / 2 + 0.3); g.add(p) }
    g.add(w)
  }
  if (b.cage) {
    const bar = new THREE.MeshStandardMaterial({ color: 0xe2e8f0, metalness: 0.7, roughness: 0.3 })
    for (const sx of [-0.8, 0.8]) for (const [z0, z1] of [[-0.7, -0.3], [0.5, 0.2]]) {
      const p = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.1, 6), bar); p.position.set(sx, clearance + b.hgt + 0.5, (z0 + z1) / 2); p.rotation.x = (z1 - z0) * 0.9; g.add(p)
    }
    for (const z of [-0.5, 0.35]) { const t = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1.7, 6), bar); t.rotation.z = Math.PI / 2; t.position.set(0, clearance + b.hgt + 1.05, z); g.add(t) }
    const seat = new THREE.Mesh(new RoundedBoxGeometry(0.8, 0.5, 0.7, 2, 0.1), dark); seat.position.set(0, clearance + b.hgt + 0.25, -0.15); g.add(seat)
  }
  if (b.scoop) {
    const sc = new THREE.Mesh(new RoundedBoxGeometry(0.7, 0.2, 0.9, 2, 0.08), dark)
    sc.position.set(0, clearance + b.hgt + 0.1, b.len * 0.22)
    g.add(sc)
  }
  if (b.formula) {
    const nose = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.3, 1.6, 3, 0.14), paint); nose.position.set(0, clearance + 0.38, b.len / 2 - 0.5); g.add(nose)
    const fw = new THREE.Mesh(new RoundedBoxGeometry(2.0, 0.07, 0.45, 2, 0.03), dark); fw.position.set(0, 0.2, b.len / 2 + 0.1); g.add(fw)
    for (const sx of [-0.55, 0.55]) { const pod = new THREE.Mesh(new RoundedBoxGeometry(0.5, 0.42, 1.8, 3, 0.15), paint); pod.position.set(sx, clearance + 0.3, -0.2); g.add(pod) }
    const rw = new THREE.Mesh(new RoundedBoxGeometry(1.5, 0.07, 0.5, 2, 0.03), dark); rw.position.set(0, clearance + 1.05, -b.len / 2 + 0.2); g.add(rw)
    for (const sx of [-0.4, 0.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.6, 0.2), dark); p.position.set(sx, clearance + 0.75, -b.len / 2 + 0.25); g.add(p) }
    const helmet = new THREE.Mesh(new THREE.SphereGeometry(0.22, 12, 10), new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.3 })); helmet.position.set(0, clearance + 0.78, -0.1); g.add(helmet)
    const halo = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.035, 6, 14, Math.PI), dark); halo.rotation.set(0, Math.PI / 2, 0); halo.position.set(0, clearance + 0.7, 0.05); g.add(halo)
  }
  if (b.swat) addSwatParts(THREE, g, b, clearance)
  if (b.amb) addAmbulanceParts(THREE, g, b, clearance)
  if (b.fire) addFireParts(THREE, g, b, clearance)
  // Räder und Leuchten der Sonderformen
  if (!wheels.length) {
    const wg = buildCarParts(THREE, `rad-${kind}`, { ...shapeOf(kind, b), wid: b.track ?? b.wid }, color)
    for (const w of wg.wheels) { w.position.x = Math.sign(w.position.x) * ((b.track ?? b.wid) / 2 - 0.05); g.add(w); wheels.push(w) }
    for (const sx of [-1, 1]) { const h = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.1, 0.06), mt.light), r = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.08, 0.06), mt.tail); h.position.set(sx * b.wid * 0.34, clearance + b.hgt * 0.6, b.len / 2 + 0.01); r.position.set(sx * b.wid * 0.34, clearance + b.hgt * 0.65, -b.len / 2 - 0.01); g.add(h, r) }
  }
  groundShade(THREE, g, b.wid * 1.25, b.len * 1.12)
  if (!isMe) g.add(nameSprite(THREE, name, b.hgt + b.cabH + 2.2))
  if (kind === 'roadster') addJets(THREE, g, b.len, b.wid)
  g.userData.wheels = wheels
  g.userData.paint = paint
  g.userData.paint0 = new THREE.Color(color)
  g.userData.body = body
  g.userData.win = { x: b.wid * 0.45, y: clearance + b.hgt, z: b.cabZ + (b.cabLen > 2.3 ? 0.35 : 0.05) }
  g.userData.len = b.len
  g.userData.wid = b.wid
  g.userData.wheelR = b.wheelR
  return g
}

/** Zeigt Beschädigung (dunkler Lack, schiefe Karosserie, Rauch, Feuer) und Reifenqualm beim Driften. */
function damageCar(THREE: THREE, g: T.Group, dmg: number, slip: number, v: number, time: number): void {
  const d = Math.min(1, dmg / 100)
  const paint = g.userData.paint as T.MeshStandardMaterial | undefined
  const body = g.userData.body as T.Mesh | undefined
  if (paint && body) {
    paint.color.copy(g.userData.paint0 as T.Color).lerp(new THREE.Color(0x1c1c1c), d * 0.7)
    body.rotation.z = Math.sin(g.id * 12.9) * d * 0.09
    body.rotation.x = d * 0.05
    body.scale.set(1 - d * 0.06, 1 - d * 0.1, 1 - d * 0.08)
  }
  type Puff = T.Mesh & { userData: { ph: number } }
  let puffs = g.userData.puffs as Puff[] | undefined
  if (!puffs) {
    const geo = new THREE.SphereGeometry(0.45, 8, 6)
    puffs = Array.from({ length: 14 }, (_, k) => {
      const m = new THREE.Mesh(geo, new THREE.MeshBasicMaterial({ color: 0x888888, transparent: true, opacity: 0, depthWrite: false })) as unknown as Puff
      m.userData.ph = k / 14; m.visible = false; g.add(m); return m
    })
    g.userData.puffs = puffs
  }
  const len = (g.userData.len as number) ?? 4.5, wid = (g.userData.wid as number) ?? 1.9
  const smoke = d > 0.4, fire = d > 0.85, tyre = Math.abs(slip) > 0.2 && v > 10
  puffs.forEach((m, k) => {
    const on = smoke || tyre
    m.visible = on
    if (!on) return
    const ph = (time * (fire ? 1.6 : 1) + m.userData.ph) % 1
    const mat = m.material as T.MeshBasicMaterial
    if (smoke && (k % 2 === 0 || !tyre)) {
      m.position.set((Math.sin(k * 3.1) * 0.3), 0.8 + ph * 2.6, len / 2 - 0.4 - ph * 1.2)
      m.scale.setScalar(0.6 + ph * 1.8)
      mat.color.set(fire ? (ph < 0.4 ? 0xff7a1a : 0x2a2a2a) : 0x555555)
      mat.opacity = (1 - ph) * (fire ? 0.85 : 0.55)
    } else {
      const side = k % 4 < 2 ? -1 : 1
      m.position.set(side * wid * 0.45, 0.25 + ph * 0.5, -len / 2 + 0.3 - ph * 1.4)
      m.scale.setScalar(0.5 + ph * 1.6)
      mat.color.set(0xdddddd)
      mat.opacity = (1 - ph) * 0.5
    }
  })
}

const tyreMat = (THREE: THREE) => new THREE.MeshStandardMaterial({ color: 0x14161b, roughness: 0.9 })

/** Motorrad (Sportbike, Chopper, Crossbike): Fahrer, Tank, Gabel, Lenker. Alles in `lean`, damit es sich in Kurven neigt. */
function buildBike(THREE: THREE, kind0: string, color: string, name: string, isMe: boolean): T.Group {
  const hyper = kind0 === 'hyperbike'
  const kind = hyper ? 'sportbike' : kind0
  const g = new THREE.Group()
  const lean = new THREE.Group()
  g.add(lean)
  const paint = new THREE.MeshStandardMaterial({ color, roughness: 0.25, metalness: 0.6 })
  const dark = new THREE.MeshStandardMaterial({ color: 0x0d0f14, roughness: 0.6, metalness: 0.3 })
  const chrome = new THREE.MeshStandardMaterial({ color: 0xcfd6e2, roughness: 0.2, metalness: 0.9 })
  const suit = new THREE.MeshStandardMaterial({ color: kind === 'chopper' ? 0x3b2a1a : 0x1f2937, roughness: 0.7 })
  const helm = new THREE.MeshStandardMaterial({ color: kind === 'crossbike' ? 0xf8fafc : 0xfacc15, roughness: 0.25, metalness: 0.2 })
  const cfg = kind === 'chopper' ? { r: 0.36, wb: 2.1, fork: 0.5, bar: 1.15 } : kind === 'crossbike' ? { r: 0.4, wb: 1.35, fork: 0.35, bar: 1.2 } : { r: 0.33, wb: 1.4, fork: 0.35, bar: 0.95 }
  const wheels: T.Group[] = []
  for (const sz of [1, -1]) {
    const w = new THREE.Group()
    const tr = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r, cfg.r, 0.17, 20), tyreMat(THREE)); tr.rotation.z = Math.PI / 2
    const rm = new THREE.Mesh(new THREE.CylinderGeometry(cfg.r * 0.62, cfg.r * 0.62, 0.19, 12), chrome); rm.rotation.z = Math.PI / 2
    w.add(tr, rm)
    w.position.set(0, cfg.r, sz * cfg.wb / 2)
    w.name = sz > 0 ? 'front' : 'rear'
    lean.add(w); wheels.push(w)
  }
  // Rahmen, Motor, Tank, Sitz, Heck
  const frame = new THREE.Mesh(new RoundedBoxGeometry(0.16, 0.28, cfg.wb * 0.62, 2, 0.05), dark); frame.position.set(0, cfg.r + 0.34, -0.05); lean.add(frame)
  const engine = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.34, 0.5, 2, 0.08), kind === 'chopper' ? chrome : dark); engine.position.set(0, cfg.r + 0.2, 0.05); lean.add(engine)
  const tank = new THREE.Mesh(new RoundedBoxGeometry(0.32, kind === 'chopper' ? 0.22 : 0.28, 0.6, 3, 0.1), paint); tank.position.set(0, cfg.r + 0.64, cfg.wb * 0.14); lean.add(tank)
  const seat = new THREE.Mesh(new RoundedBoxGeometry(0.28, 0.1, 0.7, 2, 0.04), dark); seat.position.set(0, cfg.r + 0.56, -cfg.wb * 0.17); lean.add(seat)
  if (kind === 'sportbike') {
    const tail = new THREE.Mesh(new RoundedBoxGeometry(0.26, 0.2, 0.7, 3, 0.09), paint); tail.position.set(0, cfg.r + 0.68, -cfg.wb * 0.38); tail.rotation.x = 0.25; lean.add(tail)
    const fair = new THREE.Mesh(new RoundedBoxGeometry(0.42, 0.42, 0.45, 3, 0.14), paint); fair.position.set(0, cfg.r + 0.68, cfg.wb / 2 - 0.2); lean.add(fair)
    const ws = new THREE.Mesh(new RoundedBoxGeometry(0.32, 0.26, 0.05, 2, 0.02), new THREE.MeshStandardMaterial({ color: 0x15202e, roughness: 0.05, metalness: 0.9 })); ws.position.set(0, cfg.r + 0.98, cfg.wb / 2 - 0.35); ws.rotation.x = -0.6; lean.add(ws)
  } else {
    const fender = new THREE.Mesh(new RoundedBoxGeometry(0.22, 0.05, 0.7, 2, 0.02), paint); fender.position.set(0, cfg.r * 2 + (kind === 'crossbike' ? 0.18 : 0.06), cfg.wb / 2 + (kind === 'crossbike' ? 0.1 : 0)); lean.add(fender)
    const rf = new THREE.Mesh(new RoundedBoxGeometry(0.24, 0.05, 0.8, 2, 0.02), paint); rf.position.set(0, cfg.r * 2 + 0.05, -cfg.wb / 2); lean.add(rf)
  }
  // Gabel und Lenker
  for (const sx of [-0.09, 0.09]) {
    const f = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, cfg.r + cfg.bar * 0.55 + cfg.fork, 6), chrome)
    f.position.set(sx, cfg.r + (cfg.bar * 0.55) / 2 + cfg.fork / 2 - 0.1, cfg.wb / 2 - (kind === 'chopper' ? 0.35 : 0.14)); f.rotation.x = kind === 'chopper' ? 0.5 : 0.28; lean.add(f)
  }
  const bar = new THREE.Mesh(new THREE.CylinderGeometry(0.022, 0.022, kind === 'sportbike' ? 0.55 : 0.8, 6), chrome); bar.rotation.z = Math.PI / 2
  bar.position.set(0, cfg.bar, cfg.wb / 2 - (kind === 'chopper' ? 0.62 : 0.3)); lean.add(bar)
  const lamp = new THREE.Mesh(new THREE.SphereGeometry(0.11, 10, 8), new THREE.MeshBasicMaterial({ color: 0xfff6c8 })); lamp.position.set(0, cfg.bar - 0.2, cfg.wb / 2 + 0.05); lean.add(lamp)
  const tailL = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.06, 0.05), new THREE.MeshBasicMaterial({ color: 0xff2a2a })); tailL.position.set(0, cfg.r + 0.62, -cfg.wb / 2 - 0.1); lean.add(tailL)
  const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.065, 0.9, 8), chrome); pipe.rotation.x = Math.PI / 2; pipe.position.set(0.2, cfg.r + 0.12, -cfg.wb * 0.25); lean.add(pipe)
  // Fahrer
  const back = kind === 'chopper' ? -0.35 : kind === 'sportbike' ? 0.5 : 0.15
  const torso = new THREE.Mesh(new RoundedBoxGeometry(0.34, 0.5, 0.26, 3, 0.1), suit); torso.position.set(0, cfg.r + 0.98, -cfg.wb * 0.12 + back * 0.15); torso.rotation.x = back; lean.add(torso)
  const head = new THREE.Mesh(new THREE.SphereGeometry(0.15, 14, 12), helm); head.position.set(0, cfg.r + 1.4, -cfg.wb * 0.06 + back * 0.35); lean.add(head)
  const visor = new THREE.Mesh(new THREE.BoxGeometry(0.2, 0.06, 0.1), dark); visor.position.set(0, cfg.r + 1.4, -cfg.wb * 0.06 + back * 0.35 + 0.12); lean.add(visor)
  for (const sx of [-0.2, 0.2]) {
    const arm = new THREE.Mesh(new THREE.CylinderGeometry(0.055, 0.05, 0.62, 8), suit)
    arm.position.set(sx, (cfg.r + 1.05 + cfg.bar) / 2 - 0.05, cfg.wb * 0.02 + 0.12); arm.rotation.x = 1.0; arm.rotation.z = sx > 0 ? -0.12 : 0.12; lean.add(arm)
    const leg = new THREE.Mesh(new THREE.CylinderGeometry(0.07, 0.06, 0.62, 8), suit)
    leg.position.set(sx * 1.05, cfg.r + 0.42, -cfg.wb * 0.04); leg.rotation.x = -0.9; lean.add(leg)
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(0.9, cfg.wb + 0.9), new THREE.MeshBasicMaterial({ color: 0x000000, transparent: true, opacity: 0.3, depthWrite: false }))
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.07; g.add(sh)
  if (!isMe) g.add(nameSprite(THREE, name, 2.9))
  g.userData.wheels = wheels
  g.userData.wheelR = cfg.r
  g.userData.lean = lean
  g.userData.paint = paint
  g.userData.paint0 = new THREE.Color(color)
  g.userData.body = tank
  g.userData.len = cfg.wb + 0.8
  g.userData.wid = 0.8
  if (hyper) {
    // Hyper-Bike: Neonstreifen, Heckflügel und Doppelauspuff
    const neon = new THREE.MeshBasicMaterial({ color: 0x38f8ff })
    const st1 = new THREE.Mesh(new THREE.BoxGeometry(0.06, 0.04, 1.5), neon); st1.position.set(0, 0.78, 0.1); lean.add(st1)
    const wing = new THREE.Mesh(new THREE.BoxGeometry(0.6, 0.04, 0.2), dark); wing.position.set(0, 0.95, -0.85); lean.add(wing)
    for (const sx of [-0.1, 0.1]) { const pipe = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.06, 0.5, 8), chrome); pipe.rotation.x = Math.PI / 2; pipe.position.set(sx, 0.4, -0.9); lean.add(pipe) }
  }
  return g
}

/** Weicher Fleck unter dem Fahrzeug (Umgebungsverdeckung) */
let shadeTex: T.CanvasTexture | null = null
function groundShade(THREE: THREE, g: T.Object3D, w: number, l: number): void {
  if (!shadeTex) {
    const c = document.createElement('canvas'); c.width = c.height = 64
    const x = c.getContext('2d')!, d = x.createImageData(64, 64)
    for (let i = 0; i < 4096; i++) { const u = Math.abs((i % 64) - 31.5) / 32, v = Math.abs(Math.floor(i / 64) - 31.5) / 32; d.data[i * 4 + 3] = 255 * Math.max(0, 1 - Math.pow(u, 5)) * Math.max(0, 1 - Math.pow(v, 7)) }
    x.putImageData(d, 0, 0); shadeTex = new THREE.CanvasTexture(c)
  }
  const sh = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ color: 0x000000, map: shadeTex, transparent: true, opacity: 0.5, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3, polygonOffsetUnits: -3 }))
  sh.rotation.x = -Math.PI / 2; sh.position.y = 0.05; g.add(sh)
}

/** Form je Modell: Neigung der Scheiben, Bug- und Heckhöhe */
const FORM: Record<string, Partial<CarShape>> = {
  kleinwagen: { rakeF: 0.75, rakeR: 0.3, nose: 0.74, tail: 0.95, cabLen: 2.6, cabZ: -0.35 }, limousine: { rakeF: 0.85, rakeR: 0.8, nose: 0.78, tail: 0.9, cabLen: 2.9 }, kombi: { rakeF: 0.85, rakeR: 0.35, nose: 0.78, tail: 0.96 },
  suv: { rakeF: 0.7, rakeR: 0.35, nose: 0.84, tail: 0.97, rim: 'truck' }, pickup: { rakeF: 0.55, rakeR: 0.15, nose: 0.88, tail: 0.98, rim: 'truck' }, cabrio: { nose: 0.74, tail: 0.9 }, sportwagen: { rakeF: 0.95, rakeR: 1.05, nose: 0.62, tail: 0.98, cabLen: 2.7, cabZ: -0.35 },
  bus: { box: true, rakeF: 0.2, rakeR: 0.06, nose: 1, tail: 1, rim: 'truck' }, oldtimer: { rakeF: 0.3, rakeR: 0.4, nose: 0.9, tail: 0.84, rim: 'classic' }, monstertruck: { rakeF: 0.5, rakeR: 0.2, nose: 0.86, tail: 0.96, rim: 'truck' }, muscle: { rakeF: 0.7, rakeR: 1.0, nose: 0.86, tail: 0.95, cabLen: 2.4 },
  rallye: { rakeF: 0.75, rakeR: 0.4, nose: 0.76, tail: 0.96, cabLen: 2.5 }, gt: { rakeF: 1.0, rakeR: 1.1, nose: 0.62, tail: 1, cabLen: 2.6, cabZ: -0.4 }, hypercar: { rakeF: 1.0, rakeR: 1.15, nose: 0.55, tail: 1.06, cabLen: 2.5, cabZ: 0.05 }, roadster: { nose: 0.66, tail: 0.98 },
  swat: { box: true, rakeF: 0.35, rakeR: 0.05, nose: 0.97, tail: 1, rim: 'truck' }, firetruck: { box: true, rakeF: 0.25, rakeR: 0.05, nose: 1, tail: 1, rim: 'truck' }, ambulance: { box: true, rakeF: 0.5, rakeR: 0.05, nose: 0.94, tail: 1, rim: 'truck' },
}
function shapeOf(kind: string, b: Body): CarShape {
  const c = b.wheelR * 0.75, ax = b.len / 2 - b.wheelR * 1.5
  return { len: b.len, wid: b.wid, floor: c * 0.82, belt: c + b.hgt, cabLen: b.cabLen, cabH: b.cabH, cabZ: b.cabZ, rakeF: 0.7, rakeR: 0.5, nose: 0.78, tail: 0.94, wheelR: b.wheelR, wheelW: b.wheelW ?? (b.tall ? 0.34 : 0.27), axF: ax - 0.12, axR: -ax + 0.08, open: b.open, ...FORM[kind] }
}

/** Admin-Supercar: flaches Coupé mit Fließheck, breiten Hüften und Heckflügel (eigener Entwurf). */
function buildSupercar(THREE: THREE, color: string, name: string, isMe: boolean): T.Group {
  const L = 4.55, W = 1.96, g = new THREE.Group()
  const p = buildCarParts(THREE, 'supercar', { len: L, wid: W, floor: 0.19, belt: 0.74, cabLen: 2.75, cabH: 0.46, cabZ: -0.28, rakeF: 1.05, rakeR: 1.3, nose: 0.58, tail: 1.04, wheelR: 0.36, wheelW: 0.33, axF: 1.36, axR: -1.34 }, color)
  g.add(...p.group.children)
  const wing = new THREE.Mesh(new RoundedBoxGeometry(W * 0.92, 0.045, 0.36, 3, 0.02), p.dark); wing.position.set(0, 1.08, -L / 2 + 0.22); wing.rotation.x = 0.12; g.add(wing)
  for (const sx of [-0.55, 0.55]) { const st = new THREE.Mesh(new THREE.BoxGeometry(0.04, 0.32, 0.18), p.dark); st.position.set(sx, 0.91, -L / 2 + 0.26); g.add(st) }
  for (const sx of [-1, 1]) { const it = new THREE.Mesh(new RoundedBoxGeometry(0.06, 0.2, 0.5, 2, 0.02), p.dark); it.position.set(sx * W * 0.485, 0.52, -0.62); g.add(it) }
  const split = new THREE.Mesh(new RoundedBoxGeometry(W * 0.94, 0.04, 0.34, 2, 0.015), p.dark); split.position.set(0, 0.16, L / 2 - 0.06); g.add(split)
  groundShade(THREE, g, W * 1.25, L * 1.12)
  if (!isMe) g.add(nameSprite(THREE, name, 2.6))
  Object.assign(g.userData, { wheels: p.wheels, wheelR: 0.36, paint: p.paint, paint0: new THREE.Color(color), body: p.body, len: L, wid: W })
  addJets(THREE, g, L, W)
  return g
}

function buildSkierNamed(THREE: THREE, color: string, name: string, isMe: boolean): T.Group { const g = buildSkier(THREE, color); if (!isMe) g.add(nameSprite(THREE, name, 2.2)); return g }
function buildCity(THREE: THREE, scene: T.Scene, ground: T.Mesh, night: boolean, stages: Stages): { shops: ShopFx; smashGlass: RaceScene['smashGlass']; showInterior: RaceScene['showInterior']; setVault: RaceScene['setVault']; setNight: (n: number) => void; refreshInterior: () => void; tickLake: (ms: number) => void; decorHide: (b: Bld, on: boolean) => void; hideBuilding: (b: Bld, on: boolean) => void } {
  const asphaltMat = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x46484c, roughness: 0.92 }), 'asphalt', { bump: 0.012, macro: 0.7, tint: 0.7, snow: true })
  ground.material = asphaltMat
  const P = CITY.pitch
  // Mittelstriche: gestrichelt, ein Instanz-Mesh
  const seg = Math.floor((CITY.half * 2) / 10)
  const dash = new THREE.InstancedMesh(new THREE.BoxGeometry(0.35, 0.02, 4), new THREE.MeshStandardMaterial({ color: 0xc4c6c2, roughness: 0.85 }), (2 * CITY.K + 1) * seg * 2)
  const m4 = new THREE.Matrix4(), q = new THREE.Quaternion(), qy = new THREE.Quaternion().setFromAxisAngle(new THREE.Vector3(0, 1, 0), Math.PI / 2)
  let n = 0
  for (let k = -CITY.K; k <= CITY.K; k++) for (let i = 0; i < seg; i++) {
    const t = -CITY.half + 5 + i * 10
    if (!inLakeArea(k * P, t, -3)) { m4.compose(new THREE.Vector3(k * P, 0.04, t), q.identity(), new THREE.Vector3(1, 1, 1)); dash.setMatrixAt(n++, m4) }
    if (!inLakeArea(t, k * P, -3)) { m4.compose(new THREE.Vector3(t, 0.04, k * P), qy, new THREE.Vector3(1, 1, 1)); dash.setMatrixAt(n++, m4) }
  }
  dash.count = n; scene.add(dash)
  // Fahrbahnmarkierungen: durchgezogene Randlinien, Zebrastreifen und Haltelinien an jeder Kreuzung (eine Instanz-Menge)
  {
    const HW = (P - 90) / 2 // halbe Straßenbreite
    const items: Array<[number, number, number, number, number]> = [] // x, z, breite x, tiefe z, (unused)
    const addBox = (x: number, z: number, sx: number, sz: number) => { if (!inLakeArea(x, z, -2)) items.push([x, z, sx, sz, 0]) }
    for (let a = -CITY.K; a <= CITY.K; a++) {
      for (let b = -CITY.K; b < CITY.K; b++) {
        const z0 = b * P + HW + 1, len = P - 2 * HW - 2
        for (const sd of [-1, 1]) for (let q = 0; q < 11; q++) { const c = z0 + ((q + 0.5) * len) / 11, sl = len / 11; addBox(a * P + sd * (HW - 1.2), c, 0.22, sl); addBox(c, a * P + sd * (HW - 1.2), sl, 0.22) }
      }
    }
    for (let a = -CITY.K; a <= CITY.K; a++) for (let b = -CITY.K; b <= CITY.K; b++) {
      const cx = a * P, cz = b * P
      for (const [dx, dz] of [[1, 0], [-1, 0], [0, 1], [0, -1]] as const) {
        if (Math.abs(cx + dx * P) > CITY.half || Math.abs(cz + dz * P) > CITY.half) continue
        // Zebrastreifen quer zur Fahrtrichtung, knapp vor der Kreuzung
        for (let k = -5; k <= 5; k++) {
          const along = HW + 3.2, lateral = k * 2.4
          if (dx !== 0) addBox(cx + dx * along, cz + lateral, 3.2, 1.2); else addBox(cx + lateral, cz + dz * along, 1.2, 3.2)
        }
        // Haltelinie (nur auf der rechten Fahrbahnhälfte, 0,5 m breit)
        const sl = HW + 5.8
        if (dx !== 0) addBox(cx + dx * sl, cz - dx * HW / 2, 0.5, HW - 1.5); else addBox(cx + dz * HW / 2 * -1, cz + dz * sl, HW - 1.5, 0.5)
      }
    }
    const mk = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 0.02, 1), new THREE.MeshStandardMaterial({ color: 0xc4c6c2, roughness: 0.85 }), items.length)
    mk.userData.noCast = true
    items.forEach((it, i) => { m4.compose(new THREE.Vector3(it[0], 0.041, it[1]), q.identity(), new THREE.Vector3(it[2], 1, it[3])); mk.setMatrixAt(i, m4) })
    mk.frustumCulled = false; scene.add(mk)
  }

  const pal = [0xd3c8b4, 0x94503d, 0xc7ad82, 0x9aa1a6, 0xb5ab9a, 0xa5684a].map((c) => new THREE.Color(c).multiplyScalar(night ? 0.6 : 1))
  pois() // färbt die Wände der Läden um (b.col), bevor die Außenwände gebaut werden
  const { buildings, parks } = city()
  const nightHooks: Array<(n: number) => void> = []
  let hideOuterWindows: (b: Bld | null) => void = () => undefined
  let setWinHidden: (b: Bld, on: boolean) => void = () => undefined
  let setFacHidden: (b: Bld, on: boolean) => void = () => undefined
  const lakeFx = buildLake(THREE, scene, night)
  let portFx: ReturnType<typeof buildPort> | undefined, skiFx: ReturnType<typeof buildSkiArea> | undefined, transitFx: ReturnType<typeof buildTransit> | undefined
  nightHooks.push(buildStreetLamps(THREE, scene))
  const pos: number[] = [], uv: number[] = [], col: number[] = [], idx: number[] = [], nor: number[] = [], kinds: number[] = []
  // Wandart je Haus: 0 Putz, 1 Ziegel, 2 Betonplatten
  let wallKind = 0
  const face = (p: number[][], nrm: number[], u: number, v: number, c: T.Color) => {
    const b = pos.length / 3
    const uvs = [[0, 0], [u, 0], [u, v], [0, v]]
    p.forEach((a, i) => { pos.push(...a); nor.push(...nrm); uv.push(...uvs[i]); col.push(c.r, c.g, c.b); kinds.push(wallKind) })
    idx.push(b, b + 1, b + 2, b, b + 2, b + 3)
  }
  // feste Wandfarben (Läden, Wachen) etwas weniger knallig
  const calm = (c: T.Color) => { const q = { h: 0, s: 0, l: 0 }; c.getHSL(q); return c.setHSL(q.h, q.s * 0.6, q.l * 0.9) }
  const ranges = new Map<Bld, [number, number]>(), fronts = new Map<Bld, Front>()
  for (const b of buildings) if (isHome(b)) fronts.set(b, frontOf(b))
  for (const b of buildings) {
    const vStart = pos.length / 3
    if (b.hid) { ranges.set(b, [vStart, vStart]); continue }
    wallKind = b.col !== undefined ? (b.kind ? 2 : 0) : [0, 1, 0, 2, 0, 1][b.c]
    const x0 = b.x - b.w / 2, x1 = b.x + b.w / 2, z0 = b.z - b.d / 2, z1 = b.z + b.d / 2, h = b.h, c = b.col !== undefined ? calm(new THREE.Color(b.col)) : pal[b.c], y0 = b.lo ?? 0
    const tw = b.w / 6, td = b.d / 6, th = (h - y0) / 6
    const fr = fronts.get(b)
    if (fr) for (const q of fr.segs) {
      // je Hausteil eine Wandfläche mit eigener Farbe und eigenem Material
      wallKind = q.kind; const cc = new THREE.Color(q.color).multiplyScalar(night ? 0.6 : 1), A = [q.wx + q.tx * q.u0, q.wz + q.tz * q.u0], B = [q.wx + q.tx * q.u1, q.wz + q.tz * q.u1], [L, R] = q.nx > 0 || q.nz < 0 ? [B, A] : [A, B]
      face([[L[0], y0, L[1]], [R[0], y0, R[1]], [R[0], h, R[1]], [L[0], h, L[1]]], [q.nx, 0, q.nz], tw, th, cc)
    } else {
    face([[x0, y0, z1], [x1, y0, z1], [x1, h, z1], [x0, h, z1]], [0, 0, 1], tw, th, c)
    face([[x1, y0, z0], [x0, y0, z0], [x0, h, z0], [x1, h, z0]], [0, 0, -1], tw, th, c)
    face([[x1, y0, z1], [x1, y0, z0], [x1, h, z0], [x1, h, z1]], [1, 0, 0], td, th, c)
    face([[x0, y0, z0], [x0, y0, z1], [x0, h, z1], [x0, h, z0]], [-1, 0, 0], td, th, c)
    }
    if (y0 > 0) face([[x0, y0, z0], [x1, y0, z0], [x1, y0, z1], [x0, y0, z1]], [0, -1, 0], 0.01, 0.01, c.clone().multiplyScalar(0.4))
    wallKind = 2
    face([[x0, h, z1], [x1, h, z1], [x1, h, z0], [x0, h, z0]], [0, 1, 0], 0.01, 0.01, c.clone().multiplyScalar(0.55))
    ranges.set(b, [vStart, pos.length / 3])
  }
  const bg = new THREE.BufferGeometry()
  bg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); bg.setAttribute('normal', new THREE.Float32BufferAttribute(nor, 3))
  bg.setAttribute('uv', new THREE.Float32BufferAttribute(uv, 2)); bg.setAttribute('color', new THREE.Float32BufferAttribute(col, 3)); bg.setAttribute('kind', new THREE.Float32BufferAttribute(kinds, 1)); bg.setIndex(idx)
  scene.add(new THREE.Mesh(bg, withSurface(THREE, new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.9 }), 'plaster', { more: ['brick', 'concrete'], bump: 0.03, tint: 0.75, macro: 0.45 })))
  // Türen an der Fassade (Rahmen + dunkle Öffnung) für jedes begehbare Haus
  {
    const dp: number[] = [], di: number[] = [], dc: number[] = []
    for (const b of buildings) {
      if (b.lo !== undefined || b.hid || (b.col !== undefined && !b.kind)) continue
      const d = layoutOf(b).door, tx = d.nz !== 0 ? 1 : 0, tz = d.nx !== 0 ? 1 : 0
      const quad = (hw: number, hgt: number, off: number, col: number[]) => {
        const o = dp.length / 3
        const px = d.x + d.nx * off, pz = d.z + d.nz * off
        const pts = [[-hw, 0], [hw, 0], [hw, hgt], [-hw, hgt]]
        // Reihenfolge so, dass die Vorderseite nach außen zeigt
        const fl = d.nz < 0 || d.nx > 0 ? false : true
        const seq = fl ? pts : [...pts].reverse()
        for (const [u, v] of seq) { dp.push(px + tx * u, v, pz + tz * u); dc.push(...col) }
        di.push(o, o + 1, o + 2, o, o + 2, o + 3)
      }
      quad(1.5, 2.8, 0.05, [0.08, 0.06, 0.05])
    }
    const dg = new THREE.BufferGeometry()
    dg.setAttribute('position', new THREE.Float32BufferAttribute(dp, 3)); dg.setAttribute('color', new THREE.Float32BufferAttribute(dc, 3)); dg.setIndex(di)
    scene.add(new THREE.Mesh(dg, new THREE.MeshBasicMaterial({ vertexColors: true, side: THREE.FrontSide, polygonOffset: true, polygonOffsetFactor: -2, polygonOffsetUnits: -2 })))
  }
  // Fassadenschmuck und Dächer: je 120-m-Block ein Mesh, damit nur das Sichtbare gezeichnet wird
  const roofWins = new Map<Bld, Win[]>()
  {
    const cells = new Map<string, { g: FacadeGeo; at: Map<Bld, [number, number]> }>(), where = new Map<Bld, { p: T.BufferAttribute; a: number; b: number }>(), mat = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.85 })
    withSurface(THREE, mat, 'plaster', { bump: 0.01, tint: 0.35, macro: 0.25, snow: true })
    for (const b of buildings) {
      const fr = fronts.get(b); if (!fr && !wantsFacade(b)) continue
      const k = `${Math.floor(b.x / P)},${Math.floor(b.z / P)}`; let c = cells.get(k); if (!c) cells.set(k, (c = { g: { pos: [], nor: [], col: [], idx: [] }, at: new Map() }))
      const a0 = c.g.pos.length / 3; if (fr) { const w: Win[] = []; buildFront(b, fr, c.g, w, night ? 0.6 : 1); roofWins.set(b, w) } else facadeFor(b, b.lo !== undefined ? null : layoutOf(b).door, c.g, night ? 0.6 : 1)
      c.at.set(b, [a0, c.g.pos.length / 3])
    }
    for (const c of cells.values()) {
      const geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(c.g.pos, 3)); geo.setAttribute('normal', new THREE.Float32BufferAttribute(c.g.nor, 3)); geo.setAttribute('color', new THREE.Float32BufferAttribute(c.g.col, 3)); geo.setIndex(c.g.idx)
      scene.add(new THREE.Mesh(geo, mat)); for (const [b, [a, e]] of c.at) where.set(b, { p: geo.getAttribute('position') as T.BufferAttribute, a, b: e })
    }
    const saved = new Map<Bld, Float32Array>()
    setFacHidden = (b, on) => {
      const r = where.get(b); if (!r) return
      const arr = r.p.array as Float32Array
      if (on && !saved.has(b)) { saved.set(b, arr.slice(r.a * 3, r.b * 3)); arr.fill(0, r.a * 3, r.b * 3); r.p.needsUpdate = true }
      else if (!on && saved.has(b)) { arr.set(saved.get(b)!, r.a * 3); saved.delete(b); r.p.needsUpdate = true }
    }
    // Ladenschilder: ein Bild mit allen Namen, je Schild ein Ausschnitt
    const cv = document.createElement('canvas'); cv.width = 1024; cv.height = 1024; const cg = cv.getContext('2d')
    if (cg) SIGNS.forEach((t, i) => { const y = (i % 16) * 64; cg.fillStyle = ['#2f5a45', '#7a2e28', '#2d4a66', '#5b4530', '#3a3a3d'][(i + 1) % 5]; cg.fillRect(0, y, 1024, 64); cg.fillStyle = '#f6ecd2'; cg.font = '700 46px Georgia, serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText(t, 512, y + 34, 900) })
    const sp: number[] = [], su: number[] = [], sn: number[] = [], si: number[] = []
    for (const f of fronts.values()) for (const q of f.signs) { const tx = Math.abs(q.nz), tz = Math.abs(q.nx), s0 = q.nx > 0 || q.nz < 0 ? -1 : 1, o = sp.length / 3, v = 1 - (q.n + 1) / 16; for (const [u, w, uu, vv] of [[-1, -1, 0, 0], [1, -1, 1, 0], [1, 1, 1, 1], [-1, 1, 0, 1]] as const) { sp.push(q.x + tx * s0 * u * q.w / 2 + q.nx * 0.27, q.y + w * 0.24, q.z + tz * s0 * u * q.w / 2 + q.nz * 0.27); su.push(uu, v + vv / 16); sn.push(q.nx, 0, q.nz) } si.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    const sg = new THREE.BufferGeometry(); sg.setAttribute('position', new THREE.Float32BufferAttribute(sp, 3)); sg.setAttribute('uv', new THREE.Float32BufferAttribute(su, 2)); sg.setAttribute('normal', new THREE.Float32BufferAttribute(sn, 3)); sg.setIndex(si)
    const tx = new THREE.CanvasTexture(cv); tx.colorSpace = THREE.SRGBColorSpace; tx.anisotropy = 4; const sm = new THREE.MeshStandardMaterial({ map: tx, emissive: 0xffffff, emissiveMap: tx, emissiveIntensity: 0.15, roughness: 0.6 }); sm.userData.shared = true
    scene.add(new THREE.Mesh(sg, sm)); nightHooks.push((n) => { sm.emissiveIntensity = 0.15 + 0.7 * n })
  }
  const smashGlass = baked(THREE, scene, () => bankDecor(THREE, scene, night))
  // Fenster auf allen Etagen als Instanzen: Rahmenkasten und Glas (weit sichtbar), Sprossen/Bänke/Verdachung/Läden (nur nah).
  // Beim Betreten eines Hauses werden dessen Außenfenster ausgeblendet (von innen sieht man durch die Wandöffnungen hinaus).
  {
    const ST = 12 // x, y, z, Sinus, Kosinus, sx, sy, sz, r, g, b, –
    class List { d: number[] = []; get n() { return this.d.length / ST } add(x: number, y: number, z: number, nx: number, nz: number, sx: number, sy: number, sz: number, c: number, m = 1) { this.d.push(x, y, z, nx, nz, sx, sy, sz, (((c >> 16) & 255) / 255) * m, (((c >> 8) & 255) / 255) * m, ((c & 255) / 255) * m, 0) } }
    const frames = new List(), glass = new List(), lit = new List(), alt = new List(), mod = new List(), shut = new List(), pil = new List(), lists = [frames, glass, lit, alt, mod, shut, pil], at = new Map<Bld, number[]>()
    let seed = 7
    const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647 }
    for (const b of buildings) {
      const fr = fronts.get(b); if (!fr && !windowsWanted(b)) continue
      const a = lists.map((l) => l.n)
      const put = (w: Win) => {
        const o = w.type === 'laden' ? 0.02 : 0.08, X = (k: number) => w.x + w.nx * k, Z = (k: number) => w.z + w.nz * k, v = 0.55 + rnd() * 0.45
        frames.add(X(o), w.y, Z(o), w.nx, w.nz, w.w + 0.2, w.h + 0.2, 0.2, w.frame)
        glass.add(X(o + 0.03), w.y, Z(o + 0.03), w.nx, w.nz, w.w, w.h, 0.2, 0xffffff, v)
        if (rnd() < (w.type === 'laden' ? 0.8 : 0.3)) lit.add(X(o + 0.035), w.y, Z(o + 0.035), w.nx, w.nz, w.w, w.h, 0.2, 0xffd680, w.type === 'laden' ? 0.8 : 0.6 + rnd() * 0.4)
        if (w.type === 'alt') { alt.add(X(o + 0.1), w.y, Z(o + 0.1), w.nx, w.nz, w.w / 1.42, w.h / 1.95, 1, 0xe6e2d8); if (w.shutter !== undefined) shut.add(X(o + 0.08), w.y, Z(o + 0.08), w.nx, w.nz, w.w / 1.42, w.h / 1.95, 1, w.shutter) }
        else mod.add(X(o + 0.12), w.y, Z(o + 0.12), w.nx, w.nz, w.w, w.h, 1, w.frame)
      }
      if (fr) { for (const w of fr.wins) put(w); for (const w of roofWins.get(b) ?? []) put(w) }
      else {
        const g0 = windowSlots(b, true), g1 = windowSlots(b, false), nf = Math.max(1, Math.floor((b.h - 0.4) / layoutOf(b).fh))
        for (let k = 0; k < nf; k++) for (const sl of k === 0 ? g0 : g1) put({ x: sl.x, y: winY(b, k), z: sl.z, nx: sl.nx, nz: sl.nz, w: WIN.gw, h: WIN.gh, type: 'modern', frame: b.c % 2 ? 0xd1cfc4 : 0x2a2c2f })
        for (const sx of [-1, 1]) for (const sz of [-1, 1]) pil.add(b.x + (sx * b.w) / 2, b.h / 2, b.z + (sz * b.d) / 2, 0, 1, 0.8, b.h, 0.8, 0xccc4b2)
      }
      at.set(b, a.flatMap((q, i) => [q, lists[i].n]))
    }
    const box5 = (l: Array<[number, number, number, number, number, number]>) => { const g: FacadeGeo = { pos: [], nor: [], col: [], idx: [] }; for (const [x, y, z, sx, sy, sz] of l) addBox(g, x, y, z, sx, sy, sz, 0xffffff); const e = new THREE.BufferGeometry(); e.setAttribute('position', new THREE.Float32BufferAttribute(g.pos, 3)); e.setAttribute('normal', new THREE.Float32BufferAttribute(g.nor, 3)); e.setIndex(g.idx); return e }
    const mk = (l: List, geo: T.BufferGeometry, mat: T.Material) => {
      const n = l.n, im = new THREE.InstancedMesh(geo, mat, Math.max(1, n)), m = im.instanceMatrix.array as Float32Array, c = new Float32Array(Math.max(1, n) * 3), d = l.d
      for (let i = 0; i < n; i++) { const q = i * ST, o = i * 16, s0 = d[q + 3], c0 = d[q + 4]; m[o] = c0 * d[q + 5]; m[o + 2] = -s0 * d[q + 5]; m[o + 5] = d[q + 6]; m[o + 8] = s0 * d[q + 7]; m[o + 10] = c0 * d[q + 7]; m[o + 12] = d[q]; m[o + 13] = d[q + 1]; m[o + 14] = d[q + 2]; m[o + 15] = 1; c[i * 3] = d[q + 8]; c[i * 3 + 1] = d[q + 9]; c[i * 3 + 2] = d[q + 10] }
      im.count = n; im.instanceColor = new THREE.InstancedBufferAttribute(c, 3); im.instanceMatrix.needsUpdate = true; im.frustumCulled = false; scene.add(im); return im
    }
    const dim = night ? 0.6 : 1, unit = new THREE.BoxGeometry(1, 1, 1), paint = new THREE.MeshStandardMaterial({ roughness: 0.75, color: new THREE.Color(dim, dim, dim) }), glassMat = new THREE.MeshStandardMaterial({ color: 0x9db0bd, roughness: 0.05, metalness: 0.9, envMapIntensity: 1.3 }), litMat = new THREE.MeshBasicMaterial({ color: 0x000000 })
    paint.userData.shared = true
    const ims = [mk(frames, unit, paint), mk(glass, unit, glassMat), mk(lit, unit, litMat),
      // Altbau: Mittelsprosse, Kämpfer, Gewände, Fensterbank, Verdachung
      mk(alt, box5([[0, -0.15, 0.03, 0.07, 1.6, 0.05], [0, 0.5, 0.03, 1.42, 0.07, 0.05], [-0.82, 0, 0.02, 0.2, 2.1, 0.08], [0.82, 0, 0.02, 0.2, 2.1, 0.08], [0, -1.07, 0.1, 2, 0.12, 0.24], [0, 1.13, 0.05, 1.86, 0.22, 0.14], [0, 1.28, 0.1, 2.08, 0.09, 0.26]]), paint),
      // Neubau: Mittelsprosse und schmale Bank (Breite/Höhe je Fenster gestreckt)
      mk(mod, box5([[0, 0, 0.02, 0.022, 1, 0.05], [0, -0.52, 0.06, 1.04, 0.045, 0.16]]), paint),
      mk(shut, box5([[-1.13, 0, 0.05, 0.66, 2, 0.06], [1.13, 0, 0.05, 0.66, 2, 0.06]]), paint), mk(pil, unit, paint)]
    const litM = ims[2]; litM.userData.noTile = true; for (const k of [0, 3, 4, 5]) ims[k].userData.fine = true; for (const k of [3, 4, 5]) ims[k].userData.near = 250
    // Tag/Nacht: Glas dunkelt ab, ein Teil der Fenster leuchtet warm
    nightHooks.push((n) => { const v = 1 - 0.78 * n; glassMat.envMapIntensity = 0.4 + 0.95 * v; litMat.color.setRGB(n, n * 0.85, n * 0.5); litM.visible = n > 0.03 })
    nightHooks[nightHooks.length - 1](night ? 1 : 0)
    // Häuser ausblenden: `inside` = man steht darin, `gone` = durch eine Villa o. Ä. ersetzt
    const kept = new Map<Bld, Float32Array[]>(), gone = new Set<Bld>(); let inside: Bld | null = null
    const apply = (b: Bld) => {
      const r = at.get(b); if (!r) return
      const off = gone.has(b) || inside === b
      if (off && !kept.has(b)) kept.set(b, ims.map((im, i) => { const m = im.instanceMatrix.array as Float32Array, s = m.slice(r[i * 2] * 16, r[i * 2 + 1] * 16); if (s.length) { m.fill(0, r[i * 2] * 16, r[i * 2 + 1] * 16); im.instanceMatrix.needsUpdate = true } return s }))
      else if (!off && kept.has(b)) { kept.get(b)!.forEach((s, i) => { if (s.length) { (ims[i].instanceMatrix.array as Float32Array).set(s, r[i * 2] * 16); ims[i].instanceMatrix.needsUpdate = true } }); kept.delete(b) }
    }
    setWinHidden = (b, on) => { if (on) gone.add(b); else gone.delete(b); apply(b) }
    hideOuterWindows = (b) => { if (inside === b) return; const was = inside; inside = b; if (was) apply(was); if (b) apply(b); if (was) setFacHidden(was, gone.has(was)); if (b) setFacHidden(b, true) }
  }
  const houseDecor = buildHouseDecor(THREE, scene, night, buildings)
  const shops = buildShops(THREE, scene, stages)
  baked(THREE, scene, () => {
    armyDecor(THREE, scene, night, buildings)
    blockDecor(THREE, scene, night, POLICE, false); blockDecor(THREE, scene, night, HOSPITAL, true); blockDecor(THREE, scene, night, FIRE, false, true)
  })
  const viewer = makeInteriorViewer(THREE, scene, { geo: bg, ranges }, night)
  const wallMats = pal.map((c) => new THREE.MeshStandardMaterial({ color: c, roughness: 0.85, side: THREE.DoubleSide }))
  const policeWall = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xc7d6f5).multiplyScalar(night ? 0.6 : 1), roughness: 0.85, side: THREE.DoubleSide })
  const hospWall = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xf1f5f9).multiplyScalar(night ? 0.6 : 1), roughness: 0.85, side: THREE.DoubleSide })
  const bankWall = new THREE.MeshStandardMaterial({ color: new THREE.Color(0xdbeafe).multiplyScalar(night ? 0.6 : 1), roughness: 0.2, side: THREE.DoubleSide, transparent: true, opacity: 0.14, depthWrite: false })
  const villaWall = new THREE.MeshStandardMaterial({ color: 0xbfe3f5, transparent: true, opacity: 0.16, roughness: 0.05, metalness: 0.3, side: THREE.DoubleSide, depthWrite: false })
  const hideBuilding = (b: Bld, on: boolean) => { viewer.setHidden(b, on); setWinHidden(b, on); setFacHidden(b, on) }
  const wallFor = (b: Bld): T.Material => (houseStyles.get(houseId(b)) === 'villa' ? villaWall : b.kind === 'police' ? policeWall : b.kind === 'hospital' || b.kind === 'fire' ? hospWall : b.kind === 'bank' ? bankWall : wallMats[b.c])
  const showInterior: RaceScene['showInterior'] = (b0) => { const b = (b0 as Bld | null)?.shop ? null : b0; hideOuterWindows(b as Bld | null); viewer.show(b as Bld | null, b ? wallFor(b as Bld) : wallMats[0]) }

  // Gehwege unter jedem Block (hellgrau, leicht erhöht) und Parks
  const walk = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x8d8c88, roughness: 0.95 }), 'concrete', { scale: 3, bump: 0.02, tint: 0.6, snow: true })
  const parkMat = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x4a5f2c, roughness: 1 }), 'grass', { bump: 0.04, tint: 0.75, macro: 0.5, snow: true })
  const slab = walkSlab(THREE, 0.25, 0.3)
  for (let kx = -CITY.K; kx < CITY.K; kx++) for (let kz = -CITY.K; kz < CITY.K; kz++) {
    const cx = P * kx + P / 2, cz = P * kz + P / 2
    const park = parks.some((p) => p.x === cx && p.z === cz)
    if (inLakeArea(cx, cz)) continue // See statt Gehweg
    if (cx === PARK.cx && cz === PARK.cz) {
      // Parkhaus-Block: Gehweg mit Loch über der Tiefgarage
      const eg = walkSlab(THREE, 0.3, 0.35, [[PARK.x0 - cx, PARK.x1 - cx, PARK.z0 - cz, PARK.z1 - cz]])
      const m = new THREE.Mesh(eg, walk); m.position.set(cx, -0.05, cz); scene.add(m)
      continue
    }
    const gar = GARAGES.find((g) => g.bx === cx && g.bz === cz)
    if (gar) {
      // Garagen-Block: Gehweg mit Loch über der Rampe, sonst sähe man die Einfahrt nicht
      const tu = TUNNELS[gar.seg], hw2 = CITY.tw / 2
      const [r0, r1] = tu.r0 !== false ? [tu.a0, tu.a0 + CITY.ramp] : [tu.a1 - CITY.ramp, tu.a1]
      const [hx0, hx1, hz0, hz1] = tu.dir === 'x' ? [r0, r1, tu.c - hw2, tu.c + hw2] : [tu.c - hw2, tu.c + hw2, r0, r1]
      const eg = walkSlab(THREE, 0.3, 0.35, [[hx0 - cx, hx1 - cx, hz0 - cz, hz1 - cz]])
      const m = new THREE.Mesh(eg, walk); m.position.set(cx, -0.05, cz); scene.add(m)
      continue
    }
    const m = new THREE.Mesh(slab, park ? parkMat : walk)
    m.position.set(cx, 0, cz); scene.add(m)
  }
  // Wäldchen: viele Bäume (Stamm + Krone) und Büsche, darin ist man versteckt
  const NT = 38, NB = 26, UP = new THREE.Vector3(0, 1, 0)
  const crownG = crownGeometry(THREE, 26), trunkG = new THREE.CylinderGeometry(0.2, 0.36, 2.4, 7), bushG = crownGeometry(THREE, 14, 11)
  const leaf = leafMaterial(THREE, false), bark = withSurface(THREE, new THREE.MeshStandardMaterial({ color: 0x4d3d2f, roughness: 1 }), 'bark', { bump: 0.05 })
  const crowns = new THREE.InstancedMesh(crownG, leaf, parks.length * NT), trunks = new THREE.InstancedMesh(trunkG, bark, parks.length * NT), bushes = new THREE.InstancedMesh(bushG, leaf, parks.length * NB)
  const leafCol = new THREE.Color()
  let tn = 0, bn = 0
  const hash = (a: number, b: number) => { const v = Math.sin(a * 12.9898 + b * 78.233) * 43758.5453; return v - Math.floor(v) }
  parks.forEach((p, pi) => {
    for (let i = 0; i < NT; i++) {
      const x = p.x + (hash(pi, i * 2) - 0.5) * (p.size - 10), z = p.z + (hash(pi, i * 2 + 1) - 0.5) * (p.size - 10), sc = 0.8 + hash(i, pi) * 0.9
      m4.compose(new THREE.Vector3(x, 1.9 * sc, z), q.identity(), new THREE.Vector3(sc, 1.6 * sc, sc)); trunks.setMatrixAt(tn, m4)
      m4.compose(new THREE.Vector3(x, 5.2 * sc, z), qy.setFromAxisAngle(UP, i), new THREE.Vector3(3.2 * sc, 3.1 * sc, 3.2 * sc)); crowns.setMatrixAt(tn, m4); crowns.setColorAt(tn++, leafCol.setRGB(0.15 + hash(i, 3) * 0.14, 0.26 + hash(i, 4) * 0.1, 0.07))
    }
    for (let i = 0; i < NB; i++) {
      const x = p.x + (hash(pi + 7, i * 3) - 0.5) * (p.size - 8), z = p.z + (hash(pi + 7, i * 3 + 1) - 0.5) * (p.size - 8), sc = 0.7 + hash(pi, i + 40) * 0.9
      m4.compose(new THREE.Vector3(x, 0.9 * sc, z), q.identity(), new THREE.Vector3(sc * 1.5, sc * 1.1, sc * 1.5)); bushes.setMatrixAt(bn, m4); bushes.setColorAt(bn++, leafCol.setRGB(0.14 + hash(i, 8) * 0.08, 0.24, 0.07))
    }
  })
  crowns.count = tn; trunks.count = tn; bushes.count = bn
  scene.add(crowns, trunks, bushes)
  // Tunnel unter der Stadt: Boden mit Rampen, Seitenwände, Lampen; die Decke ist die Unterseite des Bodens
  {
    const lp: number[] = [], li: number[] = []
    const q4 = (a: number[], b: number[], c: number[], d: number[]) => { const o = lp.length / 3; lp.push(...a, ...b, ...c, ...d); li.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    const hw = CITY.tw / 2
    // Punkt (Längs-/Querkoordinate) einer Röhre als Weltpunkt; Wandstücke in anderen Röhren (Kreuzungen) werden ausgelassen
    const P3 = (t: typeof TUNNELS[number], a: number, p: number, y: number): number[] => t.dir === 'x' ? [a, y, p] : [p, y, a]
    const inOther = (t: typeof TUNNELS[number], a: number, p: number): boolean => {
      const x = t.dir === 'x' ? a : p, z = t.dir === 'x' ? p : a
      return TUNNELS.some((o) => o !== t && o.dir !== t.dir && tunnelD(x, z) > 0 && (o.dir === 'x' ? x >= o.a0 && x <= o.a1 && Math.abs(z - o.c) < hw - 0.1 : z >= o.a0 && z <= o.a1 && Math.abs(x - o.c) < hw - 0.1))
    }
    for (const tu of TUNNELS) {
      for (let a = tu.a0; a < tu.a1; a += 1) {
        const xa = a, xb = a + 1, da = -tunnelD(...(tu.dir === 'x' ? [xa, tu.c] : [tu.c, xa]) as [number, number]), db = -tunnelD(...(tu.dir === 'x' ? [xb, tu.c] : [tu.c, xb]) as [number, number])
        q4(P3(tu, xa, tu.c - hw, da), P3(tu, xb, tu.c - hw, db), P3(tu, xb, tu.c + hw, db), P3(tu, xa, tu.c + hw, da))
        for (const sd of [-1, 1]) {
          if (inOther(tu, a + 0.5, tu.c + sd * hw)) continue
          q4(P3(tu, xa, tu.c + sd * hw, 0), P3(tu, xb, tu.c + sd * hw, 0), P3(tu, xb, tu.c + sd * hw, db), P3(tu, xa, tu.c + sd * hw, da))
        }
      }
    }
    // Stirnwände an geschlossenen Enden, die nicht in einer anderen Röhre münden
    for (const tu of TUNNELS) for (const [a, closed, sg] of [[tu.a0, tu.r0 === false, -1], [tu.a1, tu.r1 === false, 1]] as const) {
      if (!closed) continue
      const ox = tu.dir === 'x' ? a + sg * 1.5 : tu.c, oz = tu.dir === 'x' ? tu.c : a + sg * 1.5
      if (tunnelD(ox, oz) > 0) continue
      const d = tunnelD(tu.dir === 'x' ? a - sg * 3 : tu.c, tu.dir === 'x' ? tu.c : a - sg * 3)
      q4(P3(tu, a, tu.c - hw, 0), P3(tu, a, tu.c + hw, 0), P3(tu, a, tu.c + hw, -d), P3(tu, a, tu.c - hw, -d))
    }
    const lg = new THREE.BufferGeometry()
    lg.setAttribute('position', new THREE.Float32BufferAttribute(lp, 3)); lg.setIndex(li); lg.computeVertexNormals()
    const lining = new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: night ? 0x1f2937 : 0x3b4250, roughness: 0.95, side: THREE.DoubleSide })); lining.name = 'Tunnel'; lining.userData.noCast = true; scene.add(lining)
    // Lampen an der Decke und Einfahrtsschilder
    const lampM = new THREE.MeshBasicMaterial({ color: night ? 0xfde68a : 0xfff7d6 })
    for (const tu of TUNNELS) {
      const w = (a: number, p: number): [number, number] => tu.dir === 'x' ? [a, p] : [p, a]
      for (let a = tu.a0 + CITY.ramp; a <= tu.a1 - CITY.ramp; a += 16) { const l = new THREE.Mesh(new THREE.BoxGeometry(tu.dir === 'x' ? 2.5 : 1.2, 0.12, tu.dir === 'x' ? 1.2 : 2.5), lampM); const [lx, lz] = w(a, tu.c); l.position.set(lx, -0.3, lz); scene.add(l) }
      for (const [a, sg, on] of [[tu.a0, 1, tu.r0 !== false], [tu.a1, -1, tu.r1 !== false]] as const) {
        if (!on) continue
        for (const side of [-1, 1]) { const post = new THREE.Mesh(new THREE.BoxGeometry(0.6, 4, 0.6), new THREE.MeshStandardMaterial({ color: 0xf59e0b })); const [px, pz] = w(a - sg * 1.5, tu.c + side * (hw + 1)); post.position.set(px, 2, pz); scene.add(post) }
        const bar = new THREE.Mesh(new THREE.BoxGeometry(tu.dir === 'x' ? 0.6 : CITY.tw + 3, 0.8, tu.dir === 'x' ? CITY.tw + 3 : 0.6), new THREE.MeshBasicMaterial({ color: 0xf59e0b })); const [bx, bz] = w(a - sg * 1.5, tu.c); bar.position.set(bx, 4.2, bz); scene.add(bar)
      }
    }
    // Boden mit Löchern über den Rampen (sonst sähe man die Einfahrt nicht)
    const SZ = CITY.half, holes: Array<[number, number, number, number]> = [[LAKE.x0 - 11, LAKE.x1 + 11, LAKE.z0 - 11, LAKE.z1 + 11]]
    for (const tu of TUNNELS) for (const [a0, a1] of [...(tu.r0 !== false ? [[tu.a0, tu.a0 + CITY.ramp]] : []), ...(tu.r1 !== false ? [[tu.a1 - CITY.ramp, tu.a1]] : [])] as Array<[number, number]>) holes.push(tu.dir === 'x' ? [a0, a1, tu.c - hw, tu.c + hw] : [tu.c - hw, tu.c + hw, a0, a1])
    holes.push([PARK.x0, PARK.x1, PARK.z0, PARK.z1])
    ground.geometry.dispose()
    ground.geometry = groundGrid(THREE, SZ, holes); ground.rotation.set(0, 0, 0)
    ;(ground.material as T.MeshStandardMaterial).side = THREE.DoubleSide
    ground.parent?.remove(ground); ground.position.set(0, -0.05, 0); scene.add(ground)
  }
  // Garagentore: gelbes Schild über jeder Einfahrt
  for (const g of GARAGES) {
    const bar = new THREE.Mesh(new THREE.BoxGeometry(14, 1.1, 0.5), new THREE.MeshBasicMaterial({ color: 0xf59e0b }))
    bar.position.set(g.door.x, 5.4, g.door.z); if (Math.abs(g.inn.x - g.out.x) > Math.abs(g.inn.z - g.out.z)) bar.rotation.y = Math.PI / 2
    scene.add(bar)
  }
  // Parkhaus aus Metall: Ebenen, Rampenspur (Zick-Zack), Stützen, Brüstungen, P-Schild
  baked(THREE, scene, () => {
    const steel = new THREE.MeshStandardMaterial({ color: night ? 0x64748b : 0x94a3b8, roughness: 0.5, metalness: 0.35 })
    const dark = new THREE.MeshStandardMaterial({ color: 0x334155, roughness: 0.6, metalness: 0.3 })
    const { x0, x1, z0, z1, laneW, ramp, floorH, floors, under, up: upW, dn: dnW, east: eastW } = PARK
    const conc = new THREE.MeshStandardMaterial({ color: night ? 0x3b4252 : 0x6b7280, roughness: 0.9 })
    const box = (w: number, h: number, d: number, x: number, y: number, z: number, m: T.Material = steel) => { const b = new THREE.Mesh(new THREE.BoxGeometry(w, h, d), m); b.position.set(x, y, z); scene.add(b); return b }
    const xm = x0 + upW + dnW, xe = x1 - eastW, W = x1 - x0, D = z1 - z0
    const lamp = new THREE.MeshBasicMaterial({ color: 0xfff7d6 })
    for (let k = -under; k <= floors; k++) {
      const y = floorH * k
      // Westspur (Rampen hinauf/hinab): Platte nur nördlich der Rampen, ganz unten auch darunter
      box(xm - x0, 0.5, D - ramp, (x0 + xm) / 2, y - 0.25, z0 + ramp + (D - ramp) / 2)
      if (k === -under) box(xm - x0, 0.5, ramp, (x0 + xm) / 2, y - 0.25, z0 + ramp / 2)
      else if (k >= 1) box(dnW, 0.5, ramp, x0 + upW + dnW / 2, y - 0.25, z0 + ramp / 2)   // über der Abfahrt: Platte, damit man von der Mittelspur zur nächsten Rampe kommt
      // Mitte und Ost: Loch über der Abfahrt ins 2. Untergeschoss (Ebene −1)
      if (k === -1) { box(xe - xm, 0.5, D, (xm + xe) / 2, y - 0.25, (z0 + z1) / 2); box(eastW, 0.5, D - ramp, (xe + x1) / 2, y - 0.25, z0 + ramp + (D - ramp) / 2) }
      else box(x1 - xm, 0.5, D, (xm + x1) / 2, y - 0.25, (z0 + z1) / 2)
      box(W, 0.12, 0.4, (x0 + x1) / 2, y - 0.56, (z0 + z1) / 2, lamp)
      if (k <= 0) continue
      // Brüstung rund herum
      box(W, 1, 0.5, (x0 + x1) / 2, y + 0.5, z1); box(0.5, 1, D, x0, y + 0.5, (z0 + z1) / 2); box(0.5, 1, D, x1, y + 0.5, (z0 + z1) / 2); box(W, 1, 0.5, (x0 + x1) / 2, y + 0.5, z0)
    }
    // Rampen (geneigte Platten): hinauf (Westen, steigen nach Norden), Abfahrt ins 1. UG (daneben, fällt nach Norden), Abfahrt ins 2. UG (Osten, steigt nach Norden)
    const ang = Math.atan2(floorH, ramp), rl = Math.hypot(floorH, ramp)
    for (let k = 0; k < floors; k++) {
      const r = box(upW, 0.5, rl, x0 + upW / 2, floorH * k + floorH / 2 - 0.25, z0 + ramp / 2); r.rotation.x = -ang
      box(0.5, 1, rl, x0, floorH * k + floorH / 2 + 0.5, z0 + ramp / 2).rotation.x = -ang
    }
    { const r = box(dnW, 0.5, rl, x0 + upW + dnW / 2, -floorH / 2 - 0.25, z0 + ramp / 2); r.rotation.x = ang }
    { const r = box(eastW, 0.5, rl, x1 - eastW / 2, -1.5 * floorH - 0.25, z0 + ramp / 2); r.rotation.x = -ang }
    // gelb-schwarze Kanten an der Abfahrt (Randstein am Schacht, damit man sie von oben sieht)
    for (const x of [x0 + upW, xm]) box(0.5, 0.35, ramp, x, 0.18, z0 + ramp / 2, new THREE.MeshBasicMaterial({ color: 0xfacc15 }))
    // Stützen (vom 2. Untergeschoss bis zum Dach), nicht in den Rampenschächten
    for (let x = x0; x <= x1 + 0.1; x += W / 4) for (let z = z0; z <= z1 + 0.1; z += D / 4) { if (x < xm + 0.5 && z < z0 + ramp + 2) continue; box(1, floorH * (floors + under), 1, x, (floorH * (floors - under)) / 2, z, dark) }
    // Betonwände der Tiefgarage (Süden bleibt über dem Boden offen: dort liegt die Einfahrt)
    const dep = floorH * under
    for (const [w, d, x, z] of [[0.6, D, x0, (z0 + z1) / 2], [W, 0.6, (x0 + x1) / 2, z1], [W, 0.6, (x0 + x1) / 2, z0]] as const) box(w, dep, d, x, -dep / 2, z, conc)
    // Ostwand mit Tunnel-Anschluss (Ebene −1): Öffnung 12 m breit, 4 m hoch
    {
      const oz = PARK_TUNNEL.z, ow = 12, zs = z0, ze = oz - ow / 2, zs2 = oz + ow / 2
      box(0.6, dep, ze - zs, x1, -dep / 2, (zs + ze) / 2, conc); box(0.6, dep, z1 - zs2, x1, -dep / 2, (zs2 + z1) / 2, conc)
      box(0.6, dep - floorH, ow, x1, -dep + (dep - floorH) / 2, oz, conc)           // unter der Öffnung (2. UG)
      box(0.6, 0.6, ow, x1, -0.3, oz, conc)                                           // Sturz
      box(0.3, 1, ow, x1 - 2, -floorH + 3.6, oz, new THREE.MeshBasicMaterial({ color: 0x22c55e }))  // grünes Schild „Tunnel“
    }
    // Außenwand im Erdgeschoss (Westen, Osten, Norden); Süden bleibt offen
    for (const [w, d, x, z] of [[0.6, D, x0, (z0 + z1) / 2], [0.6, D, x1, (z0 + z1) / 2], [W, 0.6, (x0 + x1) / 2, z1]] as const) box(w, floorH, d, x, floorH / 2, z, steel)
    // Einfahrt-Sturz mit P-Schild
    const cv = document.createElement('canvas'); cv.width = 128; cv.height = 128
    const cg = cv.getContext('2d')!
    cg.fillStyle = '#1d4ed8'; cg.fillRect(0, 0, 128, 128); cg.fillStyle = '#fff'; cg.font = 'bold 100px sans-serif'; cg.textAlign = 'center'; cg.textBaseline = 'middle'; cg.fillText('P', 64, 70)
    const tex = new THREE.CanvasTexture(cv)
    const sign = new THREE.Mesh(new THREE.PlaneGeometry(8, 8), new THREE.MeshBasicMaterial({ map: tex, side: THREE.DoubleSide }))
    sign.position.set(x0 + laneW / 2, PARK_TOP + 5, z0 - 0.5); scene.add(sign)
    box(0.5, 5, 0.5, x0 + laneW / 2, PARK_TOP + 2.5, z0 - 0.5, dark)
  })
  stages.add(...outlandJobs(THREE, scene), () => { transitFx = buildTransit(THREE, scene) }, () => { skiFx = buildSkiArea(THREE, scene) }, () => { portFx = buildPort(THREE, scene, night) })

  // Brücken
  for (const br of BRIDGES) {
  const step = 5, cnt = Math.round((br.bx1 - br.bx0) / step)
  const bp: number[] = [], bi: number[] = []
  const quad = (a: number[], b: number[], c: number[], d: number[]) => { const o = bp.length / 3; bp.push(...a, ...b, ...c, ...d); bi.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const rp: number[] = [], ri: number[] = []
  const rquad = (a: number[], b: number[], c: number[], d: number[]) => { const o = rp.length / 3; rp.push(...a, ...b, ...c, ...d); ri.push(o, o + 1, o + 2, o, o + 2, o + 3) }
  const zc = br.bz, w = CITY.bw
  for (let i = 0; i < cnt; i++) {
    const xa = br.bx0 + i * step, xb = xa + step, ya = bridgeH(xa, zc), yb = bridgeH(xb, zc)
    quad([xa, ya + 0.05, zc - w], [xa, ya + 0.05, zc + w], [xb, yb + 0.05, zc + w], [xb, yb + 0.05, zc - w])
    quad([xa, ya - 0.8, zc + w], [xa, ya + 0.05, zc + w], [xb, yb + 0.05, zc + w], [xb, yb - 0.8, zc + w])
    quad([xa, ya + 0.05, zc - w], [xa, ya - 0.8, zc - w], [xb, yb - 0.8, zc - w], [xb, yb + 0.05, zc - w])
    quad([xa, ya - 0.8, zc - w], [xa, ya - 0.8, zc + w], [xb, yb - 0.8, zc + w], [xb, yb - 0.8, zc - w])
    if (ya > 1.5 && yb > 1.5) for (const sg of [-1, 1]) {
      const zz = zc + sg * (w - 0.4)
      rquad([xa, ya + 0.05, zz], [xb, yb + 0.05, zz], [xb, yb + 1.2, zz], [xa, ya + 1.2, zz])
    }
  }
  const dg = new THREE.BufferGeometry(); dg.setAttribute('position', new THREE.Float32BufferAttribute(bp, 3)); dg.setIndex(bi); dg.computeVertexNormals()
  scene.add(new THREE.Mesh(dg, new THREE.MeshStandardMaterial({ color: 0x4b5563, roughness: 0.9, side: THREE.DoubleSide })))
  const rg = new THREE.BufferGeometry(); rg.setAttribute('position', new THREE.Float32BufferAttribute(rp, 3)); rg.setIndex(ri); rg.computeVertexNormals()
  scene.add(new THREE.Mesh(rg, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6, side: THREE.DoubleSide })))
  for (let x = br.bx0 + 40; x < br.bx1 - 30; x += 40) for (const sg of [-1, 1]) {
    const hh = bridgeH(x, zc) - 0.8
    if (hh < 1) continue
    const pil = new THREE.Mesh(new THREE.BoxGeometry(1.2, hh, 1.2), new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 1 }))
    pil.position.set(x, hh / 2, zc + sg * (w - 1.2)); scene.add(pil)
  }
  // Mittelstrich auf der Brücke
  baked(THREE, scene, () => { for (let x = br.bx0 + 10; x < br.bx1 - 10; x += 8) {
    const d = new THREE.Mesh(new THREE.BoxGeometry(4, 0.03, 0.3), new THREE.MeshBasicMaterial({ color: 0xf8fafc }))
    d.position.set(x, bridgeH(x, zc) + 0.08, zc); scene.add(d)
  } })
  }
  return { showInterior, setVault: shops.setVault, shops, smashGlass, setNight: (n) => { for (const h of nightHooks) h(n) }, refreshInterior: () => viewer.refresh(wallFor), tickLake: (ms: number) => { lakeFx.tick(ms); portFx?.tick(ms); skiFx?.tick(Date.now()); transitFx?.tick(Date.now()) }, decorHide: (b, on) => { houseDecor.hide(b, on); undefined }, hideBuilding }
}


/** Stunt-Park: Asphalt, Zaun, Rampen als Keile, Looping als Wendel mit Geländer. */
function buildStunt(THREE: THREE, scene: T.Scene, ground: T.Mesh) {
  ground.material = new THREE.MeshStandardMaterial({ color: 0x3a3d45, roughness: 0.95 })
  const H = STUNT.half
  const fence = new THREE.MeshStandardMaterial({ color: 0xf59e0b, roughness: 0.7 })
  for (const [x, z, w, d] of [[0, -H, 2 * H, 1], [0, H, 2 * H, 1], [-H, 0, 1, 2 * H], [H, 0, 1, 2 * H]] as number[][]) {
    const m = new THREE.Mesh(new THREE.BoxGeometry(w, 2.2, d), fence); m.position.set(x, 1.1, z); scene.add(m)
  }
  // Rampen: geschlossene Keile
  const rm = new THREE.MeshStandardMaterial({ color: 0xea580c, roughness: 0.75, side: THREE.DoubleSide })
  for (const r of RAMPS) {
    const sn = Math.sin(r.h), cs = Math.cos(r.h)
    const P = (u: number, w: number, y: number): number[] => [r.x + sn * u + cs * w, y, r.z + cs * u - sn * w]
    const a = r.wid / 2
    const pos: number[] = [], idx: number[] = []
    const quad = (p: number[][]) => { const o = pos.length / 3; p.forEach((q) => pos.push(...q)); idx.push(o, o + 1, o + 2, o, o + 2, o + 3) }
    quad([P(0, -a, r.h0), P(0, a, r.h0), P(r.len, a, r.h1), P(r.len, -a, r.h1)])
    quad([P(0, -a, 0), P(r.len, -a, 0), P(r.len, -a, r.h1), P(0, -a, r.h0)])
    quad([P(0, a, 0), P(0, a, r.h0), P(r.len, a, r.h1), P(r.len, a, 0)])
    quad([P(0, -a, 0), P(0, -a, r.h0), P(0, a, r.h0), P(0, a, 0)])
    quad([P(r.len, -a, 0), P(r.len, a, 0), P(r.len, a, r.h1), P(r.len, -a, r.h1)])
    const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); g.setIndex(idx); g.computeVertexNormals()
    scene.add(new THREE.Mesh(g, rm))
  }
  // Looping: Wendel mit Fahrfläche und Seitenwänden
  const L = STUNT.loop, w = 3.4, N = 90
  const pos: number[] = [], idx: number[] = [], wp: number[] = [], wi: number[] = []
  for (let i = 0; i <= N; i++) {
    const th = (i / N) * Math.PI * 2
    const c = loopPoint(L, th, 0)
    const nx = Math.cos(L.h), nz = -Math.sin(L.h)
    pos.push(c.x - nx * w, c.y + 0.02, c.z - nz * w, c.x + nx * w, c.y + 0.02, c.z + nz * w)
    wp.push(c.x - nx * w, c.y + 0.02, c.z - nz * w, c.x - nx * w, c.y + 1.2, c.z - nz * w, c.x + nx * w, c.y + 0.02, c.z + nz * w, c.x + nx * w, c.y + 1.2, c.z + nz * w)
    if (i < N) { const o = i * 2; idx.push(o, o + 1, o + 3, o, o + 3, o + 2) ; const q = i * 4; wi.push(q, q + 1, q + 5, q, q + 5, q + 4, q + 2, q + 3, q + 7, q + 2, q + 7, q + 6) }
  }
  const lg = new THREE.BufferGeometry(); lg.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); lg.setIndex(idx); lg.computeVertexNormals()
  scene.add(new THREE.Mesh(lg, new THREE.MeshStandardMaterial({ color: 0x374151, roughness: 0.85, side: THREE.DoubleSide })))
  const wg = new THREE.BufferGeometry(); wg.setAttribute('position', new THREE.Float32BufferAttribute(wp, 3)); wg.setIndex(wi); wg.computeVertexNormals()
  scene.add(new THREE.Mesh(wg, new THREE.MeshStandardMaterial({ color: 0xfacc15, roughness: 0.6, side: THREE.DoubleSide })))
  // Stützen und Einfahrt-Pfeiler
  for (const th of [Math.PI / 2, Math.PI * 1.5]) for (const sg of [-1, 1]) {
    const c = loopPoint(L, th, 0), p = new THREE.Mesh(new THREE.BoxGeometry(1, c.y, 1), new THREE.MeshStandardMaterial({ color: 0x6b7280, roughness: 1 }))
    p.position.set(c.x + sg * (w + 1), c.y / 2, c.z); scene.add(p)
  }
  for (const sg of [-1, 1]) {
    const p = new THREE.Mesh(new THREE.BoxGeometry(0.6, 6, 0.6), new THREE.MeshStandardMaterial({ color: 0xdc2626, roughness: 0.6 })); p.position.set(L.x + sg * (w + 1.6), 3, L.z - 6); scene.add(p)
  }
  // Anfahrstreifen
  const strip = new THREE.Mesh(new THREE.PlaneGeometry(2 * w, 160), new THREE.MeshBasicMaterial({ color: 0x1f2937 })); strip.rotation.x = -Math.PI / 2; strip.position.set(L.x, 0.03, L.z - 100); scene.add(strip)
}

interface Siren { red: T.Mesh; blue: T.Mesh }
const SIREN = 'siren'
/** Blaulicht-Balken auf das Dach (Dachhöhe aus den Karosserie-Teilen, ohne Namensschild). */
function addSiren(THREE: THREE, g: T.Group) {
  if (g.userData[SIREN]) return
  const bb = new THREE.Box3()
  g.traverse((o) => { if ((o as T.Mesh).isMesh) bb.expandByObject(o) })
  const top = Number.isFinite(bb.max.y) ? bb.max.y : 1.3
  const w = Math.max(0.5, Math.min(1.1, (bb.max.x - bb.min.x) * 0.55))
  const base = new THREE.Mesh(new THREE.BoxGeometry(w, 0.1, 0.34), new THREE.MeshStandardMaterial({ color: 0x111827 }))
  base.position.set(0, top + 0.05, 0)
  const red = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.02, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0xff2a2a }))
  const blue = new THREE.Mesh(new THREE.BoxGeometry(w / 2 - 0.02, 0.14, 0.3), new THREE.MeshBasicMaterial({ color: 0x2a6bff }))
  red.position.set(-w / 4, top + 0.14, 0); blue.position.set(w / 4, top + 0.14, 0)
  g.add(base, red, blue)
  g.userData[SIREN] = { red, blue } as Siren
}
function tickSiren(g: T.Group, ms: number) {
  const s = g.userData[SIREN] as Siren | undefined
  if (!s) return
  const ph = Math.floor(ms / 120) % 6
  s.red.visible = ph === 0 || ph === 1 || ph === 4
  s.blue.visible = ph === 2 || ph === 3 || ph === 5
}

/** Auto-Modell für Vorschauen (Showroom): Blickrichtung +z, ohne Namensschild. */
export function makeCarModel(THREE: THREE, kind: string, color: string): T.Group {
  return buildCar(THREE, kind, color, '', true)
}
