/** Schusswaffen zu Fuß: alle Werte an einer Stelle. Jede Waffe hat einen klaren Vorteil und einen Nachteil. */
export type GunKind = 'pistol' | 'revolver' | 'smg' | 'shotgun' | 'rifle' | 'scout' | 'sniper' | 'heavy' | 'rocket'
export interface GunSpec {
  kind: GunKind; name: string; icon: string; /** Kennung in der Ausrüstungs-Maske */ bit: number
  /** Pause zwischen zwei Schüssen (ms); `auto`: schießt weiter, solange man gedrückt hält */ cd: number; auto: boolean
  range: number; /** Streuung (rad) */ spread: number; /** Kugeln je Schuss */ pellets: number
  /** Schaden je Kugel: Personen (Polizist hat 12 Punkte), Autos, Hubschrauber (140), Mitspieler zu Fuß / im Auto, Aliens */
  man: number; car: number; heli: number; pf: number; pc: number; alien: number
  /** Rückstoß 0–1, beidhändig, Magazin und Nachladezeit (s) */ kick: number; two: boolean; mag: number; reload: number
  /** kleinster Bildwinkel im Zielfernrohr (Grad): je kleiner, desto näher */ zoom?: number
  plus: string; minus: string
}
export const GUNS: Record<GunKind, GunSpec> = {
  pistol: { kind: 'pistol', name: 'Pistole', icon: '🔫', bit: 8, cd: 330, auto: false, range: 150, spread: 0.006, pellets: 1, man: 4, car: 5, heli: 4, pf: 12, pc: 6, alien: 9, kick: 0.5, two: false, mag: 15, reload: 1.1, plus: 'Leicht, genau, schnell nachgeladen', minus: 'Wenig Schaden' },
  revolver: { kind: 'revolver', name: 'Revolver', icon: '🤠', bit: 65536, cd: 620, auto: false, range: 170, spread: 0.003, pellets: 1, man: 12, car: 10, heli: 9, pf: 26, pc: 12, alien: 20, kick: 1, two: false, mag: 6, reload: 1.9, plus: 'Ein Treffer reicht', minus: 'Nur 6 Schuss' },
  smg: { kind: 'smg', name: 'Maschinenpistole', icon: '⚡', bit: 131072, cd: 78, auto: true, range: 85, spread: 0.03, pellets: 1, man: 2.4, car: 2, heli: 2, pf: 5, pc: 2, alien: 4, kick: 0.22, two: true, mag: 40, reload: 1.5, plus: 'Dauerfeuer, am schnellsten', minus: 'Nur auf kurze Entfernung' },
  shotgun: { kind: 'shotgun', name: 'Schrotflinte', icon: '💥', bit: 262144, cd: 850, auto: false, range: 38, spread: 0.065, pellets: 8, man: 4, car: 4, heli: 3, pf: 7, pc: 4, alien: 7, kick: 1.3, two: true, mag: 8, reload: 2.2, plus: 'Trifft mehrere auf einmal, riesiger Schaden', minus: 'Sehr kurze Reichweite' },
  rifle: { kind: 'rifle', name: 'Sturmgewehr', icon: '🪖', bit: 16, cd: 110, auto: true, range: 230, spread: 0.012, pellets: 1, man: 3, car: 3.5, heli: 7, pf: 6, pc: 3, alien: 6, kick: 0.35, two: true, mag: 30, reload: 1.8, plus: 'Dauerfeuer und weite Entfernung', minus: 'Teuer' },
  scout: { kind: 'scout', name: 'Jagdgewehr', icon: '🎯', bit: 2097152, cd: 780, auto: false, range: 380, spread: 0.0012, pellets: 1, man: 12, car: 12, heli: 14, pf: 70, pc: 16, alien: 16, kick: 0.75, two: true, mag: 8, reload: 1.9, zoom: 8, plus: 'Günstig und flink: 70 Schaden, 380 m weit, 8-fach-Zoom (Z)', minus: 'Mitspieler brauchen zwei Treffer' },
  sniper: { kind: 'sniper', name: 'Scharfschütze', icon: '🎯', bit: 32, cd: 1150, auto: false, range: 1200, spread: 0, pellets: 1, man: 99, car: 22, heli: 30, pf: 150, pc: 30, alien: 24, kick: 1.1, two: true, mag: 5, reload: 2.4, zoom: 2.6, plus: '150 Schaden, 1200 m weit, 25-fach-Zoom (Z)', minus: 'Langsam' },
  heavy: { kind: 'heavy', name: 'Schweres Scharfschützengewehr', icon: '🎯', bit: 4194304, cd: 1650, auto: false, range: 3000, spread: 0, pellets: 1, man: 99, car: 50, heli: 70, pf: 220, pc: 60, alien: 50, kick: 1.5, two: true, mag: 4, reload: 3.1, zoom: 0.8, plus: 'Knackt Autos, Hubschrauber und mit einem Treffer den Fluganzug, 3000 m weit, 80-fach-Zoom (Z)', minus: 'Sehr langsam, starker Rückstoß' },
  rocket: { kind: 'rocket', name: 'Raketenwerfer', icon: '🚀', bit: 524288, cd: 1200, auto: false, range: 420, spread: 0, pellets: 1, man: 99, car: 99, heli: 140, pf: 100, pc: 100, alien: 99, kick: 1.5, two: true, mag: 1, reload: 2.8, plus: 'Riesige Explosion, zerstört Autos, Panzer und Hubschrauber', minus: 'Nur ein Schuss, lange nachladen' },
}
export const GUN_ORDER: GunKind[] = ['pistol', 'revolver', 'smg', 'shotgun', 'rifle', 'scout', 'sniper', 'heavy', 'rocket']
/** Gewehr mit Zielfernrohr */
export const isSniper = (k: string | null | undefined): boolean => k === 'scout' || k === 'sniper' || k === 'heavy'
export const GUN_BITS = GUN_ORDER.reduce((m, k) => m | GUNS[k].bit, 0)
/** Waffe in der Hand laut Maske (stärkste zuerst) */
export const gunOfMask = (mask: number): GunKind | null => [...GUN_ORDER].reverse().find((k) => mask & GUNS[k].bit) ?? null
/** Schaden einer Kugel nach Entfernung: Schrot verliert schnell an Kraft, sonst nur auf den letzten 30 % */
export function falloff(g: GunSpec, d: number): number {
  if (d >= g.range) return 0
  const from = g.kind === 'shotgun' ? 0.3 : 0.7, t = d / g.range
  return t <= from ? 1 : 1 - 0.65 * ((t - from) / (1 - from))
}
/** Magazin: zählt Schüsse und lädt von selbst nach */
export class Magazine {
  private left = new Map<GunKind, number>()
  private until = 0
  count(k: GunKind): number { return this.left.get(k) ?? GUNS[k].mag }
  /** Schuss abgeben; false, wenn gerade nachgeladen wird */
  take(k: GunKind, now: number): boolean {
    if (now < this.until) return false
    const n = this.count(k); if (n <= 0) { this.reload(k, now); return false }
    this.left.set(k, n - 1); if (n - 1 <= 0) this.reload(k, now)
    return true
  }
  reload(k: GunKind, now: number): boolean { if (now < this.until || this.count(k) >= GUNS[k].mag) { if (this.count(k) > 0) return false } this.until = now + GUNS[k].reload * 1000; this.left.set(k, GUNS[k].mag); return true }
  /** Fortschritt des Nachladens 0–1, sonst null */
  loading(k: GunKind, now: number): number | null { return now >= this.until ? null : 1 - (this.until - now) / (GUNS[k].reload * 1000) }
  /** beim Waffenwechsel */
  stop(): void { this.until = 0 }
}
