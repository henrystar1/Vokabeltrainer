import { useEffect, useRef, useState, useSyncExternalStore } from 'react'
import { clips } from './clip'

const PLATZ = 'vt-clip-platz', G = 56
/** Platz als Anteil der freien Fläche (0–1): So sitzt der Knopf auch nach dem Drehen des iPads noch im Bild */
export const liesPlatz = (s: string | null): { x: number; y: number } => { try { const p = JSON.parse(s ?? '') as { x?: unknown; y?: unknown }; if (typeof p.x === 'number' && typeof p.y === 'number' && p.x >= 0 && p.x <= 1 && p.y >= 0 && p.y <= 1) return { x: p.x, y: p.y } } catch { /* Voreinstellung */ } return { x: 0.985, y: 0.52 } }
/** Eigener Clip-Knopf: antippen speichert die letzte Minute, ziehen verschiebt ihn. Der Platz bleibt auf dem Gerät gespeichert. */
export default function ClipTaste() {
  useSyncExternalStore(clips.subscribe, clips.snapshot, clips.snapshot)
  const [p, setP] = useState(() => { let s: string | null = null; try { s = localStorage.getItem(PLATZ) } catch { /* egal */ } return liesPlatz(s) }), zug = useRef<{ id: number; x: number; y: number; px: number; py: number; weit: boolean } | null>(null), [zieht, setZieht] = useState(false), feld = useRef<HTMLDivElement>(null), neu = useRef(p)
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.code === 'F9' && !e.repeat && !clips.offen) { e.preventDefault(); void clips.knipsen() } }; window.addEventListener('keydown', k); return () => window.removeEventListener('keydown', k) }, [])
  const setz = (x: number, y: number) => { neu.current = { x: Math.max(0, Math.min(1, x)), y: Math.max(0, Math.min(1, y)) }; setP(neu.current) }, merk = () => { try { localStorage.setItem(PLATZ, JSON.stringify(neu.current)) } catch { /* egal */ } }
  return <div ref={feld} className="clip-feld"><button type="button" className={`clip-taste${zieht ? ' zieht' : ''}`} style={{ left: `calc((100% - ${G}px) * ${p.x})`, top: `calc((100% - ${G}px) * ${p.y})` }} aria-label="Clip der letzten Minute speichern (F9). Ziehen verschiebt den Knopf." title="Clip speichern (F9), ziehen zum Verschieben"
    onPointerDown={(e) => { e.stopPropagation(); if (e.button) return; e.currentTarget.setPointerCapture(e.pointerId); zug.current = { id: e.pointerId, x: e.clientX, y: e.clientY, px: p.x, py: p.y, weit: false } }}
    onPointerMove={(e) => { const z = zug.current, r = feld.current; if (!z || z.id !== e.pointerId || !r) return; e.stopPropagation(); const dx = e.clientX - z.x, dy = e.clientY - z.y; if (!z.weit && Math.hypot(dx, dy) < 9) return; if (!z.weit) { z.weit = true; setZieht(true) } setz(z.px + dx / Math.max(1, r.clientWidth - G), z.py + dy / Math.max(1, r.clientHeight - G)) }}
    onPointerUp={(e) => { const z = zug.current; zug.current = null; e.stopPropagation(); setZieht(false); e.currentTarget.blur(); if (!z) return; if (z.weit) merk(); else void clips.knipsen() }}
    onPointerCancel={() => { zug.current = null; setZieht(false); merk() }}
    onKeyDown={(e) => { if (e.key === 'Enter') { e.preventDefault(); e.stopPropagation(); void clips.knipsen() } }}
  ><span aria-hidden className="clip-bild-zeichen">🎬</span><span aria-hidden>Clip</span>{clips.an && <i aria-hidden />}</button></div>
}
