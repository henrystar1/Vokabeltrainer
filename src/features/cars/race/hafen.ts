/** Der Hafen als Ganzes: Zonen, Gebäude, Gleis, Tanklager, Autoverladung, Fischerhafen, Mole. Reine Daten (ohne Importe, port.ts baut darauf auf).
 *  Von Süden nach Norden: Militärhafen (meer.ts) · Terminal Süd · Autoverladung und Schüttgut · Terminal Mitte · Hafenamt und Tanklager · Terminal Nord · Fischerhafen mit Jetski-Verleih */
export interface HFest { x0: number; x1: number; z0: number; z1: number; h: number }
const mitte = (x: number, z: number, w: number, d: number, h: number): HFest => ({ x0: x - w / 2, x1: x + w / 2, z0: z - d / 2, z1: z + d / 2, h })
export const AMT = { x: 757, z: 208, w: 26, d: 16, h: 19 }
export const TANKS: ReadonlyArray<{ x: number; z: number; r: number; h: number }> = [{ x: 748, z: 262, r: 8.4, h: 12 }, { x: 769, z: 262, r: 8.4, h: 12 }, { x: 748, z: 284, r: 8.4, h: 12 }, { x: 769, z: 284, r: 8.4, h: 12 }, { x: 748, z: 305, r: 6.4, h: 9 }, { x: 767, z: 305, r: 6.4, h: 9 }]
export const TANKWALL = { x0: 736.5, x1: 781, z0: 250.5, z1: 315 }
/** Neuwagen warten auf das Autoschiff */
export const AUTOPLATZ = { x0: 738, x1: 781, z0: -252, z1: -178 }
export const SILOS: ReadonlyArray<{ x: number; z: number; r: number; h: number }> = [0, 1, 2, 3].flatMap((i) => [{ x: 744 + i * 8.6, z: -152, r: 4, h: 22 }, { x: 744 + i * 8.6, z: -143.4, r: 4, h: 22 }])
export const HALDE = { x: 758, z: -116, w: 34, d: 24, h: 11 }
/** Gleis am Stadtrand mit abgestellten Güterwagen; an den Lkw-Gassen unterbrochen */
export const GLEIS = { x: 734.6, z0: -520, z1: 596 }
export const ZUEGE: ReadonlyArray<{ z0: number; n: number; lok: boolean }> = [{ z0: 196, n: 9, lok: true }, { z0: -254, n: 9, lok: false }]
export const WAGEN_L = 15.6
export const MASTEN: ReadonlyArray<{ x: number; z: number }> = Array.from({ length: 11 }, (_, i) => ({ x: 783.2, z: -510 + i * 108 }))
/** zusätzliche Containerbrücken mit hochgeklapptem Ausleger: Mitte längs */
export const BRUECKEN_Z: ReadonlyArray<number> = [440, 0, -440].flatMap((z) => [z + 50, z - 62])
/** Portalkräne über den Containerblöcken */
export const PORTALE: ReadonlyArray<{ x: number; z: number }> = [440, 0, -440].flatMap((z, i) => [{ x: 748, z: z - 43 + [8, -14, 20][i] }, { x: 771.5, z: z + 43 + [-10, 16, 2][i] }])
export const PORTAL_W = 21.6
/** Fischerhafen: Halle, Verleih, Stege ins Wasser */
export const FISCH = { halle: { x: 752, z: 664, w: 28, d: 22, h: 8 }, verleih: { x: 822, z: 625 }, stege: [{ x0: 829, x1: 872, z0: 634.6, z1: 637.4 }, { x0: 829, x1: 866, z0: 659.6, z1: 662.4 }] as ReadonlyArray<{ x0: number; x1: number; z0: number; z1: number }> }
/** Mole aus Felsblöcken, am Ende der Leuchtturm */
export const MOLE: ReadonlyArray<readonly [number, number]> = [[838, 694], [900, 697], [950, 688], [985, 664], [1000, 632]]
export const TURM = { x: 1000, z: 632, r: 3.2 }
export const molenAbstand = (x: number, z: number): { d: number; nx: number; nz: number } => {
  let b = 1e9, nx = 0, nz = 0; for (let i = 1; i < MOLE.length; i++) { const [ax, az] = MOLE[i - 1], [bx, bz] = MOLE[i], ex = bx - ax, ez = bz - az, t = Math.max(0, Math.min(1, ((x - ax) * ex + (z - az) * ez) / (ex * ex + ez * ez))), dx = x - ax - ex * t, dz = z - az - ez * t, d = Math.hypot(dx, dz); if (d < b) { b = d; nx = dx / (d || 1); nz = dz / (d || 1) } }
  return { d: b, nx, nz }
}
const MOLE_W = 4.2
/** begehbar: Molenkrone und Stege */
export const hafenTop = (x: number, z: number, y: number): number => { if (x < 828 || x > 1010 || z < 620 || z > 710) return -Infinity; if (y > -0.9 && FISCH.stege.some((s) => x > s.x0 && x < s.x1 && z > s.z0 && z < s.z1)) return 0.32; return y > -0.9 && molenAbstand(x, z).d < MOLE_W - 1.2 ? 1.25 : -Infinity }
/** Boote und Schwimmer prallen an der Mole und an den Stegen ab */
export function hafenStoss(x: number, z: number, r: number): { nx: number; nz: number; depth: number } | null {
  if (x < 828 || x > 1012 || z < 615 || z > 712) return null
  const m = molenAbstand(x, z); if (m.d < MOLE_W + r) return { nx: m.nx, nz: m.nz, depth: MOLE_W + r - m.d }
  for (const s of FISCH.stege) { const a = x - s.x0 + r, b = s.x1 + r - x, c = z - s.z0 + r, e = s.z1 + r - z; if (a <= 0 || b <= 0 || c <= 0 || e <= 0) continue; const k = Math.min(b, c, e); return k === b ? { nx: 1, nz: 0, depth: b } : k === c ? { nx: 0, nz: -1, depth: c } : { nx: 0, nz: 1, depth: e } }
  return null
}
/** Liegeplätze der Jetskis und Kutter */
export const JETSKIS: ReadonlyArray<{ x: number; z: number; h: number; color: string }> = [{ x: 847, color: '#facc15' }, { x: 851.5, color: '#ef4444' }, { x: 856, color: '#22d3ee' }, { x: 860.5, color: '#a3e635' }].map((q) => ({ ...q, z: 631.6, h: Math.PI }))
/** Zollhof zwischen Hafenamt und Tanklager: Container zum Aufbrechen, zwei abgestellte Lkw, Kalle kauft die Ware */
export const ZOLLHOF = { x: 751, z: 233, kisten: [742, 746.6, 751.2].map((x) => ({ x, z: 239 })), lkw: [{ x: 773, z: 222.5, h: Math.PI / 2 }, { x: 773, z: 228.5, h: Math.PI / 2 }], kalle: { x: 739.6, z: 226, h: 0.6 } }
export const HAFEN_FEST: ReadonlyArray<HFest> = [
  ...ZOLLHOF.kisten.map((q) => ({ x0: q.x - 1.4, x1: q.x + 1.4, z0: q.z - 6, z1: q.z + 6, h: 2.8 })),
  mitte(AMT.x, AMT.z, AMT.w, AMT.d, AMT.h), ...TANKS.map((t) => mitte(t.x, t.z, t.r * 1.8, t.r * 1.8, t.h)),
  // Schutzwall ums Tanklager, Durchgang zur Kaiseite
  { x0: TANKWALL.x0, x1: TANKWALL.x1, z0: TANKWALL.z0 - 0.3, z1: TANKWALL.z0 + 0.3, h: 1.3 }, { x0: TANKWALL.x0, x1: TANKWALL.x1, z0: TANKWALL.z1 - 0.3, z1: TANKWALL.z1 + 0.3, h: 1.3 }, { x0: TANKWALL.x0 - 0.3, x1: TANKWALL.x0 + 0.3, z0: TANKWALL.z0, z1: TANKWALL.z1, h: 1.3 }, { x0: TANKWALL.x1 - 0.3, x1: TANKWALL.x1 + 0.3, z0: TANKWALL.z0, z1: 270, h: 1.3 }, { x0: TANKWALL.x1 - 0.3, x1: TANKWALL.x1 + 0.3, z0: 277, z1: TANKWALL.z1, h: 1.3 },
  ...SILOS.map((t) => mitte(t.x, t.z, t.r * 1.8, t.r * 1.8, t.h)), mitte(HALDE.x, HALDE.z, HALDE.w, HALDE.d, HALDE.h),
  ...ZUEGE.map((q) => ({ x0: GLEIS.x - 1.4, x1: GLEIS.x + 1.4, z0: q.z0, z1: q.z0 + (q.n + (q.lok ? 1 : 0)) * WAGEN_L, h: 4.1 })), ...MASTEN.map((q) => mitte(q.x, q.z, 1.1, 1.1, 30)),
  ...PORTALE.flatMap((q) => [-1, 1].flatMap((s) => [-3.6, 3.6].map((dz) => mitte(q.x + (s * PORTAL_W) / 2, q.z + dz, 0.9, 1.1, 18)))),
  ...BRUECKEN_Z.flatMap((z) => [-9, 9].flatMap((dz) => [820, 826].map((x) => mitte(x, z + dz, 1.3, 1.3, 40)))),
  mitte(FISCH.halle.x, FISCH.halle.z, FISCH.halle.w, FISCH.halle.d, FISCH.halle.h), mitte(FISCH.verleih.x, FISCH.verleih.z, 5, 4, 3.2),
  // je zwei Reihen Neuwagen Stoßstange an Stoßstange
  ...[0, 1, 2, 3].map((i) => ({ x0: AUTOPLATZ.x0 + 1, x1: AUTOPLATZ.x1 - 1, z0: AUTOPLATZ.z0 + 3 + i * 18.5, z1: AUTOPLATZ.z0 + 13 + i * 18.5, h: 1.5 })),
]
