import type * as T from 'three'
import { CITY, POLICE, bridgeAt, city, cityPush, type Bld } from './city'
import { fahrt, stelle, tuerVon, type Fahrt } from './einsatz'
import type { EinsatzUi } from './einsatzSys'
import { fallen } from './falls'
import type { Walker } from './foot'
import { inWater } from './lake'
import { isHome, styleOf } from './houseFronts'
type THREE = typeof import('three')
type G = T.Group

/** Sonderaufträge der Polizei: SWAT (selbst fahren oder hinten rausschießen), Zielübung und Scharfschütze. Laufen nur auf dem eigenen Gerät. */
export type Auftrag = 'swat-fahren' | 'swat-schiessen' | 'ziel' | 'sniper'
export const TREFFER_NOETIG = 8, SCHEIBEN = 12
export const VAN_ID = 'bot-swat-job'
interface Fig { m: G; w: Walker; art: 'gauner' | 'geisel'; st: 'steht' | 'rennt' | 'haende' | 'liegt'; hp: number; ax: number; az: number; t: number; laufT: number }
export interface SonderDeps {
  THREE: THREE; scene: T.Scene
  ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; kind: string; v: number; mit: string }
  auto: (kind: string, color: string) => G; figur: (art: 'gauner' | 'geisel', n: number) => G; pose: (m: G, ph: number, sp: number) => void
  lauf: (w: Walker, zx: number, zz: number, dt: number) => Walker; neu: (x: number, z: number, h: number) => Walker
  /** SWAT-Wagen mit Bot am Steuer (null = weg) */ van: (p: { x: number; z: number; h: number; v: number } | null) => void
  swatParken: (x: number, z: number, h: number) => void
  /** Streifenwagen an den Straßenrand stellen */ streifeParken: (x: number, z: number, h: number) => void
  setFuss: (p: { x: number; y: number; z: number; h?: number }) => void; dach: (b: Bld, x: number, z: number) => number
  leih: (was: '' | 'scout' | 'rifle') => void; spur: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => void; frei: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean
  sperren: () => ReadonlyArray<[number, number]>
  funken: (x: number, y: number, z: number, n: number) => void; say: (s: string) => void; ton: (k: 'alarm' | 'pick' | 'glass' | 'punch', d: number) => void
  lohn: () => void; darfSniper: () => boolean; bestanden: () => void
}
/** lange Fluchtroute kreuz und quer durch die Stadt */
export function fluchtRoute(from: { x: number; z: number }, rnd = Math.random, n = 7): Fahrt {
  const pts: Fahrt['pts'] = []; let p = from, len = 0
  for (let i = 0; i < n; i++) { let q = p; for (let k = 0; k < 20; k++) { q = { x: (Math.floor(rnd() * 9) - 4) * 120, z: (Math.floor(rnd() * 9) - 4) * 120 }; if (Math.hypot(q.x - p.x, q.z - p.z) > 200) break } const f = fahrt(p, q); pts.push(...(i ? f.pts.slice(1) : f.pts)); len = 0; p = q }
  for (let i = 1; i < pts.length; i++) len += Math.hypot(pts[i][0] - pts[i - 1][0], pts[i][1] - pts[i - 1][1]); return { pts, len }
}
/** Freier Parkplatz am rechten Straßenrand, ein paar Schritte entfernt */
export function parkplatzNahe(p: { x: number; z: number }): { x: number; z: number; h: number } | null {
  const P = CITY.pitch, K = CITY.K, l: Array<{ x: number; z: number; h: number; d: number }> = []
  for (const s of [1, -1]) for (const ns of [true, false]) for (let g = -1; g <= 1; g++) {
    const g0 = Math.max(-K, Math.min(K, Math.round((ns ? p.x : p.z) / P) + g)) * P; let k = ns ? p.z : p.x
    const m = Math.round(k / P) * P; if (Math.abs(k - m) < 24) k = m + (k < m ? -24 : 24); if (Math.abs(k) > K * P - 20) continue
    const q = ns ? { x: g0 - s * 9.6, z: k, h: s > 0 ? 0 : Math.PI } : { x: k, z: g0 + s * 9.6, h: (s * Math.PI) / 2 }
    let frei = true; for (const a of [-5, 0, 5]) { const x = q.x + (ns ? 0 : a), z = q.z + (ns ? a : 0); if (cityPush(x, z) || bridgeAt(x, z) || inWater(x, z)) frei = false }
    if (frei) l.push({ ...q, d: Math.hypot(q.x - p.x, q.z - p.z) })
  }
  l.sort((a, b) => a.d - b.d); const b = l.find((q) => q.d > 4) ?? l[0]; return b ? { x: b.x, z: b.z, h: b.h } : null
}
/** Flachdach nah an der Straße, gut zu erklettern */
export function sniperHaus(from: { x: number; z: number }, l = city().buildings): Bld | null { return sniperHaeuser(from, l)[Math.floor(Math.random() * 6)] ?? null }
/** alle passenden Häuser, die nächsten zuerst */
export const sniperHaeuser = (from: { x: number; z: number }, l = city().buildings): Bld[] => l.filter((b) => isHome(b) && ['neubau', 'klinker'].includes(styleOf(b) ?? '') && b.h >= 9 && b.h <= 22 && Math.max(Math.abs(b.x), Math.abs(b.z)) < 480).map((b) => ({ b, d: Math.hypot(b.x - from.x, b.z - from.z) })).filter((q) => q.d > 90).sort((a, b) => a.d - b.d).map((q) => q.b)
/** Wo Gangster und Geiseln rund ums Auto stehen; Gangster laufen dabei `GEHT` Meter hin und her */
export const GAUNER_BEI = [[3, 2], [-3.2, -1], [0.5, 3.6]] as const, GEISEL_BEI = [[5.2, 5.4], [-5, 4.6]] as const, GEHT = 2.6, KISTE = 1.35
export interface SniperPlatz { b: Bld; lx: number; lz: number; nx: number; nz: number; sx: number; sz: number }
type Frei = SonderDeps['frei']
/** Sieht man vom Dach jeden Gangster (auf seinem ganzen Weg) und jede Geisel, und steht niemand unter oder dicht an einer Brücke? */
export function sniperSicht(p: SniperPlatz, frei: Frei): boolean {
  const ex = p.lx + p.nx * 0.5, ez = p.lz + p.nz * 0.5, ey = p.b.h + KISTE + 1.5, leute = [...GAUNER_BEI.flatMap(([u, v]) => [-GEHT, 0, GEHT].map((k) => [u + k, v])), ...GEISEL_BEI, [0, 0]]
  for (const [u, v] of leute) {
    const x = p.sx + u, z = p.sz + v; if (cityPush(x, z)) return false
    for (const a of [-7, 0, 7]) for (const c of [-7, 0, 7]) if (bridgeAt(x + a, z + c)) return false
    for (const y of [0.6, 1, 1.6]) if (!frei(ex, ey, ez, x, y, z)) return false
  }
  return true
}
/** Haus und Tatort für den Scharfschützen: ein nahes Haus mit freier Sicht auf die Straße; der Tatort rückt dafür notfalls die Straße entlang */
export function sniperPlatz(from: { x: number; z: number }, frei: Frei, rnd = Math.random): SniperPlatz | null {
  const gut: SniperPlatz[] = [], P = CITY.pitch
  for (const b of sniperHaeuser(from)) {
    const q = tuerVon(b), len = q.nx ? b.d : b.w, off = Math.min(len / 2 - 3, 9), lx = q.x + (q.nx ? 0 : off), lz = q.z + (q.nx ? off : 0), road = q.nx ? Math.round((q.x + q.nx * 20) / P) * P : Math.round((q.z + q.nz * 20) / P) * P
    for (const k of [-12, 8, -22, 22, -32, 34]) { const p: SniperPlatz = { b, lx, lz, nx: q.nx, nz: q.nz, sx: q.nx ? road : q.x + k, sz: q.nx ? q.z + k : road }; if (sniperSicht(p, frei)) { gut.push(p); break } }
    if (gut.length >= 6) break
  }
  return gut[Math.floor(rnd() * gut.length)] ?? null
}

export function makeSonder(d: SonderDeps) {
  const { THREE, scene } = d, root = new THREE.Group(); scene.add(root)
  let job: { k: Auftrag; ph: number; t: number } | null = null, figs: Fig[] = [], flucht: { m: G; f: Fahrt; d: number; v: number; hits: number; x: number; z: number; h: number } | null = null, vanD = 0, vanP: { x: number; z: number; h: number; v: number } | null = null, schuss = 0
  let haus: { b: Bld; lx: number; lz: number; nx: number; nz: number; sx: number; sz: number } | null = null, klettern = 0, hoch: { x: number; z: number; y: number } | null = null, scheiben: Array<{ m: G; x: number; y: number; z: number; auf: number; hit: boolean }> = [], ziel = { n: 0, gut: 0, naechste: 0 }, gefasst = 0, alarmT = 0
  const yard = { x: POLICE.lot.x0 + 21, z: POLICE.lot.z0 + 6 }, vanPlatz = { x: POLICE.lot.x0 + 8, z: POLICE.lot.z0 - 9, h: Math.PI / 2 }
  const holz = new THREE.MeshStandardMaterial({ color: 0xd9c49a, roughness: 0.85 }), rot = new THREE.MeshStandardMaterial({ color: 0xc2261f, roughness: 0.7 }), weiss = new THREE.MeshStandardMaterial({ color: 0xf5f2ea, roughness: 0.7 }), stahl = new THREE.MeshStandardMaterial({ color: 0x9aa3ab, roughness: 0.4, metalness: 0.7 })
  let wagen: { x: number; z: number } | null = null
  const leeren = () => { wagen = null; root.traverse((o) => { const m = o as T.Mesh; if (m.userData.eigen) m.geometry.dispose() }); root.clear(); figs = []; flucht = null; scheiben = []; haus = null; klettern = 0; hoch = null; d.van(null); vanP = null }
  const ende = (text: string, gut: boolean) => { const j = job; job = null; d.say(text); if (j && j.k !== 'swat-fahren') d.leih(''); if (gut) { d.ton('pick', 0); d.lohn() } leeren() }
  const add = (x: number, z: number, h: number, art: Fig['art'], n: number): Fig => { const m = d.figur(art, n), f: Fig = { m, w: d.neu(x, z, h), art, st: 'steht', hp: art === 'gauner' ? 2 : 1, ax: x, az: z, t: Math.random() * 9, laufT: 0 }; root.add(m); figs.push(f); return f }
  const box = (g: G, mt: T.Material, w: number, h: number, dd: number, x: number, y: number, z: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, dd), mt); q.position.set(x, y, z); q.userData.eigen = true; q.castShadow = true; g.add(q); return q }

  const start = (k: Auftrag): boolean => {
    if (job) { d.say('Du hast schon einen Auftrag.'); return false }
    if (k === 'sniper' && !d.darfSniper()) { d.say('Erst die Zielübung im Hof der Polizeiwache bestehen!'); return false }
    leeren(); job = { k, ph: 0, t: 0 }; d.ton('alarm', 0); gefasst = 0; alarmT = 0; schuss = 0
    if (k === 'swat-schiessen') { vanP = { ...vanPlatz, v: 0 }; d.van(vanP); d.leih('rifle'); d.say('SWAT: „Der Wagen steht vor der Wache. Steig hinten ein!“') }
    if (k === 'swat-fahren') { d.swatParken(vanPlatz.x, vanPlatz.z, vanPlatz.h); d.say('SWAT: „Du fährst! Der Wagen steht vor der Wache.“') }
    if (k === 'ziel') d.say('Zielübung: Komm in den Hof der Polizeiwache.')
    if (k === 'sniper') {
      const platz = sniperPlatz(d.ich(), d.frei); if (!platz) { ende('Gerade gibt es keinen Auftrag.', false); return false } haus = platz; const { b, lx, lz, sx, sz } = platz, q = platz
      const lt = new THREE.Group(); for (const s of [-0.28, 0.28]) box(lt, stahl, 0.06, b.h + 1.1, 0.06, s, (b.h + 1.1) / 2, 0); for (let y = 0.4; y < b.h + 0.9; y += 0.42) box(lt, stahl, 0.56, 0.04, 0.05, 0, y, 0); lt.position.set(lx + q.nx * 0.42, 0, lz + q.nz * 0.42); lt.rotation.y = Math.atan2(q.nx, q.nz); root.add(lt)
      const c = d.auto('kombi', '#1f2937'); c.position.set(sx, 0, sz); c.rotation.y = q.nx ? 0.35 : 1.9; root.add(c); for (let i = 0; i < 3; i++) add(sx + GAUNER_BEI[i][0], sz + GAUNER_BEI[i][1], i * 2, 'gauner', i); for (let i = 0; i < 2; i++) add(sx + GEISEL_BEI[i][0], sz + GEISEL_BEI[i][1], i * 3, 'geisel', i + 5)
      d.leih('scout'); const me = d.ich(), pp = me.fuss ? parkplatzNahe(me) : null
      if (pp) { d.streifeParken(pp.x, pp.z, pp.h); wagen = pp; d.say('Geiselnahme! Dein Polizeiauto steht am Straßenrand. Fahr zum markierten Haus und kletter aufs Dach.') } else d.say('Geiselnahme! Kletter aufs markierte Dach und bereite dich vor.')
    }
    return true
  }
  /** Fluchtauto losschicken: ein Stück voraus */
  const los = () => { const me = d.ich(), f = fluchtRoute({ x: Math.round(me.x / 120) * 120, z: Math.round(me.z / 120) * 120 }), m = d.auto('muscle', '#7f1d1d'); root.add(m); flucht = { m, f, d: job?.k === 'swat-fahren' ? 60 : 0, v: 0, hits: 0, x: 0, z: 0, h: 0 }; vanD = job?.k === 'swat-fahren' ? 0 : 42; d.ton('alarm', 0); d.say(job?.k === 'swat-fahren' ? 'Da ist das Fluchtauto! Bleib dran, dein Kollege schießt auf die Reifen.' : 'Gangster verfolgen euch! G öffnet die Hecktüren, ziel auf ihre Reifen.') }
  const stoppen = () => { if (!flucht || !job) return; const q = flucht; job.ph = 3; job.t = 0; d.funken(q.x, 0.4, q.z, 20); d.ton('glass', 0); for (let i = 0; i < 2; i++) { const s = i ? 1 : -1, f = add(q.x + Math.cos(q.h) * s * 1.8, q.z - Math.sin(q.h) * s * 1.8, q.h + s, 'gauner', i); f.st = 'rennt'; f.hp = 2 } d.say('Das Auto steht! Die Gangster rennen weg – raus (X) und festnehmen (G)!') }
  const triff = (f: Fig) => {
    if (f.st === 'liegt') return; const me = d.ich()
    if (f.art === 'geisel') { f.st = 'liegt'; fallen(f.m, f.w, f.w.x - me.x, f.w.z - me.z); ende('Du hast eine Geisel getroffen! Auftrag gescheitert.', false); return }
    f.hp--; if (job?.k !== 'sniper' && f.st === 'rennt' && f.hp > 0) { f.st = 'haende'; d.say('Er gibt auf! Nimm ihn fest (G).'); return }
    f.st = 'liegt'; fallen(f.m, f.w, f.w.x - me.x, f.w.z - me.z); gefasst++; if (job?.k === 'sniper' && !alarmT) { alarmT = 9; d.say('Treffer! Schnell, die anderen haben es gemerkt!') }
  }
  const nahG = () => { const me = d.ich(); return me.fuss ? figs.find((f) => f.art === 'gauner' && (f.st === 'rennt' || f.st === 'haende') && Math.hypot(f.w.x - me.x, f.w.z - me.z) < 2.6) ?? null : null }
  const anLeiter = () => { const me = d.ich(); return !!haus && me.fuss && me.y < 2 && !klettern && Math.hypot(haus.lx + haus.nx - me.x, haus.lz + haus.nz - me.z) < 2.4 }
  const hinweis = (): string | null => (!job ? null : anLeiter() ? 'Aufs Dach klettern (G)' : job.ph >= 3 && nahG() ? 'Festnehmen (G)' : null)
  const taste = (): boolean => { if (!hinweis()) return false; if (anLeiter()) { klettern = 0.01; return true } const f = nahG(); if (f) { f.st = 'liegt'; gefasst++; d.ton('punch', 0); f.m.visible = false; d.say(gefasst < 2 ? 'Einer ist gefasst. Hol den anderen!' : 'Beide gefasst!'); return true } return false }
  const ziele = (): Array<{ x: number; y: number; z: number; r: number; hit: () => void }> => {
    const l: Array<{ x: number; y: number; z: number; r: number; hit: () => void }> = figs.filter((f) => f.st !== 'liegt').map((f) => ({ x: f.w.x, y: f.w.y + (f.art === 'geisel' ? 0.7 : 1), z: f.w.z, r: 0.62, hit: () => triff(f) }))
    if (flucht && job && job.ph === 2) { const q = flucht; l.push({ x: q.x, y: 0.8, z: q.z, r: 2.2, hit: () => { q.hits++; d.funken(q.x, 0.6, q.z, 4) } }) }
    for (const s of scheiben) if (s.auf > 0.5 && !s.hit) l.push({ x: s.x, y: s.y + 1.25, z: s.z, r: 0.5, hit: () => { if (s.hit) return; s.hit = true; ziel.gut++; d.ton('pick', 0) } })
    return l
  }
  const ui = (): EinsatzUi | null => {
    const j = job; if (!j) return null; const S = (l: string[]) => l.map((t, i) => ({ t, ok: i < j.ph, jetzt: i === j.ph }))
    if (j.k === 'ziel') return { titel: 'Zielübung', frage: false, funk: j.ph ? `Scheibe ${Math.min(SCHEIBEN, ziel.n)}/${SCHEIBEN} · ${ziel.gut} getroffen. Du brauchst ${TREFFER_NOETIG}.` : 'Danach darfst du Scharfschütze werden.', schritte: S(['Geh in den Hof der Wache', 'Triff die Scheiben']), rest: 0, stand: j.ph ? Math.round((ziel.gut / TREFFER_NOETIG) * 100) : undefined }
    if (j.k === 'sniper') return { titel: 'Geiselnahme', frage: false, funk: j.ph ? (alarmT ? `Schnell! Noch ${Math.ceil(alarmT)} s.` : `Drei Gangster, zwei Geiseln. Noch ${Math.max(0, Math.ceil(110 - j.t))} s. Triff keine Geisel!`) : wagen ? 'Dein Polizeiauto steht am Straßenrand bereit.' : 'Die Leiter steht an der Hauswand.', schritte: S(['Kletter aufs Dach', 'Schalte alle Gangster aus']), rest: 0, stand: j.ph ? Math.round((gefasst / 3) * 100) : undefined }
    return { titel: 'SWAT: Verfolgung', frage: false, funk: j.ph === 2 && flucht ? (j.k === 'swat-fahren' ? 'Bleib näher als 45 m dran, dann schießt dein Kollege.' : 'Ziel auf die Reifen.') : j.ph === 3 ? `${gefasst} von 2 gefasst` : '', schritte: [{ t: j.k === 'swat-fahren' ? 'Steig in den SWAT-Wagen' : 'Steig hinten in den SWAT-Wagen', ok: j.ph > 0, jetzt: j.ph === 0 }, { t: j.k === 'swat-fahren' ? 'Stopp das Fluchtauto' : 'Stopp die Verfolger', ok: j.ph > 2, jetzt: j.ph === 2 }, { t: 'Nimm beide Gangster fest', ok: false, jetzt: j.ph === 3 }], rest: 0, stand: j.ph === 2 && flucht ? Math.min(100, Math.round((flucht.hits / 14) * 100)) : undefined }
  }
  const nav = (): { x: number; z: number } | null => { const j = job; if (!j) return null; if (j.k === 'ziel') return j.ph ? null : yard; if (j.k === 'sniper') return j.ph || !haus ? null : wagen ? wagen : { x: haus.lx + haus.nx * 3, z: haus.lz + haus.nz * 3 }; if (j.ph === 0) return vanPlatz; if (j.ph === 2 && flucht) return { x: flucht.x, z: flucht.z }; const f = figs.find((q) => q.st === 'rennt' || q.st === 'haende'); return f ? { x: f.w.x, z: f.w.z } : null }

  const tick = (dt: number) => {
    const j = job; if (!j) return; const me = d.ich(); j.t += dt
    if (j.k === 'swat-schiessen' || j.k === 'swat-fahren') {
      if (vanP && j.ph === 0) d.van(vanP)
      if (j.ph === 0) { if (j.k === 'swat-fahren' ? !me.fuss && me.kind === 'swat' && !me.mit : me.mit === VAN_ID) { j.ph = 2; j.t = 0; los() } else if (j.t > 240) ende('Der Einsatz läuft ohne dich.', false); if (!job) return }
      const q = flucht
      if (q && j.ph >= 2) {
        const dist = Math.hypot(q.x - me.x, q.z - me.z), soll = j.ph === 3 ? 0 : (j.k === 'swat-fahren' ? (dist < 22 ? 24 : dist > 90 ? 13 : 19) : 16 + ((vanD - q.d) - (24 + Math.sin(j.t * 0.5) * 7)) * 0.6) * (1 - Math.min(0.45, q.hits * 0.03))
        q.v += Math.max(-9 * dt, Math.min(5 * dt, soll - q.v)); q.d += q.v * dt; const s = stelle(q.f, q.d); q.x = s.x; q.z = s.z; q.h = s.h; q.m.position.set(s.x, 0, s.z); q.m.rotation.y = s.h; for (const w of (q.m.userData.wheels ?? []) as G[]) for (const c of w.children) c.rotation.x += (q.v * dt) / 0.36
        if (j.k === 'swat-schiessen') { const v = vanP?.v ?? 0, nv = j.ph === 2 ? Math.min(16, v + 4 * dt) : Math.max(0, v - 8 * dt); vanD += nv * dt; vanP = { ...stelle(q.f, vanD), v: nv }; d.van(vanP) }
        else if (j.ph === 2) { schuss -= dt; if (dist < 45 && schuss <= 0 && me.kind === 'swat' && !me.fuss) { schuss = 0.7; const hit = Math.random() < 0.6; d.spur(me.x, 2.6, me.z, q.x + (hit ? 0 : (Math.random() - 0.5) * 4), 0.7, q.z + (hit ? 0 : (Math.random() - 0.5) * 4)); if (hit) { q.hits += 0.6; d.funken(q.x, 0.6, q.z, 3) } } }
        if (j.ph === 2) { if (q.hits >= 14) stoppen(); else if (j.t > 200 || q.d > q.f.len - 30) { ende('Das Fluchtauto ist entkommen.', false); return } }
        if (j.ph === 3) { if (gefasst >= 2) { ende('Beide Gangster gefasst! Der SWAT ist stolz auf dich.', true); return } if (j.t > 75) { ende('Die Gangster sind entkommen.', false); return } }
      }
    }
    if (j.k === 'ziel') {
      if (j.ph === 0 && me.fuss && Math.hypot(me.x - yard.x, me.z - yard.z) < 7) { j.ph = 1; j.t = 0; d.leih('scout'); ziel = { n: 0, gut: 0, naechste: 2.5 }; for (let i = 0; i < 9; i++) { const g = new THREE.Group(); box(g, stahl, 0.08, 0.8, 0.08, 0, 0.4, 0); box(g, holz, 0.72, 0.95, 0.05, 0, 1.25, 0); for (const [r, m, z] of [[0.3, weiss, 0.03], [0.21, rot, 0.034], [0.12, weiss, 0.038], [0.055, rot, 0.042]] as const) { const c = new THREE.Mesh(new THREE.CircleGeometry(r, 24), m); c.position.set(0, 1.25, -z); c.rotation.y = Math.PI; c.userData.eigen = true; g.add(c) } const x = POLICE.lot.x0 + 6 + (i % 3) * 15, z = POLICE.lot.z0 + 20 + Math.floor(i / 3) * 11 + (i % 2) * 2; g.position.set(x, 0, z); g.rotation.x = -Math.PI / 2; root.add(g); scheiben.push({ m: g, x, y: 0, z, auf: 0, hit: false }) } d.say('Bereit? Triff die Scheiben, sobald sie hochklappen!') }
      if (j.ph === 1) {
        ziel.naechste -= dt; if (ziel.naechste <= 0 && ziel.n < SCHEIBEN) { const f = scheiben.filter((s) => s.auf === 0 && s.m.userData.zu !== true); const s = f[Math.floor(Math.random() * f.length)]; if (s) { s.hit = false; s.auf = 0.01; s.m.userData.t = 0; ziel.n++ } ziel.naechste = 2.3 }
        for (const s of scheiben) { if (s.auf <= 0) continue; const t = (s.m.userData.t = ((s.m.userData.t as number | undefined) ?? 0) + dt), zu = s.hit || t > 3.1; s.auf = zu ? Math.max(0, s.auf - dt * 4) : Math.min(1, s.auf + dt * 5); s.m.rotation.x = -(Math.PI / 2) * (1 - s.auf) }
        if (ziel.n >= SCHEIBEN && scheiben.every((s) => s.auf <= 0)) { const g = ziel.gut; if (g >= TREFFER_NOETIG) { d.bestanden(); ende(`${g} von ${SCHEIBEN} getroffen – bestanden! Du darfst jetzt Scharfschütze sein.`, false) } else ende(`${g} von ${SCHEIBEN} getroffen. Du brauchst ${TREFFER_NOETIG}, versuch es noch mal.`, false); return }
        if (Math.hypot(me.x - yard.x, me.z - yard.z) > 60) { ende('Zielübung abgebrochen.', false); return }
      }
    }
    if (j.k === 'sniper' && haus) {
      const b = haus.b; if (wagen && (!me.fuss || j.ph > 0 || Math.hypot(haus.lx - me.x, haus.lz - me.z) < 40)) wagen = null
      if (klettern) { klettern += dt / 5.5; const top = d.dach(b, haus.lx - haus.nx * 0.75, haus.lz - haus.nz * 0.75), k = Math.min(1, klettern), y = Math.min(top, k * (b.h + 1.2)), rein = Math.max(0, (k - 0.88) / 0.12); d.setFuss({ x: haus.lx + haus.nx * 0.75 * (1 - rein) - haus.nx * 0.75 * rein, z: haus.lz + haus.nz * 0.75 * (1 - rein) - haus.nz * 0.75 * rein, y: rein > 0 ? top + 0.05 : y, h: Math.atan2(-haus.nx, -haus.nz) }); if (k >= 1) { klettern = 0; if (j.ph === 0) { j.ph = 1; j.t = 0; hoch = { x: haus.lx + haus.nx * 0.5, z: haus.lz + haus.nz * 0.5, y: b.h + KISTE }; const kiste = new THREE.Group(); box(kiste, holz, 1.7, 0.12, 1.7, 0, 1.29, 0); for (const e of [-0.7, 0.7]) box(kiste, stahl, 0.08, 1.25, 0.08, e * haus.nz - haus.nx * 0.75, 0.62, e * haus.nx - haus.nz * 0.75); kiste.position.set(hoch.x, b.h, hoch.z); root.add(kiste); d.say('Du bist oben. Zoom mit Z oder rechter Maustaste, atme ruhig und schieß.') } } }
      if (j.ph === 1 && hoch) d.setFuss(hoch) // steht fest auf der Kiste, damit die Brüstung nicht im Weg ist
      if (j.ph === 1) { if (gefasst >= 3) { ende('Alle Geiseln sind frei! Perfekte Schüsse.', true); return } if (alarmT) { alarmT -= dt; if (alarmT <= 0) { ende('Zu langsam: Die Gangster sind mit den Geiseln geflohen.', false); return } } else if (j.t > 110) { ende('Die Zeit ist um. Die Gangster sind geflohen.', false); return } }
      else if (j.t > 300) { ende('Der Auftrag ist abgelaufen.', false); return }
    }
    for (const f of figs) {
      if (f.st === 'liegt') continue; f.t += dt; const u = f.m.userData as Record<string, G | undefined>; let sp = 0
      if (f.st === 'rennt') { f.laufT += dt; const s = f === figs[0] ? 1 : -1, a = Math.atan2(f.w.x - me.x, f.w.z - me.z) + s * 0.5; f.w = d.lauf(f.w, f.w.x + Math.sin(a) * 9, f.w.z + Math.cos(a) * 9, dt); sp = f.w.sp }
      else if (f.art === 'gauner' && f.st === 'steht') { const k = Math.sin(f.t * 0.55) * GEHT, nx = f.ax + k, dx = nx - f.w.x; sp = Math.min(2, Math.abs(dx) / Math.max(dt, 0.001)); f.w = { ...f.w, x: nx, h: Math.cos(f.t * 0.55) > 0 ? Math.PI / 2 : -Math.PI / 2 } }
      f.m.position.set(f.w.x, f.w.y, f.w.z); f.m.rotation.y = f.w.h; f.w.ph += f.st === 'rennt' ? 0 : dt * sp * 2; d.pose(f.m, f.w.ph, sp)
      if (f.st === 'haende' && u.armL && u.armR) { u.armL.rotation.x = u.armR.rotation.x = -2.9 } if (f.art === 'geisel' && u.legL && u.legR) { f.m.position.y -= 0.42; u.legL.rotation.x = u.legR.rotation.x = 0; if (u.kneeL && u.kneeR) u.kneeL.rotation.x = u.kneeR.rotation.x = 1.55; if (u.armL && u.armR) { u.armL.rotation.x = u.armR.rotation.x = -2.6 } }
    }
  }
  return { start, tick, ui, ziel: nav, hinweis, taste, ziele, im: () => !!job, phase: () => job?.ph ?? -1, stop: () => { if (job) ende('Auftrag abgebrochen.', false) }, hindernisse: () => [...(flucht ? [{ x: flucht.x, z: flucht.z, h: flucht.h, v: flucht.v, mesh: flucht.m, kind: 'muscle' }] : [])], dispose: () => { leeren(); scene.remove(root); for (const m of [holz, rot, weiss, stahl]) m.dispose() } }
}
