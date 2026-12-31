import { LANG, ort, mod } from './autobahn'
/** Fünf seltene Kristalle. Jeden gibt es für jeden Spieler einmal. Liegen alle fünf im Versteck an der Autobahn, gehört einem der „Kristall 300“. */
export interface Kristall { name: string; f: number; /** Hinweis am leeren Podest */ tipp: string; ort: () => { x: number; z: number; /** −6 = auf der Autobahn */ lvl: number } }
/** Der blaue liegt auf dem Standstreifen im Kristall-Abschnitt der Autobahn */
const AUF_BAHN = mod((LANG * 2.975) / 8)
export const KRISTALLE: readonly Kristall[] = [
  { name: 'Rubin', f: 0xff3b5c, tipp: 'Ganz oben, wo die Schulbergstraße im Norden aufhört.', ort: () => ({ x: -486, z: -1541, lvl: 0 }) },
  { name: 'Saphir', f: 0x3b82ff, tipp: 'Auf dem Standstreifen, dort wo die Autobahn selbst aus Kristall ist.', ort: () => { const o = ort(AUF_BAHN, -10.4); return { x: o.x, z: o.z, lvl: -6 } } },
  { name: 'Smaragd', f: 0x22e58a, tipp: 'An der Seeblickstraße, weit im Südosten in der Kurve.', ort: () => ({ x: 978, z: 1392, lvl: 0 }) },
  { name: 'Topas', f: 0xffb52e, tipp: 'Am Südpass, hoch im Norden, neben der engsten Kehre.', ort: () => ({ x: 140, z: -1662, lvl: 0 }) },
  { name: 'Amethyst', f: 0xb45cff, tipp: 'An den Hirschkurven, ganz weit im Südwesten.', ort: () => ({ x: -1018, z: 1868, lvl: 0 }) },
]
export const KRISTALL_ID = 'kristall300'
/** `t` = eingesteckt, `v` = im Versteck abgelegt */
export interface KStand { t: number[]; v: number[] }
const KEY = 'vt-kristalle', liste = (x: unknown): number[] => [...new Set((Array.isArray(x) ? x : []).filter((n): n is number => Number.isInteger(n) && n >= 0 && n < KRISTALLE.length))]
export const kLesen = (s: string | null): KStand => { try { const q = JSON.parse(s ?? '{}') as Partial<KStand> | null, v = liste(q?.v); return { v, t: liste(q?.t).filter((n) => !v.includes(n)) } } catch { return { t: [], v: [] } } }
export const kLaden = (): KStand => { try { return kLesen(localStorage.getItem(KEY)) } catch { return { t: [], v: [] } } }
export const kSichern = (s: KStand): void => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* privat */ } }
export const kAlle = (s: KStand): boolean => s.v.length >= KRISTALLE.length
export const nimm = (s: KStand, i: number): KStand => (s.t.includes(i) || s.v.includes(i) ? s : { ...s, t: [...s.t, i] })
export const legAb = (s: KStand, i: number): KStand => (s.t.includes(i) ? { t: s.t.filter((n) => n !== i), v: [...s.v, i] } : s)
/** Das Auto als eigenes Auto (gilt auf diesem Gerät; steht es auch in der Datenbank, zählt der Eintrag dort) */
export const KRISTALL_AUTO = { id: KRISTALL_ID, name: 'Kristall 300', kind: 'kristall', color: '#7c5cff', top: 460 } as const
