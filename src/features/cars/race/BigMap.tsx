import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { AIRPORT } from './airport'
import { BRIDGES, CITY, TUNNELS, city } from './city'
import { FARM, FARM_NAME } from './farm'
import { LAKE, SEA } from './lake'
import { MOUNTAINS, WORLD, outRoads } from './mountains'
import { PARK } from './parkhaus'
import { POI_COLOR, POI_LETTER, pois } from './poi'
import { SCHOOL_AREA } from './school'

export interface BigMapData { me: { x: number; z: number; h: number }; players: Array<{ x: number; z: number; name: string; color: string }>; nav: { x: number; z: number } | null }

/** Große Karte (Vollbild): ganze Welt mit Norden oben, alle Mitspielenden mit Namen; Tippen setzt ein Ziel (blaue gestrichelte Linie im Spiel, Markierung auf der Minimap). Ziehen verschiebt, +/− zoomt. */
export default function BigMap({ data, onPick, onClose }: { data: () => BigMapData; onPick: (t: { x: number; z: number } | null) => void; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const view = useRef({ vx: 0, vz: 300, k: 0.2 })
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vz: number } | null>(null)
  const [, bump] = useState(0)
  const geo = useRef<{ bld: Path2D; park: Path2D; roads: Path2D; tun: Path2D; brg: Path2D } | null>(null)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || e.key === 'm' || e.key === 'M') onClose() }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [onClose])
  useEffect(() => {
    const c = cv.current; if (!c) return
    const fit = () => { const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); view.current.k = Math.min(c.width / (WORLD.x1 - WORLD.x0 + 80), c.height / (WORLD.z1 - WORLD.z0 + 80)); view.current.vx = (WORLD.x0 + WORLD.x1) / 2; view.current.vz = (WORLD.z0 + WORLD.z1) / 2 }
    fit()
    if (!geo.current) {
      const cd = city(), bld = new Path2D(), park = new Path2D(), roads = new Path2D(), tun = new Path2D(), brg = new Path2D()
      for (const b of cd.buildings) bld.rect(b.x - b.w / 2, b.z - b.d / 2, b.w, b.d)
      for (const p of cd.parks) park.rect(p.x - p.size / 2, p.z - p.size / 2, p.size, p.size)
      for (const path of outRoads()) path.forEach(([x, z], i) => { if (i) roads.lineTo(x, z); else roads.moveTo(x, z) })
      for (const t of TUNNELS) { if (t.dir === 'x') { tun.moveTo(t.a0, t.c); tun.lineTo(t.a1, t.c) } else { tun.moveTo(t.c, t.a0); tun.lineTo(t.c, t.a1) } }
      for (const br of BRIDGES) { brg.moveTo(br.bx0, br.bz); brg.lineTo(br.bx1, br.bz) }
      geo.current = { bld, park, roads, tun, brg }
    }
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const g = c.getContext('2d'), gm = geo.current; if (!g || !gm) return
      const W = c.width, H = c.height, { vx, vz, k } = view.current, d = dataRef.current()
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#111827'; g.fillRect(0, 0, W, H)
      // Welt → Bild: +x nach links, +z nach oben (wie die Minimap bei Blick nach Norden)
      g.setTransform(-k, 0, 0, -k, W / 2 + k * vx, H / 2 + k * vz)
      const lw = Math.max(1.5, 1.5 / k)
      g.fillStyle = '#2f5a35'; g.fillRect(WORLD.x0, WORLD.z0, WORLD.x1 - WORLD.x0, WORLD.z1 - WORLD.z0)
      g.fillStyle = '#2b2f36'; g.fillRect(-CITY.half, -CITY.half, CITY.half * 2, CITY.half * 2)
      g.strokeStyle = '#6b7280'; g.lineWidth = 30; g.strokeRect(-800, -800, 1600, 1600)
      for (const m of MOUNTAINS) { g.fillStyle = '#5b6b45'; g.beginPath(); g.arc(m.x, m.z, m.R, 0, 7); g.fill(); g.fillStyle = '#7b7468'; g.beginPath(); g.arc(m.x, m.z, m.R * 0.55, 0, 7); g.fill(); g.fillStyle = '#e5e7eb'; g.beginPath(); g.arc(m.x, m.z, m.R * 0.15, 0, 7); g.fill() }
      g.strokeStyle = '#d6d3d1'; g.lineWidth = Math.max(6, 3 / k); g.lineJoin = 'round'; g.stroke(gm.roads)
      g.fillStyle = '#2f6b3a'; g.fill(gm.park); g.fillStyle = '#8b93a1'; g.fill(gm.bld)
      g.fillStyle = '#38bdf8'; g.beginPath(); g.arc((LAKE.x0 + LAKE.x1) / 2, (LAKE.z0 + LAKE.z1) / 2, (LAKE.x1 - LAKE.x0) / 2, 0, Math.PI * 2); g.fill(); g.fillRect(SEA.x0, SEA.z0, SEA.x1 - SEA.x0, SEA.z1 - SEA.z0)
      g.strokeStyle = '#a78bfa'; g.lineWidth = lw * 2; g.setLineDash([14 / k, 10 / k]); g.stroke(gm.tun); g.setLineDash([])
      g.strokeStyle = '#facc15'; g.lineWidth = lw * 2; g.stroke(gm.brg)
      g.fillStyle = '#3b82f6'; g.fillRect(PARK.x0, PARK.z0, PARK.x1 - PARK.x0, PARK.z1 - PARK.z0)
      const A = AIRPORT.area; g.fillStyle = '#64748b'; g.fillRect(A.x0, A.z0, A.x1 - A.x0, A.z1 - A.z0)
      const rw = AIRPORT.runway; g.fillStyle = '#1e293b'; g.fillRect(rw.x0, rw.z - rw.w / 2, rw.x1 - rw.x0, rw.w)
      g.fillStyle = '#a16207'; g.fillRect(FARM.area.x0, FARM.area.z0, FARM.area.x1 - FARM.area.x0, FARM.area.z1 - FARM.area.z0)
      g.fillStyle = '#16a34a'; g.fillRect(SCHOOL_AREA.x0, SCHOOL_AREA.z0, SCHOOL_AREA.x1 - SCHOOL_AREA.x0, SCHOOL_AREA.z1 - SCHOOL_AREA.z0)
      // Beschriftungen und Punkte ohne Spiegelung
      g.setTransform(1, 0, 0, 1, 0, 0)
      const sx = (x: number) => W / 2 - k * (x - vx), sy = (z: number) => H / 2 - k * (z - vz)
      const fs = Math.round(Math.max(11, W / 60))
      const txt = (t: string, x: number, y: number, col = '#fff', size = fs) => { g.font = `bold ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y) }
      txt('Flughafen', sx((A.x0 + A.x1) / 2), sy(A.z1) - 2); txt(FARM_NAME, sx(FARM.x), sy(FARM.area.z1) - 2); txt('Schule', sx((SCHOOL_AREA.x0 + SCHOOL_AREA.x1) / 2), sy(SCHOOL_AREA.z1) - 2)
      MOUNTAINS.forEach((m, i) => txt(`Berg ${i + 1}`, sx(m.x), sy(m.z) - 2, '#fde68a'))
      for (const p of pois()) { const px = sx(p.x), py = sy(p.z), r = Math.max(7, W / 110); g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, r + 1.5, 0, 7); g.fill(); g.fillStyle = POI_COLOR[p.kind]; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.fillStyle = '#0f172a'; g.font = `bold ${Math.round(r * 1.2)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(POI_LETTER[p.kind], px, py + 0.5) }
      for (const o of d.players) { const px = sx(o.x), py = sy(o.z); g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.fillStyle = o.color; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); txt(o.name, px, py - 9) }
      if (d.nav) { const px = sx(d.nav.x), py = sy(d.nav.z); g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - 30); g.stroke(); g.strokeStyle = '#38bdf8'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#38bdf8'; g.beginPath(); g.moveTo(px, py - 30); g.lineTo(px + 18, py - 24); g.lineTo(px, py - 18); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke() }
      { const px = sx(d.me.x), py = sy(d.me.z), a = d.me.h; g.save(); g.translate(px, py); g.rotate(-a); g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.fillStyle = '#22d3ee'; g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.fill(); g.restore(); txt('Ich', px, py - 16, '#22d3ee') }
    }
    draw()
    const ro = new ResizeObserver(fit); ro.observe(c)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const c = cv.current!, r = c.getBoundingClientRect(), s = c.width / r.width, { vx, vz, k } = view.current
    return { x: vx - ((e.clientX - r.left) * s - c.width / 2) / k, z: vz - ((e.clientY - r.top) * s - c.height / 2) / k }
  }
  const zoom = (f: number) => { view.current.k = Math.max(0.05, Math.min(2, view.current.k * f)); bump((n) => n + 1) }
  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col bg-slate-900 text-white" role="dialog" aria-label="Große Karte">
      <div className="flex flex-wrap items-center gap-2 p-2">
        <b className="mr-auto text-sm">🗺 Karte – tippe auf einen Punkt als Ziel</b>
        <button type="button" onClick={() => zoom(1.4)} className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 text-xl" aria-label="Hineinzoomen">+</button>
        <button type="button" onClick={() => zoom(1 / 1.4)} className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 text-xl" aria-label="Herauszoomen">−</button>
        <button type="button" onClick={() => onPick(null)} className="min-h-[44px] rounded-lg bg-white/15 px-3 text-sm">Ziel löschen</button>
        <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-rose-600 px-4 text-sm font-semibold">Schließen</button>
      </div>
      <canvas ref={cv} className="min-h-0 w-full flex-1 touch-none"
        onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: view.current.vx, vz: view.current.vz } }}
        onPointerMove={(e) => { const d = drag.current; if (!d) return; const c = cv.current!, s = c.width / c.getBoundingClientRect().width; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) d.moved = true; if (d.moved) { view.current.vx = d.vx + ((e.clientX - d.x) * s) / view.current.k; view.current.vz = d.vz + ((e.clientY - d.y) * s) / view.current.k } }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (d && !d.moved) onPick(toWorld(e)) }}
        onWheel={(e) => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)} />
    </div>,
    (document.fullscreenElement as HTMLElement | null) ?? document.body,
  )
}
