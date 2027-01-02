/** Weltall: Raketenstartrampe mit Serviceturm und Aufzug, Raketenflug zu Stationen auf Mond und Mars, Atmosphäre.
 *  Reine Daten und Abfragen (testbar). Das Aussehen steht in spaceMesh.ts. */

import { basisPush } from './basen'



/** Ab dieser Höhe beginnt das Weltall (Iron Man darf bis SPACE_CEIL, Fahrzeuge verglühen schon in der Atmosphäre) */
export const SPACE_Y = 700
export const SPACE_CEIL = 5200
/** Ab dieser Höhe verglühen Flugzeuge/Jets (Auto, Heli …) */
export const BURN_Y = 520

/** Startrampe am Westrand hinter der Stadtmauer */
export const PAD = { x: -760, z: 820, r: 26 }
/** Rakete steht in der Mitte der Rampe */
export const ROCKET = { x: PAD.x, z: PAD.z, h: 62, r: 3.6, cabinY: 40 }
/** Serviceturm neben der Rakete (Mitte): Aufzug außen, oben der Zugangsarm zur Kabine */
export const TOWER = { x: PAD.x + 11, z: PAD.z, w: 5, h: ROCKET.cabinY - 1.2 }

export interface Target { id: string; name: string; planet: string; x: number; y: number; z: number; /** Landeplatz-Höhe über dem Planeten */ padY: number; /** Begehbarer Radius um die Landeplatz-Mitte (Standard 17 m) */ walkR?: number }
/** Planeten im All (Mittelpunkt, Radius) */
export const PLANETS: ReadonlyArray<{ id: string; name: string; x: number; y: number; z: number; r: number; color: number }> = [
  { id: 'mond', name: 'Mond', x: 900, y: 3400, z: 300, r: 260, color: 0xcbd5e1 },
  { id: 'mars', name: 'Mars', x: -1300, y: 4200, z: 1900, r: 380, color: 0xc2410c },
  { id: 'venus', name: 'Venus', x: -300, y: 3900, z: -1400, r: 300, color: 0xf5d08a },
  { id: 'jupiter', name: 'Jupiter', x: 2300, y: 4300, z: 1700, r: 520, color: 0xd6a77a },
]
/** Stationen (obenauf auf dem Planeten); Rakete landet auf der Plattform */
/** Mondfläche: flache, begehbare Scheibe rund um die Mondstation */
/** Begehbare Platte auf jedem Planeten (erscheint erst nach der Landung) */
export const PLANET_WALK_R = 225
export const MOON_WALK_R = PLANET_WALK_R
/** Raumstation über der Erde (von innen: weltraum.ts) */
export const ISS_POS = { x: -200, y: 2300, z: 900 }
export const TARGETS: ReadonlyArray<Target> = [
  { id: 'mond1', name: 'Station Mond 1', planet: 'mond' },
  { id: 'mars1', name: 'Station Mars 1', planet: 'mars' },
  { id: 'venus1', name: 'Station Venus 1', planet: 'venus' },
  { id: 'jupiter1', name: 'Station Europa (Jupitermond)', planet: 'jupiter' },
].map((t): Target => {
  const p = PLANETS.find((q) => q.id === t.planet)!
  return { ...t, x: p.x, y: p.y + p.r + 2, z: p.z, padY: 0, walkR: PLANET_WALK_R }
}).concat([
  // Raumstation im Orbit über der Erde: von hier sieht man die Erde unter sich
  { id: 'iss', name: 'Raumstation ISS', planet: 'orbit', x: ISS_POS.x, y: ISS_POS.y, z: ISS_POS.z, padY: 0 },
])
/** Rückflug zur Erde: Landung auf der Startrampe */
export const EARTH: Target = { id: 'erde', name: 'Erde – Startrampe', planet: 'erde', x: ROCKET.x, y: 0, z: ROCKET.z, padY: 0 }
export const ALL_TARGETS: ReadonlyArray<Target> = [...TARGETS, EARTH]
export const targetById = (id: string): Target | undefined => ALL_TARGETS.find((t) => t.id === id)

/** Sitzplätze in der Kabine (Offset zur Raketenmitte, y über Rampe) – Mehrspieler: bis zu 4 Personen */
export const SEATS: ReadonlyArray<{ dx: number; dz: number }> = [{ dx: -0.9, dz: -0.8 }, { dx: 0.9, dz: -0.8 }, { dx: -0.9, dz: 0.9 }, { dx: 0.9, dz: 0.9 }]
export const seatPos = (i: number): { x: number; y: number; z: number } => {
  const s = SEATS[Math.max(0, Math.min(SEATS.length - 1, i))]
  return { x: ROCKET.x + s.dx, y: ROCKET.cabinY, z: ROCKET.z + s.dz }
}

/** Verglüht dieses Fahrzeug in dieser Höhe? Iron Man kommt durch. */
export function burnsUp(kind: 'plane' | 'heli' | 'car' | 'iron' | 'rocket', y: number): boolean {
  if (kind === 'iron' || kind === 'rocket') return false
  return y > BURN_Y
}
/** Spind mit Astronautenanzug neben der Startrampe */
export const SUIT_LOCKER = { x: PAD.x - 14, z: PAD.z + 8, r: 3.5 }
export const nearSuitLocker = (x: number, y: number, z: number): boolean => y < 4 && Math.hypot(x - SUIT_LOCKER.x, z - SUIT_LOCKER.z) < SUIT_LOCKER.r
/** Zu Fuß im Weltall (auf Planeten/Raumstation): ohne Astronautenanzug oder Iron Man verglüht man immer */
export function burnsOnFoot(y: number, suit: boolean, iron: boolean): boolean {
  if (suit || iron) return false
  return y > SPACE_Y - 100
}
/** Dichte der Atmosphäre 1 (Boden) … 0 (Weltall) – steuert Himmelsfarbe und Sterne */
export function atmosphere(y: number): number { return Math.max(0, Math.min(1, 1 - (y - 150) / (SPACE_Y - 150))) }

/** --- Startplatz: Lage der Anlagen (Aussehen: startplatz.ts) --- */
export const LIFT = { dx: 4.1, s: 7 } as const
export const SP = {
  masten: [[PAD.x + 34, PAD.z - 14], [PAD.x + 30, PAD.z + 30], [PAD.x - 36, PAD.z + 4]] as ReadonlyArray<readonly [number, number]>,
  wasser: [PAD.x + 21, PAD.z + 36] as const, lox: [PAD.x - 14, PAD.z + 46] as const, lh2: [PAD.x + 2, PAD.z + 62] as const, raupe: [PAD.x + 84, PAD.z] as const, uhr: [PAD.x + 58, PAD.z - 13] as const,
  halle: { x: PAD.x + 186, z: PAD.z + 10, w: 46, d: 27, h: 62 }, kontrolle: { x: PAD.x + 148, z: PAD.z + 29, w: 12, d: 20 },
}
/** Rettungskorb: Seilbahn vom Turm hinunter zum Bunker */
export const KORB = { oben: { x: TOWER.x + 1, y: ROCKET.cabinY + 0.1, z: TOWER.z + 4 }, unten: { x: PAD.x + 62, y: 0.5, z: PAD.z + 17 }, s: 6.5 }
/** Feste Teile der Anlage für Autos und Leute */
export function startplatzPush(x: number, z: number, r = 0.6): Push | null {
  if (x < PAD.x - 60 || x > PAD.x + 222 || z < PAD.z - 32 || z > PAD.z + 76) return null
  for (const q of [SP.halle, SP.kontrolle, { x: KORB.unten.x + 6.5, z: KORB.unten.z, w: 5.4, d: 6.4 }, { x: SP.raupe[0], z: SP.raupe[1], w: 18.5, d: 14 }, { x: SP.uhr[0], z: SP.uhr[1], w: 10.4, d: 1.6 }]) {
    const a = x - q.x, b = z - q.z, hx = q.w / 2 + r - Math.abs(a), hz = q.d / 2 + r - Math.abs(b); if (hx <= 0 || hz <= 0) continue; return hx < hz ? { nx: Math.sign(a) || 1, nz: 0, depth: hx } : { nx: 0, nz: Math.sign(b) || 1, depth: hz }
  }
  for (const [[cx, cz], R] of [...SP.masten.map((m) => [m, 2.8] as const), [SP.wasser, 5], [SP.lox, 7.2], [SP.lh2, 8.8]] as const) { const a = x - cx, b = z - cz, d = Math.hypot(a, b); if (d < R + r) return { nx: d ? a / d : 1, nz: d ? b / d : 0, depth: R + r - d } }
  return null
}
/** Steg vom Turm zur Kabine auf Höhe der Kabine (Mitte des Stegs, von x Turm bis Rakete) */
export const BRIDGE = { y: ROCKET.cabinY - 0.2, hw: 0.9 }

/** Höhe der begehbaren Teile der Startanlage bei (x,z) für einen Fuß auf Höhe y (sonst −Infinity). Rampe, Stufen, Steg, Turmplattform. */
export function spaceTop(x: number, z: number, y: number): number {
  return Math.max(padTop(x, z, y), shipTop(x, z, y))
}
function padTop(x: number, z: number, y: number): number {
  if (y > SPACE_Y - 100) { for (const t of TARGETS) if (t.walkR && Math.hypot(x - t.x, z - t.z) < t.walkR && y >= t.y - 1.2) return t.y; return -Infinity }
  if (Math.abs(x - PAD.x) > PAD.r + 8 || Math.abs(z - PAD.z) > PAD.r + 8) return -Infinity
  let best = -Infinity
  // Betonrampe
  if (Math.hypot(x - PAD.x, z - PAD.z) < PAD.r) best = 0.5
  const dx = x - TOWER.x, dz = z - TOWER.z
  // Plattform oben am Turm und Steg zur Kabine
  if (Math.abs(dx) < 3 && Math.abs(dz) < 3 && y > ROCKET.cabinY - 1.5) best = Math.max(best, BRIDGE.y + 0.2)
  if (x > ROCKET.x - 1 && x < TOWER.x && Math.abs(z - PAD.z) < BRIDGE.hw && y > ROCKET.cabinY - 1.5) best = Math.max(best, BRIDGE.y + 0.2)
  // Kabinenboden
  if (Math.hypot(x - ROCKET.x, z - ROCKET.z) < 2 && y > ROCKET.cabinY - 1.5) best = Math.max(best, ROCKET.cabinY)
  return best
}

export interface Push { nx: number; nz: number; depth: number }
/** Kollision: Rakete (Zylinder), Turmgitter (Eckpfosten) – seitlich nur bis zur Höhe der Teile */
export function spacePush(x: number, z: number, y: number, r = 0.6): Push | null {
  if (y > SPACE_Y - 100) {
    // Unsichtbarer Zaun am Rand der Mondfläche und der Raumstation (sonst fällt man ins All)
    for (const t of TARGETS) {
      if (!t.walkR || y < t.y - 2 || y > t.y + 40) continue
      const dx = x - t.x, dz = z - t.z; if (y < t.y + 9) { const p = basisPush(t.id, dx, dz, r); if (p) return p }
      const d = Math.hypot(dx, dz), lim = t.walkR - 1.5 - r
      if (d > lim && d < t.walkR + 12) return d > 1e-6 ? { nx: -dx / d, nz: -dz / d, depth: d - lim } : null
    }
    return null
  }
  if (Math.abs(x - PAD.x) > PAD.r + 8 || Math.abs(z - PAD.z) > PAD.r + 8) return null
  if (y < ROCKET.cabinY - 2) {
    const dx = x - ROCKET.x, dz = z - ROCKET.z, d = Math.hypot(dx, dz), lim = ROCKET.r + r
    if (d < lim) return d > 1e-6 ? { nx: dx / d, nz: dz / d, depth: lim - d } : { nx: 1, nz: 0, depth: lim }
    // Fuß des Serviceturms
    const tx = x - TOWER.x, tz = z - TOWER.z, td = Math.hypot(tx, tz), tl = 2.6 + r
    if (td < tl) return td > 1e-6 ? { nx: tx / td, nz: tz / td, depth: tl - td } : { nx: 1, nz: 0, depth: tl }
  }
  return null
}
/** Ist die Figur nah genug an der Rakete (zum Einsteigen, nur oben im Cockpit-Steg)? */
export function nearCabin(x: number, y: number, z: number): boolean {
  return y > ROCKET.cabinY - 1.5 && Math.hypot(x - ROCKET.x, z - ROCKET.z) < 3.4
}
/** Aufzug: unten davor oder oben auf der Plattform; Rettungskorb oben an der Südseite */
export function turmPlatz(x: number, y: number, z: number): 'unten' | 'oben' | 'korb' | null {
  if (y < 3 && Math.hypot(x - TOWER.x - LIFT.dx, z - TOWER.z) < 2.6) return 'unten'; if (Math.abs(y - BRIDGE.y) > 2) return null
  return z > TOWER.z + 1.6 && Math.abs(x - TOWER.x) < 3.2 ? 'korb' : x > TOWER.x + 0.9 && Math.abs(z - TOWER.z) < 1.6 ? 'oben' : null
}
/** Ist die Figur am Fuß des Turms (Hinweis für den Spieler)? */
export function nearPad(x: number, z: number): boolean { return Math.hypot(x - PAD.x, z - PAD.z) < PAD.r + 14 }

/** --- Raketenflug --- */
export const FLIGHT = { countdown: 5, liftoff: 14, landing: 12 }
/** Flugdauer zwischen Start und Landeanflug (s). Je weiter weg, desto länger; in dieser Zeit ist man im Schiff unterwegs */
const WEIT: Record<string, number> = { erde: 0, iss: 45, mond1: 100, venus1: 120, mars1: 140, jupiter1: 170 }
export const reise = (von: string, nach: string): number => { const a = WEIT[von] ?? 60, b = WEIT[nach] ?? 60; return Math.round(Math.max(45, Math.abs(a - b) * 0.6 + Math.max(a, b) * 0.4)) }
export const flightTotal = (von = 'erde', nach = 'mond1'): number => FLIGHT.countdown + FLIGHT.liftoff + reise(von, nach) + FLIGHT.landing
export interface RocketPose { x: number; y: number; z: number; /** Neigung (0 = senkrecht, π/2 = waagerecht) */ tilt: number; heading: number; phase: 'count' | 'lift' | 'cruise' | 'land' | 'done'; /** Triebwerksflamme 0–1 */ fire: number }
const sm = (t: number) => { const k = Math.max(0, Math.min(1, t)); return k * k * (3 - 2 * k) }
type V3 = [number, number, number]
const bez = (p: readonly V3[], t: number, i: 0 | 1 | 2): number => { const u = 1 - t; return u * u * u * p[0][i] + 3 * u * u * t * p[1][i] + 3 * u * t * t * p[2][i] + t * t * t * p[3][i] }
const bezD = (p: readonly V3[], t: number, i: 0 | 1 | 2): number => { const u = 1 - t; return 3 * u * u * (p[1][i] - p[0][i]) + 6 * u * t * (p[2][i] - p[1][i]) + 3 * t * t * (p[3][i] - p[2][i]) }
/** Pose zur Flugzeit t (s seit Beginn des Countdowns): steigt senkrecht, legt sich langsam in die Kurve und fliegt immer mit der Nase voraus.
 *  Vor dem Ziel dreht sie um und landet auf dem Triebwerk. Die ISS fliegt sie von vorn an und dockt mit der Nase an. */
export function rocketPose(t: number, tg: Target, from: { x: number; y: number; z: number; id?: string } = { x: ROCKET.x, y: 0.6, z: ROCKET.z, id: 'erde' }): RocketPose {
  const F = FLIGHT, T = reise(from.id ?? (from.y < 100 ? 'erde' : 'mond1'), tg.id), { x: sx, y: sy, z: sz } = from, erde = sy < 100, hoch = erde ? 1100 : 300, ang = Math.atan2(tg.x - sx, tg.z - sz) || 0, s = Math.sin(ang), c = Math.cos(ang)
  if (t < F.countdown) return { x: sx, y: sy, z: sz, tilt: 0, heading: ang, phase: 'count', fire: t > F.countdown - 1.6 ? 0.45 : 0 }
  const t1 = t - F.countdown
  // Aufstieg: schwer und langsam los, dann immer schneller. Die Neigung folgt der Bahn
  const steig = (k: number) => hoch * k ** 2.6, seit = (k: number) => hoch * 0.42 * Math.max(0, k - 0.18) ** 3.1
  if (t1 < F.liftoff) { const k = t1 / F.liftoff, dk = 0.002, w = seit(k), tilt = Math.atan2(seit(k + dk) - w, Math.max(1e-6, steig(k + dk) - steig(k))); return { x: sx + s * w, y: sy + steig(k), z: sz + c * w, tilt: k < 0.02 ? 0 : tilt, heading: ang, phase: 'lift', fire: 1 } }
  const dk = 0.002, w1 = seit(1), p0: V3 = [sx + s * w1, sy + hoch, sz + c * w1], sl = (seit(1) - seit(1 - dk)) / dk, su = (steig(1) - steig(1 - dk)) / dk, iss = tg.id === 'iss', L = Math.hypot(tg.x - p0[0], tg.y - p0[1], tg.z - p0[2]), g = Math.min(1, (L * 0.35) / Math.hypot(sl, su))
  // Anflugpunkt: über dem Landeplatz, bei der ISS weit vor der Station (sie fliegt nach +z)
  const ziel: V3 = iss ? [tg.x, tg.y + 1.2, tg.z + 190] : [tg.x, tg.y + 240, tg.z], vor: V3 = iss ? [tg.x, tg.y + 1.2, tg.z + 190 + L * 0.35] : [tg.x - s * L * 0.1, tg.y + 240 + L * 0.3, tg.z - c * L * 0.1], P = [p0, [p0[0] + s * sl * g, p0[1] + su * g, p0[2] + c * sl * g] as V3, vor, ziel], t2 = t1 - F.liftoff
  const lage = (dx: number, dy: number, dz: number, um: number) => { const l = Math.hypot(dx, dy, dz) || 1, a = dx / l * (1 - um), b = dy / l * (1 - um) + um, e = dz / l * (1 - um), m = Math.hypot(a, b, e) || 1; return { tilt: Math.acos(Math.max(-1, Math.min(1, b / m))), heading: Math.hypot(a, e) < 1e-4 ? ang : Math.atan2(a, e) } }
  if (t2 < T) {
    // erst mit Schwung weiter, zum Ziel hin abbremsen
    const q = t2 / T, k = q * (1.55 - 0.1 * q - 0.45 * q * q), um = iss ? 0 : sm((q - 0.86) / 0.13)
    return { x: bez(P, k, 0), y: bez(P, k, 1), z: bez(P, k, 2), ...lage(bezD(P, k, 0), bezD(P, k, 1), bezD(P, k, 2), um), phase: 'cruise', fire: q < 0.12 ? 1 - q * 5 : um > 0.9 ? 0.8 : 0.25 }
  }
  const t3 = t2 - T, k = Math.min(1, t3 / F.landing), e = 1 - (1 - k) ** 2.4
  if (iss) return { x: tg.x, y: tg.y + 1.2, z: tg.z + 190 - (190 - 47) * e, tilt: Math.PI / 2, heading: Math.PI, phase: k < 1 ? 'land' : 'done', fire: 0 }
  return { x: ziel[0], y: tg.y + tg.padY + 0.6 + (240 - tg.padY - 0.6) * (1 - e), z: ziel[2], tilt: 0, heading: lage(bezD(P, 1, 0), bezD(P, 1, 1), bezD(P, 1, 2), 0).heading, phase: k < 1 ? 'land' : 'done', fire: k < 1 ? 1 - k * 0.55 : 0 }
}

/** --- Mondbasis: Forschen und Mondauto --- */
/** Forschungsproben auf der Mondfläche (Versatz zur Landeplatz-Mitte) */
export const RESEARCH: ReadonlyArray<{ id: string; name: string; dx: number; dz: number; fact: string }> = [
  { id: 'r1', name: 'Mondgestein', dx: 60, dz: 40, fact: 'Mondgestein ist rund 4,4 Milliarden Jahre alt – fast so alt wie die Erde.' },
  { id: 'r2', name: 'Krater-Messpunkt', dx: -90, dz: 70, fact: 'Die Krater entstanden durch Meteoriteneinschläge. Es gibt kein Wetter, das sie abträgt.' },
  { id: 'r3', name: 'Staubprobe', dx: 120, dz: -60, fact: 'Mondstaub ist scharfkantig wie winzige Glasscherben, weil nie Wind oder Wasser ihn abschleift.' },
  { id: 'r4', name: 'Eis-Bohrung', dx: -40, dz: -130, fact: 'In dunklen Kratern am Mondpol vermutet man gefrorenes Wasser.' },
  { id: 'r5', name: 'Schwerkraft-Test', dx: 150, dz: 110, fact: 'Auf dem Mond wiegst du nur etwa ein Sechstel – du kannst viel höher springen.' },
  { id: 'r6', name: 'Erd-Teleskop', dx: -150, dz: -20, fact: 'Von hier sieht die Erde wie eine blaue Murmel aus. Sie hängt fast immer am selben Fleck am Himmel.' },
]
export const researchPos = (i: number, tid = 'mond1'): { x: number; z: number } => { const t = targetById(tid)!; return { x: t.x + RESEARCH[i].dx, z: t.z + RESEARCH[i].dz } }
/** Index der Probe in Reichweite (4 m) oder −1 */
export function researchNear(x: number, y: number, z: number, tid = 'mond1'): number {
  const t = targetById(tid)!
  if (Math.abs(y - t.y) > 6) return -1
  for (let i = 0; i < RESEARCH.length; i++) { const p = researchPos(i, tid); if (Math.hypot(x - p.x, z - p.z) < 4) return i }
  return -1
}
/** Mondauto: steht neben der Landestelle */
export const ROVER_HOME = { dx: 14, dz: 12 }
export const ROVER_SPEED = 24
export function roverHome(tid = 'mond1'): { x: number; y: number; z: number } { const t = targetById(tid)!; return { x: t.x + ROVER_HOME.dx, y: t.y, z: t.z + ROVER_HOME.dz } }

/** Proben-Texte je Planet (gleiche Standorte wie auf dem Mond) */
const PLANET_FACTS: Record<string, ReadonlyArray<{ name: string; fact: string }>> = {
  mars: [
    { name: 'Rostroter Stein', fact: 'Mars ist rot, weil sein Boden viel Eisenoxid (Rost) enthält.' },
    { name: 'Krater-Messpunkt', fact: 'Auf dem Mars steht Olympus Mons, der höchste Vulkan des Sonnensystems (rund 22 km hoch).' },
    { name: 'Staubprobe', fact: 'Gewaltige Staubstürme können auf dem Mars den ganzen Planeten einhüllen.' },
    { name: 'Eis-Bohrung', fact: 'An den Polen des Mars liegt gefrorenes Wasser und Trockeneis.' },
    { name: 'Schwerkraft-Test', fact: 'Auf dem Mars wiegst du nur etwa 38 % von deinem Erdgewicht.' },
    { name: 'Erd-Teleskop', fact: 'Ein Marstag dauert 24 Stunden und 37 Minuten – fast wie bei uns.' },
  ],
  venus: [
    { name: 'Vulkangestein', fact: 'Auf der Venus gibt es mehr Vulkane als auf jedem anderen Planeten.' },
    { name: 'Krater-Messpunkt', fact: 'Die dichte Atmosphäre lässt kleine Meteoriten verglühen – es gibt kaum kleine Krater.' },
    { name: 'Staubprobe', fact: 'Auf der Venus ist es rund 460 °C heiß – heißer als auf Merkur.' },
    { name: 'Wolken-Probe', fact: 'Die Wolken der Venus bestehen aus Schwefelsäure.' },
    { name: 'Schwerkraft-Test', fact: 'Die Schwerkraft der Venus ist fast so groß wie die der Erde (ca. 90 %).' },
    { name: 'Erd-Teleskop', fact: 'Die Venus dreht sich rückwärts, und ein Tag dauert länger als ihr Jahr.' },
  ],
  jupiter: [
    { name: 'Oberflächeneis', fact: 'Europa ist ein Mond des Jupiter und glatt wie eine Billardkugel: Seine Kruste ist reines Eis.' },
    { name: 'Jupiter-Ausguck', fact: 'Der Große Rote Fleck auf dem Jupiter ist ein Sturm, der seit Jahrhunderten tobt.' },
    { name: 'Rote Rillen', fact: 'Die roten Risse im Eis sind vermutlich Salze, die aus dem Ozean nach oben gedrückt wurden.' },
    { name: 'Monde-Zähler', fact: 'Jupiter hat knapp 100 bekannte Monde, darunter Io, Europa, Ganymed und Kallisto.' },
    { name: 'Schwerkraft-Test', fact: 'Auf Europa wiegst du nur etwa 13 % von deinem Erdgewicht, also noch weniger als auf unserem Mond.' },
    { name: 'Ring-Teleskop', fact: 'Auch Jupiter hat Ringe – sie sind aber dünn und dunkel.' },
  ],
}
/** Name und Fakt der Probe i auf dem Ziel tid */
export function researchInfo(tid: string, i: number): { name: string; fact: string } {
  const t = targetById(tid)
  const f = t ? PLANET_FACTS[t.planet]?.[i] : undefined
  return f ?? { name: RESEARCH[i].name, fact: RESEARCH[i].fact }
}
/** Ziel mit begehbarer Planetenplatte (ohne Raumstation), auf dem die Figur steht – sonst undefined */
export function planetAt(x: number, y: number, z: number): Target | undefined {
  return TARGETS.find((t) => t.id !== 'iss' && t.walkR !== undefined && Math.hypot(x - t.x, z - t.z) < t.walkR + 10 && Math.abs(y - t.y) < 40)
}

/** Schwerkraft je Planet: g (m/s², Erde = 24 im Spiel) und Sprunghöhe in m. Mond: Sprung 5 m. */
export const PLANET_GRAVITY: Record<string, { g: number; jumpH: number }> = {
  mond1: { g: 4, jumpH: 5 },
  mars1: { g: 9.5, jumpH: 2.4 },
  venus1: { g: 21.5, jumpH: 1.1 },
  jupiter1: { g: 3.4, jumpH: 5.4 },
}
/** Erd-Werte (jumpH 0 = Standard-Sprung) */
export const EARTH_GRAVITY = { g: 24, jumpH: 0 }
/** Gravitation für den Boden, auf dem die Figur steht (undefined = Erde) */
export function gravityAt(x: number, y: number, z: number): { g: number; jumpH: number } {
  const t = planetAt(x, y, z)
  return (t && PLANET_GRAVITY[t.id]) || EARTH_GRAVITY
}

/** Forschungsaufgabe: Messwert berechnen (Zahlen aus Proben-Index und Zähler, damit jede Probe anders ist) */
export interface ResearchTask { a: number; b: number; op: '+' | '−' | '×'; answer: number }
export function researchTask(seed: number): ResearchTask {
  const r = (n: number) => { seed = (seed * 16807 + 11) % 2147483647; return seed % n }
  const op = (['+', '−', '×'] as const)[r(3)]
  if (op === '×') { const a = 3 + r(8), b = 3 + r(8); return { a, b, op, answer: a * b } }
  if (op === '−') { const a = 40 + r(60), b = 10 + r(30); return { a, b, op, answer: a - b } }
  const a = 20 + r(70), b = 15 + r(60); return { a, b, op, answer: a + b }
}

/** --- Privates Raumschiff auf dem Dach des eigenen Hauses --- */
/** Preis (Server: supabase/migrations/0132 muss gleich sein) */
export const SHIP_PRICE = 10_000_000
/** Kennung des Raumschiffs bei den Flugzeugen (Jet 1024, X-Flügler 2048, TIE 4096) */
export const SHIP_KIND = 8192
/** Flughöhe und Tempo-Faktor des Raumschiffs: es verglüht nicht und fliegt bis ins All */
export const SHIP_CEIL = SPACE_CEIL
export const SHIP_SPEED = 3.4
/** Das Raumschiff steigt und sinkt so viel schneller als ein Flugzeug */
export const SHIP_CLIMB = 8
/** Ab dieser Höhe wird die Stadt-Karte nicht mehr gezeichnet (mehr FPS im All), mit Rückschaltpuffer */
export const SHIP_VOID_Y = SPACE_Y
export const shipInVoid = (y: number, was: boolean): boolean => y > (was ? SHIP_VOID_Y - 60 : SHIP_VOID_Y)
export interface ShipHouse { x: number; z: number; w: number; d: number; h: number }
let shipHouses: ShipHouse[] = []
/** Häuser, auf deren Dach ein eigenes Raumschiff steht (setzt die Ansicht, sobald der Besitz geladen ist) */
export const setShipHouses = (l: ShipHouse[]): void => { shipHouses = l }
export const getShipHouses = (): ReadonlyArray<ShipHouse> => shipHouses
/** Rampe: schraubt sich rechteckig um das Haus nach oben (Neigung 0,28, Breite 3,2 m direkt an der Wand) */
export const RAMP = { slope: 0.28, half: 1.6 }
const rampDims = (b: ShipHouse) => { const hx = b.w / 2 + RAMP.half, hz = b.d / 2 + RAMP.half; return { hx, hz, per: 4 * (hx + hz) } }
/** Länge der Rampe bis zur Dachkante */
export const rampLen = (b: ShipHouse): number => b.h / RAMP.slope
/** Punkt der Rampenmitte bei Weglänge s (Start an der Ecke −x/−z, dann +x, +z, −x, −z) */
export function rampPoint(b: ShipHouse, s: number): { x: number; z: number; y: number } {
  const { hx, hz, per } = rampDims(b)
  const t = ((s % per) + per) % per
  let x: number, z: number
  if (t < 2 * hx) { x = -hx + t; z = -hz }
  else if (t < 2 * hx + 2 * hz) { x = hx; z = -hz + (t - 2 * hx) }
  else if (t < 4 * hx + 2 * hz) { x = hx - (t - 2 * hx - 2 * hz); z = hz }
  else { x = -hx; z = hz - (t - 4 * hx - 2 * hz) }
  return { x: b.x + x, z: b.z + z, y: Math.min(b.h, s * RAMP.slope) }
}
/** Dachmitte, wo das Raumschiff steht */
export const shipPad = (b: ShipHouse): { x: number; y: number; z: number } => ({ x: b.x, y: b.h, z: b.z })
/** Begehbare Höhe der Rampe bei (x,z) für Füße auf Höhe y (sonst −Infinity) */
export function shipTop(x: number, z: number, y: number): number {
  if (!shipHouses.length || y > SPACE_Y - 100) return -Infinity
  let best = -Infinity
  for (const b of shipHouses) {
    const dx = x - b.x, dz = z - b.z
    const { hx, hz, per } = rampDims(b)
    if (Math.abs(dx) > hx + RAMP.half || Math.abs(dz) > hz + RAMP.half) continue
    const cx = Math.max(-hx, Math.min(hx, dx)), cz = Math.max(-hz, Math.min(hz, dz))
    // Auf welchen Seiten des Rampenrings liegt der Punkt (an Ecken auf zwei)? Weglänge s der Rampenmitte dort.
    const ss: number[] = []
    if (Math.abs(dz + hz) <= RAMP.half) ss.push(cx + hx)
    if (Math.abs(dx - hx) <= RAMP.half) ss.push(2 * hx + cz + hz)
    if (Math.abs(dz - hz) <= RAMP.half) ss.push(2 * hx + 2 * hz + hx - cx)
    if (Math.abs(dx + hx) <= RAMP.half) ss.push(4 * hx + 2 * hz + hz - cz)
    const L = rampLen(b)
    for (const s0 of ss) for (let k = 0; k < 8; k++) {
      const sk = s0 + k * per
      if (sk > L) break
      const top = sk * RAMP.slope
      if (top <= y + 0.7) best = Math.max(best, top)
    }
  }
  return best
}
