/** Zurück in die Stadt: Wirft der Browser die Seite mitten im Spiel weg (iPad mit zu wenig Speicher) oder muss sie wegen eines Updates neu laden, geht es danach von selbst an derselben Stelle weiter – statt im Autohaus zu landen. */
const KEY = 'vt-stadt-lauf', OFT = 'vt-stadt-oft', FRISCH = 180_000, FENSTER = 600_000, HOECHSTENS = 3
export interface StadtOrt { t: number; x: number; z: number; /** zu Fuß an der Oberfläche: Platz lässt sich wiederherstellen */ ok: boolean }
type Lager = Pick<Storage, 'getItem' | 'setItem' | 'removeItem'>
let bleibt = false
/** gleich wird mit Absicht neu geladen: den Merker behalten */
export const neuLadenGeplant = (): void => { bleibt = true }
export const stadtMerken = (o: StadtOrt, s: Lager = localStorage): void => { try { s.setItem(KEY, JSON.stringify(o)) } catch { /* voll */ } }
/** ordentlich verlassen */
export const stadtEnde = (s: Lager = localStorage): void => { if (bleibt) return; try { s.removeItem(KEY) } catch { /* egal */ } }
/** Lief die Stadt bis eben und brach dann ab? */
export function stadtAbbruch(now = Date.now(), s: Lager = localStorage): StadtOrt | null { try { const o = JSON.parse(s.getItem(KEY) ?? 'null') as StadtOrt | null; return o && typeof o.t === 'number' && now - o.t < FRISCH && now >= o.t - 5000 ? o : null } catch { return null } }
/** Einmal beim Öffnen der Seite: soll die Stadt von selbst wieder starten? Höchstens dreimal in zehn Minuten, damit es keine Schleife gibt */
export function stadtWeiter(now = Date.now(), s: Lager = localStorage): boolean {
  if (!stadtAbbruch(now, s)) return false
  try { const l = (JSON.parse(s.getItem(OFT) ?? '[]') as number[]).filter((t) => now - t < FENSTER); if (l.length >= HOECHSTENS) { s.removeItem(KEY); return false } s.setItem(OFT, JSON.stringify([...l, now])); return true } catch { return false }
}
