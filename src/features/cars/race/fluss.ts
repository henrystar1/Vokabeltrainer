/** Der Kanal zwischen See und Meer: gerades Wasserband quer unter der Randstraße und der Rennstrecke hindurch. Zwei Klappbrücken gehen für Boote auf. Reine Daten und Formeln (ohne three, ohne lake.ts). */
export const FLUSS = { x0: 684, x1: 830, z0: -564, z1: -548 }
export const FLUSS_Z = (FLUSS.z0 + FLUSS.z1) / 2
/** Wasserstand: fällt vom See (−0,22) zum Meer (−0,9) */
export const flussY = (x: number): number => -0.22 - 0.68 * Math.max(0, Math.min(1, (x - FLUSS.x0 - 20) / (FLUSS.x1 - FLUSS.x0 - 20)))
export const FLUSS_TIEF = 3.4
/** Liegt der Punkt im Kanal (auch unter den Brücken)? m > 0 hält Abstand zur Mauer */
export const imKanal = (x: number, z: number, m = 0): boolean => x > FLUSS.x0 - 4 && x < FLUSS.x1 + 1 && z > FLUSS.z0 + m && z < FLUSS.z1 - m

export interface Bruecke { id: 'stadt' | 'ring'; x0: number; x1: number; /** Oberkante der Fahrbahn */ y: number; /** 0 = zu, 1 = offen */ auf: number; /** Schranken unten */ zu: boolean; t: number }
export const BRUECKEN: Bruecke[] = [{ id: 'stadt', x0: 706.5, x1: 735, y: 0.04, auf: 0, zu: false, t: 0 }, { id: 'ring', x0: 783.5, x1: 816.5, y: 0.18, auf: 0, zu: false, t: 0 }]
/** Trägt hier gerade eine geschlossene Brücke? */
export const aufBruecke = (x: number, z: number): boolean => imKanal(x, z, -0.5) && BRUECKEN.some((b) => x > b.x0 && x < b.x1 && b.auf < 0.03)
/** offenes Wasser im Kanal */
export const imFluss = (x: number, z: number): boolean => imKanal(x, z) && !aufBruecke(x, z)

/** Schritt der Klappbrücken: `boote` = Boote auf dem Wasser, `belegt` = steht jemand auf der Brücke? Schranken gehen sofort zu, die Klappen erst, wenn alle herunter sind. */
export function brueckenSchritt(dt: number, boote: ReadonlyArray<{ x: number; z: number }>, belegt: (b: Bruecke) => boolean): void {
  for (const b of BRUECKEN) {
    const will = boote.some((q) => q.x > b.x0 - 52 && q.x < b.x1 + 52 && Math.abs(q.z - FLUSS_Z) < (q.x > FLUSS.x1 || q.x < FLUSS.x0 ? 26 : 9))
    if (will) { b.zu = true; b.t = 3 } else b.t = Math.max(0, b.t - dt)
    if (will && !(b.auf < 0.03 && belegt(b))) b.auf = Math.min(1, b.auf + dt / 4.5)
    else if (!will && b.t <= 0) { b.auf = Math.max(0, b.auf - dt / 5); if (b.auf <= 0) b.zu = false }
  }
}
/** Boot im Kanal: bleibt zwischen den Mauern und vor geschlossenen Brücken. null = nicht im Kanal. */
export function kanalBoot(x: number, z: number, vorher: { x: number; z: number }, halb = 3.2): { x: number; z: number; hit: boolean } | null {
  if (x < FLUSS.x0 - 12 || x > FLUSS.x1 + 4 || Math.abs(z - FLUSS_Z) > 9.5) return null
  let nx = x, hit = false; const w = (FLUSS.z1 - FLUSS.z0) / 2 - 1.7, nz = FLUSS_Z + Math.max(-w, Math.min(w, z - FLUSS_Z)); if (Math.abs(nz - z) > 0.01 && x > FLUSS.x0) hit = true
  for (const b of BRUECKEN) if (b.auf < 0.8) { if (vorher.x <= b.x0 - halb + 0.6 && nx > b.x0 - halb) { nx = b.x0 - halb; hit = true } else if (vorher.x >= b.x1 + halb - 0.6 && nx < b.x1 + halb) { nx = b.x1 + halb; hit = true } }
  return { x: nx, z: x > FLUSS.x0 ? nz : z, hit }
}
/** Schranken und offene Klappen: Autos und Leute bleiben davor stehen */
export function kanalPush(x: number, z: number, r = 0.5): { nx: number; nz: number; depth: number } | null {
  if (z < FLUSS.z0 - 4 || z > FLUSS.z1 + 4 || x < BRUECKEN[0].x0 || x > BRUECKEN[1].x1) return null
  for (const b of BRUECKEN) if (b.zu && x > b.x0 && x < b.x1) { const o = z - (FLUSS.z1 + 1.4), u = FLUSS.z0 - 1.4 - z; if (o > -0.9 && o < r) return { nx: 0, nz: 1, depth: r - o }; if (u > -0.9 && u < r) return { nx: 0, nz: -1, depth: r - u } }
  return null
}
