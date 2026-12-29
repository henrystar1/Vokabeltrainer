import type { PoiKind, SpotKind } from './poi'

/** Einrichtungspläne der Läden, der Bank und des Juweliers (kanonisch: u quer, v Tiefe, Tür bei u = −W+10, v = −D). Aus demselben Plan entstehen Hindernisse, Bedienstellen, Beute und die Modelle (shopMesh.ts). */
export type FixKind = 'silv' | 'ware' | 'kuebel' | 'gondola' | 'fridge' | 'fruit' | 'checkout' | 'freezer' | 'carts' | 'treadmill' | 'spin' | 'bench' | 'rack' | 'dumbbells' | 'ring' | 'bag' | 'reception' | 'lockers' | 'gunwall' | 'glasscounter' | 'dummy' | 'crate' | 'vitrine' | 'showcase' | 'jewelcounter' | 'workbench' | 'repair' | 'accwall' | 'plant' | 'sofa' | 'teller' | 'boxes' | 'goldshelf' | 'trolley' | 'desk' | 'terminal' | 'steelrack' | 'press' | 'weldcell' | 'paintbooth' | 'shipping' | 'line' | 'slot' | 'roulette' | 'cardtable' | 'bar' | 'barwall' | 'kiosk' | 'cab' | 'hockey' | 'bunker' | 'neonwall' | 'markerwall' | 'barrier' | 'arch' | 'rail' | 'shoewall' | 'model' | 'cabin' | 'spiegel' | 'tisch'
/** Grundfläche (Breite, Tiefe) und Höhe; Vorderseite zeigt bei turn 0 zur Tür (−v) */
export const FIX: Record<FixKind, readonly [number, number, number]> = {
  silv: [7, 1.2, 2.4], ware: [7, 1.2, 2.2], kuebel: [0.95, 0.95, 0.7], gondola: [7, 1.2, 1.9], fridge: [2.4, 0.9, 2.3], fruit: [2.6, 1.6, 1.1], checkout: [1.5, 3.4, 1.1], freezer: [2.6, 1.3, 1], carts: [0.9, 3.4, 1.1],
  treadmill: [0.95, 2.1, 1.1], spin: [0.6, 1.4, 1.1], bench: [2.3, 2.1, 1.2], rack: [2.3, 1.7, 2.4], dumbbells: [3.4, 0.9, 1.2], ring: [7.4, 7.4, 1.2], bag: [0.6, 0.6, 2.2], reception: [4.4, 1.2, 1.2], lockers: [3.2, 0.6, 2.1],
  gunwall: [4.2, 0.5, 2.9], glasscounter: [3, 0.9, 1.05], dummy: [0.7, 0.7, 1.9], crate: [1.5, 1, 1], vitrine: [1.5, 0.9, 1.5], showcase: [2.6, 0.6, 2.3], jewelcounter: [5, 1, 1.05], workbench: [4.6, 0.9, 1], repair: [0.8, 1.9, 1.6], accwall: [4.4, 0.7, 2.6],
  plant: [0.8, 0.8, 1.4], sofa: [2.6, 1, 0.8], teller: [6, 1.3, 1.1], boxes: [6, 0.4, 3], goldshelf: [2.2, 0.8, 1], trolley: [1.7, 0.9, 1], desk: [2.2, 1.1, 0.8],
  terminal: [2, 1, 1.9], steelrack: [7, 1.4, 3.4], press: [4.4, 3.2, 5.6], weldcell: [5.4, 4, 3.2], paintbooth: [6, 5, 3.8], shipping: [4.4, 4.2, 1.2], line: [60, 4.2, 1],
  slot: [0.9, 0.9, 2], roulette: [3.6, 1.8, 1], cardtable: [2.8, 1.7, 0.95], bar: [9, 1.3, 1.15], barwall: [9, 0.6, 3], cab: [0.95, 1, 2], kiosk: [1.1, 0.5, 2.1], hockey: [2.4, 1.3, 0.9],
  bunker: [3, 1.6, 2], neonwall: [6, 0.6, 3.2], markerwall: [6, 0.7, 3], barrier: [6, 0.4, 1.1], arch: [7, 1, 5],
  rail: [2.6, 0.8, 1.7], shoewall: [5, 0.6, 2.9], model: [0.9, 0.9, 2], cabin: [1.6, 1.5, 2.5], spiegel: [1.4, 0.4, 2.4], tisch: [2.4, 1.3, 0.9],
}
export interface Fix { k: FixKind; u: number; v: number; /** Vierteldrehungen: 1 = schaut nach −u, −1 = nach +u, 2 = nach +v */ t: number; /** Variante */ n: number }
export type LootKind = 'diamant' | 'krone' | 'kette' | 'ring' | 'uhr' | 'gold' | 'geld'
export const LOOT_NAME: Record<LootKind, string> = { diamant: 'Diamant', krone: 'Krone', kette: 'Halskette', ring: 'Ring', uhr: 'Golduhr', gold: 'Goldbarren', geld: 'Geldbündel' }
/** `glass`: liegt unter Glas (erst einschlagen); y = Höhe über dem Boden */
export interface PlanLoot { u: number; v: number; y: number; kind: LootKind; glass: boolean }
export interface PlanSpot { u: number; v: number; r: number; kind: SpotKind; label: string; to?: string }
export interface Plan { fix: Fix[]; spots: PlanSpot[]; loot: PlanLoot[] }
/** Ladengröße (Breite, Tiefe, Höhe): eigener flacher Bau statt eines Wohnblocks */
export const SHOP_SIZE: Partial<Record<PoiKind, readonly [number, number, number]>> = { shop: [36, 28, 6.4], gym: [38, 32, 7], bikes: [42, 44, 10.8], weapons: [28, 23, 5.8], jewel: [31, 21, 5.8], cars: [56, 32, 7.2], factory: [72, 44, 9.5], casino: [56, 40, 8.5], arcade: [30, 28, 6.2], paintball: [70, 50, 9.5], clothes: [36, 28, 6.6] }

export function shopPlan(kind: PoiKind, W: number, D: number): Plan | null {
  const fix: Fix[] = [], spots: PlanSpot[] = [], loot: PlanLoot[] = []
  const f = (k: FixKind, u: number, v: number, t = 0, n = fix.length) => { fix.push({ k, u, v, t, n }) }
  const s = (u: number, v: number, r: number, k: SpotKind, label: string, to?: string) => { spots.push({ u, v, r, kind: k, label, ...(to ? { to } : {}) }) }
  if (kind === 'shop') {
    for (const u of [2, 6.4, 10.8]) f('checkout', u, -D + 5.6)
    s(4.2, -D + 8.4, 4.4, 'counter', 'Zur Kasse')
    for (const u of [-6.5, 2.5]) f('silv', u, -1); for (let i = 0; i < 3; i++) f('kuebel', -4.6 + i * 1.7, -5.4) // Silvester-Ecke, gezeichnet in silvesterSys.ts
    for (const [u, v] of [[-6.5, 2.8], [2.5, 2.8], [-6.5, 6.6]]) f('gondola', u, v); f('ware', 2.5, 6.6) // Aktionsregal mit den Sachen zum Kaufen, gezeichnet in einkauf.ts
    for (let u = -W + 2.4; u < W - 1.8; u += 2.5) f('fridge', u, D - 1.05)
    f('fruit', -W + 3, -2, -1); f('fruit', -W + 3, 1.4, -1); f('fruit', -W + 3, 4.8, -1)
    f('freezer', 10, 0.5, 1); f('freezer', 10, 4.2, 1); for (const v of [-3, -0.4, 2.2, 4.8, 7.4]) f('fridge', W - 1.05, v, 1)
    f('carts', -W + 2, -D + 4.4)
    f('kiosk', -W + 5.4, D - 5.4); s(-W + 5.4, D - 7.2, 2.4, 'hub', 'Shop und Boutique öffnen', '/boutique')
  } else if (kind === 'gym') {
    f('reception', -W + 17.6, -D + 6.6); f('kiosk', -W + 13.4, -D + 6.4); s(-W + 13.4, -D + 4.4, 2, 'hub', 'Duelle, Sprint und Rangliste', '/duell')
    for (let i = 0; i < 5; i++) { f('treadmill', 5 + i * 2.6, -D + 2.4); s(5 + i * 2.6, -D + 4.6, 1.5, 'machine', 'Laufband') }
    for (let i = 0; i < 5; i++) { f('spin', 5 + i * 2.6, -D + 7.6); s(5 + i * 2.6, -D + 9.4, 1.4, 'machine', 'Fahrrad') }
    for (const v of [-4, 0.6]) { f('rack', -W + 2.2, v, -1); s(-W + 5, v, 2.2, 'machine', 'Kniebeugen-Rack') }
    for (const u of [-9.5, -5, -0.5]) { f('bench', u, D - 7.4); s(u, D - 9.6, 2, 'machine', 'Hantelbank') }
    for (let i = 0; i < 4; i++) f('dumbbells', -11 + i * 3.7, D - 1.2)
    s(-5, D - 3.4, 3, 'machine', 'Hanteln')
    f('ring', W - 6, D - 7); f('bag', 6, 1.5); f('bag', 6, 5); s(4.4, 3.2, 2.4, 'machine', 'Boxsack')
    f('lockers', -W + 1.1, D - 3.4, -1); f('lockers', -W + 1.1, D - 6.8, -1); f('plant', -W + 1.6, -D + 1.8); f('sofa', -W + 2.6, -D + 6.4, -1)
  } else if (kind === 'weapons') {
    for (let i = 0; i < 5; i++) f('glasscounter', -7 + i * 3.02, D - 6)
    for (let i = 0; i < 6; i++) f('gunwall', -W + 2.8 + i * 4.45, D - 0.8)
    f('gunwall', -W + 0.85, 0.5, -1); f('gunwall', -W + 0.85, 5, -1); f('gunwall', W - 0.85, 5, 1)
    for (const v of [-8, -5.8, -3.6]) f('dummy', W - 1.6, v, 1)
    f('crate', W - 4, -D + 1.8); f('crate', W - 6, -D + 1.9); f('crate', W - 2.2, 0, 1); f('plant', -W + 1.4, -D + 1.5)
    s(-1, D - 8.4, 5, 'weapons', 'Waffenladen öffnen')
  } else if (kind === 'jewel') {
    const kinds: LootKind[] = ['diamant', 'kette', 'ring', 'uhr', 'krone', 'diamant', 'ring', 'kette']
    let i = 0
    for (const v of [-D + 7, -D + 11.6]) for (const u of [-9.6, -0.4, 4.2, 8.8]) { f('vitrine', u, v); loot.push({ u, v, y: 1.12, kind: kinds[i++], glass: true }) }
    for (const [u, t] of [[-W + 1, -1], [W - 1, 1]] as const) for (const v of [-1.4, 2.6]) { f('showcase', u, v, t); loot.push({ u: u - t * 0.1, v, y: 1.25, kind: v < 0 ? 'uhr' : 'kette', glass: true }) }
    f('jewelcounter', 1.5, D - 3.6); f('jewelcounter', 6.6, D - 3.6); f('sofa', -W + 3.2, D - 2.6); f('plant', -W + 1.4, -D + 1.6); f('plant', W - 1.4, -D + 1.6)
  } else if (kind === 'bikes') {
    f('reception', -W + 14.5, D - 6); f('workbench', W - 5.4, D - 1.2); f('workbench', W - 10.6, D - 1.2); f('repair', W - 5, D - 4.4); f('repair', W - 8.4, D - 4.4)
    for (const v of [-13, -8.4, -3.8, 0.8, 5.4]) f('accwall', W - 1, v, 1)
    f('plant', -W + 13, -D + 1.6)
    s(-W + 14.5, D - 8.2, 4.4, 'bikes', 'Fahrradlädle öffnen'); s(-W + 10, -D + 4, 2.8, 'testride', 'Probefahrt: Rad ausleihen')
  } else if (kind === 'cars') {
    f('reception', 10, D - 6); f('desk', 18, D - 6); f('desk', 23, D - 6); f('sofa', -4, D - 2.6); f('sofa', -8, D - 2.6); f('plant', -1, D - 2); f('plant', W - 1.6, D - 1.8); f('plant', W - 1.6, -D + 1.8); f('plant', -W + 1.6, D - 1.8)
    s(10, D - 8.6, 5, 'cars', 'Eigenes Auto abholen'); s(20.5, D - 8, 3.4, 'hub', 'Autos kaufen, Tuning und Rennen', '/autohaus')
  } else if (kind === 'factory') {
    // Reihenfolge der Bedienstellen = STATIONS in factory.ts
    f('terminal', -W + 16, -D + 7); s(-W + 16, -D + 5.2, 2.2, 'fab', 'Auftragspult')
    f('steelrack', -W + 1.3, 1, -1); f('steelrack', -W + 1.3, 8.6, -1); s(-W + 3.8, 1, 2.8, 'fab', 'Materiallager')
    f('press', -14, 2); s(-14, -1.4, 2.4, 'fab', 'Presse')
    f('weldcell', -2, 2); s(-2, -1.6, 2.4, 'fab', 'Schweißzelle')
    f('paintbooth', 11, 2); s(11, -1.9, 2.6, 'fab', 'Lackierkabine')
    f('shipping', 25, 2); s(25, -1.4, 2.6, 'fab', 'Versand')
    f('line', 2, D - 6); f('crate', W - 2, -D + 4, 1); f('crate', W - 2, -D + 7, 1); f('workbench', 14, -D + 3, 2); f('workbench', 20, -D + 3, 2); f('lockers', W - 1, -4, 1); f('plant', -W + 14, -D + 1.6)
  } else if (kind === 'casino') {
    // Spielsaal vorn: Automatenreihen, Roulette, Kartentische, Bar
    for (const v of [-9.5, -4.5]) for (let i = 0; i < 6; i++) { f('slot', -25.4 + i * 1.15, v); f('slot', -25.4 + i * 1.15, v + 0.95, 2) }
    f('roulette', -9, -12); f('roulette', -9, -5.4); for (const [u, v] of [[0, -12], [0, -5.4], [7, -12], [7, -5.4]]) f('cardtable', u, v)
    f('bar', 20, -3.4); f('barwall', 20, 2.2); f('sofa', 23, -D + 3); f('sofa', 18, -D + 3); f('plant', W - 1.6, -D + 1.8); f('plant', -W + 14, -D + 1.6); f('plant', 13.6, 1.6); f('plant', -15, 1.6); f('reception', -13, -D + 5.6); s(-13, -D + 3.8, 2.4, 'hub', 'Chips und alle Glücksspiele', '/gambling')
    // Tresorraum hinten rechts
    f('boxes', W - 1.1, 7.6, 1); f('boxes', W - 1.1, 14.4, 1); f('boxes', 13, D - 1.1)
    for (let i = 0; i < 4; i++) { f('goldshelf', 13 + i * 3.1, 9.6); loot.push({ u: 13 + i * 3.1, v: 9.4, y: 1.05, kind: 'gold', glass: false }) }
    for (const [u, v] of [[15, 14], [20.5, 14]]) { f('trolley', u, v); for (const o of [-0.5, 0, 0.5]) loot.push({ u: u + o, v, y: 0.98, kind: 'geld', glass: false }) }
    for (const [u, v] of [[12, 5.2], [16.4, 5.2], [20.8, 5.2], [25, 5.2]]) { f('vitrine', u, v); loot.push({ u, v, y: 1.12, kind: 'diamant', glass: true }) }
    for (const u of [19.8, 21.6]) loot.push({ u: u + 1.8, v: D - 1.6, y: 1.05, kind: 'gold', glass: false }); f('goldshelf', 22.5, D - 1.5)
  } else if (kind === 'arcade') {
    // Spielhalle: vier Reihen Automaten, je Reihe ein Bereich; Airhockey in der Mitte, Preis-Theke hinten
    for (let i = 0; i < 9; i++) { f('cab', -W + 1.1, -D + 4 + i * 1.7, -1); f('cab', W - 1.1, -D + 4 + i * 1.7, 1) }
    for (let i = 0; i < 6; i++) { f('cab', -7.4 + i * 1.05, 1); f('cab', -7.4 + i * 1.05, 2.05, 2); f('cab', 2.6 + i * 1.05, 1); f('cab', 2.6 + i * 1.05, 2.05, 2) }
    s(-W + 3, -D + 10.8, 3.4, 'hub', 'Arcade-Spiele spielen', '/spiele'); s(W - 3, -D + 10.8, 3.4, 'hub', 'Online-Spiele mit Freunden', '/mehrspieler'); s(-4.8, -0.9, 2.8, 'hub', 'Parkour spielen', '/parkour'); s(5.2, -0.9, 2.8, 'hub', 'Deathrun spielen', '/deathrun')
    f('hockey', 5, -8); f('hockey', 9, -8); f('reception', 0, D - 3); s(0, D - 5, 2.6, 'hub', 'Loot Drop öffnen', '/loot'); f('sofa', -7, D - 1.6, 2); f('sofa', 7, D - 1.6, 2); f('plant', -W + 1.2, D - 1.2); f('plant', W - 1.2, D - 1.2)
  } else if (kind === 'paintball') {
    // Halle: links Paintball (Rasen mit Luftkissen), rechts Lasertag (dunkle Neon-Gassen), vorne die Ausgabe der Leihgeräte
    f('reception', -W + 21, -D + 8); f('markerwall', -W + 1, -D + 9, -1, 0); f('markerwall', W - 1, -D + 9, 1, 1); f('lockers', -4, -D + 1.2, 2); f('lockers', 0, -D + 1.2, 2); f('sofa', 6, -D + 2, 2); f('sofa', 9.6, -D + 2, 2); f('plant', W - 1.6, -D + 1.8); f('plant', -W + 1.6, -D + 1.8)
    f('arch', -17, -4, 0, 0); f('arch', 17, -4, 0, 1); s(-17, -7, 4, 'hub', 'Paintball spielen', '/paintball'); s(17, -7, 4, 'hub', 'Lasertag spielen', '/lasertag')
    for (const u of [-31.5, -25, -9, -3.4]) f('barrier', u, -4, 0, 0); for (const u of [3.4, 9, 25, 31.5]) f('barrier', u, -4, 0, 1)
    for (const [u, v, t, n] of [[-28, 3, 0, 0], [-21, 7, 1, 1], [-13, 2.5, 0, 2], [-6, 7, 1, 0], [-28, 13, 1, 1], [-17, 14, 0, 2], [-7, 16, 0, 1], [-24, 20.5, 0, 0], [-12, 21, 1, 1]] as const) f('bunker', u, v, t, n)
    for (const [u, v, t, n] of [[9, 3, 0, 0], [24, 3, 0, 1], [31, 9, 1, 2], [18, 9, 1, 0], [7, 11, 1, 1], [25, 15, 0, 2], [13, 17, 0, 0], [29, 21, 0, 1], [6, 20, 1, 2]] as const) f('neonwall', u, v, t, n)
  } else if (kind === 'clothes') {
    // Klamottenladen: Schaufensterpuppen vorn, Kleiderständer in der Mitte, Schuhwand rechts, Umkleiden und Spiegel hinten
    for (let i = 0; i < 6; i++) f('model', -3 + i * 3.6, -D + 2.2, 0, i); for (const v of [-4.2, -0.6, 3]) for (const u of [-5.5, -1.8, 5.4, 9.1]) f('rail', u, v)
    f('tisch', 1.8, -2.4); f('tisch', 1.8, 1.4); f('shoewall', W - 0.8, -5, 1); f('shoewall', W - 0.8, 0.6, 1); f('shoewall', -W + 0.8, 2.6, -1); for (let i = 0; i < 4; i++) f('cabin', -9 + i * 1.9, D - 1.3); f('spiegel', 0.4, D - 0.9); f('spiegel', 2.2, D - 0.9); f('sofa', 1.3, D - 4.4, 2); f('reception', 10, D - 4); f('plant', W - 1.4, -D + 1.6); f('plant', -W + 1.4, D - 1.4)
    s(10, D - 6, 2.6, 'clothes', 'Klamotten aussuchen'); s(0.4, D - 2.6, 2.2, 'clothes', 'Klamotten aussuchen'); s(-6, D - 3, 2.6, 'clothes', 'Klamotten aussuchen')
  } else if (kind === 'bank') {
    for (let i = 0; i < 5; i++) f('teller', -12 + i * 6.05, -D + 11.6)
    for (const u of [-12, -5.95, 0.1]) s(u, -D + 9.4, 2.4, 'hub', 'Bankschalter: Aktien', '/boerse')
    for (const u of [-13, -7, -1]) f('desk', u, 8, 0); f('sofa', 4, -D + 3); f('sofa', 9, -D + 3); f('plant', 14, -D + 3); f('plant', W - 2, -D + 3); f('plant', -W + 14, -D + 2)
    // Tresorraum: Schließfachwände, vier Glasvitrinen, Goldregale, Geldwagen
    f('boxes', W - 1.3, 10.8, 1); f('boxes', W - 14.8, 10.8, -1)
    const G: Array<[number, number, LootKind]> = [[W - 11.6, 8.4, 'diamant'], [W - 11.6, 12.6, 'krone'], [W - 4.4, 8.4, 'kette'], [W - 4.4, 12.6, 'uhr']]
    for (const [u, v, k] of G) { f('vitrine', u, v); loot.push({ u, v, y: 1.12, kind: k, glass: true }) }
    for (let i = 0; i < 4; i++) { f('goldshelf', W - 12.6 + i * 3.1, D - 1.4); loot.push({ u: W - 12.6 + i * 3.1, v: D - 1.6, y: 1.05, kind: i % 2 ? 'gold' : 'geld', glass: false }) }
    f('trolley', W - 8, 10.6); for (const o of [-0.5, 0, 0.5]) loot.push({ u: W - 8 + o, v: 10.6, y: 0.98, kind: 'geld', glass: false })
  } else return null
  return { fix, spots, loot }
}
/** Tresorraum der Bank: Wände (mit Türöffnung) und Tür, kanonisch [u0, u1, v0, v1] */
export function vaultRoom(W: number, D: number): { walls: Array<[number, number, number, number]>; gate: [number, number, number, number]; h: number } {
  const u0 = W - 15.8, u1 = W - 0.5, v0 = D - 15, g0 = W - 10, g1 = W - 6
  return { walls: [[u0, g0, v0, v0 + 0.8], [g1, u1, v0, v0 + 0.8], [u0, u0 + 0.7, v0, D - 0.5], [u0, u1, D - 0.9, D - 0.55], [u1 - 0.35, u1, v0, D - 0.55]], gate: [g0, g1, v0, v0 + 0.8], h: 4.4 }
}
/** So viele Beutestücke braucht man, damit sich der Raub lohnt */
export const LOOT_MIN = { bank: 5, jewel: 4 } as const
/** Bohrzeit am Tresor (s) */
export const DRILL_S = 24
