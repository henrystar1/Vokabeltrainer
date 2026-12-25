import type * as T from 'three'

/** Kunststücke beim Sprung ins Wasser (Update 213). Reine Rechnung, dazu die Haltungen für Figur, Schwimmen, Tauchen und Rutschen. */
export type TrickKey = 'vor' | 'rueck' | 'schraube' | 'bombe' | 'koepper'
/** `f` Überschlag (+ vorwärts), `w` Schraube, `k` Hocke 0–1, `d` Arme gestreckt zum Kopfsprung 0–1 */
export interface AirPose { f: number; w: number; k: number; d: number }
export interface Trick extends AirPose { /** Ziele: halbe bis mehrere Drehungen */ tf: number; tw: number; flips: number; twists: number; bomb: boolean; head: boolean; /** höchster Punkt über dem Wasser */ top: number; /** in der Luft (s), Schwung nach vorn */ t: number; go: boolean }
export const newTrick = (top: number, go: boolean): Trick => ({ f: 0, w: 0, k: 0, d: 0, tf: 0, tw: 0, flips: 0, twists: 0, bomb: false, head: false, top, t: 0, go })
const TAU = Math.PI * 2
export function trickPress(q: Trick, k: TrickKey): Trick {
  if (k === 'vor' || k === 'rueck') { const s = k === 'vor' ? 1 : -1; if (Math.sign(q.flips) === -s || Math.abs(q.flips) >= 4) return q; return { ...q, flips: q.flips + s, tf: q.tf + s * TAU } }
  if (k === 'schraube') return Math.abs(q.twists) >= 3 ? q : { ...q, twists: q.twists + 1, tw: q.tw + TAU }
  if (k === 'bombe') return { ...q, bomb: true, head: false, tf: q.head ? q.tf - (q.flips < 0 ? -1 : 1) * Math.PI : q.tf }
  return q.head ? q : { ...q, head: true, bomb: false, tf: q.tf + (q.flips < 0 ? -1 : 1) * Math.PI }
}
export function trickStep(q: Trick, dt: number, y: number): Trick {
  // gehockt dreht man schneller; kurz vor dem Ziel wird die Drehung gestreckt abgefangen
  const turn = (a: number, b: number, v: number) => { const d = b - a, s = Math.sign(d) * v * Math.min(1, 0.35 + Math.abs(d) * 0.9) * dt; return Math.abs(s) >= Math.abs(d) ? b : a + s }
  const f = turn(q.f, q.tf, q.k > 0.5 ? 12.5 : 9.5), w = turn(q.w, q.tw, 11), left = Math.abs(q.tf - f), tuck = q.bomb || (q.flips !== 0 && left > 1.1) ? 1 : 0, e = Math.min(1, dt * 11)
  return { ...q, f, w, k: q.k + (tuck - q.k) * e, d: q.d + ((q.head && left < 2.6 ? 1 : 0) - q.d) * e, top: Math.max(q.top, y), t: q.t + dt }
}
export interface TrickEnd { name: string; points: number; /** Bauchklatscher */ flat: boolean; /** Stärke des Spritzers */ splash: number; did: boolean }
const TIMES = ['', '', 'Doppelter ', 'Dreifacher ', 'Vierfacher ']
/** Wertung beim Eintauchen: sauber senkrecht gibt viele Punkte, quer aufs Wasser tut weh */
export function trickEnd(q: Trick): TrickEnd {
  const off = Math.abs(q.tf - q.f), a = Math.abs(q.f) % Math.PI, tilt = Math.min(a, Math.PI - a), flat = off > 0.75 && tilt > 0.7 && !q.bomb, n = Math.abs(q.flips), did = n > 0 || q.twists > 0 || q.bomb || q.head
  const parts: string[] = []; if (n) parts.push(`${TIMES[n] ?? ''}Salto ${q.flips > 0 ? 'vorwärts' : 'rückwärts'}`); if (q.twists) parts.push(n ? `${q.twists > 1 ? `${q.twists} Schrauben` : 'Schraube'}` : `${q.twists > 1 ? `${q.twists}-fache ` : ''}Schraube`); if (q.head) parts.push(parts.length ? 'als Kopfsprung' : 'Kopfsprung'); if (q.bomb) parts.push(parts.length ? 'mit Arschbombe' : 'Arschbombe')
  const name = flat ? 'Bauchklatscher' : parts.join(' mit ').replace('mit als', 'als').replace('mit mit', 'mit') || 'Kerze', base = 3.4 + Math.min(1.8, q.top * 0.18) + n * 1.35 + q.twists * 0.8 + (q.head ? 1 : 0) + (q.bomb ? 0.9 : 0) - tilt * (q.bomb ? 0.5 : 2.6)
  return { name, points: Math.round(Math.max(flat ? 1 : 3, Math.min(10, flat ? 1.5 : base)) * 2) / 2, flat, did, splash: Math.min(3, (0.45 + q.top * 0.13) * (q.bomb ? 1.9 : flat ? 1.7 : q.head ? 0.62 : 1)) }
}

type U = Record<string, T.Group | undefined>
const COM = 0.95
/** Haltung in der Luft: drehen um die Körpermitte, hocken, strecken */
export function airPose(m: T.Group, p: AirPose): void {
  const u = m.userData as U, i = m.children[0] as T.Group; i.rotation.order = 'YXZ'; i.rotation.set(p.f, p.w, 0)
  i.position.set(-Math.sin(p.w) * Math.sin(p.f) * COM, COM - Math.cos(p.f) * COM, -Math.cos(p.w) * Math.sin(p.f) * COM)
  const mix = (a: number, b: number, c: number) => a + (b - a) * p.k + (c - a) * p.d * (1 - p.k)
  for (const [l, s] of [[u.legL, 1], [u.legR, -1]] as const) if (l) l.rotation.set(mix(-0.05, -2.05, 0), 0, s * mix(0.03, 0.06, 0)); for (const l of [u.kneeL, u.kneeR]) if (l) l.rotation.x = mix(0.08, 2.15, 0)
  for (const [a, s] of [[u.armL, 1], [u.armR, -1]] as const) if (a) a.rotation.set(mix(-0.25, -1.05, -3.05), 0, s * mix(0.9, -0.1, -0.12)); for (const e of [u.elbowL, u.elbowR]) if (e) e.rotation.x = mix(-0.2, -1.25, 0)
}
/** Kraulen (`sp` > 0) oder Wassertreten; `m` steht knapp unter dem Wasserspiegel */
export function swimPose(m: T.Group, ph: number, sp = 3): void {
  const u = m.userData as U, i = m.children[0] as T.Group, go = Math.max(0, Math.min(1, ((m.userData.swimK as number | undefined) ?? 1) + (((sp > 0.5 ? 1 : 0) - ((m.userData.swimK as number | undefined) ?? 1)) * 0.12))); m.userData.swimK = go
  const a = ph * 1.5, roll = Math.sin(a) * 0.38 * go, rx = 0.18 + go * 1.27, L = 1.42, L2 = 1.5; i.rotation.order = 'YXZ'; i.rotation.set(rx, 0, roll)
  // Schultern liegen knapp unter der Oberfläche, die Beine folgen
  i.position.set(0, 0.08 - Math.cos(rx) * L - (1 - go) * 0.06, go * 0.5 - Math.sin(rx) * L2 * go)
  const arm = (g: T.Group | undefined, e: T.Group | undefined, p: number, s: number) => { if (!g) return; const c = ((p % 6.2832) + 6.2832) % 6.2832, over = Math.sin(c / 2) ** 2 * (c > Math.PI ? 1 : 0); g.rotation.set((-Math.PI + c) * go + (-0.9 + Math.sin(p) * 0.25) * (1 - go), 0, s * (0.08 + over * 0.45) * go + s * (0.75 + Math.cos(p) * 0.4) * (1 - go)); if (e) e.rotation.x = -0.15 - over * 1.3 * go - (1 - go) * 0.7 }
  arm(u.armL, u.elbowL, a, 1); arm(u.armR, u.elbowR, a + Math.PI, -1)
  const k = ph * 4.2; for (const [l, n, o] of [[u.legL, u.kneeL, 0], [u.legR, u.kneeR, Math.PI]] as const) { if (l) l.rotation.set(Math.sin(k * (0.35 + 0.65 * go) + o) * (0.3 + (1 - go) * 0.25) - (1 - go) * 0.35, 0, 0); if (n) n.rotation.x = 0.14 + Math.max(0, Math.sin(k * (0.35 + 0.65 * go) + o + 1)) * (0.25 + (1 - go) * 0.6) }
}
/** Tauchen: gestreckt in Blickrichtung (`p` + = nach oben), Brustzug und Beinschlag */
export function divePose(m: T.Group, ph: number, p: number, sp: number): void {
  const u = m.userData as U, i = m.children[0] as T.Group, rx = 1.5 - p, go = Math.min(1, sp / 1.5); i.rotation.order = 'YXZ'; i.rotation.set(rx, 0, 0); i.position.set(0, 0.3 - Math.cos(rx) * COM, -Math.sin(rx) * COM)
  const c = (ph * 0.55) % 1, pull = c < 0.4 ? c / 0.4 : 1 - (c - 0.4) / 0.6, q = pull * pull * (3 - 2 * pull) * go
  for (const [a, e, s] of [[u.armL, u.elbowL, 1], [u.armR, u.elbowR, -1]] as const) { if (a) a.rotation.set(-3 + q * 1.5, 0, s * (0.05 + q * 1.15)); if (e) e.rotation.x = -0.1 - q * 0.7 }
  for (const [l, n, o] of [[u.legL, u.kneeL, 0], [u.legR, u.kneeR, Math.PI]] as const) { if (l) l.rotation.set(Math.sin(ph * 4 + o) * 0.32, 0, 0); if (n) n.rotation.x = 0.12 + Math.max(0, Math.sin(ph * 4 + o + 1)) * 0.4 }
}
/** Rutschen: auf dem Rücken, bei steilen Bahnen Arme vor der Brust gekreuzt (`p` = Neigung nach unten) */
export function slidePose(m: T.Group, p: number): void {
  const u = m.userData as U, i = m.children[0] as T.Group, rx = -1.28 + p, fast = Math.min(1, Math.max(0, p - 0.35) * 2); i.rotation.order = 'YXZ'; i.rotation.set(rx, 0, 0); i.position.set(0, 0.14 - Math.cos(rx) * COM + 0.04, -Math.sin(rx) * COM)
  for (const [l, n, s] of [[u.legL, u.kneeL, 1], [u.legR, u.kneeR, -1]] as const) { if (l) l.rotation.set(-0.12, 0, s * 0.02); if (n) n.rotation.x = 0.16 }
  for (const [a, e, s] of [[u.armL, u.elbowL, 1], [u.armR, u.elbowR, -1]] as const) { if (a) a.rotation.set(-0.35 - fast * 0.55, 0, s * (0.3 - fast * 0.42)); if (e) e.rotation.x = -0.3 - fast * 1.7 }
}
/** Netz: [Art 0 Luft · 1 Rutsche · 2 Tauchen, …Werte] */
export function readPose(v: unknown): number[] | undefined { return Array.isArray(v) && v.length >= 2 && v.length <= 5 && v.every((n) => typeof n === 'number' && Number.isFinite(n) && Math.abs(n) < 60) ? (v as number[]) : undefined }
export function netPose(m: T.Group, v: number[], ph: number, sp: number): void { if (v[0] === 1) slidePose(m, v[1]); else if (v[0] === 2) divePose(m, ph, v[1], sp); else airPose(m, { f: v[1] ?? 0, w: v[2] ?? 0, k: v[3] ?? 0, d: v[4] ?? 0 }) }
