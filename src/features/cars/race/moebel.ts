/** Möbel-Katalog für den Bau-Editor: Jedes Möbel besteht aus einfachen Quadern, in Bruchteilen von Breite (w), Tiefe (d) und Höhe (h).
 *  Teil = [Mitte x, Mitte z, Breite, Tiefe, y unten, y oben, Farbe?] – x/z in −0.5…0.5 bzw. 0…1; ohne Farbe = Hauptfarbe des Möbels.
 *  „Vorne“ ist +z (die Rückseite liegt bei −z). */
export type MPart = [number, number, number, number, number, number, string?]
export interface MoebelArt { name: string; gruppe: string; w: number; d: number; h: number; /** Standardhöhe über dem Boden (Spiegel, Tafel) */ y?: number; solid: boolean; main: string; parts: MPart[] }

const W = '#f8fafc', D = '#374151', WOOD = '#8b6b4a', M = '#cbd5e1', GL = 'glas', SCR = '#0f172a', GR = '#3f8f4a'
const legs = (x: number, z: number, sx: number, sz: number, y1: number, c?: string): MPart[] => [[-x, -z, sx, sz, 0, y1, c], [x, -z, sx, sz, 0, y1, c], [-x, z, sx, sz, 0, y1, c], [x, z, sx, sz, 0, y1, c]]

export const MOEBEL: Record<string, MoebelArt> = {
  bett: { name: 'Bett', gruppe: 'Schlafen', w: 1.6, d: 2.0, h: 0.9, solid: true, main: '#6d8fd1', parts: [[0, 0, 1, 1, 0.1, 0.4, WOOD], [0, 0.02, 0.94, 0.94, 0.4, 0.62, '#f1f5f9'], [0, 0.2, 0.96, 0.6, 0.62, 0.72], [0, -0.48, 1, 0.04, 0.1, 1, WOOD], [0, -0.36, 0.7, 0.18, 0.62, 0.78, '#ffffff']] },
  schrank: { name: 'Kleiderschrank', gruppe: 'Schlafen', w: 1.0, d: 0.55, h: 2.0, solid: true, main: '#a8845c', parts: [[0, 0, 1, 1, 0, 1], [-0.06, 0.5, 0.02, 0.02, 0.4, 0.6, D], [0.06, 0.5, 0.02, 0.02, 0.4, 0.6, D]] },
  kommode: { name: 'Kommode', gruppe: 'Schlafen', w: 1.0, d: 0.45, h: 0.85, solid: true, main: '#b08968', parts: [[0, 0, 1, 1, 0, 1], [0, 0, 1.02, 1.02, 0.96, 1, WOOD], [0, 0.5, 0.2, 0.02, 0.25, 0.3, D], [0, 0.5, 0.2, 0.02, 0.55, 0.6, D], [0, 0.5, 0.2, 0.02, 0.8, 0.85, D]] },
  sofa: { name: 'Sofa', gruppe: 'Wohnen', w: 2.0, d: 0.9, h: 0.85, solid: true, main: '#8b5e83', parts: [[0, 0, 1, 1, 0, 0.5], [0, -0.4, 1, 0.22, 0.5, 1], [-0.46, 0.05, 0.08, 0.9, 0.5, 0.78], [0.46, 0.05, 0.08, 0.9, 0.5, 0.78]] },
  sessel: { name: 'Sessel', gruppe: 'Wohnen', w: 0.9, d: 0.9, h: 0.85, solid: true, main: '#c2745a', parts: [[0, 0, 1, 1, 0, 0.5], [0, -0.4, 1, 0.22, 0.5, 1], [-0.44, 0.05, 0.12, 0.9, 0.5, 0.78], [0.44, 0.05, 0.12, 0.9, 0.5, 0.78]] },
  tisch: { name: 'Tisch', gruppe: 'Wohnen', w: 1.4, d: 0.8, h: 0.75, solid: true, main: '#b08968', parts: [[0, 0, 1, 1, 0.92, 1], ...legs(0.46, 0.42, 0.06, 0.1, 0.92, WOOD)] },
  stuhl: { name: 'Stuhl', gruppe: 'Wohnen', w: 0.45, d: 0.45, h: 0.9, solid: true, main: '#a8845c', parts: [[0, 0, 1, 1, 0.48, 0.55], [0, -0.46, 1, 0.08, 0.55, 1], ...legs(0.42, 0.42, 0.1, 0.1, 0.48)] },
  regal: { name: 'Regal', gruppe: 'Wohnen', w: 0.9, d: 0.35, h: 1.8, solid: true, main: '#a8845c', parts: [[0, -0.45, 1, 0.1, 0, 1], [-0.47, 0, 0.06, 1, 0, 1], [0.47, 0, 0.06, 1, 0, 1], ...[0, 0.25, 0.5, 0.75, 0.97].map((y): MPart => [0, 0, 1, 1, y, y + 0.03])] },
  tv: { name: 'Fernseher + Schrank', gruppe: 'Wohnen', w: 1.2, d: 0.4, h: 0.9, solid: true, main: '#6b4a2f', parts: [[0, 0, 1, 1, 0, 0.4], [0, 0, 0.9, 0.1, 0.45, 0.98, SCR], [0, 0, 0.1, 0.2, 0.4, 0.46, D]] },
  lampe: { name: 'Stehlampe', gruppe: 'Wohnen', w: 0.35, d: 0.35, h: 1.7, solid: true, main: '#fde68a', parts: [[0, 0, 0.6, 0.6, 0, 0.03, M], [0, 0, 0.06, 0.06, 0.03, 0.82, M], [0, 0, 1, 1, 0.82, 1]] },
  pflanze: { name: 'Zimmerpflanze', gruppe: 'Wohnen', w: 0.5, d: 0.5, h: 1.2, solid: true, main: GR, parts: [[0, 0, 0.7, 0.7, 0, 0.3, '#b45309'], [0, 0, 0.95, 0.95, 0.3, 1]] },
  teppich: { name: 'Teppich', gruppe: 'Wohnen', w: 2.0, d: 3.0, h: 0.03, solid: false, main: '#b91c1c', parts: [[0, 0, 1, 1, 0, 1]] },
  herd: { name: 'Herd', gruppe: 'Küche', w: 0.6, d: 0.6, h: 0.9, solid: true, main: W, parts: [[0, 0, 1, 1, 0, 0.96], [0, 0, 1, 1, 0.96, 1, D], ...([[-0.25, -0.25], [0.25, -0.25], [-0.25, 0.25], [0.25, 0.25]] as Array<[number, number]>).map(([x, z]): MPart => [x, z, 0.3, 0.3, 1, 1.02, SCR]), [0, 0.5, 0.85, 0.02, 0.15, 0.6, D]] },
  kuehlschrank: { name: 'Kühlschrank', gruppe: 'Küche', w: 0.7, d: 0.7, h: 1.8, solid: true, main: '#e5e7eb', parts: [[0, 0, 1, 1, 0, 1], [0, 0.5, 0.98, 0.02, 0.64, 0.66, D], [0.4, 0.5, 0.05, 0.04, 0.7, 0.9, M], [0.4, 0.5, 0.05, 0.04, 0.2, 0.5, M]] },
  spuele: { name: 'Spüle', gruppe: 'Küche', w: 1.2, d: 0.6, h: 0.9, solid: true, main: '#d6d3d1', parts: [[0, 0, 1, 1, 0, 0.93], [0, 0, 1, 1, 0.93, 1, '#9ca3af'], [-0.15, 0, 0.4, 0.6, 0.97, 1.01, '#6b7280'], [0.2, -0.35, 0.04, 0.06, 1, 1.3, M]] },
  kuechenblock: { name: 'Küchenzeile', gruppe: 'Küche', w: 2.4, d: 0.6, h: 0.9, solid: true, main: '#e7e5e4', parts: [[0, 0, 1, 1, 0, 0.93], [0, 0, 1.01, 1.01, 0.93, 1, '#78716c'], [-0.3, 0.5, 0.01, 0.01, 0, 0.9, D], [0.1, 0.5, 0.01, 0.01, 0, 0.9, D]] },
  waschmaschine: { name: 'Waschmaschine', gruppe: 'Bad', w: 0.6, d: 0.6, h: 0.85, solid: true, main: W, parts: [[0, 0, 1, 1, 0, 1], [0, 0.5, 0.6, 0.02, 0.2, 0.75, '#9ca3af'], [0, 0.5, 0.4, 0.03, 0.3, 0.65, SCR]] },
  wc: { name: 'WC', gruppe: 'Bad', w: 0.4, d: 0.7, h: 0.8, solid: true, main: W, parts: [[0, -0.4, 1, 0.2, 0.4, 1], [0, 0.05, 0.8, 0.5, 0, 0.45], [0, 0.1, 1, 0.75, 0.4, 0.5], [0, 0.1, 0.9, 0.65, 0.5, 0.54, '#e5e7eb']] },
  waschbecken: { name: 'Waschbecken', gruppe: 'Bad', w: 0.6, d: 0.45, h: 0.85, solid: true, main: W, parts: [[0, -0.1, 0.25, 0.3, 0, 0.7], [0, 0, 1, 1, 0.7, 0.95], [0, -0.3, 0.08, 0.1, 0.95, 1.1, M]] },
  dusche: { name: 'Dusche', gruppe: 'Bad', w: 0.9, d: 0.9, h: 2.0, solid: false, main: W, parts: [[0, 0, 1, 1, 0, 0.04], [0.48, 0, 0.03, 1, 0, 1, GL], [0, 0.48, 1, 0.03, 0, 1, GL], [-0.45, -0.45, 0.05, 0.05, 0.1, 1, M], [-0.35, -0.38, 0.2, 0.2, 0.92, 0.96, M]] },
  badewanne: { name: 'Badewanne', gruppe: 'Bad', w: 1.7, d: 0.75, h: 0.6, solid: true, main: W, parts: [[0, 0, 1, 1, 0, 1], [0, 0, 0.9, 0.82, 0.88, 1.01, '#7dd3fc'], [0.45, -0.4, 0.04, 0.08, 1, 1.5, M]] },
  spiegel: { name: 'Spiegel', gruppe: 'Bad', w: 0.8, d: 0.05, h: 0.9, y: 1.1, solid: false, main: M, parts: [[0, 0, 1, 1, 0, 1], [0, 0.2, 0.9, 0.7, 0.05, 0.95, '#bfdbfe']] },
  schreibtisch: { name: 'Schreibtisch', gruppe: 'Schule/Büro', w: 1.4, d: 0.7, h: 0.75, solid: true, main: '#b08968', parts: [[0, 0, 1, 1, 0.9, 1], [-0.46, 0, 0.06, 0.9, 0, 0.9, WOOD], [0.46, 0, 0.06, 0.9, 0, 0.9, WOOD]] },
  schulbank: { name: 'Schulbank', gruppe: 'Schule/Büro', w: 1.2, d: 0.6, h: 0.76, solid: true, main: '#d9c9a3', parts: [[0, 0, 1, 1, 0.92, 1], ...legs(0.46, 0.4, 0.05, 0.08, 0.92, M)] },
  tafel: { name: 'Tafel', gruppe: 'Schule/Büro', w: 3.0, d: 0.1, h: 1.2, y: 0.9, solid: false, main: '#6b4a2f', parts: [[0, 0, 1, 1, 0, 1], [0, 0.5, 0.96, 0.2, 0.05, 0.95, '#1f4d3a']] },
  spind: { name: 'Spind', gruppe: 'Schule/Büro', w: 0.4, d: 0.5, h: 1.8, solid: true, main: '#64748b', parts: [[0, 0, 1, 1, 0, 1], [0, 0.5, 0.7, 0.02, 0.8, 0.84, D], [0, 0.5, 0.7, 0.02, 0.86, 0.9, D]] },
  bank: { name: 'Bank', gruppe: 'Schule/Büro', w: 1.6, d: 0.45, h: 0.85, solid: true, main: '#a8845c', parts: [[0, 0, 1, 1, 0.45, 0.55], [0, -0.45, 1, 0.1, 0.55, 1], ...legs(0.45, 0.4, 0.06, 0.1, 0.45, M)] },
  papierkorb: { name: 'Papierkorb', gruppe: 'Schule/Büro', w: 0.35, d: 0.35, h: 0.6, solid: true, main: '#475569', parts: [[0, 0, 1, 1, 0, 1], [0, 0, 0.8, 0.8, 0.98, 1.02, '#1e293b']] },
}
export const MOEBEL_KEYS = Object.keys(MOEBEL)
