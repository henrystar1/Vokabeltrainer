/** Fortschritt beim Start in Prozent, aus echten Arbeitsschritten. Der Ladebildschirm bleibt, bis die Welt steht und die Bilder gleichmäßig kommen. */
const STEP = { load: [2, 10], build: [10, 28], setup: [28, 34], shader: [34, 45], world: [45, 90], settle: [90, 100] } as const
export type BootPhase = keyof typeof STEP
export class BootMeter {
  value = 0
  /** Anteil 0–1 eines Abschnitts melden; die Anzeige läuft nie rückwärts (Aufträge können unterwegs mehr werden). true = ganze Zahl hat sich geändert */
  set(phase: BootPhase, part: number): boolean {
    const p = Math.max(0, Math.min(1, Number.isFinite(part) ? part : 0)), [a, b] = STEP[phase], v = Math.floor(a + (b - a) * p + 1e-6)
    if (v <= this.value) return false
    this.value = v; return true
  }
}
/** Umgebung: Bauaufträge zählen drei Viertel, die wachsende Sichtweite (bis 1200 m) ein Viertel */
export const worldPart = (built: number, done: boolean, far: number): number => (done ? 1 : Math.min(0.99, built)) * 0.75 + Math.max(0, Math.min(1, (far - 170) / 1030)) * 0.25

/** Wartet, bis das Spiel ruhig läuft: 1,2 s ohne Ruckler am Stück, höchstens 6 s (langsame Geräte kommen trotzdem hinein) */
export class Settle {
  /** noch Vorbereitungen offen (Shader) */
  hold = false
  private calm = 0
  private all = 0
  private avg = 0
  static readonly CALM = 1.2
  static readonly MAX = 6
  get done(): boolean { return this.all >= Settle.MAX || (!this.hold && this.calm >= Settle.CALM) }
  tick(dt: number): number {
    this.all += dt
    const jerk = dt > Math.max(0.034, this.avg * 1.7)
    this.avg = this.avg ? this.avg + (Math.min(dt, 0.2) - this.avg) * 0.15 : Math.min(dt, 0.2)
    this.calm = jerk || this.hold ? 0 : this.calm + dt
    return this.done ? 1 : Math.min(0.99, Math.max(this.calm / Settle.CALM, this.all / Settle.MAX))
  }
}
