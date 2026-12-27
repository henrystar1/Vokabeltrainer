/** Einrichtung für das Obergeschoss der Polizeiwache und beide Stockwerke der Kaserne (kanonisch wie in poi.ts: u quer, v Tiefe). Daraus entstehen Hindernisse (poi.ts) und Modelle (stockMesh.ts). */
export type StK = 'pult' | 'videowand' | 'kartentisch' | 'glas' | 'chef' | 'regal' | 'spind' | 'stockbett' | 'theke' | 'tafel' | 'couch' | 'automat' | 'pflanze' | 'hantel' | 'boxsack' | 'laufband' | 'funk' | 'kiste' | 'ziel' | 'fahne' | 'pfeiler' | 'gelaender' | 'stuhlreihe' | 'whiteboard' | 'schreibtisch' | 'uniform'
export interface StFix { k: StK; u: number; v: number; w: number; d: number; h: number; f?: number; n?: number; /** nach hinten gedreht */ r?: boolean }
const q = (k: StK, u: number, v: number, w: number, d: number, h: number, f = 0, n = 0, r = false): StFix => ({ k, u, v, w, d, h, ...(f ? { f } : {}), n, ...(r ? { r } : {}) })

/** Polizeiwache, 1. Stock: Lagezentrum mit Videowand, Chefbüro, Besprechung, Pausenraum, Kraftraum, SWAT-Bereitschaft */
export const POLICE_UP: readonly StFix[] = [
  q('gelaender', -31.4, -9.4, 0.12, 11, 1.05, 1),
  // Lagezentrum in der Mitte
  q('videowand', -2, 18, 20, 0.5, 3.6, 1), ...[-8.5, -4.2, 0.1, 4.4].flatMap((u, i) => [q('pult', u, 12.6, 3.4, 1.1, 1.3, 1, i), q('pult', u, 8.2, 3.4, 1.1, 1.3, 1, i + 1)]), q('kartentisch', -2, 2.6, 5, 2.6, 1, 1),
  // Chefbüro (vorn rechts, verglast)
  q('glas', 22, -9.5, 0.12, 12, 3, 1), q('glas', 30.6, -3.5, 7, 0.12, 3, 1), q('chef', 28.6, -12.4, 3.2, 1.5, 1.3, 1), q('regal', 33.8, -9, 0.7, 6, 2.6, 1), q('fahne', 33.4, -16.6, 0.4, 0.4, 2.6, 1), q('pflanze', 23.2, -17.4, 0.6, 0.6, 1.6, 1),
  // Besprechung vorn in der Mitte
  q('whiteboard', 8, -18.1, 7, 0.2, 2.6, 1), ...[-13, -10.6].map((v, i) => q('stuhlreihe', 8, v, 7, 0.6, 0.9, 1, i)),
  // Pausenraum vorn links
  q('theke', -14, -17.7, 10, 0.9, 2.4, 1), q('tafel', -14, -12, 5, 1.4, 0.8, 1), q('couch', -22.4, -13.8, 1.1, 4.2, 0.9, 1), q('automat', -23, -17.8, 1.1, 0.9, 2.1, 1), q('pflanze', -20.6, -17.8, 0.6, 0.6, 1.6, 1),
  // SWAT-Bereitschaft hinten rechts
  q('spind', 27.5, 17.9, 13, 0.8, 2.3, 1), q('uniform', 33.6, 8.5, 0.9, 7, 2.2, 1), q('kiste', 24, 8, 1.6, 1, 0.9, 1), q('kiste', 26, 8.2, 1.6, 1, 0.9, 1, 1), q('glas', 17.6, 12.5, 0.12, 12.4, 3, 1),
  // Kraftraum hinten links
  q('hantel', -28, 15.4, 2.4, 1.8, 1.4, 1), q('hantel', -24, 15.4, 2.4, 1.8, 1.4, 1), q('laufband', -31, 9, 1, 2.1, 1.3, 1), q('laufband', -28.6, 9, 1, 2.1, 1.3, 1), q('boxsack', -20.4, 14.6, 0.6, 0.6, 2.4, 1), q('glas', -17.4, 12.6, 0.12, 12.2, 3, 1),
  ...[[-17.4, -4], [-17.4, 5], [10.6, 5], [10.6, -4]].map(([u, v]) => q('pfeiler', u, v, 0.7, 0.7, 4.8, 1)),
]
/** Kaserne: unten Waffen und Lagebesprechung, Kantine, Funkraum; oben Stuben, Kraftraum und Büro des Kommandanten */
export const ARMY_FIX: readonly StFix[] = [
  q('kartentisch', -8, 0.6, 5, 2.6, 1), q('whiteboard', -8, -9.2, 5, 0.2, 2.6), q('stuhlreihe', -8, -5.4, 5.2, 0.6, 0.9), q('fahne', -11.6, -9, 0.4, 0.4, 2.6), q('fahne', -4.4, -9, 0.4, 0.4, 2.6, 0, 1),
  q('theke', 20.6, 2.6, 0.9, 6.4, 1.1, 0, 1), q('tafel', 14.6, 0.4, 5, 1.4, 0.8), q('tafel', 14.6, 4, 5, 1.4, 0.8, 0, 1), q('automat', 22.8, -2.8, 0.9, 1.1, 2.1),
  q('glas', 1, -6.2, 0.12, 6.4, 3), q('funk', 5.4, -8.9, 6.4, 1.2, 2.2), q('schreibtisch', 5.4, -5, 2.6, 1.1, 1.2), q('kiste', 9.8, -8.6, 1.6, 1, 0.9), q('kiste', 9.8, -7.2, 1.6, 1, 0.9, 0, 1),
  q('pfeiler', -1, 5, 0.6, 0.6, 4.8), q('pfeiler', 9.4, -2.6, 0.6, 0.6, 4.8),
  // oben
  q('gelaender', -20.4, -2.6, 0.12, 9.4, 1.05, 1), ...Array.from({ length: 6 }, (_, i) => q('stockbett', -16.6 + i * 3.4, 7.2, 1.5, 4, 1.9, 1, i)), ...Array.from({ length: 5 }, (_, i) => q('kiste', -14.9 + i * 3.4, 8.8, 0.9, 0.6, 0.6, 1, i)), q('spind', -10, -9.2, 12, 0.8, 2.2, 1),
  q('glas', 5.2, 0, 0.12, 10, 3, 1), q('hantel', 9, 7.6, 2.4, 1.8, 1.4, 1), q('hantel', 12.6, 7.6, 2.4, 1.8, 1.4, 1), q('laufband', 16.4, 8, 1, 2.1, 1.3, 1), q('laufband', 18.6, 8, 1, 2.1, 1.3, 1), q('boxsack', 21.4, 5.6, 0.6, 0.6, 2.4, 1), q('ziel', 22.9, 1.4, 0.3, 2.4, 2.4, 1),
  q('chef', 16, -6.2, 3.2, 1.5, 1.3, 1), q('regal', 22.9, -6.4, 0.7, 4.6, 2.6, 1), q('fahne', 19.4, -8.8, 0.4, 0.4, 2.6, 1), q('fahne', 12.6, -8.8, 0.4, 0.4, 2.6, 1, 1), q('uniform', 8, -9, 3.4, 0.9, 2.2, 1),
]
