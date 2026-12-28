/** Vorschaubilder für die Seite „Websites“ (Update 237) */
const BREIT = 640, HOCH = 400
/** Öffentliche Adresse? Lokale Seiten kann der Bilderdienst nicht sehen */
const oeffentlich = (url: string): URL | null => { try { const u = new URL(url); return /^https?:$/.test(u.protocol) && u.hostname.includes('.') && !/^[\d.]+$|\.local$/.test(u.hostname) ? u : null } catch { return null } }
/** Eigenes Bild, sonst ein Bildschirmfoto (mShots von WordPress.com). Zugangsdaten, Parameter und Anker gehen nicht mit. */
export function vorschauBild(s: { url: string; image_url: string }, versuch = 0): string {
  if (s.image_url) return s.image_url
  const u = oeffentlich(s.url); return u ? `https://s0.wp.com/mshots/v1/${encodeURIComponent(u.origin + u.pathname)}?w=${BREIT}&h=${HOCH}${versuch ? `&n=${versuch}` : ''}` : ''
}
/** Der Dienst schickt ein Ersatzbild (400 × 300), solange das Foto noch gemacht wird */
export const istPlatzhalter = (w: number, h: number): boolean => w === 400 && h === 300
/** Farbton der Karte, je Name immer gleich */
export const kartenFarbe = (t: string): number => { let h = 7; for (const c of t) h = (h * 31 + (c.codePointAt(0) ?? 0)) % 360; return h }
