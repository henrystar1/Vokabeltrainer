import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { BURG, B_TREPPEN, PALAS, SCHAETZE, THRON, TORBAU, TORTUERME, VIERECK, WINDE, burgStand } from './bauwerk'
import { newWalker, stepWalker, type Walker } from './foot'
import type { RitterTyp } from './ritterForm'
type THREE = typeof T
type G = T.Group
/** Schloss Falkenstein: Fallgitter, Höfe voller Ritter, Alarmglocke mit Nachschub, zwei Anführer mit je einem Schlüssel. Wer von den Leuten im Schloss die kleinste Kennung hat, rechnet die Ritter; die anderen bekommen ihre Lage. */
export const RITTER: Record<RitterTyp, { hp: number; v: number; reich: number; schaden: number; takt: number }> = {
  wache: { hp: 130, v: 5, reich: 2, schaden: 13, takt: 1.1 }, axt: { hp: 165, v: 4.6, reich: 2.4, schaden: 20, takt: 1.5 }, garde: { hp: 210, v: 5.4, reich: 2.1, schaden: 18, takt: 1 },
  bogen: { hp: 90, v: 0, reich: 70, schaden: 11, takt: 2.2 }, armbrust: { hp: 110, v: 0, reich: 125, schaden: 20, takt: 3.4 }, vogt: { hp: 600, v: 5.2, reich: 2.4, schaden: 24, takt: 1.05 }, schwarz: { hp: 1000, v: 5.3, reich: 2.8, schaden: 28, takt: 1.15 },
}
const X = BURG.x, Z = BURG.z, Y = BURG.y, O = Y + BURG.o, MAX = 5, WEIT = 125, /** so weit verfolgen Ritter jemanden (von der Schlossmitte aus) */ LEINE = 118
const fern = (t: RitterTyp) => t === 'bogen' || t === 'armbrust', schild = (t: RitterTyp) => t === 'wache' || t === 'garde' || t === 'vogt'
interface Posten { typ: RitterTyp; x: number; z: number; y: number; nx?: number; nz?: number }
const p = (typ: RitterTyp, u: number, v: number, y = Y, nu?: number, nv?: number): Posten => ({ typ, x: X + u, z: Z + v, y, ...(nu === undefined ? {} : { nx: X + nu, nz: Z + nv! }) })
export const POSTEN: ReadonlyArray<Posten> = [
  // vor dem Tor und im unteren Hof
  p('wache', 72, -5), p('wache', 72, 5), p('axt', 84, -3, Y, 84, 4), p('wache', 47, -5), p('wache', 47, 5), p('axt', 34, -10, Y, 34, 7), p('wache', 22, 6, Y, 22, -14), p('axt', 18, -8),
  // oberer Hof: der Burgvogt mit seinen Leuten
  p('vogt', -10, 0, O), p('garde', -3, -6, O), p('garde', -3, 6, O), p('wache', -20, -9, O, -8, -9), p('axt', -20, 8, O, -8, 8),
  // Thronsaal
  p('schwarz', THRON.x - X + 4, 0, O), p('garde', -44, -6, O), p('garde', -44, 6, O), p('garde', -31, -5, O), p('garde', -31, 5, O),
  // Schützen: Tortürme, Terrasse, Laubengang, Balkon, Viereckturm
  ...TORTUERME.map((t): Posten => ({ typ: 'armbrust', x: t.x + 1.5, z: t.z + Math.sign(t.z - Z) * 1.5, y: Y + t.h })), p('bogen', 30, 17.4, Y + 10), p('bogen', 40, 17.4, Y + 10), p('bogen', -14, 12.8, O + 6.5), p('bogen', -2, 12.8, O + 6.5), p('bogen', -10, -14, O + 6.5), { typ: 'armbrust', x: VIERECK.x0 + 2, z: VIERECK.z0 + 2, y: Y + VIERECK.h }, { typ: 'armbrust', x: VIERECK.x1 - 2, z: VIERECK.z0 + 2, y: Y + VIERECK.h },
]
export const VOGT = POSTEN.findIndex((q) => q.typ === 'vogt'), SCHWARZ = POSTEN.findIndex((q) => q.typ === 'schwarz')
/** Hier kommt der Nachschub heraus: Tür des Ritterhauses */
const NACH = { x: X - 8, z: Z + 13 }
/** 0 draußen, 1 unterer Hof, 2 oberer Hof, 3 Thronsaal, 4 Schatzkammer */
export const zone = (x: number, z: number): number => { const u = x - X, v = Math.abs(z - Z); return u > 59 || u < -72 || v > 27 ? 0 : u > 6 ? 1 : u > -26.6 ? 2 : u > -54.6 ? 3 : 4 }
/** Durchgänge zwischen den Bereichen; `t` = halbe Länge */
const TORE = [{ x: X + 59, z: Z, t: 8.6, w: 2 }, { x: X + 10, z: Z, t: 5.4, w: 3.6 }, { x: X - 26.6, z: Z, t: 2, w: 1.4 }, { x: PALAS.wand, z: (PALAS.tuer[0] + PALAS.tuer[1]) / 2, t: 2, w: 1.2 }]
function tor(o: { x: number; z: number }, a: number, b: number): { x: number; z: number } { const rein = b > a, t = TORE[rein ? a : a - 1], s = rein ? -1 : 1; if (Math.abs(o.z - t.z) < t.w && Math.abs(o.x - t.x) < t.t + 1) return { x: t.x + s * (t.t + 1), z: t.z }; return { x: t.x - s * (t.t + 0.4), z: t.z } }
/** Nächstes Laufziel auf dem Weg dorthin: durch Tore und Türen, über die Treppe auf die Terrasse */
export function wegZiel(o: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }): { x: number; z: number } {
  const oben = (r: { x: number; y: number; z: number }) => r.y > Y + 6 && zone(r.x, r.z) === 1, a = zone(o.x, o.z), b = zone(q.x, q.z), t = B_TREPPEN[1], mz = (t.z0 + t.z1) / 2, unten = t.x1 + 1.2
  if (oben(q) && !oben(o) && o.y < Y + 9.8) { if (a !== 1) return tor(o, a, 1); return (o.y > Y + 0.3 && o.z > t.z0 - 0.6) || (Math.abs(o.z - mz) < 1.3 && Math.abs(o.x - unten) < 2.6) ? { x: t.x0 - 2.2, z: mz } : o.x < t.x1 + 0.4 ? { x: unten + 0.8, z: Z + 8.5 } : { x: unten, z: mz } }
  if (o.y > Y + 6 && a === 1) { if (oben(q)) return o.z < Z + 16.6 && o.x > X + 20.8 ? { x: X + 23.5, z: Z + 18 } : q; return o.z > Z + 16 && (o.x < X + 21.6 || o.x > X + 25.4) ? { x: X + 23.5, z: Z + 18 } : o.z > Z + 15.2 ? { x: X + 23.5, z: mz } : { x: t.x1 + 2, z: mz } }
  return a === b ? q : tor(o, a, b)
}
export interface BurgDeps {
  THREE: THREE; scene: T.Scene; id: string; stuecke: G[]
  ich: () => { x: number; y: number; z: number; sp: number; fuss: boolean; ok: boolean; ko: boolean; du: boolean }
  leute: () => Array<{ id: string; name: string; x: number; y: number; z: number; sp: number; fuss: boolean }>
  figur: (typ: RitterTyp, n: number) => G; pose: (m: G, ph: number, sp: number, liegt: number, schlag: number) => void
  sicht: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean
  /** Pfeil */ treffer: (n: number) => void; /** Schwert oder Axt */ hieb: (n: number) => void; say: (s: string) => void; ton: (k: 'alarm' | 'pick' | 'open' | 'jam' | 'punch' | 'bruch' | 'wumms', d: number) => void; funken: (x: number, y: number, z: number, n: number) => void; lohn: (c: number) => void; senden: (p: Record<string, unknown>) => void
}
interface Ritter { i: number; typ: RitterTyp; w: Walker; hp: number; wach: number; ziel: string; cd: number; schlag: number; /** holt zum Erdstoß aus (s) */ stoss: number; sCd: number; tot: number; hin: boolean; warte: number; hak: number; ox: number; oz: number; seite: number; m?: G; tx: number; ty: number; tz: number; th: number; tsp: number }
interface Pfeil { m: T.Mesh; x: number; y: number; z: number; dx: number; dy: number; dz: number; t: number; l: number; d: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), r1 = (v: number) => Math.round(v * 10) / 10
/** Schaden, der durchkommt: Schilde halten von vorn das meiste ab, Explosionen nicht */
export const durch = (typ: RitterTyp, vorn: boolean, schlaegt: boolean, art: 'waffe' | 'knall'): number => (art === 'knall' ? (typ === 'schwarz' || typ === 'vogt' ? 0.6 : 1) : schild(typ) && vorn && !schlaegt ? 0.35 : typ === 'schwarz' ? 0.6 : 1)
export const NACHSCHUB = 12, STEMMEN = 9, /** niemand mehr da: nach dieser Zeit steht alles neu */ LEER = 90000, /** ausgeraubt oder alle besiegt: auch wenn noch jemand herumläuft */ VORBEI = 4 * 60000

export function makeBurg(d: BurgDeps) {
  const { THREE, scene } = d; let ritter: Ritter[] = [], host = '', netT = 0, gemeldet = false, /** Nummer der Runde: alles steht neu da */ runde = 0, /** seit wann ausgeraubt oder alle besiegt */ fertig = 0, /** zuletzt war hier jemand */ zuletzt = 0, gewarnt = false, /** neu dazugekommen: so viele Sekunden noch auf den Stand der anderen warten */ warte = 0, taken = 0, /** gefundene Schlüssel: 1 = Burgvogt, 2 = Schwarzer Ritter */ hab = 0, liegt: Array<{ n: number; x: number; y: number; z: number }> = [], da = false, alarm = false, nach = NACHSCHUB, nachT = 0, diebe = false, stemmt = 0, stemmtAn = false, phase = 0
  const beute: number[] = [], pfeile: Pfeil[] = [], tempo = new Map<string, { x: number; y: number; z: number; vx: number; vy: number; vz: number }>(), pg = new THREE.CylinderGeometry(0.02, 0.02, 0.9, 6).rotateX(Math.PI / 2), pm = new THREE.MeshStandardMaterial({ color: 0xc9b28a, emissive: 0x2a2418 })
  const schluesselG = [0xe05a4a, 0xf2c14a].map((c) => { const q = new THREE.Group(), g = new THREE.MeshStandardMaterial({ color: c, metalness: 0.9, roughness: 0.25, emissive: c, emissiveIntensity: 0.35 }), a = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 20), g), b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), g), e = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), g); a.position.y = 0.3; e.position.set(0.08, -0.2, 0); q.add(a, b, e); q.visible = false; scene.add(q); return q })
  const welleM = new THREE.MeshBasicMaterial({ color: 0xff5a2a, transparent: true, opacity: 0.7, depthWrite: false, side: THREE.DoubleSide }), welle = new THREE.Mesh(new THREE.RingGeometry(0.86, 1, 48).rotateX(-Math.PI / 2), welleM); welle.visible = false; scene.add(welle); let welleT = 9, warnt = 0
  const frisch = (i: number, x = POSTEN[i].x, z = POSTEN[i].z, y = POSTEN[i].y): Ritter => ({ i, typ: POSTEN[i].typ, w: { ...newWalker(x, z, Math.PI / 2, y), hp: 100 }, hp: RITTER[POSTEN[i].typ].hp, wach: 0, ziel: '', cd: 1, schlag: 0, stoss: 0, sCd: 5, tot: 0, hin: false, warte: 2 + (i % 5), hak: 0, ox: x, oz: z, seite: i % 2 ? 1 : -1, tx: x, ty: y, tz: z, th: Math.PI / 2, tsp: 0 })
  const neu = (): Ritter[] => POSTEN.map((_, i) => frisch(i)), weg = (r: Ritter) => { if (r.m) scene.remove(r.m); r.m = undefined }
  const start = (n: number) => { ritter.forEach(weg); ritter = neu(); runde = n; fertig = 0; taken = 0; hab = 0; liegt = []; burgStand.tuer = 0; burgStand.tor = 0; alarm = false; nach = NACHSCHUB; diebe = false; stemmt = 0; phase = 0; gewarnt = false; zuletzt = Date.now() }
  const benutzt = () => alarm || diebe || taken > 0 || hab > 0 || burgStand.tor > 0 || ritter.some((r) => r.tot > 0)
  const leben = () => ritter.filter((r) => r.tot <= 0).length, wert = () => beute.reduce((s, i) => s + SCHAETZE[i].wert, 0), nah = (q: { x: number; z: number }, r: number) => Math.hypot(q.x - X, q.z - Z) < r, drin = (q: { x: number; z: number }) => zone(q.x, q.z) > 0
  const bits = (): Record<string, unknown> => ({ k: 'b', r: runde, t: taken, d: burgStand.tuer, g: burgStand.tor, h: hab, s: liegt.map((q) => [q.n, r1(q.x), r1(q.y), r1(q.z)]), n: nach, a: (alarm ? 1 : 0) | (diebe ? 2 : 0) }), melde = () => d.senden(bits()), lage = () => ({ ...bits(), e: ritter.map((r) => [r.i, r1(r.w.x), r1(r.w.y), r1(r.w.z), Math.round(r.w.h * 100) / 100, r1(r.w.sp), r.tot > 0 ? 0 : Math.max(1, Math.round(r.hp)), r.stoss > 0 ? 2 : r.schlag > 0.25 ? 1 : 0]) }), weit = (q: { x: number; z: number }) => Math.hypot(d.ich().x - q.x, d.ich().z - q.z)
  const laeute = () => { if (alarm) return; alarm = true; nachT = 14; for (const r of ritter) if (weit(r.w) < 45) r.wach = 15; d.ton('alarm', 0); d.say('Die Alarmglocke läutet! Aus dem Ritterhaus kommt Nachschub, bis der Burgvogt im oberen Hof besiegt ist.') }
  const fall = (r: Ritter) => { r.tot = 0.01; r.stoss = 0; d.ton('bruch', weit(r.w)); if (r.i === VOGT || r.i === SCHWARZ) { const n = r.i === VOGT ? 1 : 2; if (!(hab & n)) liegt.push({ n, x: r.w.x, y: r.w.y, z: r.w.z }); d.say(n === 1 ? 'Der Burgvogt ist besiegt! Der Nachschub hört auf. Nimm seinen Schlüssel.' : 'Der Schwarze Ritter ist besiegt! Nimm seinen Schlüssel.'); if (n === 1) nach = 0; melde() } if (!leben()) d.say('Alle Ritter sind besiegt. Das Schloss gehört euch!') }
  /** bis zu n besiegte Ritter kommen wieder, mit Gardisten zuerst */
  const ruf = (n: number, x: number, z: number, y: number, nur?: RitterTyp): number => { let k = 0; for (const r of [...ritter].sort((a, b) => (b.typ === 'garde' ? 1 : 0) - (a.typ === 'garde' ? 1 : 0))) { if (k >= n) break; if (r.tot < 3 || fern(r.typ) || r.i === VOGT || r.i === SCHWARZ || (nur && r.typ !== nur)) continue; weg(r); const a = k * 1.7; ritter[r.i] = { ...frisch(r.i, x + Math.sin(a) * 1.4 * (k ? 1 : 0), z - (k ? 0.6 : 0), y), wach: 20 }; k++ } return k }
  const trifft = (r: Ritter, n: number, von: string, art: 'waffe' | 'knall' = 'waffe') => {
    if (r.tot > 0) return; const P = von === d.id ? d.ich() : d.leute().find((q) => q.id === von), vorn = !!P && Math.abs(wrap(Math.atan2(P.x - r.w.x, P.z - r.w.z) - r.w.h)) < 0.95, k = von ? durch(r.typ, vorn, r.schlag > 0 || r.stoss > 0, art) : 1, leute = 1 + d.leute().filter((q) => nah(q, 110)).length
    if (k < 0.5) { d.funken(r.w.x + Math.sin(r.w.h) * 0.5, r.w.y + 1.1, r.w.z + Math.cos(r.w.h) * 0.5, 4); d.ton('jam', weit(r.w)) } r.hp -= (n * k) / (1 + 0.35 * (leute - 1)); r.wach = 20; if (von) r.ziel = von; for (const q of ritter) if (q.tot <= 0 && Math.hypot(q.w.x - r.w.x, q.w.z - r.w.z) < 26) q.wach = Math.max(q.wach, 12); if (von) laeute(); if (r.hp <= 0) fall(r)
  }
  const mach = (r: Ritter, n: number, art: 'waffe' | 'knall') => { if (host === d.id) trifft(r, n, d.id, art); else d.senden({ k: 'bt', i: r.i, d: r1(n), a: art === 'knall' ? 1 : 0 }) }
  const zielListe = () => ritter.filter((r) => r.tot <= 0 && r.m).map((r) => ({ x: r.w.x, y: r.w.y + 0.95, z: r.w.z, r: 0.85, hit: (n: number) => mach(r, n, 'waffe') }))
  const schade = (id: string, n: number) => { if (id === d.id) { d.hieb(n); d.ton('punch', 0) } else d.senden({ k: 'bd', to: id, d: n }) }
  const schiess = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, schaden: number) => { const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, m = new THREE.Mesh(pg, pm); m.position.set(a.x, a.y, a.z); m.lookAt(b.x, b.y, b.z); if (schaden > 15) m.scale.setScalar(1.5); scene.add(m); pfeile.push({ m, ...a, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, dz: (b.z - a.z) / l, t: 0, l, d: schaden }); d.ton('jam', weit(a)) }
  const erdstoss = (x: number, y: number, z: number) => { welle.position.set(x, y + 0.12, z); welleT = 0; d.ton('wumms', weit({ x, z })); const q = d.ich(); if (q.ok && !q.ko && Math.hypot(q.x - x, q.z - z) < 6.5 && q.y < y + 0.7 && q.y > y - 1) d.hieb(30) }
  interface Ziel { id: string; x: number; y: number; z: number; sp: number }
  const rechne = (dt: number, Zi: Ziel[]) => {
    for (const q of Zi) { const v = tempo.get(q.id); if (v) { const k = Math.min(1, dt * 5), c = (n: number) => Math.max(-60, Math.min(60, n)); v.vx += (c((q.x - v.x) / dt) - v.vx) * k; v.vy += (c((q.y - v.y) / dt) - v.vy) * k; v.vz += (c((q.z - v.z) / dt) - v.vz) * k; v.x = q.x; v.y = q.y; v.z = q.z } else tempo.set(q.id, { x: q.x, y: q.y, z: q.z, vx: 0, vy: 0, vz: 0 }) }
    if (alarm && nach > 0 && Zi.some((q) => nah(q, 80))) { nachT -= dt; if (nachT <= 0) { nachT = 20; const k = ruf(Math.min(3, nach), NACH.x, NACH.z, O); nach -= k; if (k) { d.ton('alarm', 25); melde() } } }
    const chef = ritter[SCHWARZ]; if (chef.tot <= 0) { const a = chef.hp / RITTER.schwarz.hp; if ((phase === 0 && a < 0.66) || (phase === 1 && a < 0.33)) { phase++; const k = ruf(3, X - 50, Z + 6, O, 'garde'); if (k) d.say('Der Schwarze Ritter ruft seine Garde zurück!') } }
    for (const r of ritter) {
      if (r.tot > 0) continue; const T0 = RITTER[r.typ], o = r.w, P = POSTEN[r.i], f = fern(r.typ); r.cd -= dt; r.sCd -= dt; r.wach = Math.max(0, r.wach - dt)
      if (r.stoss > 0) { r.stoss -= dt; if (r.stoss <= 0) { erdstoss(o.x, o.y, o.z); d.senden({ k: 'bs', a: [r1(o.x), r1(o.y), r1(o.z)] }); r.cd = 0.8 } continue }
      let best: Ziel | null = null, bd = 1e9, bs = false; for (const q of Zi) { const e = Math.hypot(q.x - o.x, q.z - o.z), h = Math.abs(q.y - o.y); if (e > (f ? T0.reich : r.wach > 0 ? 75 : 24)) continue; if (!f && (!nah(q, LEINE) || (h > 7 && q.y > o.y + 12))) continue; if ((r.i === VOGT || r.i === SCHWARZ) && !drin(q)) continue; // die Anführer bleiben im Schloss
         const s = d.sicht(o.x, o.y + 1.5, o.z, q.x, q.y + 1.1, q.z); if (!s && (f || (r.wach <= 0 && !(e < 6 && h < 2)))) continue; const k = e + (q.id === r.ziel ? -4 : 0) + (s ? 0 : 6); if (k < bd) { bd = k; best = q; bs = s } }
      if (best && r.wach <= 0) { d.ton('alarm', Math.max(12, bd)); for (const q of ritter) if (Math.hypot(q.w.x - o.x, q.w.z - o.z) < 26) q.wach = Math.max(q.wach, 12); if (drin(best) || best.y > Y + 4) laeute() }
      let gx = P.x, gz = P.z, geh = false, blick = o.h
      if (best) {
        r.wach = Math.max(r.wach, 10); r.ziel = best.id; const e = Math.hypot(best.x - o.x, best.z - o.z), hoch = Math.abs(best.y - o.y); blick = Math.atan2(best.x - o.x, best.z - o.z)
        if (f) { if (r.cd <= 0 && bs) { // vorhalten: Schützen zielen dorthin, wo man gleich ist
          r.cd = T0.takt * (0.8 + Math.random() * 0.45); r.schlag = 0.45; const v = tempo.get(best.id), t = Math.hypot(e, best.y - o.y) / 58, k = Math.random() < 0.6 ? 1 : 0.3, g = Math.random() < 0.62 ? 0.3 : 1.5, a = { x: o.x + Math.sin(blick) * 0.6, y: o.y + 1.5, z: o.z + Math.cos(blick) * 0.6 }, b = { x: best.x + (v?.vx ?? 0) * t * k + (Math.random() - 0.5) * g, y: best.y + 1.1 + (v?.vy ?? 0) * t * k * 0.8 + (Math.random() - 0.5) * g * 0.4, z: best.z + (v?.vz ?? 0) * t * k + (Math.random() - 0.5) * g }; schiess(a, b, T0.schaden); d.senden({ k: 'bp', a: [a.x, a.y, a.z, b.x, b.y, b.z].map(r1), d: T0.schaden }) } }
        else {
          const g = wegZiel(o, best); gx = g.x; gz = g.z; geh = e > T0.reich * 0.72 || hoch > 1.6
          if (r.typ === 'schwarz' && r.sCd <= 0 && e < 6 && hoch < 2) { r.sCd = 7 + Math.random() * 3; r.stoss = 0.95; r.schlag = 0; continue }
          // höchstens zwei schlagen kurz nacheinander auf denselben ein, sonst hätte man keine Chance auszuweichen
          if (r.cd <= 0 && e < T0.reich && hoch < 1.6 && bs && ritter.filter((k) => k !== r && !fern(k.typ) && k.ziel === best!.id && k.schlag > 0).length < 2) { r.cd = T0.takt * (0.85 + Math.random() * 0.4); r.schlag = 0.45; schade(best.id, T0.schaden) }
          // Garde und Anführer verlassen ihren Bereich nicht
          if ((r.i === SCHWARZ || (r.typ === 'garde' && P.x < X - 26)) && zone(best.x, best.z) < 2 && zone(o.x, o.z) <= 3 && !diebe) { gx = X - 29; gz = Z + (P.z - Z) * 0.6; geh = Math.hypot(gx - o.x, gz - o.z) > 1 && zone(o.x, o.z) === 3 }
        }
      } else if (!f) {
        // Streife zwischen zwei Punkten, danach zurück auf den Posten; Anführer erholen sich dabei
        if (r.i === VOGT || r.i === SCHWARZ) r.hp = Math.min(T0.hp, r.hp + T0.hp * 0.05 * dt)
        r.warte -= dt; if (r.warte <= 0 && P.nx !== undefined) { r.hin = !r.hin; r.warte = 8 + Math.random() * 6 } const q = r.hin && P.nx !== undefined ? { x: P.nx, y: P.y, z: P.nz! } : { x: P.x, y: P.y, z: P.z }; if (Math.hypot(q.x - o.x, q.z - o.z) > 0.8) { const g = wegZiel(o, q); gx = g.x; gz = g.z; geh = true } else blick = Math.PI / 2
      }
      let a = geh ? Math.atan2(gx - o.x, gz - o.z) : blick; r.hak += dt; if (r.hak > 0.8) { if (geh && Math.hypot(o.x - r.ox, o.z - r.oz) < 0.5) { r.seite = -r.seite; r.hak = -0.6 } else r.hak = 0; r.ox = o.x; r.oz = o.z } if (r.hak < 0 && geh) a += r.seite * 1.3
      if (geh) { let dx = 0, dz = 0; for (const q of ritter) if (q !== r && q.tot <= 0) { const ex = o.x - q.w.x, ez = o.z - q.w.z, l = Math.hypot(ex, ez); if (l < 1.2 && l > 0.01) { dx += (ex / l) * (1.2 - l); dz += (ez / l) * (1.2 - l) } } if (dx || dz) a = Math.atan2(Math.sin(a) + dx * 1.5, Math.cos(a) + dz * 1.5) }
      o.h += wrap(a - o.h) * Math.min(1, dt * 8); r.w = f || (!geh && o.sp < 0.05) ? { ...o, sp: 0 } : { ...stepWalker({ ...o, stun: 0 }, { fwd: geh, back: false, left: false, right: false, pace: (best ? T0.v : 1.6) / 4.4 }, dt), hp: 100 }
    }
  }
  const beiTuer = () => { const q = d.ich(), t = TORE[3]; return Math.hypot(q.x - t.x, q.z - t.z) < 3 && Math.abs(q.y - O) < 2 }, amGitter = () => { const q = d.ich(); return burgStand.tor < 0.7 && Math.abs(q.x - TORBAU.gitter) < 3.2 && Math.abs(q.z - Z) < 3.2 && Math.abs(q.y - Y) < 2 }
  const stueck = (): number => { const q = d.ich(); return SCHAETZE.findIndex((s, i) => !(taken & (1 << i)) && Math.hypot(s.x - q.x, s.z - q.z) < 1.9 && Math.abs(q.y - O) < 2) }
  const oeffne = (t: string) => { burgStand.tor = 1; stemmt = 0; stemmtAn = false; d.ton('open', 0); d.say(t); melde() }
  const aktion = (): { t: string; tu: () => void } | null => {
    const q = d.ich(); if (!q.fuss || !q.ok || !da || !ritter.length) return null
    const s = liegt.find((k) => Math.hypot(k.x - q.x, k.z - q.z) < 2.2 && Math.abs(k.y - q.y) < 2); if (s) return { t: 'Schlüssel aufheben (G)', tu: () => { hab |= s.n; liegt = liegt.filter((k) => k !== s); d.ton('pick', 0); d.say(hab === 3 ? 'Du hast beide Schlüssel! Die Schatzkammer liegt hinter dem Thronsaal, rechts vom Thron.' : s.n === 1 ? 'Das ist der erste Schlüssel. Den zweiten hat der Schwarze Ritter im Thronsaal.' : 'Das ist der zweite Schlüssel. Den ersten hat der Burgvogt im oberen Hof.'); melde() } }
    if (!nah(q, 95)) return null
    if (burgStand.tuer < 0.7 && beiTuer() && zone(q.x, q.z) === 4) return { t: 'Tür von innen öffnen (G)', tu: () => { burgStand.tuer = 1; d.ton('open', 0); melde() } }
    if (burgStand.tor < 0.7 && Math.hypot(q.x - WINDE.x, q.z - WINDE.z) < 2.6 && Math.abs(q.y - WINDE.y) < 2) return { t: 'Fallgitter hochwinden (G)', tu: () => oeffne('Das Fallgitter ist oben!') }
    if (amGitter()) return stemmtAn ? null : { t: 'Fallgitter hochstemmen (G)', tu: () => { stemmtAn = true; d.ton('jam', 0); laeute() } }
    if (burgStand.tuer < 0.7 && beiTuer()) return hab === 3 ? { t: 'Schatzkammer aufschließen (G)', tu: () => { burgStand.tuer = 1; d.ton('open', 0); d.say('Die Schatzkammer ist offen!'); melde() } } : { t: hab ? 'Zwei Schlösser: Ein Schlüssel fehlt noch' : 'Zwei Schlösser: Burgvogt und Schwarzer Ritter haben die Schlüssel', tu: () => d.ton('jam', 0) }
    if (burgStand.tuer > 0.7) { const i = stueck(); if (i >= 0) return beute.length >= MAX ? { t: `Mehr kannst du nicht tragen (${wert()} Coins)`, tu: () => d.say('Bring deine Beute erst aus dem Schloss.') } : { t: `${SCHAETZE[i].name} nehmen (G)`, tu: () => { taken |= 1 << i; beute.push(i); d.ton('pick', 0); d.say(`${SCHAETZE[i].name}: ${SCHAETZE[i].wert} Coins, wenn du damit aus dem Schloss kommst.`); if (!diebe) { diebe = true; burgStand.tor = 0; if (host === d.id) ruf(8, X + 2, Z, O); d.ton('alarm', 0); d.say('Diebe im Schloss! Das Fallgitter fällt, und neue Wachen sind da. Kämpf dich hinaus!'); d.senden({ ...bits(), v: 1 }) } else melde() } } }
    return null
  }
  return {
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, ziele: zielListe,
    faust: (x: number, z: number, h: number, n: number): boolean => { const f = zielListe().find((q) => Math.hypot(q.x - x, q.z - z) < 2.5 && Math.abs(q.y - 0.95 - d.ich().y) < 2 && Math.abs(wrap(Math.atan2(q.x - x, q.z - z) - h)) < 1.2); if (!f) return false; f.hit(n); return true },
    druck: (x: number, y: number, z: number, r: number) => { for (const q of ritter) if (q.tot <= 0 && q.m) { const e = Math.hypot(q.w.x - x, q.w.y + 1 - y, q.w.z - z); if (e < r) mach(q, 190 * (1 - e / (r * 1.2)), 'knall') } if (da && burgStand.tor < 0.7 && Math.hypot(x - TORBAU.gitter, y - Y - 2, z - Z) < r * 0.8 + 1.5) oeffne('Das Fallgitter ist aufgesprengt!') },
    tick: (dt: number) => {
      const q = d.ich(), dran = nah(q, 190)
      // Beute in Sicherheit oder verloren
      if (beute.length && q.ko) { for (const i of beute) taken &= ~(1 << i); beute.length = 0; d.say('Du hast deine Beute verloren.'); melde() }
      if (beute.length && !nah(q, WEIT)) { const c = Math.min(600, Math.max(100, wert())); beute.length = 0; d.say('Geschafft! Der Schatz ist in Sicherheit.'); d.lohn(c) }
      if (!dran) { if (da && !nah(q, 230)) { da = false; ritter.forEach(weg); for (const s of schluesselG) s.visible = false; for (const f of pfeile) scene.remove(f.m); pfeile.length = 0; welle.visible = false } else if (!da) return } else if (!da) {
        da = true; warte = 0
        if (d.leute().some((k) => nah(k, 190))) { runde = 0; ritter = neu(); warte = 3; d.senden({ k: 'bh' }) } else if (!ritter.length || Date.now() - zuletzt > LEER) start(runde + 1)
      }
      if (!ritter.length) return
      if (warte > 0) { warte = Math.max(0, warte - dt); if (!warte && !runde) start(1) }
      const L = d.leute().filter((k) => nah(k, 190)), h = warte ? '' : [d.id, ...L.map((k) => k.id)].sort()[0]; host = h; const chef = host === d.id
      if (!gemeldet && nah(q, 125) && q.fuss) { gemeldet = true; if (leben()) d.say('Schloss Falkenstein: Das Fallgitter ist unten. Stemm es hoch, spreng es auf, oder such einen anderen Weg hinein.') } if (!nah(q, 180)) gemeldet = false
      if (stemmtAn) { if (!amGitter() || q.ko || !q.fuss) { stemmtAn = false; stemmt = 0 } else { const a = Math.floor(stemmt * 2); stemmt += dt; if (Math.floor(stemmt * 2) !== a) d.ton('jam', 0); if (stemmt > STEMMEN) oeffne('Das Fallgitter ist oben. Hinein!') } }
      if (chef) {
        rechne(dt, [...(q.ok && !q.ko ? [{ id: d.id, x: q.x, y: q.y, z: q.z, sp: q.sp }] : []), ...L].filter((k) => nah(k, 170)))
        // Zurücksetzen: wenn niemand mehr da ist, und einige Zeit nachdem alles geholt oder besiegt wurde
        const jetzt = Date.now(); if (nah(q, 130) || L.some((k) => nah(k, 130))) zuletzt = jetzt; if (!fertig && (!leben() || taken === 255 || (diebe && burgStand.tuer > 0.7))) fertig = jetzt
        if (fertig && !gewarnt && jetzt - fertig > VORBEI - 30000) { gewarnt = true; d.say('In 30 Sekunden kommen neue Ritter ins Schloss, und die Schatzkammer wird wieder gefüllt.'); d.senden({ k: 'bw' }) }
        if ((jetzt - zuletzt > LEER && benutzt()) || (fertig && jetzt - fertig > VORBEI)) { start(runde + 1); melde(); if (nah(q, 130)) d.say('Das Schloss ist wieder voll bewacht.') }
        netT -= dt; if (netT <= 0 && L.length) { netT = 0.24; d.senden(lage()) }
      }
      for (const r of ritter) {
        const o = r.w; r.schlag = Math.max(0, r.schlag - dt); if (r.tot > 0) r.tot += dt
        if (!chef && r.tot <= 0) { const k = Math.min(1, dt * 8), l = Math.hypot(r.tx - o.x, r.tz - o.z); o.x += (r.tx - o.x) * (l > 8 ? 1 : k); o.y += (r.ty - o.y) * (l > 8 ? 1 : k); o.z += (r.tz - o.z) * (l > 8 ? 1 : k); o.h += wrap(r.th - o.h) * k; o.sp = r.tsp; o.ph += Math.min(7, o.sp) * dt * 1.7 }
        const e = Math.hypot(o.x - q.x, o.z - q.z); if (r.tot > 8) { weg(r); continue } if (!r.m) { if (e > 175) continue; r.m = d.figur(r.typ, 700 + r.i); if (r.typ === 'schwarz') r.m.scale.setScalar(1.22); else if (r.typ === 'vogt') r.m.scale.setScalar(1.14); scene.add(r.m) }
        r.m.visible = e < 170; if (!r.m.visible) continue; r.m.position.set(o.x, o.y - Math.max(0, r.tot - 6.5) * 0.5, o.z); r.m.rotation.y = o.h; d.pose(r.m, o.ph, r.tot > 0 ? 0 : o.sp, r.tot > 0 ? 1 : 0, r.stoss > 0 ? 0.32 : r.schlag > 0 ? 1 - r.schlag / 0.45 : 9)
      }
      { const c = ritter[SCHWARZ]; if (c.stoss > 0 && warnt <= 0) { warnt = 2; if (Math.hypot(c.w.x - q.x, c.w.z - q.z) < 9) d.say('Er holt zum Erdstoß aus: Spring oder lauf weg!') } warnt -= dt; welleT += dt; welle.visible = welleT < 0.5; if (welle.visible) { welle.scale.setScalar(0.5 + welleT * 13); welleM.opacity = 0.75 * (1 - welleT / 0.5) } }
      for (let i = pfeile.length - 1; i >= 0; i--) { const f = pfeile[i], s = 58 * dt; f.t += s; f.x += f.dx * s; f.y += f.dy * s; f.z += f.dz * s; f.m.position.set(f.x, f.y, f.z); const hier = Math.hypot(f.x - q.x, f.z - q.z) < 0.85 && f.y > q.y - 0.1 && f.y < q.y + (q.du ? 1.1 : 1.95); if (hier && q.ok) d.treffer(f.d); if (hier || f.t > f.l + 30 || (f.t > 2 && !d.sicht(f.x - f.dx * s, f.y - f.dy * s, f.z - f.dz * s, f.x, f.y, f.z))) { scene.remove(f.m); pfeile.splice(i, 1) } }
      d.stuecke.forEach((g, i) => { g.visible = !(taken & (1 << i)) }); schluesselG.forEach((g, i) => { const k = liegt.find((s) => s.n === i + 1); g.visible = !!k; if (k) { g.position.set(k.x, k.y + 0.75 + Math.sin(Date.now() / 300) * 0.08, k.z); g.rotation.y += dt * 2 } })
    },
    empfang: (m: Record<string, unknown>, u: string) => {
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0), z = (v: unknown, k: number): v is number[] => Array.isArray(v) && v.length === k && v.every((e) => typeof e === 'number' && Math.abs(e) < 4000)
      if (m.k === 'bt' && host === d.id) { const r = ritter[n(m.i)], k = n(m.d); if (r && k > 0 && k <= 500) trifft(r, k, u, m.a === 1 ? 'knall' : 'waffe') }
      else if (m.k === 'bd' && m.to === d.id) { const k = n(m.d); if (k > 0 && k <= 40 && d.leute().some((q) => q.id === u && nah(q, 190))) d.hieb(k) }
      else if (m.k === 'bp' && z(m.a, 6) && da && pfeile.length < 60) { const a = m.a; schiess({ x: a[0], y: a[1], z: a[2] }, { x: a[3], y: a[4], z: a[5] }, Math.max(1, Math.min(25, n(m.d)))) }
      else if (m.k === 'bs' && z(m.a, 3) && da && u === host) erdstoss(m.a[0], m.a[1], m.a[2])
      else if (m.k === 'bh') { if (da && !warte && runde) d.senden(lage()) }
      else if (m.k === 'bw') { if (da && u === host) d.say('In 30 Sekunden kommen neue Ritter ins Schloss, und die Schatzkammer wird wieder gefüllt.') }
      else if (m.k === 'b') {
        const r = n(m.r), vomChef = !!m.e; if (r > runde && r < 1e6) { if (da) start(r); else runde = r } if (r < runde) return
        const t = n(m.t) & 255; taken = vomChef ? t : beute.length ? taken | t : t; if (n(m.d) > burgStand.tuer) burgStand.tuer = Math.min(1, n(m.d)); burgStand.tor = n(m.g) > 0.7 ? 1 : 0; hab = (hab | n(m.h)) & 3; nach = Math.max(0, Math.min(NACHSCHUB, n(m.n))); liegt = Array.isArray(m.s) ? (m.s as unknown[]).slice(0, 2).filter((q): q is number[] => z(q, 4)).map((q) => ({ n: q[0], x: q[1], y: q[2], z: q[3] })).filter((q) => (q.n === 1 || q.n === 2) && !(hab & q.n)) : []
        const a = n(m.a); if (a & 1 && !alarm) { alarm = true; if (da) { d.ton('alarm', 0); d.say('Die Alarmglocke läutet! Aus dem Ritterhaus kommt Nachschub, bis der Burgvogt im oberen Hof besiegt ist.') } } if (a & 2 && !diebe) { diebe = true; if (da) d.say('Diebe im Schloss! Das Fallgitter fällt, und neue Wachen sind da. Kämpft euch hinaus!') } if (m.v === 1 && host === d.id && da) ruf(8, X + 2, Z, O)
        const erst = warte > 0; if (Array.isArray(m.e) && (u === host || erst) && da) for (const e of (m.e as unknown[]).slice(0, POSTEN.length)) { if (!z(e, 8)) continue; const [i, x, y, zz, h, sp, hp, sl] = e; let q = ritter[i]; if (!q) continue; if (hp > 0 && q.tot > 0) { weg(q); q = ritter[i] = frisch(i, x, zz, y) } Object.assign(q, { tx: x, ty: y, tz: zz, th: h, tsp: sp, hp }); if (hp <= 0 && q.tot <= 0) q.tot = 0.01; if (sl === 1 && q.schlag <= 0) q.schlag = 0.45; q.stoss = sl === 2 ? 0.3 : 0; if (erst) { Object.assign(q.w, { x, y, z: zz, h }); if (hp <= 0) q.tot = 9 } }
        if (erst && vomChef) { warte = 0; const a0 = ritter[SCHWARZ].hp / RITTER.schwarz.hp; phase = a0 < 0.33 ? 2 : a0 < 0.66 ? 1 : 0 }
      }
    },
    ui: (): EinsatzUi | null => {
      const q = d.ich(); if (!ritter.length || (!nah(q, 105) && !beute.length)) return null; if (stemmtAn) return { titel: 'Fallgitter hochstemmen', frage: false, rest: 0, funk: 'Bleib am Gitter stehen und halte durch!', schritte: [], stand: Math.round((stemmt / STEMMEN) * 100) }
      const n = leben(), offen = burgStand.tuer > 0.7, rein = burgStand.tor > 0.7 || drin(q) || offen, b = zone(q.x, q.z) === 3 && ritter[SCHWARZ].tot <= 0 ? SCHWARZ : zone(q.x, q.z) === 2 && ritter[VOGT].tot <= 0 ? VOGT : -1
      const S: Array<[string, boolean]> = [['Komm am Fallgitter vorbei', rein || diebe], ['Burgvogt im oberen Hof: erster Schlüssel', !!(hab & 1)], ['Schwarzer Ritter im Thronsaal: zweiter Schlüssel', !!(hab & 2)], ['Schließ die Schatzkammer auf', offen], ['Bring den Schatz hinaus', false]], j = S.findIndex((s) => !s[1])
      return { titel: BURG.name, frage: false, rest: 0, funk: beute.length ? `Beute: ${beute.length} von ${MAX}, ${wert()} Coins. Bring sie aus dem Schloss!` : b >= 0 ? `${b === VOGT ? 'Burgvogt' : 'Schwarzer Ritter'}: ${Math.ceil((ritter[b].hp / RITTER[POSTEN[b].typ].hp) * 100)} % Leben` : `Ritter übrig: ${n}`, schritte: S.map(([t, ok], i) => ({ t, ok, jetzt: i === j })), stand: b >= 0 ? Math.round((1 - ritter[b].hp / RITTER[POSTEN[b].typ].hp) * 100) : Math.round((1 - n / ritter.length) * 100) }
    },
    /** Tasche nach dem Tod: die Schätze bleiben aus der Kammer weg */ geben: () => beute.splice(0), nehmen: (l: number[]) => { beute.push(...l.filter((i) => SCHAETZE[i] && !beute.includes(i))) },
    dev: () => ({ ritter, runde, taken, beute, liegt, hab, host, trifft, alarm, nach, diebe, start }), dispose: () => { ritter.forEach(weg); for (const s of schluesselG) scene.remove(s); scene.remove(welle); for (const f of pfeile) scene.remove(f.m); burgStand.tuer = 0; burgStand.tor = 0 },
  }
}
