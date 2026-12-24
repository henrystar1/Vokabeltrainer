/** Grafikstufen: „auto“ startet hoch und schaltet herunter, wenn das Gerät nicht flüssig läuft. */
export type Quality = 'start' | 'niedrig' | 'mittel' | 'hoch'
export type QualityPick = Quality | 'auto'
export interface QualityCfg { pixel: number; shadow: number; shadowR: number; envMap: boolean }
export const QUALITY: Record<Quality, QualityCfg> = {
  // Startphase: grob, aber mit denselben Shadern wie „hoch“ (sonst müssten beim Hochschalten alle neu übersetzt werden)
  start: { pixel: 0.75, shadow: 512, shadowR: 45, envMap: true },
  niedrig: { pixel: 1, shadow: 0, shadowR: 0, envMap: true },
  mittel: { pixel: 1.5, shadow: 1024, shadowR: 70, envMap: true },
  hoch: { pixel: 2, shadow: 2048, shadowR: 95, envMap: true },
}
const KEY = 'vt-race-gfx'
export const loadQuality = (): QualityPick => { try { const v = localStorage.getItem(KEY); return v === 'niedrig' || v === 'mittel' || v === 'hoch' ? v : 'auto' } catch { return 'auto' } }
export const saveQuality = (q: QualityPick): void => { try { localStorage.setItem(KEY, q) } catch { /* ignorieren */ } }

/** Misst die Bildrate und schlägt eine niedrigere Stufe vor, wenn sie dauerhaft unter `min` liegt (Ladezeit wird übersprungen). */
export class AutoQuality {
  private slow = 0
  private wait = 6
  constructor(public level: Quality, private min = 27) {}
  /** Sekunden seit dem letzten Bild melden; liefert die neue Stufe, wenn gewechselt werden soll */
  frame(dt: number): Quality | null {
    if (dt > 0.5) return null // Tab war im Hintergrund
    if (this.wait > 0) { this.wait -= dt; return null }
    this.slow = Math.max(0, this.slow + (dt > 1 / this.min ? dt : -dt * 1.5))
    if (this.slow < 3 || this.level === 'niedrig') return null
    this.slow = 0; this.wait = 5
    this.level = this.level === 'hoch' ? 'mittel' : 'niedrig'
    return this.level
  }
}

/** Dynamische Auflösung: hält die Bildrate, indem die Bildpunkte in kleinen Stufen angepasst werden (nur bei „auto“). */
export class DynRes {
  scale = 1
  private avg = 1 / 60
  private wait = 3
  constructor(private lo = 1 / 50, private hi = 1 / 58, private min = 0.6) {}
  /** Sekunden seit dem letzten Bild; true, wenn sich die Auflösung geändert hat */
  frame(dt: number): boolean {
    if (dt > 0.3 || dt <= 0) return false
    this.avg += (dt - this.avg) * 0.06
    if ((this.wait -= dt) > 0) return false
    if (this.avg > this.lo && this.scale > this.min) { this.scale = Math.max(this.min, Math.round((this.scale - (this.avg > 1 / 35 ? 0.2 : 0.1)) * 100) / 100); this.wait = 1.2; return true }
    if (this.avg < this.hi && this.scale < 1) { this.scale = Math.min(1, Math.round((this.scale + 0.05) * 100) / 100); this.wait = 4; return true }
    return false
  }
}
