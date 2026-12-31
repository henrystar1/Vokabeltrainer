/** Landstraßen im Hügelland rund um die Stadt: kurvig, bergauf und bergab. Reine Daten ohne Abhängigkeiten,
 *  weil terrain.ts daraus das Gelände formt (quer zur Straße eben) und mountains.ts sie zu allen Straßen zählt. */
type P = [number, number]
export interface Landstrasse { name: string; /** Stützpunkte, dazwischen weiche Kurven */ p: P[] }
export const LANDSTRASSEN: readonly Landstrasse[] = [
  { name: 'Südpass', p: [[-800, -600], [-900, -606], [-1010, -640], [-1120, -720], [-1060, -840], [-960, -920], [-1010, -1030], [-1130, -1100], [-1090, -1230], [-960, -1270], [-930, -1390], [-1030, -1490], [-960, -1610], [-810, -1600], [-740, -1480], [-630, -1410], [-520, -1490], [-460, -1610], [-330, -1640], [-220, -1540], [-90, -1500], [30, -1570], [140, -1650], [270, -1600], [330, -1480], [450, -1450], [540, -1550], [670, -1540], [720, -1420], [620, -1330], [500, -1280], [520, -1160], [650, -1130], [720, -1030], [620, -950], [560, -880], [560, -800]] },
  { name: 'Schulbergstraße', p: [[-420, -800], [-420, -885], [-360, -960], [-260, -1010], [-290, -1110], [-410, -1140], [-440, -1240], [-330, -1290], [-290, -1390], [-390, -1450], [-480, -1530]] },
  { name: 'Schlossgartenweg', p: [[-960, 115], [-958, 40], [-1010, -20], [-1100, -50], [-1120, -130], [-1030, -165], [-940, -180], [-920, -250], [-945, -320], [-950, -400], [-950, -446]] },
  { name: 'Hirschkurven', p: [[-888, 115], [-887, 175], [-922, 232], [-1000, 275], [-1100, 300], [-1130, 390], [-1040, 450], [-930, 460], [-900, 550], [-990, 620], [-1110, 650], [-1130, 760], [-1030, 820], [-920, 860], [-930, 960], [-1050, 1000], [-1120, 1100], [-1030, 1190], [-920, 1230], [-930, 1340], [-1050, 1390], [-1110, 1500], [-1000, 1580], [-880, 1590], [-820, 1690], [-900, 1790], [-1010, 1860], [-960, 1980], [-820, 1970], [-720, 1900], [-600, 1950], [-590, 2070], [-480, 2140], [-370, 2070], [-260, 2100], [-190, 2200], [-60, 2220], [40, 2130], [160, 2140], [250, 2220], [360, 2180], [380, 2060], [385, 1930], [390, 1800], [450, 1700], [420, 1610], [330, 1562]] },
  { name: 'Seeblickstraße', p: [[450, 1700], [560, 1650], [660, 1720], [780, 1720], [840, 1610], [780, 1510], [860, 1420], [970, 1400], [990, 1290], [890, 1230], [860, 1130], [940, 1050], [880, 960], [770, 930], [700, 870], [700, 800]] },
  { name: 'Rehsprung', p: [[-800, 470], [-850, 470], [-930, 460]] },
]
/** Parkbucht mit Bank an schönen Stellen: Straße, Anteil der Strecke, Seite */
export const AUSSICHT: ReadonlyArray<{ r: number; t: number; s: 1 | -1 }> = [{ r: 0, t: 0.27, s: 1 }, { r: 0, t: 0.62, s: -1 }, { r: 3, t: 0.3, s: 1 }, { r: 3, t: 0.62, s: 1 }, { r: 4, t: 0.55, s: -1 }]
/** Fahrbahn: halbe Breite */
export const LS_W = 7
/** Weiche Kurve (Catmull-Rom) durch die Stützpunkte, alle ~8 m ein Punkt */
export function kurve(p: readonly P[], step = 8): P[] {
  const o: P[] = []
  for (let i = 0; i < p.length - 1; i++) {
    const a = p[Math.max(0, i - 1)], b = p[i], c = p[i + 1], d = p[Math.min(p.length - 1, i + 2)], n = Math.max(1, Math.round(Math.hypot(c[0] - b[0], c[1] - b[1]) / step))
    for (let k = 0; k < n; k++) { const t = k / n, t2 = t * t, t3 = t2 * t, f = (q: 0 | 1) => 0.5 * (2 * b[q] + (c[q] - a[q]) * t + (2 * a[q] - 5 * b[q] + 4 * c[q] - d[q]) * t2 + (3 * b[q] - a[q] - 3 * c[q] + d[q]) * t3); o.push([f(0), f(1)]) }
  }
  o.push([...p[p.length - 1]]); return o
}
let wege: P[][] | null = null
export const landWege = (): P[][] => (wege ??= LANDSTRASSEN.map((l) => kurve(l.p)))

const S = 64
let gitter: Map<number, number[]> | null = null
const key = (i: number, j: number) => (i + 512) * 1024 + j + 512
/** alle Punkte im groben Raster: Straße, Punkt */
const raster = (): Map<number, number[]> => { if (gitter) return gitter; gitter = new Map(); landWege().forEach((w, r) => w.forEach(([x, z], i) => { const k = key(Math.floor(x / S), Math.floor(z / S)), l = gitter!.get(k); if (l) l.push(r, i); else gitter!.set(k, [r, i]) })); return gitter }
/** Je Straße der nächste Punkt der Mittellinie im Umkreis von `S` m */
export function naheStrassen(x: number, z: number): Array<{ r: number; s: number; d: number }> {
  const m = raster(), W = landWege(), a = Math.floor(x / S), b = Math.floor(z / S), best = new Map<number, { r: number; s: number; d: number }>()
  for (let i = a - 1; i <= a + 1; i++) for (let j = b - 1; j <= b + 1; j++) { const l = m.get(key(i, j)); if (l) for (let q = 0; q < l.length; q += 2) {
    const w = W[l[q]], k = l[q + 1], p = w[k], n = w[Math.min(w.length - 1, k + 1)], ex = n[0] - p[0], ez = n[1] - p[1], L = ex * ex + ez * ez, t = L ? Math.max(0, Math.min(1, ((x - p[0]) * ex + (z - p[1]) * ez) / L)) : 0, d = Math.hypot(x - p[0] - ex * t, z - p[1] - ez * t), o = best.get(l[q]); if (!o || d < o.d) best.set(l[q], { r: l[q], s: k + t, d })
  } }
  return [...best.values()]
}
/** Name der Landstraße, auf der man steht */
export function landstrasseAn(x: number, z: number): string | null { if (x > -805 && x < 805 && z > -805 && z < 805) return null; let b: { r: number; d: number } | null = null; for (const q of naheStrassen(x, z)) if (q.d < LS_W + 2 && (!b || q.d < b.d)) b = q; return b ? LANDSTRASSEN[b.r].name : null }

let profil: Float32Array[] | null = null
/** Höhe im Gelände an einem Rasterpunkt: nahe der Straße gilt ihr geglättetes Höhenprofil, weiter weg läuft es in den Hügel aus */
export function strassenHoehe(x: number, z: number, h: number, roh: (x: number, z: number) => number): number {
  const l = naheStrassen(x, z).filter((q) => q.d < 62); if (!l.length) return h
  if (!profil) profil = landWege().map((w) => { const a = w.map(([px, pz]) => roh(px, pz)), n = 6; let v = a; for (let r = 0; r < 2; r++) v = v.map((_, i) => { let s = 0, g = 0; for (let k = -n; k <= n; k++) { const q = Math.max(0, Math.min(v.length - 1, i + k)), e = 1 - Math.abs(k) / (n + 1); s += v[q] * e; g += e } return s / g }); return Float32Array.from(v) })
  let s = 0, g = 0, nah = 1e9; for (const q of l) { const e = 1 / (q.d * q.d + 30), w = profil[q.r], i = Math.floor(q.s); s += (w[i] + (w[Math.min(w.length - 1, i + 1)] - w[i]) * (q.s - i)) * e; g += e; nah = Math.min(nah, q.d) }
  const t = Math.max(0, Math.min(1, (62 - nah) / 34)); return h + (s / g - h) * t * t * (3 - 2 * t)
}
