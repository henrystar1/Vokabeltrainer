/** Geheimer Bunker unter der Admin-Villa: Lift hinter dem Weinregal, Lasergang, Tresortür, Kammer mit dem Kern der Stadt, Fluchttunnel. Reine Daten (Ebene −3). */
export const KELLER = { x: -1101.8, y: -14, /** Lift */ l0: 145.3, l1: 148, /** Gang bis zur Tresortür */ t: 178, /** Kammer */ k1: 204, kw: 12, kh: 9, /** Ende des Fluchttunnels */ f1: 276 }
export const KERN = { x: KELLER.x, z: 191, r: 1.7 }
export const K_SAEULEN: ReadonlyArray<{ x: number; z: number }> = [[-7, 184.5], [7, 184.5], [-7, 197.5], [7, 197.5]].map(([x, z]) => ({ x: KELLER.x + x, z }))
/** Laserschranken im Gang: Lage und Takt */
export const K_LASER: ReadonlyArray<{ z: number; t: number; an: number; ph: number }> = [{ z: 153, t: 2.6, an: 1.2, ph: 0 }, { z: 158, t: 2.2, an: 1.1, ph: 0.7 }, { z: 163, t: 2.8, an: 1.5, ph: 1.4 }, { z: 168, t: 2, an: 1, ph: 0.3 }, { z: 173, t: 2.4, an: 1.3, ph: 1.9 }]
export const laserAn = (i: number, sec: number): boolean => { const l = K_LASER[i]; return (sec + l.ph) % l.t < l.an }
/** Türen: 0 zu … 1 offen */
export const kStand = { regal: 0, tresor: 0, flucht: 0 }
export const inKeller = (x: number, y: number): boolean => x < -1000 && y < -5
export function kellerClamp(x: number, z: number): { x: number; z: number; raus: boolean } {
  let dx = x - KELLER.x; const k = KELLER, cl = (w: number) => { dx = Math.max(-w, Math.min(w, dx)) }
  if (z < k.t + 0.5) { if (z > k.t - 0.6 && kStand.tresor < 0.7) z = k.t - 0.6; z = Math.max(k.l0 + 0.4, z); cl(1.25) }
  else if (z < k.k1 - 0.5) {
    if (z < k.t + 1 && (Math.abs(dx) > 1.3 || kStand.tresor < 0.7)) z = k.t + 1; if (z > k.k1 - 1 && (Math.abs(dx) > 1 || kStand.flucht < 0.7)) z = k.k1 - 1; cl(k.kw - 0.6)
    for (const [p, r] of [[KERN, KERN.r + 0.35], ...K_SAEULEN.map((s) => [s, 1.25] as const)] as const) { const ex = k.x + dx - p.x, ez = z - p.z, e = Math.hypot(ex, ez) || 1; if (e < r) { dx = p.x + (ex / e) * r - k.x; z = p.z + (ez / e) * r } }
  } else { cl(0.95); z = Math.min(k.f1 - 0.6, z) }
  return { x: k.x + dx, z, raus: false }
}
/** Kamera: Decke und Wände */
export const kellerHoehe = (z: number): number => (z > KELLER.t && z < KELLER.k1 ? KELLER.kh : 2.75)
/** freie Schusslinie im Bunker (Säulen und der Sockel schützen) */
export function kellerSicht(a: { x: number; z: number }, b: { x: number; z: number }): boolean {
  const raum = (z: number) => (z < KELLER.t ? 0 : z < KELLER.k1 ? 1 : 2); if (raum(a.z) !== raum(b.z)) { const t = raum(a.z) + raum(b.z) === 1 ? KELLER.t : KELLER.k1, u = (t - a.z) / (b.z - a.z || 1); if (Math.abs(a.x + (b.x - a.x) * u - KELLER.x) > 1.2) return false }
  const dx = b.x - a.x, dz = b.z - a.z, l2 = dx * dx + dz * dz || 1
  return ![KERN, ...K_SAEULEN].some((p) => { const u = Math.max(0, Math.min(1, ((p.x - a.x) * dx + (p.z - a.z) * dz) / l2)); return Math.hypot(a.x + dx * u - p.x, a.z + dz * u - p.z) < 0.95 })
}
/** Fester Punkt im Bunker? (Wände, Decke, geschlossene Türen, Säulen, Sockel) */
export function kellerFest(x: number, y: number, z: number): boolean {
  const k = KELLER, dx = Math.abs(x - k.x), h = y - k.y; if (h < 0 || z < k.l0 || z > k.f1) return true
  if (Math.abs(z - k.t) < 0.3) return dx > 1.25 || h > 2.7 || kStand.tresor < 0.7; if (Math.abs(z - k.k1) < 0.3) return dx > 0.95 || h > 2.6 || kStand.flucht < 0.7
  if (z < k.t) return dx > (z < k.l1 ? 1.55 : 1.7) || h > (z < k.l1 ? 2.9 : 3); if (z > k.k1) return dx > 1.4 || h > 2.9
  return dx > k.kw || h > k.kh || K_SAEULEN.some((s) => Math.hypot(x - s.x, z - s.z) < 0.6) || (h < 1 && Math.hypot(x - KERN.x, z - KERN.z) < 1.4)
}
/** Schuss im Bunker: Anteil der Strecke bis zur ersten festen Stelle (1 = frei) */
export function kellerSchuss(ax: number, ay: number, az: number, bx: number, by: number, bz: number): number {
  const l = Math.hypot(bx - ax, by - ay, bz - az), n = Math.min(900, Math.ceil(l / 0.2)); for (let i = 1; i <= n; i++) { const t = (i * 0.2) / l; if (t >= 1) return 1; if (kellerFest(ax + (bx - ax) * t, ay + (by - ay) * t, az + (bz - az) * t)) return t } return 1
}
/** Ausstieg im Wald hinter der Mauer */
export const LUKE = { x: KELLER.x, z: 279 }
/** Auf dem Grundstück und beim Ausstieg keine Bäume */
export const lukeFrei = (x: number, z: number): boolean => Math.hypot(x - LUKE.x, z - LUKE.z) < 9
