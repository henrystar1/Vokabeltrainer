import { ANSCHLUSS } from './autobahn'
import { HOF } from './autohof'
import { BURG, TURM } from './bauwerk'
import { HUETTEN } from './huette'
/** Gelände-Zeichnung für Minimap und große Karte: Stadt, See- und Küstenform, Bahnlinien, Berge, Schule, Flughafen, Hof, Startrampe. */
import { AIRPORT } from './airport'
import { BAD, POOLS } from './freibad'
import { HEHLER, TUNER, BRIDGES, CITY, TUNNELS, city } from './city'
import { codeOff, customPlan } from './customData'
import { FARM, FARM_NAME } from './farm'
import { BRUECKEN, FLUSS, LAEUFE } from './fluss'
import { MARINE, PIERS } from './meer'
import { BOGEN, FISCHHALLE, HS_BODEN, KONZERT, LANDUNG, SPEICHER, WASSERSCHLOSS } from './hafenstadt'
import { AMT, FISCH, MOLE, SILOS, TANKS } from './hafen'
import { BLOECKE } from './port'
import { DOCKS, LAKE_CX, LAKE_CZ, coastX, dockRects, inLakeArea, lakeR } from './lake'
import { MOUNTAINS, WORLD, outRoads } from './mountains'
import { PARK } from './parkhaus'
import { SCHOOL_AREA, SCHOOL_BUILDINGS, SCHOOL_ROAD, SCHOOL_TRACK, SCHOOL_YARD } from './school'
import { PAD } from './space'
import { LINES } from './transit'
import { NS, OW } from './streets'
import { AREA_PISTE, AREA_TRAIL, PISTE_W, TRAIL_W } from './skislope'

interface Rect { x0: number; x1: number; z0: number; z1: number }
interface Paths { blk: Path2D; bld: Path2D; park: Path2D; roads: Path2D; tun: Path2D; brg: Path2D; lake: Path2D; sea: Path2D; rail: Path2D; school: Path2D; piste: Path2D; trail: Path2D }
const quad = (p: Path2D, x: number, z: number, w: number, d: number): void => p.rect(x, z, w, d)
const path = (p: Path2D, pts: ReadonlyArray<readonly [number, number] | number[]>): void => pts.forEach(([x, z], i) => { if (i) p.lineTo(x, z); else p.moveTo(x, z) })
let cache: Paths | null = null, cacheOff = false
function paths(): Paths {
  if (cache && cacheOff === codeOff.school) return cache
  cacheOff = codeOff.school
  const cd = city(), p = (): Path2D => new Path2D()
  const o: Paths = { blk: p(), bld: p(), park: p(), roads: p(), tun: p(), brg: p(), lake: p(), sea: p(), rail: p(), school: p(), piste: p(), trail: p() }
  const P = CITY.pitch, B = P - CITY.street
  for (let i = -CITY.K; i < CITY.K; i++) for (let k = -CITY.K; k < CITY.K; k++) quad(o.blk, i * P + P / 2 - B / 2, k * P + P / 2 - B / 2, B, B)
  for (const b of cd.buildings) if (!b.hid || b.shop) quad(o.bld, b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  for (const q of cd.parks) quad(o.park, q.x - q.size / 2, q.z - q.size / 2, q.size, q.size)
  for (const r of outRoads()) path(o.roads, r)
  for (const l of AREA_PISTE) path(o.piste, l)
  for (const l of AREA_TRAIL) path(o.trail, l)
  for (const t of TUNNELS) path(o.tun, t.dir === 'x' ? [[t.a0, t.c], [t.a1, t.c]] : [[t.c, t.a0], [t.c, t.a1]])
  for (const br of BRIDGES) path(o.brg, [[br.bx0, br.bz], [br.bx1, br.bz]])
  for (let i = 0; i <= 96; i++) { const a = (i / 96) * Math.PI * 2, r = lakeR(a), x = LAKE_CX + Math.cos(a) * r, z = LAKE_CZ + Math.sin(a) * r; if (i) o.lake.lineTo(x, z); else o.lake.moveTo(x, z) }
  const far = WORLD.x1 + 4000
  o.sea.moveTo(far, WORLD.z0 - 200); for (let z = WORLD.z0 - 200; z <= WORLD.z1 + 200; z += 20) o.sea.lineTo(coastX(z), z); o.sea.lineTo(far, WORLD.z1 + 200); o.sea.closePath()
  for (const l of LINES) if (l.lift >= 0) l.path.forEach((q, i) => { if (i) o.rail.lineTo(q.x, q.z); else o.rail.moveTo(q.x, q.z) })
  for (const b of SCHOOL_BUILDINGS) o.school.rect(b.rect.x0, b.rect.z0, b.rect.x1 - b.rect.x0, b.rect.z1 - b.rect.z0)
  return (cache = o)
}
const box = (g: CanvasRenderingContext2D, r: Rect, col: string) => { g.fillStyle = col; g.fillRect(r.x0, r.z0, r.x1 - r.x0, r.z1 - r.z0) }

/** Neue Schule (im Editor gebaut): Rasen, Höfe, Dächer und Wände aus dem geladenen Bauplan */
let plan: { from: unknown; layers: Array<{ p: Path2D; col: string }> } | null = null
function paintPlan(g: CanvasRenderingContext2D, C: (c: string) => string): void {
  const c = customPlan()
  if (!plan || plan.from !== c.floors) {
    const lawn = new Path2D(), yard = new Path2D(), roof = new Path2D(), wall = new Path2D()
    for (const f of [...c.floors].sort((a, b) => (a.h ?? 0) - (b.h ?? 0))) { if (!f.poly) continue; const big = (f.x1 - f.x0) * (f.z1 - f.z0) > 60000, q = (f.h ?? 0) > 2.5 ? roof : big ? lawn : yard; for (let i = 0; i < f.poly.length; i += 2) { if (i) q.lineTo(f.poly[i], f.poly[i + 1]); else q.moveTo(f.poly[i], f.poly[i + 1]) } q.closePath() }
    for (const w of c.walls) { if (w.hx < 1) continue; const e: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; e.forEach(([a, b], i) => { const u = a * w.hx, v = b * (w.hz + 0.6), x = w.cx + w.ux * u - w.uz * v, z = w.cz + w.uz * u + w.ux * v; if (i) wall.lineTo(x, z); else wall.moveTo(x, z) }); wall.closePath() }
    plan = { from: c.floors, layers: [{ p: lawn, col: '#4d8a4f' }, { p: yard, col: '#b6aea2' }, { p: roof, col: '#f8b84e' }, { p: wall, col: '#7c4a12' }] }
  }
  for (const l of plan.layers) { g.fillStyle = C(l.col); g.fill(l.p) }
}

/** Beschriftete Orte außerhalb der Stadt */
export const PLACES: ReadonlyArray<{ name: string; x: number; z: number }> = [
  { name: 'Schule', x: (SCHOOL_AREA.x0 + SCHOOL_AREA.x1) / 2, z: SCHOOL_AREA.z1 - 20 },
  { name: 'Flughafen', x: (AIRPORT.area.x0 + AIRPORT.area.x1) / 2, z: AIRPORT.area.z1 },
  { name: FARM_NAME, x: FARM.x, z: FARM.area.z1 },
  { name: 'Raketenrampe', x: PAD.x, z: PAD.z + PAD.r },
  { name: 'Militärhafen', x: 790, z: -640 },
  { name: 'Admin-Villa', x: -1090, z: 115 }, { name: HOF.name, x: -948, z: 146 },
  { name: BURG.name, x: BURG.x, z: BURG.z }, { name: TURM.name, x: TURM.x, z: TURM.z },
  { name: 'Mine Maulwurf', x: 235, z: 1400 }, { name: 'Erzgrube', x: 250, z: 1432 },
  { name: 'Palmeninsel', x: 2050, z: -330 },
  { name: 'Stadthafen', x: 662, z: 540 },
  { name: 'Frachthafen', x: 800, z: 30 },
  ...HUETTEN.map((h) => ({ name: h.name, x: h.x, z: h.z })),
  { name: 'Fischerhafen', x: 800, z: 648 }, { name: 'Leuchtturm', x: 1000, z: 632 }, { name: 'Hafenstadt', x: 908, z: 800 }, { name: 'U-Boot-Museum', x: 1012, z: 814 },
  { name: 'Hehler', x: HEHLER.cx, z: HEHLER.cz + 30 },
  { name: 'Freibad', x: BAD.cx, z: BAD.cz },
  { name: 'Tuner', x: TUNER.cx, z: TUNER.cz },
  ...ANSCHLUSS.map((a) => ({ name: `Autobahn: ${a.name}`, x: a.x, z: a.z })),
]

/** Farben des gedruckten Stadtplans (große Karte): heller Grund, weiße Straßen, blasse Häuser */
const PLAN: Record<string, string> = {
  '#3b6640': '#dbe6c6', '#5b6b45': '#c9d2ab', '#7b7468': '#bdb49f', '#e5e7eb': '#ffffff', '#e2cf9b': '#f1e2b6', '#2b8fc4': '#a4d0e6', '#3a3f47': '#ffffff', '#64748b': '#d5dae1', '#1e293b': '#7d899a', '#a3813d': '#ead7a0', '#94a3b8': '#cdd3dc', '#d6d3d1': '#fbd77a',
  '#4d8a4f': '#c9e2b0', '#b6aea2': '#e6dac4', '#f8b84e': '#eebf80', '#7c4a12': '#a87b45', '#59616d': '#ebe8df', '#2f7a3c': '#b9dc9e', '#9aa2ae': '#cfc8ba', '#7fae5a': '#c6e2a0', '#35c0e8': '#84d0ec', '#d9cfa8': '#e6d9ae', '#3aa0d6': '#a4d0e6', '#5d6b58': '#cbd3c2', '#475057': '#8f9aa3', '#111827': '#5b6472', '#a78bfa': '#8b7bd8', '#3b82f6': '#8bb6f0',
}
/** Zeichnet die Welt in Weltkoordinaten (x, z); `k` = Bildpunkte je Meter, für Strichstärken; `plan` = Farben der großen Karte */
export function paintWorld(g: CanvasRenderingContext2D, k: number, plan = false): void {
  const C = (c: string): string => (plan ? PLAN[c] ?? c : c)
  const m = paths(), H = CITY.half
  g.fillStyle = C('#3b6640'); g.fillRect(WORLD.x0 - 400, WORLD.z0 - 400, WORLD.x1 - WORLD.x0 + 800, WORLD.z1 - WORLD.z0 + 800)
  for (const q of MOUNTAINS) for (const [r, c] of [[1, C('#5b6b45')], [0.55, C('#7b7468')], [0.15, C('#e5e7eb')]] as const) { g.fillStyle = c; g.beginPath(); g.arc(q.x, q.z, q.R * r, 0, 7); g.fill() }
  g.lineJoin = 'round'
  g.strokeStyle = C('#e2cf9b'); g.lineWidth = 26; g.stroke(m.sea); g.fillStyle = C('#2b8fc4'); g.fill(m.sea)
  g.fillStyle = C('#3a3f47'); g.fillRect(-H, -H, H * 2, H * 2)
  box(g, AIRPORT.area, C('#64748b')); { const r = AIRPORT.runway; box(g, { x0: r.x0, x1: r.x1, z0: r.z - r.w / 2, z1: r.z + r.w / 2 }, C('#1e293b')); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, 1 / k); g.setLineDash([24, 18]); g.beginPath(); g.moveTo(r.x0 + 10, r.z); g.lineTo(r.x1 - 10, r.z); g.stroke(); g.setLineDash([]) }
  box(g, FARM.area, C('#a3813d'))
  g.fillStyle = C('#94a3b8'); g.beginPath(); g.arc(PAD.x, PAD.z, PAD.r, 0, 7); g.fill(); g.strokeStyle = C('#facc15'); g.lineWidth = Math.max(3, 2 / k); g.beginPath(); g.arc(PAD.x, PAD.z, PAD.r * 0.5, 0, 7); g.stroke()
  g.strokeStyle = C('#d6d3d1'); g.lineWidth = Math.max(8, 2 / k); g.stroke(m.roads)
  // Skipiste (weiß, blauer Rand) und Mountainbike-Trail (orange, dunkler Rand) in echter Breite
  g.lineCap = 'round'
  g.strokeStyle = C('#1d4ed8'); g.lineWidth = Math.max(PISTE_W * 2 + 5, 6 / k); g.stroke(m.piste); g.strokeStyle = C('#ffffff'); g.lineWidth = Math.max(PISTE_W * 2, 3.5 / k); g.stroke(m.piste)
  g.strokeStyle = C('#451a03'); g.lineWidth = Math.max(TRAIL_W * 2 + 5, 5 / k); g.stroke(m.trail); g.strokeStyle = C('#fb923c'); g.lineWidth = Math.max(TRAIL_W * 2, 2.8 / k); g.stroke(m.trail)
  g.lineCap = 'butt'
  if (codeOff.school) paintPlan(g, C)
  else {
    // Schule: Gelände, Zufahrt, Hof, Laufbahn, Gebäude
    box(g, SCHOOL_AREA, C('#4d8a4f')); box(g, SCHOOL_ROAD, C('#d6d3d1')); box(g, SCHOOL_YARD, C('#b6aea2'))
    g.strokeStyle = C('#c2593a'); g.lineWidth = SCHOOL_TRACK.lane; g.beginPath(); g.ellipse(SCHOOL_TRACK.cx, SCHOOL_TRACK.cz, SCHOOL_TRACK.hx, SCHOOL_TRACK.hz, 0, 0, 7); g.stroke()
    g.fillStyle = C('#f8b84e'); g.fill(m.school)
  }
  g.fillStyle = C('#59616d'); g.fill(m.blk); g.fillStyle = C('#2f7a3c'); g.fill(m.park); g.fillStyle = C('#9aa2ae'); g.fill(m.bld)
  // Freibad: Wiese mit Becken
  box(g, { x0: BAD.cx - BAD.hu, x1: BAD.cx + BAD.hu, z0: BAD.cz - BAD.hv, z1: BAD.cz + BAD.hv }, C('#7fae5a')); for (const p of POOLS) box(g, { x0: BAD.cx + p.u0, x1: BAD.cx + p.u1, z0: BAD.cz + p.v0, z1: BAD.cz + p.v1 }, C('#35c0e8'))
  g.strokeStyle = C('#d9cfa8'); g.lineWidth = 10; g.stroke(m.lake); g.fillStyle = C('#3aa0d6'); g.fill(m.lake)
  // Militärhafen, Piers und der Kanal zwischen See und Meer (mit den beiden Brücken)
  box(g, MARINE, C('#5d6b58')); for (const b of BLOECKE) box(g, { x0: b.x - 9, x1: b.x + 9, z0: b.z - 31, z1: b.z + 31 }, C('#c2703a')); g.fillStyle = C('#e8eaed'); for (const t of [...TANKS, ...SILOS]) { g.beginPath(); g.arc(t.x, t.z, t.r, 0, 7); g.fill() } box(g, { x0: AMT.x - AMT.w / 2, x1: AMT.x + AMT.w / 2, z0: AMT.z - AMT.d / 2, z1: AMT.z + AMT.d / 2 }, C('#9aa2ae')); for (const s of FISCH.stege) box(g, s, C('#a8a29e')); g.strokeStyle = C('#8b8578'); g.lineWidth = 8; g.beginPath(); MOLE.forEach(([x, z], i) => (i ? g.lineTo(x, z) : g.moveTo(x, z))); g.stroke(); for (const p of [...PIERS, ...HS_BODEN, ...BOGEN]) box(g, p, C('#a8a29e')); for (const p of [...SPEICHER, WASSERSCHLOSS, FISCHHALLE]) box(g, p, C('#c2703a')); for (const p of [LANDUNG, KONZERT]) box(g, p, C('#9aa2ae')); box(g, { x0: 672, x1: 840, z0: FLUSS.z0, z1: FLUSS.z1 }, C('#2b8fc4')); for (const l of LAEUFE) if (l.id !== 'kanal') box(g, l.axis === 'x' ? { x0: l.a0, x1: l.a1 + (l.id === 'sued' ? 6 : 0), z0: l.c - l.hw, z1: l.c + l.hw } : { x0: l.c - l.hw, x1: l.c + l.hw, z0: l.a0, z1: l.a1 }, C('#2b8fc4')); for (const b of BRUECKEN) box(g, b.id === 'str' ? b : { x0: b.x0, x1: b.x1, z0: FLUSS.z0 - 2, z1: FLUSS.z1 + 2 }, C('#d6d3d1'))
  for (const d of DOCKS) for (const q of dockRects(d)) box(g, q, '#' + d.color.toString(16).padStart(6, '0'))
  // Bahn: heller Strich mit Schwellen
  g.strokeStyle = C('#111827'); g.lineWidth = Math.max(7, 3.4 / k); g.stroke(m.rail); g.strokeStyle = C('#f1f5f9'); g.lineWidth = Math.max(4, 1.8 / k); g.setLineDash([Math.max(14, 5 / k), Math.max(12, 4 / k)]); g.stroke(m.rail); g.setLineDash([])
  g.strokeStyle = C('#a78bfa'); g.lineWidth = Math.max(3, 2 / k); g.setLineDash([14 / k, 10 / k]); g.stroke(m.tun); g.setLineDash([])
  g.strokeStyle = C('#facc15'); g.lineWidth = Math.max(4, 2.5 / k); g.stroke(m.brg)
  { const q = new Path2D(); quad(q, PARK.x0, PARK.z0, PARK.x1 - PARK.x0, PARK.z1 - PARK.z0); g.fillStyle = C('#3b82f6'); g.fill(q); g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, 1.5 / k); g.stroke(q) }
}

/** Straßennamen entlang der Straßen (Bildpunkte: `at` rechnet Weltort → Bild); nur, wenn genug Platz ist */
export function paintStreets(g: CanvasRenderingContext2D, k: number, at: (x: number, z: number) => [number, number], W: number, H: number, plan = false): void {
  if (k < (plan ? 0.5 : 0.32)) return
  const P = CITY.pitch, step = k > 0.8 ? 2 : 4, fs = Math.max(9, Math.min(17, 13 * k + 4))
  g.font = `bold ${fs}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.lineWidth = plan ? 4 : 3; g.strokeStyle = plan ? 'rgb(255 255 255 / .9)' : '#1f2937'; g.fillStyle = plan ? '#4b5563' : '#e5e7eb'
  const put = (name: string, x: number, z: number, dx: number, dz: number) => {
    const [px, py] = at(x, z), [qx, qy] = at(x + dx, z + dz); if (px < -80 || py < -40 || px > W + 80 || py > H + 40) return
    let a = Math.atan2(qy - py, qx - px); if (a > Math.PI / 2) a -= Math.PI; else if (a < -Math.PI / 2) a += Math.PI
    g.save(); g.translate(px, py); g.rotate(a); g.strokeText(name, 0, 0); g.fillText(name, 0, 0); g.restore()
  }
  for (let i = 0; i <= 2 * CITY.K; i++) for (let j = 0; j < 2 * CITY.K; j++) if ((i + j) % step === 0) {
    const l = (i - CITY.K) * P, m = (j - CITY.K + 0.5) * P
    if (!inLakeArea(l, m)) put(NS[i], l, m, 0, 5)
    if (!inLakeArea(m, l)) put(OW[i], m, l, 5, 0)
  }
}
