/** Grundriss der Polizeiwache (kanonisch wie in poi.ts: u quer −35…35, v Tiefe −19…19, Tür bei u = −25). Daraus entstehen Hindernisse und Modelle (policeMesh.ts). */
export type FixPol = 'desk' | 'empfang' | 'wand' | 'bank' | 'glasraum' | 'zelle' | 'kammer' | 'asservaten' | 'schluessel' | 'spinde' | 'karte' | 'fahndung' | 'automat' | 'pflanze' | 'saeule' | 'pfeiler' | 'besprechung'
export interface Fix2 { k: FixPol; u: number; v: number; w?: number; d?: number; back?: boolean }
const PI = Math.PI
export const POLICE_FIX: readonly Fix2[] = [
  { k: 'empfang', u: -6, v: -7.3, w: 11 }, { k: 'wand', u: -6, v: -3.6, w: 14 }, { k: 'bank', u: -27.6, v: -7.4 }, { k: 'bank', u: -27.6, v: -4.6 }, { k: 'saeule', u: 3.6, v: -10 }, { k: 'pflanze', u: -29.4, v: -17.6 }, { k: 'pflanze', u: -15.4, v: -17.4 }, { k: 'pflanze', u: 2.4, v: -3.6 }, { k: 'automat', u: -33.6, v: -1.2 },
  { k: 'desk', u: -10, v: 0.8 }, { k: 'desk', u: -5.6, v: 0.8 }, { k: 'desk', u: -1.2, v: 0.8 }, { k: 'desk', u: -10, v: 5.2 }, { k: 'desk', u: -5.6, v: 5.2 }, { k: 'desk', u: -1.2, v: 5.2 },
  { k: 'glasraum', u: 14, v: -5, w: 7, d: 6 }, { k: 'karte', u: 13, v: 18.2 }, { k: 'fahndung', u: -14, v: -18.2 }, { k: 'fahndung', u: -6, v: -18.2 },
  { k: 'zelle', u: -29, v: 15 }, { k: 'zelle', u: -20, v: 15 }, { k: 'zelle', u: -11, v: 15 }, { k: 'asservaten', u: 0.3, v: 17.7, w: 5.4 }, { k: 'kammer', u: 28.2, v: 12.2, w: 10.5, d: 10.5 }, { k: 'schluessel', u: -33.8, v: 6.5 }, { k: 'besprechung', u: 28, v: -4.5 }, ...[-17, 6.4, 20.6].flatMap((u): Fix2[] => [{ k: 'pfeiler', u, v: -12.6 }, { k: 'pfeiler', u, v: 9.4 }]), { k: 'pflanze', u: 33.4, v: 3.4 }, { k: 'pflanze', u: -33.4, v: 1.4 }, { k: 'automat', u: -33.6, v: -2.6 }, { k: 'spinde', u: 27, v: -17.9, w: 14.4 },
]
/** Grundfläche (Breite, Tiefe, Höhe) der festen Teile */
export function polSize(f: Fix2): readonly [number, number, number] | null {
  switch (f.k) { case 'desk': return [2.3, 1.1, 1.3]; case 'empfang': return [f.w!, 1.1, 1.15]; case 'wand': return [f.w!, 0.4, 3.7]; case 'bank': return [3, 0.6, 1]; case 'asservaten': return [f.w!, 0.8, 2.7]; case 'kammer': return [f.w!, f.d!, 3.2]; case 'schluessel': return [0.9, 4.6, 1.8]; case 'spinde': return [f.w!, 0.8, 2.3]; case 'automat': return [1.1, 0.9, 2.2]; case 'pfeiler': return [0.8, 0.8, 4.9]; case 'besprechung': return [4.6, 3.6, 0.5]; case 'pflanze': return [0.6, 0.6, 1.4]; case 'saeule': return [1.1, 0.5, 2.1]; default: return null }
}
/** Höhe der Decke; Schilder [Text, Breite, Höhe, u, y, v, Drehung]; Beamte [u, v, Blick, Aussehen] */
export const POL: { ceil: number; door: number; signs: ReadonlyArray<readonly [string, number, number, number, number, number, number]>; staff: ReadonlyArray<readonly [number, number, number, number]> } = {
  ceil: 4.9, door: -25,
  signs: [['POLIZEI', 7.4, 1.35, -2.4, 2.35, -3.79, PI], ['EMPFANG', 2.6, 0.5, -6, 0.62, -7.8, PI], ['ZELLEN', 3.4, 0.7, -17, 3.7, 18.3, PI], ['ASSERVATEN', 3.4, 0.55, 0.3, 3.4, 18.3, PI], ['WAFFENKAMMER', 4.4, 0.55, 28.2, 3.62, 6.92, PI], ['SWAT-SCHLÜSSEL', 3.4, 0.5, -34.3, 3.5, 6.5, PI / 2], ['UMKLEIDE', 3.6, 0.6, 27, 3.3, -18.3, 0], ['VERHÖRRAUM', 3, 0.42, 14.6, 3.35, -8.12, PI], ['GESUCHT', 3, 0.5, -10, 3.7, -18.3, 0], ['BESPRECHUNG', 3.6, 0.5, 34.3, 3.9, -4.5, -PI / 2], ['EINSATZZENTRALE', 5, 0.6, 13, 4.3, 18.1, PI]],
  staff: [[-8.7, -6.1, PI, 4], [-3.4, -6.1, PI, 17], [-5.6, 2.5, PI, 23], [14, -3.5, PI, 8], [20, 2, -PI / 2, 12]],
}
