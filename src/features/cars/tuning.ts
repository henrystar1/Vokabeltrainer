/** Tuning: vier Teile je Auto, Stufe 0–5. Gleiche Formeln wie im SQL (car_upgrade). */
export const UP_PARTS = ['motor', 'reifen', 'bremse', 'panzer'] as const
export type UpPart = (typeof UP_PARTS)[number]
export const UP_MAX = 5
export interface Up { motor: number; reifen: number; bremse: number; /** Karosserie: hält mehr aus */ panzer: number }
export const NO_UP: Up = { motor: 0, reifen: 0, bremse: 0, panzer: 0 }
export const UP_LABEL: Record<UpPart, { name: string; text: string }> = {
  motor: { name: 'Motor', text: '+4 % Höchstgeschwindigkeit, +8 % Beschleunigung je Stufe' },
  reifen: { name: 'Reifen', text: '+4 % Lenkung und Grip je Stufe' },
  bremse: { name: 'Bremsen', text: '+6 % Bremskraft je Stufe' },
  panzer: { name: 'Karosserie', text: '+15 % Haltbarkeit je Stufe: weniger Schaden bei Unfällen, Schüssen und Explosionen' },
}
/** Preis der nächsten Stufe in Coins: ein Zehntel des Autopreises (mindestens 500) mal (Stufe + 1). */
export const upPrice = (carPrice: number, level: number): number => Math.max(500, Math.round(carPrice / 10)) * (level + 1)
/** Faktoren auf die Fahrwerte. */
export const upFactors = (u: Up) => ({ top: 1 + 0.04 * u.motor, acc: 1 + 0.08 * u.motor, turn: 1 + 0.04 * u.reifen, brake: 1 + 0.06 * u.bremse })
/** Der Besitzer des Autohauses an der Villa fährt stabilere Autos */
export const HALT_BESITZER = 1.5
/** Anteil des Schadens, der am eigenen Auto ankommt (1 = alles) */
export const schadenAnteil = (u: Up | undefined, besitzer: boolean): number => 1 / ((1 + 0.15 * Math.max(0, Math.min(UP_MAX, u?.panzer ?? 0))) * (besitzer ? HALT_BESITZER : 1))
/** Aus dem kurzen Server-Format {m,r,b} (Online-Spielstand). */
export const upFromShort = (s?: { m?: number; r?: number; b?: number } | null): Up => ({ motor: s?.m ?? 0, reifen: s?.r ?? 0, bremse: s?.b ?? 0, panzer: 0 })
