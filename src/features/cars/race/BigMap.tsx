import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import { MOUNTAINS, WORLD } from './mountains'
import { POI_COLOR, POI_LETTER, pois, type Poi, type PoiKind } from './poi'
import { PLACES, paintStreets, paintWorld } from './worldMap'

/** Was gibt es dort? (Karte: beim Drüberfahren bzw. Antippen) */
const WAS: Record<PoiKind, string> = { bank: 'Tresor und Geldautomat', shop: 'Einkaufen und Kasse', gym: 'Trainieren für mehr Leben', hospital: 'Hier wachst du wieder auf', police: 'Wache und Gefängnis', weapons: 'Waffen und Schutzweste', army: 'Panzer, Hubschrauber, Waffenkammer', fire: 'Feuerwehr-Einsätze', bikes: 'Fahrräder kaufen und testen', jewel: 'Schmuck hinter Glas', cars: 'Autos kaufen und abholen', factory: 'Werkzeug herstellen', casino: 'Blackjack, Automaten, Tresor', arcade: 'Spielautomaten', paintball: 'Paintball und Lasertag', clothes: 'Neue Kleidung', museum: 'Ausstellung und Schätze' }
export interface BigMapData { me: { x: number; z: number; h: number }; players: Array<{ x: number; z: number; name: string; color: string }>; nav: { x: number; z: number } | null }

/** Große Karte (Vollbild): ganze Welt mit Norden oben, alle Mitspielenden mit Namen; Tippen setzt ein Ziel (Wegweiser am Tacho, Linie auf der kleinen Karte). Ziehen verschiebt, +/− zoomt. */
export default function BigMap({ data, onPick, onClose }: { data: () => BigMapData; onPick: (t: { x: number; z: number } | null) => void; onClose: () => void }) {
  const cv = useRef<HTMLCanvasElement>(null)
  const dataRef = useRef(data)
  dataRef.current = data
  const view = useRef({ vx: 0, vz: 300, k: 0.2 })
  const drag = useRef<{ x: number; y: number; moved: boolean; vx: number; vz: number } | null>(null)
  const [, bump] = useState(0), [tipp, setTipp] = useState<{ p: Poi; x: number; y: number; fest: boolean } | null>(null), hell = useRef<string | null>(null)
  hell.current = tipp?.p.id ?? null
  /** Symbol unter dem Zeiger (Finger: größerer Fangkreis) */
  const treffer = (e: { clientX: number; clientY: number }, finger: boolean): { p: Poi; x: number; y: number } | null => {
    const c = cv.current; if (!c) return null; const r = c.getBoundingClientRect(), s = c.width / r.width, { vx, vz, k } = view.current; let best: { p: Poi; x: number; y: number } | null = null, bd = finger ? 30 : 17
    for (const p of pois()) { const x = (c.width / 2 - k * (p.x - vx)) / s, y = (c.height / 2 - k * (p.z - vz)) / s, d = Math.hypot(e.clientX - r.left - x, e.clientY - r.top - y); if (d < bd) { bd = d; best = { p, x, y } } } return best
  }
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.key === 'Escape' || ((e.key === 'm' || e.key === 'M') && !e.repeat)) { e.stopImmediatePropagation(); onClose() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onClose])
  useEffect(() => {
    const c = cv.current; if (!c) return
    const fit = () => { const r = c.getBoundingClientRect(), dpr = Math.min(2, window.devicePixelRatio || 1); c.width = Math.round(r.width * dpr); c.height = Math.round(r.height * dpr); view.current.k = Math.min(c.width / (WORLD.x1 - WORLD.x0 + 80), c.height / (WORLD.z1 - WORLD.z0 + 80)); view.current.vx = (WORLD.x0 + WORLD.x1) / 2; view.current.vz = (WORLD.z0 + WORLD.z1) / 2 }
    fit()
    { // beginnt bei mir, so nah, dass man Straßennamen lesen kann
      const m = dataRef.current().me, q = m; if (q.x > WORLD.x0 && q.x < WORLD.x1 && q.z > WORLD.z0 && q.z < WORLD.z1) view.current = { vx: q.x, vz: q.z, k: Math.max(view.current.k, Math.max(c.width, c.height) / 1500) } }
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
      for (const p of pois()) { const q = p, px = sx(q.x), py = sy(q.z), r = Math.max(7, W / 110) * (hell.current === p.id ? 1.45 : 1); g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, r + 1.5, 0, 7); g.fill(); g.fillStyle = POI_COLOR[p.kind]; g.beginPath(); g.arc(px, py, r, 0, 7); g.fill(); g.fillStyle = '#0f172a'; g.font = `bold ${Math.round(r * 1.2)}px sans-serif`; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(POI_LETTER[p.kind], px, py + 0.5) }
      for (const o of d.players) { const q = o, px = sx(q.x), py = sy(q.z); g.fillStyle = '#000'; g.beginPath(); g.arc(px, py, 8, 0, 7); g.fill(); g.fillStyle = o.color; g.beginPath(); g.arc(px, py, 6, 0, 7); g.fill(); txt(o.name, px, py - 9) }
      if (d.nav) { const q = d.nav, px = sx(q.x), py = sy(q.z); g.strokeStyle = '#000'; g.lineWidth = 5; g.beginPath(); g.moveTo(px, py); g.lineTo(px, py - 30); g.stroke(); g.strokeStyle = '#38bdf8'; g.lineWidth = 3; g.stroke(); g.fillStyle = '#38bdf8'; g.beginPath(); g.moveTo(px, py - 30); g.lineTo(px + 18, py - 24); g.lineTo(px, py - 18); g.closePath(); g.fill(); g.strokeStyle = '#000'; g.lineWidth = 1.5; g.stroke() }
      { const q = d.me, px = sx(q.x), py = sy(q.z), a = d.me.h; g.save(); g.translate(px, py); g.rotate(-a); g.fillStyle = '#000'; g.beginPath(); g.moveTo(0, -14); g.lineTo(10, 10); g.lineTo(0, 5); g.lineTo(-10, 10); g.closePath(); g.fill(); g.fillStyle = '#22d3ee'; g.beginPath(); g.moveTo(0, -11); g.lineTo(7.5, 8); g.lineTo(0, 4); g.lineTo(-7.5, 8); g.closePath(); g.fill(); g.restore(); txt('Ich', px, py - 16, '#22d3ee') }
    }
    draw()
    let first = true; const ro = new ResizeObserver(() => { if (first) { first = false; return } const v = { ...view.current }; fit(); view.current = v }); ro.observe(c)
    return () => { cancelAnimationFrame(raf); ro.disconnect() }
  }, [])
  const toWorld = (e: { clientX: number; clientY: number }) => {
    const c = cv.current!, r = c.getBoundingClientRect(), s = c.width / r.width, { vx, vz, k } = view.current
    return { x: vx - ((e.clientX - r.left) * s - c.width / 2) / k, z: vz - ((e.clientY - r.top) * s - c.height / 2) / k }
  }
  const zoom = (f: number) => { setTipp(null); view.current.k = Math.max(0.05, Math.min(2, view.current.k * f)); bump((n) => n + 1) }
  return createPortal(
    <div className="fixed inset-0 z-[95] flex flex-col bg-slate-900 text-white" role="dialog" aria-label="Große Karte">
      <div className="flex flex-wrap items-center gap-2 p-2">
        <b className="mr-auto text-sm">🗺 Karte – Buchstaben antippen zeigt den Namen, freie Stellen werden zum Ziel (M schließt)</b>
        <button type="button" onClick={() => zoom(1.4)} className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 text-xl" aria-label="Hineinzoomen">+</button>
        <button type="button" onClick={() => zoom(1 / 1.4)} className="min-h-[44px] min-w-[44px] rounded-lg bg-white/15 text-xl" aria-label="Herauszoomen">−</button>
        <button type="button" onClick={() => onPick(null)} className="min-h-[44px] rounded-lg bg-white/15 px-3 text-sm">Ziel löschen</button>
        <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-rose-600 px-4 text-sm font-semibold">Schließen</button>
      </div>
      <div className="relative flex min-h-0 flex-1">
      <canvas ref={cv} className="min-h-0 w-full flex-1 touch-none"
        onPointerDown={(e) => { (e.currentTarget as HTMLElement).setPointerCapture?.(e.pointerId); drag.current = { x: e.clientX, y: e.clientY, moved: false, vx: view.current.vx, vz: view.current.vz } }}
        onPointerMove={(e) => { const d = drag.current; if (!d) { if (e.pointerType === 'mouse') setTipp((o) => { if (o?.fest) return o; const t = treffer(e, false); return t ? (o?.p === t.p ? o : { ...t, fest: false }) : null }); return } const c = cv.current!, s = c.width / c.getBoundingClientRect().width; if (Math.hypot(e.clientX - d.x, e.clientY - d.y) > 6) { d.moved = true; setTipp(null) } if (d.moved) { view.current.vx = d.vx + ((e.clientX - d.x) * s) / view.current.k; view.current.vz = d.vz + ((e.clientY - d.y) * s) / view.current.k } }}
        onPointerUp={(e) => { const d = drag.current; drag.current = null; if (!d || d.moved) return; const t = treffer(e, e.pointerType !== 'mouse'); if (t) setTipp({ ...t, fest: true }); else { setTipp(null); onPick(toWorld(e)) } }}
        onPointerLeave={() => setTipp((o) => (o?.fest ? o : null))}
        onWheel={(e) => zoom(e.deltaY < 0 ? 1.15 : 1 / 1.15)} />
      {tipp && <div role="status" className={`absolute z-10 w-max max-w-[240px] -translate-x-1/2 rounded-xl border border-white/25 bg-slate-950/95 px-3 py-2 text-center shadow-xl ${tipp.fest ? '' : 'pointer-events-none'}`}
        style={{ left: Math.max(120, Math.min((cv.current?.clientWidth ?? 400) - 120, tipp.x)), top: tipp.y > 150 ? tipp.y - 18 : tipp.y + 18, transform: `translate(-50%, ${tipp.y > 150 ? '-100%' : '0'})` }}>
        <b className="block text-base" style={{ color: POI_COLOR[tipp.p.kind] }}>{tipp.p.name}</b>
        <span className="block text-xs text-slate-300">{WAS[tipp.p.kind]}</span>
        {tipp.fest ? <button type="button" onClick={() => { onPick({ x: tipp.p.x + tipp.p.nx * 3, z: tipp.p.z + tipp.p.nz * 3 }); setTipp(null) }} className="mt-2 min-h-[44px] w-full rounded-lg bg-sky-600 px-4 text-sm font-bold">Route planen</button> : <span className="block text-[11px] text-slate-400">Klicken für die Route</span>}
      </div>}
      </div>
    </div>,
    document.body,
  )
}
