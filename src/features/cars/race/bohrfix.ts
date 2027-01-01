/** „Bohrfix-Kombi“ (eigener Entwurf): roter Außendienst-Kombi, der auf der Autobahn alle überholt. Man bekommt ihn nach 100 überholten Autos. */
export const BOHRFIX_ID = 'bohrfix', UEBERHOL_ZIEL = 100
export const BOHRFIX_AUTO = { id: BOHRFIX_ID, name: 'Bohrfix-Kombi', kind: 'bohrfix', color: '#cf1019', top: 360 } as const
const KEY = 'vt-ueberholt'
/** Überholte Autos auf diesem Gerät (zählt über alle Fahrten weiter) */
export const uLesen = (s: string | null): number => { const n = Math.floor(Number(s)); return Number.isFinite(n) && n > 0 ? Math.min(n, 1e6) : 0 }
export const uLaden = (): number => { try { return uLesen(localStorage.getItem(KEY)) } catch { return 0 } }
export const uSichern = (n: number): void => { try { localStorage.setItem(KEY, String(n)) } catch { /* privat */ } }
export const uFertig = (n: number): boolean => n >= UEBERHOL_ZIEL
