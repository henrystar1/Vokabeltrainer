import type * as T from 'three'
import { FELD, MAX, MAX_ADMIN, liesPlan, verbrauch, type Plan } from './feuerPlan'
import { makeFeuerPlan, type Bau } from './feuerPlanSys'
import { ARTEN, BILDER, FESTE, WARE, ZUENDZEIT, dazu, erlaubt, feierPhase, feiert, flammeSchritt, istRakete, liesVorrat, mitKappe, neuesJahr, saison, schuesse, seitNull, zahl, zielWurf, type Art, type Bild, type Vorrat } from './silvester'
import { PACKUNG, makeSilv } from './silvesterMesh'
import { FARBEN, Feuerwerk, type Ton } from './feuerwerk'
import { nearCopy } from './egoBody'
import { cityLift } from './gfx/lift'
import { reach } from './gunMesh'
import { newWalker, stepWalker } from './foot'
import { pois, type Poi } from './poi'
import { finger } from './menschMesh'
import { bkStrahl } from './baukasten'
import { SCHRITT, flugbahn, ort as bahnOrt, platzUm, splitter, type Bahn, type P3, type Prall } from './raketenBahn'
import { makeAufbau, type Aufbau } from './silvesterAufbau'
type THREE = typeof T
type G = T.Group
type V = T.Vector3
type Klang = Ton | 'feuerzeug' | 'lunte' | 'glocke' | 'jubel' | 'pick' | 'open' | 'glass' | 'punch' | 'jam' | 'ring'
/** Silvester im Spiel: einkaufen, Wagen schieben, ausladen, anzünden, werfen, Raketen steigen lassen, Show um Mitternacht. */
export interface SilvDeps {
  THREE: THREE; scene: T.Scene; sparsam: boolean; id: string; name: () => string; admin: () => boolean
  ich: () => { x: number; y: number; z: number; h: number; sp: number; fuss: boolean; ok: boolean; innen: boolean; lvl: number }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number }) => void; ducken: (an: boolean) => void
  boden: (x: number, z: number, y: number) => number; frei: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean; nass: (x: number, z: number) => boolean
  /** Auto in der Nähe (Heck zum Beladen) */ auto: (x: number, z: number) => { x: number; y: number; z: number; h: number } | null; /** in den Kofferraum dieses Autos (kofferraum.ts); true = angenommen */ laden?: (c: { x: number; y: number; z: number; h: number }, v: Vorrat) => boolean; /** liegt Feuerwerk in einem Kofferraum? */ /** Feuerwerk aus den eigenen Kofferräumen holen */ ausAutos?: () => Vorrat; imAuto?: () => boolean
  /** sieht gerade eine Streife her? */ streife: (x: number, z: number) => boolean; stern: () => void
  treffer: (n: number, umwerfen: boolean) => void; /** eigene Explosion: verletzt auch Passanten, Polizei und Gangs */ sprengung: (x: number, y: number, z: number, r: number, n: number) => void; say: (s: string) => void; ton: (k: Klang, dist: number) => void; schein: (r: number, g: number, b: number, k: number) => void
  senden: (p: Record<string, unknown>) => void; fertig: (k: string) => void; aendert: () => void
  figur: (hemd: string, hose: string, n: number) => G; pose: (m: G, ph: number, sp: number) => void; hoehe: () => number
}
export interface SilvUi { an: boolean; hand: Art | null; brennt: number | null; kappe: boolean; zuend: boolean; nah: number; kraft: number; feuer: boolean; schiebt: boolean; schleppt: boolean; liste: Array<{ a: Art; n: number }>; kiste: boolean; admin: boolean; cd: number | null; jahr: number; rest: number | null; /** Alles aufstellen: möglich, steht schon (einpacken) oder nichts da */ bereit: 'auf' | 'ein' | null; /** Kiste oder Wagen steht nah genug zum Anzünden */ kisteNah: boolean; /** etwas da, in das man das Feuerzeug werfen kann */ zielNah: boolean }
interface Ding { id: string; art: Art; x: number; y: number; z: number; h: number; m: G; k: G | null; kappe: boolean; mein: boolean; an: number | null; los: boolean; ende: number; seed: number; glas: string; n: number; kipp: number; /** statt eines Feuerwerkskörpers wird etwas anderes angezündet (Schnur, Kiste) */ start?: () => void; /** eigene Flugbahn: seitlich x, hoch, seitlich z, Dauer */ wurf?: [number, number, number, number]; /** Batterie schießt schräg */ schief?: [number, number] }
interface Wurf { art: Art; x: number; y: number; z: number; vx: number; vy: number; vz: number; rest: number; m: G; mein: boolean; n: number; liegt: boolean; dreh: number }
interface Glas { id: string; x: number; y: number; z: number; m: G; mein: boolean; kipp: number }
interface Flug { m: T.Object3D; a: V; b: () => V; t: number; d: number; bogen: number; dann: () => void; bahn?: Bahn }
interface Fremd { art: Art | ''; b: number; m: G | null; f: G | null; fl: G | null; am: number; wagen: G | null; wx: number; wz: number; wh: number; wAm: number; /** seine Feuerwerkskiste */ ki: G | null; kist: G | null; kv: string; kAm: number }
const KEY = 'vt-silvester', kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), glatt = (v: number) => { v = kl(v); return v * v * (3 - 2 * v) }
/** Wo man das Teil anfasst (Höhe im Modell) */
const GRIFF: Record<Art, number> = { erbse: 0.015, kerze: 0.05, boeller: 0.045, kette: 0.05, kreisel: 0.01, vulkan: 0.07, bat16: 0.02, bat49: 0.02, rgold: 0.4, rbunt: 0.4, rblink: 0.4 }
const REGAL: ReadonlyArray<readonly Art[]> = [['erbse', 'kerze', 'boeller', 'kette'], ['kreisel', 'vulkan', 'bat16', 'bat49']], KUEBEL: readonly Art[] = ['rgold', 'rbunt', 'rblink']
const FL = 0.27

export function makeSilvester(d: SilvDeps) {
  const { THREE, scene } = d, silv = makeSilv(THREE), proben = new Map<Art, G>(), stk = (a: Art): G => { let g = proben.get(a); if (!g) proben.set(a, (g = silv.stueck(a))); return g.clone() }, alle = new Set<T.Object3D>()
  /** Alles hängt einzeln an der Szene: So meldet sich Neues noch im selben Bild bei der Sichtprüfung (gfx/visible.ts) an */
  const root = { add: (...l: T.Object3D[]) => { for (const o of l) { alle.add(o); scene.add(o) } }, remove: (...l: T.Object3D[]) => { for (const o of l) { alle.delete(o); scene.remove(o) } } }
  const fw = new Feuerwerk({ THREE, scene, sparsam: d.sparsam, ton: (k, e) => d.ton(k, e), schein: d.schein }), v3 = (x = 0, y = 0, z = 0) => new THREE.Vector3(x, y, z)
  let tasche: Vorrat = {}, vorrat: Vorrat = {}, ort: '' | 'wagen' | 'auto' | 'trag' | 'kiste' = '', kx = 0, ky = 0, kz = 0
  try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, unknown>; tasche = liesVorrat(q.t); vorrat = liesVorrat(q.v); if (zahl(vorrat)) { ort = q.o === 'auto' ? 'auto' : 'kiste'; kx = Number(q.x) || 0; ky = Number(q.y) || 0; kz = Number(q.z) || 0; if (ort === 'kiste' && !kx && !kz) ort = 'auto' } } catch { /* neu */ }
  /** Was aufgebaut, aber noch nicht angezündet ist, geht beim Neuladen nicht verloren */
  const lager = () => { const A = aufb.mein(), v = A ? dazuAlles(vorrat, A.v) : vorrat, o = ort || (A ? 'kiste' : ''), q = !ort && A ? A : { x: kx, y: ky, z: kz }; return { v, o, x: Math.round(q.x * 10) / 10, y: Math.round(q.y * 10) / 10, z: Math.round(q.z * 10) / 10 } }
  const dazuAlles = (a: Vorrat, b: Vorrat): Vorrat => ARTEN.reduce((v, k) => (b[k] ? dazu(v, k, b[k]!) : v), a)
  const merk = () => { try { localStorage.setItem(KEY, JSON.stringify({ ...lager(), t: tasche })) } catch { /* egal */ } }

  /* ---- Zustand ---- */
  let an = false, hand: { a: Art; kappe: boolean; an: boolean; rest: number; m: G; e: G; k: G | null; ke: G | null } | null = null
  let zuend: { ding: Ding | null; ox: number; oy: number; nah: number; ang: number; knopf: number } | null = null, abzug: { ding: Ding | null; t: number } | null = null
  let feuer = true, feuerBoden: { m: G; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; an?: boolean } | null = null, ersatz = 0, upsAt = -1e9, steck = 0, kraft = -1, wurfT = -1, gedr = false, gedrueckt = false, flammeAn = false, blickX = 0, blickY = 0, bk = 0, kreisT = 0, lunteT = 0, erbseT = 0
  let boellerN = 0, sterneAt = -1e9, nr = 1, uiT = 0, hT = 0, hK = '', wT = 0, dT = 0, probe = 0, letzteS = -1e9, glockT = 0, jubelT = 0, cd: number | null = null, sek = 0
  const dinge: Ding[] = [], wuerfe: Wurf[] = [], glaeser: Glas[] = [], fluege: Flug[] = [], fremde = new Map<string, Fremd>(), faellt: Array<{ m: T.Object3D; vx: number; vy: number; vz: number; t: number; boden: number }> = []
  const wagen = { da: false, schieb: false, x: 0, y: 0, z: 0, h: 0, m: silv.wagen(), stapel: null as G | null, n: -1, /** rollt nach dem Ausladen zur Seite */ zx: 0, zz: 0, zt: 0 }; wagen.m.visible = false; root.add(wagen.m)
  const kiste = { m: silv.kiste(), stapel: null as G | null, n: -1 }; kiste.m.visible = false; kiste.m.position.y = wagen.m.position.y = -60; root.add(kiste.m) // nie genau im Ursprung: sonst hält die Sichtprüfung sie erst einmal für einen festen Teil der Welt
  // Feuerzeuge: außen und vor der Kamera
  const nah = new THREE.Group(); nah.name = 'Silvester-Hand'; nah.matrixAutoUpdate = false; nah.userData.amAuge = nah.userData.noCast = nah.userData.neu = true; nah.visible = false; scene.add(nah)
  const naheM = new Map<T.Material, T.Material>(), nahe = (g: G): G => { g.traverse((o) => { const m = o as T.Mesh; if (!m.isMesh) return; const q = m.material as T.Material; let k = naheM.get(q); if (!k) naheM.set(q, (k = nearCopy(q))); m.material = k; m.frustumCulled = false; m.castShadow = false }); nah.add(g); g.visible = false; return g }
  const zeug = { f: silv.feuerzeug(), s: silv.stabfeuerzeug(), l: silv.flamme(), fe: nahe(silv.feuerzeug()), se: nahe(silv.stabfeuerzeug()), le: nahe(silv.flamme()) }; for (const g of [zeug.f, zeug.s, zeug.l]) { g.visible = false; root.add(g) }
  const packs = new Map<Art, G>(), packVon = (a: Art): G => { let g = packs.get(a); if (!g) packs.set(a, (g = silv.packung(a))); return g }
  /** Haltung der Hände: Körper-Koordinaten (außen) und Kamera-Koordinaten (Ich-Ansicht, x nach links) */
  const H = { l: null as V | null, r: null as V | null, el: null as V | null, er: null as V | null }
  const verfuegbar = (a: Art): number => (tasche[a] ?? 0) + (beiKiste() ? vorrat[a] ?? 0 : 0)
  function beiKiste(): boolean { const p = d.ich(); return ort === 'kiste' && Math.hypot(p.x - kx, p.z - kz) < 30 && Math.abs(p.y - ky) < 6 }
  const nimm = (a: Art): boolean => { if ((tasche[a] ?? 0) > 0) tasche = dazu(tasche, a, -1); else if (beiKiste() && (vorrat[a] ?? 0) > 0) vorrat = dazu(vorrat, a, -1); else return false; if (!zahl(vorrat) && ort === 'kiste') { ort = ''; puff(kiste.m) } merk(); return true }
  const zurueck = (a: Art) => { if (WARE[a].klein || !beiKiste()) tasche = dazu(tasche, a, 1); else vorrat = dazu(vorrat, a, 1); merk() }
  const puff = (m: T.Object3D) => { m.visible = false }

  /* ---- Laden ---- */
  const laeden = pois().filter((p) => p.kind === 'shop'), ware = new THREE.Group(); ware.visible = false; root.add(ware); let laden: Poi | null = null, weltU: (u: number, v: number) => { x: number; z: number } = () => ({ x: 0, z: 0 }), gebaut = false
  interface Fach { a: Art; u: number; v: number; vorn: number; teile: T.InstancedMesh[]; mats: T.Matrix4[]; weg: Map<number, number> }
  const faecher: Fach[] = [], nullM = new THREE.Matrix4().makeScale(0, 0, 0)
  const bauLaden = (p: Poi) => {
    const rot = p.rot ?? 0, W = (rot % 2 ? p.b.d : p.b.w) / 2, D = (rot % 2 ? p.b.w : p.b.d) / 2, a = (rot * Math.PI) / 2, c = Math.cos(a), s = Math.sin(a); laden = p; ware.position.set(p.b.x, 0, p.b.z); ware.rotation.y = a; weltU = (u, v) => ({ x: p.b.x + u * c + v * s, z: p.b.z - u * s + v * c })
    if (!gebaut) {
      gebaut = true
      const fach = (art: Art, u: number, v: number, vorn: number, l: T.Matrix4[]) => { const g = packVon(art), teile = g.children.map((o) => { const q = o as T.Mesh, i = new THREE.InstancedMesh(q.geometry, q.material, l.length); l.forEach((m, k) => i.setMatrixAt(k, m)); i.instanceMatrix.needsUpdate = true; i.frustumCulled = false; i.userData.neu = true; ware.add(i); return i }); faecher.push({ a: art, u, v, vorn, teile, mats: l, weg: new Map() }) }
      REGAL.forEach((l, n) => { const fu = n ? 2.5 : -6.5, r = silv.regal(n); r.position.set(fu, FL, -1); ware.add(r); l.forEach((art, i) => { const [w, h, t] = PACKUNG[art], u = fu + (i - 1.5) * 1.75, m: T.Matrix4[] = [], per = Math.floor(1.62 / (w + 0.025)); for (const seite of [-1, 1]) for (let y = 0; y < 4; y++) { if (d.sparsam && (seite > 0 || y === 0)) continue; for (let k = 0; k < per; k++) m.push(new THREE.Matrix4().makeRotationY((seite < 0 ? Math.PI : 0) + Math.sin(k * 7 + y) * 0.06).setPosition(u + (k - (per - 1) / 2) * (1.62 / per), FL + 0.175 + y * 0.44, -1 + seite * Math.min(0.42, 0.56 - t / 2))) } void h; fach(art, u, -1, -1, m) }) })
      KUEBEL.forEach((art, i) => { const u = -4.6 + i * 1.7, k = silv.kuebel(); k.position.set(u, FL, -5.4); ware.add(k); fach(art, u, -5.4, 0, Array.from({ length: 13 }, (_, n) => { const w = n * 2.4, r = 0.09 * Math.sqrt(n); return new THREE.Matrix4().makeRotationFromEuler(new THREE.Euler(Math.cos(w) * r * 0.35, w, -Math.sin(w) * r * 0.35)).setPosition(u + Math.sin(w) * r, FL + 0.06, -5.4 + Math.cos(w) * r) })) })
      const b = silv.banner(); b.name = 'Banner'; ware.add(b)
    }
    ware.getObjectByName('Banner')!.position.set(-W + 10, 7.35, -D - 0.1)
    return { W, D }
  }
  let maL = { W: 18, D: 14 }
  const fachNah = (): Fach | null => { const p = d.ich(); if (!laden || !ware.visible || !p.innen) return null; let b: Fach | null = null, e = 2.4; for (const f of faecher) { const q = weltU(f.u, f.v), dx = q.x - p.x, dz = q.z - p.z; let l = Math.hypot(dx, dz); if (f.vorn) { const c = Math.cos(ware.rotation.y), s = Math.sin(ware.rotation.y), lu = dx * c - dz * s, lv = dx * s + dz * c; l = Math.max(Math.abs(lu) * 2.5, Math.abs(lv)) } if (l < e) { e = l; b = f } } return b }
  const wagenNah = (): boolean => { const p = d.ich(); if (!laden || !p.innen) return false; const q = weltU(-maL.W + 2, -maL.D + 4.4); return Math.hypot(p.x - q.x, p.z - q.z) < 3.2 }
  const greifZiel: { p: V; t: number } = { p: v3(), t: 9 }
  /** Platz im Korb oder in der Kiste */
  const platz = (a: Art, i: number, korb: boolean): T.Matrix4 => {
    const [w, h, t] = PACKUNG[a], e = new THREE.Euler(), q = v3(), y0 = korb ? 0.52 : 0.03, R = Math.sin(i * 12.9 + a.charCodeAt(1)) * 0.5
    if (istRakete(a)) { const k = KUEBEL.indexOf(a); q.set((k - 1) * 0.13 + (i % 2) * 0.05, y0, (korb ? 0.2 : 0.05) - Math.floor(i / 2) * 0.07); e.set(korb ? -0.32 : -0.22, R * 0.3, (k - 1) * -0.1) }
    else if (a === 'bat49') { q.set(0, y0 + i * (h + 0.012), korb ? 0.18 : -0.02); e.y = R * 0.2 } else if (a === 'bat16') { q.set(i % 2 ? 0.12 : -0.13, y0 + (i >> 1) * (h + 0.012), korb ? -0.2 : 0.08); e.y = R * 0.4 }
    else if (a === 'vulkan') { q.set(-0.2 + (i % 4) * 0.13, y0 + (i >> 2) * 0.24, korb ? -0.05 : -0.12) } else { const n = ARTEN.indexOf(a); q.set(((n * 3 + i) % 4) * 0.13 - 0.2, y0 + 0.24 + (i % 3) * 0.05 + n * 0.012, (korb ? -0.24 : -0.12) + ((n + i) % 3) * 0.12); e.set(-Math.PI / 2 + R * 0.2, 0, R); q.y += t / 2 } void w
    return new THREE.Matrix4().makeRotationFromEuler(e).setPosition(q)
  }
  const stapel = (v: Vorrat, korb: boolean): G => { const g = new THREE.Group(); for (const a of ARTEN) { const n = Math.min(PACK(a), Math.ceil((v[a] ?? 0) / WARE[a].pack)); if (!n) continue; for (const o of packVon(a).children) { const q = o as T.Mesh, i = new THREE.InstancedMesh(q.geometry, q.material, n); for (let k = 0; k < n; k++) i.setMatrixAt(k, platz(a, k, korb)); i.frustumCulled = false; i.userData.neu = true; g.add(i) } } return g }
  function PACK(a: Art): number { return a === 'bat49' ? 3 : 6 }
  const flieg = (a: Art, von: V, nach: () => V, dauer: number, dann: () => void, bogen = 0.5) => { const m = packVon(a).clone(); m.position.copy(von); root.add(m); fluege.push({ m, a: von.clone(), b: nach, t: 0, d: dauer, bogen, dann }) }
  const korbWelt = (): V => v3(0, 0.85, 0).applyMatrix4(wagen.m.matrixWorld), kisteWelt = (): V => v3(kx, ky + 0.35, kz)
  const nimmWare = (f: Fach) => {
    const w = WARE[f.a], mitWagen = wagen.da && Math.hypot(wagen.x - d.ich().x, wagen.z - d.ich().z) < 6; if (greifZiel.t < 0.5) return
    if (!mitWagen && !w.klein) { d.say('Dafür brauchst du einen Einkaufswagen. Die stehen vorn am Eingang.'); d.ton('jam', 0); return }
    const ziel = mitWagen ? vorrat : tasche; if ((ziel[f.a] ?? 0) >= w.pack * PACK(f.a)) { d.say(`Mehr ${w.kurz} passen nicht rein.`); return }
    // das nächste Stück aus dem Regal nehmen
    const p = d.ich(), c = Math.cos(ware.rotation.y), s = Math.sin(ware.rotation.y), lx = (p.x - laden!.b.x) * c - (p.z - laden!.b.z) * s, lz = (p.x - laden!.b.x) * s + (p.z - laden!.b.z) * c; let bi = -1, be = 1e9; f.mats.forEach((m, i) => { if (f.weg.has(i)) return; const e = Math.hypot(m.elements[12] - lx, (m.elements[13] - 1.15) * 0.6, m.elements[14] - lz); if (e < be) { be = e; bi = i } }); if (bi < 0) { d.say('Hier ist gerade alles weg. Gleich wird nachgefüllt.'); return }
    f.weg.set(bi, sek + 40); for (const t of f.teile) { t.setMatrixAt(bi, nullM); t.instanceMatrix.needsUpdate = true }
    const E = f.mats[bi].elements, q = weltU(E[12], E[14]), von = v3(q.x, E[13] + (f.vorn ? 0 : 0.2), q.z); greifZiel.p.copy(von); greifZiel.t = 0; d.ton('pick', 0)
    flieg(f.a, von, () => (mitWagen ? korbWelt() : v3(d.ich().x, d.ich().y + 0.95, d.ich().z)), 0.62, () => { if (mitWagen) { vorrat = dazu(vorrat, f.a, w.pack); ort = 'wagen'; d.ton('punch', 14) } else tasche = dazu(tasche, f.a, w.pack); merk(); if (ARTEN.reduce((n, a) => n + Math.ceil((vorrat[a] ?? 0) / WARE[a].pack), 0) >= 5) d.fertig('laden'); d.aendert() })
    d.say(`${w.pack > 1 ? `${w.pack}× ` : ''}${w.name} ${mitWagen ? 'im Wagen' : 'eingesteckt'}.`)
  }

  /* ---- Hand ---- */
  const leg = () => { if (!hand) return; if (!hand.an) zurueck(hand.a); weghand() }
  const weghand = () => { if (!hand) return; root.remove(hand.m); nah.remove(hand.e); if (hand.k) root.remove(hand.k); if (hand.ke) nah.remove(hand.ke); hand = null; zuend = null; if (abzug && !abzug.ding) abzug = null; kraft = -1 }
  const waehl = (a: Art) => {
    if (hand?.an) { d.say('Erst werfen!'); return } const war = hand?.a; leg(); if (war === a) { d.aendert(); return }
    if (wagen.schieb) lasWagen(); if (!nimm(a)) return; an = true
    const m = stk(a), e = nahe(stk(a)), kp = mitKappe(a); root.add(m); hand = { a, kappe: kp, an: false, rest: 0, m, e, k: null, ke: null }; if (kp) { hand.k = silv.kappe(); root.add(hand.k); hand.ke = nahe(silv.kappe()) } d.ton('pick', 0)
    if (istRakete(a) && !glasNah()) d.say('Zuerst das Raketenglas aufstellen (G). Eine Rakete zündet man nie aus der Hand.')
  }
  const vor = (e: number): { x: number; y: number; z: number } => { const p = d.ich(), x = p.x + Math.sin(p.h) * e, z = p.z + Math.cos(p.h) * e; return { x, y: d.boden(x, z, p.y + 0.4), z } }
  const glasNah = (): Glas | null => { const p = d.ich(); return glaeser.find((g) => !g.kipp && Math.hypot(g.x - p.x, g.z - p.z) < 2.4 && !dinge.some((q) => q.glas === g.id && !q.los)) ?? null }
  const stelleGlas = () => { const p = vor(0.85); if (d.nass(p.x, p.z)) { d.say('Im Wasser steht das Glas nicht.'); return } const g: Glas = { id: `${d.id}-${nr++}`, ...p, m: silv.glas(), mein: true, kipp: 0 }; setzGlas(g); d.senden({ k: 'g', i: g.id, p: r3(g) }); d.ton('glass', 30); d.say('Das Raketenglas steht. Jetzt die orange Abdeckung abziehen.') }
  const setzGlas = (g: Glas) => { g.m.position.set(g.x, g.y, g.z); root.add(g.m); glaeser.push(g); const alt = glaeser.filter((q) => q.mein === g.mein); if (alt.length > 5) wegGlas(alt[0]) }
  const wegGlas = (g: Glas) => { root.remove(g.m); const i = glaeser.indexOf(g); if (i >= 0) glaeser.splice(i, 1) }
  const r3 = (q: { x: number; y: number; z: number }) => [q.x, q.y, q.z].map((v) => Math.round(v * 100) / 100)
  const setzDing = (a: Art, id: string, x: number, y: number, z: number, h: number, kappe: boolean, mein: boolean, glas: string, seed: number): Ding => { const m = stk(a), q: Ding = { id, art: a, x, y, z, h, m, k: kappe ? silv.kappe() : null, kappe, mein, an: null, los: false, ende: 0, seed, glas, n: 0, kipp: 0 }; m.position.set(x, y, z); m.rotation.y = h; root.add(m); if (q.k) root.add(q.k); dinge.push(q); if (dinge.length > 40) wegDing(dinge[0]); return q }
  const wegDing = (q: Ding) => { root.remove(q.m); if (q.k) root.remove(q.k); const i = dinge.indexOf(q); if (i >= 0) dinge.splice(i, 1); else if (teile.includes(q)) teile.splice(teile.indexOf(q), 1); if (zuend?.ding === q) zuend = null; if (abzug?.ding === q) abzug = null }
  const spitze = (q: Ding, o = v3()): V => { const l = (q.m.userData.lunte as number[] | undefined) ?? [0, 0.1, 0]; return o.set(l[0], l[1], l[2]).applyQuaternion(q.m.quaternion).add(q.m.position) } // liegt das Glas um, liegt auch die Lunte woanders
  const stelle = () => {
    if (!hand) return; const a = hand.a, seed = Math.floor(Math.random() * 9999); let p = vor(0.8), glas = ''
    if (istRakete(a)) { const g = glasNah(); if (!g) { stelleGlas(); return } glas = g.id; p = { x: g.x, y: g.y + 0.03, z: g.z } } else if (d.nass(p.x, p.z)) { d.say('Hier ist es zu nass.'); return }
    const q = setzDing(a, `${d.id}-${nr++}`, p.x, p.y, p.z, d.ich().h + Math.PI, hand.kappe, true, glas, seed); d.senden({ k: 'p', i: q.id, a, p: r3(q), h: Math.round(q.h * 100) / 100, c: hand.kappe ? 1 : 0, g: glas, s: seed }); weghand(); d.ton('punch', 18); if (q.kappe) beginneAbzug(q); else beginneZuend(q)
  }
  const beginneAbzug = (q: Ding | null) => { abzug = { ding: q, t: 0 }; if (q) hin(q); d.ton('pick', 6) }
  /** vor das Teil stellen und hinschauen */
  const hin = (q: Ding) => {
    if (q.kipp) { const p = d.ich(), t = spitze(q), c = Math.cos(q.kipp), s = Math.sin(q.kipp), seite = (p.x - t.x) * c - (p.z - t.z) * s > 0 ? 1 : -1; d.setFuss({ x: t.x + c * seite * 0.8, z: t.z - s * seite * 0.8, h: Math.atan2(-c * seite, s * seite) }); d.ducken(true); return }
    const p = d.ich(), dx = q.x - p.x, dz = q.z - p.z, l = Math.hypot(dx, dz) || 1, e = 0.85; d.setFuss({ x: q.x - (dx / l) * e, z: q.z - (dz / l) * e, h: Math.atan2(dx, dz) }); d.ducken(true)
  }
  const beginneZuend = (q: Ding | null) => { if (!feuer) { d.say('Dein Feuerzeug ist weg! Such es am Boden.'); return } if (d.nass(d.ich().x, d.ich().z)) return; zuend = { ding: q, ox: 0.16, oy: -0.12, nah: 0, ang: 0, knopf: 0 }; steck = 0; blickX = blickY = 0; if (q) hin(q); d.aendert() }
  const abbruch = () => { if (zuend || abzug) { if (zuend?.ding || abzug?.ding) d.ducken(false); zuend = null; abzug = null; d.aendert(); return true } return false }
  const gesehen = () => { if (erlaubt(Date.now()) || sek - sterneAt < 25) return; const p = d.ich(); if (d.streife(p.x, p.z)) { sterneAt = sek; d.stern() } }
  const brennt = () => {
    const q = zuend!.ding; zuend = null; steck = 0.55; d.ton('lunte', 0)
    if (q?.start) { d.ducken(false); q.an = 0; q.start() } else if (q) { d.ducken(false); q.an = 0; d.senden({ k: 'l', i: q.id }); d.say(istRakete(q.art) ? 'Sie brennt! Geh ein paar Schritte zurück.' : 'Es brennt! Abstand halten.') }
    else if (hand) { hand.an = true; hand.rest = hand.a === 'kerze' ? 46 : WARE[hand.a].lunte; if (hand.a !== 'kerze') d.say('Die Lunte brennt! Feuerzeug einstecken, dann werfen.') } d.aendert()
  }
  const wurfVon = (): V => { const p = d.ich(); return v3(p.x + Math.sin(p.h) * 0.45 - Math.cos(p.h) * 0.2, p.y + 1.45, p.z + Math.cos(p.h) * 0.45 + Math.sin(p.h) * 0.2) }
  /** Nur noch selten fliegt das Feuerzeug aus Versehen mit: höchstens alle vier Minuten, und dann meistens auch nicht */
  const ups = (): boolean => { if (sek - upsAt < 240 || Math.random() > 0.12) return false; upsAt = sek; return true }
  const wirfFeuerzeug = () => { const p = d.ich(), o = wurfVon(), v = 7; upsAt = sek; feuer = false; const m = silv.feuerzeug(); root.add(m); feuerBoden = { m, x: o.x, y: o.y, z: o.z, vx: Math.sin(p.h) * v, vy: 3.4, vz: Math.cos(p.h) * v, t: 0 }; wurfT = 0; steck = 0; d.ton('punch', 8); d.say(hand?.an ? 'Ups! Du hast das Feuerzeug geworfen. Der Böller brennt noch in deiner Hand!' : 'Ups, das Feuerzeug ist weg geflogen.') }
  /** Mit Absicht: brennend in die Kiste oder auf den Aufbau */
  const feuerzeugZiel = (): { x: number; y: number; z: number } | null => {
    const p = d.ich(); let b: { x: number; y: number; z: number } | null = null, e = 13; const nimmZ = (x: number, y: number, z: number) => { const l = Math.hypot(x - p.x, z - p.z); if (l < e && l > 0.6) { e = l; b = { x, y, z } } }
    for (const k of kisten()) nimmZ(k.x, k.y + k.h * 0.7, k.z); const A = aufb.mein(); if (A) for (const q of A.ort) nimmZ(q.x, q.y + 0.05, q.z); return b
  }
  const wirfInsZiel = () => {
    const z = feuerzeugZiel(); if (!z || !feuer || hand?.an || zuend || abzug || !d.ich().fuss) return; leg(); const p = d.ich(); d.setFuss({ h: Math.atan2(z.x - p.x, z.z - p.z) }); const o = wurfVon(), v = zielWurf(z.x - o.x, z.y - o.y, z.z - o.z, 12), m = silv.feuerzeug(); root.add(m)
    feuer = false; feuerBoden = { m, x: o.x, y: o.y, z: o.z, ...v, t: 0, an: true }; wurfT = 0; steck = 0; d.ton('feuerzeug', 0); d.ton('punch', 10); d.aendert()
  }
  const wirf = (k: number, fallen = false) => {
    if (!hand) return; const a = hand.a, p = d.ich(), o = wurfVon(), v = fallen ? 0.6 : 4.5 + 10 * k, q: Wurf = { art: a, x: o.x, y: fallen ? p.y + 0.95 : o.y, z: o.z, vx: Math.sin(p.h) * v + Math.sin(p.h) * p.sp * 0.6, vy: fallen ? 0 : 2.6 + 3.2 * k, vz: Math.cos(p.h) * v + Math.cos(p.h) * p.sp * 0.6, rest: a === 'erbse' ? 99 : hand.an ? hand.rest : -1, m: stk(a), mein: true, n: 0, liegt: false, dreh: 6 + Math.random() * 9 }
    if (a === 'kerze' || (!hand.an && a !== 'erbse')) { leg(); return }
    root.add(q.m); wuerfe.push(q); d.senden({ k: 't', a, p: r3(q), v: [q.vx, q.vy, q.vz].map((w) => Math.round(w * 100) / 100), r: Math.round(q.rest * 100) / 100 }); weghand(); wurfT = 0; d.ton('punch', 14)
    // gleich das nächste Stück in die Hand
    if (verfuegbar(a) > 0) window.setTimeout(() => { if (!hand && an && !weg) waehl(a) }, a === 'erbse' ? 130 : 700); else if (a !== 'erbse') d.aendert()
  }

  /* ---- Wagen, Kiste, Auto ---- */
  const lasWagen = () => { wagen.schieb = false; d.senden({ k: 'c', x: r3(wagen), h: wagen.h, s: 0 }); d.aendert() }
  const lade = (von: V, nach: () => V, dann: () => void) => { const l = ARTEN.flatMap((a) => Array.from({ length: Math.min(3, Math.ceil((vorrat[a] ?? 0) / WARE[a].pack)) }, () => a)).slice(0, 14); l.forEach((a, i) => flieg(a, von.clone().add(v3((i % 3 - 1) * 0.12, 0, (i % 2) * 0.1)), nach, 0.45 + i * 0.09, () => { d.ton('punch', 20); if (i === l.length - 1) dann() }, 0.7)); if (!l.length) dann() }
  let laedt = false
  /** Kiste oder Wagen in Reichweite? */
  const beiMir = (): boolean => { if (laedt || !zahl(vorrat)) return false; const p = d.ich(); return ort === 'trag' || ((ort === 'kiste' || (ort === 'wagen' && wagen.da)) && Math.hypot(kx - p.x, kz - p.z) < 7 && Math.abs(ky - p.y) < 3) }
  const summe = (a: Vorrat, b: Vorrat): Vorrat => { const o = { ...a }; for (const k of ARTEN) if (b[k]) o[k] = (o[k] ?? 0) + b[k]!; return o }
  const leerRaeumen = () => { if (zahl(vorrat)) return; if (ort === 'kiste' || ort === 'trag') { ort = ''; puff(kiste.m) } }
  const ausladen = (von: V) => {
    if (laedt) return; laedt = true; const p = d.ich(), x = p.x + Math.cos(p.h) * 1.3 + Math.sin(p.h) * 0.5, z = p.z - Math.sin(p.h) * 1.3 + Math.cos(p.h) * 0.5; kx = x; kz = z; ky = d.boden(x, z, p.y + 0.4); kiste.m.position.set(kx, ky, kz); kiste.m.rotation.y = p.h; kiste.m.visible = true; if (wagen.da && Math.hypot(wagen.x - p.x, wagen.z - p.z) < 3) { const wx = p.x - Math.cos(p.h) * 2.4 - Math.sin(p.h) * 0.6, wz = p.z + Math.sin(p.h) * 2.4 - Math.cos(p.h) * 0.6; if (d.frei(p.x, p.y + 0.6, p.z, wx, p.y + 0.6, wz)) { wagen.zx = wx; wagen.zz = wz; wagen.zt = 0.9 } } const v = vorrat; ort = ''; const zeigWagen = wagen.stapel; if (zeigWagen) zeigWagen.visible = false
    lade(von, kisteWelt, () => { laedt = false; vorrat = v; ort = 'kiste'; an = true; if (laden && Math.hypot(kx - laden.b.x, kz - laden.b.z) > 45) d.fertig('raus'); merk(); d.say('Alles ausgeladen. Such dir unten etwas aus!'); d.aendert() })
  }
  const inAuto = (von: V, c: { x: number; y: number; z: number; h: number }) => { if (laedt) return; laedt = true; const v = vorrat; d.ton('open', 0); if (wagen.stapel) wagen.stapel.visible = false; ort = ''; lade(von, () => v3(c.x - Math.sin(c.h) * 1.9, c.y + 0.8, c.z - Math.cos(c.h) * 1.9), () => { laedt = false; if (d.laden?.(c, v)) { vorrat = {}; ort = '' } else { vorrat = v; ort = 'auto' } kiste.m.visible = false; merk(); d.say('Alles im Kofferraum. Fahr los, und öffne ihn dort, wo du feiern willst.'); d.aendert() }) }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || zuend || abzug || laedt) return null
    if (hand?.an) return hand.a === 'kerze' ? null : { t: 'Fallen lassen (G)', tu: () => wirf(0, true) }
    if (feuerBoden && feuerBoden.t > 0.6 && Math.hypot(feuerBoden.x - p.x, feuerBoden.z - p.z) < 1.9) return { t: 'Feuerzeug aufheben (G)', tu: () => { root.remove(feuerBoden!.m); feuerBoden = null; feuer = true; d.ton('pick', 0); d.say('Da ist es ja wieder.') } }
    if (ort === 'trag') { const c = d.auto(p.x, p.z); return c ? { t: 'Kiste in den Kofferraum legen (G)', tu: () => inAuto(v3(p.x, p.y + 1, p.z), c) } : { t: 'Kiste abstellen (G)', tu: () => { const q = vor(0.9); kx = q.x; ky = q.y; kz = q.z; ort = 'kiste'; an = true; merk(); d.ton('punch', 6) } } }
    if (!hand && p.innen) { const f = fachNah(); if (f) return { t: `${WARE[f.a].name} ${wagen.da && Math.hypot(wagen.x - p.x, wagen.z - p.z) < 6 ? 'in den Wagen legen' : 'einstecken'} (G)`, tu: () => nimmWare(f) }; if (!wagen.schieb && wagenNah()) return { t: 'Einkaufswagen nehmen (G)', tu: () => { wagen.da = wagen.schieb = true; wagen.h = p.h; d.ton('open', 6); d.say('Feuerwerk ist umsonst. Was im Aktionsregal liegt, bezahlst du an der Kasse.') } } }
    if (wagen.schieb) { if (p.innen || !zahl(vorrat) || ort !== 'wagen') return { t: 'Wagen loslassen (G)', tu: lasWagen }; const c = d.auto(p.x, p.z); if (c) return { t: 'In den Kofferraum laden (G)', tu: () => { const v = korbWelt(); lasWagen(); inAuto(v, c) } }; return { t: 'Feuerwerk ausladen (G)', tu: () => { const v = korbWelt(); lasWagen(); ausladen(v) } } }
    { const q = hand ? null : schnurStart(); if (q) return { t: 'Zündschnur anzünden (G)', tu: () => beginneZuend(q) } }
    if (hand) {
      const a = hand.a; if (istRakete(a)) { if (!glasNah()) return { t: 'Raketenglas aufstellen (G)', tu: stelleGlas }; if (hand.kappe) return { t: 'Orange Abdeckung abziehen (G)', tu: () => beginneAbzug(null) }; return { t: 'Rakete ins Glas stellen (G)', tu: stelle } }
      if (WARE[a].steht) return { t: `${WARE[a].kurz} hinstellen (G)`, tu: stelle }; return a === 'erbse' ? null : { t: 'Feuerzeug ranhalten (G)', tu: () => beginneZuend(null) }
    }
    const q = dinge.find((o) => o.mein && o.an === null && Math.hypot(o.x - p.x, o.z - p.z) < 1.9); if (q) return q.kappe ? { t: 'Orange Abdeckung abziehen (G)', tu: () => beginneAbzug(q) } : { t: `${WARE[q.art].kurz} anzünden (G)`, tu: () => beginneZuend(q) }
    if (ort === 'auto' && !p.innen) { const c = d.auto(p.x, p.z); if (c) return { t: 'Feuerwerk aus dem Kofferraum holen (G)', tu: () => { d.ton('open', 0); ausladen(v3(c.x - Math.sin(c.h) * 1.9, c.y + 0.9, c.z - Math.cos(c.h) * 1.9)) } } }
    if (wagen.da && Math.hypot(wagen.x - p.x, wagen.z - p.z) < 1.7) return { t: 'Wagen schieben (G)', tu: () => { wagen.schieb = true; leg(); d.ton('pick', 6) } }
    if (ort === 'kiste' && Math.hypot(kx - p.x, kz - p.z) < 1.5) return { t: 'Feuerwerkskiste hochheben (G)', tu: () => { ort = 'trag'; d.ton('pick', 0); merk() } }
    return null
  }

  /* ---- Alles auf einmal ---- */
  const teile: Ding[] = []
  const aufb = makeAufbau({
    THREE, fw, silv, sparsam: d.sparsam, stueck: stk, root, boden: d.boden, ich: d.ich, treffer: (n) => weh(n, false), ton: d.ton,
    teil: (a, x, y, z, h, seed, mein, o) => { const m = o?.blind ? new THREE.Group() : stk(a); m.userData.hoch ??= o?.schief ? 0.3 : a === 'bat49' ? 0.22 : 0.18; m.position.set(x, y, z); m.rotation.y = h; if (!o?.blind) root.add(m); teile.push({ id: '', art: a, x, y, z, h, m, k: null, kappe: false, mein, an: WARE[a].lunte, los: false, ende: 0, seed: Math.abs(Math.floor(seed)), glas: '', n: 0, kipp: 0, wurf: o?.wurf, schief: o?.schief }) },
    wurf: (a, x, y, z, vx, vy, vz, rest, mein) => { const q: Wurf = { art: a, x, y, z, vx, vy, vz, rest, m: stk(a), mein, n: 0, liegt: vy === 0 && a !== 'erbse', dreh: 9 }; q.m.position.set(x, y, z); root.add(q.m); wuerfe.push(q) },
  })
  const eigenbau = makeFeuerPlan({
    THREE, fw, silv, sparsam: d.sparsam, stueck: stk, root, boden: d.boden, ich: d.ich, treffer: (n) => weh(n, false), ton: d.ton,
    teil: (a, x, y, z, h, seed, mein, o) => { const m = o?.blind ? new THREE.Group() : stk(a); m.userData.hoch ??= a === 'bat49' ? 0.22 : 0.18; m.position.set(x, y, z); m.rotation.y = h; if (!o?.blind) root.add(m); teile.push({ id: '', art: a, x, y, z, h, m, k: null, kappe: false, mein, an: WARE[a].lunte, los: false, ende: 0, seed: Math.abs(Math.floor(seed)), glas: '', n: 0, kipp: 0, wurf: o?.wurf, schief: o?.schief }) },
    wurf: (a, x, y, z, vx, vy, vz, rest, mein) => { const q: Wurf = { art: a, x, y, z, vx, vy, vz, rest, m: stk(a), mein, n: 0, liegt: vy === 0 && a !== 'erbse', dreh: 9 }; q.m.position.set(x, y, z); root.add(q.m); wuerfe.push(q) },
  })
  const planBrennt = (B: Bau) => { if (!eigenbau.zuende(B)) return; d.senden({ k: 'pz', i: B.id }); d.fertig('feuer'); gesehen(); d.say('Deine Show läuft! Geh ein Stück zurück und schau zu.'); d.aendert() }
  const planPacken = () => { const B = eigenbau.mein(); if (!B) return; eigenbau.raus(B); d.senden({ k: 'px', i: B.id }); if (!d.admin()) { const v = verbrauch(B.p), r: Vorrat = {}; for (const k of ARTEN) if (v[k]) { const a0 = tasche[k] ?? 0; tasche = dazu(tasche, k, v[k]!); const n = v[k]! - ((tasche[k] ?? 0) - a0); if (n > 0) r[k] = n } if (zahl(r)) { vorrat = dazuAlles(vorrat, r); if (!ort) { const q = vor(1); ort = 'kiste'; kx = q.x; ky = q.y; kz = q.z } } } merk(); d.ton('pick', 0); d.say('Alles wieder eingepackt. Deinen Plan findest du weiter im Editor.'); d.aendert() }
  /** eigene Kiste oder eigener Wagen mit Feuerwerk, dazu die Kisten der anderen */
  const eigene = (): { x: number; y: number; z: number; h: number; wagen: boolean } | null => (laedt || !zahl(vorrat) || d.ich().innen ? null : ort === 'kiste' ? { x: kx, y: ky, z: kz, h: 0.4, wagen: false } : ort === 'wagen' && wagen.da ? { x: wagen.x, y: wagen.y, z: wagen.z, h: 0.95, wagen: true } : null)
  const kisten = (): Array<{ u: string; x: number; y: number; z: number; h: number }> => { const l: Array<{ u: string; x: number; y: number; z: number; h: number }> = [], e = eigene(); if (e) l.push({ u: d.id, ...e }); for (const [u, f] of fremde) if (f.ki?.visible) l.push({ u, x: f.ki.position.x, y: f.ki.position.y, z: f.ki.position.z, h: 0.4 }); return l }
  const inKiste = (x: number, y: number, z: number) => kisten().find((k) => Math.hypot(k.x - x, k.z - z) < 0.6 && y < k.y + k.h + 0.12 && y > k.y - 0.2) ?? null
  const kisteBrennt = (vorWarnung = true) => {
    const e = eigene(); if (!e) return; const v = vorrat, s = Math.floor(Math.random() * 9999), h = kiste.m.rotation.y; vorrat = {}; ort = ''; puff(kiste.m); if (wagen.schieb) lasWagen(); aufb.brand(e.x, e.y, e.z, h, v, s, true, e.wagen); d.senden({ k: 'kb', p: r3(e), h: Math.round(h * 100) / 100, v, s, w: e.wagen ? 1 : 0 }); merk(); d.fertig('feuer'); gesehen(); if (vorWarnung) d.say(e.wagen ? 'Der ganze Wagen brennt! Lauf weg!' : 'Die ganze Kiste brennt! Lauf weg!'); d.aendert()
  }
  const aufbauBrennt = (A: Aufbau) => { if (!aufb.zuende(A)) return; d.senden({ k: 'al', i: A.id }); merk(); d.fertig('feuer'); gesehen(); d.say('Die Zündschnur brennt! Geh ein Stück zurück und schau zu.'); d.aendert() }
  /** Knall oder Flamme an dieser Stelle: Was danebensteht, geht mit los */
  const steckAn = (x: number, y: number, z: number) => {
    const e = eigene(); if (e && Math.hypot(e.x - x, e.z - z) < 0.95 && Math.abs(e.y + 0.3 - y) < 1.2) kisteBrennt(); const A = aufb.mein(); if (A && Math.abs(A.y - y) < 2.5 && aufb.trifft(A, x, z, 0.75)) aufbauBrennt(A); const B = eigenbau.mein(); if (B && Math.abs(B.y - y) < 2.5 && eigenbau.trifft(B, x, z, 0.6)) planBrennt(B)
    for (const q of dinge) if (q.mein && q.an === null && Math.hypot(q.x - x, q.z - z) < 0.7 && Math.abs(q.y - y) < 1) { q.an = 0; if (q.k) { root.remove(q.k); q.k = null; q.kappe = false } if (zuend?.ding === q || abzug?.ding === q) abbruch(); d.senden({ k: 'l', i: q.id }) }
  }
  const attrappe = (x: number, y: number, z: number, hoch: number, start: () => void): Ding => { const m = new THREE.Group(); m.position.set(x, y, z); m.userData.lunte = [0, hoch, 0]; return { id: '', art: 'vulkan', x, y, z, h: 0, m, k: null, kappe: false, mein: true, an: null, los: false, ende: 0, seed: 0, glas: '', n: 0, kipp: 0, start } }
  const schnurStart = (): Ding | null => { const A = aufb.mein(), p = d.ich(), B = eigenbau.mein(); if (B) { const w = eigenbau.zuend(B); if (Math.hypot(w.x - p.x, w.z - p.z) < 1.9 && Math.abs(w.y - p.y) < 1.5) return attrappe(w.x, w.y, w.z, 0.035, () => planBrennt(B)) } return A && Math.hypot(A.x - p.x, A.z - p.z) < 1.9 && Math.abs(A.y - p.y) < 1.5 ? attrappe(A.x, A.y, A.z, 0.035, () => aufbauBrennt(A)) : null }
  const kisteZuenden = () => { const e = eigene(), p = d.ich(); if (!e || !p.fuss || !p.ok || zuend || abzug || hand?.an) return; const dx = p.x - e.x, dz = p.z - e.z, l = Math.hypot(dx, dz) || 1; if (l > 3.4) return; if (wagen.schieb) lasWagen(); leg(); beginneZuend(attrappe(e.x + (dx / l) * 0.4, e.y, e.z + (dz / l) * 0.4, e.h + 0.02, () => kisteBrennt())) }
  /** Die eigene Kiste (auch aus dem Kofferraum) kommt am Fallschirm zu einem herunter */
  let rufT = 0, rufWarte = 0
  const schirm = new THREE.Group(); { const s = new THREE.Mesh(new THREE.SphereGeometry(1.15, 20, 9, 0, 6.283, 0, 1.25).scale(1, 0.75, 1), new THREE.MeshStandardMaterial({ color: 0xd6303a, roughness: 0.8, side: THREE.DoubleSide })); s.position.y = 1.75; schirm.add(s); for (let i = 0; i < 6; i++) { const a = i * 1.047, g = new THREE.CylinderGeometry(0.008, 0.008, 1.7, 4), m = new THREE.Mesh(g, new THREE.MeshBasicMaterial({ color: 0xe8e8e8 })); m.position.set(Math.sin(a) * 0.66, 1.25, Math.cos(a) * 0.66); m.rotation.set(Math.cos(a) * 0.52, 0, -Math.sin(a) * 0.52); schirm.add(m) } schirm.visible = false; kiste.m.add(schirm) }
  const rufen = () => {
    const p = d.ich(); if (!p.fuss || !p.ok || laedt || zuend || abzug || hand?.an || rufWarte > sek) return
    if (ort === 'trag') { d.say('Du trägst die Kiste schon.'); return } if (wagen.schieb) lasWagen()
    vorrat = dazuAlles(vorrat, d.ausAutos?.() ?? {}); if (!zahl(vorrat)) { d.say('Du hast gerade kein Feuerwerk in einer Kiste. Im Supermarkt gibt es alles umsonst.'); return }
    const q = vor(1.7); if (d.nass(q.x, q.z)) { d.say('Hier würde die Kiste ins Wasser fallen.'); return }
    kx = q.x; ky = q.y; kz = q.z; ort = 'kiste'; an = true; rufT = 1; rufWarte = sek + 4; kiste.m.rotation.y = p.h; if (wagen.stapel) wagen.stapel.visible = false; merk(); d.ton('pick', 0); d.say('Deine Silvesterkiste kommt!'); d.aendert()
  }
  const brennbar = (v: Vorrat): Vorrat => { const o = { ...v }; delete o.erbse; return o }
  /** Quelle für den Aufbau: die Kiste (oder der Wagen), sonst die Jackentasche */
  const quelle = (): 'kiste' | 'tasche' | null => { const p = d.ich(), e = eigene(); return e && Math.hypot(e.x - p.x, e.z - p.z) < 30 && zahl(brennbar(vorrat)) ? 'kiste' : !p.innen && zahl(brennbar(tasche)) > 1 ? 'tasche' : null }
  const bereit = () => {
    const alt = aufb.mein(), p = d.ich(); if (!p.fuss || !p.ok || zuend || abzug || laedt || hand?.an) return
    if (eigenbau.mein()) { planPacken(); return }
    if (alt) { vorrat = dazuAlles(vorrat, alt.v); aufb.raus(alt); d.senden({ k: 'ax', i: alt.id }); if (!ort) { const q = vor(1); ort = 'kiste'; kx = q.x; ky = q.y; kz = q.z } merk(); d.ton('pick', 0); d.say('Alles wieder in der Kiste.'); d.aendert(); return }
    leg(); const von = quelle(); if (!von) return; const v = brennbar(von === 'kiste' ? vorrat : tasche), frei = (x: number, z: number) => !d.nass(x, z) && d.frei(p.x, p.y + 0.7, p.z, x, p.y + 0.7, z)
    const w = [0, 0.6, -0.6, 1.2, -1.2, 1.9, -1.9, 2.6, -2.6, Math.PI].find((a) => { const h = p.h + a; return aufb.platz(p.x + Math.sin(h), p.y, p.z + Math.cos(h), h, v, frei) }); if (w === undefined) { d.say('Hier ist zu wenig Platz. Geh auf eine freie Fläche, zum Beispiel in einen Park.'); d.ton('jam', 0); return }
    if (wagen.schieb) lasWagen(); const h = p.h + w, x = p.x + Math.sin(h), z = p.z + Math.cos(h), A = aufb.setz(`${d.id}-${nr++}`, d.id, x, d.boden(x, z, p.y + 0.4), z, h, v, Math.floor(Math.random() * 9999), true); if (!A) return
    const rest: Vorrat = {}, q = von === 'kiste' ? vorrat : tasche; if (q.erbse) rest.erbse = q.erbse; if (von === 'kiste') { vorrat = rest; if (!zahl(rest)) { ort = ''; puff(kiste.m) } } else tasche = rest
    d.setFuss({ h }); sendeAufbau(A); merk(); d.ton('open', 0); d.ton('punch', 10); d.say(`Alles bereit: ${A.stellen.length} Teile an einer Zündschnur. Zünde sie vorn an (G).`); d.aendert()
  }
  const sendeAufbau = (A: Aufbau) => d.senden({ k: 'a', i: A.id, p: r3(A), h: Math.round(A.h * 100) / 100, v: A.v, s: A.seed })
  let kisteWar = false
  const sendeKiste = () => { const da = ort === 'kiste' && zahl(vorrat) > 0; if (da) d.senden({ k: 'x', p: [kx, ky, kz].map((q) => Math.round(q * 100) / 100), h: Math.round(kiste.m.rotation.y * 100) / 100, v: vorrat }); else if (kisteWar) d.senden({ k: 'x' }); kisteWar = da }

  /* ---- Schüsse, die abprallen und wehtun ---- */
  const frei3 = (a: P3, b: P3) => d.frei(...a, ...b)
  const prall: Prall = (a, b) => {
    const q = bkStrahl(...a, ...b); if (q) return q.n; const g = d.boden(b[0], b[2], a[1] + 0.3); if (b[1] < g + 0.05 && b[1] < a[1]) return [0, 1, 0]; if (d.frei(...a, ...b)) return null
    if (!d.frei(a[0], a[1], a[2], b[0], a[1], a[2])) return [-Math.sign(b[0] - a[0]) || 1, 0, 0]; if (!d.frei(a[0], a[1], a[2], a[0], a[1], b[2])) return [0, 0, -Math.sign(b[2] - a[2]) || 1]; return [0, -Math.sign(b[1] - a[1]) || 1, 0]
  }
  interface Ladung { b: Bahn; t: number; ende: P3; r: number; n: number; mein: boolean; traf: boolean }
  const ladungen: Ladung[] = []; let wehT = -1e9
  /** mich treffen; mehrere Schüsse im selben Moment zählen nicht einzeln */
  const weh = (n: number, um: boolean) => { if (n <= 0 || !d.ich().ok || sek - wehT < 0.3) return; wehT = sek; d.treffer(n, um) }
  /** Rakete oder Batterieschuss: Schweif, Bild am Ende, und wer in der Bahn oder daneben steht, wird verletzt */
  const schuss = (o: P3, v: P3, dauer: number, c: (typeof FARBEN)[number], dick: number, bild: Bild, fi: number, gross: number, seed: number, mein: boolean, n: number): Bahn => {
    const innen = [[0.8, 0, 0], [-0.8, 0, 0], [0, 0, 0.8], [0, 0.8, 0]].every((q) => !d.frei(...o, o[0] + q[0], o[1] + q[1], o[2] + q[2])), b = flugbahn(o, v, dauer, innen ? (p, q) => bkStrahl(...p, ...q)?.n ?? null : prall), e = b.p[b.p.length - 1]
    let r = gross; if (b.prall) { fw.spur(b.p, SCHRITT, fw.t, c, dick); r = Math.max(2.6, Math.min(gross, platzUm(e, gross, frei3))) } else fw.steig(o[0], o[1], o[2], v[0], v[1], v[2], dauer, fw.t, c, dick)
    fw.bild(bild, e[0], e[1], e[2], fi, r, seed, fw.t + b.dauer); ladungen.push({ b, t: 0, ende: e, r: b.prall ? 6 : 5, n, mein, traf: false }); return b
  }
  const tickLadungen = (dt: number) => {
    const p = d.ich(), my = p.y + 0.95; for (let i = ladungen.length - 1; i >= 0; i--) {
      const q = ladungen[i]; q.t += dt; if (!q.traf && q.t > 0.08 && q.t < q.b.dauer) { const o = bahnOrt(q.b, q.t), w = bahnOrt(q.b, q.t - dt); for (const k of [0, 0.5]) if (Math.hypot(o[0] + (w[0] - o[0]) * k - p.x, o[2] + (w[2] - o[2]) * k - p.z) < 0.55 && Math.abs(o[1] + (w[1] - o[1]) * k - my) < 1) { q.traf = true; weh(Math.round(q.n * 0.7), true); break } }
      if (q.t < q.b.dauer) continue; ladungen.splice(i, 1); const [x, y, z] = q.ende, e = Math.hypot(p.x - x, my - y, p.z - z); if (e < q.r && d.frei(x, y, z, p.x, my, p.z)) weh(splitter(q.n, e, q.r), e < q.r * 0.45); steckAn(x, y, z); if (q.mein) d.sprengung(x, y, z, q.r, q.n)
    }
  }

  /* ---- Ablauf je Bild ---- */
  const raketeLos = (q: Ding) => {
    q.los = true; const W = q.wurf, s = Math.sin(q.seed), lx = W ? W[0] : q.kipp ? Math.sin(q.kipp) * 26 : s * 1.6, lz = W ? W[2] : q.kipp ? Math.cos(q.kipp) * 26 : Math.cos(q.seed * 1.7) * 1.6, vy = W ? W[1] : q.kipp ? 7 : 42, dauer = W ? W[3] : q.kipp ? 1 : 1.75, o = v3(0, 0.75, 0).add(q.m.position), fi = q.art === 'rgold' ? 3 : q.seed % 8, bild: Bild = q.art === 'rgold' ? 'weide' : q.art === 'rblink' ? (q.seed % 2 ? 'blink' : 'knister') : (['kugel', 'chrys', 'doppel', 'ring', 'herz', 'palme'] as const)[q.seed % 6]
    fw.laut('pfeif', o.x, o.y, o.z); for (let i = 0; i < 5; i++) fw.rauch(q.x, q.y + 0.4, q.z, 0.5, 1.8, 0.3); const bahn = schuss([o.x, q.kipp ? q.m.position.y + 0.12 : o.y, o.z], [lx, vy, lz], dauer, FARBEN[3], 1.1, bild, fi, q.kipp ? 9 : W ? 9 + vy * 0.32 : 24, q.seed, q.mein, 42); fluege.push({ m: q.m, a: o, b: () => o, t: 0, d: bahn.dauer, bogen: 0, dann: () => undefined, bahn }); q.m = new THREE.Group(); q.m.position.set(q.x, q.y, q.z); q.ende = sek + 3; if (q.mein) { d.fertig('rakete'); gesehen() }
  }
  const tickDing = (q: Ding, dt: number) => {
    if (q.k) { spitze(q, q.k.position).y -= 0.018 }
    if (q.an === null) { if (q.ende && sek > q.ende) wegDing(q); return } q.an += dt; const w = WARE[q.art], t = q.an - w.lunte
    if (t < 0) { const e = spitze(q), f = kl(q.an / w.lunte), l = (q.m.userData.lunte as number[] | undefined)?.[1] ?? 0.1; e.y -= Math.min(0.05, l) * f; lunteT -= dt; fw.lunte(e.x, e.y, e.z, dt * 70 + Math.random() | 0); if (lunteT <= 0) { lunteT = 0.4; d.ton('lunte', Math.hypot(e.x - d.ich().x, e.z - d.ich().z) * 2) } return }
    if (istRakete(q.art)) { if (!q.los) raketeLos(q); else if (sek > q.ende) wegDing(q); return }
    if (!q.los) { q.los = true; if (q.mein) { d.fertig('feuer'); gesehen() } }
    if (q.art === 'vulkan') {
      const D = 15; if (t > D) { if (!q.ende) q.ende = sek + 60; if (sek > q.ende) wegDing(q); return } const k = Math.min(1, t / 3) * Math.min(1, (D - t) / 1.6), n = Math.round(dt * (d.sparsam ? 130 : 260) * (0.4 + 0.6 * k)); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, s = Math.random() * 1.1; fw.funke(q.x, q.y + 0.21, q.z, Math.cos(a) * s, (4 + Math.random() * 6) * (0.35 + 0.65 * k), Math.sin(a) * s, 0.6 + Math.random() * 0.8, FARBEN[3], 0.06, { k: 0.8, g: 8, d: t > 8 ? FARBEN[(q.seed + 1) % 8] : [1, 0.45, 0.1], art: t > 9 && Math.random() < 0.35 ? 2 : 0 }) }
      if (q.n < Math.floor(t * 2.2)) { q.n++; fw.laut('zisch', q.x, q.y, q.z); fw.blitz(q.x, q.y + 1, q.z, FARBEN[3], 0.28 * k, 0.6); fw.rauch(q.x, q.y + 1.5, q.z, 1.1, 3, 0.16) }
    } else if (q.art === 'kreisel') {
      const D = 4.6; if (t > D) { wegDing(q); return } if (!q.n) { q.n = 1; fw.laut('pfeif', q.x, q.y, q.z) } const r = 0.5 + t * 0.42, a = t * 5 + q.seed, x = q.x + Math.cos(a) * r, z = q.z + Math.sin(a) * r, y = d.boden(x, z, q.y + 0.4) + 0.02 + Math.abs(Math.sin(t * 9)) * 0.12; q.m.position.set(x, y, z); q.m.rotation.y = t * 48; const n = Math.round(dt * 220); for (let i = 0; i < n; i++) { const w2 = t * 48 + (i % 2) * Math.PI + Math.random() * 0.4; fw.funke(x, y + 0.02, z, Math.cos(w2) * 5, 0.6 + Math.random(), -Math.sin(w2) * 5, 0.25 + Math.random() * 0.25, FARBEN[(q.seed + Math.floor(t * 1.5)) % 8], 0.055, { k: 3 }) } if (t + dt > D) fw.knall(x, y, z, 0.6)
    } else {
      const gross = q.art === 'bat49', N = gross ? 49 : 16, takt = gross ? 0.42 : 0.85, h = (q.m.userData.hoch as number | undefined) ?? 0.2
      while (q.n < N && t >= (gross && q.n >= 40 ? 40 * takt + (q.n - 40) * 0.09 : q.n * takt)) { const i = q.n++, seite = gross ? ((i % 7) - 3) / 3 : ((i % 4) - 1.5) / 3, a = q.h + Math.PI / 2, v = gross ? 34 + (i % 3) * 3 : 30; schuss([q.x + Math.sin(a) * seite * 0.12, q.y + h, q.z + Math.cos(a) * seite * 0.12], [Math.sin(a) * seite * 9 + (q.schief?.[0] ?? 0), v, Math.cos(a) * seite * 9 + (q.schief?.[1] ?? 0)], 1.05, FARBEN[(q.seed + i) % 8], 0.8, gross ? BILDER[(q.seed + (i / 7 | 0)) % BILDER.length] : (['kugel', 'blink', 'chrys', 'knister'] as const)[(i / 4 | 0) % 4], q.seed + (i >> 2), gross ? 13 : 10, q.seed + i, q.mein, gross ? 24 : 20); fw.laut('schuss', q.x, q.y, q.z); fw.funke(q.x, q.y + h + 0.1, q.z, 0, 0, 0, 0.1, [1, 0.8, 0.5], 1, { art: 3 }); if (i % 3 === 0) fw.rauch(q.x, q.y + h + 0.3, q.z, 0.8, 2.4, 0.28, undefined, 1.4) }
      if (q.n >= N && !q.ende) q.ende = sek + 60; if (q.ende && sek > q.ende) wegDing(q)
    }
  }
  const peng = (x: number, y: number, z: number, s: number, mein: boolean) => { fw.knall(x, y, z, s); steckAn(x, y, z); const p = d.ich(), e = Math.hypot(p.x - x, p.z - z, p.y - y); if (e < 3 && d.frei(x, y + 0.25, z, p.x, p.y + 0.9, p.z)) weh(splitter(36 * s, e, 3), e < 1.2); if (mein) d.sprengung(x, y + 0.2, z, 3, 36 * s) }
  const tickWurf = (q: Wurf, dt: number): boolean => {
    if (q.rest < 90) { q.rest -= dt; const l = (q.m.userData.lunte as number[] | undefined) ?? [0, 0.1, 0], e = v3(l[0], l[1], l[2]).applyQuaternion(q.m.quaternion).add(q.m.position); if (!q.n) fw.lunte(e.x, e.y, e.z, dt * 60 + Math.random() | 0) }
    if (!q.liegt) {
      q.vy -= 12.5 * dt; const nx = q.x + q.vx * dt, ny = q.y + q.vy * dt, nz = q.z + q.vz * dt; if (Math.hypot(q.vx, q.vz) > 1 && !d.frei(q.x, q.y + 0.1, q.z, nx + q.vx * 0.02, ny + 0.1, nz + q.vz * 0.02)) { q.vx *= -0.35; q.vz *= -0.35; if (q.art === 'erbse') { fw.plopp(q.x, q.y, q.z); return false } } else { q.x = nx; q.z = nz } q.y = ny
      if (q.vy < 0 && q.art !== 'erbse' && q.rest < 90) { const k = inKiste(q.x, q.y, q.z); if (k && !aufb.braende.some((b) => Math.hypot(b.x - q.x, b.z - q.z) < 1)) { q.x = k.x + (q.x - k.x) * 0.3; q.z = k.z + (q.z - k.z) * 0.3; q.y = k.y + k.h * 0.8; q.liegt = true; q.rest = Math.min(q.rest, 1.4); d.ton('punch', 12) } }
      const b = d.boden(q.x, q.z, q.y + 0.5) + 0.02; if (q.y < b) { q.y = b; if (d.nass(q.x, q.z)) { fw.rauch(q.x, b, q.z, 0.4, 1, 0.3); return false } if (q.art === 'erbse') { fw.plopp(q.x, b, q.z); if (q.mein) gesehen(); return false } if (q.vy < -1.6) { q.vy *= -0.34; q.vx *= 0.55; q.vz *= 0.55 } else { q.vy = 0; q.vx *= Math.exp(-dt * 5); q.vz *= Math.exp(-dt * 5); if (Math.hypot(q.vx, q.vz) < 0.15) q.liegt = true } }
      q.m.rotation.x += q.dreh * dt * (q.y > b + 0.03 ? 1 : 0.2); q.m.rotation.z = q.y > b + 0.03 ? q.m.rotation.z + q.dreh * 0.6 * dt : Math.PI / 2
    }
    q.m.position.set(q.x, q.y, q.z); if (q.rest > 0) return true
    if (q.art === 'kette') { const n = Math.floor(-q.rest / 0.085); while (q.n <= Math.min(17, n)) { q.n++; q.x += (Math.random() - 0.5) * 0.5; q.z += (Math.random() - 0.5) * 0.5; q.y += Math.random() * 0.15; peng(q.x, q.y, q.z, 0.42, q.mein && q.n % 6 === 0) } if (q.n > 17) { if (q.mein) zaehl(); return false } return true }
    peng(q.x, q.y, q.z, 1, q.mein); if (q.mein) zaehl(); return false
  }
  const zaehl = () => { boellerN++; gesehen(); if (boellerN >= 3) d.fertig('boeller') }
  const show = (dt: number, cam: T.PerspectiveCamera) => {
    const ms = Date.now(), s = probe ? (ms - probe) / 1000 : seitNull(ms); if (probe && s > 150) { probe = 0; d.say('Das war die Generalprobe. Um Mitternacht geht es richtig los!') }
    const n = Math.floor(s) + 3; if (Math.abs(n - letzteS) > 6) letzteS = n - 1
    while (letzteS < n) { letzteS++; if (cam.position.y > 1200) continue; for (const q of schuesse(letzteS)) { const e = Math.hypot(q.x - cam.position.x, q.z - cam.position.z); if (e > 1700 || (d.sparsam && q.seed % 5 === 0 && q.bild !== 'jahr')) continue; const at = fw.t + (letzteS + q.dt - s), D = 1.9, K = 0.42, b = d.boden(q.x, q.z, 300) + 3, vy = (q.y * K) / (1 - Math.exp(-K * D)); if (q.bild === 'jahr') { cam.getWorldDirection(tmp); const l = Math.hypot(tmp.x, tmp.z) || 1; fw.bild('jahr', cam.position.x + (tmp.x / l) * 420, cam.position.y + 92, cam.position.z + (tmp.z / l) * 420, q.farbe, 66, q.seed, at, String(neuesJahr(ms))); continue } const z = fw.steig(q.x, b, q.z, Math.sin(q.seed) * 3, vy, Math.cos(q.seed) * 3, D, at - D, FARBEN[3], 1.5); fw.bild(q.bild, z.x, z.y, z.z, q.farbe, (q.bild === 'weide' ? 50 : 66) * q.gross, q.seed, z.at) } }
    const c = s >= -10 && s < 0 ? Math.ceil(-s) : s >= 0 && s < 9 ? 0 : null; if (c !== cd) { if (c !== null && c > 0) d.ton('ring', 8); if (c === 0) { d.ton('jubel', 0); glockT = 0.2 } cd = c; d.aendert() }
    if (s >= 0 && s < 40) { glockT -= dt; if (glockT <= 0) { glockT = 2.6; d.ton('glocke', 10) } }
    return s
  }

  /* ---- Leute auf den Festplätzen ---- */
  const leute: G[] = []; let festNah = -1; const runden = new Map<number, number>()
  const feier = (s: number, dt: number) => {
    const p = d.ich(), da = feiert(s) && p.y < 200; let b = -1, e = 190; FESTE.forEach((f, i) => { const l = Math.hypot(f.x - p.x, f.z - p.z); if (l < e) { e = l; b = i } }); if (!da) b = -1
    if (b !== festNah) { festNah = b; if (b >= 0 && !leute.length) for (let i = 0; i < 5; i++) { const m = d.figur(['#1e3a5f', '#8b1e2d', '#3f6b3a', '#c9a227', '#5b3a7a'][i], ['#1f2937', '#2b2b2b', '#3b3026', '#1e293b', '#111827'][i], 310 + i * 17); root.add(m); leute.push(m) } for (const m of leute) m.visible = b >= 0 }
    if (!da) return
    FESTE.forEach((f, i) => {
      const l = Math.hypot(f.x - p.x, f.z - p.z); if (l > 1000) return; const u = feierPhase(s, i), gy = d.boden(f.x, f.z, 60), stufe = runden.get(i) ?? 0, key = u.runde * 10
      const los = (n: number, t: number, tu: () => void) => { if (u.t > t && u.t < t + 1.5 && stufe < key + n) { runden.set(i, key + n); tu() } }
      los(1, 9, () => { const z = fw.steig(f.x, gy + 0.6, f.z, Math.sin(u.runde) * 2, 40, Math.cos(u.runde) * 2, 1.7); fw.laut('pfeif', f.x, gy, f.z); fw.bild(BILDER[(u.runde * 3 + i) % BILDER.length], z.x, z.y, z.z, u.runde + i, 24, u.runde + i, z.at) })
      for (let k = 0; k < 6; k++) los(2 + k, 12 + k * 0.5, () => { const a = ((k - 2.5) / 2.5) * 7, z = fw.steig(f.x + 1.2, gy + 0.2, f.z, a, 31, 0, 1.1, fw.t, FARBEN[(u.runde + k) % 8], 0.8); fw.laut('schuss', f.x, gy, f.z); fw.bild(k % 2 ? 'kugel' : 'blink', z.x, z.y, z.z, u.runde + k, 11, k + u.runde * 7, z.at) })
      if (i !== festNah) return
      leute.forEach((m, k) => {
        const w0 = (k / 5) * 6.283 + i, R = 6.2, dran = k === u.wer, t = u.t, r = !dran ? R : t < 3 ? R - (R - 0.9) * glatt(t / 3) : t < 5.6 ? 0.9 : t < 8.2 ? 0.9 + (R - 0.9) * glatt((t - 5.6) / 2.6) : R, laeuft = dran && ((t > 0.2 && t < 2.9) || (t > 5.7 && t < 8.1)), x = f.x + Math.sin(w0) * r, z = f.z + Math.cos(w0) * r, raus = dran && t > 5.6 && t < 8.2
        m.position.set(x, d.boden(x, z, gy + 3), z); m.rotation.y = raus ? w0 : w0 + Math.PI; m.userData.duck = dran && t > 2.9 && t < 5.6; d.pose(m, sek * (laeuft ? 9 : 1.1) + k, laeuft ? 3.4 : 0.05)
        const U = m.userData as Record<string, T.Object3D | undefined>, jub = t > 10.4 && t < 13.5 ? glatt((t - 10.4) * 2) * glatt((13.5 - t) * 2) : 0, kerze = !dran && k % 2 === 0, inn = m.children[0]
        if (jub > 0.05 || kerze) { const q = v3(-0.3, 1.25 + 0.75 * jub + (kerze ? 0.2 : 0) + Math.sin(sek * 7 + k) * 0.05, 0.36); if (U.armR) reach(U.armR, U.elbowR, q, -1); if (jub > 0.05 && U.armL) reach(U.armL, U.elbowL, q.clone().setX(0.3), 1); if (kerze && e < 70) { m.updateMatrixWorld(true); inn.localToWorld(q); q.y += 0.3; for (let n = 0; n < dt * 40; n++) { const a = Math.random() * 6.283; fw.funke(q.x, q.y, q.z, Math.cos(a), Math.random() - 0.3, Math.sin(a), 0.2 + Math.random() * 0.15, [1, 0.9, 0.6], 0.03, { k: 4 }) } } }
        if (dran && t > 3.4 && t < 9) fw.lunte(f.x, gy + 0.68, f.z, dt * 30 + Math.random() | 0)
      })
      jubelT -= dt; if (u.t > 10.6 && u.t < 11 && jubelT <= 0) { jubelT = 8; d.ton('jubel', e * 0.7) }
    })
    glasFest.visible = festNah >= 0; if (festNah >= 0) { const f = FESTE[festNah], gy = d.boden(f.x, f.z, 60); glasFest.position.set(f.x, gy, f.z); const u = feierPhase(s, festNah); glasFest.children[1].visible = u.t > 1.5 && u.t < 9; const lx = f.x - 3.2, lz = f.z + 2.4, li = glasFest.children[3].getObjectByName('Licht'); if (li) li.scale.setScalar(1 + Math.sin(sek * 9) * 0.03 + Math.sin(sek * 23) * 0.02); for (let n = 0; n < dt * (d.sparsam ? 40 : 90); n++) { const a = Math.random() * 6.283, q = Math.random() * 0.36; fw.funke(lx + Math.sin(a) * q, gy + 0.72, lz + Math.cos(a) * q, 0, 1 + Math.random() * 1.6, 0, 0.35 + Math.random() * 0.45, [1, 0.62, 0.18], 0.34, { k: 0.9, g: -0.5, d: [0.9, 0.18, 0.02] }) } if (Math.random() < dt * 5) fw.funke(lx, gy + 0.9, lz, (Math.random() - 0.5) * 1.4, 2 + Math.random() * 2, (Math.random() - 0.5) * 1.4, 1.6, [1, 0.6, 0.2], 0.03, { k: 0.7, g: 0.4 }) }
  }
  const glasFest = new THREE.Group(); { const g = silv.glas(), r = stk('rbunt'), bt = stk('bat16'); r.position.y = 0.03; bt.position.set(1.2, 0, 0); const sch = silv.schale(); sch.position.set(-3.2, 0, 2.4); glasFest.add(g, r, bt, sch); glasFest.visible = false; root.add(glasFest) }

  let weg = false
  const tick = (dt: number, cam: T.PerspectiveCamera, knopf: boolean) => {
    sek += dt; const p = d.ich(); fw.tick(dt, cam, d.hoehe()); const s = show(dt, cam); feier(s, dt)
    // Laden in der Nähe einrichten
    { let b: Poi | null = null, e = 85; for (const l of laeden) { const q = Math.hypot(l.b.x - p.x, l.b.z - p.z); if (q < e) { e = q; b = l } } ware.visible = !!b; if (b && b !== laden) maL = bauLaden(b); for (const f of faecher) if (f.weg.size) for (const [i, t] of f.weg) if (sek > t) { f.weg.delete(i); for (const q of f.teile) { q.setMatrixAt(i, f.mats[i]); q.instanceMatrix.needsUpdate = true } } }
    greifZiel.t += dt; if (wurfT >= 0 && (wurfT += dt) > 0.45) wurfT = -1
    // Wagen
    if (wagen.da) {
      if (wagen.schieb && (!p.fuss || !p.ok)) lasWagen()
      if (wagen.schieb) { wagen.h = p.h; let x = p.x + Math.sin(p.h) * 0.88, z = p.z + Math.cos(p.h) * 0.88; const q = stepWalker({ ...newWalker(x + Math.sin(p.h) * 0.2, z + Math.cos(p.h) * 0.2, p.h, p.y), lvl: p.lvl }, { fwd: false, back: false, left: false, right: false }, 0.016), dx = q.x - x - Math.sin(p.h) * 0.2, dz = q.z - z - Math.cos(p.h) * 0.2; if (Math.hypot(dx, dz) > 0.03 && Math.hypot(dx, dz) < 2) { d.setFuss({ x: p.x + dx * 0.6, z: p.z + dz * 0.6 }); x += dx; z += dz } wagen.x = x; wagen.z = z; wT -= dt; if (wT <= 0 && p.sp > 0.3) { wT = 0.28; d.senden({ k: 'c', x: r3(wagen), h: Math.round(wagen.h * 100) / 100, s: 1 }) } }
      if (wagen.schieb) wagen.zt = 0; if (wagen.zt > 0) { wagen.zt -= dt; const k = Math.min(1, dt * 5); wagen.x += (wagen.zx - wagen.x) * k; wagen.z += (wagen.zz - wagen.z) * k; if (wagen.zt <= 0) d.senden({ k: 'c', x: r3(wagen), h: wagen.h, s: 0 }) }
      wagen.y = d.boden(wagen.x, wagen.z, (wagen.schieb ? p.y : wagen.y) + 0.5); wagen.m.visible = true; wagen.m.position.set(wagen.x, wagen.y, wagen.z); wagen.m.rotation.y = wagen.h; if (Math.hypot(wagen.x - p.x, wagen.z - p.z) > 400) { wagen.da = false; wagen.m.visible = false }
      const n = ort === 'wagen' ? zahl(vorrat) : 0; if (n !== wagen.n) { wagen.n = n; if (wagen.stapel) wagen.m.remove(wagen.stapel); wagen.stapel = n ? stapel(vorrat, true) : null; if (wagen.stapel) wagen.m.add(wagen.stapel) } wagen.m.updateMatrixWorld(true)
      if (ort === 'wagen') { kx = wagen.x; ky = wagen.y; kz = wagen.z }
    } else if (ort === 'wagen') { ort = 'auto'; merk() }
    // Kiste
    if (ort === 'kiste' || ort === 'trag') { if (ort === 'trag') { kx = p.x + Math.sin(p.h) * 0.42; kz = p.z + Math.cos(p.h) * 0.42; ky = p.y + 0.86; kiste.m.rotation.y = p.h; if (!p.fuss || !p.ok) { ky = p.y; ort = 'kiste'; merk() } } { const war = rufT; rufT = Math.max(0, rufT - dt / 1.6); schirm.visible = rufT > 0.02; schirm.scale.setScalar(Math.min(1, rufT * 6)); if (war > 0 && rufT <= 0) { d.ton('punch', 4); for (let i = 0; i < 5; i++) fw.rauch(kx, ky + 0.1, kz, 0.6, 1, 0.3) } } kiste.m.position.set(kx, ky + rufT * rufT * 7 + rufT * 2, kz); kiste.m.rotation.z = Math.sin(rufT * 14) * rufT * 0.14; kiste.m.visible = Math.hypot(kx - p.x, kz - p.z) < 160; const n = zahl(vorrat); if (n !== kiste.n) { kiste.n = n; if (kiste.stapel) kiste.m.remove(kiste.stapel); kiste.stapel = stapel(vorrat, false); kiste.m.add(kiste.stapel) } } else if (!laedt) kiste.m.visible = false; else if (kiste.stapel) { kiste.m.remove(kiste.stapel); kiste.stapel = null; kiste.n = -1 }
    for (let i = fluege.length - 1; i >= 0; i--) { const f = fluege[i]; f.t += dt; const u = kl(f.t / f.d), b = f.b(); if (f.bogen) { const g = glatt(kl((u - 0.25) / 0.75)); f.m.position.lerpVectors(f.a, b, g); f.m.position.y += Math.sin(g * Math.PI) * f.bogen; f.m.rotation.x = g * 1.2; f.m.rotation.y += dt * 2 } else if (f.bahn) { const o = bahnOrt(f.bahn, f.t), n = bahnOrt(f.bahn, f.t + 0.02); tmp.set(n[0] - o[0], n[1] - o[1], n[2] - o[2]); if (tmp.lengthSq() > 1e-6) f.m.quaternion.setFromUnitVectors(hoch, tmp.normalize()); f.m.position.set(0, -0.75, 0).applyQuaternion(f.m.quaternion).add(tmp.set(...o)) } if (u >= 1) { fluege.splice(i, 1); root.remove(f.m); f.dann() } }
    for (let i = faellt.length - 1; i >= 0; i--) { const f = faellt[i]; f.t += dt; f.vy -= 9.8 * dt; f.m.position.x += f.vx * dt; f.m.position.z += f.vz * dt; f.m.position.y = Math.max(f.boden + 0.012, f.m.position.y + f.vy * dt); if (f.m.position.y <= f.boden + 0.013) { f.vx = f.vz = 0; f.m.rotation.z = Math.PI / 2 } else f.m.rotation.z += dt * 9; if (f.t > 25) { root.remove(f.m); faellt.splice(i, 1) } }
    if (feuerBoden) { const f = feuerBoden; f.t += dt; if (f.vy || f.y > 0) { f.vy -= 12 * dt; f.x += f.vx * dt; f.z += f.vz * dt; f.y += f.vy * dt; if (f.an && f.vy < 0) { fw.funke(f.x, f.y + 0.04, f.z, 0, 0, 0, 0.06, [1, 0.6, 0.2], 0.3, { art: 3 }); const k = inKiste(f.x, f.y, f.z), A = aufb.mein(); if (k || (A && f.y < A.y + 0.25 && aufb.trifft(A, f.x, f.z, 0.8))) { if (k && k.u !== d.id) d.senden({ k: 'kz', an: k.u }); else if (k) kisteBrennt(); else if (A) aufbauBrennt(A); f.t = 99; ersatz = 1 } } const b = d.boden(f.x, f.z, f.y + 0.6) + 0.014; if (f.y < b) { f.y = b; f.vy = Math.abs(f.vy) > 2 ? -f.vy * 0.3 : 0; f.vx *= 0.5; f.vz *= 0.5; f.m.rotation.z = Math.PI / 2 } else f.m.rotation.x += dt * 14 } f.m.position.set(f.x, f.y, f.z); if (Math.sin(sek * 5) > 0.93) fw.funke(f.x, f.y + 0.05, f.z, 0, 0.4, 0, 0.4, [1, 0.3, 0.3], 0.06); if (f.t > 90 || Math.hypot(f.x - p.x, f.z - p.z) > 60) { root.remove(f.m); feuerBoden = null; feuer = true; if (ersatz) ersatz = 0; else d.say('Du hast noch ein Ersatz-Feuerzeug in der Tasche gefunden.') } }
    for (const q of [...dinge]) tickDing(q, dt); for (const q of [...teile]) tickDing(q, dt); aufb.tick(dt); eigenbau.tick(dt); tickLadungen(dt); { const B = eigenbau.mein(); if (B && Math.hypot(B.x - p.x, B.z - p.z) > 380) planPacken() }
    { const A = aufb.mein(); if (A && Math.hypot(A.x - p.x, A.z - p.z) > 380) { vorrat = dazuAlles(vorrat, A.v); if (!ort) ort = 'auto'; aufb.raus(A); d.senden({ k: 'ax', i: A.id }); merk(); d.say('Du bist weit weg. Dein aufgebautes Feuerwerk liegt wieder in der Kiste.') } }
    for (let i = wuerfe.length - 1; i >= 0; i--) if (!tickWurf(wuerfe[i], dt)) { root.remove(wuerfe[i].m); wuerfe.splice(i, 1) }
    // Glas umgestoßen: die Rakete fliegt quer
    for (const g of [...glaeser]) { if (!g.kipp && p.fuss && p.sp > 1.6 && Math.hypot(g.x - p.x, g.z - p.z) < 0.4 && Math.abs(g.y - p.y) < 0.6) stoss(g, p.h, true); if (g.kipp) { g.m.rotation.set(0, g.kipp, 0); g.m.rotateX(Math.PI / 2 * 0.94); g.m.position.y = g.y + 0.042; const q = dinge.find((o) => o.glas === g.id && !o.los); if (q) { q.kipp = g.kipp; q.m.rotation.copy(g.m.rotation); q.m.position.y = g.y + 0.05 } } if (Math.hypot(g.x - p.x, g.z - p.z) > 300) wegGlas(g) }
    // Eingabe
    const neu = knopf && !gedrueckt; gedrueckt = knopf; const los = !knopf && gedr; gedr = knopf; const frei = p.fuss && p.ok
    if (!frei) { if (zuend || abzug) abbruch(); if (hand && !hand.an) leg() }
    flammeAn = false
    if (zuend) {
      const z = zuend, war = z.nah; if (z.ding && (z.ding.an !== null || Math.hypot(z.ding.x - p.x, z.ding.z - p.z) > 2.2)) { abbruch() } else if (p.sp > 1.5 && z.ang > 0.5) abbruch()
      else { z.ang += dt; if (neu) { d.ton('feuerzeug', 0); z.knopf = 0 } z.knopf += dt; flammeAn = knopf && z.knopf > 0.09; const zitter = 0.0009 * Math.sin(sek * 11) + 0.0006 * Math.sin(sek * 17.3), n = flammeSchritt(z, blickX + zitter, blickY - zitter * 0.7, flammeAn, dt); blickX = blickY = 0; z.ox = n.ox; z.oy = n.oy; z.nah = n.nah; if (n.nah > 0.05 && war <= 0.05) d.ton('zisch', 30); if (z.nah >= ZUENDZEIT) brennt() }
    } else if (abzug) { const war = abzug.t; abzug.t += dt; if (war < 0.42 && abzug.t >= 0.42) d.ton('pick', 2); if (abzug.t > 0.85) { const q = abzug.ding; abzug = null; const k = q ? q.k : hand?.k ?? null; if (k) { k.visible = true; faellt.push({ m: k, vx: Math.random() - 0.5, vy: 0.6, vz: Math.random() - 0.5, t: 0, boden: d.boden(p.x, p.z, p.y + 0.3) }) } if (q) { q.k = null; q.kappe = false; d.senden({ k: 'k', i: q.id }); beginneZuend(q) } else if (hand) { hand.k = null; if (hand.ke) nah.remove(hand.ke); hand.ke = null; hand.kappe = false; d.say('Jetzt die Rakete ins Glas stellen (G).') } } }
    else if (hand) {
      if (steck > 0 && !knopf) steck -= dt
      if (neu && steck > 0 && feuer) { if (ups()) { wirfFeuerzeug(); return } steck = 0 }
      if (hand.a === 'erbse') { erbseT -= dt; if (neu && erbseT <= 0) { erbseT = 0.12; wirf(0.35 + Math.random() * 0.2) } }
      else if (hand.an && hand.a === 'kerze') { hand.rest -= dt; kreisT = knopf ? kreisT + dt : 0; if (hand.rest <= 0) { weghand(); d.say('Die Wunderkerze ist abgebrannt.') } }
      else if (hand.an) { hand.rest -= dt; if (neu) kraft = 0; if (knopf && kraft >= 0) kraft = Math.min(1, kraft + dt / 0.8); if (los && kraft >= 0) { const k = kraft; kraft = -1; wirf(k) } if (hand && hand.rest <= 0) { const a = hand.a, o = wurfVon(); weghand(); d.senden({ k: 'b', p: r3(o) }); fw.knall(o.x, o.y - 0.2, o.z, a === 'kette' ? 0.8 : 1); d.treffer(34, true); d.sprengung(o.x, o.y, o.z, 3, 36); d.say('Autsch, zu spät geworfen! Im echten Leben wäre das richtig gefährlich.') } }
      else if (neu && !WARE[hand.a].steht) beginneZuend(null); else if (neu) aktion()?.tu()
    } else { steck = Math.max(0, steck - dt); if (neu && steck > 0.05 && feuer && an && ups()) wirfFeuerzeug() }
    // Meldungen an andere
    { const b = hand ? (hand.an ? 3 : zuend ? 2 : 1) : zuend ? 2 : 0, k = `${hand?.a ?? ''}|${b}`; hT -= dt; if (k !== hK || (hT <= 0 && b)) { hK = k; hT = 3; d.senden({ k: 'h', a: hand?.a ?? '', b }) } dT -= dt; if (dT <= 0) { dT = 6; for (const q of dinge) if (q.mein && q.an === null) d.senden({ k: 'p', i: q.id, a: q.art, p: r3(q), h: Math.round(q.h * 100) / 100, c: q.kappe ? 1 : 0, g: q.glas, s: q.seed }); for (const g of glaeser) if (g.mein && !g.kipp) d.senden({ k: 'g', i: g.id, p: r3(g) }); const A = aufb.mein(); if (A) sendeAufbau(A); const B = eigenbau.mein(); if (B) d.senden({ k: 'pw', i: B.id }); sendeKiste() } else if (kisteWar !== (ort === 'kiste' && zahl(vorrat) > 0)) sendeKiste() }
    for (const [u, f] of fremde) { if (f.ki) { f.ki.visible = sek - f.kAm < 20 && Math.hypot(f.ki.position.x - p.x, f.ki.position.z - p.z) < 160; if (sek - f.kAm > 40) raeumKiste(f) } if (sek - f.am > 9 && f.b) { f.b = 0; f.art = ''; raeumFremd(f) } if (f.wagen) { f.wagen.visible = sek - f.wAm < 90; const k = Math.min(1, dt * 8), o = f.wagen; o.position.x += (f.wx - o.position.x) * k; o.position.z += (f.wz - o.position.z) * k; o.rotation.y = f.wh; o.position.y = d.boden(o.position.x, o.position.z, 3); if (sek - f.wAm > 100) { root.remove(f.wagen); f.wagen = null; if (!f.b) fremde.delete(u) } } }
    uiT -= dt; if (uiT <= 0) { uiT = 0.1; d.aendert() }
  }
  const stoss = (g: Glas, h: number, mein: boolean) => { g.kipp = h || 0.01; d.ton('glass', 12); if (mein) { d.senden({ k: 'u', i: g.id, h: Math.round(g.kipp * 100) / 100 }); if (dinge.some((q) => q.glas === g.id && q.an !== null && !q.los)) d.say('Das Glas ist umgefallen. In Deckung!') } }

  /* ---- Haltung und Bild ---- */
  const tmp = v3(), tmp2 = v3(), q0 = new THREE.Quaternion(), hoch = v3(0, 1, 0), basis = new THREE.Matrix4()
  /** Nahaufnahme beim Anzünden; true = Kamera gesetzt */
  const kamera = (cam: T.PerspectiveCamera, ego: boolean, dt: number): boolean => {
    const q = zuend?.ding ?? abzug?.ding ?? null, amHand = !q && !ego && (!!zuend || (!!abzug && !!hand)), soll = q || amHand ? 1 : 0; bk += (soll - bk) * Math.min(1, dt * 7); if (bk < 0.01 && !soll) { bk = 0; return false }
    const p = d.ich(), s = Math.sin(p.h), c = Math.cos(p.h)
    if (q) { spitze(q, tmp); if (ego) tmp2.set(tmp.x - s * 0.56, tmp.y + 0.32, tmp.z - c * 0.56); else { tmp2.set(tmp.x + c * 1.15 - s * 0.15, tmp.y + 0.62, tmp.z - s * 1.15 - c * 0.15); tmp.y += 0.12; tmp.x -= s * 0.16; tmp.z -= c * 0.16 } }
    else { tmp.set(p.x + s * 0.42, p.y + 1.27, p.z + c * 0.42); tmp2.set(p.x + s * 1.25 + c * 0.62, p.y + 1.52, p.z + c * 1.25 - s * 0.62) }
    kamP.copy(soll ? tmp2 : kamP); kamZ.copy(soll ? tmp : kamZ); const k = glatt(bk); q0.copy(cam.quaternion); cam.position.lerp(kamP, k); basis.lookAt(cam.position, kamZ, hoch); cam.up.set(0, 1, 0); cam.quaternion.setFromRotationMatrix(basis); q0.slerp(cam.quaternion, k); cam.quaternion.copy(q0); cam.fov += (46 - cam.fov) * k; return true
  }
  const kamP = v3(), kamZ = v3()
  const inKam = (cam: T.Camera, w: V): V => { const q = w.clone(); q.y += cityLift(q.x, q.z); q.applyMatrix4(cam.matrixWorldInverse); return q.set(-q.x, q.y, -q.z) }
  const legeEr = (g: G, pos: V, griff: number, neig: number, seite = 0) => { g.quaternion.setFromEuler(new THREE.Euler(neig, 0, seite)); g.position.set(0, -griff, 0).applyQuaternion(g.quaternion).add(pos) }
  const spitzeVon = (g: G): V => { const l = (g.userData.lunte as number[] | undefined) ?? [0, 0.05, 0]; return v3(l[0], l[1], l[2]).applyQuaternion(g.quaternion).add(g.position) }
  const flackern = (g: G, an2: boolean, p: V) => { g.visible = an2; if (an2) { g.position.copy(p); g.scale.set(1 + Math.sin(sek * 31) * 0.09, 1 + Math.sin(sek * 23) * 0.13 + Math.sin(sek * 41) * 0.06, 1 + Math.cos(sek * 29) * 0.09) } }
  /** nach dem Setzen der Kamera: Teile vor die Kamera oder an die Figur, Hände führen */
  const zeichne = (cam: T.PerspectiveCamera, ego: boolean, figur: G | null, dt: number) => {
    const p = d.ich(); H.l = H.r = H.el = H.er = null; for (const g of [zeug.f, zeug.s, zeug.l, zeug.fe, zeug.se, zeug.le]) g.visible = false; nah.visible = false
    if (hand) { hand.m.visible = !ego; hand.e.visible = ego; if (hand.k) hand.k.visible = !ego; if (hand.ke) hand.ke.visible = ego }
    if (!p.fuss || !p.ok) { if (hand) hand.m.visible = hand.e.visible = false; return }
    cam.updateMatrixWorld(); nah.matrix.copy(cam.matrixWorld).multiply(basis.makeRotationY(Math.PI)); 
    if (figur) handZurueck(figur)
    const inner = figur?.children[0] as G | undefined, welt = (q: V) => (inner ? inner.localToWorld(q) : q), S = ego ? 1 : 0; figur?.updateMatrixWorld(true)
    /** Ort in beiden Ansichten: Kamera-Koordinaten bzw. Körper-Koordinaten */
    const P = (e: [number, number, number], k: [number, number, number]): V => (S ? v3(...e) : v3(...k))
    const setz = (g: G, q: V, griff: number, neig: number, seite = 0) => { legeEr(g, q, griff, neig, seite); if (!S) { g.position.copy(welt(g.position.clone())); g.quaternion.premultiply(q0.setFromAxisAngle(hoch, p.h)) } }
    let L: V | null = null, R: V | null = null; const wo = Math.sin(sek * 1.6) * 0.004, wipp = Math.sin(sek * 9) * Math.min(1, p.sp / 4) * 0.012
    if (hand) {
      const g = S ? hand.e : hand.m, gr = GRIFF[hand.a], gross = istRakete(hand.a)
      if (hand.an && steck <= 0 && !zuend) {
        // brennt und liegt in der Wurfhand
        R = P([-0.17, -0.12 + wo + wipp, 0.5], [-0.2, 1.2 + wipp, 0.4]); if (hand.a === 'kerze') { R = P([-0.16, -0.13 + wo, 0.6], [-0.26, 1.36, 0.42]); if (kreisT > 0) { const w = kreisT * 8; R.x += Math.cos(w) * 0.1 - 0.02; R.y += Math.sin(w) * 0.1 + 0.05 } }
        if (kraft >= 0) { const k = glatt(kraft); R = S ? v3(-0.17 - 0.08 * k, -0.12 + 0.14 * k, 0.5 - 0.1 * k) : v3(-0.24 - 0.08 * k, 1.2 + 0.42 * k, 0.4 - 0.62 * k) } setz(g, R, gr, hand.a === 'kerze' ? 0.25 : 0.1)
      } else {
        L = P([0.1, -0.13 + wo + wipp, 0.52], [0.14, 1.16 + wipp, 0.42]); if (gross) L = P([0.16, -0.2 + wo + wipp, 0.62], [0.2, 1.12 + wipp, 0.4]); if (WARE[hand.a].steht && !gross) L = P([0.0, -0.19 + wo + wipp, 0.58], [0.0, 1.08 + wipp, 0.42])
        if (hand.a === 'erbse') { L = null; R = P([-0.14, -0.11 + wo + wipp, 0.46], [-0.2, 1.22 + wipp, 0.4]) }
        if ((zuend && !zuend.ding) || (abzug && !abzug.ding) || (hand.an && steck > 0)) { L = gross ? P([0.05, -0.12, 0.56], [0.08, 1.14, 0.42]) : P([0.03, -0.14, 0.5], [0.05, 1.2, 0.42]) }
        setz(g, L ?? R!, gr, gross ? 0.05 : 0.06, L ? -0.04 : 0); if (WARE[hand.a].steht && !gross && L) { const w = Math.min(0.2, 0.09 + 0.04 * (hand.a === 'bat49' ? 3 : hand.a === 'bat16' ? 1 : 0)); R = L.clone(); L = L.clone(); L.x += w; R.x -= w; L.y += 0.03; R.y += 0.03 }
      }
      const kp = S ? hand.ke : hand.k; if (kp) { const t = spitzeVon(g); if (abzug && !abzug.ding) { const u = abzug.t, z = glatt((u - 0.42) / 0.35), hin2 = glatt(u / 0.36), basisP = S ? t.clone() : tmp.copy(t).clone(); const o = S ? v3(-0.13 * z, 0.05 * z, -0.04 * z) : v3(-0.2 * z, 0.06 * z, 0.1 * z).applyAxisAngle(hoch, p.h); kp.position.copy(basisP).add(o); kp.position.y -= 0.018; const ziel = S ? kp.position.clone() : inner!.worldToLocal(kp.position.clone()); ziel.y -= 0.01; R = P([-0.2, -0.24, 0.42], [-0.22, 1.0, 0.3]).lerp(ziel, hin2) } else { kp.position.copy(t); kp.position.y -= 0.018 } kp.quaternion.copy(g.quaternion) }
      if (hand.an) { const t = spitzeVon(g); if (S) ausKam(t); if (hand.a === 'kerze') { t.y -= 0; const f = 1 - hand.rest / 46, unten = v3(0, 0.14, 0).applyQuaternion(g.quaternion).add(g.position); if (S) ausKam(unten); t.lerp(unten, f); kerzenFunken(t, dt, S ? 0.011 : 0.022) } else { t.y -= 0.03 * (1 - hand.rest / WARE[hand.a].lunte); fw.lunte(t.x, t.y, t.z, dt * 75 + Math.random() | 0); lunteT -= dt; if (lunteT <= 0) { lunteT = 0.4; d.ton('lunte', 0) } } }
    }
    // Feuerzeug an der Lunte (oder gerade auf dem Weg in die Tasche)
    if (feuer && (zuend || (steck > 0 && steck < 0.56))) {
      const rechts = tmp.setFromMatrixColumn(cam.matrixWorld, 0).clone(), auf = tmp2.setFromMatrixColumn(cam.matrixWorld, 1).clone(), q = zuend?.ding ?? null
      if (q) {
        const z = zuend!, F = spitze(q).addScaledVector(rechts, z.ox).addScaledVector(auf, z.oy); F.y -= 0.012; const vorn = v3(Math.sin(p.h), -0.75, Math.cos(p.h)).normalize(), g = S ? zeug.se : zeug.s, o = F.clone(); o.y -= 0.012; const hd = o.clone().addScaledVector(vorn, -0.29)
        if (S) { const a = inKam(cam, o), b = inKam(cam, hd); g.position.copy(a); g.quaternion.setFromUnitVectors(hoch, a.clone().sub(b).normalize()); g.visible = true; flackern(zeug.le, flammeAn, a); R = b } else { g.position.copy(o); g.quaternion.setFromUnitVectors(hoch, vorn); g.visible = true; flackern(zeug.l, flammeAn, o); R = inner ? inner.worldToLocal(hd) : hd }
      } else {
        const g = S ? zeug.fe : zeug.f; let o: V
        if (zuend && hand) { const t = spitzeVon(S ? hand.e : hand.m); if (S) o = v3(t.x - zuend.ox, t.y + zuend.oy, t.z); else o = t.clone().addScaledVector(rechts, zuend.ox).addScaledVector(auf, zuend.oy); o.y -= 0.045 } else { const k = glatt(1 - steck / 0.55); o = P([-0.1 - 0.1 * k, -0.13 - 0.25 * k, 0.48], [-0.12 - 0.12 * k, 1.2 - 0.35 * k, 0.4 - 0.25 * k]); if (!S) o = welt(o) }
        g.position.copy(o); g.quaternion.identity(); if (!S) g.rotation.y = p.h; g.visible = true; const fp = o.clone(); fp.y += 0.016; flackern(S ? zeug.le : zeug.l, flammeAn, fp); const hd = o.clone(); hd.y -= 0.045; R = S ? hd : inner ? inner.worldToLocal(hd) : hd
      }
      if (zuend) { const t = q ? spitze(q) : hand ? (S ? ausKam(spitzeVon(hand.e)) : spitzeVon(hand.m)) : null; if (t) fw.funke(t.x, t.y, t.z, 0, 0, 0, 0.04, [0.3, 1, 0.45], 0.05 + 0.014 * Math.sin(sek * 7), { art: 3 }) } // die Lunte leuchtet als Ziel
      if (flammeAn && zuend && zuend.nah > 0.05) { const t = q ? spitze(q) : hand ? (S ? ausKam(spitzeVon(hand.e)) : spitzeVon(hand.m)) : null; if (t) fw.lunte(t.x, t.y, t.z, dt * 40 + Math.random() | 0) }
    }
    if (abzug?.ding) { const q = abzug.ding, u = abzug.t, z = glatt((u - 0.42) / 0.35), t = spitze(q); t.x -= Math.sin(p.h) * 0.16 * z; t.z -= Math.cos(p.h) * 0.16 * z; t.y += 0.14 * z - 0.018; if (q.k) q.k.position.copy(t); const hd = S ? inKam(cam, t) : inner ? inner.worldToLocal(t.clone()) : t; R = P([-0.2, -0.3, 0.4], [-0.22, 0.8, 0.35]).lerp(hd, glatt(u / 0.36)) }
    if (wurfT >= 0) { const k = wurfT / 0.45; R = S ? v3(-0.14 + 0.1 * k, 0.02 - 0.3 * k, 0.55 + 0.12 * Math.sin(k * 3.1)) : v3(-0.18 + 0.15 * k, 1.65 - 0.75 * k, 0.45 + 0.15 * Math.sin(k * 3.1)) }
    if (greifZiel.t < 0.6) { const k = greifZiel.t / 0.6, w = Math.sin(Math.min(1, k * 1.25) * Math.PI), q = S ? inKam(cam, greifZiel.p) : inner ? inner.worldToLocal(greifZiel.p.clone()) : null; if (q) R = P([-0.22, -0.3, 0.4], [-0.24, 1.0, 0.3]).lerp(S ? q.setZ(Math.min(0.75, Math.max(0.4, q.z))) : q, w) }
    if (wagen.schieb || ort === 'trag') { const w = wagen.schieb, a = [1, -1].map((s) => (w ? wagen.m.localToWorld(v3(s * 0.19, 1.02, -0.52)) : kiste.m.localToWorld(v3(s * 0.33, 0.1, 0)))); const kon = (q: V) => (S ? inKam(cam, q) : inner ? inner.worldToLocal(q) : q); L = kon(a[0]); if (greifZiel.t >= 0.6) R = kon(a[1]) }
    if (S) { nah.visible = true; nah.matrixWorld.copy(nah.matrix); nah.matrixWorld.elements[15] = 1 + 2 ** -20; for (const c of nah.children) c.updateMatrixWorld(true); H.el = L; H.er = R } else { H.l = L; H.r = R; if (figur) arme(figur, L, R, wagen.schieb) }
  }
  /** Kamera-Koordinaten zurück in die Welt (ohne die Straßenhügel, die erst beim Zeichnen dazukommen) */
  const ausKam = (q: V): V => { q.applyMatrix4(nah.matrix); q.y -= cityLift(q.x, q.z); return q }
  const kerzenFunken = (t: V, dt: number, s: number) => { fw.funke(t.x, t.y, t.z, 0, 0, 0, 0.05, [1, 0.95, 0.8], s * 5, { art: 3 }); for (let i = 0; i < dt * (d.sparsam ? 90 : 190); i++) { const a = Math.random() * 6.283, h = Math.random() * 2 - 0.8, v = 0.7 + Math.random() * 1.5; fw.funke(t.x, t.y, t.z, Math.cos(a) * v, h * v, Math.sin(a) * v, 0.12 + Math.random() * 0.22, [1, 0.92, 0.7], s * (0.5 + Math.random() * 0.6), { k: 4.5, d: [1, 0.65, 0.2] }) } }
  /** Handgelenk so drehen, dass die Faust senkrecht steht (Daumen oben): so hält man Stiele, Rollen und den Griff des Feuerzeugs */
  const Qi = new THREE.Quaternion(), Qe = new THREE.Quaternion(), B1 = new THREE.Matrix4(), dreh = (y: V, n: V, out: T.Quaternion) => { const z = n.clone().addScaledVector(y, -n.dot(y)).normalize(); return out.setFromRotationMatrix(B1.makeBasis(y.clone().cross(z), y, z)) }
  const faustHoch = (m: G, s: 'L' | 'R', quer: boolean) => {
    const u = m.userData as Record<string, T.Object3D | undefined>, F = (m.userData.finger as Record<string, { d: V; nn: V; qh: T.Quaternion }> | undefined)?.[s], ha = u[`hand${s}`], el = u[`elbow${s}`]; if (!F?.qh || !ha || !el) return
    ha.userData.q00 ??= ha.quaternion.clone(); el.updateWorldMatrix(true, false); m.children[0].getWorldQuaternion(Qi); el.getWorldQuaternion(Qe).premultiply(Qi.invert()); const vorn = v3(0, -1, 0).applyQuaternion(Qe), y = v3(0, 0.05, 1).lerp(vorn, 0.55).normalize(), n = quer ? v3(0, -1, 0.1) : v3(s === 'L' ? -1 : 1, 0, 0)
    const W = dreh(y, n, new THREE.Quaternion()).multiply(dreh(F.d.clone().normalize(), F.nn, new THREE.Quaternion()).invert()); ha.quaternion.copy(Qe.invert().multiply(W).multiply(F.qh.clone().invert()))
  }
  const handZurueck = (m: G) => { for (const s of ['handL', 'handR']) { const h = m.userData[s] as T.Object3D | undefined, q = h?.userData.q00 as T.Quaternion | undefined; if (h && q) h.quaternion.copy(q) } }
  const arme = (m: G, L: V | null, R: V | null, quer = false) => { const u = m.userData as Record<string, T.Object3D | undefined>; if (L && u.armL) { reach(u.armL, u.elbowL, L, 1); if (m.userData.neu) { finger(m, 'L', 0.88); faustHoch(m, 'L', quer) } } if (R && u.armR) { reach(u.armR, u.elbowR, R, -1); if (m.userData.neu) { finger(m, 'R', 0.88); faustHoch(m, 'R', quer) } } m.userData.ik = true }

  /* ---- Mitspieler ---- */
  const raeumKiste = (f: Fremd) => { if (f.ki) root.remove(f.ki); f.ki = f.kist = null; f.kv = '' }
  const raeumFremd = (f: Fremd) => { for (const g of [f.m, f.f, f.fl]) if (g) root.remove(g); f.m = f.f = f.fl = null }
  const fremdPose = (id: string, m: G) => {
    const f = fremde.get(id); if (!f) return; const inner = m.children[0]; m.updateMatrixWorld(true)
    if (f.wagen && sek - f.wAm < 1.2) { arme(m, v3(0.19, 1.02, 0.44), v3(-0.19, 1.02, 0.44), true); return } if (!f.b) return
    const L = v3(0.08, 1.2, 0.42), R = v3(-0.06, 1.24, 0.42), an2 = f.b === 3, H2 = an2 ? v3(-0.24, 1.32, 0.42) : L
    if (f.art && !f.m) { f.m = stk(f.art); root.add(f.m) } if (f.m) { f.m.quaternion.setFromAxisAngle(hoch, m.rotation.y); f.m.position.copy(inner.localToWorld(H2.clone())); f.m.position.y -= GRIFF[f.art as Art] ?? 0; if (an2) { const t = spitzeVon(f.m); if (f.art === 'kerze') kerzenFunken(t, 0.016, 0.022); else fw.lunte(t.x, t.y, t.z, Math.random() < 0.6 ? 1 : 0) } }
    if (f.b === 2) { if (!f.f) { f.f = silv.feuerzeug(); f.fl = silv.flamme(); root.add(f.f, f.fl) } f.f.position.copy(inner.localToWorld(R.clone())); f.f.position.y += 0.045; flackern(f.fl!, true, f.f.position.clone().add(v3(0, 0.016, 0))) } else if (f.f) { root.remove(f.f, f.fl!); f.f = f.fl = null }
    handZurueck(m); arme(m, an2 ? null : L, an2 ? H2 : f.b === 2 ? R : null)
  }
  const zahl3 = (a: unknown): a is number[] => Array.isArray(a) && a.length === 3 && a.every((v) => typeof v === 'number' && Number.isFinite(v))
  const empfang = (raw: unknown, istAdmin: (u: string) => boolean) => {
    const m = raw as Record<string, unknown> | null; if (!m || typeof m !== 'object' || typeof m.u !== 'string' || m.u === d.id) return; const u = m.u, a = ARTEN.includes(m.a as Art) ? (m.a as Art) : null, i = typeof m.i === 'string' ? m.i.slice(0, 60) : ''
    const f = (): Fremd => { let q = fremde.get(u); if (!q) fremde.set(u, (q = { art: '', b: 0, m: null, f: null, fl: null, am: sek, wagen: null, wx: 0, wz: 0, wh: 0, wAm: -99, ki: null, kist: null, kv: '', kAm: -99 })); return q }
    if (m.k === 'h') { const q = f(); q.am = sek; const b = Math.max(0, Math.min(3, Number(m.b) || 0)); if ((a ?? '') !== q.art || !b) raeumFremd(q); q.art = a ?? ''; q.b = b }
    else if (m.k === 'g' && i && zahl3(m.p)) { if (!glaeser.some((g) => g.id === i)) setzGlas({ id: i, x: m.p[0], y: m.p[1], z: m.p[2], m: silv.glas(), mein: false, kipp: 0 }) }
    else if (m.k === 'u') { const g = glaeser.find((q) => q.id === i); if (g && !g.kipp) stoss(g, Number(m.h) || 0.01, false) }
    else if (m.k === 'p' && a && i && zahl3(m.p)) { if (!dinge.some((q) => q.id === i)) { const q = setzDing(a, i, m.p[0], m.p[1], m.p[2], Number(m.h) || 0, m.c === 1, false, typeof m.g === 'string' ? m.g : '', Math.abs(Number(m.s) || 0)); q.ende = sek + 600 } }
    else if (m.k === 'k') { const q = dinge.find((o) => o.id === i); if (q?.k) { root.remove(q.k); q.k = null; q.kappe = false } }
    else if (m.k === 'l') { const q = dinge.find((o) => o.id === i); if (q && q.an === null) { q.an = 0; q.ende = 0; if (q.k) { root.remove(q.k); q.k = null } } }
    else if (m.k === 't' && a && zahl3(m.p) && zahl3(m.v)) { if (wuerfe.length < 40) { const q: Wurf = { art: a, x: m.p[0], y: m.p[1], z: m.p[2], vx: kl(m.v[0], -25, 25), vy: kl(m.v[1], -25, 25), vz: kl(m.v[2], -25, 25), rest: kl(Number(m.r) || 0, 0.05, 99), m: stk(a), mein: false, n: 0, liegt: false, dreh: 9 }; root.add(q.m); wuerfe.push(q) } }
    else if (m.k === 'b' && zahl3(m.p)) fw.knall(m.p[0], m.p[1], m.p[2], 1)
    else if (m.k === 'c' && zahl3(m.x)) { const q = f(); q.wx = m.x[0]; q.wz = m.x[2]; q.wh = Number(m.h) || 0; q.wAm = m.s === 1 ? sek : Math.min(q.wAm, sek - 2); if (m.s !== 1) q.wAm = sek - 2; if (!q.wagen) { q.wagen = silv.wagen(); q.wagen.position.set(q.wx, m.x[1], q.wz); root.add(q.wagen) } }
    else if (m.k === 'x') { const q = f(), v = liesVorrat(m.v); if (!zahl3(m.p) || !zahl(v)) { raeumKiste(q); return } const neu = !q.ki; q.ki ??= silv.kiste(); q.kAm = sek; q.ki.position.set(m.p[0], m.p[1], m.p[2]); if (neu) root.add(q.ki); q.ki.rotation.y = Number(m.h) || 0; const s = JSON.stringify(v); if (s !== q.kv) { q.kv = s; if (q.kist) q.ki.remove(q.kist); q.kist = stapel(v, false); q.ki.add(q.kist) } }
    else if (m.k === 'kz' && m.an === d.id) kisteBrennt()
    else if (m.k === 'kb' && zahl3(m.p)) { raeumKiste(f()); if (aufb.braende.length < 6) aufb.brand(m.p[0], m.p[1], m.p[2], Number(m.h) || 0, liesVorrat(m.v), Math.abs(Number(m.s) || 0), false, m.w === 1) }
    else if (m.k === 'a' && i && zahl3(m.p)) { const da = aufb.alle.find((q) => q.id === i); if (da) { aufb.gesehen(da); return } for (const q of aufb.alle.filter((o) => o.u === u && o.an === null)) aufb.raus(q); if (aufb.alle.length < 8) aufb.setz(i, u, m.p[0], m.p[1], m.p[2], Number(m.h) || 0, brennbar(liesVorrat(m.v)), Math.abs(Number(m.s) || 0), false) }
    else if (m.k === 'al' || m.k === 'ax') { const q = aufb.alle.find((o) => o.id === i && o.u === u); if (q) { if (m.k === 'al') aufb.zuende(q); else aufb.raus(q) } }
    else if (m.k === 'pl' && i && zahl3(m.p)) { if (eigenbau.alle.some((q) => q.id === i)) return; const p = liesPlan(m.v); if (!p || !p.t.length || (p.t.length > MAX && !istAdmin(u))) return; for (const q of eigenbau.alle.filter((o) => o.u === u && o.an === null)) eigenbau.raus(q); if (eigenbau.alle.length < 6) eigenbau.setz(i, u, m.p[0], m.p[1], m.p[2], Number(m.h) || 0, p, Math.abs(Number(m.s) || 0), false) }
    else if (m.k === 'pw' && i) { const q = eigenbau.alle.find((o) => o.id === i); if (q) eigenbau.gesehen(q); else if (sek - (gefragt.get(i) ?? -99) > 10) { gefragt.set(i, sek); d.senden({ k: 'pf', i }) } }
    else if (m.k === 'pf') { const B = eigenbau.alle.find((q) => q.mein && q.id === i && q.an === null); if (B) sendePlan(B) }
    else if (m.k === 'pz' || m.k === 'px') { const q = eigenbau.alle.find((o) => o.id === i && o.u === u); if (q) { if (m.k === 'pz') eigenbau.zuende(q); else eigenbau.raus(q) } }
    else if (m.k === 'probe' && istAdmin(u)) starteProbe(false)
  }
  const gefragt = new Map<string, number>()
  const sendePlan = (B: Bau) => d.senden({ k: 'pl', i: B.id, p: r3(B), h: Math.round(B.h * 100) / 100, s: B.seed, v: eigenbau.daten(B) })
  /** Platz vor der Figur: was darf wohin? Zeilen von vorn nach hinten, je Meter ein Feld */
  const planOrt = () => { const p = d.ich(), h = p.h; return { x: p.x + Math.sin(h) * 0.6, y: p.y, z: p.z + Math.cos(h) * 0.6, h } }
  const planFrei = (o: { x: number; y: number; z: number; h: number }, x: number, y: number): boolean => { const w = eigenbau.welt(o, x, y), b = d.boden(w.x, w.z, o.y + 0.6); return Math.abs(b - o.y) < 1.2 + y * 0.12 && !d.nass(w.x, w.z) && d.frei(o.x, o.y + 0.8, o.z, w.x, b + 0.8, w.z) }
  const planer = {
    offen: () => { const p = d.ich(); return p.fuss && p.ok && !p.innen && !hand?.an && !zuend && !abzug && !laedt }, vorrat: (): { v: Vorrat; admin: boolean } => ({ v: summe(tasche, beiMir() ? vorrat : {}), admin: d.admin() }), steht: () => !!eigenbau.mein(),
    feld: (): boolean[][] => { const o = planOrt(); return Array.from({ length: FELD }, (_, j) => Array.from({ length: FELD }, (_, i) => planFrei(o, i + 0.5 - FELD / 2, j + 0.5))) },
    stell: (p: Plan): string | null => {
      if (!planer.offen()) return 'Das geht nur draußen und zu Fuß.'; if (!p.t.length) return 'Stell erst etwas hin.'; const adm = d.admin(); if (p.t.length > (adm ? MAX_ADMIN : MAX)) return `Höchstens ${adm ? MAX_ADMIN : MAX} Teile.`
      if (eigenbau.mein() || aufb.mein()) return 'Pack zuerst deinen alten Aufbau ein oder zünde ihn an.'; const o = planOrt(); if (p.t.some((q) => !planFrei(o, q.x, q.y))) return 'Ein paar Teile stehen auf einem Hindernis (rot). Schieb sie weg oder geh auf eine freie Fläche.'
      const v = verbrauch(p); if (!adm) { const da = planer.vorrat().v; for (const a of ARTEN) if ((v[a] ?? 0) > (da[a] ?? 0)) return `Dir fehlen ${(v[a] ?? 0) - (da[a] ?? 0)}× ${WARE[a].kurz}.`; leg(); for (const a of ARTEN) { let n = v[a] ?? 0; const t = Math.min(n, tasche[a] ?? 0); if (t) tasche = dazu(tasche, a, -t); n -= t; if (n) vorrat = dazu(vorrat, a, -n) } leerRaeumen() }
      if (wagen.schieb) lasWagen(); const B = eigenbau.setz(`${d.id}-e${nr++}`, d.id, o.x, d.boden(o.x, o.z, o.y + 0.4), o.z, o.h, p, Math.floor(Math.random() * 9999), true); sendePlan(B); merk(); an = true; d.ton('punch', 6); d.say('Alles aufgebaut! Zünde die Schnur am gelben Punkt vor dir an (G).'); d.aendert(); return null
    },
  }
  const starteProbe = (mein: boolean) => { probe = Date.now() + 10_400; letzteS = -1e9; if (mein) d.senden({ k: 'probe' }); d.say('Generalprobe für das Mitternachts-Feuerwerk! Schau in den Himmel.') }
  const kisteNah = (): boolean => { const e = eigene(), p = d.ich(); return !!e && feuer && !hand?.an && !zuend && !abzug && Math.hypot(e.x - p.x, e.z - p.z) < 3.2 }
  const ui = (): SilvUi => {
    const s = seitNull(Date.now()); return { an, hand: hand?.a ?? null, brennt: hand?.an ? kl(hand.rest / (hand.a === 'kerze' ? 46 : WARE[hand.a].lunte)) : null, kappe: !!hand?.kappe, zuend: !!zuend, nah: zuend ? kl(zuend.nah / ZUENDZEIT) : 0, kraft, feuer, schiebt: wagen.schieb, schleppt: ort === 'trag', liste: ARTEN.map((a) => ({ a, n: verfuegbar(a) + (hand?.a === a && !hand.an ? 1 : 0) })).filter((q) => q.n > 0), kiste: beiKiste(), admin: d.admin(), cd, jahr: neuesJahr(Date.now()), rest: s > -3600 && s < -10 ? Math.ceil(-s) : null, bereit: hand?.an || zuend || abzug || laedt || ort === 'trag' ? null : eigenbau.mein() ? 'ein' : aufb.mein() ? (Math.hypot(aufb.mein()!.x - d.ich().x, aufb.mein()!.z - d.ich().z) < 40 ? 'ein' : null) : quelle() ? 'auf' : null, kisteNah: kisteNah(), zielNah: feuer && !hand?.an && !zuend && !abzug && !!feuerzeugZiel() }
  }
  return {
    tick, kamera, zeichne, fremdPose, empfang, ui, waehl, leg: () => { if (!abbruch()) leg() }, probe: () => { if (d.admin()) starteProbe(true) },
    hinweis: () => aktion()?.t ?? null, taste: () => { if (zuend || abzug) return true; const a = aktion(); if (!a) return false; a.tu(); return true },
    /** Knöpfe gehören gerade dem Feuerwerk (keine Waffe, kein Schlag) */ belegt: () => an && (!!hand || !!zuend || !!abzug || steck > 0), haendeVoll: () => wagen.schieb || ort === 'trag', zuendet: () => !!zuend || !!abzug, langsam: () => (wagen.schieb ? 0.85 : ort === 'trag' ? 0.75 : 1), steht: () => !!zuend?.ding || !!abzug?.ding || (!!zuend && zuend.ang < 0.5),
    schieb: (dx: number, dy: number) => { blickX += dx * 0.00062; blickY -= dy * 0.00062 }, fallen: () => { if (hand?.an) wirf(0, true); else leg() },
    /** Was auf dem fahrenden Flugzeugträger steht, fährt mit */
    faehrtMit: (drauf: (x: number, z: number) => boolean, mit: (x: number, z: number) => { x: number; z: number }, dh: number) => {
      const los = (o: { x: number; z: number; y?: number; h?: number }): boolean => { if ((o.y ?? 99) < 10 || !drauf(o.x, o.z)) return false; const n = mit(o.x, o.z); o.x = n.x; o.z = n.z; if (o.h !== undefined) o.h += dh; return true }
      for (const q of dinge) if (los(q)) { q.m.position.x = q.x; q.m.position.z = q.z; q.m.rotation.y += dh; if (q.k) { const k = q.k.position, n = mit(k.x, k.z); if (q.k.parent === root) { k.x = n.x; k.z = n.z } } } for (const q of glaeser) if (los(q)) { q.m.position.x = q.x; q.m.position.z = q.z } for (const q of wuerfe) los(q)
      for (const A of [...aufb.alle, ...eigenbau.alle]) if (los(A)) { A.g.position.x = A.x; A.g.position.z = A.z; A.g.rotation.y += dh; for (const o of 'ort' in A ? A.ort : A.wo) { const n = mit(o.x, o.z); o.x = n.x; o.z = n.z } } for (const b of aufb.braende) if (los(b) && b.m) { b.m.position.x = b.x; b.m.position.z = b.z }
      { const o = { x: kx, y: ky, z: kz }; if (ort === 'kiste' && los(o)) { kx = o.x; kz = o.z; kiste.m.rotation.y += dh } } if (!wagen.schieb) los(wagen); if (feuerBoden) los(feuerBoden); for (const f of fremde.values()) if (f.ki) { const o = f.ki.position; if (o.y > 10 && drauf(o.x, o.z)) { const n = mit(o.x, o.z); o.x = n.x; o.z = n.z } }
    },
    rufen, planer, eigenbau, bereit, kisteZuenden, wirfInsZiel, schalte: () => { if (an) { leg(); abbruch(); an = false } else { an = true; if (!ui().liste.length) d.say(ort === 'auto' || d.imAuto?.() ? 'Dein Feuerwerk liegt im Kofferraum. Geh zu einem Auto und hol es raus.' : 'Du hast noch kein Feuerwerk. Im Supermarkt gibt es alles umsonst.') } d.aendert() }, an: () => an,
    ego: () => (H.el || H.er ? { l: H.el ? H.el.toArray() as [number, number, number] : null, r: H.er ? H.er.toArray() as [number, number, number] : null } : null), saison: () => saison(Date.now()),
    /** eigener Einkaufswagen (auch geschoben), wenn er bei der Figur steht */ wagenBei: () => { const p = d.ich(); return wagen.da && Math.hypot(wagen.x - p.x, wagen.z - p.z) < 6 ? wagen.m : null }, wagenDa: () => wagen.da, wagenModell: () => silv.wagen(),
    /* für den Kofferraum: alles in Reichweite, abgeben, einstecken, als Kiste hinstellen */
    da: () => summe(tasche, beiMir() ? vorrat : {}),
    geben: (a: Art | null): Vorrat => { leg(); const v = summe(tasche, beiMir() ? vorrat : {}), o: Vorrat = a ? (v[a] ? { [a]: v[a] } : {}) : v; for (const k of ARTEN) if (o[k]) { tasche = { ...tasche }; delete tasche[k]; if (beiMir()) { vorrat = { ...vorrat }; delete vorrat[k] } } leerRaeumen(); merk(); d.aendert(); return o },
    nehmen: (v: Vorrat): Vorrat => { const r: Vorrat = {}; for (const k of ARTEN) if (v[k]) { const vor0 = tasche[k] ?? 0; tasche = dazu(tasche, k, v[k]!); const n = v[k]! - ((tasche[k] ?? 0) - vor0); if (n > 0) r[k] = n } merk(); d.aendert(); return r },
    hinstellen: (v: Vorrat): boolean => { if (laedt) return false; if (zahl(vorrat) && !beiMir()) { d.say('Deine andere Feuerwerkskiste steht noch woanders. Hol sie zuerst.'); return false } if (wagen.schieb) lasWagen(); vorrat = dazuAlles(vorrat, v); const p = d.ich(); ausladen(v3(p.x + Math.sin(p.h) * 0.8, p.y + 0.9, p.z + Math.cos(p.h) * 0.8)); return true },
    /** Tod: was in den Taschen, in den Händen oder im geschobenen Wagen ist */ alles: (): Vorrat => { if (hand && !hand.an) leg(); const mit = ort === 'trag' || (wagen.schieb && ort === 'wagen'), v = summe(tasche, mit ? vorrat : {}); tasche = {}; if (mit) { vorrat = {}; leerRaeumen() } merk(); d.aendert(); return v },
    brand: (x: number, y: number, z: number, v: Vorrat) => { const s = Math.floor(Math.random() * 9999); aufb.brand(x, y, z, 0, v, s, true, true); d.senden({ k: 'kb', p: [x, y, z].map((q) => Math.round(q * 100) / 100), h: 0, v, s, w: 1 }) },
    /** alter Spielstand: Feuerwerk, das noch in „irgendeinem“ Kofferraum liegt */ alt: (): Vorrat | null => { if (ort !== 'auto' || laedt || !zahl(vorrat)) return null; const v = vorrat; vorrat = {}; ort = ''; merk(); return v }, stapel: (v: Vorrat) => stapel(v, false),
    /** Packungen ordentlich nebeneinander in einen Raum b × h × t stellen (Raketen liegen) */
    laderaum: (v: Vorrat, b: number, h: number, t: number): G => { const g = new THREE.Group(); let x = -b / 2, z = t / 2, y = 0, tief = 0, lage = 0; for (const a of [...ARTEN].sort((p, q) => PACKUNG[q][0] * PACKUNG[q][2] - PACKUNG[p][0] * PACKUNG[p][2])) for (let n = Math.min(6, Math.ceil((v[a] ?? 0) / WARE[a].pack)); n > 0; n--) { const [w, hh, d0] = PACKUNG[a], liegt = hh > Math.max(0.3, h * 0.95), W = liegt ? Math.min(hh, b) : w, H = liegt ? d0 : hh, D = liegt ? w : d0; if (x + W > b / 2 + 0.01) { x = -b / 2; z -= tief + 0.02; tief = 0 } if (z - D < -t / 2 - 0.02) { y += lage + 0.01; lage = 0; x = -b / 2; z = t / 2; tief = 0 } if (y + H > Math.max(0.3, h * 1.04)) return g; const q = packVon(a).clone(); const k = liegt ? W / hh : 1; q.scale.setScalar(k); if (liegt) { q.rotation.z = -Math.PI / 2; q.rotation.order = 'YXZ'; q.position.set(x, y + (w * k) / 2, z - D / 2) } else q.position.set(x + W / 2, y, z - D / 2); g.add(q); x += W + 0.02; tief = Math.max(tief, D); lage = Math.max(lage, liegt ? w : H) } return g },
    laden: () => { const p = d.ich(); return laeden.reduce((b, l) => (Math.hypot(l.b.x - p.x, l.b.z - p.z) < Math.hypot(b.b.x - p.x, b.b.z - p.z) ? l : b)) }, showLaeuft: () => probe > 0,
    dev: () => ({ hand, zuend, abzug, dinge, wuerfe, glaeser, wagen, vorrat, tasche, ort, fw, feuer, laden, weltU, maL, leute, aufb, teile, ladungen, fremde, ups, kisteBrennt, setz: (v: Vorrat, o: typeof ort, x: number, y: number, z: number) => { vorrat = v; ort = o; kx = x; ky = y; kz = z } }),
    dispose: () => { weg = true; aufb.dispose(); eigenbau.dispose(); fw.dispose(); scene.remove(...alle, nah); silv.weg(); for (const m of naheM.values()) m.dispose() },
  }
}
