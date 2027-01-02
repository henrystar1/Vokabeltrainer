/** Weltall von innen (Update 265): das begehbare Raumschiff „Aurora“ und die Raumstation ISS. Eigene Ebene −7, weit weg von der Stadt.
 *  Reine Daten und Rechnungen, ohne three. Maße in Metern: u = nach links (Backbord), v = nach vorn (Flugrichtung), y = nach oben.
 *  Die Module der ISS liegen so wie in echt (Nullpunkt = Mitte von Unity). */
import { BASEN, BASIS_BLOECKE, BASIS_ORT, BASIS_TEILE, istBasis, type BasisId } from './basen'
export const ALL_LVL = -7
export type AllOrt = 'schiff' | 'iss' | BasisId
export const ALL_ORT: Record<AllOrt, { x: number; y: number; z: number }> = { schiff: { x: -9000, y: -400, z: 9000 }, iss: { x: 9000, y: -400, z: -9000 }, ...BASIS_ORT }
export const allOrt = (x: number): AllOrt => (Math.abs(x) < 12000 ? (x < 0 ? 'schiff' : 'iss') : BASEN.find((b) => Math.abs(BASIS_ORT[b].x - x) < 3000) ?? (x < 0 ? 'schiff' : 'iss'))

/** Begehbarer Raum (innen). Durchgänge sind schmale Räume, die in beide Nachbarn hineinragen */
export interface Teil { id: string; name: string; u0: number; u1: number; v0: number; v1: number; y0: number; h: number; tor?: boolean }
const H = 2.5, B = 1.3
const laengs = (id: string, name: string, v0: number, v1: number, b = B, u = 0, h = H): Teil => ({ id, name, u0: u - b, u1: u + b, v0, v1, y0: 0, h })
const quer = (id: string, name: string, u0: number, u1: number, v = 0, b = B, h = H): Teil => ({ id, name, u0, u1, v0: v - b, v1: v + b, y0: 0, h })
const TH = 2.15, TB = 0.66, IN = 0.75
/** Luke in Längs- oder Querrichtung zwischen a und b */
const torV = (a: number, b: number, u = 0): Teil => ({ id: `tor${a}`, name: '', u0: u - TB, u1: u + TB, v0: a - IN, v1: b + IN, y0: 0, h: TH, tor: true })
const torU = (a: number, b: number, v = 0): Teil => ({ id: `tor${a}_${v}`, name: '', u0: a - IN, u1: b + IN, v0: v - TB, v1: v + TB, y0: 0, h: TH, tor: true })
/** Mitte von Harmony und Lage der Seitenmodule dort */
export const HV = 14.85, N3 = 6
export const TIEF = -70
export const ISS: readonly Teil[] = [
  laengs('swesda', 'Swesda', -30.2, -17.5), torV(-17.5, -17), laengs('sarja', 'Sarja', -17, -5), torV(-5, -2.5),
  laengs('unity', 'Unity', -2.5, 2.5), torV(2.5, 3.1), laengs('destiny', 'Destiny', 3.1, 11), torV(11, 11.6), laengs('harmony', 'Harmony', 11.6, 18.2), torV(18.2, 20.2),
  torU(-2.5, -1.3, HV), quer('columbus', 'Columbus', -9, -2.5, HV), torU(1.3, 2.5, HV), quer('kibo', 'Kibo', 2.5, 13.3, HV),
  torU(-2.6, -1.3), quer('quest', 'Quest', -8, -2.6), torU(1.3, 2.6), quer('tranquility', 'Tranquility', 2.6, 9.4),
  torV(1.3, 2.6, N3), laengs('leonardo', 'Leonardo', 2.6, 8.7, B, N3), torV(-2.6, -1.3, N3), laengs('beam', 'BEAM', -6.2, -2.6, 1.1, N3, 2.3),
  // Kuppel: unter Tranquility, man sieht direkt auf die Erde
  { id: 'cupola', name: 'Cupola', u0: N3 - 1.15, u1: N3 + 1.15, v0: -1.15, v1: 1.15, y0: -3.25, h: 2.2 },
  // Nauka hängt in echt senkrecht unter Swesda. Innen steht man trotzdem aufrecht, deshalb ist es ein eigener Raum
  { id: 'nauka', name: 'Nauka', u0: -B, u1: B, v0: -30, v1: -18, y0: TIEF, h: H },
]
export const SCHIFF: readonly Teil[] = [
  laengs('technik', 'Maschinenraum', -11.6, -3.4, 1.9), { ...torV(-3.4, -3), h: 2.1 }, laengs('wohnen', 'Wohnbereich', -3, 6, 2.2), { ...torV(6, 6.4), h: 2.1 }, laengs('cockpit', 'Cockpit', 6.4, 12.2, 1.75),
  { id: 'torS', name: '', u0: -2.95, u1: -1.5, v0: -0.66, v1: 0.66, y0: 0, h: 2.1, tor: true }, quer('schleuse', 'Schleuse', -4.3, -2.3, 0, 1),
]
export const teile = (o: AllOrt): readonly Teil[] => (istBasis(o) ? BASIS_TEILE[o] : o === 'iss' ? ISS : SCHIFF)
/** Möbel, gegen die man läuft */
export interface Block { u0: number; u1: number; v0: number; v1: number; h: number }
const bl = (u: number, v: number, w: number, d: number, h: number): Block => ({ u0: u - w / 2, u1: u + w / 2, v0: v - d / 2, v1: v + d / 2, h })
export const BLOECKE: Record<AllOrt, readonly Block[]> = {
  schiff: [bl(-0.72, 9.7, 0.75, 0.8, 1.25), bl(0.72, 9.7, 0.75, 0.8, 1.25), bl(0, 11.6, 3.4, 0.9, 1.05), bl(0.7, 2.6, 1.2, 1.9, 0.8), bl(1.85, -1.7, 0.7, 2.2, 2), bl(0, -10.6, 2.2, 1.6, 2.2), bl(1.55, -6.4, 0.7, 2.6, 2), bl(-1.6, -7.8, 0.6, 1.8, 2)],
  iss: [bl(0.95, 7.8, 0.7, 1.4, 1), bl(0, -28.9, 1.5, 0.9, 1.05)], ...BASIS_BLOECKE,
}
const R = 0.3
/** Teil, in dem man steht (Durchgänge zählen nur, wenn sonst nichts passt) */
export function teilBei(o: AllOrt, u: number, v: number, y: number): Teil | null {
  let t: Teil | null = null; for (const q of teile(o)) if (u >= q.u0 && u <= q.u1 && v >= q.v0 && v <= q.v1 && y > q.y0 - 0.6 && y < q.y0 + q.h + 0.3) { if (!q.tor) return q; t = q } return t
}
const lokal = (x: number, z: number, y: number) => { const o = allOrt(x), c = ALL_ORT[o]; return { o, u: x - c.x, v: z - c.z, y: y - c.y } }
export function allBoden(x: number, z: number, y: number): number { const l = lokal(x, z, y), t = teilBei(l.o, l.u, l.v, l.y); return ALL_ORT[l.o].y + (t ? t.y0 : Math.round(l.y / 70) * 70) }
export function allDecke(x: number, z: number, y: number): number { const l = lokal(x, z, y), t = teilBei(l.o, l.u, l.v, l.y); return ALL_ORT[l.o].y + (t ? t.y0 + t.h : 99) }
/** Bleibt im Inneren: wer gegen eine Wand läuft, rutscht an ihr entlang */
export function allClamp(x: number, z: number, y: number): { x: number; z: number } {
  const l = lokal(x, z, y), c = ALL_ORT[l.o], T = teile(l.o).filter((t) => l.y > t.y0 - 0.7 && l.y < t.y0 + t.h); let { u, v } = l
  for (let k = 0; k < 3; k++) {
    let b = Infinity, bu = u, bv = v
    for (const t of T) { const a = Math.max(t.u0 + R, Math.min(t.u1 - R, u)), e = Math.max(t.v0 + R, Math.min(t.v1 - R, v)), d = Math.hypot(a - u, e - v); if (d < b) { b = d; bu = a; bv = e } }
    u = bu; v = bv; let frei = true
    if (l.y > -1) for (const q of BLOECKE[l.o]) { const a = u - q.u0 + R, e = q.u1 + R - u, f = v - q.v0 + R, g = q.v1 + R - v; if (a <= 0 || e <= 0 || f <= 0 || g <= 0) continue; const m = Math.min(a, e, f, g); frei = false; if (m === a) u -= a; else if (m === e) u += e; else if (m === f) v -= f; else v += g }
    if (frei) break
  }
  return { x: c.x + u, z: c.z + v }
}
/** So weit kann die Kamera vom Kopf aus zurück, ohne durch eine Wand zu schauen */
export function allSicht(x: number, y: number, z: number, dx: number, dy: number, dz: number, max: number): number {
  let q = 0.15; for (; q < max; q += 0.1) { const l = lokal(x + dx * q, z + dz * q, y + dy * q), t = teile(l.o).some((p) => l.u > p.u0 + 0.12 && l.u < p.u1 - 0.12 && l.v > p.v0 + 0.12 && l.v < p.v1 - 0.12 && l.y > p.y0 + 0.12 && l.y < p.y0 + p.h - 0.12); if (!t || BLOECKE[l.o].some((b) => l.y > -1 && l.u > b.u0 - 0.1 && l.u < b.u1 + 0.1 && l.v > b.v0 - 0.1 && l.v < b.v1 + 0.1 && l.y < b.h + 0.1)) break } return Math.max(0.08, q - 0.18)
}

/* ---------- Pannen auf dem Flug ---------- */
export type StoerId = 'leck' | 'brand' | 'strom' | 'kurs' | 'kuehlung' | 'einschlag' | 'funk'
export interface Stoerung { id: StoerId; name: string; tun: string; u: number; v: number; /** Sekunden Arbeit (0 = Rechenaufgabe) */ s: number; warn: string; fertig: string }
export const STOERUNGEN: readonly Stoerung[] = [
  { id: 'leck', name: 'Sauerstoff entweicht', tun: 'Leck abdichten', u: 1.55, v: 4.9, s: 4, warn: 'Im Wohnbereich zischt Sauerstoff aus einer Leitung!', fertig: 'Dicht! Der Sauerstoff steigt wieder.' },
  { id: 'brand', name: 'Schwelbrand', tun: 'Feuer löschen', u: -1.3, v: -9.6, s: 3.5, warn: 'Rauch im Maschinenraum! Schnapp dir den Feuerlöscher.', fertig: 'Feuer aus. Die Lüftung zieht den Rauch ab.' },
  { id: 'strom', name: 'Stromausfall', tun: 'Sicherungen tauschen', u: 0.85, v: -6.4, s: 4.5, warn: 'Stromausfall! Die Sicherungen sind im Maschinenraum.', fertig: 'Licht an! Alle Systeme laufen wieder.' },
  { id: 'kurs', name: 'Kurs weicht ab', tun: 'Kurs neu berechnen', u: 0, v: 10.5, s: 0, warn: 'Wir kommen vom Kurs ab! Rechne im Cockpit den neuen Kurs aus.', fertig: 'Kurs stimmt. Gut gerechnet!' },
  { id: 'kuehlung', name: 'Triebwerk zu heiß', tun: 'Kühlmittel nachfüllen', u: 1.1, v: -9.4, s: 4, warn: 'Das Triebwerk wird zu heiß! Füll hinten Kühlmittel nach.', fertig: 'Temperatur sinkt. Das Triebwerk schnurrt wieder.' },
  { id: 'einschlag', name: 'Riss in der Scheibe', tun: 'Scheibe abkleben', u: -1.7, v: 3.6, s: 4, warn: 'Ein Mikrometeorit hat eine Scheibe im Wohnbereich getroffen!', fertig: 'Der Riss ist versiegelt. Puh.' },
  { id: 'funk', name: 'Funk gestört', tun: 'Antenne neu ausrichten', u: 1.2, v: 7.4, s: 3, warn: 'Kein Funkkontakt zur Erde! Richte im Cockpit die Antenne neu aus.', fertig: 'Bodenstation: „Wir hören euch wieder laut und klar!“' },
]
export const stoerung = (id: StoerId): Stoerung => STOERUNGEN.find((q) => q.id === id)!
const zuf = (s: number) => { let q = (Math.abs(Math.floor(s)) % 2147483646) + 1; return () => { q = (q * 16807) % 2147483647; return q / 2147483647 } }
/** Was geht wann kaputt? Für alle an Bord gleich (gleiche Startzahl) */
export function pannenPlan(saat: number, dauer: number): Array<{ t: number; id: StoerId }> {
  const r = zuf(saat), n = Math.max(2, Math.min(6, Math.round(dauer / 24))), rest = STOERUNGEN.map((q) => q.id), l: Array<{ t: number; id: StoerId }> = [], a = 8, b = Math.max(a + 6, dauer - 18)
  for (let i = 0; i < n; i++) l.push({ t: a + ((b - a) * (i + 0.15 + r() * 0.5)) / n, id: rest.splice(Math.floor(r() * rest.length), 1)[0] }); return l
}

/* ---------- Mondmission ---------- */
export const MISSION: ReadonlyArray<{ id: string; t: string }> = [
  { id: 'start', t: 'Im Cockpit Kurs auf den Mond setzen und starten' }, { id: 'pannen', t: 'Auf dem Flug die Pannen beheben und heil ankommen' }, { id: 'mond', t: 'Auf dem Mond landen und aussteigen' }, { id: 'proben', t: 'Drei Proben auf dem Mond erforschen' },
  { id: 'iss', t: 'Zur ISS fliegen und andocken' }, { id: 'labor', t: 'Die Proben im Labor Destiny untersuchen' }, { id: 'salat', t: 'Im Gewächshaus (Columbus) Salat für die Crew ernten' }, { id: 'antenne', t: 'Mit der „Hummel“ zur blinkenden Antenne fliegen und sie reparieren' }, { id: 'heim', t: 'Zurück zur Erde fliegen und landen' },
]
/** Nächster Schritt, wenn `id` passiert; Schritte zählen nur der Reihe nach */
export const weiter = (i: number, id: string): number => (MISSION[i]?.id === id ? i + 1 : i)

/* ---------- Außen herumfliegen ---------- */
export interface Flieger { u: number; v: number; y: number; h: number; vu: number; vv: number; vy: number; nick: number; roll: number }
/** Kästen der Station außen, an denen man abprallt */
export const HUELLE: ReadonlyArray<{ u0: number; u1: number; v0: number; v1: number; y0: number; y1: number }> = [
  { u0: -2.3, u1: 2.3, v0: -31.5, v1: 18.6, y0: -1, y1: 3.5 }, { u0: -9.6, u1: 18.5, v0: HV - 2.3, v1: HV + 2.3, y0: -1, y1: 3.5 }, { u0: -8.8, u1: 11, v0: -2.3, v1: 2.3, y0: -1, y1: 3.5 }, { u0: N3 - 2.3, u1: N3 + 2.3, v0: -6.8, v1: 9.3, y0: -1, y1: 3.5 }, { u0: 8.3, u1: 12.7, v0: HV - 2.2, v1: HV + 2.2, y0: 3.4, y1: 8 },
  { u0: -2.2, u1: 2.2, v0: -26.4, v1: -21.8, y0: -18.5, y1: -1 }, { u0: -1.2, u1: 1.2, v0: -12, v1: -9.4, y0: -14.5, y1: -1 }, { u0: -1.3, u1: 1.3, v0: -25.4, v1: -22.8, y0: 3.4, y1: 8 }, { u0: -54.5, u1: 54.5, v0: 4.6, v1: 9.4, y0: 5.4, y1: 10.2 },
  ...[-51, -36, 36, 51].flatMap((u) => [{ u0: u - 6.2, u1: u + 6.2, v0: 11, v1: 45.5, y0: 6.9, y1: 8.6 }, { u0: u - 6.2, u1: u + 6.2, v0: -31.5, v1: 3, y0: 6.9, y1: 8.6 }]), ...[-15, 15].map((u) => ({ u0: u - 5.6, u1: u + 5.6, v0: -19, v1: 3.6, y0: 4.6, y1: 7.6 })),
]
/** Andockstelle der „Hummel“: oben auf Harmony */
export const DOCK = { u: 0, v: HV, y: 6.4 }
/** kaputte Antenne am rechten Ende des Trägers */
export const ANTENNE = { u: -44, v: 7, y: 13.5 }
export const WEIT = 230
/** Schiebt ein Schiff (Maße relativ zur Station) aus der Station heraus, sonst null */
export function stationStoss(u: number, v: number, y: number, r = 3): { u: number; v: number; y: number } | null {
  let t = false; for (const q of HUELLE) { const d = [u - q.u0 + r, q.u1 + r - u, v - q.v0 + r, q.v1 + r - v, y - q.y0 + r, q.y1 + r - y]; if (d.some((w) => w <= 0)) continue; t = true; const k = d.indexOf(Math.min(...d)), w = k % 2 ? d[k] : -d[k]; if (k < 2) u += w; else if (k < 4) v += w; else y += w } return t ? { u, v, y } : null
}
const kl = (x: number, a: number, b: number) => Math.max(a, Math.min(b, x))
export function fliegSchritt(f: Flieger, e: { gas: number; dreh: number; hub: number; schnell?: boolean }, dt: number, r = 1.7): { f: Flieger; stoss: number } {
  const s = e.schnell ? 2 : 1, a = 9 * s, top = 17 * s, h = f.h + e.dreh * 1.3 * dt, br = Math.exp(-dt * (e.gas ? 0.35 : 1.1)), bh = Math.exp(-dt * (e.hub ? 0.35 : 1.6))
  let vu = f.vu * br + Math.sin(h) * e.gas * a * dt, vv = f.vv * br + Math.cos(h) * e.gas * a * dt, vy = f.vy * bh + e.hub * a * 0.8 * dt; const m = Math.hypot(vu, vv); if (m > top) { vu *= top / m; vv *= top / m } vy = kl(vy, -top * 0.6, top * 0.6)
  let u = f.u + vu * dt, v = f.v + vv * dt, y = f.y + vy * dt, stoss = 0
  for (const q of HUELLE) { const d = [u - q.u0 + r, q.u1 + r - u, v - q.v0 + r, q.v1 + r - v, y - q.y0 + r, q.y1 + r - y]; if (d.some((w) => w <= 0)) continue; const k = d.indexOf(Math.min(...d)); stoss = Math.max(stoss, Math.hypot(vu, vv, vy)); if (k < 2) { u += k ? d[1] : -d[0]; vu *= -0.35 } else if (k < 4) { v += k === 3 ? d[3] : -d[2]; vv *= -0.35 } else { y += k === 5 ? d[5] : -d[4]; vy *= -0.35 } }
  const w = Math.hypot(u, v, y); if (w > WEIT) { u *= WEIT / w; v *= WEIT / w; y *= WEIT / w; vu *= 0.5; vv *= 0.5; vy *= 0.5 } y = Math.max(-90, y)
  const vor = vu * Math.sin(h) + vv * Math.cos(h); return { f: { u, v, y, h, vu, vv, vy, nick: f.nick + (kl(-vy * 0.03 - e.gas * 0.06, -0.5, 0.5) - f.nick) * Math.min(1, dt * 3), roll: f.roll + (kl(-e.dreh * (0.12 + Math.abs(vor) * 0.02), -0.5, 0.5) - f.roll) * Math.min(1, dt * 3) }, stoss }
}
