import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { BURG, B_TREPPEN, ECKTUERME, PALAS, SCHAETZE, THRON, TORTUERME, burgStand } from './bauwerk'
import { newWalker, stepWalker, type Walker } from './foot'
import type { RitterTyp } from './ritterForm'
type THREE = typeof T
type G = T.Group
/** Schloss Falkenstein: Ritter bewachen die Schatzkammer. Wer von den Leuten im Schloss die kleinste Kennung hat, rechnet die Ritter; die anderen bekommen ihre Lage. */
export const RITTER: Record<RitterTyp, { hp: number; v: number; reich: number; schaden: number; takt: number }> = { wache: { hp: 100, v: 4.3, reich: 1.9, schaden: 12, takt: 1.15 }, axt: { hp: 130, v: 3.9, reich: 2.3, schaden: 18, takt: 1.6 }, bogen: { hp: 60, v: 0, reich: 58, schaden: 10, takt: 2.6 }, schwarz: { hp: 420, v: 4.6, reich: 2.6, schaden: 24, takt: 1.25 } }
const TYPEN: RitterTyp[] = ['wache', 'axt', 'bogen', 'schwarz'], X = BURG.x, Z = BURG.z, MAX = 4, RUHE = 10 * 60000, WEIT = 95
/** Posten: Ort, Höhe, wohin er zwischendurch geht */
export const POSTEN: ReadonlyArray<{ typ: RitterTyp; x: number; z: number; y: number; nx?: number; nz?: number }> = [
  { typ: 'wache', x: X + 65, z: Z - 6, y: 0 }, { typ: 'wache', x: X + 65, z: Z + 6, y: 0 }, { typ: 'axt', x: X + 40, z: Z - 8, y: 0, nx: X + 40, nz: Z + 10 }, { typ: 'wache', x: X + 26, z: Z + 16, y: 0, nx: X + 26, nz: Z - 20 }, { typ: 'axt', x: X + 4, z: Z - 30, y: 0, nx: X + 4, nz: Z - 6 }, { typ: 'wache', x: X + 4, z: Z + 30, y: 0, nx: X + 4, nz: Z + 6 }, { typ: 'wache', x: X - 5, z: Z - 5, y: 0 }, { typ: 'wache', x: X - 5, z: Z + 5, y: 0 },
  { typ: 'wache', x: X - 13, z: Z - 9, y: 0 }, { typ: 'axt', x: X - 13, z: Z + 9, y: 0 }, { typ: 'wache', x: X - 30, z: Z + 11, y: 0 }, { typ: 'schwarz', x: THRON.x + 3.4, z: THRON.z, y: 0 },
  ...[ECKTUERME[2], ECKTUERME[3], ...TORTUERME].map((t) => ({ typ: 'bogen' as const, x: t.x + (t.r > 5 ? 0 : -1), z: t.z, y: BURG.mauer })),
]
/** 0 draußen, 1 Hof, 2 Thronsaal, 3 Schatzkammer */
export const zone = (x: number, z: number): number => (x > PALAS.x0 && x < PALAS.x1 && z > PALAS.z0 && z < PALAS.z1 ? (x < PALAS.wand ? 3 : 2) : Math.abs(x - X) < BURG.r && Math.abs(z - Z) < BURG.r ? 1 : 0)
const TORE = [{ x: X + BURG.r, z: Z }, { x: PALAS.x1 - 0.6, z: Z }, { x: PALAS.wand, z: (PALAS.tuer[0] + PALAS.tuer[1]) / 2 }]
/** Nächstes Laufziel auf dem Weg dorthin: durch Tore und Türen, über die Treppe auf die Mauer */
export function wegZiel(o: { x: number; y: number; z: number }, q: { x: number; y: number; z: number }): { x: number; z: number } {
  const aufM = (p: { x: number; y: number; z: number }) => p.y > 4 && Math.abs(p.x - X) < BURG.r + 3 && Math.abs(p.z - Z) < BURG.r + 3, a = zone(o.x, o.z) || (aufM(o) ? 1 : 0), b = zone(q.x, q.z) || (aufM(q) ? 1 : 0)
  if (q.y > 4 && b < 2 && o.y < BURG.mauer - 0.2) { if (a !== 1) return tor(o, a, 1); const t = B_TREPPEN.reduce((m, f) => (Math.abs((f.z0 + f.z1) / 2 - q.z) < Math.abs((m.z0 + m.z1) / 2 - q.z) ? f : m)), mz = (t.z0 + t.z1) / 2, unten = t.x0 - 1.2; return o.y > 0.25 || (Math.abs(o.z - mz) < 0.9 && Math.abs(o.x - unten) < 2.4) ? { x: t.x1 + 2, z: mz } : o.x > unten + 0.5 ? { x: unten - 0.5, z: mz - Math.sign(mz - Z) * 5.6 } : { x: unten, z: mz } }
  // vom Treppenabsatz erst nach außen auf die Mauer
  if (q.y > 4 && o.y > 4 && b < 2 && Math.abs(o.z - Z) < BURG.r - 1.2 && Math.abs(o.z - Z) > 50 && Math.abs(o.x - X) < 40) return { x: Math.min(o.x, X - 12.8), z: Z + Math.sign(o.z - Z) * BURG.r }
  // im Thronsaal erst über den Teppich, dann zur Seite: Säulen und Tafeln stehen sonst im Weg
  if (a === 2 && ((b === 3 && o.x > X - 26.5) || (b < 2 && o.z > Z + 5 && o.x < X - 25))) return { x: X - 27.5, z: Z + 2 }
  return a === b ? q : tor(o, a, b)
}
function tor(o: { x: number; z: number }, a: number, b: number): { x: number; z: number } { const rein = b > a, t = TORE[rein ? a : a - 1], s = rein ? -1 : 1; if (Math.abs(o.z - t.z) < 1.3 && Math.abs(o.x - t.x) < 3.4) return { x: t.x + s * 3, z: t.z }; return { x: t.x - s * 2.4, z: t.z } }
export interface BurgDeps {
  THREE: THREE; scene: T.Scene; id: string; stuecke: G[]
  ich: () => { x: number; y: number; z: number; sp: number; fuss: boolean; ok: boolean; ko: boolean; du: boolean }
  leute: () => Array<{ id: string; name: string; x: number; y: number; z: number; sp: number; fuss: boolean }>
  figur: (typ: RitterTyp, n: number) => G; pose: (m: G, ph: number, sp: number, liegt: number, schlag: number) => void
  sicht: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean
  /** Pfeil */ treffer: (n: number) => void; /** Schwert oder Axt */ hieb: (n: number) => void; say: (s: string) => void; ton: (k: 'alarm' | 'pick' | 'open' | 'jam' | 'punch' | 'bruch', d: number) => void; lohn: (c: number) => void; senden: (p: Record<string, unknown>) => void
}
interface Ritter { i: number; typ: RitterTyp; w: Walker; hp: number; wach: number; ziel: string; cd: number; schlag: number; tot: number; hin: boolean; warte: number; hak: number; ox: number; oz: number; seite: number; m?: G; tx: number; ty: number; tz: number; th: number; tsp: number }
interface Pfeil { m: T.Mesh; x: number; y: number; z: number; dx: number; dy: number; dz: number; t: number; l: number; ziel: string }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), r1 = (v: number) => Math.round(v * 10) / 10

export function makeBurg(d: BurgDeps) {
  const { THREE, scene } = d; let ritter: Ritter[] = [], host = '', am = 0, netT = 0, gemeldet = false, /** Nummer der Runde: alles steht neu da */ runde = 0, /** seit wann leer oder besiegt */ fertig = 0, taken = 0, schluessel: { x: number; z: number } | null = null, da = false, warT = 0
  const beute: number[] = [], pfeile: Pfeil[] = [], pg = new THREE.CylinderGeometry(0.018, 0.018, 0.85, 6).rotateX(Math.PI / 2), pm = new THREE.MeshStandardMaterial({ color: 0xc9b28a, emissive: 0x2a2418 })
  const sg = new THREE.Group(); { const g = new THREE.MeshStandardMaterial({ color: 0xf2c14a, metalness: 0.9, roughness: 0.25, emissive: 0x7a5410 }), a = new THREE.Mesh(new THREE.TorusGeometry(0.13, 0.035, 8, 20), g), b = new THREE.Mesh(new THREE.CylinderGeometry(0.03, 0.03, 0.5, 8), g), c = new THREE.Mesh(new THREE.BoxGeometry(0.16, 0.05, 0.05), g); a.position.y = 0.3; c.position.set(0.08, -0.2, 0); sg.add(a, b, c); sg.visible = false; scene.add(sg) }
  const neu = (): Ritter[] => POSTEN.map((p, i) => ({ i, typ: p.typ, w: { ...newWalker(p.x, p.z, Math.PI / 2, p.y), hp: 100 }, hp: RITTER[p.typ].hp, wach: 0, ziel: '', cd: 1, schlag: 0, tot: 0, hin: false, warte: 2 + (i % 5), hak: 0, ox: p.x, oz: p.z, seite: i % 2 ? 1 : -1, tx: p.x, ty: p.y, tz: p.z, th: Math.PI / 2, tsp: 0 }))
  const weg = (r: Ritter) => { if (r.m) scene.remove(r.m); r.m = undefined }
  const start = (n: number) => { ritter.forEach(weg); ritter = neu(); runde = n; fertig = 0; taken = 0; schluessel = null; burgStand.tuer = 0; beute.length = 0 }
  const leben = () => ritter.filter((r) => r.tot <= 0).length, wert = () => beute.reduce((s, i) => s + SCHAETZE[i].wert, 0), nah = (p: { x: number; z: number }, r: number) => Math.hypot(p.x - X, p.z - Z) < r
  const bits = (): Record<string, unknown> => ({ k: 'b', r: runde, t: taken, d: burgStand.tuer, ...(schluessel ? { s: [r1(schluessel.x), r1(schluessel.z)] } : {}) })
  const faellt = (r: Ritter) => { r.tot = 0.01; d.ton('bruch', Math.hypot(d.ich().x - r.w.x, d.ich().z - r.w.z)); if (r.typ === 'schwarz') { schluessel = { x: r.w.x, z: r.w.z }; d.say('Der Schwarze Ritter ist besiegt! Er hat den Schlüssel zur Schatzkammer verloren.') } if (!leben()) d.say('Alle Ritter sind besiegt. Das Schloss gehört euch!') }
  const trifft = (r: Ritter, n: number, von: string) => { if (r.tot > 0) return; r.hp -= n; r.wach = 12; if (von) r.ziel = von; for (const q of ritter) if (q.tot <= 0 && Math.hypot(q.w.x - r.w.x, q.w.z - r.w.z) < 24) q.wach = Math.max(q.wach, 8); if (r.hp <= 0) faellt(r) }
  const zielListe = () => ritter.filter((r) => r.tot <= 0 && r.m).map((r) => ({ x: r.w.x, y: r.w.y + 0.95, z: r.w.z, r: 0.85, hit: (n: number) => { if (host === d.id) trifft(r, n, d.id); else d.senden({ k: 'bt', i: r.i, d: r1(n) }) } }))
  const schade = (id: string, n: number) => { if (id === d.id) { d.hieb(n); d.ton('punch', 0) } else d.senden({ k: 'bd', to: id, d: n }) }
  const schiess = (a: { x: number; y: number; z: number }, b: { x: number; y: number; z: number }, ziel: string) => { const l = Math.hypot(b.x - a.x, b.y - a.y, b.z - a.z) || 1, m = new THREE.Mesh(pg, pm); m.position.set(a.x, a.y, a.z); m.lookAt(b.x, b.y, b.z); scene.add(m); pfeile.push({ m, ...a, dx: (b.x - a.x) / l, dy: (b.y - a.y) / l, dz: (b.z - a.z) / l, t: 0, l, ziel }); d.ton('jam', Math.hypot(a.x - d.ich().x, a.z - d.ich().z)) }
  interface Ziel { id: string; x: number; y: number; z: number; sp: number }
  const rechne = (dt: number, Zi: Ziel[]) => {
    for (const r of ritter) {
      if (r.tot > 0) continue; const T0 = RITTER[r.typ], o = r.w, P = POSTEN[r.i]; r.cd -= dt; r.wach = Math.max(0, r.wach - dt)
      let best: Ziel | null = null, bd = 1e9; for (const q of Zi) { const e = Math.hypot(q.x - o.x, q.z - o.z); if (e > (r.typ === 'bogen' ? T0.reich : r.wach > 0 ? 70 : 20)) continue; const s = d.sicht(o.x, o.y + 1.5, o.z, q.x, q.y + 1.1, q.z); if (!s && r.wach <= 0 && !(e < 5 && Math.abs(q.y - o.y) < 2)) continue; const k = e + (q.id === r.ziel ? -4 : 0) + (s ? 0 : 6); if (k < bd) { bd = k; best = q } }
      if (best && r.wach <= 0) { d.ton('alarm', Math.max(12, bd)); for (const q of ritter) if (Math.hypot(q.w.x - o.x, q.w.z - o.z) < 22) q.wach = Math.max(q.wach, 7) }
      let gx = P.x, gz = P.z, geh = false, blick = o.h
      if (best) {
        r.wach = Math.max(r.wach, 7); r.ziel = best.id; const e = Math.hypot(best.x - o.x, best.z - o.z), hoch = Math.abs(best.y - o.y), s = d.sicht(o.x, o.y + 1.5, o.z, best.x, best.y + 1.1, best.z); blick = Math.atan2(best.x - o.x, best.z - o.z)
        if (r.typ === 'bogen') { if (r.cd <= 0 && s && e < T0.reich) { r.cd = T0.takt * (0.8 + Math.random() * 0.5); r.schlag = 0.45; const f = Math.random() < 0.5 ? 0.3 : 1.4, a = { x: o.x + Math.sin(blick) * 0.6, y: o.y + 1.5, z: o.z + Math.cos(blick) * 0.6 }, b = { x: best.x + (Math.random() - 0.5) * f, y: best.y + 1.1 + (Math.random() - 0.5) * f * 0.4, z: best.z + (Math.random() - 0.5) * f }; schiess(a, b, best.id); d.senden({ k: 'bp', a: [a.x, a.y, a.z, b.x, b.y, b.z].map(r1) }) } }
        else { const g = wegZiel(o, best); gx = g.x; gz = g.z; geh = e > T0.reich * 0.72 || hoch > 1.6; if (r.cd <= 0 && e < T0.reich && hoch < 1.6 && s) { r.cd = T0.takt * (0.85 + Math.random() * 0.4); r.schlag = 0.45; schade(best.id, T0.schaden) } }
      } else if (r.typ !== 'bogen') {
        // Streife zwischen zwei Punkten, danach zurück auf den Posten
        r.warte -= dt; if (r.warte <= 0 && P.nx !== undefined) { r.hin = !r.hin; r.warte = 9 + Math.random() * 6 } const q = r.hin && P.nx !== undefined ? { x: P.nx, y: 0, z: P.nz! } : { x: P.x, y: 0, z: P.z }; if (Math.hypot(q.x - o.x, q.z - o.z) > 0.8) { const g = wegZiel(o, q); gx = g.x; gz = g.z; geh = true } else blick = P.typ === 'schwarz' || zone(P.x, P.z) !== 1 ? Math.PI / 2 : o.h
      }
      let a = geh ? Math.atan2(gx - o.x, gz - o.z) : blick; r.hak += dt; if (r.hak > 0.8) { if (geh && Math.hypot(o.x - r.ox, o.z - r.oz) < 0.5) { r.seite = -r.seite; r.hak = -0.6 } else r.hak = 0; r.ox = o.x; r.oz = o.z } if (r.hak < 0 && geh) a += r.seite * 1.3
      if (geh) { let dx = 0, dz = 0; for (const q of ritter) if (q !== r && q.tot <= 0) { const ex = o.x - q.w.x, ez = o.z - q.w.z, l = Math.hypot(ex, ez); if (l < 1.2 && l > 0.01) { dx += (ex / l) * (1.2 - l); dz += (ez / l) * (1.2 - l) } } if (dx || dz) a = Math.atan2(Math.sin(a) + dx * 1.5, Math.cos(a) + dz * 1.5) }
      o.h += wrap(a - o.h) * Math.min(1, dt * 8); r.w = r.typ === 'bogen' ? { ...o, sp: 0 } : { ...stepWalker({ ...o, stun: 0 }, { fwd: geh, back: false, left: false, right: false, pace: (best ? T0.v : 1.6) / 4.4 }, dt), hp: 100 }
    }
  }
  const tuerNah = () => { const p = d.ich(); return Math.hypot(p.x - TORE[2].x, p.z - TORE[2].z) < 3 && p.y < 2 }
  const stueck = (): number => { const p = d.ich(); return SCHAETZE.findIndex((q, i) => !(taken & (1 << i)) && Math.hypot(q.x - p.x, q.z - p.z) < 1.9 && p.y < 2) }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || !nah(p, 75) || !ritter.length) return null
    if (schluessel && Math.hypot(schluessel.x - p.x, schluessel.z - p.z) < 2.2) return { t: 'Schlüssel aufheben (G)', tu: () => { schluessel = null; burgStand.tuer = 0.5; d.ton('pick', 0); d.say('Du hast den Schlüssel! Die Schatzkammer liegt hinter dem Thronsaal, rechts vom Thron.'); d.senden(bits()) } }
    if (burgStand.tuer < 0.7 && tuerNah()) return burgStand.tuer > 0.2 ? { t: 'Schatzkammer aufschließen (G)', tu: () => { burgStand.tuer = 1; d.ton('open', 0); d.say('Die Schatzkammer ist offen!'); d.senden(bits()) } } : { t: 'Verschlossen: Der Schwarze Ritter hat den Schlüssel', tu: () => d.ton('jam', 0) }
    if (burgStand.tuer > 0.7) { const i = stueck(); if (i >= 0) return beute.length >= MAX ? { t: `Mehr kannst du nicht tragen (${wert()} Coins)`, tu: () => d.say('Bring deine Beute erst aus dem Schloss.') } : { t: `${SCHAETZE[i].name} nehmen (G)`, tu: () => { taken |= 1 << i; beute.push(i); d.ton('pick', 0); d.say(`${SCHAETZE[i].name}: ${SCHAETZE[i].wert} Coins, wenn du damit aus dem Schloss kommst.`); d.senden(bits()) } } }
    return null
  }
  return {
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, ziele: zielListe,
    faust: (x: number, z: number, h: number, n: number): boolean => { const f = zielListe().find((q) => Math.hypot(q.x - x, q.z - z) < 2.5 && Math.abs(wrap(Math.atan2(q.x - x, q.z - z) - h)) < 1.2); if (!f) return false; f.hit(n); return true },
    druck: (x: number, y: number, z: number, r: number) => { for (const f of zielListe()) { const e = Math.hypot(f.x - x, f.y - y, f.z - z); if (e < r) f.hit(170 * (1 - e / (r * 1.2))) } },
    tick: (dt: number) => {
      const p = d.ich(), dran = nah(p, 150)
      // Beute in Sicherheit oder verloren
      if (beute.length && p.ko) { for (const i of beute) taken &= ~(1 << i); beute.length = 0; d.say('Du hast deine Beute verloren.'); d.senden(bits()) }
      if (beute.length && !nah(p, WEIT)) { const c = Math.min(600, Math.max(100, wert())); beute.length = 0; d.say('Geschafft! Der Schatz ist in Sicherheit.'); d.lohn(c) }
      if (!dran) { if (da && !nah(p, 190)) { da = false; ritter.forEach(weg); ritter = []; schluessel = null; sg.visible = false; for (const q of pfeile) scene.remove(q.m); pfeile.length = 0; warT = Date.now() } else if (!da) return } else if (!da) { da = true; const frei = !d.leute().some((q) => nah(q, 150)); if (!runde || (frei && fertig && Date.now() - fertig > RUHE) || (frei && !fertig)) start(runde + 1); else if (frei) { const t = taken, f = fertig, k = burgStand.tuer; start(runde); taken = t; fertig = f; burgStand.tuer = k; for (const r of ritter) r.tot = 9 } else ritter = neu(); void warT }
      if (!ritter.length) return
      const L = d.leute().filter((q) => nah(q, 150)), h = [d.id, ...L.map((q) => q.id)].sort()[0]; if (h !== host) { host = h; am = Date.now() } const chef = host === d.id
      if (!gemeldet && nah(p, 72) && p.fuss) { gemeldet = true; if (leben()) d.say('Schloss Falkenstein: Ritter bewachen den Schatz. Der Schwarze Ritter im Thronsaal hat den Schlüssel.') } if (!nah(p, 120)) gemeldet = false
      if (chef) {
        rechne(dt, [...(p.ok && !p.ko ? [{ id: d.id, x: p.x, y: p.y, z: p.z, sp: p.sp }] : []), ...L].filter((q) => nah(q, 100)))
        if (!leben() && !fertig) fertig = Date.now(); if (fertig && Date.now() - fertig > RUHE && !nah(p, 72) && !L.some((q) => nah(q, 72))) start(runde + 1)
        netT -= dt; if (netT <= 0 && L.length) { netT = 0.22; d.senden({ ...bits(), e: ritter.map((r) => [r.i, r1(r.w.x), r1(r.w.y), r1(r.w.z), Math.round(r.w.h * 100) / 100, r1(r.w.sp), Math.max(0, Math.round(r.hp)), r.schlag > 0.25 ? 1 : 0]) }) }
      } else if (Date.now() - am > 9000) { /* Gastgeber meldet sich nicht: bis dahin stehen die Ritter still */ }
      for (const r of ritter) {
        const o = r.w; r.schlag = Math.max(0, r.schlag - dt); if (r.tot > 0) r.tot += dt
        if (!chef && r.tot <= 0) { const k = Math.min(1, dt * 8), l = Math.hypot(r.tx - o.x, r.tz - o.z); o.x += (r.tx - o.x) * (l > 8 ? 1 : k); o.y += (r.ty - o.y) * k; o.z += (r.tz - o.z) * (l > 8 ? 1 : k); o.h += wrap(r.th - o.h) * k; o.sp = r.tsp; o.ph += Math.min(7, o.sp) * dt * 1.7 }
        if (r.tot > 8) { weg(r); continue } if (!r.m) { r.m = d.figur(r.typ, 700 + r.i); if (r.typ === 'schwarz') r.m.scale.setScalar(1.18); scene.add(r.m) }
        r.m.position.set(o.x, o.y - Math.max(0, r.tot - 6.5) * 0.5, o.z); r.m.rotation.y = o.h; r.m.visible = nah(p, 200); d.pose(r.m, o.ph, r.tot > 0 ? 0 : o.sp, r.tot > 0 ? 1 : 0, r.schlag > 0 ? 1 - r.schlag / 0.45 : 9)
      }
      for (let i = pfeile.length - 1; i >= 0; i--) { const q = pfeile[i], s = 46 * dt; q.t += s; q.x += q.dx * s; q.y += q.dy * s; q.z += q.dz * s; q.m.position.set(q.x, q.y, q.z); const hier = Math.hypot(q.x - p.x, q.z - p.z) < 0.75 && q.y > p.y && q.y < p.y + (p.du ? 1.1 : 1.9); if (hier && p.ok) d.treffer(RITTER.bogen.schaden); if (hier || q.t > q.l + 6 || (q.t > 1.5 && !d.sicht(q.x - q.dx * 0.8, q.y - q.dy * 0.8, q.z - q.dz * 0.8, q.x, q.y, q.z))) { scene.remove(q.m); pfeile.splice(i, 1) } }
      d.stuecke.forEach((g, i) => { g.visible = !(taken & (1 << i)) }); sg.visible = !!schluessel; if (schluessel) { sg.position.set(schluessel.x, 0.75 + Math.sin(Date.now() / 300) * 0.08, schluessel.z); sg.rotation.y += dt * 2 }
    },
    empfang: (m: Record<string, unknown>, u: string) => {
      const n = (v: unknown) => (typeof v === 'number' && Number.isFinite(v) ? v : 0)
      if (m.k === 'bt' && host === d.id) { const r = ritter[n(m.i)], k = n(m.d); if (r && k > 0 && k <= 500) trifft(r, k, u) }
      else if (m.k === 'bd' && m.to === d.id) { const k = n(m.d); if (k > 0 && k <= 40 && d.leute().some((q) => q.id === u && nah(q, 150))) d.hieb(k) }
      else if (m.k === 'bp' && Array.isArray(m.a) && m.a.length === 6 && m.a.every((v) => typeof v === 'number' && Math.abs(v) < 4000) && da && pfeile.length < 40) { const a = m.a as number[]; schiess({ x: a[0], y: a[1], z: a[2] }, { x: a[3], y: a[4], z: a[5] }, '') }
      else if (m.k === 'b') {
        const r = n(m.r); if (r > runde && r < 1e6) { if (da) start(r); else runde = r } if (r !== runde && r < runde) return
        taken = m.e ? n(m.t) & 255 : taken | (n(m.t) & 255); if (!m.e && n(m.t) < taken && !beute.length) taken = n(m.t) & 255
        if (n(m.d) > burgStand.tuer) burgStand.tuer = Math.min(1, n(m.d)); if (Array.isArray(m.s) && m.s.length === 2) { if (burgStand.tuer < 0.2) schluessel = { x: n(m.s[0]), z: n(m.s[1]) } } else schluessel = null
        if (Array.isArray(m.e) && u === host && da) { am = Date.now(); for (const e of (m.e as unknown[]).slice(0, POSTEN.length)) { if (!Array.isArray(e) || e.length < 8 || !e.every((v) => typeof v === 'number' && Number.isFinite(v))) continue; const [i, x, y, z, h, sp, hp, sl] = e as number[], q = ritter[i]; if (!q) continue; Object.assign(q, { tx: x, ty: y, tz: z, th: h, tsp: sp, hp }); if (hp <= 0 && q.tot <= 0) { q.tot = 0.01; if (q.typ === 'schwarz') d.say('Der Schwarze Ritter ist besiegt! Hol dir den Schlüssel im Thronsaal.') } if (sl && q.schlag <= 0) q.schlag = 0.45 } }
      }
    },
    ui: (): EinsatzUi | null => { const p = d.ich(); if (!ritter.length || (!nah(p, 75) && !beute.length)) return null; const n = leben(), tot = ritter[11]?.tot > 0, offen = burgStand.tuer > 0.7; return { titel: BURG.name, frage: false, rest: 0, funk: beute.length ? `Beute: ${beute.length} von ${MAX}, ${wert()} Coins. Bring sie aus dem Schloss!` : `Ritter übrig: ${n}`, schritte: [{ t: 'Besiege den Schwarzen Ritter', ok: tot || offen, jetzt: !tot && !offen }, { t: 'Schließ die Schatzkammer auf', ok: offen, jetzt: tot && !offen }, { t: 'Bring den Schatz hinaus', ok: false, jetzt: offen }], stand: Math.round((1 - n / ritter.length) * 100) } },
    dev: () => ({ ritter, runde, taken, beute, schluessel, host, trifft }), typen: TYPEN, dispose: () => { ritter.forEach(weg); scene.remove(sg); for (const q of pfeile) scene.remove(q.m); burgStand.tuer = 0 },
  }
}
