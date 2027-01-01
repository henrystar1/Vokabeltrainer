import { neuLadenGeplant } from './stadtLauf'
/** Immer die neueste Version (Update 267): Der Server nennt in version.json die aktuelle Nummer. Ist die geöffnete Seite älter, lädt sie sich neu – sofort beim Öffnen, sonst sobald es nicht stört. */
declare const __BAU__: number | undefined
export interface Stand { nr: number; /** Zeitpunkt des Builds: unterscheidet auch zwei Builds mit derselben Nummer */ bau: number }
export const MEIN_BAU = typeof __BAU__ === 'number' ? __BAU__ : 0
export const FRAG_MS = 180_000
const KEY = 'vt-neue-version', START_MS = 20_000, WEG_MS = 60_000, WEG_SPIEL_MS = 180_000, RUHE_MS = 90_000

export function liesStand(x: unknown): Stand | null { const s = x as Partial<Stand> | null; return s && typeof s === 'object' && Number.isFinite(s.nr) && Number.isFinite(s.bau) ? { nr: Number(s.nr), bau: Number(s.bau) } : null }
/** Adresse des Hauptskripts in einer ausgelieferten Seite */
export const skriptAus = (html: string): string | null => /<script[^>]*\ssrc="([^"]*\/main-[^"]+\.js)"/.exec(html)?.[1] ?? null

export interface Lage { /** ms seit dem Öffnen */ offen: number; /** so lange war die Seite zuletzt im Hintergrund, 0 = war sie nicht */ weg: number; /** ms seit der letzten Berührung oder Taste */ ruhe: number; /** gerade auf eine andere Seite gewechselt */ wechsel: boolean; /** ungespeichertes: Quiz läuft, Text im Feld, Telefonat */ wichtig: boolean; /** Spiel, Video oder Verwaltung offen: nicht mittendrin */ spiel: boolean }
/** Darf jetzt neu geladen werden, ohne dass etwas verloren geht? */
export function darfJetzt(l: Lage): boolean {
  if (l.wichtig) return false
  if (l.offen < START_MS || l.wechsel) return true
  if (l.weg >= (l.spiel ? WEG_SPIEL_MS : WEG_MS)) return true
  return !l.spiel && l.ruhe >= RUHE_MS
}
/** Höchstens zweimal je neuer Version von selbst: sonst Endlosschleife, falls ein Gerät die neue Seite nie bekommt */
export function darfVersuch(bau: number, s: Pick<Storage, 'getItem' | 'setItem'> = sessionStorage): boolean {
  try { const q = JSON.parse(s.getItem(KEY) ?? 'null') as { bau: number; n: number } | null, n = q?.bau === bau ? q.n : 0; if (n >= 2) return false; s.setItem(KEY, JSON.stringify({ bau, n: n + 1 })); return true } catch { return false }
}

/** Was liefert der Server gerade aus? null = offline oder unklar */
export async function frageServer(): Promise<Stand | null> {
  try { const r = await fetch(`${import.meta.env.BASE_URL}version.json?t=${Date.now()}`, { cache: 'no-store' }); return r.ok ? liesStand(await r.json()) : null } catch { return null }
}
const getippt = new Set<HTMLElement>()
/** Merkt sich Felder, in die jemand etwas getippt hat (am Wert allein sieht man es nicht, viele Felder sind vorausgefüllt) */
export function merkeTippen(): () => void { const f = (e: Event) => { if (e.target instanceof HTMLElement) getippt.add(e.target) }; window.addEventListener('input', f, true); return () => window.removeEventListener('input', f, true) }
/** Quiz und Editoren melden sich über „beforeunload“, wenn etwas verloren ginge. Dazu: Getipptes, das noch im Feld steht. */
export function ungespeichert(): boolean {
  const e = new Event('beforeunload', { cancelable: true }); window.dispatchEvent(e); if (e.defaultPrevented) return true
  for (const q of getippt) { if (!q.isConnected) { getippt.delete(q); continue } if (q instanceof HTMLInputElement ? !/^(checkbox|radio|range|color|button|submit)$/.test(q.type) && !!q.value : q instanceof HTMLTextAreaElement ? !!q.value : q.isContentEditable && !!q.textContent?.trim()) return true }
  return false
}
export const spielOffen = (): boolean => !!document.querySelector('canvas:not([aria-hidden]), video, audio, iframe') || /\/(verwaltung|umzug)\b/.test(location.pathname)
/** Erst prüfen, ob die neue Seite wirklich schon ankommt (das Netz von GitHub braucht manchmal eine Minute), dann neu laden. false = noch nicht da oder `darf` sagt nein */
export async function ladeNeu(darf: () => boolean = () => true): Promise<boolean> {
  try {
    const html = await (await fetch(location.href, { cache: 'reload' })).text(), neu = skriptAus(html), alt = document.querySelector<HTMLScriptElement>('script[type="module"][src*="/main-"]')?.getAttribute('src')
    if (!neu || neu === alt) return false
  } catch { return false }
  if (!darf()) return false
  neuLadenGeplant(); location.reload(); return true
}
