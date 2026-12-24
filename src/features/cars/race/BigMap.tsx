import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MOUNTAINS, WORLD } from './mountains'
import { POI_COLOR, POI_LETTER, pois } from './poi'
import { PLACES, paintStreets, paintWorld } from './worldMap'
import { shown, shownHeading, unshown } from './gfx/lift'

export interface BigMapData { me: { x: number; z: number; h: number }; players: Array<{ x: number; z: number; name: string; color: string }>; nav: { x: number; z: number } | null }

/** Große Karte (Vollbild): ganze Welt mit Norden oben, alle Mitspielenden mit Namen; Tippen setzt ein Ziel (blaue gestrichelte Linie im Spiel, Markierung auf der Minimap). Ziehen verschiebt, +/− zoomt. */
export default function BigMap({ data, onPick, onClose }: { data: () => BigMapData; onPick: (t: { x: number; z: number } | null) => void; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const view = useRef({ vx: 0, vz: 300, k: 0.2 })
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vz: number } | null>(null)
  const [, bump] = useState(0)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || ((e.key === 'm' || e.key === 'M') && !e.repeat)) { e.stopImmediatePropagation(); onClose() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onClose])
  useEffect(() => {
    const c = cv.current; if (!c) return
    const fit = () => { const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); view.current.k = Math.min(c.width / (WORLD.x1 - WORLD.x0 + 80), c.height / (WORLD.z1 - WORLD.z0 + 80)); view.current.vx = (WORLD.x0 + WORLD.x1) / 2; view.current.vz = (WORLD.z0 + WORLD.z1) / 2 }
    fit()
    { // beginnt bei mir, so nah, dass man Straßennamen lesen kann
      const m = dataRef.current().me, q = shown(m.x, m.z); if (q.x > WORLD.x0 && q.x < WORLD.x1 && q.z > WORLD.z0 && q.z < WORLD.z1) view.current = { vx: q.x, vz: q.z, k: Math.max(view.current.k, Math.max(c.width, c.height) / 1500) } }
    let raf = 0
    const draw = () => {
      raf = requestAnimationFrame(draw)
      const g = c.getContext('2d'); if (!g) return
      const W = c.width, H = c.height, { vx, vz, k } = view.current, d = dataRef.current()
      g.setTransform(1, 0, 0, 1, 0, 0); g.fillStyle = '#111827'; g.fillRect(0, 0, W, H)
      // Welt → Bild: +x nach links, +z nach oben (wie die Minimap bei Blick nach Norden)
      g.setTransform(-k, 0, 0, -k, W / 2 + k * vx, H / 2 + k * vz)
      paintWorld(g, k)
      // Beschriftungen und Punkte ohne Spiegelung
      g.setTransform(1, 0, 0, 1, 0, 0)
      const sx = (x: number) => W / 2 - k * (x - vx), sy = (z: number) => H / 2 - k * (z - vz)
      const fs = Math.round(Math.max(11, W / 60))
      const txt = (t: string, x: number, y: number, col = '#fff', size = fs) => { g.font = `bold ${size}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'bottom'; g.lineWidth = 4; g.strokeStyle = '#000'; g.strokeText(t, x, y); g.fillStyle = col; g.fillText(t, x, y) }
      paintStreets(g, k, (x, z) => [sx(x), sy(z)], W, H)
      for (const p of PLACES) txt(p.name, sx(p.x), sy(p.z) - 2, p.name === 'Schule' ? '#fcd34d' : '#fff')
      MOUNTAINS.forEach((m, i) => txt(`Berg ${i + 1}`, sx(m.x), sy(m.z) - 2, '#fde68a'))
      for (const p of pois()) { const q = shown(p.x, p.z), px = sx(q.x), py = sy(q.z), r = Math.max(7, W / 110); g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, r + 1.5, 0, 7); g.fill(); g.fillStyle = POI_COLOR[p.kind]; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.fillStyle = '#0f172a'; g.font = `bold ${Math.round(r * 1.2)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(POI_LETTER[p.kind], px, py + 0.5) }
      for (const o of d.players) { const q = shown(o.x, o.z), px = sx(q.x), py = sy(q.z); g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.fillStyle = o.color; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); txt(o.name, px, py - 9) }
      if (d.nav) { const q = shown(d.nav.x, d.nav.z), px = sx(q.x), py = sy(q.z); g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - 30); g.stroke(); g.strokeStyle = '#38bdf8'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#38bdf8'; g.beginPath(); g.moveTo(px, py - 30); g.lineTo(px + 18, py - 24); g.lineTo(px, py - 18); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke() }
      { const q = shown(d.me.x, d.me.z), px = sx(q.x), py = sy(q.z), a = shownHeading(d.me.x, d.me.z, d.me.h); g.save(); g.translate(px, py); g.rotate(-a); g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.fillStyle = '#22d3ee'; g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.fill(); g.restore(); txt('Ich', px, py - 16, '#22d3ee') }
    }
    draw()
    let first = true; const ro = new ResizeObserver(() => { if (first) { first = false; return } const v = { ...view.current }; fit(); view.current = v }); ro.observe(c)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const c = cv.current!, r = c.getBoundingClientRect(), s = c.width / r.width, { vx, vz, k } = view.current
    const p = unshown(vx - ((e.clientX - r.left) * s - c.width / 2) / k, vz - ((e.clientY - r.top) * s - c.height / 2) / k, 0, true)
    return { x: p.x, z: p.z }
  }
  const zoom = (f: number) => { view.current.k = Math.max(0.05, Math.min(2, view.current.k * f)); bump((n) => n + 1) }
  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col bg-slate-900 text-white" role="dialog" aria-label="Große Karte">
      <div className="flex flex-wrap items-center gap-2 p-2">
        <b className="mr-auto text-sm">🗺 Karte – tippe auf einen Punkt als Ziel (M schließt)</b>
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
