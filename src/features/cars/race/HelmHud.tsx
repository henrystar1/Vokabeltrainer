import { useEffect, useRef } from 'react'
import { lumi } from './stimme'

/** Ziel auf dem Visier: x, y in 0–1 (Bild), d = Entfernung in m */
export interface HelmZiel { x: number; y: number; d: number; art: 'polizei' | 'heli' | 'person' | 'ziel'; name: string }
export interface HelmWerte { h: number; pitch: number; kmh: number; hoehe: number; steigt: number; hp: number; sterne: number; sucht: boolean; ziele: HelmZiel[]; /** 0–1 während eines Scans, sonst −1 */ scan: number; meldung: string; zeit: string }
const RICHT = ['N', 'NO', 'O', 'SO', 'S', 'SW', 'W', 'NW']
/** Beschriftung einer Marke auf dem Kompassband */
export const kompass = (grad: number): string => { const g = ((Math.round(grad) % 360) + 360) % 360; return g % 45 === 0 ? RICHT[g / 45] : String(g) }

/** Durchsichtige Anzeige im Helm des Fluganzugs: Kompass, Tempo, Höhe, Ziele mit Entfernung und die Worte von Lumi. Alles in einem Bild gezeichnet, damit es nichts kostet. */
export default function HelmHud({ lese }: { lese: () => HelmWerte | null }) {
  const ref = useRef<HTMLCanvasElement>(null), hol = useRef(lese); hol.current = lese
  useEffect(() => {
    const c = ref.current, g = c?.getContext('2d'); if (!c || !g) return; let raf = 0, zuletzt = 0, auf = 0; const F = '125,245,214', farbe = (a: number, f = F) => `rgba(${f},${a})`, still = matchMedia('(prefers-reduced-motion: reduce)').matches
    const mal = (t: number) => {
      raf = requestAnimationFrame(mal); if (t - zuletzt < 45) return; const dt = Math.min(0.2, (t - zuletzt) / 1000); zuletzt = t; const W = c.clientWidth, H = c.clientHeight, q = Math.min(2, devicePixelRatio || 1); if (!W || !H) return
      if (c.width !== Math.round(W * q) || c.height !== Math.round(H * q)) { c.width = Math.round(W * q); c.height = Math.round(H * q) } g.setTransform(q, 0, 0, q, 0, 0); g.clearRect(0, 0, W, H); const v = hol.current(); if (!v) { auf = 0; return }
      auf = still ? 1 : Math.min(1, auf + dt * 1.6); const e = 1 - (1 - auf) ** 3, cx = W / 2, cy = H / 2, R = Math.min(W * 0.24, H * 0.27) * (0.8 + 0.2 * e), rot = v.hp < 30 ? '255,120,110' : F; g.globalAlpha = e; g.lineWidth = 1.5; g.textBaseline = 'middle'; g.shadowColor = 'rgba(0,20,20,.75)'; g.shadowBlur = 4
      const text = (s: string, x: number, y: number, a: CanvasTextAlign = 'center', px = 12, f = farbe(0.95), fett = 600) => { g.font = `${fett} ${px}px ui-sans-serif, system-ui, sans-serif`; g.textAlign = a; g.fillStyle = f; g.fillText(s, x, y) }
      // Visierrand: zwei geschwungene Linien
      g.strokeStyle = farbe(0.28); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * W * 0.2, H * 0.985); g.quadraticCurveTo(cx + s * W * 0.47, H * 0.93, cx + s * W * 0.488, cy); g.quadraticCurveTo(cx + s * W * 0.47, H * 0.07, cx + s * W * 0.2, H * 0.015); g.stroke() }
      // Kompassband über der Mitte
      const ky = cy - R - 14, grad = (v.h * 180) / Math.PI, bw = Math.min(170, W * 0.22); g.strokeStyle = farbe(0.7); for (let d = -45; d <= 45; d += 5) { const m = Math.round((grad + d) / 5) * 5, off = m - grad; if (Math.abs(off) > 44) continue; const x = cx + (off / 45) * bw, gross = m % 15 === 0; g.globalAlpha = e * (1 - Math.abs(off) / 50); g.beginPath(); g.moveTo(x, ky); g.lineTo(x, ky - (gross ? 9 : 5)); g.stroke(); if (gross) text(kompass(m), x, ky - 17, 'center', m % 45 === 0 ? 13 : 10) } g.globalAlpha = e; g.beginPath(); g.moveTo(cx - 5, ky + 7); g.lineTo(cx, ky + 1); g.lineTo(cx + 5, ky + 7); g.stroke()
      // künstlicher Horizont
      g.save(); g.beginPath(); g.rect(cx - R * 0.5, cy - R * 0.7, R, R * 1.4); g.clip(); for (let p = -60; p <= 60; p += 15) { const y = cy + ((v.pitch * 180) / Math.PI - p) * (R / 45), b = p ? R * 0.13 : R * 0.26; if (Math.abs(y - cy) < 16) continue; g.strokeStyle = farbe(p ? 0.35 : 0.65); for (const s of [-1, 1]) { g.beginPath(); g.moveTo(cx + s * (R * 0.18), y); g.lineTo(cx + s * (R * 0.18 + b), y); g.stroke() } } g.restore()
      // Tempo links, Höhe rechts: Bögen mit Zahl
      const bogen = (s: number, w: number, zahl: string, einheit: string) => { const m = s < 0 ? Math.PI : 0, h = 0.62, k = Math.max(0, Math.min(1, w)); g.lineWidth = 5; g.strokeStyle = farbe(0.18); g.beginPath(); g.arc(cx, cy, R, m - h, m + h); g.stroke(); g.strokeStyle = farbe(0.85); g.beginPath(); if (s < 0) g.arc(cx, cy, R, m + h - 2 * h * k, m + h); else g.arc(cx, cy, R, m + h - 2 * h * k, m + h); if (s < 0) { g.beginPath(); g.arc(cx, cy, R, m - h, m - h + 2 * h * k) } g.stroke(); g.lineWidth = 1.5; text(zahl, cx + s * (R + 14), cy - 6, s < 0 ? 'right' : 'left', 21, farbe(1), 700); text(einheit, cx + s * (R + 14), cy + 12, s < 0 ? 'right' : 'left', 11, farbe(0.75)) }
      bogen(-1, v.kmh / 400, String(Math.round(v.kmh)), 'km/h'); bogen(1, v.hoehe / 600, String(Math.round(v.hoehe)), `m ${v.steigt > 0.5 ? '▲' : v.steigt < -0.5 ? '▼' : ''}`)
      // Leben als Bogen unten
      g.lineWidth = 4; g.strokeStyle = farbe(0.18, rot); g.beginPath(); g.arc(cx, cy, R, Math.PI / 2 - 0.5, Math.PI / 2 + 0.5); g.stroke(); g.strokeStyle = farbe(0.9, rot); g.beginPath(); g.arc(cx, cy, R, Math.PI / 2 + 0.5 - Math.max(0, Math.min(1, v.hp / 100)), Math.PI / 2 + 0.5); g.stroke(); g.lineWidth = 1.5
      // Scan: Welle nach außen
      if (v.scan >= 0) { g.strokeStyle = farbe(0.7 * (1 - v.scan)); g.lineWidth = 3; g.beginPath(); g.arc(cx, cy, v.scan * Math.hypot(W, H) * 0.5, 0, 7); g.stroke(); g.lineWidth = 1.5 }
      // Ziele: Ecken um die Person, Entfernung darunter
      for (const z of v.ziele) { const x = z.x * W, y = z.y * H, s = Math.max(9, Math.min(34, 420 / Math.max(6, z.d))), f = z.art === 'person' ? '150,205,255' : z.art === 'ziel' ? '255,220,120' : '255,125,115'; g.strokeStyle = farbe(0.95, f); for (const a of [-1, 1]) for (const b of [-1, 1]) { g.beginPath(); g.moveTo(x + a * s, y + b * s * 0.45); g.lineTo(x + a * s, y + b * s); g.lineTo(x + a * s * 0.45, y + b * s); g.stroke() } text(`${z.name} ${Math.round(z.d)} m`, x, y + s + 10, 'center', 11, farbe(1, f)) }
      // Worte von Lumi und Meldungen unter der Mitte
      const spricht = performance.now() < lumi.bis && !!lumi.zeile, zeile = spricht ? lumi.zeile : v.meldung; if (zeile) { const y = cy + R + 22; g.font = '600 14px ui-sans-serif, system-ui, sans-serif'; const b = Math.min(W * 0.7, g.measureText(zeile).width + (spricht ? 58 : 24)); g.shadowBlur = 0; g.fillStyle = 'rgba(4,22,24,.55)'; g.beginPath(); g.roundRect(cx - b / 2, y - 14, b, 28, 8); g.fill(); if (spricht) for (let i = 0; i < 5; i++) { const h = still ? 6 : 4 + 8 * Math.abs(Math.sin(t / 130 + i * 1.1)); g.fillStyle = farbe(0.95); g.fillRect(cx - b / 2 + 12 + i * 5, y - h / 2, 3, h) } g.save(); g.beginPath(); g.rect(cx - b / 2, y - 14, b - 8, 28); g.clip(); text(zeile, cx - b / 2 + (spricht ? 44 : 12), y + 1, 'left', 14, farbe(1)); g.restore() }
      g.shadowBlur = 4; if (v.sterne) text(v.sucht ? 'Sie suchen dich' : 'Sichtkontakt', cx, ky + 20, 'center', 12, farbe(0.95, '255,150,130')); text(`${lumi.hoert ? 'Lumi hört zu   ' : ''}${v.zeit}`, cx, cy + R - 22, 'center', 11, farbe(0.7)); g.globalAlpha = 1
    }
    raf = requestAnimationFrame(mal); return () => cancelAnimationFrame(raf)
  }, [])
  return <canvas ref={ref} aria-hidden className="pointer-events-none absolute inset-0 z-10 h-full w-full" />
}
