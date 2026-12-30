import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import type { Tauch } from './meer'
import type { schiffBau } from './schiffe'
import { inSea, SEA_Y, waterBed } from './lake'
import { MUSEUM_SUB } from './hafenstadt'
import { ORT, RAEUME, type Station } from './raum'
import type { RaumBau } from './raumMesh'
type THREE = typeof T
type G = T.Group
/** Besatzung des U-Boots: Alle an Bord sehen dasselbe Boot. Wer am längsten an Bord ist, rechnet Fahrt, Treffer und Gegner; freie Plätze übernehmen Bots. */
export interface BootSchiff { x: number; z: number; h: number; art: string; sinkt: boolean }
export interface CrewDeps {
  THREE: THREE; root: T.Object3D; bau: ReturnType<typeof schiffBau>; ich: () => { x: number; y: number; z: number; h: number; ok: boolean; fuss: boolean }; id: string; name: () => string
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; sw?: boolean; lvl?: number }) => void; figur: (n: number, name?: string) => G; selbst: () => G; pose: (m: G, ph: number, sp: number) => void
  say: (t: string) => void; ton: (k: 'open' | 'pick' | 'jam' | 'alarm' | 'rocket' | 'bigboom' | 'punch' | 'heavy' | 'zisch' | 'msg' | 'glocke' | 'schiffshorn', d: number) => void; blende: () => void; senden: (p: Record<string, unknown>) => void; knall: (x: number, y: number, z: number, s: number) => void; blasen: (x: number, y: number, z: number, n: number) => void; spritz: (x: number, z: number, s: number) => void
  eingabe: () => { gas: number; dreh: number; tief: number; feuer: boolean }; raum: () => RaumBau | null
  /** Verbindung zum Meer (meerSys.ts) */
  boot: () => Tauch; setBoot: (q: Tauch) => void; hp: () => number; setHp: (n: number) => void; rohre: () => number[]; feuer: (i: number) => boolean; heim: () => void; schiffe: () => BootSchiff[]; spiegel: (l: BootSchiff[], n: number) => void
  job: () => number | null; starte: () => boolean; ende: () => void; modus: () => string; setModus: (m: '' | 'uboot' | 'ausguck' | 'insel') => void; sub: G
}
export type Kurs = 'halt' | 'runde' | 'heim'
const KURS: Record<Kurs, string> = { halt: 'Stopp', runde: 'Rundfahrt', heim: 'Zurück zum Hafen' }
/** Rundkurs durch tiefes Wasser, am Minenfeld vorbei */
export const RUNDE: ReadonlyArray<readonly [number, number]> = [[1110, 800], [1240, 690], [1290, 480], [1250, 260], [1290, 60], [1400, 200], [1410, 470], [1330, 740], [1180, 900]]
export const PLAETZE: ReadonlyArray<{ id: Station; name: string; bot: string; n: number; u: number; v: number; h: number }> = [
  { id: 'steuer', name: 'Steuer', bot: 'Jan', n: 3, u: -1.3, v: 5.45, h: 0 }, { id: 'ausguck', name: 'Ausguck', bot: 'Mia', n: 10, u: 0, v: 0.85, h: 0 }, { id: 'sonar', name: 'Sonar', bot: 'Tarek', n: 7, u: 1.35, v: 5.3, h: Math.PI / 2 },
  { id: 'rohr1', name: 'Torpedorohr 1', bot: 'Finn', n: 26, u: -1.05, v: 24.3, h: 0 }, { id: 'rohr2', name: 'Torpedorohr 2', bot: 'Lotte', n: 14, u: 1.05, v: 24.3, h: 0 }, { id: 'maschine', name: 'Maschine', bot: 'Olga', n: 28, u: 0, v: -25.2, h: Math.PI },
]
export const LECK: ReadonlyArray<{ u: number; v: number }> = [{ u: 0.7, v: -17.4 }, { u: 0.8, v: 14.4 }]
interface Mann { seit: number; platz: Station | ''; name: string; am: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), kl = (v: number, a = -1, b = 1) => Math.max(a, Math.min(b, v)), r2 = (n: number) => Math.round(n * 100) / 100
/** Wer rechnet? Der Dienstälteste, bei Gleichstand die kleinere Kennung */
export function chefVon(l: ReadonlyMap<string, { seit: number }>): string { let b = '', s = Infinity; for (const [id, q] of l) if (q.seit < s || (q.seit === s && id < b)) { b = id; s = q.seit } return b }
/** Steuermann-Bot: Ruder, Fahrt und Tiefe für ein Ziel. `angriff` = zum Schuss ausrichten */
export function botSteuer(b: { x: number; y: number; z: number; h: number; v: number }, z: { x: number; z: number } | null, angriff: boolean, frei: (x: number, z: number) => boolean): { gas: number; dreh: number; tief: number; schuss: boolean } {
  if (!z) return { gas: b.v > 0.5 ? -0.5 : 0, dreh: 0, tief: b.y < SEA_Y - 1.4 ? 1 : 0, schuss: false }
  const e = Math.hypot(z.x - b.x, z.z - b.z); let a = Math.atan2(z.x - b.x, z.z - b.z); const weg = 46 + b.v * 3
  for (const q of [0, 0.4, -0.4, 0.8, -0.8, 1.3, -1.3, 1.9, -1.9]) if (frei(b.x + Math.sin(a + q) * weg, b.z + Math.cos(a + q) * weg)) { a += q; break }
  const w = wrap(a - b.h), nah = angriff && e < 120, soll = angriff ? SEA_Y - (e < 95 ? 13 : 3.6) : SEA_Y - 1.2
  return { gas: nah ? 0.25 : Math.abs(w) > 1.2 ? 0.45 : 0.85, dreh: kl(w * 2.2), tief: Math.abs(soll - b.y) < 0.4 ? 0 : kl((soll - b.y) * 0.5), schuss: angriff && e < 235 && e > 45 && Math.abs(wrap(Math.atan2(z.x - b.x, z.z - b.z) - b.h)) < 0.2 }
}
export function makeCrew(d: CrewDeps) {
  const { THREE, root } = d, leute = new Map<string, Mann>(), O = ORT.uboot, R = RAEUME.uboot
  let an = false, seit = 0, platz: Station | '' = '', kurs: Kurs = 'halt', wp = 0, meldT = 0, netT = 0, einT = 0, fremd = { g: 0, d: 0, t: 0, am: -9 }, uhr = 0, ziel: { b: number[]; am: number } | null = null, zustand = -9, leck = [0, 0], boost = 0, ruhe = 0, ping = 0, laedt: { i: number; t: number } | null = null, flickt = 0, sinkt = -1, ruft = 6, schussT = 0, botLeck = 0, voll = [true, true], jobWar: number | null = null
  let knopf: G | null = null
  const bots = new Map<Station, { m: G; frei: number }>(), strahlen = LECK.map(() => new THREE.Group())
  strahlen.forEach((s) => { for (let i = 0; i < 16; i++) s.add(new THREE.Mesh(new THREE.SphereGeometry(0.045, 6, 5), new THREE.MeshBasicMaterial({ color: 0xbfeaff }))) })
  const chef = (): boolean => an && chefVon(leute) === d.id, wer = (s: Station): string => { for (const [id, q] of leute) if (q.platz === s) return id; return '' }, mensch = (s: Station): boolean => !!wer(s)
  const melde = () => { meldT = 1.2; leute.set(d.id, { seit, platz, name: d.name(), am: uhr }); d.senden({ k: 'ua', s: seit, p: platz, n: d.name() }) }
  const setz = (s: Station | '') => { platz = s; laedt = null; flickt = 0; melde() }
  const ortVon = (u: number, v: number) => ({ x: O.x + u, y: O.y, z: O.z + v })
  const befehl = (a: string, i = 0) => { if (chef()) tu(a, i); else d.senden({ k: 'uk', a, i }) }
  /** führt der Chef aus */
  const tu = (a: string, i: number) => {
    if (a === 'feuer') { if (d.feuer(i)) voll[i] = false } else if (a === 'lade') { d.rohre()[i] = 0; voll[i] = true } else if (a === 'boost') { boost = 15; d.senden({ k: 'um', t: 'boost' }) } else if (a === 'leck') { leck[i] = 0 } else if (a === 'kurs') { kurs = (['halt', 'runde', 'heim'] as const)[i] ?? 'halt'; d.senden({ k: 'um', t: 'kurs', i }) } else if (a === 'job') { if (d.job() === null) d.starte() }
  }
  const rein = () => {
    if (an) return; an = true; seit = Math.round(Date.now() / 1000); platz = ''; sinkt = -1; kurs = 'halt'; const allein = leute.size === 0; if (allein) { leck = [0, 0]; voll = [true, true]; d.rohre()[0] = d.rohre()[1] = 0; if (Math.hypot(d.boot().x - MUSEUM_SUB.x, d.boot().z - MUSEUM_SUB.z) < 60) d.setHp(100) }
    const jobMit = d.job() !== null; d.blende(); d.ton('open', 0); d.setFuss({ ...ortVon(R.ein.u, R.ein.v), h: 0, lvl: -5, sw: false }); melde(); if (jobMit && !allein) { d.ende(); d.senden({ k: 'uk', a: 'job', i: 0 }) }
    d.say(allein ? 'Willkommen an Bord! Such dir einen Platz: Steuer, Ausguck, Sonar, Torpedorohre oder Maschine. Freie Plätze übernimmt die Crew.' : `Willkommen an Bord! Mit dir sind ${leute.size} Leute an Bord.`)
  }
  const verlass = () => { an = false; leute.delete(d.id); platz = ''; d.senden({ k: 'ux' }); if (d.modus() === 'uboot' || d.modus() === 'ausguck') d.setModus('') }
  const raus = (): boolean => {
    const b = d.boot(); if (sinkt >= 0) { insel(); return true } if (b.y < SEA_Y - 2.4) { d.say('Das Boot ist getaucht. Erst auftauchen!'); return true }
    const nah = Math.hypot(b.x - MUSEUM_SUB.x, b.z - MUSEUM_SUB.z) < 45; d.blende(); d.ton('open', 0); verlass(); if (nah) { if (!leute.size) d.heim(); d.setFuss({ x: MUSEUM_SUB.x - 8.4, y: 0.05, z: MUSEUM_SUB.z, h: -Math.PI / 2, lvl: 0, sw: false }) } else { d.setFuss({ x: b.x + Math.cos(b.h) * 6.5, y: SEA_Y, z: b.z - Math.sin(b.h) * 6.5, h: b.h, lvl: 0, sw: true }); d.say('Du bist im Wasser. Das Boot wartet hier noch einen Moment.') } return true
  }
  /* ---- Untergang ---- */
  let wrack: { t: number; x: number; z: number; h: number; y: number; a: G; b: G; dabei: boolean } | null = null, floss: { g: G; x: number; z: number; h: number; t: number; dach: G; paddel: T.Object3D[]; leute: G[] } | null = null, risse: { a: G; b: G } | null = null
  /** Rumpf an einer gezackten Linie in zwei Hälften schneiden */
  const zerreiss = (): { a: G; b: G } => {
    if (risse) return risse; const quelle = d.bau.mach('uboot'); quelle.position.set(0, 0, 0); quelle.updateMatrixWorld(true); const h = [new THREE.Group(), new THREE.Group()], v = new THREE.Vector3(), zack = (x: number, y: number) => Math.sin(x * 2.3 + y * 1.7) * 0.9 + Math.sin(y * 5.1 - x * 3.7) * 0.6
    quelle.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh || !m.visible) return; const g = (m.geometry.index ? m.geometry.toNonIndexed() : m.geometry.clone()).applyMatrix4(m.matrixWorld), p = g.attributes.position, l: number[][] = [[], []]; for (let i = 0; i < p.count; i += 3) { v.set(0, 0, 0); for (let k = 0; k < 3; k++) v.add(new THREE.Vector3(p.getX(i + k), p.getY(i + k), p.getZ(i + k))); v.multiplyScalar(1 / 3); l[v.z > 3 + zack(v.x, v.y) ? 1 : 0].push(i, i + 1, i + 2) } l.forEach((ix, s) => { if (!ix.length) return; const q = g.clone(); q.setIndex(ix); const e = new THREE.Mesh(q, m.material); e.frustumCulled = false; h[s].add(e) }) })
    // Risskante: glühende Spanten, Rohre und Bleche
    const rost = new THREE.MeshStandardMaterial({ color: 0x5b3a28, roughness: 0.9, side: THREE.DoubleSide }), glut = new THREE.MeshBasicMaterial({ color: 0xff7a2a, toneMapped: false }), innen = new THREE.MeshBasicMaterial({ color: 0x0c0f12, side: THREE.DoubleSide })
    h.forEach((g, s) => { const w = s ? 1 : -1; const c = new THREE.Mesh(new THREE.CircleGeometry(3.2, 26), innen); c.position.set(0, -0.6, 3 + w * 3); g.add(c); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283, r = 3.3 + Math.sin(i * 7) * 0.25, b = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.09, 1.6 + Math.abs(Math.sin(i * 3)) * 1.6), i % 5 ? rost : glut); b.position.set(Math.cos(a) * r, -0.6 + Math.sin(a) * r, 3 + w * (0.2 + Math.sin(i * 5) * 0.5)); b.rotation.set(Math.sin(i * 2.7) * 0.5, Math.cos(i * 1.9) * 0.5, a + Math.PI / 2); g.add(b) } for (let i = 0; i < 9; i++) { const b = new THREE.Mesh(new THREE.CylinderGeometry(0.09, 0.09, 4 + (i % 3), 8).rotateX(Math.PI / 2), i % 2 ? rost : glut); b.position.set(Math.sin(i * 2.4) * 2.2, -0.6 + Math.cos(i * 2.4) * 2.2, 3 - w * 0.6); b.rotation.y = Math.sin(i) * 0.4; g.add(b) } })
    return (risse = { a: h[0], b: h[1] })
  }
  const baueFloss = (koepfe: number, x: number, z: number, h: number) => {
    const g = new THREE.Group(), org = new THREE.MeshStandardMaterial({ color: 0xf2661c, roughness: 0.65, side: THREE.DoubleSide }), dkl = new THREE.MeshStandardMaterial({ color: 0x23272b, roughness: 0.8 }), weiss = new THREE.MeshStandardMaterial({ color: 0xf4f4ef, roughness: 0.7 })
    for (const [y, m] of [[0.22, org], [0.6, dkl]] as const) { const q = new THREE.Mesh(new THREE.TorusGeometry(2.15, 0.27, 14, 40).rotateX(Math.PI / 2), m); q.position.y = y; g.add(q) } const bo = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 2.1, 0.08, 34), dkl); bo.position.y = 0.16; g.add(bo)
    const dach = new THREE.Group(); { const k = new THREE.Mesh(new THREE.SphereGeometry(2.15, 30, 12, Math.PI * 0.46, Math.PI * 1.08, 0, 1.45).scale(1, 0.95, 1), org); k.position.y = 0.7; dach.add(k); for (const s of [0, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(2.12, 0.1, 10, 26, Math.PI).rotateY(s * Math.PI / 2 + 0.6), dkl); b.position.y = 0.7; dach.add(b) } for (let i = 0; i < 4; i++) { const b = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.13, 0.03), weiss); b.position.set(Math.sin(i * 1.2 + 2.2) * 2.2, 0.62, Math.cos(i * 1.2 + 2.2) * 2.2); b.rotation.y = i * 1.2 + 2.2; g.add(b) } const li = new THREE.Mesh(new THREE.SphereGeometry(0.1, 10, 8), new THREE.MeshBasicMaterial({ color: 0xffffff })); li.position.y = 2.85; dach.add(li); g.userData.li = li } g.add(dach)
    const l: G[] = [], paddel: T.Object3D[] = []; for (let i = 0; i < koepfe; i++) { const m = i ? d.figur(PLAETZE[(i - 1) % PLAETZE.length].n) : d.selbst(), a = (i / koepfe) * 6.283 + 0.4; m.position.set(Math.sin(a) * 1.35, -0.34, Math.cos(a) * 1.35); m.rotation.y = a + (i % 2 ? 0.4 : Math.PI); m.userData.neu = true; g.add(m); l.push(m); if (i % 3 !== 1) { const p = new THREE.Group(), st = new THREE.Mesh(new THREE.CylinderGeometry(0.025, 0.025, 1.7, 8), weiss), bl = new THREE.Mesh(new THREE.BoxGeometry(0.22, 0.42, 0.03), org); bl.position.y = -0.95; p.add(st, bl); p.position.set(Math.sin(a) * 2.25, 1, Math.cos(a) * 2.25); p.rotation.y = a; g.add(p); paddel.push(p) } }
    g.traverse((q) => { q.frustumCulled = false }); g.position.set(x, SEA_Y, z); g.userData.neu = true; root.add(g); return { g, x, z, h, t: 0, dach, paddel, leute: l }
  }
  const wrackWeg = () => { if (wrack) { root.remove(wrack.a, wrack.b); wrack = null } d.sub.visible = true }
  const flossWeg = () => { if (floss) { root.remove(floss.g); floss = null } }
  /** alle an Bord: Alarm, Wasser steigt; danach reißt der Rumpf auf */
  const untergang = (x: number, z: number, h: number, dabei: boolean) => { if (sinkt >= 0 || wrack) return; if (dabei) { sinkt = 0; if (d.modus()) d.setModus(''); platz = ''; d.ton('alarm', 0); d.say('Wassereinbruch! Alle Mann von Bord! Lauf zur Leiter (G) – oder warte, die Crew zieht dich mit.') } else reiss(x, z, h, false) }
  const reiss = (x: number, z: number, h: number, dabei: boolean) => { const { a, b } = zerreiss(), y = Math.max(d.boot().y, SEA_Y - 2.2); wrack = { t: 0, x, z, h, y, a, b, dabei }; for (const g of [a, b]) { g.userData.neu = true; g.visible = true; root.add(g) } d.sub.visible = false; d.ton('bigboom', 0); d.knall(x, 1, z, 3.4); d.spritz(x, z, 3) }
  const insel = () => {
    if (sinkt < 0) return; sinkt = -1; const b = d.boot(), n = Math.max(4, Math.min(8, leute.size + 4)); d.raum()?.flut(0); reiss(b.x, b.z, b.h, true); verlass(); d.blende(); flossWeg(); const s = Math.cos(b.h), c = -Math.sin(b.h); floss = baueFloss(n, b.x + s * 21, b.z + c * 21, b.h); d.setFuss({ x: floss.x, y: SEA_Y + 0.4, z: floss.z, h: b.h, lvl: 0, sw: false }); d.setModus('insel'); d.say('Alle sind in der Rettungsinsel! Gemeinsam paddelt ihr Richtung Hafen. X: selbst schwimmen')
  }
  const inselEnde = (heim: boolean) => { if (!floss) return; const f = floss; if (d.modus() === 'insel') d.setModus(''); if (heim) { d.blende(); d.setFuss({ x: MUSEUM_SUB.x - 8.4, y: 0.05, z: MUSEUM_SUB.z, h: -Math.PI / 2, lvl: 0, sw: false }); d.say('Ein Seenotkreuzer hat euch in den Hafen gebracht. Alle sind gesund!'); flossWeg() } else { d.setFuss({ x: f.x + 3.4, y: SEA_Y, z: f.z, sw: true, lvl: 0 }); window.setTimeout(flossWeg, 9000) } }
  const tickUntergang = (dt: number, sec: number) => {
    if (sinkt >= 0) { sinkt += dt; d.raum()?.flut(Math.min(1, sinkt / 8)); if (Math.random() < dt * 1.4) d.ton('heavy', 12); if (sinkt > 9) insel() }
    if (wrack) {
      const w = wrack; w.t += dt; const u = Math.min(1, w.t / 13), auf = Math.min(1, w.t / 3.2), g = SEA_Y + Math.max(-60, waterBed(w.x, w.z)) + 2, s = Math.sin(w.h), c = Math.cos(w.h), tief = u * u * 17
      for (const [m, r] of [[w.a, -1], [w.b, 1]] as const) { const weg = auf * 2.6 + u * 7; m.position.set(w.x + s * r * weg, Math.max(g, w.y - tief - auf * 0.6), w.z + c * r * weg); m.rotation.set(-r * (auf * 0.2 + u * 0.75), w.h, r * u * 0.5, 'YXZ') }
      if (w.t < 11 && Math.random() < dt * 26) d.blasen(w.x + (Math.random() - 0.5) * 9, w.y - tief * 0.5, w.z + (Math.random() - 0.5) * 9, 3); for (const k of [0.7, 1.7, 3.1]) if (w.t - dt < k && w.t >= k) { d.knall(w.x + (Math.random() - 0.5) * 9, 0.8, w.z + (Math.random() - 0.5) * 9, 2.4); d.spritz(w.x, w.z, 2.6) } if (w.t > 22) { wrackWeg(); if (!leute.size) d.heim() }
    }
    if (floss) {
      const f = floss; f.t += dt; const zx = 1050 - f.x, zz = 830 - f.z, e = Math.hypot(zx, zz), v = Math.min(1, Math.max(0, f.t - 3) / 3) * 3.2; if (e > 30) { f.h += wrap(Math.atan2(zx, zz) - f.h) * Math.min(1, dt * 0.6); f.x += Math.sin(f.h) * v * dt; f.z += Math.cos(f.h) * v * dt }
      const auf = Math.min(1, f.t / 1.6); f.dach.scale.setScalar(Math.max(0.05, 1 - (1 - auf) ** 3)); f.g.scale.setScalar(0.4 + 0.6 * auf); f.g.position.set(f.x, SEA_Y - 0.06 + Math.sin(sec * 1.5) * 0.12, f.z); f.g.rotation.set(Math.sin(sec * 1.2) * 0.06, f.h, Math.cos(sec * 1.4) * 0.06); (f.g.userData.li as T.Object3D).visible = Math.floor(sec * 2) % 2 === 0
      f.paddel.forEach((p, i) => { p.rotation.x = Math.sin(sec * 2.6 + i * 0.5) * 0.55; p.position.y = 0.95 + Math.cos(sec * 2.6 + i * 0.5) * 0.12 }); f.leute.forEach((m, i) => { d.pose(m, 0, 0); const q = m.userData as Record<string, T.Object3D | undefined>; for (const k of ['legL', 'legR']) q[k]?.rotation.set(-1.45, 0, 0); for (const k of ['kneeL', 'kneeR']) q[k]?.rotation.set(1.3, 0, 0); if (i % 3 !== 1) for (const k of ['armL', 'armR']) q[k]?.rotation.set(-0.9 + Math.sin(sec * 2.6 + i * 0.5) * 0.4, 0, 0) })
      if (v > 1 && Math.random() < dt * 5) d.blasen(f.x - Math.sin(f.h) * 2.4, SEA_Y, f.z - Math.cos(f.h) * 2.4, 1); if (d.modus() === 'insel') { d.setFuss({ x: f.x, y: SEA_Y + 0.4, z: f.z, h: f.h, sw: false }); if (f.t > 34 || e < 32) inselEnde(true) }
    }
  }
  /* ---- Fahrt ---- */
  const freiW = (x: number, z: number) => inSea(x, z, 12) && -waterBed(x, z) > 7 && !(x < 1040 && z > 700 && z < 900) && Math.hypot(x - 1165, (z + 190) * 1.2) > 125
  const naechstes = (): BootSchiff | null => { const b = d.boot(); return d.schiffe().filter((s) => !s.sinkt).reduce<BootSchiff | null>((a, s) => (!a || Math.hypot(s.x - b.x, s.z - b.z) < Math.hypot(a.x - b.x, a.z - b.z) ? s : a), null) }
  /** Ruder für diesen Schritt (nur der Chef fragt): Mensch am Steuer oder Bot */
  const steuer = (dt: number): { gas: number; dreh: number; tief: number } => {
    const b = d.boot(); schussT -= dt; if (mensch('steuer')) { const e = platz === 'steuer' && d.modus() === 'uboot' ? d.eingabe() : uhr - fremd.am < 0.6 ? { gas: fremd.g, dreh: fremd.d, tief: fremd.t } : { gas: 0, dreh: 0, tief: 0 }; return { gas: e.gas, dreh: e.dreh, tief: e.tief } }
    const j = d.job() !== null, z = j ? naechstes() : null; if (z) { const s = botSteuer(b, z, true, freiW); if (s.schuss && schussT <= 0) { const i = d.rohre().findIndex((t, k) => t <= 0 && !mensch(k ? 'rohr2' : 'rohr1')); if (i >= 0) { schussT = 7; tu('feuer', i); d.senden({ k: 'um', t: 'los' }); d.say('Steuermann: „Torpedo los!“') } } return s }
    if (kurs === 'halt') return botSteuer(b, null, false, freiW); if (kurs === 'heim') { const e = Math.hypot(b.x - 1075, b.z - 815); if (e < 30) { tu('kurs', 0); d.say('Steuermann: „Wir sind vor dem Hafen, Käpt’n.“') } return botSteuer(b, { x: 1075, z: 815 }, false, freiW) }
    const [x, y] = RUNDE[wp % RUNDE.length]; if (Math.hypot(x - b.x, y - b.z) < 40) wp++; return botSteuer(b, { x, z: y }, false, freiW)
  }
  const treffer = (n: number) => { if (!chef()) return; if (n > 11 && Math.random() < 0.7) { const i = leck[0] ? 1 : 0; if (!leck[i]) { leck[i] = 0.01; botLeck = 0; d.senden({ k: 'um', t: 'leck', i }); if (an) d.say('Leck im Rumpf! Schnell abdichten!') } } if (d.hp() <= 0) { const b = d.boot(); d.senden({ k: 'uu', x: r2(b.x), z: r2(b.z), h: r2(b.h) }); untergang(b.x, b.z, b.h, true) } }
  const uhrzeit = (s: { x: number; z: number }): string => { const b = d.boot(), a = wrap(Math.atan2(s.x - b.x, s.z - b.z) - b.h), h = Math.round(((-a / Math.PI) * 6 + 12) % 12) || 12; return `${h} Uhr, ${Math.round(Math.hypot(s.x - b.x, s.z - b.z) / 10) * 10} m` }
  const tick = (dt: number, sec: number) => {
    uhr += dt; meldT -= dt; netT -= dt; einT -= dt; boost = Math.max(0, boost - dt); ruhe = Math.max(0, ruhe - dt); ping = Math.max(0, ping - dt); for (const [id, q] of [...leute]) if (id !== d.id && uhr - q.am > 5) leute.delete(id)
    tickUntergang(dt, sec); const p = d.ich()
    if (an) {
      if (!p.ok) { verlass(); d.setFuss({ lvl: 0 }); return } if (meldT <= 0) melde(); const c = chef(), b = d.boot()
      if (platz) { const s = PLAETZE.find((q) => q.id === platz)!; if (d.modus() === 'uboot' || d.modus() === 'ausguck') d.setFuss({ ...ortVon(s.u, s.v), h: s.h, sw: false, lvl: -5 }); else if (Math.hypot(p.x - O.x - s.u, p.z - O.z - s.v) > 1.9) setz('') }
      if (platz === 'steuer' && !c && einT <= 0) { einT = 0.09; const e = d.eingabe(); d.senden({ k: 'ue', g: r2(e.gas), d: r2(e.dreh), t: r2(e.tief) }) }
      if (c) {
        // Rohre: Bots laden selbst nach, ein Mensch am Rohr muss kurbeln
        const r = d.rohre(); for (const i of [0, 1]) if (r[i] > 0 && mensch(i ? 'rohr2' : 'rohr1')) r[i] = Math.max(r[i], 1); else if (r[i] <= 0) voll[i] = true
        for (const i of [0, 1]) if (leck[i]) { leck[i] += dt; d.setHp(d.hp() - dt * 1.1); if (d.hp() <= 0) treffer(0) } if (leck.some(Boolean)) { botLeck += dt; if (botLeck > 16) { botLeck = 0; leck = [0, 0]; d.senden({ k: 'um', t: 'dicht' }); d.say('Olga hat das Leck abgedichtet.') } } else if (d.hp() < 100) d.setHp(Math.min(100, d.hp() + dt * 0.35))
        if (netT <= 0) { netT = leute.size > 1 ? 0.15 : 0.6; const j = d.job(); d.senden({ k: 'us', b: [b.x, b.y, b.z, b.h, b.p, b.r, b.v].map(r2), hp: Math.round(d.hp()), r: d.rohre().map((q) => (q > 0 ? 1 : 0)), l: leck.map((q) => (q ? 1 : 0)), ku: kurs, ...(j === null ? {} : { j, f: d.schiffe().map((s) => [Math.round(s.x), Math.round(s.z), r2(s.h), s.sinkt ? 1 : 0]) }) }) }
      }
      { const j = d.job(); if (c && jobWar !== null && j === null && jobWar >= 2 && d.schiffe().length && d.schiffe().every((q) => q.sinkt)) d.senden({ k: 'um', t: 'sieg' }); jobWar = j }
      if (laedt) { laedt.t += dt; const m = d.raum()?.teil; const T0 = m?.[`lade${laedt.i + 1}`], k = m?.[`rohr${laedt.i + 1}`]; const u = laedt.t / 3; if (T0) { T0.visible = u < 0.85; T0.position.z = -0.85 - 1.1 + Math.min(1, u * 1.3) * 1.7 } if (k) k.rotation.y = u < 0.9 ? -1.9 : -1.9 * (1 - (u - 0.9) * 10); if (laedt.t >= 3) { befehl('lade', laedt.i); if (!c) { d.rohre()[laedt.i] = 0; voll[laedt.i] = true } d.ton('punch', 0); d.say(`Rohr ${laedt.i + 1} geladen und geflutet!`); laedt = null } else if (Math.random() < dt * 5) d.ton('punch', 14) }
      if (flickt) { flickt += dt; if (flickt > 1.8) { flickt = 0; const i = leckNah(); if (i >= 0) { befehl('leck', i); leck[i] = 0; d.ton('pick', 0); d.say('Leck abgedichtet! Gut gemacht.') } } else if (leckNah() < 0) flickt = 0 }
      ruft -= dt; if (ruft <= 0) { ruft = 22; const s = naechstes(); if (s && !mensch('ausguck') && Math.hypot(s.x - b.x, s.z - b.z) < 420) d.say(`Ausguck: „Frachter auf ${uhrzeit(s)}!“`) }
      einrichten(dt, sec)
    } else if (ziel && uhr - ziel.am > 6 && !wrack) { ziel = null; d.heim() }
    if (!chef() && ziel) { const q = d.boot(), t = ziel.b, k = Math.min(1, dt * 6), vor = Math.min(0.4, uhr - ziel.am); if (Math.hypot(t[0] - q.x, t[2] - q.z) > 60) d.setBoot({ ...q, x: t[0], y: t[1], z: t[2], h: t[3], p: t[4], r: t[5], v: t[6] }); else d.setBoot({ ...q, x: q.x + (t[0] + Math.sin(t[3]) * t[6] * vor - q.x) * k, y: q.y + (t[1] - q.y) * k, z: q.z + (t[2] + Math.cos(t[3]) * t[6] * vor - q.z) * k, h: q.h + wrap(t[3] - q.h) * k, p: q.p + (t[4] - q.p) * k, r: q.r + (t[5] - q.r) * k, v: t[6] }) }
  }
  /** Bots, Handräder, Lecks und Neigung im Innenraum */
  const einrichten = (dt: number, sec: number) => {
    const R0 = d.raum(); if (!R0) return; const b = d.boot()
    if (!knopf) { knopf = new THREE.Group(); const st = new THREE.MeshStandardMaterial({ color: 0x4a535b, roughness: 0.5, metalness: 0.5 }), k = new THREE.Mesh(new THREE.CylinderGeometry(0.06, 0.08, 1.05, 12), st), ka = new THREE.Mesh(new THREE.BoxGeometry(0.34, 0.16, 0.34), new THREE.MeshStandardMaterial({ color: 0xe5b322, roughness: 0.6 })), ro = new THREE.Mesh(new THREE.CylinderGeometry(0.1, 0.1, 0.09, 20), new THREE.MeshBasicMaterial({ color: 0xff2a1f })); k.position.y = 0.52; ka.position.y = 1.1; ro.position.y = 1.21; knopf.add(k, ka, ro); knopf.position.set(1.62, 0, 0.7); knopf.userData.neu = true; R0.g.add(knopf) } knopf.children[2].visible = d.job() === null && Math.floor(sec * 2) % 2 === 0
    for (const s of PLAETZE) { let q = bots.get(s.id); if (!q) { const m = d.figur(s.n, s.bot); m.userData.neu = true; R0.g.add(m); q = { m, frei: 1 }; bots.set(s.id, q) } const da = wer(s.id), frei = da && da !== d.id && (s.id === 'steuer' || s.id === 'ausguck') ? 1 : da ? 0 : 1; q.frei += (frei - q.frei) * Math.min(1, dt * 3); q.m.visible = q.frei > 0.5 && sinkt < 5; q.m.position.set(s.u, 0, s.v); q.m.rotation.y = s.h; if (q.m.visible) { d.pose(q.m, sec * 0.3 + s.n, 0); const u = q.m.userData as Record<string, T.Object3D | undefined>; if (s.id !== 'maschine') { u.armL?.rotation.set(-1.15 + Math.sin(sec * 1.7 + s.n) * 0.1, 0, 0.1); u.armR?.rotation.set(-1.15 + Math.cos(sec * 1.4 + s.n) * 0.1, 0, -0.1) } } }
    strahlen.forEach((g, i) => { if (!g.parent) R0.g.add(g); g.visible = !!leck[i]; if (g.visible) g.children.forEach((m, k) => { const u = (sec * 1.8 + k / 16) % 1, w = LECK[i]; m.position.set(w.u + 1.1 - u * 1.4, 1.75 - u * u * 1.7, w.v + Math.sin(k * 5) * 0.2 * u) }) })
    R0.g.rotation.set(-b.p * 0.35, 0, b.r * 0.4); const t = R0.teil; if (t.steuer) t.steuer.rotation.z += b.w * dt * 6; if (t.periskop) { t.periskop.position.y = b.y > SEA_Y - 5.5 ? 0 : -1.1 } if (t.maschine) t.maschine.rotation.z += dt * b.v * 0.3
  }
  const leckNah = (): number => { const p = d.ich(); return LECK.findIndex((l, i) => leck[i] > 0 && Math.hypot(p.x - O.x - l.u, p.z - O.z - l.v) < 1.7) }
  /** was G an einer Station macht */
  const station = (id: Station): { t: string; tu: () => void } | null => {
    if (sinkt >= 0) return null; const w = wer(id), name = PLAETZE.find((q) => q.id === id)?.name ?? ''; if (w && w !== d.id) return { t: `${name}: besetzt von ${leute.get(w)!.name}`, tu: () => d.ton('jam', 0) }
    if (id === 'steuer') return { t: 'Ans Steuer setzen (G)', tu: () => { setz('steuer'); d.setModus('uboot'); d.say('Du steuerst! W/S Fahrt, A/D Ruder, E auftauchen, R abtauchen, F Torpedo, C Sehrohr, X aufstehen.') } }
    if (id === 'ausguck') return { t: 'Durchs Sehrohr schauen (G)', tu: () => { if (d.boot().y < SEA_Y - 5.5) { d.say('Zu tief fürs Sehrohr. Das Boot muss höher.'); d.ton('jam', 0); return } setz('ausguck'); d.setModus('ausguck'); d.say('Ausguck: Schau dich mit der Maus oder dem Finger um. F meldet das Schiff in der Mitte, X geht zurück.') } }
    if (id === 'sonar') return { t: ping > 0 ? 'Sonar läuft …' : 'Sonar-Ping senden (G)', tu: () => { if (ping > 0) return; setz('sonar'); ping = 14; d.ton('glocke', 18); const s = naechstes(); d.say(s ? `Sonar: Kontakt auf ${uhrzeit(s)}!` : 'Sonar: Nur Fische und ein sehr großer Wal.') } }
    if (id === 'maschine') return { t: ruhe > 0 ? `Maschine kühlt ab (${Math.ceil(ruhe)} s)` : 'Volle Kraft voraus! (G)', tu: () => { if (ruhe > 0) { d.ton('jam', 0); return } setz('maschine'); ruhe = 40; befehl('boost'); d.ton('zisch', 0); d.say('Die Diesel brüllen auf. 15 Sekunden volle Kraft!') } }
    const i = id === 'rohr2' ? 1 : 0; if (laedt) return { t: `Rohr ${i + 1} wird geladen …`, tu: () => undefined }
    return d.rohre()[i] <= 0 ? { t: `Rohr ${i + 1}: Torpedo los! (G)`, tu: () => { setz(id); if (d.boot().y > SEA_Y - 1.35) { d.say('Zum Schießen muss das Boot etwas tauchen. Gib dem Steuermann Bescheid!'); d.ton('jam', 0); return } befehl('feuer', i); if (!chef()) d.rohre()[i] = 6; voll[i] = false; d.ton('rocket', 0); d.say(`Torpedo aus Rohr ${i + 1} ist unterwegs!`) } } : { t: `Torpedo in Rohr ${i + 1} laden (G)`, tu: () => { setz(id); laedt = { i, t: 0 }; d.ton('open', 0) } }
  }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!an || d.modus()) return null; const u = p.x - O.x, v = p.z - O.z; { const i = leckNah(); if (i >= 0 && sinkt < 0) return flickt ? { t: 'Dranbleiben …', tu: () => undefined } : { t: 'Leck abdichten (G)', tu: () => { flickt = 0.01; d.ton('punch', 0) } } }
    if (Math.hypot(u + 0.95, v - 1.9) < 0.75 && sinkt < 0) { const l = ['halt', 'runde', 'heim'] as const, n = l[(l.indexOf(kurs) + 1) % 3]; return { t: `Kurs befehlen: ${KURS[n]} (G)`, tu: () => { kurs = n; befehl('kurs', l.indexOf(n)); d.ton('msg', 0); d.say(n === 'halt' ? 'Steuermann: „Maschine stopp!“' : n === 'runde' ? 'Steuermann: „Leinen los, wir fahren eine große Runde!“' : 'Steuermann: „Kurs Heimathafen!“') } } }
    if (Math.hypot(u - 1.15, v - 0.7) < 0.75 && sinkt < 0 && d.job() === null) return { t: 'Jagd auf Schmuggler starten (G)', tu: () => { befehl('job'); d.ton('alarm', 0) } }
    let b: { t: string; tu: () => void } | null = null, bd = 9; for (const s of R.stellen) if (s.w.e === 'station') { const e = Math.hypot(u - s.u, v - s.v); if (e < (s.r ?? 1.2) && e < bd) { const q = station(s.w.id); if (q) { b = q; bd = e } } } return b
  }
  const ausguckFeuer = (a: number) => { const b = d.boot(), s = d.schiffe().filter((q) => !q.sinkt).map((q) => ({ q, w: Math.abs(wrap(Math.atan2(q.x - b.x, q.z - b.z) - a)) })).sort((x, y) => x.w - y.w)[0]; if (s && s.w < 0.12) { const t = `Ausguck: „Ziel erkannt auf ${uhrzeit(s.q)}!“`; d.say(t); d.senden({ k: 'um', t: 'ruf', s: t.slice(0, 90) }); d.ton('msg', 0) } else d.say('Da ist nichts. Such den Horizont ab.') }
  const empfang = (p: Record<string, unknown>, u: string) => {
    const n = (v: unknown, a = -1e5, b = 1e5) => Math.max(a, Math.min(b, Number(v) || 0))
    if (p.k === 'ua') { const neu = !leute.has(u); leute.set(u, { seit: n(p.s, 0, 1e11), platz: PLAETZE.some((q) => q.id === p.p) ? (p.p as Station) : '', name: String(p.n ?? 'Spieler').slice(0, 24), am: uhr }); if (neu && an) { d.say(`${String(p.n ?? 'Jemand').slice(0, 24)} ist an Bord gekommen.`); melde() } if (platz && platz === p.p && chefVon(new Map([[u, leute.get(u)!], [d.id, leute.get(d.id)!]])) === u) { if (d.modus()) d.setModus(''); setz(''); d.say('Der Platz ist schon besetzt.') } }
    else if (p.k === 'ux') { const q = leute.get(u); leute.delete(u); if (q && an) d.say(`${q.name} ist von Bord gegangen.`) }
    else if (p.k === 'us') { if (chef() || !Array.isArray(p.b) || p.b.length < 7 || (an && chefVon(leute) !== u)) return; const b = (p.b as unknown[]).slice(0, 7).map((v) => n(v, -5000, 5000)); ziel = { b, am: uhr }; zustand = uhr; if (an) { d.setHp(n(p.hp, 0, 100)); (Array.isArray(p.r) ? p.r : []).slice(0, 2).forEach((v, i) => { if (!(laedt?.i === i)) { d.rohre()[i] = v ? 6 : 0; voll[i] = !v } }); (Array.isArray(p.l) ? p.l : []).slice(0, 2).forEach((v, i) => { leck[i] = v ? Math.max(1, leck[i]) : 0 }); if (p.ku === 'halt' || p.ku === 'runde' || p.ku === 'heim') kurs = p.ku; if (p.j !== undefined && Array.isArray(p.f)) d.spiegel((p.f as unknown[]).slice(0, 6).filter(Array.isArray).map((f) => { const q = f as unknown[]; return { x: n(q[0]), z: n(q[1]), h: n(q[2], -99, 99), sinkt: !!q[3], art: 'frachter' } }), n(p.j, 0, 9)) } }
    else if (p.k === 'ue') { if (leute.get(u)?.platz === 'steuer') fremd = { g: n(p.g, -1, 1), d: n(p.d, -1, 1), t: n(p.t, -1, 1), am: uhr } }
    else if (p.k === 'uk') { if (chef() && leute.has(u)) tu(String(p.a), n(p.i, 0, 2) | 0) }
    else if (p.k === 'um') { if (!an) return; if (p.t === 'leck') { leck[n(p.i, 0, 1) | 0] = 1; d.ton('alarm', 0); d.say('Leck im Rumpf! Schnell abdichten!') } else if (p.t === 'dicht') leck = [0, 0]; else if (p.t === 'sieg') { if (d.job() !== null) d.spiegel([], 3) } else if (p.t === 'boost') { boost = 15; d.say('Die Maschine läuft auf voller Kraft!') } else if (p.t === 'ruf') d.say(String(p.s ?? '').slice(0, 90)); else if (p.t === 'los') { d.ton('rocket', 10); d.say('Steuermann: „Torpedo los!“') } else if (p.t === 'kurs') kurs = (['halt', 'runde', 'heim'] as const)[n(p.i, 0, 2) | 0] }
    else if (p.k === 'uu') untergang(n(p.x), n(p.z), n(p.h, -99, 99), an)
  }
  const ui = (): EinsatzUi | null => {
    if (!an) return floss && d.modus() === 'insel' ? { titel: 'Rettungsinsel', frage: false, rest: 0, funk: 'Die ganze Crew ist gerettet.', schritte: [{ t: 'Paddelt zum Hafen', ok: false, jetzt: true }], stand: Math.round(Math.min(100, (floss.t / 34) * 100)) } : null
    if (sinkt >= 0) return { titel: 'Das U-Boot sinkt!', frage: false, rest: 0, funk: `Noch ${Math.max(0, Math.ceil(9 - sinkt))} s`, schritte: [{ t: 'Lauf zur Leiter in der Mitte', ok: false, jetzt: true }], stand: Math.round(100 - sinkt * 11) }
    const b = d.boot(), j = d.job(), r = d.rohre(), s = ping > 0 ? naechstes() : null, frei = PLAETZE.filter((q) => !mensch(q.id)).length
    return { titel: j === null ? 'U-Boot' : 'Lautlose Jagd', frage: false, rest: 0, funk: `Tiefe ${Math.max(0, Math.round(SEA_Y - 1.2 - b.y))} m · ${Math.round(Math.abs(b.v) * 3.6)} km/h · Rumpf ${Math.max(0, Math.ceil(d.hp()))} % · Torpedos ${r.filter((t) => t <= 0).length}/2${s ? ` · Sonar ${uhrzeit(s)}` : ''}`, schritte: [...(j === null ? [{ t: `Kurs: ${KURS[kurs]} (Kartentisch)`, ok: false, jetzt: false }, ...(d.modus() ? [] : [{ t: 'Schmuggler jagen: roter Knopf am Sehrohr', ok: false, jetzt: true }])] : [{ t: `Versenk die Frachter (${j}/3)`, ok: j >= 3, jetzt: true }]), ...(leck.some(Boolean) ? [{ t: 'Leck abdichten!', ok: false, jetzt: true }] : []), ...(d.modus() ? [] : [{ t: `An Bord: ${leute.size} ${leute.size === 1 ? 'Mensch' : 'Leute'}, ${frei} Plätze übernimmt die Crew`, ok: true, jetzt: false }])], ...(j === null ? {} : { stand: Math.round((j / 3) * 100) }) }
  }
  return { tick, rein, raus, aktion, ui, empfang, treffer, steuer, chef, an: () => an, tempo: () => (boost > 0 ? 1.35 : 1), aufstehen: () => { if (d.modus() === 'insel') { inselEnde(false); return } d.setModus(''); setz('') }, ausguckFeuer, naechstes, sinkt: () => sinkt >= 0, wrack: () => !!wrack, floss: () => (floss ? { x: floss.x, z: floss.z, h: floss.h, t: floss.t } : null), belegt: () => leute.size, fremdDa: () => !!ziel && uhr - zustand < 4, dev: () => ({ leute: [...leute], platz, kurs, leck, sinkt, wrack: !!wrack, chef: chef() }), versenk: () => { d.setHp(0); treffer(99) }, dispose: () => { if (an) verlass(); wrackWeg(); flossWeg() } }
}
