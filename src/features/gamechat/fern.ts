/** Eingreifen beim Zuschauen: Tasten, Maus und Tippen des Admins laufen über die geprüfte Leitung aus zuschauen.ts und werden hier auf dem anderen Gerät ausgeführt.
 *  Grenzen: nur im Spiel selbst, nie in Eingabefeldern, nie Handy, Chat oder Mikrofon. Die Person sieht die ganze Zeit, dass jemand steuert. */
export type Ein = ['k', 0 | 1, string, string] | ['m', number, number] | ['b', 0 | 1, number] | ['w', number] | ['p', 'd' | 'm' | 'u', number, number, number] | ['aus']
export interface FernZiel { /** Blick drehen (Punkte wie bei der Maus) */ blick: (dx: number, dy: number) => void; /** Maustaste 0 = schießen, 2 = zielen */ knopf: (b: number, an: boolean) => void; canvas: () => HTMLCanvasElement | null }
/** Diese Tasten öffnen Handy oder Chat und bleiben privat */
const GESPERRT = new Set(['Tab', 't', 'T', 'F5', 'F11', 'F12', 'Meta', 'Control', 'Alt'])
const zahl = (v: unknown, max: number): number | null => (typeof v === 'number' && Number.isFinite(v) ? Math.max(-max, Math.min(max, v)) : null)
/** Nachricht des Admins prüfen: alles Unbekannte fällt weg, höchstens 60 Eingaben auf einmal */
export function lies(x: unknown): Ein[] {
  const l = (x as { e?: unknown } | null)?.e; if (!Array.isArray(l)) return []; const o: Ein[] = []
  for (const q of l.slice(0, 60)) {
    if (!Array.isArray(q)) continue
    if (q[0] === 'k' && (q[1] === 0 || q[1] === 1) && typeof q[2] === 'string' && q[2].length > 0 && q[2].length < 16 && !GESPERRT.has(q[2])) o.push(['k', q[1], q[2], typeof q[3] === 'string' ? q[3].slice(0, 20) : ''])
    else if (q[0] === 'm') { const a = zahl(q[1], 400), b = zahl(q[2], 400); if (a !== null && b !== null) o.push(['m', a, b]) }
    else if (q[0] === 'b' && (q[1] === 0 || q[1] === 1) && (q[2] === 0 || q[2] === 2)) o.push(['b', q[1], q[2]])
    else if (q[0] === 'w') { const a = zahl(q[1], 400); if (a !== null) o.push(['w', a]) }
    else if (q[0] === 'p' && (q[1] === 'd' || q[1] === 'm' || q[1] === 'u')) { const a = zahl(q[2], 9000), b = zahl(q[3], 9000), i = zahl(q[4], 9); if (a !== null && b !== null && i !== null) o.push(['p', q[1], a, b, Math.round(Math.abs(i))]) }
    else if (q[0] === 'aus') o.push(['aus'])
  }
  return o
}
let laeuft = false
/** Kommt die Eingabe gerade vom Admin? Dann bleiben Mikrofon und Anrufe zu. */
export const fernEingabe = (): boolean => laeuft
/** Darf der Admin dieses Teil der Seite antippen? */
export function erlaubt(e: Element | null, wurzel: Element | null): boolean { return !!e && !!wurzel && wurzel.contains(e) && !e.closest('[data-selbst],[data-privat],input,textarea,select,a[href],iframe,[contenteditable]') }

export class Fern {
  /** Zeitpunkt der letzten Eingabe (0 = keine) */
  zuletzt = 0
  private tasten = new Map<string, string>(); private finger = new Map<number, Element>(); private knoepfe = new Set<number>()
  constructor(private z: FernZiel) {}
  private taste(an: boolean, key: string, code: string): void { const c = this.z.canvas(); (c ?? document.body).dispatchEvent(new KeyboardEvent(an ? 'keydown' : 'keyup', { key, code, repeat: an && this.tasten.has(key), bubbles: true, cancelable: true })); if (an) this.tasten.set(key, code); else this.tasten.delete(key) }
  private tipp(art: 'd' | 'm' | 'u', x: number, y: number, id: number): void {
    const c = this.z.canvas(), wurzel = c?.closest('[data-stadt]') ?? null, pid = 900 + id
    const ev = (t: string, e: Element, C: typeof PointerEvent | typeof MouseEvent = PointerEvent) => e.dispatchEvent(new C(t, { bubbles: true, cancelable: true, composed: true, clientX: x, clientY: y, button: t === 'pointermove' ? -1 : 0, buttons: art === 'u' ? 0 : 1, ...(C === PointerEvent ? { pointerId: pid, pointerType: 'touch', isPrimary: id === 0 } : {}) }))
    if (art === 'd') { const e = document.elementFromPoint(x, y); if (!erlaubt(e, wurzel)) return; this.finger.set(id, e!); ev('pointerdown', e!); return }
    const e = this.finger.get(id); if (!e) return; if (art === 'm') { ev('pointermove', e); return }
    this.finger.delete(id); ev('pointerup', e); const h = document.elementFromPoint(x, y); if (h && e !== c && erlaubt(h, wurzel) && (h === e || e.contains(h) || h.contains(e))) ev('click', h, MouseEvent)
  }
  tu(l: readonly Ein[]): void {
    if (!l.length || !this.z.canvas()) return; laeuft = true; this.zuletzt = performance.now()
    // erfundene Finger lassen sich nicht festhalten: der Browser würde sonst einen Fehler werfen
    const P = Element.prototype, halt = P.setPointerCapture; P.setPointerCapture = () => undefined
    try {
      for (const q of l) {
        if (q[0] === 'k') { if (q[1] || this.tasten.has(q[2])) this.taste(!!q[1], q[2], q[3]) }
        else if (q[0] === 'm') this.z.blick(q[1], q[2])
        else if (q[0] === 'b') { if (q[1]) this.knoepfe.add(q[2]); else this.knoepfe.delete(q[2]); this.z.knopf(q[2], !!q[1]) }
        else if (q[0] === 'w') this.z.canvas()?.dispatchEvent(new WheelEvent('wheel', { deltaY: q[1], bubbles: true, cancelable: true }))
        else if (q[0] === 'p') this.tipp(q[1], q[2], q[3], q[4])
        else this.los()
      }
    } catch { /* ein Knopf, der gerade verschwindet */ } finally { P.setPointerCapture = halt; laeuft = false }
  }
  private los(): void { for (const [k, c] of [...this.tasten]) this.taste(false, k, c); for (const b of [...this.knoepfe]) this.z.knopf(b, false); this.knoepfe.clear(); for (const [i, e] of this.finger) e.dispatchEvent(new PointerEvent('pointercancel', { bubbles: true, pointerId: 900 + i, pointerType: 'touch' })); this.finger.clear(); this.zuletzt = 0 }
  /** alles loslassen */
  stop(): void { if (this.tasten.size || this.knoepfe.size || this.finger.size) this.tu([['aus']]); this.zuletzt = 0 }
}
