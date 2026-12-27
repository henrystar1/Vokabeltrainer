/** Weltall: Raketenstartrampe mit Gitterturm und Treppe, Raketenflug zu Stationen auf Mond und Mars, Atmosphäre.
 *  Reine Daten und Abfragen (testbar). Das Aussehen steht in spaceMesh.ts. */

/** Ab dieser Höhe beginnt das Weltall (Iron Man darf bis SPACE_CEIL, Fahrzeuge verglühen schon in der Atmosphäre) */
export const SPACE_Y = 700
export const SPACE_CEIL = 5200
/** Ab dieser Höhe verglühen Flugzeuge/Jets (Auto, Heli …) */
export const BURN_Y = 520

/** Startrampe am Westrand hinter der Stadtmauer */
export const PAD = { x: -760, z: 820, r: 26 }
/** Rakete steht in der Mitte der Rampe */
export const ROCKET = { x: PAD.x, z: PAD.z, h: 62, r: 3.6, cabinY: 40 }
/** Gitterturm neben der Rakete (Mitte), Wendeltreppe außen herum, oben ein Steg zur Kabine */
export const TOWER = { x: PAD.x + 11, z: PAD.z, w: 5, h: ROCKET.cabinY - 1.2, stairR: 5.2, steps: 100, stepH: 0.4 }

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
/** Raumstation über der Erde (Mitte der Landedeck-Scheibe) */
export const ISS_POS = { x: -200, y: 2300, z: 900 }
export const ISS_WALK_R = 30
export const TARGETS: ReadonlyArray<Target> = [
  { id: 'mond1', name: 'Station Mond 1', planet: 'mond' },
  { id: 'mars1', name: 'Station Mars 1', planet: 'mars' },
  { id: 'venus1', name: 'Station Venus 1', planet: 'venus' },
  { id: 'jupiter1', name: 'Station Jupiter 1', planet: 'jupiter' },
].map((t) => {
  const p = PLANETS.find((q) => q.id === t.planet)!
  return { ...t, x: p.x, y: p.y + p.r + 2, z: p.z, padY: 0, walkR: PLANET_WALK_R }
}).concat([
  // Raumstation im Orbit über der Erde: von hier sieht man die Erde unter sich
  { id: 'iss', name: 'Raumstation Orbit 1', planet: 'orbit', x: ISS_POS.x, y: ISS_POS.y, z: ISS_POS.z, padY: 0, walkR: ISS_WALK_R },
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

/** --- Treppe --- */
const STEP_A = (Math.PI * 2 * 3) / 100
/** Winkel der Stufe i (Wendeltreppe, im Uhrzeigersinn nach oben) */
export const stairAngle = (i: number): number => i * STEP_A + Math.PI
export const stairPos = (i: number): { x: number; z: number; y: number } => {
  const a = stairAngle(i)
  return { x: TOWER.x + Math.sin(a) * TOWER.stairR, z: TOWER.z + Math.cos(a) * TOWER.stairR, y: (i + 1) * TOWER.stepH }
}
/** Steg vom Turm zur Kabine auf Höhe der Kabine (Mitte des Stegs, von x Turm bis Rakete) */
export const BRIDGE = { y: ROCKET.cabinY - 0.2, hw: 0.9 }

/** Höhe der begehbaren Teile der Startanlage bei (x,z) für einen Fuß auf Höhe y (sonst −Infinity). Rampe, Stufen, Steg, Turmplattform. */
export function spaceTop(x: number, z: number, y: number): number {
  return Math.max(padTop(x, z, y), shipTop(x, z, y))
}
function padTop(x: number, z: number, y: number): number {
  if (y > SPACE_Y - 100) { for (const t of TARGETS) if (Math.hypot(x - t.x, z - t.z) < (t.walkR ?? 17) && y >= t.y - 1.2) return t.y; return -Infinity }
  if (Math.abs(x - PAD.x) > PAD.r + 8 || Math.abs(z - PAD.z) > PAD.r + 8) return -Infinity
  let best = -Infinity
  // Betonrampe
  if (Math.hypot(x - PAD.x, z - PAD.z) < PAD.r) best = 0.5
  // Wendeltreppe: nächste Stufe (nur wenn man ungefähr auf ihrer Höhe ist)
  const dx = x - TOWER.x, dz = z - TOWER.z, r = Math.hypot(dx, dz)
  if (Math.abs(r - TOWER.stairR) < 1.1) {
    let a = Math.atan2(dx, dz) - Math.PI
    a = ((a % (Math.PI * 2)) + Math.PI * 2) % (Math.PI * 2)
    const turn = (Math.PI * 2 * 3)
    for (let k = 0; k < 4; k++) {
      const ang = a + k * Math.PI * 2
      if (ang > turn + 0.15) break
      const i = Math.round(ang / STEP_A)
      if (i < 0 || i >= TOWER.steps) continue
      const top = (i + 1) * TOWER.stepH + 0.5
      if (top <= y + 0.7) best = Math.max(best, top)
    }
  }
  // Plattform oben am Turm und Steg zur Kabine
  const topY = TOWER.steps * TOWER.stepH + 0.5
  if (Math.abs(dx) < 3 && Math.abs(dz) < 3 && topY <= y + 0.7 && topY < ROCKET.cabinY) best = Math.max(best, topY)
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
      const dx = x - t.x, dz = z - t.z, d = Math.hypot(dx, dz), lim = t.walkR - 1.5 - r
      if (d > lim && d < t.walkR + 12) return d > 1e-6 ? { nx: -dx / d, nz: -dz / d, depth: d - lim } : null
    }
    return null
  }
  if (Math.abs(x - PAD.x) > PAD.r + 8 || Math.abs(z - PAD.z) > PAD.r + 8) return null
  if (y < ROCKET.cabinY - 2) {
    const dx = x - ROCKET.x, dz = z - ROCKET.z, d = Math.hypot(dx, dz), lim = ROCKET.r + r
    if (d < lim) return d > 1e-6 ? { nx: dx / d, nz: dz / d, depth: lim - d } : { nx: 1, nz: 0, depth: lim }
    // Gittersäule des Turms (Mittelschaft), die Treppe läuft außen herum
    const tx = x - TOWER.x, tz = z - TOWER.z, td = Math.hypot(tx, tz), tl = 2.6 + r
    if (y < TOWER.steps * TOWER.stepH && td < tl) return td > 1e-6 ? { nx: tx / td, nz: tz / td, depth: tl - td } : { nx: 1, nz: 0, depth: tl }
  }
  return null
}
/** Ist die Figur nah genug an der Rakete (zum Einsteigen, nur oben im Cockpit-Steg)? */
export function nearCabin(x: number, y: number, z: number): boolean {
  return y > ROCKET.cabinY - 1.5 && Math.hypot(x - ROCKET.x, z - ROCKET.z) < 3.4
}
/** Ist die Figur am Fuß der Treppe (Hinweis für den Spieler)? */
export function nearPad(x: number, z: number): boolean { return Math.hypot(x - PAD.x, z - PAD.z) < PAD.r + 14 }

/** --- Raketenflug --- */
export const FLIGHT = { countdown: 5, liftoff: 9, cruise: 16, landing: 8 }
export const flightTotal = (): number => FLIGHT.countdown + FLIGHT.liftoff + FLIGHT.cruise + FLIGHT.landing
export interface RocketPose { x: number; y: number; z: number; /** Neigung (0 = senkrecht, π/2 = waagerecht) */ tilt: number; heading: number; phase: 'count' | 'lift' | 'cruise' | 'land' | 'done'; /** Triebwerksflamme 0–1 */ fire: number }
const sm = (t: number) => t * t * (3 - 2 * t)
const lerp = (a: number, b: number, t: number) => a + (b - a) * t
/** Pose der Rakete zur Flugzeit t (Sekunden seit Start des Countdowns): Senkrechtstart, Bogen zum Ziel, sanfte Landung auf der Plattform. */
export function rocketPose(t: number, tg: Target, from: { x: number; y: number; z: number } = { x: ROCKET.x, y: 0.6, z: ROCKET.z }): RocketPose {
  const F = FLIGHT
  const sx = from.x, sy = from.y, sz = from.z
  const climbY = sy < 100 ? 900 : 260
  const ang = Math.atan2(tg.x - sx, tg.z - sz) || 0
  if (t < F.countdown) return { x: sx, y: sy, z: sz, tilt: 0, heading: ang, phase: 'count', fire: t > F.countdown - 2 ? 0.4 : 0 }
  const t1 = t - F.countdown
  if (t1 < F.liftoff) {
    const k = t1 / F.liftoff, e = k ** 2.3
    // senkrecht hoch, am Ende leichte Neigung zum Ziel
    const tilt = sm(Math.max(0, (k - 0.6) / 0.4)) * 0.5
    return { x: sx + Math.sin(ang) * climbY * 0.08 * e, y: sy + e * climbY, z: sz + Math.cos(ang) * climbY * 0.08 * e, tilt, heading: ang, phase: 'lift', fire: 1 }
  }
  const lx = sx + Math.sin(ang) * climbY * 0.08, lz = sz + Math.cos(ang) * climbY * 0.08, ly = sy + climbY
  const t2 = t1 - F.liftoff
  // Anflugpunkt: hoch über der Station
  const ax = tg.x, az = tg.z, ay = tg.y + 260
  if (t2 < F.cruise) {
    const k = sm(t2 / F.cruise)
    const arch = Math.sin(k * Math.PI) * 400
    const tilt = 0.5 + 0.8 * Math.sin(k * Math.PI)
    return { x: lerp(lx, ax, k), y: lerp(ly, ay, k) + arch, z: lerp(lz, az, k), tilt, heading: ang, phase: 'cruise', fire: 1 }
  }
  const t3 = t2 - F.cruise
  if (t3 < F.landing) {
    const k = t3 / F.landing
    return { x: ax, y: lerp(ay, tg.y + tg.padY + 0.6, sm(k)), z: az, tilt: 0.5 * (1 - Math.min(1, k * 2.2)), heading: ang, phase: 'land', fire: 1 - k * 0.8 }
  }
  return { x: ax, y: tg.y + tg.padY + 0.6, z: az, tilt: 0, heading: ang, phase: 'done', fire: 0 }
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
    { name: 'Wolken-Probe', fact: 'Jupiter ist der größte Planet: Über 1300 Erden würden hineinpassen.' },
    { name: 'Sturm-Messpunkt', fact: 'Der Große Rote Fleck ist ein Sturm, der seit Jahrhunderten tobt.' },
    { name: 'Gas-Probe', fact: 'Jupiter besteht fast nur aus Wasserstoff und Helium.' },
    { name: 'Monde-Zähler', fact: 'Jupiter hat knapp 100 bekannte Monde, darunter Io, Europa, Ganymed und Kallisto.' },
    { name: 'Schwerkraft-Test', fact: 'Auf Jupiter wärst du etwa 2,5-mal so schwer wie auf der Erde.' },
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
  jupiter1: { g: 56, jumpH: 0.5 },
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
