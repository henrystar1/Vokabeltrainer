/** Fortschritt beim Start in Prozent, aus echten Arbeitsschritten (keine Uhr). Bis PLAY deckt der Ladebildschirm alles ab, danach spielt man schon und die Umgebung wird fertig gebaut. */
export const PLAY = 60
const FROM = { load: 2, build: 14, setup: 40, shader: 48, world: PLAY } as const
const TO = { load: 14, build: 40, setup: 48, shader: PLAY, world: 100 } as const
export type BootPhase = keyof typeof FROM
export class BootMeter {
  value = 0
  /** Anteil 0–1 eines Abschnitts melden; die Anzeige läuft nie rückwärts (Aufträge können unterwegs mehr werden). true = ganze Zahl hat sich geändert */
  set(phase: BootPhase, part: number): boolean {
    const p = Math.max(0, Math.min(1, Number.isFinite(part) ? part : 0)), v = Math.floor(FROM[phase] + (TO[phase] - FROM[phase]) * p + 1e-6)
    if (v <= this.value) return false
    this.value = v; return true
  }
}
/** Umgebung: Bauaufträge zählen drei Viertel, die wachsende Sichtweite (bis 1200 m) ein Viertel */
export const worldPart = (built: number, done: boolean, far: number): number => (done ? 1 : Math.min(0.99, built)) * 0.75 + Math.max(0, Math.min(1, (far - 170) / 1030)) * 0.25
