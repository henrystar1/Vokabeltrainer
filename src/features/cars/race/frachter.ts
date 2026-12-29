import { CONTAINER } from './meer'
import { CT, FRACHTER, SHIP, SHIP_X, codeOf, containerPos, lageVon, setHiddenContainers, setKaiStapel, type FLage, type FrachterId } from './port'
import { activeCrane } from './crane'

/**
 * Fahrplan der Containerschiffe: hängt nur von der Uhrzeit ab, alle sehen dasselbe.
 * Drei Schiffe gehören zu den Liegeplätzen mit Containerbrücke, die „MS Fernweh“ legt abwechselnd an Platz 2 und 4 an.
 * Wer ein Schiff steuert (Auftrag oder geklaut), überschreibt seine Lage; seine Nachrichten laufen über `uebernimm`.
 */
export const PLAETZE: ReadonlyArray<{ nr: number; z: number }> = [{ nr: 1, z: 440 }, { nr: 2, z: 220 }, { nr: 3, z: 0 }, { nr: 4, z: -220 }, { nr: 5, z: -440 }]
export const TAKT = 900
/** Schleppen (Drehen und Querfahrt) und Fahrt ein oder aus (s) */
export const SCHLEPP = 50, FAHRT = 130, WEG = SCHLEPP + FAHRT
/** wo die Schlepper das Schiff übernehmen */
export const DREH_X = 1005
type P = readonly [number, number]
const sm = (u: number): number => { const t = Math.max(0, Math.min(1, u)); return t * t * (3 - 2 * t) }
/** Fahrrinne vom Drehpunkt vor dem Platz hinaus aufs Meer; Platz 4 umfährt das Minenfeld */
const RINNE: Record<number, P[]> = {
  440: [[DREH_X, 440], [1250, 440], [1800, 400], [2700, 330]], 220: [[DREH_X, 220], [1250, 220], [1800, 220], [2700, 260]], 0: [[DREH_X, 0], [1250, -10], [1800, 20], [2700, 60]],
  [-220]: [[962, -220], [975, -290], [1050, -385], [1330, -400], [1700, -200], [2700, 40]], [-440]: [[DREH_X, -440], [1250, -440], [1800, -470], [2700, -520]],
}
interface Linie { p: P[]; d: number[]; len: number }
const linien = new Map<number, Linie>()
/** weiche Kurve durch die Punkte, nach Länge abgetastet */
export function rinne(z0: number): Linie {
  const da = linien.get(z0); if (da) return da
  const q = RINNE[z0], p: P[] = [], n = q.length, k = (i: number): P => (i < 0 ? [2 * q[0][0] - q[1][0], 2 * q[0][1] - q[1][1]] : q[Math.min(n - 1, i)])
  for (let i = 0; i < n - 1; i++) for (let s = 0; s < 24; s++) { const t = s / 24, a = k(i - 1), b = k(i), c = k(i + 1), e = k(i + 2), f = (m: 0 | 1) => 0.5 * (2 * b[m] + (c[m] - a[m]) * t + (2 * a[m] - 5 * b[m] + 4 * c[m] - e[m]) * t * t + (3 * b[m] - a[m] - 3 * c[m] + e[m]) * t ** 3); p.push([f(0), f(1)]) }
  p.push(q[n - 1]); const d = [0]; for (let i = 1; i < p.length; i++) d.push(d[i - 1] + Math.hypot(p[i][0] - p[i - 1][0], p[i][1] - p[i - 1][1]))
  const l = { p, d, len: d[d.length - 1] }; linien.set(z0, l); return l
}
const auf = (l: Linie, s: number): { x: number; z: number } => { const c = Math.max(0, Math.min(l.len, s)); let i = 1; while (i < l.d.length - 1 && l.d[i] < c) i++; const t = (c - l.d[i - 1]) / (l.d[i] - l.d[i - 1] || 1), a = l.p[i - 1], b = l.p[i]; return { x: a[0] + (b[0] - a[0]) * t, z: a[1] + (b[1] - a[1]) * t } }
/** Richtung der Rinne (hinaus) */
const kurs = (l: Linie, s: number): number => { const a = auf(l, s - 6), b = auf(l, s + 6); return Math.atan2(b.x - a.x, b.z - a.z) }
export interface Pose { x: number; z: number; h: number; v: number; da: boolean; fest: boolean }
/** t = Sekunden seit dem Ablegen (0 … WEG) */
export function hinaus(z0: number, t: number): Pose {
  const l = rinne(z0)
  if (t < SCHLEPP) { const k = t / SCHLEPP; return { x: SHIP_X + (l.p[0][0] - SHIP_X) * sm(k / 0.85), z: z0, h: kurs(l, 0) * sm((k - 0.3) / 0.7), v: 0, da: true, fest: false } }
  const u = Math.min(1, (t - SCHLEPP) / FAHRT), s = l.len * u ** 1.5, p = auf(l, s); return { ...p, h: kurs(l, s), v: (l.len * 1.5 * u ** 0.5) / FAHRT, da: true, fest: false }
}
/** t = Sekunden bis zum Festmachen (WEG … 0): Bug nach Westen herein, dann drehen die Schlepper das Schiff an den Kai */
export function herein(z0: number, t: number): Pose {
  const l = rinne(z0), dreh = kurs(l, 0) - Math.PI
  if (t < SCHLEPP) { const k = t / SCHLEPP; return { x: SHIP_X + (l.p[0][0] - SHIP_X) * sm(k / 0.85), z: z0, h: dreh * sm((k - 0.3) / 0.7), v: 0, da: true, fest: false } }
  const u = Math.min(1, (t - SCHLEPP) / FAHRT), s = l.len * u ** 1.5, p = auf(l, s); return { ...p, h: kurs(l, s) - Math.PI, v: (l.len * 1.5 * u ** 0.5) / FAHRT, da: true, fest: false }
}
const VERSATZ: Record<FrachterId, number> = { nord: 0, mitte: 300, sued: 600, fern: 150 }
const LIEGT: Record<FrachterId, number> = { nord: 520, mitte: 520, sued: 520, fern: 440 }
export interface Plan { z: number; /** Sekunden bis zum Ablegen (liegt) bzw. bis zum Festmachen (sonst) */ rest: number; liegt: boolean; seit: number; pose: Pose }
export function fahrplan(id: FrachterId, sec: number): Plan {
  const s = sec + VERSATZ[id], n = Math.floor(s / TAKT), t = s - n * TAKT, L = LIEGT[id], z0 = (k: number) => (id === 'fern' ? (((k % 2) + 2) % 2 ? -220 : 220) : id === 'nord' ? 440 : id === 'mitte' ? 0 : -440)
  if (t < L) return { z: z0(n), rest: L - t, liegt: true, seit: t, pose: { x: SHIP_X, z: z0(n), h: 0, v: 0, da: true, fest: true } }
  if (t < L + WEG) return { z: z0(n + 1), rest: TAKT - t, liegt: false, seit: 0, pose: hinaus(z0(n), t - L) }
  if (t < TAKT - WEG) return { z: z0(n + 1), rest: TAKT - t, liegt: false, seit: 0, pose: { x: 2700, z: 0, h: 0, v: 0, da: false, fest: false } }
  return { z: z0(n + 1), rest: TAKT - t, liegt: false, seit: 0, pose: herein(z0(n + 1), TAKT - t) }
}

/* ---------- Entladen an Platz 2 und 4 (fahrbarer Hafenkran) ---------- */
export const KRAN_X = 821.5, LADUNG = 12, HUB = 14
/** Container an Deck, die der Kran holt (Kaiseite, Mitte), und ihre Plätze auf dem Kai */
export const L_CODES: ReadonlyArray<string> = Array.from({ length: LADUNG }, (_, i) => codeOf(3 + (i % 4), Math.floor(i / 4)))
export const deckPlatz = (i: number, z0: number): { x: number; y: number; z: number } => { const p = containerPos({ id: 'mitte', name: '', z: z0, color: 0 }, 3 + (i % 4), Math.floor(i / 4)); return { x: p.x, y: p.y + CT.hei / 2 + 0.1, z: p.z } }
export const kaiPlatz = (i: number, z0: number): { x: number; y: number; z: number } => ({ x: i % 2 ? 826 : 822.6, y: 0.05 + CT.hei / 2 + Math.floor(i / 4) * CT.hei, z: z0 + (i % 4 < 2 ? 26 : 39) })
/** n = wie viele Container auf dem Kai stehen, u = Fortschritt des laufenden Hubs (0–1), rueck = es wird wieder beladen */
export interface Hub { n: number; u: number; rueck: boolean; aktiv: boolean }
export const hub = (seit: number, takt = HUB, nurAus = false): Hub => { const k = (seit - 10) / takt; if (k < 0) return { n: 0, u: 0, rueck: false, aktiv: false }; if (k < LADUNG) return { n: Math.floor(k), u: k % 1, rueck: false, aktiv: true }; if (nurAus) return { n: LADUNG, u: 0, rueck: false, aktiv: false }; const r = k - LADUNG - 1; return r < 0 ? { n: LADUNG, u: 0, rueck: true, aktiv: false } : r < LADUNG ? { n: LADUNG - 1 - Math.floor(r), u: r % 1, rueck: true, aktiv: true } : { n: 0, u: 0, rueck: true, aktiv: false } }
/** Haken: Ort der Containermitte, trägt er etwas? */
export function haken(h: Hub, z0: number): { x: number; y: number; z: number; last: boolean; i: number } {
  const i = Math.min(LADUNG - 1, h.n), D = deckPlatz(i, z0), K = kaiPlatz(i, z0), a = h.rueck ? K : D, b = h.rueck ? D : K, hoch = 19, u = h.u
  if (!h.aktiv) return { x: 838, y: hoch, z: z0 + 8, last: false, i }
  const m = (p: number, q: number, t: number) => p + (q - p) * sm(t)
  if (u < 0.14) return { x: a.x, z: a.z, y: m(hoch, a.y, u / 0.14), last: false, i }
  if (u < 0.3) return { x: a.x, z: a.z, y: m(a.y, hoch, (u - 0.14) / 0.16), last: true, i }
  if (u < 0.58) { const t = (u - 0.3) / 0.28; return { x: m(a.x, b.x, t), z: m(a.z, b.z, t), y: hoch, last: true, i } }
  if (u < 0.74) return { x: b.x, z: b.z, y: m(hoch, b.y, (u - 0.58) / 0.16), last: true, i }
  if (u < 0.84) return { x: b.x, z: b.z, y: m(b.y, hoch, (u - 0.74) / 0.1), last: false, i }
  // zum nächsten Container schwenken
  const k = h.rueck ? Math.max(0, i - 1) : Math.min(LADUNG - 1, i + 1), c = h.rueck ? kaiPlatz(k, z0) : deckPlatz(k, z0), t = (u - 0.84) / 0.16; return { x: m(b.x, c.x, t), z: m(b.z, c.z, t), y: hoch, last: false, i }
}

/* ---------- laufender Zustand ---------- */
/** Ein Spieler hat das Schiff: er selbst (`ich`) oder ein anderer (Nachrichten, laufen nach 6 s ab) */
interface Fremd { x: number; z: number; h: number; v: number; wer: string; ich: boolean; am: number; /** vertäut an diesem Platz und wird seit `seit` (Uhrzeit, s) entladen */ platz: number | null; seit: number; frei: number }
const fremd = new Map<FrachterId, Fremd>()
let spaet = new Map<FrachterId, number>(), hubs = new Map<number, Hub>()
export const fremdVon = (id: FrachterId): Fremd | undefined => fremd.get(id)
export const verspaetung = (id: FrachterId): number => spaet.get(id) ?? 0
export function uebernimm(id: FrachterId, q: { x: number; z: number; h: number; v: number; platz?: number | null; seit?: number }, wer: string, ich: boolean, jetzt: number): void {
  const a = fremd.get(id); if (a?.ich && !ich) return
  fremd.set(id, { x: q.x, z: q.z, h: q.h, v: q.v, wer, ich, am: jetzt, platz: q.platz ?? null, seit: q.seit ?? 0, frei: 0 })
}
/** Loslassen: das Schiff bleibt noch liegen, bis niemand mehr in der Nähe ist */
export const gibFrei = (id: FrachterId, jetzt: number): void => { const a = fremd.get(id); if (a) { a.ich = false; a.v = 0; a.frei = jetzt } }
export const allesFrei = (): void => { fremd.clear(); spaet = new Map(); hubs = new Map() }
/** freier Platz mit Hafenkran; belegt = dort liegt oder kommt gerade etwas */
export const freierPlatz = (ohne: FrachterId): number => ([-220, 220].find((z) => !FRACHTER.some((f) => f.id !== ohne && f.da && Math.abs(f.z - z) < 60 && f.x < 1000)) ?? 220)
export const hubAn = (z0: number): Hub | undefined => hubs.get(z0)
/** ein Bild: Lage aller Schiffe, Entladung. `ort` = eigener Standort, `sec` = Uhrzeit in Sekunden */
export function frachterTick(sec: number, dt: number, ort: { x: number; z: number }): void {
  const kr = activeCrane(); hubs = new Map()
  for (const f of FRACHTER) {
    // Wer gerade am Kran arbeitet, dem fährt das Schiff nicht weg: es wartet und holt die Zeit danach wieder auf
    let sp = spaet.get(f.id) ?? 0; const p0 = fahrplan(f.id, sec - sp); if (kr && kr.ship === f.id && p0.liegt && p0.rest < 4) sp += dt; else if (sp > 0) sp = Math.max(0, sp - dt * 0.5); spaet.set(f.id, sp)
    const a = fremd.get(f.id)
    if (a) {
      if (!a.ich && !a.frei && sec - a.am > 6) { a.frei = sec; a.v = 0 }
      if (!a.ich && a.v && !a.frei) { a.x += Math.sin(a.h) * a.v * dt; a.z += Math.cos(a.h) * a.v * dt }
      if (a.frei && Math.hypot(ort.x - a.x, ort.z - a.z) > 380 && sec - a.frei > 5) fremd.delete(f.id)
      else {
        // fremde Schiffe gleiten zur gemeldeten Lage
        const k = a.ich || Math.hypot(f.x - a.x, f.z - a.z) > 60 || !f.da ? 1 : Math.min(1, dt * 3); Object.assign(f, { x: f.x + (a.x - f.x) * k, z: f.z + (a.z - f.z) * k, h: f.h + Math.atan2(Math.sin(a.h - f.h), Math.cos(a.h - f.h)) * k, v: a.v, da: true, fest: a.platz !== null })
        if (a.platz !== null && a.seit) hubs.set(a.platz, hub(sec - a.seit, 6, true))
        continue
      }
    }
    const p = fahrplan(f.id, sec - sp); Object.assign(f, p.pose); if (f.id === 'fern' && p.liegt) hubs.set(p.z, hub(p.seit))
  }
  FRACHTER.forEach((f, i) => Object.assign(CONTAINER[i], { x: f.x, z: f.z, h: f.h, da: f.da }))
}
/** Container der „Fernweh“, die gerade nicht an Deck stehen */
export const vonBord = (code: string): boolean => { const i = L_CODES.indexOf(code); if (i < 0) return false; const f = lageVon('fern'); if (!f.fest) return false; const h = hubs.get(Math.round(f.z)); if (!h) return false; const k = haken(h, f.z); return i < h.n || (i === k.i && (h.rueck ? h.aktiv && h.u < 0.74 : k.last || h.u >= 0.74)) }
setHiddenContainers((ship, code) => { const a = activeCrane(); return ship === 'fern' ? vonBord(code) : a !== null && a.ship === ship && a.carry === code })
setKaiStapel(() => { const out: Array<{ x: number; z: number; h: number }> = []; for (const [z0, h] of hubs) for (let s = 0; s < 4; s++) { const n = [0, 1, 2].filter((e) => e * 4 + s < h.n).length; if (n) { const p = kaiPlatz(s, z0); out.push({ x: p.x, z: p.z, h: n * CT.hei }) } } return out })

/** Tafel: Name, Zustand, Zeit */
export const minuten = (s: number): string => `${Math.floor(Math.max(0, s) / 60)}:${String(Math.floor(Math.max(0, s) % 60)).padStart(2, '0')}`
export function tafel(sec: number): Array<{ name: string; platz: number; text: string; liegt: boolean }> {
  return FRACHTER.map((f) => { const p = fahrplan(f.id, sec - verspaetung(f.id)), a = fremd.get(f.id), nr = PLAETZE.find((q) => q.z === p.z)?.nr ?? 0; return { name: f.name, platz: nr, liegt: f.fest, text: a ? (f.fest ? 'wird entladen' : 'außer Plan') : p.liegt ? `legt ab in ${minuten(p.rest)}` : f.da && p.rest <= WEG ? `läuft ein, ${minuten(p.rest)}` : `kommt in ${minuten(p.rest)}` } })
}

/* ---------- Steuern ---------- */
export const F_MAX = 13
/** träges Schiff: fährt langsam an, dreht nur in Fahrt; `stoss` meldet Hindernisse an Bug, Mitte und Heck */
export function steuern(q: { x: number; z: number; h: number; v: number }, i: { gas: number; dreh: number }, dt: number, frei: (x: number, z: number) => boolean): { q: { x: number; z: number; h: number; v: number }; hit: number } {
  const ziel = i.gas > 0 ? F_MAX * i.gas : i.gas < 0 ? 4 * i.gas : 0, acc = i.gas < 0 && q.v > 0 ? 1.7 : i.gas ? 1.1 : 0.35, v = q.v + Math.max(-acc * dt, Math.min(acc * dt, ziel - q.v)), h = q.h + i.dreh * 0.15 * Math.max(-1, Math.min(1, v / 5)) * dt, x = q.x + Math.sin(h) * v * dt, z = q.z + Math.cos(h) * v * dt, L = SHIP.len / 2 - 2, W = SHIP.wid / 2
  const s = Math.sin(h), c = Math.cos(h); for (const [f, b] of [[L, 0], [L * 0.6, W], [L * 0.6, -W], [0, W], [0, -W], [-L, W * 0.8], [-L, -W * 0.8]]) if (!frei(x + s * f + c * b, z + c * f - s * b)) return { q: { ...q, v: Math.abs(q.v) < 0.3 ? 0 : -q.v * 0.3 }, hit: Math.abs(q.v) }
  return { q: { x, z, h, v }, hit: 0 }
}
export const inRumpf = (f: FLage, x: number, z: number, m = 0): boolean => { if (!f.da) return false; const dx = x - f.x, dz = z - f.z, s = Math.sin(f.h), c = Math.cos(f.h); return Math.abs(dx * c - dz * s) < SHIP.wid / 2 + m && Math.abs(dx * s + dz * c) < SHIP.len / 2 + m }
/** Schlepper ziehen vom Übergabeort an den Platz (u = 0 … 1) */
export function anlegen(a: { x: number; z: number; h: number }, z0: number, u: number): { x: number; z: number; h: number } { const w = Math.atan2(Math.sin(a.h), Math.cos(a.h)), t = sm(u / 0.55), k = sm((u - 0.45) / 0.55), mx = Math.max(a.x, 960); return { x: (a.x + (mx - a.x) * t) * (1 - k) + SHIP_X * k, z: a.z + (z0 - a.z) * t, h: w * (1 - t) } }
