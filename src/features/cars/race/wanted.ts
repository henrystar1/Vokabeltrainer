/** Fahndung: Die Sterne verschwinden nur, wenn man der Polizei wirklich entkommt (lange genug außer Sicht) – oder wenn man festgenommen wird. */
export type WantedEvent = 'lost' | 'seen' | 'escaped' | 'busted' | 'star'
export const HIDE_AFTER = 2.5
/** Sekunden außer Sicht bis zum Entkommen */
export const hideNeed = (stars: number): number => Math.min(75, 14 + stars * 7)
/** Suchgebiet um den letzten bekannten Ort (m) */
export const searchRadius = (stars: number): number => 90 + Math.min(8, stars) * 22
/** Nach so vielen Sekunden in Sichtweite kommt ein Stern dazu (höchstens bis 5) */
const STAR_EVERY = 50
export class Wanted {
  /** Zeit außer Sicht (s), letzter bekannter Ort, Festnahme 0–1 */
  hidden = 0; x = 0; z = 0; cuff = 0
  private inSight = 0
  private gone = false
  start(x: number, z: number): void { this.hidden = 0; this.cuff = 0; this.inSight = 0; this.gone = false; this.x = x; this.z = z }
  get searching(): boolean { return this.gone }
  progress(stars: number): number { return this.gone ? Math.min(1, (this.hidden - HIDE_AFTER) / hideNeed(stars)) : 0 }
  /** `seen`: ein Polizist hat freie Sicht; `grab`: ein Polizist steht direkt am (langsamen) Spieler */
  tick(dt: number, x: number, z: number, stars: number, seen: boolean, grab: boolean): WantedEvent | null {
    this.cuff = Math.max(0, Math.min(1, this.cuff + (grab ? dt / 2.8 : -dt / 1.4)))
    if (this.cuff >= 1) return 'busted'
    if (seen) {
      this.x = x; this.z = z; this.hidden = 0; const was = this.gone; this.gone = false
      this.inSight += dt; if (this.inSight > STAR_EVERY) { this.inSight = 0; if (stars < 5) return 'star' }
      return was ? 'seen' : null
    }
    // außerhalb des Suchgebiets geht es schneller, mittendrin langsamer
    const far = Math.hypot(x - this.x, z - this.z) > searchRadius(stars)
    this.hidden += this.gone ? dt * (far ? 1.7 : 0.8) : dt
    if (!this.gone && this.hidden > HIDE_AFTER) { this.gone = true; return 'lost' }
    return this.gone && this.hidden - HIDE_AFTER >= hideNeed(stars) ? 'escaped' : null
  }
  /** Wohin ein Polizist beim Suchen fährt: wechselnde Punkte im Suchgebiet */
  searchPoint(bot: number, now: number, stars: number): { x: number; z: number } {
    const k = Math.floor(now / 9000 + bot * 0.37), a = (Math.sin(k * 12.9898 + bot * 78.233) * 43758.5453) % 6.283, r = searchRadius(stars) * (0.25 + 0.75 * Math.abs(Math.sin(k * 3.7 + bot)))
    return { x: this.x + Math.cos(a) * r, z: this.z + Math.sin(a) * r }
  }
}
