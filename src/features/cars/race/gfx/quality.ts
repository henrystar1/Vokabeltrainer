/** Grafikstufen: „auto“ startet hoch und schaltet herunter, wenn das Gerät nicht flüssig läuft. */
export type Quality = 'niedrig' | 'mittel' | 'hoch'
export type QualityPick = Quality | 'auto'
export interface QualityCfg { pixel: number; shadow: number; shadowR: number; envMap: boolean }
export const QUALITY: Record<Quality, QualityCfg> = {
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
