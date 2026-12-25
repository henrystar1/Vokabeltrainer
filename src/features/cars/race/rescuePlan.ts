/** Grundrisse von Krankenhaus und Feuerwache (u quer −35…35, v Tiefe −19…19, Tür bei u = −25). Daraus entstehen Hindernisse (poi.ts) und Modelle (rescueMesh.ts). `f` = Stockwerk (Feuerwache: 1 = oben auf 5 m). */
export interface ResFix { k: string; u: number; v: number; w: number; d: number; h: number; f?: 1; /** nur Zierde */ deco?: true; n?: number }
const q = (k: string, u: number, v: number, w: number, d: number, h: number, o: Partial<ResFix> = {}): ResFix => ({ k, u, v, w, d, h, ...o })
/** Betten der Station: Kopf an der Rückwand */
export const BEDS: ReadonlyArray<readonly [number, number]> = Array.from({ length: 9 }, (_, i) => [-31.5 + i * 4.6, 16.6] as const)
export const HOSP_FIX: readonly ResFix[] = [
  q('theke', -10, -8.2, 11, 1.1, 1.1), q('rueckwand', -10, -4.8, 13, 0.4, 3.6), q('warte', -31.6, -10.6, 3, 0.7, 0.9), q('warte', -31.6, -7.4, 3, 0.7, 0.9), q('warte', -31.6, -4.2, 3, 0.7, 0.9), q('automat', -34, -1.2, 0.9, 1.1, 2.2), q('pflanze', -33.6, -17.4, 0.6, 0.6, 1.5), q('pflanze', -17.4, -17.4, 0.6, 0.6, 1.5), q('pflanze', -2.8, -5, 0.6, 0.6, 1.5),
  q('spinde', -2, -17.9, 10.8, 0.8, 2.3), q('regal', 14, -17.9, 9, 0.7, 2.4), q('labor', 14, -13.8, 7, 1.2, 1), q('rollstuhl', -14.6, -11.6, 0.8, 1, 1), q('trage', -20.6, -3.4, 0.9, 2.1, 1), q('trage', 6.4, -4, 0.9, 2.1, 1),
  ...BEDS.map(([u, v], i): ResFix => q('bett', u, v, 1.1, 2.3, 0.9, { n: i })), ...BEDS.slice(0, 8).map(([u], i): ResFix => q('vorhang', u + 2.3, 16.4, 0.06, 3.2, 2.4, { deco: true, n: i })),
  q('schwester', -13, 8, 6, 1.1, 1.05), q('schrank', 2.4, 8, 2.4, 0.7, 1.9),
  // Operationssaal und Röhre: Glaswände mit offener Tür nach vorn
  q('glas', 11, 9.5, 0.14, 17, 3.2), q('glas', 23, 9.5, 0.14, 17, 3.2), q('glas', 12.9, 1, 3.8, 0.14, 3.2), q('glas', 21.1, 1, 3.8, 0.14, 3.2), q('glas', 25, 1, 4, 0.14, 3.2), q('glas', 32.8, 1, 3.4, 0.14, 3.2),
  q('op', 17, 9.6, 1, 2.3, 1.1), q('wagen', 14, 8.6, 0.6, 1.1, 1.1), q('monitor', 19.9, 10.6, 0.7, 0.6, 1.8), q('schrank', 17, 18, 6, 0.7, 2.2), q('ct', 28.8, 12.4, 2.6, 1.2, 2.4), q('ctliege', 28.8, 9.4, 0.8, 3.4, 0.95), q('konsole', 32.4, 5, 2.6, 1, 1.1),
  ...[-18.5, 5.4, 26].flatMap((u): ResFix[] => [q('pfeiler', u, -11.6, 0.7, 0.7, 4.9), ...(u < 20 ? [q('pfeiler', u, 5.2, 0.7, 0.7, 4.9)] : [])]), q('regal', 30.6, -17.9, 7, 0.7, 2.4, { n: 1 }), q('tresen2', 30.4, -13.4, 7, 0.9, 1.1),
]
export const FIRE_FIX: readonly ResFix[] = [
  // Erdgeschoss: Einsatzkleidung, Atemschutzwerkstatt, Schlauchlager, Leitstelle, Rutschstange
  q('jacken', -15, -17.8, 16, 1.1, 2.3), q('theke', -10, -8.4, 7, 1.1, 1.1), q('werkbank', 27, -10.3, 12, 1.4, 1), q('flaschen', 27, -17.9, 13, 0.8, 2.1), q('schlauch', 27.5, 17.7, 12.5, 1, 2.6), q('haspel', 17.4, 17.4, 2.4, 1.2, 1.9), q('leitstelle', 6, 14, 9, 1.4, 1.2), q('karte', 6, 18.3, 9, 0.2, 3.4, { deco: true }), q('mast', -4.5, 0.5, 0.5, 0.5, 5, { deco: true }), q('spritze', 14, 0.5, 2.3, 5.4, 1.9), q('puppe', 24, 5, 0.7, 0.7, 1.9), q('hydrant', 21, 2, 0.6, 0.6, 1.1), q('hydrant', 21, -1, 0.6, 0.6, 1.1),
  q('hantel', -20, 14.6, 2.4, 1.8, 1.4), q('laufband', -25, 14.6, 1, 2.1, 1.3), q('laufband', -28, 14.6, 1, 2.1, 1.3), q('boxsack', -14.6, 14.6, 0.6, 0.6, 2.4), q('pfeiler', -18.5, -3, 0.7, 0.7, 4.8), q('pfeiler', 5, -3, 0.7, 0.7, 4.8), q('pfeiler', -18.5, 8, 0.7, 0.7, 4.8), q('pfeiler', 14, 9.5, 0.7, 0.7, 4.8), q('pflanze', -33.6, -17.6, 0.6, 0.6, 1.5), q('pflanze', -15.4, -8.2, 0.6, 0.6, 1.5),
  // Obergeschoss: Schlafsaal, Küche, Wohnzimmer, Tischkicker
  ...Array.from({ length: 6 }, (_, i): ResFix => q('stock', -28.2 + i * 5.5, 16, 1.6, 4.2, 2, { f: 1, n: i })), q('kueche', 25, 17.6, 17, 1.2, 2.4, { f: 1 }), q('insel', 25, 11, 6, 1.6, 1, { f: 1 }), q('couch', 25, -4, 5.4, 1.2, 1, { f: 1 }), q('couch', 30, -8, 1.2, 4, 1, { f: 1, n: 1 }), q('tv', 25, -17.9, 6, 0.6, 2.8, { f: 1 }), q('kicker', 11, -9, 1.3, 2.2, 1, { f: 1 }), q('tafel', 6, -1, 6.4, 1.7, 0.8, { f: 1 }), q('spinde', -10, -17.9, 14, 0.8, 2.3, { f: 1 }), q('pflanze', 33.6, 2, 0.6, 0.6, 1.5, { f: 1 }), q('pflanze', 16.6, -17, 0.6, 0.6, 1.5, { f: 1 }),
]
