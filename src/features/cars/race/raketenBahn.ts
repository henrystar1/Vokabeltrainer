/** Flugbahn von Raketen und Batterieschüssen: gerade und immer langsamer. An Decken, Wänden und Häusern prallen sie ab und explodieren gleich danach dort, wo sie dann sind. Rein gerechnet. */
export type P3 = [number, number, number]
/** Trifft die Strecke etwas? Dann die Richtung, in die die Fläche zeigt */
export type Prall = (a: P3, b: P3) => P3 | null
export const LUFT = 0.42, SCHRITT = 1 / 40
export interface Bahn { /** Orte im Abstand von SCHRITT Sekunden */ p: P3[]; dauer: number; prall: number }
const ziel = (o: P3, v: P3, t: number): P3 => { const e = (1 - Math.exp(-LUFT * t)) / LUFT; return [o[0] + v[0] * e, o[1] + v[1] * e, o[2] + v[2] * e] }
export function flugbahn(o: P3, v0: P3, dauer: number, prall: Prall): Bahn {
  const n = Math.max(1, Math.round(dauer / SCHRITT)); if (!prall(o, ziel(o, v0, dauer))) return { p: Array.from({ length: n + 1 }, (_, i) => ziel(o, v0, i * SCHRITT)), dauer, prall: 0 }
  const p: P3[] = [[...o]]; let v: P3 = [...v0], ende = dauer, k = 0; const f = Math.exp(-LUFT * SCHRITT)
  for (let i = 1; i <= n && i * SCHRITT <= ende + 1e-6; i++) {
    const a = p[p.length - 1]; let b: P3 | null = null
    // höchstens drei Flächen in einem Schritt (Ecke), sonst bleibt sie kurz stehen
    for (let q = 0; q < 3; q++) {
      const w: P3 = [a[0] + v[0] * SCHRITT, a[1] + v[1] * SCHRITT, a[2] + v[2] * SCHRITT], l = Math.hypot(...v) || 1, vor = 0.45 / l, m = prall(a, [w[0] + v[0] * vor, w[1] + v[1] * vor, w[2] + v[2] * vor]); if (!m) { b = w; break }
      const s = v[0] * m[0] + v[1] * m[1] + v[2] * m[2]; if (s < 0) v = [v[0] - 2 * s * m[0], v[1] - 2 * s * m[1], v[2] - 2 * s * m[2]]; else v = [-v[0], -v[1], -v[2]]
      // etwas zur Seite, damit sie drinnen herumschießt und nicht nur auf und ab
      const r = Math.sin((a[0] + a[2]) * 7.3 + k * 2.1) * 6.283; v = [v[0] * 0.55 + Math.sin(r) * l * 0.16, v[1] * 0.55, v[2] * 0.55 + Math.cos(r) * l * 0.16]; if (!k) ende = Math.min(dauer, i * SCHRITT + 0.75); k++
    }
    p.push(b ?? [...a]); v = [v[0] * f, v[1] * f, v[2] * f]
  }
  return { p, dauer: (p.length - 1) * SCHRITT, prall: k }
}
export function ort(b: Bahn, t: number): P3 { const u = Math.max(0, Math.min(b.p.length - 1, t / SCHRITT)), i = Math.min(b.p.length - 2, Math.floor(u)), k = u - i, x = b.p[Math.max(0, i)], y = b.p[Math.min(b.p.length - 1, i + 1)]; return [x[0] + (y[0] - x[0]) * k, x[1] + (y[1] - x[1]) * k, x[2] + (y[2] - x[2]) * k] }
/** Platz um eine Stelle: So weit ist es in jede Richtung mindestens frei (höchstens `max`) */
export function platzUm(o: P3, max: number, frei: (a: P3, b: P3) => boolean): number { let r = max; for (const d of [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, 0, 1], [0, 0, -1]] as const) for (const e of [2, 3.5, 5, 8, 12, 18]) { if (e >= r) break; if (!frei(o, [o[0] + d[0] * e, o[1] + d[1] * e, o[2] + d[2] * e])) { r = Math.min(r, e * 0.8); break } } return r }
/** Schaden in der Entfernung e: mittendrin voll, am Rand noch ein Drittel */
export const splitter = (n: number, e: number, r: number): number => (e >= r ? 0 : Math.round(n * (1 - 0.67 * (e / r))))
