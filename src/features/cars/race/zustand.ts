/** Zustand eines Autos nach Unfällen: Was ist wo kaputt, und was macht das mit dem Fahren? Reine Daten, ohne 3D.
 *  Die Form dazu rechnet weich.ts. Gepackt als kurzer Text geht alles an Mitspieler und bleibt beim Ein- und Aussteigen erhalten. */
export interface Schlag { /** Stelle am Auto: links +, vorn + (m) */ x: number; y: number; z: number; /** Eindringtiefe (m) */ t: number; /** Breite des Hindernisses (m) */ r: number }
export interface Rad { /** Spur verbogen (rad, + = nach links) */ b: number; platt: boolean; ab: boolean }
/** Teile, die abfallen oder zerbrechen */
export const TEIL = { stossV: 1, stossH: 2, spiegelL: 4, spiegelR: 8, lichtVL: 16, lichtVR: 32, lichtHL: 64, lichtHR: 128, scheibeV: 256, scheibeH: 512 } as const
export type TeilName = keyof typeof TEIL
export interface Zustand {
  l: readonly Schlag[]
  /** wie stark jede Seite eingedrückt ist (0–1): vorn, vorn rechts, rechts, hinten rechts, hinten, hinten links, links, vorn links */ zone: readonly number[]
  /** vorn links, vorn rechts, hinten links, hinten rechts */ rad: readonly Rad[]
  motor: number; kuehler: number; /** Loch im Tank 0–1 */ tank: number; benzin: number; /** Temperatur 0–1, ab 0,75 leidet der Motor */ heiss: number
  /** seit wie vielen Sekunden es brennt, 0 = gar nicht */ brand: number; teile: number
}
export const NEU: Zustand = { l: [], zone: [0, 0, 0, 0, 0, 0, 0, 0], rad: [0, 1, 2, 3].map(() => ({ b: 0, platt: false, ab: false })), motor: 0, kuehler: 0, tank: 0, benzin: 1, heiss: 0, brand: 0, teile: 0 }
export const MAX_SCHLAG = 14, BRAND_ENDE = 11
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export const RADNAME = ['vorn links', 'vorn rechts', 'hinten links', 'hinten rechts'] as const
export const radBits = (z: Zustand): number => z.rad.reduce((a, r, i) => a | (r.ab ? 1 << i : 0), 0)
/** Seite (0–7, im Uhrzeigersinn von vorn) zu einer Stelle am Auto */
export const zoneVon = (x: number, z: number, len: number, wid: number): number => { const a = Math.atan2(-x / (wid / 2), z / (len / 2)); return ((Math.round(a / (Math.PI / 4)) % 8) + 8) % 8 }

/** Aufprall: `dd` = Schaden dieses Aufpralls (0–100), (x, z) = Stelle am Auto, `breit` = gegen eine Wand statt gegen ein Auto */
export function schlag(s: Zustand, a: { x: number; z: number; y?: number; dd: number; breit?: boolean }, m: { len: number; wid: number }, rnd: () => number = Math.random): { z: Zustand; neu: string[]; ab: TeilName[]; rad: number } {
  const { dd } = a, { len, wid } = m, neu: string[] = [], ab: TeilName[] = [], zone = [...s.zone], rad = s.rad.map((r) => ({ ...r })), v = a.z / (len / 2), q = a.x / (wid / 2), k = zoneVon(a.x, a.z, len, wid), vorn = v > 0.62, hint = v < -0.62
  zone[k] = kl(zone[k] + dd / 42); for (const n of [k + 1, k + 7]) zone[n % 8] = kl(zone[n % 8] + dd / 120)
  const t = Math.min(vorn || hint ? 0.85 : 0.42, 0.05 + dd * (vorn || hint ? 0.0185 : 0.0125)), n: Schlag = { x: a.x, y: a.y ?? 0.6, z: a.z, t, r: a.breit ? 1.9 : 0.75 + Math.min(0.6, dd * 0.02) }, l = s.l.length < MAX_SCHLAG ? [...s.l, n] : s.l
  let { motor, kuehler, tank, brand, teile } = s
  const weg = (p: TeilName, text?: string) => { if (teile & TEIL[p]) return; teile |= TEIL[p]; ab.push(p); if (text) neu.push(text) }
  if (vorn) {
    const k0 = kuehler, m0 = motor; kuehler = kl(kuehler + Math.max(0, dd - 4) * 0.024); motor = kl(motor + Math.max(0, dd - 13) * 0.017)
    if (kuehler > 0.3 && k0 <= 0.3) neu.push('Der Kühler ist undicht. Der Motor wird heiß!'); if (motor > 0.5 && m0 <= 0.5) neu.push('Der Motor hat viel abbekommen.')
    if (dd > 5 && (q > 0.2 || dd > 20)) weg('lichtVL'); if (dd > 5 && (q < -0.2 || dd > 20)) weg('lichtVR'); if (zone[k] > 0.5 && dd > 9) weg('stossV', 'Die Stoßstange vorn ist ab.'); if (dd > 15) weg('scheibeV')
    // harter Frontaltreffer: Öl und Benzinleitung fangen am heißen Motor Feuer
    if (dd > 42 && !brand && rnd() < 0.35) { brand = 0.01; tank = Math.max(tank, 0.25); neu.push('Im Motorraum brennt es!') }
  }
  if (hint) {
    if (dd > 5 && (q > 0.2 || dd > 20)) weg('lichtHL'); if (dd > 5 && (q < -0.2 || dd > 20)) weg('lichtHR'); if (zone[k] > 0.5 && dd > 9) weg('stossH', 'Die Stoßstange hinten ist ab.'); if (dd > 15) weg('scheibeH')
  }
  if (hint || (!vorn && v < -0.15)) { const t0 = tank; tank = kl(tank + Math.max(0, dd - 10) * (hint ? 0.026 : 0.018)); if (tank > 0.12 && t0 <= 0.12) neu.push('Der Tank leckt! Keine Funken jetzt …') }
  if (!hint && Math.abs(q) > 0.75 && v > -0.2 && dd > 4) weg(q > 0 ? 'spiegelL' : 'spiegelR')
  // Achsen: das Rad, das dem Aufprall am nächsten ist, verbiegt, platzt oder reißt ab
  let weg1 = -1
  rad.forEach((r, i) => {
    if (r.ab) return; const rx = (i % 2 ? -1 : 1) * wid * 0.46, rz = (i < 2 ? 1 : -1) * len * 0.3, e = Math.hypot(a.x - rx, a.z - rz); if (e > 1.35) { if (vorn && i < 2 && dd > 22) r.b = kl(r.b + (rnd() - 0.5) * 0.16, -0.6, 0.6); return }
    const nah = 1.35 - e, innen = i % 2 ? 1 : -1; r.b = kl(r.b + innen * (i < 2 ? 1 : -1) * dd * 0.0125 * nah * (0.7 + rnd() * 0.6), -0.6, 0.6)
    if (!r.platt && dd > 9 && rnd() < (dd - 7) / 30) { r.platt = true; neu.push(`Reifen ${RADNAME[i]} geplatzt.`) }
    if (Math.abs(r.b) > 0.13 && Math.abs(s.rad[i].b) <= 0.13) neu.push(`Achse ${RADNAME[i]} verbogen.`)
    if (weg1 < 0 && dd > 14 && rad.filter((p) => p.ab).length < 3 && rnd() < (dd - 14) / 34 + Math.max(0, Math.abs(r.b) - 0.3)) { r.ab = true; r.platt = false; weg1 = i; neu.push(`Das Rad ${RADNAME[i]} ist abgerissen!`) }
  })
  // Funken beim Aufprall entzünden ausgelaufenes Benzin
  if (!brand && tank > 0.12 && s.benzin > 0.05 && dd > 8 && rnd() < 0.2 + tank * 0.45) { brand = 0.01; neu.push('Das Benzin brennt! Raus aus dem Auto!') }
  return { z: { ...s, l, zone, rad, motor, kuehler, tank, brand, teile }, neu, ab, rad: weg1 }
}
/** Nagelband: beide Vorderreifen platt */
export const zerstochen = (s: Zustand): Zustand => ({ ...s, rad: s.rad.map((r, i) => (i < 2 && !r.ab ? { ...r, platt: true } : r)) })
/** Eine Kugel trifft genau diese Stelle (treffer.ts). Blech bekommt nur ein Loch; es explodiert nichts, solange der Tank heil ist. `k` = Wucht der Kugel (Pistole 5, Scharfschütze 22) */
export function getroffen(s: Zustand, ort: string, rad: number, k: number, rnd: () => number = Math.random): { z: Zustand; neu: string[] } {
  if (ort === 'rad') { const r = s.rad[rad]; return !r || r.ab || r.platt ? { z: s, neu: [] } : { z: { ...s, rad: s.rad.map((p, n) => (n === rad ? { ...p, platt: true } : p)) }, neu: [`Reifen ${RADNAME[rad]} zerschossen!`] } }
  if (ort === 'tank') { const tank = kl(s.tank + 0.14 + k * 0.01), b = !s.brand && s.benzin > 0.05 && s.tank > 0.2 && rnd() < 0.1 + k * 0.006; return { z: { ...s, tank, brand: b ? 0.01 : s.brand }, neu: b ? ['Das Benzin brennt!'] : s.tank <= 0.12 ? ['Der Tank ist getroffen und leckt!'] : [] } }
  if (ort === 'motor') { const motor = kl(s.motor + k * 0.008), kuehler = kl(s.kuehler + 0.1 + k * 0.006); return { z: { ...s, motor, kuehler }, neu: motor >= 0.92 && s.motor < 0.92 ? ['Der Motor ist zerschossen!'] : kuehler > 0.3 && s.kuehler <= 0.3 ? ['Der Kühler ist undicht. Der Motor wird heiß!'] : [] } }
  return { z: s, neu: [] }
}
/** Was mit der Zeit passiert: Hitze, Benzin läuft aus, Funken, Feuer, krumme Räder nutzen sich ab */
export function laufe(s: Zustand, a: { v: number; gas: boolean; an: boolean }, dt: number, rnd: () => number = Math.random): { z: Zustand; neu: string[]; rad: number } {
  const v = Math.abs(a.v), neu: string[] = []; let { heiss, motor, benzin, brand, tank } = s, rad = s.rad, los = -1
  if (a.an && s.kuehler > 0.2) heiss = kl(heiss + s.kuehler * (a.gas ? 0.045 : 0.012) * dt); else heiss = kl(heiss - 0.03 * dt)
  if (heiss > 0.75 && a.an) { const m0 = motor; motor = kl(motor + (heiss - 0.7) * 0.09 * dt); if (s.heiss <= 0.75) neu.push('Der Motor kocht über!'); if (m0 < 0.92 && motor >= 0.92) neu.push('Motorschaden. Hier geht nichts mehr.') }
  if (tank > 0.1) { const b0 = benzin; benzin = kl(benzin - tank * 0.028 * dt); if (b0 > 0 && benzin <= 0) neu.push('Der Tank ist leer.') }
  if (brand > 0) { brand += dt; benzin = kl(benzin - 0.03 * dt); motor = kl(motor + 0.05 * dt) } else if (tank > 0.12 && benzin > 0.05) {
    const funken = s.rad.some((r) => r.ab) && v > 6 ? 0.1 : 0, hitze = heiss > 0.8 ? 0.06 : 0; if (rnd() < (funken + hitze) * (0.5 + tank) * dt) { brand = 0.01; neu.push('Funken haben das Benzin entzündet! Raus!') }
  }
  s.rad.forEach((r, i) => { if (r.ab) return; const b = Math.abs(r.b); if (!r.platt && b > 0.12 && v > 9 && rnd() < (b - 0.1) * v * 0.006 * dt) { rad = rad.map((p, n) => (n === i ? { ...p, platt: true } : p)); neu.push(`Reifen ${RADNAME[i]} ist durchgescheuert.`) } else if (los < 0 && b > 0.33 && v > 14 && s.rad.filter((p) => p.ab).length < 2 && rnd() < (b - 0.3) * 0.25 * dt) { los = i; rad = rad.map((p, n) => (n === i ? { ...p, ab: true, platt: false } : p)); neu.push(`Das verbogene Rad ${RADNAME[i]} ist abgefallen!`) } })
  const z = heiss === s.heiss && motor === s.motor && benzin === s.benzin && brand === s.brand && rad === s.rad ? s : { ...s, heiss, motor, benzin, brand, tank, rad }
  return { z, neu, rad: los }
}
/** Folgen fürs Fahren */
export interface Wirkung { /** Anteil von Höchsttempo, Beschleunigung, Bremse, Lenkeinschlag */ top: number; acc: number; brems: number; lenk: number; /** Zug zur Seite (rad/s bei vollem Tempo, + = links) */ zug: number; /** Rollwiderstand zusätzlich (m/s²) */ roll: number; /** Schlingern */ wackel: number; /** wie sehr das Auto außer Kontrolle gerät (0–1) */ schleu: number }
export function wirkung(s: Zustand): Wirkung {
  let roll = 0, zug = 0, lenk = 1, brems = 1, wackel = 0, top = 1, n = 0, schleu = 0
  s.rad.forEach((r, i) => {
    const vorn = i < 2, seite = i % 2 ? -1 : 1, g = vorn ? 1 : 0.55
    if (r.ab) { n++; zug += seite * 0.42 * g; lenk *= vorn ? 0.52 : 0.92; brems *= 0.78; roll += 3.6; wackel += 0.05; schleu += vorn ? 0.5 : 0.65; return }
    if (r.platt) { zug += seite * 0.24 * g; schleu += vorn ? 0.3 : 0.42; lenk *= vorn ? 0.84 : 0.95; brems *= 0.9; roll += 1.3; top *= 0.8; wackel += 0.03 }
    // krummes Rad radiert: es zieht das Auto in seine Richtung und bremst
    const b = Math.abs(r.b); zug += r.b * (vorn ? 1.15 : -0.7); roll += b * 7.5; top *= 1 - Math.min(0.4, b * 0.75); lenk *= vorn ? 1 - Math.min(0.5, b * 0.9) : 1; wackel += b * 0.09; schleu += b * 0.5
  })
  top *= [1, 0.5, 0.3, 0.14, 0.05][n]; const leer = s.benzin <= 0, m = s.motor >= 0.92 || leer ? 0 : 1 - s.motor * 0.75 - Math.max(0, s.heiss - 0.75)
  return { top: top * (m <= 0 ? 0.02 : 0.35 + 0.65 * m), acc: m <= 0 ? 0 : 0.25 + 0.75 * m, brems, lenk, zug: kl(zug, -0.9, 0.9), roll, wackel, schleu: kl(schleu) }
}
/** Fahruntüchtig: mindestens zwei Räder platt oder ab, Motor hin oder Tank leer. So ein Streifenwagen gibt die Verfolgung auf */
export const lahm = (s: Zustand | undefined): boolean => !!s && (s.rad.filter((r) => r.ab || r.platt).length > 1 || s.motor >= 0.92 || s.benzin <= 0)
export const heil = (s: Zustand | undefined): boolean => !s || !s.l.length && !s.tank && !s.brand && !s.rad.some((r) => r.ab || r.platt || r.b)

/** Liste für die Anzeige, das Schlimmste zuerst */
export function maengel(s: Zustand): Array<{ t: string; stufe: 1 | 2 | 3 }> {
  const o: Array<{ t: string; stufe: 1 | 2 | 3 }> = []; if (s.brand) o.push({ t: 'Feuer!', stufe: 3 }); if (s.motor >= 0.92) o.push({ t: 'Motorschaden', stufe: 3 }); if (s.benzin <= 0) o.push({ t: 'Tank leer', stufe: 3 }); else if (s.tank > 0.12) o.push({ t: 'Tank leckt', stufe: 3 })
  s.rad.forEach((r, i) => { if (r.ab) o.push({ t: `Rad ${RADNAME[i]} ab`, stufe: 3 }); else { if (Math.abs(r.b) > 0.07) o.push({ t: `Achse ${RADNAME[i]} krumm`, stufe: Math.abs(r.b) > 0.25 ? 3 : 2 }); if (r.platt) o.push({ t: `Reifen ${RADNAME[i]} platt`, stufe: 2 }) } })
  if (s.heiss > 0.75) o.push({ t: 'Motor überhitzt', stufe: 3 }); else if (s.kuehler > 0.3) o.push({ t: 'Kühler undicht', stufe: 2 }); if (s.motor > 0.3 && s.motor < 0.92) o.push({ t: 'Motor beschädigt', stufe: 2 })
  if (s.teile & TEIL.stossV) o.push({ t: 'Stoßstange vorn ab', stufe: 1 }); if (s.teile & TEIL.stossH) o.push({ t: 'Stoßstange hinten ab', stufe: 1 }); if (s.teile & (TEIL.lichtVL | TEIL.lichtVR)) o.push({ t: 'Scheinwerfer kaputt', stufe: 1 })
  return o.sort((a, b) => b.stufe - a.stufe)
}

// ── Kurztext fürs Netz: je Zahl zwei Zeichen ──
const zw = (v: number, a: number, b: number) => Math.round(kl((v - a) / (b - a)) * 1295).toString(36).padStart(2, '0'), ez = (t: string, a: number, b: number) => { const n = parseInt(t, 36); return Number.isFinite(n) ? a + (n / 1295) * (b - a) : a }
export const packe = (s: Zustand): string => [s.zone.map((q) => Math.round(q * 35).toString(36)).join(''), s.rad.map((r) => zw(r.b, -0.65, 0.65) + (r.ab ? 2 : r.platt ? 1 : 0)).join(''), [s.motor, s.kuehler, s.tank, s.benzin, s.heiss, Math.min(1, s.brand / 20)].map((q) => zw(q, 0, 1)).join(''), zw(s.teile, 0, 1295), s.l.map((q) => zw(q.x, -2.2, 2.2) + zw(q.y, 0, 3) + zw(q.z, -5, 5) + zw(q.t, 0, 1.2) + zw(q.r, 0, 2.5)).join('')].join('.')
export function lies(t: unknown): Zustand | null {
  if (typeof t !== 'string' || t.length > 220) return null; const p = t.split('.'); if (p.length !== 5 || p[0].length !== 8 || p[1].length !== 12 || p[2].length !== 12 || p[3].length !== 2 || p[4].length % 10 || p[4].length > MAX_SCHLAG * 10 || !/^[0-9a-z.]+$/.test(t)) return null
  const w = [0, 1, 2, 3, 4, 5].map((i) => ez(p[2].slice(i * 2, i * 2 + 2), 0, 1)), b = (q: string) => { const v = ez(q, -0.65, 0.65); return Math.abs(v) < 0.002 ? 0 : v }
  return { zone: [...p[0]].map((q) => parseInt(q, 36) / 35), rad: [0, 1, 2, 3].map((i) => ({ b: b(p[1].slice(i * 3, i * 3 + 2)), platt: p[1][i * 3 + 2] === '1', ab: p[1][i * 3 + 2] === '2' })), motor: w[0], kuehler: w[1], tank: w[2], benzin: w[3], heiss: w[4], brand: w[5] * 20, teile: Math.round(ez(p[3], 0, 1295)), l: Array.from({ length: p[4].length / 10 }, (_, i) => { const q = p[4].slice(i * 10, i * 10 + 10); return { x: ez(q.slice(0, 2), -2.2, 2.2), y: ez(q.slice(2, 4), 0, 3), z: ez(q.slice(4, 6), -5, 5), t: ez(q.slice(6, 8), 0, 1.2), r: ez(q.slice(8, 10), 0, 2.5) } }) }
}
