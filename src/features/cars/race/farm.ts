import { codeOff } from './customData'
/** Martinshof: Bauernhof im Außenbereich (östlich der Hauptstraße, vor dem rechten Berg). Daten + Kollision; das Aussehen steht in farmMesh.ts. */
export const FARM_NAME = 'Martinshof'
export interface FRect { x0: number; x1: number; z0: number; z1: number }
const rc = (cx: number, cz: number, w: number, d: number): FRect => ({ x0: cx - w / 2, x1: cx + w / 2, z0: cz - d / 2, z1: cz + d / 2 })

export const FARM = {
  /** Mitte des Hofes */
  x: 170, z: 880,
  /** Gelände des Hofes (Gras/Hofplatz) */
  area: { x0: 96, x1: 330, z0: 800, z1: 950 } as FRect,
  /** Weide mit Zaun */
  pen: { x0: 124, x1: 204, z0: 868, z1: 928 } as FRect,
  /** Lücke im Zaun (Tor) an der Westseite: z-Bereich */
  gate: { z0: 892, z1: 902 },
  /** zweites Tor an der Ostseite (zum Acker) */
  gate2: { z0: 892, z1: 902 },
  /** Scheunentor an der Südseite: x-Bereich; die Scheune kann man betreten */
  tor: { x0: 128, x1: 136 },
  /** Hühnerstall, Hundehütte, Windrad, Brunnen */
  coop: rc(194, 857, 5, 3.2), hut: rc(200, 846, 1.7, 2), windrad: { x: 106, z: 926 }, brunnen: { x: 160, z: 852 },
  /** Bauer Martin steht vor dem Wohnhaus */
  bauer: { x: 209, z: 845.5, h: 0.4 },
  barn: rc(132, 832, 30, 18),
  house: rc(214, 836, 18, 12),
  silo: rc(104, 846, 8, 8),
  field: { x0: 224, x1: 322, z0: 858, z1: 940 } as FRect,
  /** Schild-Bogen an der Zufahrt */
  arch: { x: 100, z: 897 },
}

/** Einrichtung der Scheune: Strohstapel links, Boxen rechts */
export const BARN_INNEN: ReadonlyArray<FRect> = [rc(120.4, 828, 5, 8), rc(143.4, 826.5, 0.25, 6), rc(139.4, 826.5, 0.25, 6)]
/** Feste Rechtecke: Gebäude und Zaun (mit Tor-Lücke). */
export const FARM_SOLIDS: ReadonlyArray<FRect> = (() => {
  const p = FARM.pen, g = FARM.gate, g2 = FARM.gate2, t = 0.3, b = FARM.barn, q = FARM.tor, w = 0.35
  return [
    // Scheune: Wände mit offenem Tor
    { x0: b.x0, x1: b.x1, z0: b.z0, z1: b.z0 + w }, { x0: b.x0, x1: b.x0 + w, z0: b.z0, z1: b.z1 }, { x0: b.x1 - w, x1: b.x1, z0: b.z0, z1: b.z1 },
    { x0: b.x0, x1: q.x0, z0: b.z1 - w, z1: b.z1 }, { x0: q.x1, x1: b.x1, z0: b.z1 - w, z1: b.z1 }, ...BARN_INNEN,
    FARM.house, FARM.silo, FARM.coop, FARM.hut, rc(FARM.windrad.x, FARM.windrad.z, 2.4, 2.4), rc(FARM.brunnen.x, FARM.brunnen.z, 2.4, 2.4),
    { x0: p.x0 - t, x1: p.x1 + t, z0: p.z0 - t, z1: p.z0 + t },
    { x0: p.x0 - t, x1: p.x1 + t, z0: p.z1 - t, z1: p.z1 + t },
    { x0: p.x1 - t, x1: p.x1 + t, z0: p.z0, z1: g2.z0 },
    { x0: p.x1 - t, x1: p.x1 + t, z0: g2.z1, z1: p.z1 },
    { x0: p.x0 - t, x1: p.x0 + t, z0: p.z0, z1: g.z0 },
    { x0: p.x0 - t, x1: p.x0 + t, z0: g.z1, z1: p.z1 },
  ]
})()

/** Liegt (x,z) auf dem Hofgelände (+ Rand m)? Wald, Bäume usw. halten sich fern. */
export function farmClear(x: number, z: number, m = 0): boolean {
  const a = FARM.area
  return x > a.x0 - m && x < a.x1 + m && z > a.z0 - m && z < a.z1 + m
}

/** Kollision zu Fuß/mit Fahrzeug: Richtung weg vom Rechteck und Eindringtiefe (Kreis r gegen die festen Rechtecke). */
export function farmPush(x: number, z: number, r = 0.6): { nx: number; nz: number; depth: number } | null {
  if (codeOff.farm) return null
  if (!farmClear(x, z, 4)) return null
  for (const o of FARM_SOLIDS) {
    const cx = Math.max(o.x0, Math.min(o.x1, x)), cz = Math.max(o.z0, Math.min(o.z1, z))
    const dx = x - cx, dz = z - cz, d = Math.hypot(dx, dz)
    if (d < r) {
      if (d > 1e-6) return { nx: dx / d, nz: dz / d, depth: r - d }
      // mitten im Rechteck: zum nächsten Rand hinaus
      const l = x - o.x0, rr = o.x1 - x, t = z - o.z0, b = o.z1 - z, m = Math.min(l, rr, t, b)
      return m === l ? { nx: -1, nz: 0, depth: m + r } : m === rr ? { nx: 1, nz: 0, depth: m + r } : m === t ? { nx: 0, nz: -1, depth: m + r } : { nx: 0, nz: 1, depth: m + r }
    }
  }
  return null
}

/** Parkplatz des Traktors */
export const TRACTOR_HOME = { x: 180, z: 820 }

export type AnimalKind = 'cow' | 'pig' | 'sheep' | 'chicken' | 'horse'
export interface Animal { kind: AnimalKind; cx: number; cz: number; ax: number; az: number; w: number; ph: number }
/** Tiere auf der Weide: jedes läuft auf einer eigenen langsamen Bahn (aus der Uhrzeit berechnet, daher bei allen Spielern gleich). */
export const ANIMALS: ReadonlyArray<Animal> = (() => {
  const p = FARM.pen, out: Animal[] = []
  const mid = (a: number, b: number, k: number, n: number) => a + ((k + 0.5) / n) * (b - a)
  const spec: Array<[AnimalKind, number, number]> = [['cow', 4, 0.22], ['pig', 3, 0.3], ['sheep', 5, 0.26], ['chicken', 6, 0.5], ['horse', 2, 0.35]]
  let i = 0
  for (const [kind, n, w] of spec) for (let k = 0; k < n; k++, i++) {
    const cx = mid(p.x0 + 12, p.x1 - 12, (k * 7 + i * 3) % n, n), cz = mid(p.z0 + 10, p.z1 - 10, (i * 5) % 11, 11)
    out.push({ kind, cx, cz, ax: 7 + (i % 3) * 2, az: 5 + (i % 4), w: w * (0.8 + (i % 5) * 0.08), ph: i * 1.7 })
  }
  return out
})()

/** Tier in Reichweite (zum Füttern, Melken …) mit Tätigkeit */
export function farmSpotNear(x: number, z: number, y: number, t: number): { label: string; kind: AnimalKind; verb: string; i: number } | null {
  if (y > 3 || x < FARM.pen.x0 - 20 || x > FARM.pen.x1 + 20 || z < FARM.pen.z0 - 20 || z > FARM.pen.z1 + 20) return null
  let best = -1, bd = 3.6
  ANIMALS.forEach((a, i) => { const p = animalAt(a, t), d = Math.hypot(p.x - x, p.z - z); if (d < bd) { best = i; bd = d } })
  if (best < 0) return null
  const V: Record<AnimalKind, [string, string]> = { cow: ['Kuh melken (G)', 'Drück im Takt G: Der Eimer füllt sich mit Milch.'], pig: ['Schwein füttern (G)', 'Das Schwein frisst gierig und grunzt zufrieden.'], sheep: ['Schaf scheren (G)', 'Drück G, bis die ganze Wolle ab ist.'], chicken: ['Huhn füttern (G)', 'Das Huhn pickt die Körner auf.'], horse: ['Pferd reiten (G)', 'Du sitzt auf dem Pferd! Leertaste springt, G steigt ab.'] }
  const k = ANIMALS[best].kind; return { label: V[k][0], kind: k, verb: V[k][1], i: best }
}

/** Zufallszahl 0–1, bei allen Spielern gleich */
const wurf = (a: number, b: number): number => { let h = Math.imul(a + 77, 374761393) ^ Math.imul(b | 0, 668265263); h = Math.imul(h ^ (h >>> 13), 1274126177); return ((h ^ (h >>> 16)) >>> 0) / 4294967296 }
const TEMPO: Record<AnimalKind, number> = { cow: 0.95, pig: 1.1, sheep: 0.9, chicken: 0.8, horse: 1.5 }
export interface AnimalPose { x: number; z: number; h: number; /** Tempo (m/s) */ sp: number; /** gelaufene Strecke (m) für den Schritt */ s: number; /** frisst / liegt (0–1) */ frisst: number; liegt: number }
const glatt = (v: number) => { const q = Math.max(0, Math.min(1, v)); return q * q * (3 - 2 * q) }
/** Was ein Tier zur Zeit t (s) macht: gemächlich zum nächsten Fleck gehen, dort grasen, schauen oder sich hinlegen. Aus der Uhrzeit berechnet. */
export function animalAt(a: Animal, t: number): AnimalPose {
  const id = Math.round(a.ph * 10), T = 38 + (id % 7) * 3, u = t / T + a.ph, k = Math.floor(u), sek = (u - k) * T
  const P = (n: number) => { const w = wurf(id, n) * Math.PI * 2, q = 0.35 + 0.65 * wurf(id + 500, n); return { x: a.cx + a.ax * Math.cos(w) * q, z: a.cz + a.az * Math.sin(w) * q } }
  const p0 = P(k), p1 = P(k + 1), p2 = P(k + 2), L = Math.hypot(p1.x - p0.x, p1.z - p0.z), V = TEMPO[a.kind], D = L / V + 1.2
  // Anlaufen und Auslaufen (je 1,2 s)
  const s = sek >= D ? L : sek < 1.2 ? (V * sek * sek) / 2.4 : sek > D - 1.2 ? L - (V * (D - sek) ** 2) / 2.4 : V * (sek - 0.6), sp = sek >= D ? 0 : V * Math.min(1, sek / 1.2, (D - sek) / 1.2)
  const h0 = Math.atan2(p1.x - p0.x, p1.z - p0.z), h1 = Math.atan2(p2.x - p1.x, p2.z - p1.z), dh = Math.atan2(Math.sin(h1 - h0), Math.cos(h1 - h0)), dreh = glatt((sek - (T - 3)) / 2.8)
  const w = wurf(id + 900, k), ruhe = glatt((sek - D - 0.6) / 1.6) * (1 - glatt((sek - (T - 5)) / 1.6)), art = a.kind !== 'chicken' && a.kind !== 'horse' && w > 0.78 ? 'liegt' : w < 0.62 ? 'frisst' : 'schaut'
  const q = L > 0.01 ? s / L : 0
  return { x: p0.x + (p1.x - p0.x) * q, z: p0.z + (p1.z - p0.z) * q, h: h0 + dh * dreh, sp: sp + (dreh > 0 && dreh < 1 ? 0.35 : 0), s: s + dreh * 0.6, frisst: art === 'frisst' ? ruhe : 0, liegt: art === 'liegt' ? ruhe : 0 }
}

/** Springreiten: Hindernisse der Reihe nach (Mitte, Richtung quer zur Stange) */
export const PARCOURS: ReadonlyArray<{ x: number; z: number; h: number }> = [{ x: 258, z: 842, h: Math.PI / 2 }, { x: 280, z: 844, h: Math.PI / 2 }, { x: 304, z: 838, h: 2.2 }, { x: 312, z: 822, h: Math.PI }, { x: 292, z: 812, h: -Math.PI / 2 }, { x: 268, z: 812, h: -Math.PI / 2 }]
/** Nester am Hühnerstall und im Hof */
export const NESTER: ReadonlyArray<{ x: number; z: number }> = [{ x: 191.2, z: 859.6 }, { x: 193, z: 859.8 }, { x: 196.8, z: 859.6 }, { x: 190.6, z: 855 }, { x: 198, z: 856 }, { x: 185, z: 861 }, { x: 140, z: 838 }, { x: 125.5, z: 836 }]

/** Ausgerissene Schafe: laufen vor dir und dem Hund weg; nah am Tor zieht es sie hinein */
export interface Schaf { x: number; z: number; h: number; sp: number; s: number; drin: boolean; m: number }
export const SCHAF_START: ReadonlyArray<[number, number]> = [[232, 884], [238, 912], [226, 850]]
export function schafSchritt(q: Schaf, angst: ReadonlyArray<{ x: number; z: number; r: number }>, dt: number): Schaf {
  const p = FARM.pen, g = FARM.gate2, gz = (g.z0 + g.z1) / 2; let fx = 0, fz = 0
  if (!q.drin) {
    for (const a of angst) { const dx = q.x - a.x, dz = q.z - a.z, d = Math.hypot(dx, dz) || 0.01; if (d < a.r) { const k = (1 - d / a.r) * 2.4; fx += (dx / d) * k; fz += (dz / d) * k } }
    // Tor lockt
    const tx = p.x1 - 6 - q.x, tz = gz - q.z, td = Math.hypot(tx, tz) || 1; if (Math.hypot(p.x1 - q.x, tz) < 15) { const k = Math.hypot(fx, fz) > 0.05 ? 1.5 : 0.35; if (Math.abs(q.z - gz) > 3.6 && q.x < p.x1 + 3) fz += Math.sign(tz) * k; else { fx += (tx / td) * k; fz += (tz / td) * k } }
    // nicht zu weit weg
    const a = FARM.area; if (q.x > a.x1 - 6) fx -= 1.5; if (q.x < a.x0 + 6) fx += 1.5; if (q.z < a.z0 + 6) fz += 1.5; if (q.z > a.z1 - 6) fz -= 1.5
  } else { const tx = p.x1 - 14 - q.x, tz = gz + (q.m - 1) * 5 - q.z, d = Math.hypot(tx, tz); if (d > 1) { fx = tx / d; fz = tz / d } }
  const f = Math.hypot(fx, fz), want = Math.min(4.6, f * 3.4), sp = q.sp + (want - q.sp) * Math.min(1, dt * 3.5); let h = q.h
  if (f > 0.05) { const d = Math.atan2(fx, fz) - h; h += Math.atan2(Math.sin(d), Math.cos(d)) * Math.min(1, dt * 5) }
  let x = q.x + Math.sin(h) * sp * dt, z = q.z + Math.cos(h) * sp * dt; const o = farmPush(x, z, 0.5); if (o) { x += o.nx * o.depth; z += o.nz * o.depth }
  return { ...q, x, z, h, sp, s: q.s + sp * dt, drin: q.drin || x < p.x1 - 1.2 && x > p.x0 && z > p.z0 && z < p.z1 }
}
