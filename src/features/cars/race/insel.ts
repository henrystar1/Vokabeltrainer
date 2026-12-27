/** Die einsame Insel weit draußen im Meer: Form, Bäume, Felsen, Fundorte. Reine Daten und Formeln (ohne three). */
export const INSEL = { x: 2050, z: -330, R: 100, name: 'Palmeninsel' }
const SEE = -0.9
const rand = (i: number, j: number) => { const s = Math.sin(i * 127.1 + j * 311.7) * 43758.5453; return s - Math.floor(s) }
/** Uferradius in Richtung a */
export const inselR = (a: number): number => INSEL.R * (1 + 0.13 * Math.sin(2 * a + 0.5) + 0.08 * Math.sin(3 * a + 2) + 0.045 * Math.sin(5 * a + 4) + 0.02 * Math.sin(9 * a))
/** Berg mit Ausguck, Quelle (Mulde) */
export const BERG = { x: 22, z: -26, h: 19, r: 34 }
export const QUELLE = { x: INSEL.x - 26, z: INSEL.z + 18, r: 4.2 }
/** Höhe der Insel (auch unter Wasser, dann negativ). −99 = weit weg */
export function inselH(x: number, z: number): number {
  const dx = x - INSEL.x, dz = z - INSEL.z, d = Math.hypot(dx, dz); if (d > 230) return -99
  const R = inselR(Math.atan2(dz, dx)), q = R - d
  if (q < 0) return SEE + (q > -26 ? q * 0.1 : -2.6 + (q + 26) * 0.34)
  const s = Math.min(1, q / 26), l = s * s * (3 - 2 * s), rau = Math.sin(x / 9.3 + 1.2 * Math.sin(z / 7.1)) * 0.22 + Math.sin(z / 12.7 + x / 21) * 0.3
  const b = Math.hypot(dx - BERG.x, dz - BERG.z), kamm = 1 + 0.16 * Math.sin(Math.atan2(dz - BERG.z, dx - BERG.x) * 3 + 0.8), berg = BERG.h * Math.exp(-((b / (BERG.r * kamm)) ** 2)), oben = b < 5 ? BERG.h * Math.exp(-((5 / (BERG.r * kamm)) ** 2)) : 1e9
  const mulde = Math.max(0, 1 - Math.hypot(x - QUELLE.x, z - QUELLE.z) / 9) * 0.9
  return SEE + 0.045 * Math.min(q, 14) + 2.5 * l + rau * l + Math.min(berg, oben) * l - mulde
}
export const aufInsel = (x: number, z: number, m = 0): boolean => { const dx = x - INSEL.x, dz = z - INSEL.z, d = Math.hypot(dx, dz); return d < 140 && d < inselR(Math.atan2(dz, dx)) - m }
/** trocken genug, dass hier kein Meer mehr ist */
export const inselLand = (x: number, z: number): boolean => Math.abs(x - INSEL.x) < 135 && Math.abs(z - INSEL.z) < 135 && inselH(x, z) > SEE + 0.02
const P = (dx: number, dz: number) => ({ x: INSEL.x + dx, z: INSEL.z + dz })
export interface Ort { x: number; z: number }
/** Lagerplatz, Feuerstelle, Strand der Ankunft, Wrack, Ausguck mit Signalfeuer, Bauplatz fürs Floß */
export const LAGER = P(-44, -14), ANKUNFT = P(-78, 6), WRACK = { ...P(30, 78), h: 0.7 }, AUSGUCK = P(BERG.x, BERG.z), FLOSSPLATZ = P(-72, 34)
export interface Palme extends Ort { s: number; h: number; /** trägt Kokosnüsse */ nuss: boolean }
const frei = (x: number, z: number, m: number) => [LAGER, WRACK, AUSGUCK, FLOSSPLATZ, ANKUNFT, QUELLE].every((o) => Math.hypot(o.x - x, o.z - z) > m)
export const PALMEN: ReadonlyArray<Palme> = (() => { const out: Palme[] = []; for (let i = 0; i < 400 && out.length < 46; i++) { const a = rand(i, 1) * 6.283, k = Math.sqrt(rand(i, 2)) * 0.93, r = inselR(a) * k, x = INSEL.x + Math.cos(a) * r, z = INSEL.z + Math.sin(a) * r, h = inselH(x, z); if (h < 0.1 || h > 9 || !frei(x, z, 7) || out.some((p) => Math.hypot(p.x - x, p.z - z) < 6)) continue; out.push({ x, z, s: 0.8 + rand(i, 3) * 0.45, h: rand(i, 4) * 6.283, nuss: out.length % 3 === 0 }) } return out })()
export const FELSEN: ReadonlyArray<Ort & { r: number }> = (() => { const out: Array<Ort & { r: number }> = [{ ...P(-9, -33), r: 2.6 }, { ...P(47, -8), r: 3.1 }, { ...P(6, 8), r: 2.2 }, { ...P(-22, 60), r: 2.4 }]; for (let i = 0; i < 200 && out.length < 24; i++) { const a = rand(i, 11) * 6.283, r = inselR(a) * (0.55 + rand(i, 12) * 0.5), x = INSEL.x + Math.cos(a) * r, z = INSEL.z + Math.sin(a) * r; if (!frei(x, z, 9) || PALMEN.some((p) => Math.hypot(p.x - x, p.z - z) < 4)) continue; out.push({ x, z, r: 0.7 + rand(i, 13) * 1.3 }) } return out })()
const streu = (n: number, seed: number, k0: number, k1: number, hoch = 7): Ort[] => { const out: Ort[] = []; for (let i = 0; i < 400 && out.length < n; i++) { const a = rand(i, seed) * 6.283, r = inselR(a) * (k0 + rand(i, seed + 1) * (k1 - k0)), x = INSEL.x + Math.cos(a) * r, z = INSEL.z + Math.sin(a) * r, h = inselH(x, z); if (h < -0.75 || h > hoch || Math.hypot(inselH(x + 1.2, z) - inselH(x - 1.2, z), inselH(x, z + 1.2) - inselH(x, z - 1.2)) > 1.25 || out.some((p) => Math.hypot(p.x - x, p.z - z) < 11) || PALMEN.some((p) => Math.hypot(p.x - x, p.z - z) < 2) || FELSEN.some((p) => Math.hypot(p.x - x, p.z - z) < p.r + 1)) continue; out.push({ x, z }) } return out }
/** Treibholz, Beerenbüsche, Palmblätter für den Unterstand */
export const HOLZ = streu(16, 21, 0.72, 0.97), BEEREN = streu(8, 31, 0.3, 0.7), BLAETTER = streu(9, 41, 0.35, 0.85)
/** Schatz: drei Hinweise führen zum Kreuz */
export const SCHATZ: ReadonlyArray<Ort & { hinweis: string }> = [
  { ...P(38, 70), hinweis: 'Such im Wrack am Südstrand nach dem ersten Teil der Karte.' }, { ...P(BERG.x + 3, BERG.z - 3), hinweis: 'Auf dem Kartenteil steht: „Steig auf den höchsten Punkt und schau unter den Stein.“' }, { ...P(-22, 65), hinweis: '„Wo der große Felsen den Strand bewacht, da grabe!“' },
]
/** Feste Teile: Palmenstämme, Felsen, Wrack */
export function inselPush(x: number, z: number, y: number, r = 0.45): { nx: number; nz: number; depth: number } | null {
  if (Math.abs(x - INSEL.x) > 140 || Math.abs(z - INSEL.z) > 140 || y > 40) return null
  const kreis = (cx: number, cz: number, R: number) => { const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz); return d < R + r ? { nx: d > 1e-6 ? dx / d : 1, nz: d > 1e-6 ? dz / d : 0, depth: R + r - d } : null }
  for (const p of PALMEN) { const s = kreis(p.x, p.z, 0.22); if (s) return s }
  for (const p of FELSEN) { const s = kreis(p.x, p.z, p.r * 0.85); if (s) return s }
  const dx = x - WRACK.x, dz = z - WRACK.z, c = Math.cos(WRACK.h), n = Math.sin(WRACK.h), u = dx * c - dz * n, v = dx * n + dz * c, du = 2.3 + r - Math.abs(u), dv = 7 + r - Math.abs(v)
  if (du > 0 && dv > 0 && y < 4) { if (du < dv) { const s = Math.sign(u) || 1; return { nx: s * c, nz: -s * n, depth: du } } const s = Math.sign(v) || 1; return { nx: s * n, nz: s * c, depth: dv } }
  return null
}
/** Boote stoßen im flachen Wasser an den Strand */
export function inselBoot(x: number, z: number): { nx: number; nz: number; depth: number } | null {
  const dx = x - INSEL.x, dz = z - INSEL.z, d = Math.hypot(dx, dz); if (d > 150) return null
  const R = inselR(Math.atan2(dz, dx)) + 7; return d < R ? { nx: dx / (d || 1), nz: dz / (d || 1), depth: R - d } : null
}

/* ---------- Überleben ---------- */
export interface Not { hunger: number; durst: number; waerme: number }
export const NOT0: Not = { hunger: 100, durst: 100, waerme: 100 }
export const UEBERLEBEN = 300
/** Ein Schritt: Hunger und Durst sinken immer, Wärme in Sturm und Nacht. Liefert den Schaden pro Sekunde, wenn etwas leer ist. */
export function notSchritt(n: Not, dt: number, o: { kalt: number; feuer: boolean; dach: boolean; rennt: boolean }): { n: Not; schaden: number } {
  const k = (v: number) => Math.max(0, Math.min(100, v)), f = o.rennt ? 1.5 : 1
  const q = { hunger: k(n.hunger - (dt * 100 * f) / 190), durst: k(n.durst - (dt * 100 * f) / 125), waerme: k(n.waerme + dt * (o.feuer ? 14 : 0) + dt * (o.kalt > 0 ? (-100 / 75) * o.kalt * (o.dach ? 0.25 : 1) : 4)) }
  return { n: q, schaden: (q.hunger <= 0 ? 2.2 : 0) + (q.durst <= 0 ? 3 : 0) + (q.waerme <= 0 ? 3 : 0) }
}
/** Wie dunkel und stürmisch ist es nach t Sekunden? */
export const inselWetter = (t: number): { nacht: number; sturm: number } => { const f = (a: number, b: number) => Math.max(0, Math.min(1, (t - a) / (b - a))); return { nacht: f(75, 115) * (1 - f(262, 292)), sturm: f(150, 168) * (1 - f(222, 240)) } }
