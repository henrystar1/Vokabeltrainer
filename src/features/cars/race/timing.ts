/** Treffer-Leiste (Schloss knacken, Fabrik): ein Zeiger läuft hin und her, man drückt im grünen Feld */
export interface Needle { t: number; /** Durchläufe je Sekunde */ spd: number; a: number; b: number }
export const TOL = 0.018
export const newNeedle = (width: number, spd: number, rnd = Math.random()): Needle => { const a = 0.12 + rnd * (0.76 - width); return { t: 0, spd, a, b: a + width } }
/** Zeigerstellung 0–1 */
export const needleAt = (n: Needle): number => { const k = (n.t * n.spd) % 2; return k < 1 ? k : 2 - k }
export const inZone = (n: Needle): boolean => { const p = needleAt(n); return p >= n.a - TOL && p <= n.b + TOL }
