import { GUNS, isSniper, type GunKind } from './guns'

/** Nachladen als Ablauf (rein rechnerisch): `p` läuft von 0 bis 1. Alle Maße im System der Waffe (Griff im Ursprung, Lauf +z, oben +y, links +x). */
export interface ReloadPose {
  /** Waffe: Versatz (quer, hoch, vor) und Drehung (Nase hoch, Gieren, Rollen) */ dx: number; dy: number; dz: number; rx: number; ry: number; rz: number
  /** Magazin, Trommel, Patrone oder Rakete: Versatz, Drehung, sichtbar */ mx: number; my: number; mz: number; mr: number; spin: number; mag: boolean
  /** Verschluss 0 = vorn, 1 = ganz hinten */ slide: number
  /** linke Hand: 0 = am Vorderschaft, 1 = an der Stelle hx/hy/hz */ hand: number; hx: number; hy: number; hz: number
}
export type ReloadSound = 'magout' | 'magin' | 'rack' | 'shell' | 'twirl'
const sm = (a: number, b: number, v: number) => { const t = Math.max(0, Math.min(1, (v - a) / (b - a))); return t * t * (3 - 2 * t) }
/** hin und zurück: 0 → 1 zwischen a und b, bleibt, 1 → 0 zwischen c und d */
const hold = (a: number, b: number, c: number, d: number, v: number) => sm(a, b, v) * (1 - sm(c, d, v))
/** kurzer Ruck bei t */
const bump = (t: number, v: number, w = 0.05) => (v < t || v > t + w * 4 ? 0 : Math.exp(-(v - t) / w) * Math.sin(Math.min(1, (v - t) / w) * 1.5708))
const rest = (): ReloadPose => ({ dx: 0, dy: 0, dz: 0, rx: 0, ry: 0, rz: 0, mx: 0, my: 0, mz: 0, mr: 0, spin: 0, mag: true, slide: 0, hand: 0, hx: 0, hy: 0, hz: 0 })
/** Wo die linke Hand das Magazin bzw. den Verschluss greift [hoch, vor] */
const WELL: Record<GunKind, { mag: [number, number]; bolt: [number, number, number]; drop: number }> = {
  pistol: { mag: [-0.09, -0.02], bolt: [0.02, 0.1, 0.02], drop: 0.2 }, revolver: { mag: [0.07, 0.03], bolt: [0.03, 0.07, 0.05], drop: 0 }, smg: { mag: [-0.12, 0.14], bolt: [0.03, 0.09, 0.1], drop: 0.26 },
  shotgun: { mag: [0.03, 0.05], bolt: [0, 0.03, 0.27], drop: 0 }, rifle: { mag: [-0.14, 0.17], bolt: [0.03, 0.09, 0.02], drop: 0.3 }, scout: { mag: [-0.05, 0.12], bolt: [-0.06, 0.09, -0.02], drop: 0.18 }, sniper: { mag: [-0.05, 0.12], bolt: [-0.06, 0.09, -0.02], drop: 0.2 }, heavy: { mag: [-0.09, 0.13], bolt: [-0.065, 0.09, -0.02], drop: 0.28 }, rocket: { mag: [0.11, 0.86], bolt: [0, 0.03, 0.2], drop: 0 },
}
const hand = (o: ReloadPose, k: number, x: number, y: number, z: number) => { if (k <= 0) return; const w = Math.min(1, k); o.hx = o.hand <= 0 ? x : o.hx + (x - o.hx) * w; o.hy = o.hand <= 0 ? y : o.hy + (y - o.hy) * w; o.hz = o.hand <= 0 ? z : o.hz + (z - o.hz) * w; o.hand = Math.max(o.hand, w) }
export function reloadPose(kind: GunKind, p: number | null): ReloadPose {
  const o = rest(); if (p === null || p <= 0 || p >= 1) return o
  const W = WELL[kind], up = hold(0, 0.12, 0.88, 1, p)
  if (kind === 'revolver') {
    // Trommel ausklappen, Hülsen fallen lassen, Schnelllader hinein, mit Schwung zu – und einmal um den Finger drehen
    const open = hold(0.08, 0.18, 0.62, 0.68, p), tip = hold(0.16, 0.24, 0.36, 0.44, p)
    o.dy = 0.05 * up; o.dz = -0.06 * up; o.rx = 0.95 * tip - 0.35 * hold(0.4, 0.48, 0.6, 0.66, p); o.rz = 0.35 * up - 0.9 * bump(0.64, p, 0.04)
    o.mx = 0.052 * open; o.my = -0.012 * open; o.spin = open * 5 + sm(0.62, 0.78, p) * 14
    hand(o, hold(0.06, 0.14, 0.24, 0.32, p), 0.06, 0.05, 0.05); hand(o, hold(0.42, 0.5, 0.58, 0.64, p), 0.055, 0.07, -0.03 + 0.05 * (1 - sm(0.46, 0.54, p)) * -1)
    o.rx += sm(0.74, 0.94, p) * Math.PI * 2 // Drehung um den Abzugsfinger
    return o
  }
  if (kind === 'shotgun') {
    // vier Patronen nacheinander von unten, dann durchladen
    o.rz = 0.7 * hold(0, 0.12, 0.74, 0.82, p); o.dy = 0.05 * up; o.rx = 0.22 * hold(0, 0.12, 0.74, 0.82, p); o.mag = false
    for (let i = 0; i < 4; i++) { const t = 0.12 + i * 0.155, q = (p - t) / 0.155; if (q >= 0 && q < 1) { const k = sm(0, 0.6, q); o.mag = q < 0.72; o.mx = 0; o.my = -0.2 * (1 - k) - 0.03; o.mz = -0.06 + 0.07 * k + 0.09 * sm(0.55, 0.72, q); o.hand = 1; o.hx = 0; o.hy = o.my + 0.01; o.hz = o.mz + 0.06; o.dy += 0.012 * bump(0.62, q, 0.08) } }
    o.slide = hold(0.82, 0.87, 0.89, 0.94, p); o.rx += 0.18 * hold(0.8, 0.87, 0.9, 0.97, p); o.dz = -0.05 * o.slide
    if (p >= 0.74) { o.hand = Math.max(0, 1 - sm(0.74, 0.8, p)); o.hx = 0; o.hy = -0.05; o.hz = 0.15 }
    return o
  }
  if (kind === 'rocket') {
    // Rohr senken, neue Rakete von vorn hineinschieben
    const out = 1 - sm(0.42, 0.72, p); o.mag = p > 0.24
    o.rx = -0.45 * hold(0, 0.16, 0.8, 0.95, p); o.dx = -0.03 * up; o.dy = -0.04 * up; o.ry = 0.35 * hold(0, 0.16, 0.8, 0.95, p); o.dz = -0.12 * up - 0.03 * bump(0.72, p)
    o.mz = 0.42 * out; o.my = -0.3 * (1 - sm(0.24, 0.42, p)); o.mx = 0.12 * (1 - sm(0.24, 0.42, p)); o.mr = 0.5 * (1 - sm(0.24, 0.42, p))
    hand(o, hold(0.14, 0.26, 0.76, 0.88, p), o.mx, W.mag[0] + o.my - 0.05, 0.66 + o.mz)
    return o
  }
  // Magazin raus (fällt), neues von unten, einrasten, Verschluss zurück und schnappen lassen
  const long = isSniper(kind), pistol = kind === 'pistol', side = hold(0, 0.13, 0.62, 0.74, p), rack = hold(0.78, 0.855, 0.87, 0.89, p)
  o.dy = 0.055 * side - 0.02 * bump(0.6, p) + 0.035 * bump(0.61, p, 0.03); o.dx = -0.03 * side; o.dz = -0.05 * up - 0.035 * rack
  o.rx = (pistol ? 0.55 : 0.32) * side + 0.12 * hold(0.72, 0.8, 0.88, 0.97, p); o.rz = (pistol ? 0.35 : 0.62) * side - (pistol ? 0.5 : 0.3) * hold(0.72, 0.8, 0.88, 0.97, p); o.ry = (pistol ? 0.1 : 0.22) * side
  const drop = (p - 0.2) / 0.14, bring = sm(0.42, 0.57, p), click = sm(0.57, 0.605, p)
  if (p < 0.2) { /* noch das alte */ } else if (drop < 1) { o.my = -W.drop * 0.35 * sm(0, 0.3, drop) - 1.1 * Math.max(0, drop - 0.25) ** 2; o.mz = 0.05 * drop; o.mr = 1.5 * Math.max(0, drop - 0.2) } else if (p < 0.42) o.mag = false
  else { o.my = -0.34 * (1 - bring) - 0.045 * (1 - click); o.mz = 0.05 * (1 - bring); o.mx = 0.08 * (1 - bring); o.mr = 0.7 * (1 - bring) }
  // Hand: ans alte Magazin, hinunter zur Tasche, mit dem neuen herauf, dann zum Verschluss
  const [my, mz] = W.mag, [bx, by, bz] = W.bolt
  if (p < 0.72) { const down = hold(0.24, 0.36, 0.42, 0.57, p); o.hand = hold(0.06, 0.18, 0.64, 0.72, p); o.hx = 0.1 * down; o.hy = my - 0.02 - 0.36 * down + (p > 0.57 ? -0.045 * (1 - click) : 0); o.hz = mz + 0.02 - 0.06 * down }
  else { o.hand = hold(0.72, 0.785, 0.89, 0.97, p); o.hx = bx; o.hy = by; o.hz = bz - (long ? 0.06 : pistol ? 0.035 : 0.06) * rack }
  o.slide = rack
  if (pistol) o.slide = Math.max(rack, 0.85 * hold(0.02, 0.05, 0.78, 0.79, p)) // leer geschossen: der Schlitten steht offen
  return o
}
/** Geräusche zu den Bewegungen: [Zeitpunkt, Art] */
export const RELOAD_SOUNDS: Record<GunKind, ReadonlyArray<readonly [number, ReloadSound]>> = {
  pistol: [[0.2, 'magout'], [0.6, 'magin'], [0.86, 'rack']], smg: [[0.2, 'magout'], [0.6, 'magin'], [0.86, 'rack']], rifle: [[0.2, 'magout'], [0.6, 'magin'], [0.86, 'rack']], scout: [[0.2, 'magout'], [0.6, 'magin'], [0.84, 'rack']], sniper: [[0.2, 'magout'], [0.6, 'magin'], [0.84, 'rack']], heavy: [[0.2, 'magout'], [0.6, 'magin'], [0.84, 'rack']],
  revolver: [[0.12, 'magout'], [0.28, 'shell'], [0.52, 'magin'], [0.65, 'rack'], [0.78, 'twirl']], shotgun: [[0.22, 'shell'], [0.375, 'shell'], [0.53, 'shell'], [0.685, 'shell'], [0.86, 'rack']], rocket: [[0.24, 'twirl'], [0.55, 'magout'], [0.72, 'magin']],
}
/** Geräusche, die zwischen zwei Bildern fällig wurden */
export const reloadSounds = (kind: GunKind, from: number, to: number): ReloadSound[] => RELOAD_SOUNDS[kind].filter(([t]) => t > from && t <= to).map(([, s]) => s)
export const reloadSeconds = (kind: GunKind): number => GUNS[kind].reload
