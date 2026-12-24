/** Gelände-Zeichnung für Minimap und große Karte: Stadt, See- und Küstenform, Bahnlinien, Berge, Schule, Flughafen, Hof, Startrampe. */
import { AIRPORT } from './airport'
import { BRIDGES, CITY, TUNNELS, city } from './city'
import { codeOff, customPlan } from './customData'
import { FARM, FARM_NAME } from './farm'
import { DOCKS, LAKE_CX, LAKE_CZ, coastX, dockRects, lakeR } from './lake'
import { MOUNTAINS, WORLD, outRoads } from './mountains'
import { PARK } from './parkhaus'
import { SCHOOL_AREA, SCHOOL_BUILDINGS, SCHOOL_ROAD, SCHOOL_TRACK, SCHOOL_YARD } from './school'
import { PAD } from './space'
import { LINES } from './transit'

interface Rect { x0: number; x1: number; z0: number; z1: number }
interface Paths { bld: Path2D; park: Path2D; roads: Path2D; tun: Path2D; brg: Path2D; lake: Path2D; sea: Path2D; rail: Path2D; school: Path2D }
let cache: Paths | null = null, cacheOff = false
function paths(): Paths {
  if (cache && cacheOff === codeOff.school) return cache
  cacheOff = codeOff.school
  const cd = city(), p = (): Path2D => new Path2D()
  const o: Paths = { bld: p(), park: p(), roads: p(), tun: p(), brg: p(), lake: p(), sea: p(), rail: p(), school: p() }
  for (const b of cd.buildings) if (!b.hid || b.shop) o.bld.rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
  for (const q of cd.parks) o.park.rect(q.x - q.size / 2, q.z - q.size / 2, q.size, q.size)
  for (const path of outRoads()) path.forEach(([x, z], i) => { if (i) o.roads.lineTo(x, z); else o.roads.moveTo(x, z) })
  for (const t of TUNNELS) { if (t.dir === 'x') { o.tun.moveTo(t.a0, t.c); o.tun.lineTo(t.a1, t.c) } else { o.tun.moveTo(t.c, t.a0); o.tun.lineTo(t.c, t.a1) } }
  for (const br of BRIDGES) { o.brg.moveTo(br.bx0, br.bz); o.brg.lineTo(br.bx1, br.bz) }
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
function paintPlan(g: CanvasRenderingContext2D): void {
  const c = customPlan()
  if (!plan || plan.from !== c.floors) {
    const lawn = new Path2D(), yard = new Path2D(), roof = new Path2D(), wall = new Path2D()
    for (const f of [...c.floors].sort((a, b) => (a.h ?? 0) - (b.h ?? 0))) { if (!f.poly) continue; const big = (f.x1 - f.x0) * (f.z1 - f.z0) > 60000, q = (f.h ?? 0) > 2.5 ? roof : big ? lawn : yard; for (let i = 0; i < f.poly.length; i += 2) { if (i) q.lineTo(f.poly[i], f.poly[i + 1]); else q.moveTo(f.poly[i], f.poly[i + 1]) } q.closePath() }
    for (const w of c.walls) { if (w.hx < 1) continue; const e: Array<[number, number]> = [[-1, -1], [1, -1], [1, 1], [-1, 1]]; e.forEach(([a, b], i) => { const u = a * w.hx, v = b * (w.hz + 0.6), x = w.cx + w.ux * u - w.uz * v, z = w.cz + w.uz * u + w.ux * v; if (i) wall.lineTo(x, z); else wall.moveTo(x, z) }); wall.closePath() }
    plan = { from: c.floors, layers: [{ p: lawn, col: '#4d8a4f' }, { p: yard, col: '#b6aea2' }, { p: roof, col: '#f8b84e' }, { p: wall, col: '#7c4a12' }] }
  }
  for (const l of plan.layers) { g.fillStyle = l.col; g.fill(l.p) }
}

/** Beschriftete Orte außerhalb der Stadt */
export const PLACES: ReadonlyArray<{ name: string; x: number; z: number }> = [
  { name: 'Schule', x: (SCHOOL_AREA.x0 + SCHOOL_AREA.x1) / 2, z: SCHOOL_AREA.z1 - 20 },
  { name: 'Flughafen', x: (AIRPORT.area.x0 + AIRPORT.area.x1) / 2, z: AIRPORT.area.z1 },
  { name: FARM_NAME, x: FARM.x, z: FARM.area.z1 },
  { name: 'Raketenrampe', x: PAD.x, z: PAD.z + PAD.r },
]

/** Zeichnet die Welt in Weltkoordinaten (x, z); `k` = Bildpunkte je Meter, für Strichstärken */
export function paintWorld(g: CanvasRenderingContext2D, k: number): void {
  const m = paths(), H = CITY.half
  g.fillStyle = '#3b6640'; g.fillRect(WORLD.x0 - 400, WORLD.z0 - 400, WORLD.x1 - WORLD.x0 + 800, WORLD.z1 - WORLD.z0 + 800)
  for (const q of MOUNTAINS) for (const [r, c] of [[1, '#5b6b45'], [0.55, '#7b7468'], [0.15, '#e5e7eb']] as const) { g.fillStyle = c; g.beginPath(); g.arc(q.x, q.z, q.R * r, 0, 7); g.fill() }
  g.lineJoin = 'round'
  g.strokeStyle = '#e2cf9b'; g.lineWidth = 26; g.stroke(m.sea); g.fillStyle = '#2b8fc4'; g.fill(m.sea)
  g.fillStyle = '#3a3f47'; g.fillRect(-H, -H, H * 2, H * 2)
  box(g, AIRPORT.area, '#64748b'); { const r = AIRPORT.runway; box(g, { x0: r.x0, x1: r.x1, z0: r.z - r.w / 2, z1: r.z + r.w / 2 }, '#1e293b'); g.strokeStyle = '#fff'; g.lineWidth = Math.max(1.5, 1 / k); g.setLineDash([24, 18]); g.beginPath(); g.moveTo(r.x0 + 10, r.z); g.lineTo(r.x1 - 10, r.z); g.stroke(); g.setLineDash([]) }
  box(g, FARM.area, '#a3813d')
  g.fillStyle = '#94a3b8'; g.beginPath(); g.arc(PAD.x, PAD.z, PAD.r, 0, 7); g.fill(); g.strokeStyle = '#facc15'; g.lineWidth = Math.max(3, 2 / k); g.beginPath(); g.arc(PAD.x, PAD.z, PAD.r * 0.5, 0, 7); g.stroke()
  g.strokeStyle = '#d6d3d1'; g.lineWidth = Math.max(8, 2 / k); g.stroke(m.roads)
  if (codeOff.school) paintPlan(g)
  else {
    // Schule: Gelände, Zufahrt, Hof, Laufbahn, Gebäude
    box(g, SCHOOL_AREA, '#4d8a4f'); box(g, SCHOOL_ROAD, '#d6d3d1'); box(g, SCHOOL_YARD, '#b6aea2')
    g.strokeStyle = '#c2593a'; g.lineWidth = SCHOOL_TRACK.lane; g.beginPath(); g.ellipse(SCHOOL_TRACK.cx, SCHOOL_TRACK.cz, SCHOOL_TRACK.hx, SCHOOL_TRACK.hz, 0, 0, 7); g.stroke()
    g.fillStyle = '#f8b84e'; g.fill(m.school)
  }
  g.fillStyle = '#2f7a3c'; g.fill(m.park); g.fillStyle = '#9aa2ae'; g.fill(m.bld)
  g.strokeStyle = '#d9cfa8'; g.lineWidth = 10; g.stroke(m.lake); g.fillStyle = '#3aa0d6'; g.fill(m.lake)
  for (const d of DOCKS) for (const q of dockRects(d)) box(g, q, '#' + d.color.toString(16).padStart(6, '0'))
  // Bahn: heller Strich mit Schwellen
  g.strokeStyle = '#111827'; g.lineWidth = Math.max(7, 3.4 / k); g.stroke(m.rail); g.strokeStyle = '#f1f5f9'; g.lineWidth = Math.max(4, 1.8 / k); g.setLineDash([Math.max(14, 5 / k), Math.max(12, 4 / k)]); g.stroke(m.rail); g.setLineDash([])
  g.strokeStyle = '#a78bfa'; g.lineWidth = Math.max(3, 2 / k); g.setLineDash([14 / k, 10 / k]); g.stroke(m.tun); g.setLineDash([])
  g.strokeStyle = '#facc15'; g.lineWidth = Math.max(4, 2.5 / k); g.stroke(m.brg)
  box(g, PARK, '#3b82f6'); g.strokeStyle = '#fff'; g.lineWidth = Math.max(2, 1.5 / k); g.strokeRect(PARK.x0, PARK.z0, PARK.x1 - PARK.x0, PARK.z1 - PARK.z0)
}
