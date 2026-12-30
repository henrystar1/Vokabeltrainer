import { neuLadenGeplant } from './stadtLauf'
/** Schutz vor weißen Seiten (Update 236): veraltete oder abgebrochene Dateien neu laden und fremde Eingriffe in die Seite aushalten. */
const KEY = 'vt-neu-geladen', PAUSE = 60_000
/** Konnte ein Teil der Seite nicht geladen werden? (Seite war noch von vor einem Update offen, oder das Netz war kurz weg) */
export const istLadefehler = (e: unknown): boolean => /dynamically imported module|Importing a module script failed|module script|ChunkLoadError|Loading (CSS )?chunk|Unable to preload CSS|error loading dynamically/i.test(String((e as { message?: unknown } | null)?.message ?? e))
/** Höchstens einmal je Minute von selbst neu laden, damit es keine Schleife gibt */
export function darfNeuLaden(now = Date.now(), s: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage): boolean { try { const t = Number(s.getItem(KEY)) || 0; if (now - t < PAUSE) return false; s.setItem(KEY, String(now)); return true } catch { return false } }
/** Übersetzer und Erweiterungen verschieben Textknoten. React stürzt dann beim Entfernen ab („removeChild … not a child“) und die ganze Seite wird weiß. */
export function schuetzeDom(P: typeof Node.prototype = Node.prototype): void {
  const q = P as typeof P & { vtSicher?: boolean }; if (q.vtSicher) return; q.vtSicher = true
  const weg = P.removeChild, vor = P.insertBefore
  P.removeChild = function <T extends Node>(this: Node, c: T): T { if (c.parentNode !== this) { if (c.parentNode && this.contains(c)) c.parentNode.removeChild(c); return c } return weg.call(this, c) as T }
  P.insertBefore = function <T extends Node>(this: Node, n: T, r: Node | null): T { if (r && r.parentNode !== this) { let a: Node | null = r; while (a && a.parentNode !== this) a = a.parentNode; return vor.call(this, n, a) as T } return vor.call(this, n, r) as T }
}
export function schutzAn(): void {
  schuetzeDom()
  window.addEventListener('vite:preloadError', (e) => { if (darfNeuLaden()) { e.preventDefault(); neuLadenGeplant(); window.location.reload() } })
}
