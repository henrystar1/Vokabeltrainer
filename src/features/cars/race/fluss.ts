/** Der Kanal zwischen See und Meer: gerades Wasserband quer unter der Randstraße und der Rennstrecke hindurch. Zwei Klappbrücken gehen für Boote auf. Reine Daten und Formeln (ohne three, ohne lake.ts). */
export const FLUSS = { x0: 684, x1: 830, z0: -564, z1: -548 }
export const FLUSS_Z = (FLUSS.z0 + FLUSS.z1) / 2
/** Wasserstand: fällt vom See (−0,22) zum Meer (−0,9) */
export const flussY = (x: number): number => -0.22 - 0.68 * Math.max(0, Math.min(1, (x - FLUSS.x0 - 20) / (FLUSS.x1 - FLUSS.x0 - 20)))
export const FLUSS_TIEF = 3.4

/** Stadtflüsse (Update 224): Südfluss vom See nach Westen, Westfluss, Nordfluss bis zum Stadthafen. Alle hängen zusammen, man kann rundherum fahren. `a` läuft entlang der Achse, `c` ist die Mitte. */
export interface Lauf { id: 'kanal' | 'sued' | 'west' | 'nord' | 'hafen'; axis: 'x' | 'z'; c: number; a0: number; a1: number; hw: number }
export const LAEUFE: ReadonlyArray<Lauf> = [
  { id: 'kanal', axis: 'x', c: FLUSS_Z, a0: FLUSS.x0 - 4, a1: FLUSS.x1 + 1, hw: 8 },
  { id: 'sued', axis: 'x', c: -540, a0: -548, a1: 402, hw: 8 },
  { id: 'west', axis: 'z', c: -540, a0: -548, a1: 548, hw: 8 },
  { id: 'nord', axis: 'x', c: 540, a0: -548, a1: 640, hw: 8 },
  { id: 'hafen', axis: 'x', c: 540, a0: 632, a1: 692, hw: 24 },
]
/** Uferstreifen je Seite (Promenade), dahinter stehen die Häuser */
export const UFER = 6
/** Wasserhöhe im Lauf: der Südfluss fällt vom See (−0,22) auf Meereshöhe */
export const laufY = (x: number, z: number): number => (x > FLUSS.x0 - 8 && Math.abs(z - FLUSS_Z) < 12 ? flussY(x) : z < -520 && x > 330 ? -0.9 + 0.68 * Math.max(0, Math.min(1, (x - 330) / 50)) : -0.9)
const drin = (l: Lauf, x: number, z: number, m: number): boolean => { const a = l.axis === 'x' ? x : z, p = l.axis === 'x' ? z : x; return a > l.a0 && a < l.a1 && Math.abs(p - l.c) < l.hw - m }
/** grob: kann hier überhaupt ein Fluss sein? */
const nahe = (x: number, z: number): boolean => (x > FLUSS.x0 - 20 && z < 0 ? z < -530 && z > -580 && x < FLUSS.x1 + 20 : (Math.abs(z) > 505 && Math.abs(z) < 575) || (x < -515 && x > -565))
/** Liegt der Punkt in einem Fluss oder im Kanal (auch unter den Brücken)? m > 0 hält Abstand zur Mauer */
export const imKanal = (x: number, z: number, m = 0): boolean => nahe(x, z) && LAEUFE.some((l) => drin(l, x, z, m))

export interface Bruecke { id: 'stadt' | 'ring' | 'str'; axis: 'x' | 'z'; x0: number; x1: number; z0: number; z1: number; /** Oberkante der Fahrbahn */ y: number; /** 0 = zu, 1 = offen */ auf: number; /** Schranken unten */ zu: boolean; t: number; /** Straßenstück im Raster [i, j] → [i2, j2] */ kante?: [number, number, number, number]; /** unter einer Hochstraße: Klappen gehen nur halb auf */ halb?: boolean }
const strasse = (l: Lauf, s: number): Bruecke => l.axis === 'x'
  ? { id: 'str', axis: 'x', x0: s - 17, x1: s + 17, z0: l.c - 8, z1: l.c + 8, y: 0.03, auf: 0, zu: false, t: 0, kante: [s / 120, Math.floor(l.c / 120), s / 120, Math.floor(l.c / 120) + 1] }
  : { id: 'str', axis: 'z', x0: l.c - 8, x1: l.c + 8, z0: s - 17, z1: s + 17, y: 0.03, auf: 0, zu: false, t: 0, kante: [-5, s / 120, -4, s / 120], halb: s === -240 }
export const BRUECKEN: Bruecke[] = [
  { id: 'stadt', axis: 'x', x0: 706.5, x1: 735, z0: FLUSS.z0, z1: FLUSS.z1, y: 0.04, auf: 0, zu: false, t: 0, kante: [6, -5, 6, -4] }, { id: 'ring', axis: 'x', x0: 783.5, x1: 816.5, z0: FLUSS.z0, z1: FLUSS.z1, y: 0.18, auf: 0, zu: false, t: 0 },
  ...[360, 240, 120, 0, -120, -240, -360, -480].map((s) => strasse(LAEUFE[1], s)), ...[-480, -360, -240, -120, 0, 120, 240, 360, 480].map((s) => strasse(LAEUFE[2], s)), ...[-480, -360, -240, -120, 0, 120, 240, 360, 480, 600].map((s) => strasse(LAEUFE[3], s)),
]
/** Lage zur Brücke: `a` entlang des Flusses, `p` quer dazu (entlang der Straße) */
const lage = (b: Bruecke, x: number, z: number) => (b.axis === 'x' ? { a: x, p: z - (b.z0 + b.z1) / 2, a0: b.x0, a1: b.x1 } : { a: z, p: x - (b.x0 + b.x1) / 2, a0: b.z0, a1: b.z1 })
export const brueckeBei = (x: number, z: number, m = 0): Bruecke | null => (nahe(x, z) ? BRUECKEN.find((b) => x > b.x0 - m && x < b.x1 + m && z > b.z0 - m && z < b.z1 + m) ?? null : null)
/** Trägt hier gerade eine geschlossene Brücke? */
export const aufBruecke = (x: number, z: number): boolean => { const b = brueckeBei(x, z, 0.5); return !!b && b.auf < 0.03 && (b.axis === 'x' ? x > b.x0 && x < b.x1 : z > b.z0 && z < b.z1) }
/** offenes Wasser im Fluss */
export const imFluss = (x: number, z: number): boolean => imKanal(x, z) && !aufBruecke(x, z)
/** Sperrt gerade eine offene Brücke dieses Straßenstück? */
export const kanteZu = (a: { i: number; j: number }, b: { i: number; j: number }): boolean => BRUECKEN.some((q) => { const k = q.kante; return q.zu && !!k && ((a.i === k[0] && a.j === k[1] && b.i === k[2] && b.j === k[3]) || (b.i === k[0] && b.j === k[1] && a.i === k[2] && a.j === k[3])) })

/** Schritt der Klappbrücken: `boote` = Boote auf dem Wasser, `belegt` = steht jemand auf der Brücke? Schranken gehen sofort zu, die Klappen erst, wenn alle herunter sind. */
export function brueckenSchritt(dt: number, boote: ReadonlyArray<{ x: number; z: number }>, belegt: (b: Bruecke) => boolean): void {
  for (const b of BRUECKEN) {
    if (!boote.length && !b.zu && b.auf <= 0) continue
    const will = boote.some((q) => { const l = lage(b, q.x, q.z); return l.a > l.a0 - 52 && l.a < l.a1 + 52 && Math.abs(l.p) < (b.id !== 'str' && (q.x > FLUSS.x1 || q.x < FLUSS.x0) ? 26 : 9) })
    if (will) { b.zu = true; b.t = 3 } else b.t = Math.max(0, b.t - dt)
    if (will && !(b.auf < 0.03 && belegt(b))) b.auf = Math.min(1, b.auf + dt / 4.5)
    else if (!will && b.t <= 0) { b.auf = Math.max(0, b.auf - dt / 5); if (b.auf <= 0) b.zu = false }
  }
}
/** Boot im Fluss: bleibt zwischen den Mauern und vor geschlossenen Brücken. null = nicht im Fluss. */
export function kanalBoot(x: number, z: number, vorher: { x: number; z: number }, halb = 3.2): { x: number; z: number; hit: boolean } | null {
  if (!nahe(x, z) || (z < 0 && x > 408 && x < FLUSS.x0 - 12)) return null
  // Mündungen: hier geht es offen in See und Meer
  const muend = (x > FLUSS.x0 - 12 && x <= FLUSS.x0 && Math.abs(z - FLUSS_Z) < 9.5) || (x >= FLUSS.x1 && Math.abs(z - FLUSS_Z) < 9.5) || (x >= 396 && x < 414 && Math.abs(z + 540) < 9.5)
  let best: { x: number; z: number } | null = null, bd = 3.2
  for (const l of LAEUFE) {
    const m = 1.7, a = l.axis === 'x' ? x : z, p = l.axis === 'x' ? z : x, o0 = l.id === 'kanal' ? l.a0 - 8 : l.id === 'hafen' ? l.a0 - 4 : l.a0 + m, o1 = l.id === 'kanal' ? l.a1 + 3 : l.id === 'sued' ? l.a1 + 12 : l.id === 'nord' ? l.a1 + 6 : l.a1 - m
    const na = Math.max(o0, Math.min(o1, a)), np = Math.max(l.c - l.hw + m, Math.min(l.c + l.hw - m, p)), d = Math.hypot(na - a, np - p); if (d < bd) { bd = d; best = l.axis === 'x' ? { x: na, z: np } : { x: np, z: na } }
  }
  if (!best) return null
  let nx = best.x, nz = best.z, hit = bd > 0.01 && !muend; if (muend) { nx = x; nz = z }
  for (const b of BRUECKEN) if (b.auf < 0.8) {
    const l = lage(b, nx, nz); if (Math.abs(l.p) > 9.5 || l.a < l.a0 - 12 || l.a > l.a1 + 12) continue
    const v = lage(b, vorher.x, vorher.z).a; let a = l.a; if (v <= l.a0 - halb + 0.6 && a > l.a0 - halb) a = l.a0 - halb; else if (v >= l.a1 + halb - 0.6 && a < l.a1 + halb) a = l.a1 + halb
    if (a !== l.a) { hit = true; if (b.axis === 'x') nx = a; else nz = a }
  }
  return { x: nx, z: nz, hit }
}
/** Schranken und offene Klappen: Autos und Leute bleiben davor stehen */
export function kanalPush(x: number, z: number, r = 0.5): { nx: number; nz: number; depth: number } | null {
  if (!nahe(x, z)) return null
  for (const b of BRUECKEN) if (b.zu) { const l = lage(b, x, z); if (l.a < l.a0 || l.a > l.a1) continue; const o = l.p - 9.4, u = -9.4 - l.p; for (const [d, s] of [[o, 1], [u, -1]]) if (d > -0.9 && d < r) return b.axis === 'x' ? { nx: 0, nz: s, depth: r - d } : { nx: s, nz: 0, depth: r - d } }
  return null
}
/** nächster trockener Punkt am Ufer (für Autos und Leute, die nicht schwimmen) */
export function flussUfer(x: number, z: number): { x: number; z: number } {
  let best = { x, z }, bd = 1e9
  for (const l of LAEUFE) { if (!drin(l, x, z, -1)) continue; const p = l.axis === 'x' ? z : x, s = p > l.c ? 1 : -1; for (const q of [s, -s]) { const np = l.c + q * (l.hw + 4), n = l.axis === 'x' ? { x, z: np } : { x: np, z }, d = Math.abs(np - p); if (d < bd && !imKanal(n.x, n.z)) { bd = d; best = n } } }
  return best
}

/** Haus im Fluss? Liefert die neue Lage: Die Häuser rücken auf die Seiten, in der Mitte bleibt Platz für Wasser und Promenade. `n` = Häuser im Block, `k` = laufende Nummer. null = bleibt. */
export function amUfer(b: { x: number; z: number; w: number; d: number }, k: number, n: number): { x: number; z: number; w: number; d: number } | null {
  let r = { ...b }, neu = false; const bx = Math.floor(b.x / 120) * 120 + 60, bz = Math.floor(b.z / 120) * 120 + 60
  const ecke = LAEUFE.filter((l) => l.id !== 'kanal' && l.id !== 'hafen' && (l.axis === 'x' ? bz === l.c && bx >= l.a0 && bx <= l.a1 + 8 : bx === l.c && bz >= l.a0 && bz <= l.a1))
  for (const l of ecke) {
    const quer = l.axis === 'x', p = quer ? r.z : r.x, mitte = Math.abs(p - l.c) < 10, s = mitte ? (n > 1 && k % 2 === 0 ? -1 : 1) : Math.sign(p - l.c), c = l.c + s * 29.5
    r = quer ? { ...r, z: c, d: 29, ...(mitte && n > 1 ? { x: bx, w: 78 } : {}) } : { ...r, x: c, w: 29, ...(mitte && n > 1 ? { z: bz, d: 78 } : {}) }; neu = true
  }
  return neu ? r : null
}
