import type * as T from 'three'
import type { Boom } from './boom'
import type { EinsatzUi } from './einsatzSys'
import { BRUECKEN, brueckenSchritt, type Bruecke } from './fluss'
import { SEA_Y, inSea, inWater, waterBed } from './lake'
import { haelt } from './rovMesh'
import { CB, CONTAINER, FB, GOLD, LIEGE, LIFT, MINEN, PATROUILLE, PLAN, PROBEN, RAUCHER, ROV_SPEC, SCHIFFE, TAUCHSHOP, TB, TREPPEN, TRUHEN, UBOOT_SPEC, amLiegeplatz, aufLift, bootStoss, deckTop, insSchiff, rumpfStoss, schiffSchritt, tauchSchritt, vomSchiff, type Lage, type Punkt, type Tauch } from './meer'
import { makeStille } from './stilleSys'
import { makeFracht, type FrachtJob } from './frachtSys'
import { makeCrew } from './crewSys'
import type { RaumBau } from './raumMesh'
import type { schiffBau } from './schiffe'
import type { Splash } from './splash'
type THREE = typeof T
type G = T.Group

/** Alles, was auf und unter dem Meer passiert: U-Boot, Patrouille mit der Fregatte, Forschungstauchgang, Minen, Banditen, Schatztruhen. Läuft nur auf dem eigenen Gerät. */
export type MeerJob = 'uboot' | 'patrouille' | 'forschung' | 'minen' | 'banditen' | 'gold' | 'drogen'
export type Modus = '' | 'ausguck' | 'insel' | 'uboot' | 'rov' | 'geschuetz' | 'ruder' | 'frachter' | 'stille'
export const MEER_JOBS: ReadonlyArray<{ k: MeerJob; titel: string; text: string }> = [
  { k: 'uboot', titel: 'U-Boot-Jagd', text: 'Drei Frachter der Banditen schmuggeln Waffen. Nimm das Museums-U-Boot in der Hafenstadt und versenk sie mit Torpedos.' },
  { k: 'patrouille', titel: 'Patrouille', text: 'Geh auf die Brücke der Fregatte und sprich mit dem Kapitän. Du bedienst das Geschütz gegen Banditenboote und Minen.' },
  { k: 'forschung', titel: 'Tiefsee-Forschung', text: 'Geh an Bord der „Meeresstern“. Mit dem ferngesteuerten Tauchroboter holst du fünf Proben vom Meeresgrund.' },
  { k: 'minen', titel: 'Minen räumen', text: 'Im Osten treiben alte Seeminen. Schalte fünf davon aus: abschießen, mit Torpedos treffen oder beim Tauchen entschärfen.' },
  { k: 'banditen', titel: 'Banditenboote', text: 'Vier Schnellboote der Banditen machen das Meer unsicher. Versenk sie – vom Boot, aus dem Heli oder mit dem U-Boot.' },
  { k: 'gold', titel: 'Gold tauchen', text: 'Hol dir im Tauchzentrum (Bootshalle) eine Taucherausrüstung, birg fünf Goldbarren vom Meeresgrund und bring sie zurück.' },
  { k: 'drogen', titel: 'Drogen-U-Boote', text: 'Drei Schmuggler-U-Boote voller Drogen sind unterwegs. Starte mit einem Jet vom Flugzeugträger, spür sie im Tiefflug auf und versenk sie.' },
]
export interface MeerDeps {
  THREE: THREE; scene: T.Scene; bau: ReturnType<typeof schiffBau>; boom: Boom; spritz: Splash
  ich: () => { x: number; y: number; z: number; h: number; sp: number; fuss: boolean; /** sitzt am Steuer eines Boots */ boot: boolean; taucht: boolean; ok: boolean; /** sitzt im Flugzeug */ fliegt: boolean }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; sw?: boolean; lvl?: number }) => void
  /** gas/dreh/tief −1…1, Feuer gehalten, Umschalten Außen/Innen */ eingabe: () => { gas: number; dreh: number; tief: number; feuer: boolean }
  blick: () => { orbit: number; pitch: number; ego: boolean }; neige: (d: number) => void
  figur: (art: 'hafen' | 'matrose' | 'forscherin' | 'kapitaen' | 'taucher' | 'kommandantin' | 'wache' | 'schmuggler') => G; pose: (m: G, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'schiffshorn' | 'crash' | 'jam' | 'msg' | 'alarm' | 'pick' | 'open' | 'punch' | 'bigboom' | 'rocket' | 'heavy', d: number) => void
  knall: (x: number, y: number, z: number, size: number) => void; spur: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => void
  hurt: (d: number) => void; bootTreffer: (d: number) => void; lohn: (grund: string) => void; heil: () => void
  crewTon: (k: 'open' | 'pick' | 'jam' | 'alarm' | 'rocket' | 'bigboom' | 'punch' | 'heavy' | 'zisch' | 'msg' | 'glocke' | 'schiffshorn', d: number) => void
  /** Modus gewechselt (Knöpfe anpassen) */ modus: (m: Modus) => void; blende: () => void; fertig: (k: MeerJob | FrachtJob | 'stille') => void
  /** Nachricht über einen gesteuerten Frachter an alle */ senden: (p: Record<string, unknown>) => void; /** Fahndungssterne */ stern: (n: number) => void; name: () => string
  /** U-Boot-Crew: Nachrichten an alle, Kennung, Innenraum, eigene Figur, Crewfiguren */ crewSenden: (p: Record<string, unknown>) => void; id: string; raum: () => RaumBau | null; selbst: () => G; crewFigur: (n: number, name?: string) => G
  /** Polizeiboot mit Blaulicht */ poliboot: () => G; boote: () => Array<{ x: number; z: number }>; belegt: (b: Bruecke) => boolean
}
/** Ortung der Schmuggler-U-Boote aus dem Jet: Umkreis und größte Höhe (m) */
const ORT_R = 420, ORT_H = 380
interface Feind { m: G; art: 'schnellboot' | 'frachter' | 'schmuggler'; /** Schmuggler-U-Boot: 0 = getaucht und unentdeckt, 1 = aufgetaucht */ auf: number; ort: number; q: Lage; hp: number; schuss: number; dir: number; sinkt: number; ziel: number; bombe: number; /** Schmuggler: bleibt in der Nähe dieses Punktes */ heim: { x: number; z: number }; /** gehört dem Chef der U-Boot-Crew, hier nur gespiegelt */ fern?: boolean; /** Leuchtzeichen, das man auch aus dem Jet sieht */ boje?: G; zx?: number; zz?: number; zh?: number }
interface Mine { m: G; x: number; z: number; y: number; weg: number; extra: boolean; ph: number }
interface Torpedo { m: G; x: number; y: number; z: number; h: number; t: number; scharf: number }
interface Granate { x: number; y: number; z: number; vx: number; vy: number; vz: number; m: T.Mesh; t: number }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), glatt = (v: number) => { const q = kl(v); return q * q * (3 - 2 * q) }

export function makeMeer(d: MeerDeps) {
  const { THREE, scene, bau, boom, spritz } = d, root = new THREE.Group(); root.name = 'Meer'; scene.add(root)
  const freg = bau.mach('fregatte'), sub = bau.mach('uboot'), forsch = bau.mach('forschung'), rovMod = bau.rov(), rovM = rovMod.g, handP = new THREE.Vector3(); const trg = bau.mach('traeger'); root.add(freg, sub, forsch, rovM, trg); trg.position.set(SCHIFFE.traeger.x, SEA_Y, SCHIFFE.traeger.z); trg.rotation.y = SCHIFFE.traeger.h
  const S = SCHIFFE, D = PLAN.fregatte.deck, DF = PLAN.forschung.deck
  let modus: Modus = '', job: { k: MeerJob; ph: number; t: number; n: number } | null = null, naechster = 0
  let boot: Tauch = { x: LIEGE.uboot.x, y: SEA_Y - 1.2, z: LIEGE.uboot.z, h: LIEGE.uboot.h, p: 0, r: 0, v: 0, vy: 0, w: 0 }, bootHp = 100, rohre = [0, 0], tief0 = 0
  let rov: Tauch = { x: 0, y: 0, z: 0, h: 0, p: 0, r: 0, v: 0, vy: 0, w: 0 }, kran = 0, kranZiel = 0, rovDa = false, greif = 0, strom = 0
  let fregHp = 100, wp = 0, welle = 0, ladung = 0, gPlatz = { s: 0, f: 31.6, y: 5.2 }, kick = 0, gH = 0, gP = 0
  const feinde: Feind[] = [], torpedos: Torpedo[] = [], granaten: Granate[] = [], bomben: Array<{ m: T.Mesh; x: number; y: number; z: number; tief: number }> = []
  const minen: Mine[] = MINEN.map((p, i) => { const m = bau.mine(); root.add(m); return { m, x: p.x, z: p.z, y: SEA_Y - 0.25, weg: 0, extra: false, ph: i } })
  let schraub: { mi: Mine; n: number; t: number } | null = null
  // Besatzung
  const kap = d.figur('kapitaen'), doc = d.figur('forscherin'), wacht = d.figur('matrose'), lehrer = d.figur('taucher'), kom = d.figur('kommandantin'); root.add(kap, doc, wacht, lehrer, kom); lehrer.position.set(747.2, 0.1, -617.4); lehrer.rotation.y = Math.PI; wacht.position.set(757, 0.05, -598.6); wacht.rotation.y = Math.PI
  // Proben und Truhen
  const E = bau.E, probM = PROBEN.map((p) => { const g = new THREE.Group(), leucht = (c: number) => new THREE.MeshStandardMaterial({ color: c, emissive: c, emissiveIntensity: 0.35, roughness: 0.4 }), y = SEA_Y + waterBed(p.x, p.z); g.position.set(p.x, y, p.z)
    if (p.art === 'kristall') for (let k = 0; k < 6; k++) { const c = new THREE.Mesh(new THREE.ConeGeometry(0.14, 0.9 + (k % 3) * 0.3, 6), leucht(0xf2d32e)); c.position.set(Math.sin(k) * 0.25, 0.4, Math.cos(k) * 0.25); c.rotation.set(Math.cos(k) * 0.4, 0, -Math.sin(k) * 0.4); g.add(c) }
    else if (p.art === 'krug') { const c = new THREE.Mesh(new THREE.LatheGeometry([[0.02, 0], [0.3, 0.05], [0.42, 0.45], [0.3, 0.85], [0.16, 1.0], [0.2, 1.15]].map(([x, z]) => new THREE.Vector2(x, z)), 24), new THREE.MeshStandardMaterial({ color: 0xc2723c, emissive: 0x4a2410, roughness: 0.8, side: THREE.DoubleSide })); c.rotation.z = 0.9; c.position.y = 0.25; g.add(c) }
    else if (p.art === 'muschel') for (const s of [0, 1]) { const c = new THREE.Mesh(new THREE.SphereGeometry(0.55, 22, 10, 0, Math.PI * 2, 0, Math.PI / 2), new THREE.MeshStandardMaterial({ color: 0xd9c9b4, emissive: 0x3a2f28, roughness: 0.6, side: THREE.DoubleSide })); c.scale.set(1.1, 0.5, 0.85); c.rotation.x = s ? Math.PI : -0.55; c.position.y = 0.32; g.add(c); if (s) { const pe = new THREE.Mesh(new THREE.SphereGeometry(0.13, 14, 10), leucht(0xf6f0ff)); pe.position.set(0, 0.3, 0.15); g.add(pe) } }
    else if (p.art === 'rohrwurm') for (let k = 0; k < 9; k++) { const h = 0.7 + (k % 4) * 0.25, c = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, h, 8), E(0xece5d6, 0.8, 0)); c.position.set(Math.sin(k * 2) * 0.3, h / 2, Math.cos(k * 2) * 0.3); const f = new THREE.Mesh(new THREE.SphereGeometry(0.09, 10, 8), leucht(0xd8322a)); f.position.set(c.position.x, h, c.position.z); g.add(c, f) }
    else { const c = new THREE.Mesh(new THREE.BoxGeometry(0.9, 0.45, 0.5), leucht(0xf0641c)); c.position.y = 0.25; c.rotation.set(0.1, 0.5, 0.15); g.add(c) }
    root.add(g); return g })
  const holz = E(0x5f3f22, 0.8, 0), gold = E(0xf0c040, 0.25, 0.9), truh = TRUHEN.map((p, i) => { const g = new THREE.Group(), y = SEA_Y + waterBed(p.x, p.z), k = new THREE.Mesh(new THREE.BoxGeometry(1.1, 0.55, 0.7), holz); k.position.y = 0.28; const dk = new THREE.Group(), z = new THREE.Mesh(new THREE.CylinderGeometry(0.35, 0.35, 1.1, 16, 1, false, 0, Math.PI), holz); z.rotation.z = Math.PI / 2; z.rotation.y = 0; dk.position.set(0, 0.55, -0.35); z.position.z = 0.35; dk.add(z); for (const x of [-0.42, 0.42]) { const r = new THREE.Mesh(new THREE.BoxGeometry(0.09, 0.58, 0.73), gold); r.position.set(x, 0.28, 0); g.add(r) } const h = new THREE.Mesh(new THREE.SphereGeometry(0.42, 14, 8), gold); h.scale.set(1.1, 0.35, 0.7); h.position.y = 0.5; g.add(k, dk, h); g.position.set(p.x, y - 0.05, p.z); g.rotation.set(0.08, i * 1.3, 0.1); root.add(g); return { g, dk, h, auf: 0, t: 0 } })
  // Goldbarren
  let ausr = false, tragen = 0; const goldW: number[] = GOLD.map(() => 0), goldM = GOLD.map((p, i) => { const g = new THREE.Group(), y = SEA_Y + waterBed(p.x, p.z), ge = new THREE.BoxGeometry(0.42, 0.16, 0.2); for (let k = 0; k < 4; k++) { const m = new THREE.Mesh(ge, gold); m.position.set((k % 3) * 0.24 - 0.24, 0.1 + (k === 3 ? 0.16 : 0), (k % 2) * 0.24); m.rotation.y = k * 0.5; g.add(m) } const gl = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.4, 5, 12, 1, true), new THREE.MeshBasicMaterial({ color: 0xffd34a, transparent: true, opacity: 0.16, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending })); gl.position.y = 2.5; g.add(gl); g.position.set(p.x, y, p.z); g.rotation.y = i; root.add(g); return g })
  /** Leuchtsäule am Ziel: durch Nebel und Wasser zu sehen */
  const strahl2 = new THREE.Mesh(new THREE.CylinderGeometry(0.5, 0.5, 1, 14, 1, true).translate(0, 0.5, 0), new THREE.MeshBasicMaterial({ color: 0xffd23c, transparent: true, opacity: 0.4, depthWrite: false, fog: false, side: THREE.DoubleSide })); strahl2.visible = false; strahl2.renderOrder = 30; strahl2.frustumCulled = false; root.add(strahl2)
  const seil = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 1, 6), E(0xe0a020, 0.7, 0)); seil.visible = false; root.add(seil)
  const pfeil = new THREE.Mesh(new THREE.ConeGeometry(0.8, 2, 4), new THREE.MeshBasicMaterial({ color: 0xfacc15, fog: false })); pfeil.frustumCulled = false; pfeil.rotation.x = Math.PI; pfeil.visible = false; root.add(pfeil)
  const kugelG = new THREE.SphereGeometry(0.22, 10, 8), kugelM = new THREE.MeshBasicMaterial({ color: 0xffc25a }), fassG = new THREE.CylinderGeometry(0.4, 0.4, 1, 14), fassM = E(0x4a4f45, 0.6, 0.4)
  // Kielwasser hinter fahrenden Schiffen
  const spurT = (() => { const c = document.createElement('canvas'); c.width = 64; c.height = 256; const x = c.getContext('2d')!; for (let i = 0; i < 900; i++) { const v = Math.random(), a = (1 - v) * 0.5 * Math.random(); x.fillStyle = `rgba(255,255,255,${a})`; const u = 32 + (Math.random() - 0.5) * (18 + v * 44); x.beginPath(); x.arc(u, v * 256, 1 + Math.random() * 3, 0, 7); x.fill() } return new THREE.CanvasTexture(c) })()
  const kiel = (w: number, l: number) => { const m = new THREE.Mesh(new THREE.PlaneGeometry(w, l), new THREE.MeshBasicMaterial({ map: spurT, transparent: true, depthWrite: false, opacity: 0 })); m.rotation.order = 'YXZ'; m.renderOrder = 3; root.add(m); return m }, kFreg = kiel(24, 90), kFor = kiel(16, 55), kSub = kiel(12, 60), kTrg = kiel(62, 190)
  const setzKiel = (m: T.Mesh, x: number, z: number, h: number, v: number, L: number, l: number) => { const o = (m.material as T.MeshBasicMaterial); o.opacity = kl(Math.abs(v) / 9) * 0.85; m.visible = o.opacity > 0.03; const k = L / 2 + l / 2 - 4; m.position.set(x - Math.sin(h) * k, SEA_Y + 0.06, z - Math.cos(h) * k); m.rotation.set(-Math.PI / 2, h, 0) }

  const augeG = new THREE.Vector3(0, D + 5, 0)
  const setModus = (m: Modus) => { if (modus === m) return; modus = m; if (m === 'geschuetz') { gH = 0; gP = 0 } d.modus(m) }
  const setzU = () => { S.uboot.x = boot.x; S.uboot.z = boot.z; S.uboot.h = boot.h; S.uboot.v = boot.v }
  const ubootHeim = () => { boot = { x: LIEGE.uboot.x, y: SEA_Y - 1.2, z: LIEGE.uboot.z, h: LIEGE.uboot.h, p: 0, r: 0, v: 0, vy: 0, w: 0 }; bootHp = 100; setzU() }
  const schiffHeim = (k: 'fregatte' | 'forschung', mit: boolean) => { const q = S[k], L = LIEGE[k], p = d.ich(), an = mit ? insSchiff(q, p.x, p.z) : null; Object.assign(q, L); if (an) { const w = vomSchiff(q, an.s, an.f); d.setFuss({ x: w.x, z: w.z }) } if (k === 'fregatte') fregHp = 100 }
  const anBord = (k: 'fregatte' | 'forschung'): boolean => { const p = d.ich(), q = S[k], P = PLAN[k]; if (!p.fuss || p.y < P.deck - 1.6 || p.y > P.deck + 9) return false; const { s, f } = insSchiff(q, p.x, p.z); return Math.abs(f) < P.L / 2 && Math.abs(s) < P.W / 2 + 0.2 }
  const bordOrt = (k: 'fregatte' | 'forschung', s: number, f: number, y = PLAN[k].deck): boolean => { const p = d.ich(), w = vomSchiff(S[k], s, f); return anBord(k) && Math.abs(p.y - y) < 1.5 && Math.hypot(p.x - w.x, p.z - w.z) < 1.9 }

  /* ---- Gegner ---- */
  const feind = (art: Feind['art'], x: number, z: number, h: number, n: number): Feind => { const m = bau.mach(art, n), f: Feind = { m, art, auf: art === 'schmuggler' ? 0 : 1, ort: 0, q: { art, x, z, h, v: 0 }, hp: art === 'schnellboot' ? 1.9 : 2, schuss: 2 + Math.random() * 2, dir: n % 2 ? 1 : -1, sinkt: 0, ziel: 0, bombe: 4, heim: { x, z } }; if (art === 'schmuggler') { const g = new THREE.Group(), mt = new THREE.MeshBasicMaterial({ color: 0xffc21a, transparent: true, opacity: 0.85, depthWrite: false, fog: false }), k = new THREE.Mesh(new THREE.OctahedronGeometry(2.2), mt), s = new THREE.Mesh(new THREE.CylinderGeometry(0.22, 0.22, 24, 8, 1, true), mt); k.position.y = 27; s.position.y = 13; g.add(k, s); g.userData.m = mt; g.traverse((o) => { o.frustumCulled = false }); root.add(g); f.boje = g } root.add(m); feinde.push(f); return f }
  const treffer = (f: Feind, dmg: number) => { if (f.sinkt || f.auf < 0.5) return; f.hp -= dmg; d.boom.sparks(f.q.x, 1.4, f.q.z, 0, 3, 0, 8); if (f.hp > 0) { if (dmg >= 1) d.knall(f.q.x, 1.2, f.q.z, 1.2); return } f.sinkt = 0.01; if (f.boje) f.boje.visible = false; const gr = f.art === 'frachter'; d.knall(f.q.x, 1.5, f.q.z, gr ? 3.4 : 1.8); d.ton('bigboom', 60); if (gr) window.setTimeout(() => d.knall(f.q.x + Math.sin(f.q.h) * 14, 3, f.q.z + Math.cos(f.q.h) * 14, 2.4), 500)
    if (job && ((job.k === 'uboot' && gr) || (job.k === 'banditen' && !gr) || (job.k === 'patrouille' && !gr) || (job.k === 'drogen' && f.art === 'schmuggler'))) { job.n++; const alle = job.k === 'uboot' || job.k === 'drogen' ? 3 : job.k === 'banditen' ? 4 : 0; if (alle && job.n >= alle) fertig(job.k === 'drogen' ? 'Alle Drogen-U-Boote sind versenkt. Die Lieferung kommt nie an!' : job.k === 'uboot' ? 'Alle drei Frachter sind versenkt! Die Marine ist stolz auf dich.' : 'Das Meer ist wieder sicher. Gut gemacht!'); else d.say(alle ? `Versenkt! Noch ${alle - job.n}.` : 'Banditenboot versenkt!') } }
  const feindeWeg = () => { for (const f of feinde) { root.remove(f.m); if (f.boje) root.remove(f.boje) }; feinde.length = 0 }
  const mineHoch = (mi: Mine, nahAn = true) => { if (mi.weg) return; mi.weg = 240; mi.m.visible = false; d.knall(mi.x, 0.4, mi.z, 2.6); spritz.hit(mi.x, SEA_Y, mi.z, 3); d.ton('bigboom', Math.hypot(d.ich().x - mi.x, d.ich().z - mi.z)); if (schraub?.mi === mi) schraub = null
    if (nahAn) { const p = d.ich(), e = Math.hypot(p.x - mi.x, p.z - mi.z); if (crew.an() ? rumpfStoss(S.uboot, mi.x, mi.z, 4) && boot.y > SEA_Y - 8 : false) uTreffer(38); else if (p.boot && e < 10) d.bootTreffer(70 * (1 - e / 14)); else if (p.fuss && !modus && p.y > -60 && e < 12 && !anBord('fregatte')) d.hurt(85 * (1 - e / 13)); if (rumpfStoss(S.fregatte, mi.x, mi.z, 5)) fTreffer(mi.extra ? 9 : 24) }
    if (mi.extra) return; if (job?.k === 'minen') { job.n++; if (job.n >= 5) fertig('Fünf Minen geräumt! Die Schifffahrt ist wieder sicher.'); else d.say(`Mine ausgeschaltet. Noch ${5 - job.n}.`) } }
  const entschaerft = (mi: Mine) => { mi.weg = 240; mi.m.visible = false; schraub = null; d.ton('pick', 0); if (job?.k === 'minen') { job.n++; if (job.n >= 5) { fertig('Fünf Minen geräumt! Die Schifffahrt ist wieder sicher.'); return } d.say(`Sauber entschärft! Noch ${5 - job.n}.`) } else d.say('Sauber entschärft!') }
  const uTreffer = (dmg: number) => { if (!crew.an() || !crew.chef() || bootHp <= 0) return; bootHp -= dmg; kick = 1; d.ton('bigboom', 10); if (bootHp > 0) d.say(`Treffer! Rumpf noch ${Math.ceil(bootHp)} %.`); else if (job?.k === 'uboot') { job = null; aufraeumen() } crew.treffer(dmg) }
  const fTreffer = (dmg: number) => { fregHp -= dmg; if (dmg > 5) kick = 0.8; if (fregHp <= 0 && job?.k === 'patrouille') { d.blende(); if (modus) setModus(''); schiffHeim('fregatte', anBord('fregatte')); abbruch('Die Fregatte ist schwer beschädigt und musste umkehren.') } }

  /* ---- U-Boot-Crew ---- */
  const crew = makeCrew({
    THREE, root, bau, ich: d.ich, id: d.id, name: d.name, setFuss: d.setFuss, figur: d.crewFigur, selbst: d.selbst, pose: d.pose, say: d.say, ton: d.crewTon, blende: d.blende, senden: d.crewSenden, eingabe: d.eingabe, raum: d.raum,
    knall: d.knall, blasen: (x, y, z, n) => spritz.bubbles(x, y, z, n, SEA_Y), spritz: (x, z, n) => spritz.hit(x, SEA_Y, z, n),
    boot: () => boot, setBoot: (q) => { boot = q; setzU() }, hp: () => bootHp, setHp: (n) => { bootHp = n }, rohre: () => rohre, feuer: (i) => schiess(i), heim: () => ubootHeim(),
    schiffe: () => feinde.map((f) => ({ x: f.q.x, z: f.q.z, h: f.q.h, art: f.art, sinkt: !!f.sinkt })),
    spiegel: (l, n) => { if (!job) { aufraeumen(); job = { k: 'uboot', ph: 0, t: 0, n: 0 } } if (job.k !== 'uboot') return; while (feinde.length < l.length) feind('frachter', l[feinde.length].x, l[feinde.length].z, l[feinde.length].h, feinde.length).fern = true; l.forEach((q, i) => { const f = feinde[i]; f.fern = true; f.q.v = 5; f.zx = q.x; f.zz = q.z; f.zh = q.h; if (q.sinkt && !f.sinkt) { f.sinkt = 0.01; d.knall(f.q.x, 1.5, f.q.z, 3.4); d.ton('bigboom', 60) } }); job.n = n; if (n >= 3) fertig('Alle drei Frachter sind versenkt! Die Marine ist stolz auf euch.') },
    job: () => (job?.k === 'uboot' ? job.n : null), starte: () => start('uboot'), ende: () => { if (job?.k === 'uboot') { job = null; aufraeumen() } }, modus: () => modus, setModus: (m) => setModus(m), sub,
  })

  /* ---- Aufträge ---- */
  const info = (k: MeerJob) => MEER_JOBS.find((j) => j.k === k)!
  const aufraeumen = () => { feindeWeg(); for (let i = minen.length - 1; i >= 0; i--) if (minen[i].extra) { root.remove(minen[i].m); minen.splice(i, 1) } for (const b of bomben) root.remove(b.m); bomben.length = 0; pfeil.visible = false; welle = 0; wp = 0 }
  const fertig = (t: string) => { const j = job; job = null; d.ton('pick', 0); d.say(t); if (j) { d.lohn(info(j.k).titel); d.fertig(j.k) } if (j?.k !== 'uboot' && j?.k !== 'banditen' && j?.k !== 'drogen') aufraeumen(); else window.setTimeout(() => { if (!job) aufraeumen() }, 12000) }
  const abbruch = (t: string) => { job = null; aufraeumen(); if (modus === 'rov') setModus(''); rovDa = false; kran = kranZiel = 0; d.say(t) }
  const start = (k: MeerJob | FrachtJob | 'stille'): boolean => {
    if (k === 'stille') return st.start()
    if (k === 'lotse' || k === 'schmuggel') return fr.start(k)
    if (job || fr.im() || st.im()) { d.say('Du hast schon einen Auftrag auf See.'); return false }
    aufraeumen(); job = { k, ph: 0, t: 0, n: 0 }; d.ton('alarm', 0); d.say(info(k).text)
    if (k === 'uboot') for (let i = 0; i < 3; i++) feind('frachter', 1330 + i * 110, -330 + i * 260, i % 2 ? Math.PI : 0, i)
    if (k === 'drogen') for (let i = 0; i < 3; i++) { const a = 0.6 + i * 2.1 + Math.random() * 0.8, R = 520 + i * 130, x = Math.max(1010, S.traeger.x + Math.sin(a) * R), z = S.traeger.z + Math.cos(a) * R; feind('schmuggler', inSea(x, z, 60) ? x : x + 420, z, i * 2, i) }
    if (k === 'banditen') for (let i = 0; i < 4; i++) feind('schnellboot', 1180 + (i % 2) * 110, -60 + i * 70, i, i)
    if (k === 'minen') for (const m of minen) { m.weg = 0; m.m.visible = true }
    if (k === 'forschung') { rovDa = false; kran = kranZiel = 0; probM.forEach((m, i) => { m.visible = true; m.scale.setScalar(1); m.position.set(PROBEN[i].x, SEA_Y + waterBed(PROBEN[i].x, PROBEN[i].z), PROBEN[i].z) }) }
    return true
  }
  const raus = (not = false) => {
    if (modus === 'stille') { st.raus(); return }
    if (modus === 'frachter') { fr.raus(); return }
    if (modus === 'uboot' || modus === 'ausguck' || modus === 'insel') { void not; crew.aufstehen()
    } else if (modus === 'rov') { d.say('Der Roboter muss erst zurück ans Schiff.') } else if (modus) { const g = modus === 'geschuetz' ? gPlatz.y : FB.y; setModus(''); if (anBord('fregatte')) d.setFuss({ y: g + 0.02 }) }
  }
  const vorneDran = () => { const p = d.ich(); return p.fuss && p.ok && !modus && !p.fliegt && p.y > -60 }
  const fr = makeFracht({ ...d, root, setModus, modus: () => modus, frei: vorneDran, andererJob: () => !!job || st.im(), fertig: d.fertig })
  const st = makeStille({ ...d, root, setModus, modus: () => modus, frei: vorneDran, andererJob: () => !!job || fr.im(), fertig: () => d.fertig('stille') })
  const nahU = () => { const p = d.ich(); return vorneDran() && boot.y > SEA_Y - 2.6 && !!rumpfStoss(S.uboot, p.x, p.z, amLiegeplatz('uboot') && p.y > -0.5 ? 7 : 1.6) && p.y < 3 }
  /** Das Boot ist mit anderen unterwegs: vom Ponton aus kann man trotzdem dazusteigen */
  const nachU = () => { const p = d.ich(); return vorneDran() && !amLiegeplatz('uboot') && crew.belegt() > 0 && !crew.wrack() && p.y > -0.5 && Math.hypot(p.x - LIEGE.uboot.x + 8.4, p.z - LIEGE.uboot.z) < 5 }
  const nahMine = (): Mine | null => { const p = d.ich(); return vorneDran() && p.y < 0.5 ? minen.find((m) => !m.weg && Math.hypot(m.x - p.x, m.z - p.z) < 2.6 && Math.abs(m.y - p.y) < 3) ?? null : null }
  const nahTruhe = () => { const p = d.ich(); return vorneDran() && p.y < SEA_Y - 1 ? truh.findIndex((t) => !t.auf && Math.hypot(t.g.position.x - p.x, t.g.position.z - p.z) < 2.6 && Math.abs(t.g.position.y - p.y) < 2.6) : -1 }
  /** Orte auf dem Träger, den Containerschiffen und im Tauchzentrum */
  const tOrt = (s: number, f: number, y: number, r = 1.9): boolean => { const p = d.ich(), w = vomSchiff(S.traeger, s, f); return vorneDran() && Math.abs(p.y - y) < 1.4 && Math.hypot(p.x - w.x, p.z - w.z) < r }
  const cSchiff = (c: { x: number; z: number; h: number }): Lage => ({ art: 'frachter', x: c.x, z: c.z, h: c.h, v: 0 }), cHin = (c: { x: number; z: number; h: number }, y: number, f: number, t: string) => () => { const w = vomSchiff(cSchiff(c), 0, f); d.blende(); d.ton('open', 0); d.setFuss({ x: w.x, y, z: w.z, h: c.h, sw: false }); d.say(t) }
  const cOrt = (f: number, y: number): { x: number; z: number; h: number } | null => { const p = d.ich(); return vorneDran() && Math.abs(p.y - y) < 1.4 ? CONTAINER.find((c) => { if (!c.da) return false; const w = vomSchiff(cSchiff(c), 0, f); return Math.hypot(p.x - w.x, p.z - w.z) < 2.2 }) ?? null : null }
  const nahShop = () => { const p = d.ich(); return vorneDran() && p.y < 2 && Math.hypot(p.x - TAUCHSHOP.x, p.z - TAUCHSHOP.z) < 2.6 }
  const nahGold = () => { const p = d.ich(); return vorneDran() && p.y < SEA_Y - 1 ? GOLD.findIndex((q, i) => goldW[i] <= 0 && Math.hypot(q.x - p.x, q.z - p.z) < 2.8 && Math.abs(goldM[i].position.y - p.y) < 2.8) : -1 }
  const orte = (): { t: string; tu: () => void } | null => {
    const hin = (x: number, y: number, z: number, h: number, t: string) => () => { d.blende(); d.ton('open', 0); d.setFuss({ x, y, z, h, sw: false }); d.say(t) }, T = S.traeger
    if (vorneDran() && aufLift(d.ich().x, d.ich().z) && Math.abs(d.ich().y - LIFT.y) < 1.2 && Math.abs(LIFT.y - LIFT.ziel) < 0.05) return { t: LIFT.y < 5 ? 'Aufzug zum Flugdeck (G)' : 'Aufzug zum Wasser (G)', tu: () => { LIFT.ziel = LIFT.y < 5 ? TB.deck : LIFT.unten; d.ton('open', 0) } }
    if (tOrt(-19, -10, TB.deck, 2.2)) { const w = vomSchiff(T, -27.6, -9); return { t: 'Aufzug zur Brücke (G)', tu: hin(w.x, TB.y + 0.05, w.z, T.h + Math.PI / 2, 'Du bist auf der Brücke des Flugzeugträgers.') } }
    if (tOrt(-26.6, -1.4, TB.y, 2) && !job) return { t: 'Drogen-U-Boote suchen (G)', tu: () => { start('drogen') } }
    if (tOrt(-28.6, -10, TB.y, 1.9)) { const w = vomSchiff(T, -17.6, -10); return { t: 'Aufzug zum Flugdeck (G)', tu: hin(w.x, TB.deck + 0.05, w.z, T.h + Math.PI / 2, 'Vorsicht auf dem Flugdeck!') } }
    const c0 = cOrt(-71, 9.05); if (c0) return { t: 'Aufzug zur Brücke (G)', tu: cHin(c0, CB.y + 0.05, CB.z0 + 2.4, 'Du bist auf der Brücke. Von hier siehst du den ganzen Hafen.') }
    const c1 = cOrt(CB.z0 + 1.4, CB.y); if (c1) return { t: 'Aufzug zum Deck (G)', tu: cHin(c1, 9.1, -70.4, 'Zurück an Deck.') }
    const gi = nahGold(); if (gi >= 0) return { t: 'Goldbarren bergen (G)', tu: () => { if (tragen >= 6) { d.say('Mehr kannst du nicht tragen. Bring das Gold ins Tauchzentrum!'); return } goldW[gi] = 300; goldM[gi].visible = false; tragen++; d.ton('pick', 0); spritz.bubbles(GOLD[gi].x, goldM[gi].position.y + 1, GOLD[gi].z, 10, SEA_Y); if (job?.k === 'gold') job.n = tragen; d.say(tragen >= 5 ? 'Fünf Barren! Bring sie ins Tauchzentrum in der Bootshalle.' : `Gold! Du trägst ${tragen} ${tragen === 1 ? 'Barren' : 'Barren'}.`) } }
    if (nahShop()) return tragen ? { t: `Gold abgeben: ${tragen} Barren (G)`, tu: () => { const n = tragen; tragen = 0; d.ton('pick', 0); if (job?.k === 'gold' && n >= 5) fertig('Kai: „Unglaublich, echtes Gold! Hier ist dein Anteil.“'); else { if (job?.k === 'gold') job.n = 0; d.say(`Kai: „${n} Barren, nicht schlecht!“`); d.lohn('Gold verkauft') } } }
      : ausr ? { t: 'Ausrüstung zurückgeben (G)', tu: () => { ausr = false; d.say('Danke! Komm bald wieder tauchen.') } } : { t: 'Taucherausrüstung leihen (G)', tu: () => { ausr = true; d.ton('open', 0); if (!job) start('gold'); d.say('Kai: „Flasche, Maske, Flossen – jetzt hast du fünfmal so viel Luft. Das Gold liegt draußen vor dem Hafen!“') } }
    return null
  }
  const nahWacht = () => { const p = d.ich(); return vorneDran() && Math.hypot(p.x - wacht.position.x, p.z - wacht.position.z) < 2.8 && p.y < 2 }
  const probe = () => (modus === 'rov' && !greif ? PROBEN.findIndex((q, i) => probM[i].visible && Math.hypot(q.x - rov.x, q.z - rov.z) < 3.6 && Math.abs(probM[i].position.y - rov.y) < 3.4) : -1)
  const hinweis = (): string | null => {
    if (!d.ich().ok) return null
    { const h = st.hinweis(); if (h || modus === 'stille') return h }
    { const h = fr.hinweis(); if (h || modus === 'frachter') return h }
    if (modus === 'rov') return probe() >= 0 ? `${PROBEN[probe()].name} greifen (G)` : job?.k === 'forschung' && job.ph === 3 && job.n >= PROBEN.length && amHeck() ? 'An den Haken nehmen (G)' : null
    if (modus) return null
    if (schraub) return `Schraube ${schraub.n + 1} von 4 lösen (G)`
    if (nahMine()) return 'Mine entschärfen (G)'; if (nahTruhe() >= 0) return 'Schatztruhe öffnen (G)'
    { const o = orte(); if (o) return o.t }
    if (bordOrt('fregatte', -1.9, 14.4, FB.y)) return job?.k === 'patrouille' ? (job.ph === 0 ? 'Ablegen (G)' : null) : job ? null : 'Patrouille starten (G)'
    if (bordOrt('fregatte', 2.8, 15, FB.y)) return 'Geschütz fernsteuern (G)'
    if (bordOrt('fregatte', 0.6, 15.4, FB.y)) return job?.k === 'patrouille' && job.ph ? null : 'Ans Ruder (G)'
    if (bordOrt('fregatte', 0, 31.6) || bordOrt('fregatte', 2.9, 34) || bordOrt('fregatte', -2.9, 34)) return 'Ans Geschütz (G)'
    if (bordOrt('forschung', 0, -8.2)) return job ? (job.k === 'forschung' && job.ph === 0 ? 'Zum Forschungsgebiet fahren (G)' : null) : 'Tiefsee-Forschung starten (G)'
    if (nahU()) return 'Ins U-Boot steigen (G)'; if (nachU()) return 'Mit dem Beiboot zum U-Boot fahren (G)'
    return nahWacht() ? (job ? 'Auftrag abbrechen (G)' : `${info(MEER_JOBS[naechster % MEER_JOBS.length].k).titel} (G)`) : null
  }
  const amHeck = () => { const w = vomSchiff(S.forschung, 0, -38); return Math.hypot(rov.x - w.x, rov.z - w.z) < 26 && rov.y > SEA_Y - 11 }
  const taste = (): boolean => {
    if (!hinweis()) return false
    if (st.hinweis()) return st.taste()
    if (fr.hinweis()) return fr.taste()
    if (modus === 'rov') { const i = probe(); if (i >= 0) { greif = 0.01; d.ton('open', 0) } else { if (job) { job.ph = 4; job.t = 0 } d.say('Der Haken sitzt. Die Winde holt den Roboter hoch.') } return true }
    if (schraub) { const s = schraub; if (s.t < 0.55) { d.say('Zu schnell! Die Mine geht hoch!'); mineHoch(s.mi) } else { s.n++; s.t = 0; d.ton('punch', 4); if (s.n >= 4) entschaerft(s.mi) } return true }
    const mi = nahMine(); if (mi) { schraub = { mi, n: 0, t: 0 }; d.say('Ganz ruhig! Löse vier Schrauben, aber nicht zu schnell hintereinander.'); return true }
    const tr = nahTruhe(); if (tr >= 0) { const t = truh[tr]; t.auf = 0.01; t.t = 420; d.ton('open', 0); d.say('Ein Schatz! Goldmünzen aus einem alten Wrack.'); d.heil(); d.lohn('Schatztruhe'); return true }
    { const o = orte(); if (o) { o.tu(); return true } }
    if (bordOrt('fregatte', -1.9, 14.4, FB.y)) { if (!job && !start('patrouille')) return true; if (job) { job.ph = 1; job.t = 0; wp = 0; fregHp = 100 } d.say('Kapitän: „Leinen los! Übernimm das Geschütz am Pult rechts neben dem Steuer.“'); return true }
    if (bordOrt('fregatte', 2.8, 15, FB.y)) { gPlatz = { s: 2.8, f: 15, y: FB.y }; d.setFuss({ h: S.fregatte.h }); setModus('geschuetz'); d.say('Geschütz bereit! Ziel mit der Maus oder dem Finger, F oder FEUER schießt.'); return true }
    if (bordOrt('fregatte', 0.6, 15.4, FB.y)) { setModus('ruder'); d.say('Du steuerst die Fregatte! W/S Fahrt, A/D Ruder, C Außenansicht, X verlässt das Ruder.'); return true }
    if (bordOrt('fregatte', 0, 31.6) || bordOrt('fregatte', 2.9, 34) || bordOrt('fregatte', -2.9, 34)) { gPlatz = { s: 0, f: 31.6, y: D }; d.setFuss({ h: S.fregatte.h }); setModus('geschuetz'); d.say('Geschütz bereit! Ziel mit der Maus oder dem Finger, F oder FEUER schießt.'); return true }
    if (bordOrt('forschung', 0, -8.2)) { if (!job && !start('forschung')) return true; if (job) { job.ph = 1; job.t = 0 } d.say('Dr. Meer: „Wir fahren zu den heißen Quellen in 35 Metern Tiefe. Halt dich fest!“'); return true }
    if (nahU() || nachU()) { crew.rein(); return true }
    if (nahWacht()) { if (job) abbruch('Auftrag abgebrochen.'); else start(MEER_JOBS[naechster++ % MEER_JOBS.length].k); return true }
    return false
  }

  /* ---- Waffen ---- */
  const schiess = (i: number): boolean => { if (rohre[i] > 0 || boot.y > SEA_Y - 1.35) return false; rohre[i] = 6; const m = bau.torpedo(), w = vomSchiff(S.uboot, i ? 1.3 : -1.3, 34); root.add(m); torpedos.push({ m, x: w.x, y: boot.y, z: w.z, h: boot.h, t: 0, scharf: 0.4 }); d.ton('rocket', 12); return true }
  /** F am Steuer */
  const torpedo = () => { const i = rohre.findIndex((t) => t <= 0); if (i < 0) { d.say('Beide Rohre sind leer. Sie werden gerade geladen.'); return } if (boot.y > SEA_Y - 1.35) { if (tief0 < 1) { d.say('Zum Schießen etwas abtauchen (R).'); tief0 = 2 } return } if (crew.chef()) schiess(i); else { d.crewSenden({ k: 'uk', a: 'feuer', i }); rohre[i] = 6; d.ton('rocket', 12) } }
  const granate = () => { ladung = 0.7; kick = 0.6
    // Zielpunkt unter dem Fadenkreuz (Kamera steht etwas über dem Rohr); Boote dicht am Fadenkreuz werden mit Vorhalt getroffen
    const o = augeG, w = vomSchiff(S.fregatte, 0, 35.6), v = 150; let t = gP < -0.012 ? Math.min(420, (o.y - SEA_Y) / Math.sin(-gP)) : 420, zx = o.x + Math.sin(gH) * Math.cos(gP) * t, zy = o.y + Math.sin(gP) * t, zz = o.z + Math.cos(gH) * Math.cos(gP) * t, bw = 0.075
    for (const q of [...feinde.filter((f) => !f.sinkt).map((f) => ({ x: f.q.x, z: f.q.z, vx: Math.sin(f.q.h) * f.q.v, vz: Math.cos(f.q.h) * f.q.v })), ...minen.filter((n) => !n.weg).map((n) => ({ x: n.x, z: n.z, vx: 0, vz: 0 }))]) { const dx = q.x - o.x, dz = q.z - o.z, e = Math.hypot(dx, dz); if (e > 420) continue; const da = Math.abs(wrap(Math.atan2(dx, dz) - gH)), dp = Math.abs(Math.atan2(SEA_Y + 1.2 - o.y, e) - gP), g = da + dp * 0.4; if (da < 0.06 + 3 / e && dp < 0.11 && g < bw + 3 / e) { bw = g; t = e; zx = q.x + (q.vx * e) / v; zy = SEA_Y + 1; zz = q.z + (q.vz * e) / v } }
    const mx = w.x + Math.sin(gH) * 5, mz = w.z + Math.cos(gH) * 5, my = D + 2.4, L = Math.hypot(zx - mx, zz - mz), a = Math.atan2(zx - mx, zz - mz), p = Math.atan2(zy - my + (4.9 * L * L) / (v * v), L), m = new THREE.Mesh(kugelG, kugelM), x = mx, z = mz, y = my; root.add(m); granaten.push({ m, x, y, z, vx: Math.sin(a) * Math.cos(p) * v, vy: Math.sin(p) * v, vz: Math.cos(a) * Math.cos(p) * v, t: 0 }); boom.sparks(x, y, z, Math.sin(a) * 12, 2, Math.cos(a) * 12, 10); boom.smoke(x, y, z, 1.5, 0.9); d.ton('heavy', 0) }
  const einschlag = (x: number, y: number, z: number, r: number) => { let n = 0; for (const f of feinde) if (!f.sinkt && (rumpfStoss(f.q, x, z, r * 0.4) || Math.hypot(f.q.x - x, f.q.z - z) < r)) { treffer(f, 2); n++ } for (const m of [...minen]) if (!m.weg && Math.hypot(m.x - x, m.z - z) < r) { mineHoch(m); n++ } if (!n && y < 1) { spritz.hit(x, SEA_Y, z, 3); spritz.hit(x + 0.7, SEA_Y, z - 0.5, 2.4) } return n }

  const tickFeinde = (dt: number, sec: number) => {
    const p = d.ich(), aufU = crew.an() && crew.chef(), freg1 = job?.k === 'patrouille' && job.ph > 0
    for (const f of [...feinde]) {
      const q = f.q
      if (f.fern && !f.sinkt) { const k = Math.min(1, dt * 3); q.x += ((f.zx ?? q.x) - q.x) * k; q.z += ((f.zz ?? q.z) - q.z) * k; q.h += wrap((f.zh ?? q.h) - q.h) * k; f.m.visible = true; f.m.position.set(q.x, SEA_Y + Math.sin(sec * 1.6 + f.dir) * 0.12, q.z); f.m.rotation.set(0, q.h, 0); continue }
      if (f.sinkt) { f.sinkt += dt; const k = f.sinkt, gr = f.art === 'frachter'; f.m.visible = true; q.v *= Math.exp(-dt); q.x += Math.sin(q.h) * q.v * dt; q.z += Math.cos(q.h) * q.v * dt; f.m.position.set(q.x, SEA_Y - glatt((k - 1.5) / (gr ? 11 : 5)) * (gr ? 17 : 7), q.z); f.m.rotation.set(-glatt(k / (gr ? 8 : 3)) * (gr ? 0.42 : 0.9), q.h, f.dir * glatt(k / 6) * 0.4, 'YXZ'); if (k < (gr ? 8 : 3)) { boom.burn(q.x, 1.5, q.z, gr ? 2.2 : 1, dt); if (Math.random() < dt * 6) spritz.hit(q.x + (Math.random() - 0.5) * 8, SEA_Y, q.z + (Math.random() - 0.5) * 8, 0.8) } if (k > (gr ? 14 : 7)) { root.remove(f.m); if (f.boje) root.remove(f.boje); feinde.splice(feinde.indexOf(f), 1) } continue }
      if (f.art === 'schmuggler') {
        // getaucht unterwegs; ein Jet im Tiefflug ortet es, dann muss es auftauchen
        const e = Math.hypot(p.x - q.x, p.z - q.z), tief = p.fliegt && p.y < ORT_H; if (!f.auf) { f.ort = tief && e < ORT_R ? f.ort + dt : Math.max(0, f.ort - dt * 0.1); if (f.ort > 0.7) { f.auf = 0.01; d.ton('alarm', 0); d.say('Ortung! Das U-Boot muss auftauchen. Versenk es mit MG (Q) oder Rakete (F)!') } } else f.auf = Math.min(1, f.auf + dt / 3.5)
        const w = Math.sin(sec * 0.07 + f.dir * 3 + feinde.indexOf(f) * 2) * 0.5, H = f.heim, aus = Math.hypot(q.x - H.x, q.z - H.z) > 110; q.h += aus ? kl(wrap(Math.atan2(H.x - q.x, H.z - q.z) - q.h), -0.35 * dt, 0.35 * dt) : w * 0.12 * dt; q.v += ((f.auf ? 2.2 : 3.2) - q.v) * Math.min(1, dt); q.x += Math.sin(q.h) * q.v * dt; q.z += Math.cos(q.h) * q.v * dt; f.m.visible = true; f.m.position.set(q.x, SEA_Y - (1 - glatt(f.auf)) * 3.1 + Math.sin(sec * 1.4) * 0.1 * f.auf, q.z); f.m.rotation.set((1 - f.auf) * -0.2, q.h, Math.sin(sec) * 0.04, 'YXZ'); { const b = f.boje!; b.visible = true; b.position.set(q.x, SEA_Y, q.z); b.scale.setScalar(kl(e / 260, 1, 4)); b.children[0].rotation.y = sec * 1.5; (b.userData.m as T.MeshBasicMaterial).color.setHex(f.auf ? 0xff3b2a : 0xffc21a) } if (!f.auf && Math.random() < dt * 5) spritz.hit(q.x - Math.sin(q.h) * 9, SEA_Y, q.z - Math.cos(q.h) * 9, 0.9); if (f.auf > 0 && f.auf < 1 && Math.random() < dt * 18) spritz.hit(q.x + (Math.random() - 0.5) * 6, SEA_Y, q.z + (Math.random() - 0.5) * 12, 1.4); continue
      }
      let dreh: number, max: number
      if (f.art === 'frachter') { // hin und her auf der Schmuggelroute
        const lo = -420, hi = 420, zr = f.ziel ? lo : hi; if (Math.abs(q.z - zr) < 40) f.ziel = f.ziel ? 0 : 1; const w = Math.atan2(Math.sin(f.dir) * 0.15, (f.ziel ? lo : hi) - q.z > 0 ? 1 : -1); dreh = kl(wrap(w - q.h) * 2, -1, 1); max = 6.5
        if (aufU) { const e = Math.hypot(boot.x - q.x, boot.z - q.z); f.bombe -= dt; if (e < 75 && f.bombe <= 0) { f.bombe = 5.5; for (let i = 0; i < 2; i++) { const m = new THREE.Mesh(fassG, fassM), a = Math.random() * 6; root.add(m); bomben.push({ m, x: boot.x + Math.sin(boot.h) * boot.v * 2.5 + Math.cos(a) * 13, y: SEA_Y, z: boot.z + Math.cos(boot.h) * boot.v * 2.5 + Math.sin(a) * 13, tief: boot.y + (Math.random() - 0.5) * 3 }) } d.say('Wasserbomben! Tauch tiefer und weich aus!') } }
      } else {
        // Schnellboot: kreist um sein Ziel und schießt; ohne Ziel fährt es Streife
        const z = freg1 ? { x: S.fregatte.x, z: S.fregatte.z, r: 125, f: true } : (p.boot || (aufU && boot.y > SEA_Y - 2.5)) && Math.hypot(p.x - q.x, p.z - q.z) < 260 ? { x: p.x, z: p.z, r: 32, f: false } : null
        const c = z ?? { x: 1130 + Math.sin(sec * 0.03 + f.dir) * 130, z: 40 + Math.cos(sec * 0.024) * 160, r: 45, f: false }, dx = q.x - c.x, dz = q.z - c.z, e = Math.hypot(dx, dz) || 1, a = Math.atan2(dx, dz), soll = a + f.dir * (Math.PI / 2 + kl((c.r - e) / c.r, -1.2, 1) * -1.1); let w = soll
        for (const o of feinde) if (o !== f && !o.sinkt) { const ox = q.x - o.q.x, oz = q.z - o.q.z, oe = Math.hypot(ox, oz); if (oe < 17) w += kl(wrap(Math.atan2(ox, oz) - w), -1, 1) * (1 - oe / 17) } dreh = kl(wrap(w - q.h) * 1.8, -1, 1); max = z ? (z.f && e > 240 ? 15 : 12) : 10
        f.schuss -= dt; if (z && e < (z.f ? 165 : 130) && f.schuss <= 0) { f.schuss = 0.35 + Math.random() * 1.5; const hit = Math.random() < (z.f ? 0.6 : 0.28), o = hit ? 0 : 5, tx = z.x + (Math.random() - 0.5) * (z.f ? 40 : 2 + o), tz = z.z + (Math.random() - 0.5) * (z.f ? 12 : 2 + o); d.spur(q.x, 2, q.z, tx, z.f ? 4 : 0.8, tz); if (hit) { if (z.f) fTreffer(0.6); else if (p.boot) d.bootTreffer(4); else if (aufU) uTreffer(2) } }
      }
      const v = q.v + kl(max * (f.art === 'frachter' ? 1 : 1 - Math.abs(dreh) * 0.25) - q.v, -5 * dt, 3.5 * dt), h = q.h + dreh * (f.art === 'frachter' ? 0.16 : 1.05) * dt; Object.assign(q, { v, h, x: q.x + Math.sin(h) * v * dt, z: q.z + Math.cos(h) * v * dt }); const st = bootStoss(q.x, q.z, 3); if (st) { q.x += st.nx * st.depth; q.z += st.nz * st.depth } if (q.x < 870) q.x = 870
      const w = Math.sin(sec * 1.6 + f.dir * 2 + q.x * 0.05); f.m.position.set(q.x, SEA_Y + (f.art === 'frachter' ? w * 0.12 : 0.15 + w * 0.16 + kl(v / 17) * 0.25), q.z); f.m.rotation.set(-(f.art === 'frachter' ? 0.004 * w : kl(v / 17) * 0.09 + w * 0.02), h, dreh * (f.art === 'frachter' ? -0.02 : 0.2) * -1 + w * 0.02, 'YXZ'); if (f.art !== 'frachter' && Math.random() < dt * 24) spritz.spray(q.x - Math.sin(h) * 5, SEA_Y + 0.1, q.z - Math.cos(h) * 5, -Math.sin(h) * 5, 2.2, -Math.cos(h) * 5, 2)
    }
    for (const b of [...bomben]) { b.y -= 4.6 * dt; b.m.position.set(b.x, b.y, b.z); b.m.rotation.x += dt; if (Math.random() < dt * 12) spritz.bubbles(b.x, b.y, b.z, 1, SEA_Y); if (b.y < b.tief || b.y < SEA_Y + waterBed(b.x, b.z) + 0.5) { root.remove(b.m); bomben.splice(bomben.indexOf(b), 1); boom.fire(b.x, b.y, b.z, 1.6, b.y - 3); spritz.bubbles(b.x, b.y, b.z, 22, SEA_Y); spritz.hit(b.x, SEA_Y, b.z, 3); d.ton('bigboom', 40); const e = Math.hypot(b.x - boot.x, b.y - boot.y, b.z - boot.z); if (aufU && e < 17) uTreffer(22 * (1 - e / 20)) } }
  }
  const tickWaffen = (dt: number) => {
    rohre = rohre.map((t) => Math.max(0, t - dt)); ladung = Math.max(0, ladung - dt)
    for (const t of [...torpedos]) {
      t.t += dt; t.scharf -= dt; let zi: Feind | null = null, bd = 260; for (const f of feinde) if (!f.sinkt) { const a = Math.abs(wrap(Math.atan2(f.q.x - t.x, f.q.z - t.z) - t.h)), e = Math.hypot(f.q.x - t.x, f.q.z - t.z); if (a < 0.5 && e < bd) { bd = e; zi = f } }
      if (zi) { const vor = bd / 34, a = Math.atan2(zi.q.x + Math.sin(zi.q.h) * zi.q.v * vor - t.x, zi.q.z + Math.cos(zi.q.h) * zi.q.v * vor - t.z); t.h += kl(wrap(a - t.h), -0.35 * dt, 0.35 * dt) } const wy = SEA_Y - 2.2; t.y += kl(wy - t.y, -5 * dt, 5 * dt); t.x += Math.sin(t.h) * 34 * dt; t.z += Math.cos(t.h) * 34 * dt; t.m.position.set(t.x, t.y, t.z); t.m.rotation.set(0, t.h, t.t * 3, 'YXZ'); if (Math.random() < dt * 40) spritz.bubbles(t.x - Math.sin(t.h) * 2.6, t.y, t.z - Math.cos(t.h) * 2.6, 1, SEA_Y)
      let aus = t.t > 16 || !inSea(t.x, t.z), bumm = false; if (t.y < SEA_Y + waterBed(t.x, t.z) + 0.3) { aus = true; bumm = true }
      if (t.scharf <= 0) { for (const f of feinde) if (!f.sinkt && rumpfStoss(f.q, t.x, t.z, 1)) { treffer(f, f.art === 'frachter' ? 1 : 9); aus = bumm = true; break } for (const m of [...minen]) if (!m.weg && Math.hypot(m.x - t.x, m.z - t.z) < 2.6) { mineHoch(m); aus = true } if (bootStoss(t.x, t.z, 0.2) && !rumpfStoss(S.uboot, t.x, t.z, 1)) aus = bumm = true }
      if (bumm) { spritz.hit(t.x, SEA_Y, t.z, 3); boom.fire(t.x, SEA_Y, t.z, 1.8, SEA_Y); d.ton('bigboom', Math.hypot(t.x - boot.x, t.z - boot.z)) } if (aus) { root.remove(t.m); torpedos.splice(torpedos.indexOf(t), 1) }
    }
    for (const g of [...granaten]) { g.t += dt; g.vy -= 9.8 * dt; let aus = g.t > 7; for (let k = 0; k < 4 && !aus; k++) { g.x += (g.vx * dt) / 4; g.y += (g.vy * dt) / 4; g.z += (g.vz * dt) / 4; const f = feinde.find((o) => !o.sinkt && o.auf > 0.5 && g.y < (o.art === 'frachter' ? 9 : 3.4) && rumpfStoss(o.q, g.x, g.z, 1.2)); if (f || g.y < SEA_Y || minen.some((m) => !m.weg && Math.hypot(m.x - g.x, m.z - g.z) < 2.4 && g.y < 1.4)) { einschlag(g.x, g.y, g.z, 7); boom.fire(g.x, Math.max(0, g.y), g.z, 1.3, SEA_Y); d.ton('bigboom', 90); aus = true } } g.m.position.set(g.x, g.y, g.z); if (aus) { root.remove(g.m); granaten.splice(granaten.indexOf(g), 1) } }
  }

  const fahreMit = (k: 'fregatte' | 'forschung', neu: Lage) => { const q = S[k], an = anBord(k), p = an ? d.ich() : null, o = p ? insSchiff(q, p.x, p.z) : null, dh = neu.h - q.h; Object.assign(q, neu); if (p && o) { const w = vomSchiff(q, o.s, o.f); d.setFuss({ x: w.x, z: w.z, ...(modus === 'geschuetz' ? {} : { h: p.h + dh }) }) } }
  const kurs = (k: 'fregatte' | 'forschung', z: Punkt, v: number, dt: number): number => { const q = S[k], e = Math.hypot(z.x - q.x, z.z - q.z), a = wrap(Math.atan2(z.x - q.x, z.z - q.z) - q.h), max = 13; fahreMit(k, schiffSchritt(q, { gas: v / max, dreh: kl(a * 3, -1, 1) * (k === 'forschung' ? 1.7 : 1.25) }, max, dt)); return e }
  const tickSchiffe = (dt: number, sec: number) => {
    const p = d.ich(), F = S.fregatte, R = S.forschung
    if (modus === 'ruder') { const e = d.eingabe(), alt = { ...F }, n = schiffSchritt(F, { gas: e.gas > 0 ? 1 : e.gas < 0 ? -0.35 : 0, dreh: e.dreh * 1.3 }, 14, dt), bug = vomSchiff(n, 0, 55 * Math.sign(n.v || 1)); if (!inSea(bug.x, bug.z, 4) || !inSea(n.x, n.z, 10) ) { fahreMit('fregatte', { ...alt, v: alt.v * -0.2 }) } else fahreMit('fregatte', n); }
    else if (job?.k === 'patrouille' && job.ph === 1) {
      const kampf = feinde.some((f) => !f.sinkt) || minen.some((m) => m.extra && !m.weg), z = PATROUILLE[wp]
      if (!z) { d.blende(); if (modus) setModus(''); schiffHeim('fregatte', anBord('fregatte')); fertig('Zurück im Hafen! Der Kapitän salutiert.') }
      else if (((e) => e < 45 || (e < 170 && Math.cos(Math.atan2(z.x - F.x, z.z - F.z) - F.h) < 0.35))(kurs('fregatte', z, kampf ? 4.5 : 13, dt)) && !(kampf && welle)) { wp++; if (wp === 2 || wp === 6) { welle++; const n = wp === 2 ? 3 : 4; for (let i = 0; i < n; i++) { const w = vomSchiff(F, (i % 2 ? 1 : -1) * (70 + i * 45), 520 + i * 45); feind('schnellboot', w.x, w.z, F.h + Math.PI, i) } d.ton('alarm', 0); d.say(modus === 'geschuetz' ? 'Banditenboote voraus! Feuer frei!' : 'Banditenboote am Horizont! Ab ans Geschütz!') } if (wp === 4) { welle++; for (let i = 0; i < 4; i++) { const w = vomSchiff(F, (i - 1.5) * 15, 270 + (i % 2) * 30), m = bau.mine(); root.add(m); minen.push({ m, x: w.x, z: w.z, y: SEA_Y - 0.1, weg: 0, extra: true, ph: i }) } d.ton('alarm', 0); d.say('Minen voraus! Schieß sie ab, bevor wir sie erreichen!') } if (wp === 8) d.say('Alles sicher. Wir laufen wieder in den Hafen ein.') }
    } else if (Math.abs(F.v) > 0.02 || !amLiegeplatz('fregatte')) { fahreMit('fregatte', schiffSchritt(F, { gas: 0, dreh: 0 }, 14, dt)); if (!amLiegeplatz('fregatte') && Math.hypot(p.x - F.x, p.z - F.z) > 320) schiffHeim('fregatte', false) }
    if (job?.k === 'forschung' && job.ph === 1) { const z = { x: RAUCHER.x - 24, z: RAUCHER.z + 26 }, e = Math.hypot(z.x - R.x, z.z - R.z); kurs('forschung', z, e < 90 ? Math.max(0, (e - 12) / 7) : 13, dt); if (e < 18) { R.v = 0; job.ph = 2; job.t = 0; kranZiel = 1; rovDa = true; d.say('Der Kran hebt den Tauchroboter ins Wasser …'); setModus('rov') } }
    else if (job?.k === 'forschung' && job.ph === 5) { const e = kurs('forschung', { x: 1030, z: -690 }, 13, dt); if (e < 40 || job.t > 60) { d.blende(); schiffHeim('forschung', anBord('forschung')); fertig('Alle Proben sind im Labor. Dr. Meer hat eine neue Art entdeckt!') } }
    else if (!job && !amLiegeplatz('forschung') && Math.hypot(p.x - R.x, p.z - R.z) > 260) schiffHeim('forschung', false)
    for (const [q, m, k, L, l] of [[F, freg, kFreg, 118, 90], [R, forsch, kFor, 62, 55], [S.traeger, trg, kTrg, 300, 190]] as const) { const v = Math.abs(q.v); m.position.set(q.x, SEA_Y, q.z); m.rotation.set(0, q.h, 0); setzKiel(k, q.x, q.z, q.h, q.v, L, l); if (v > 4 && Math.random() < dt * v * 1.4) { const b = vomSchiff(q, (Math.random() < 0.5 ? 1 : -1) * 1.5, L / 2 - 6); spritz.spray(b.x, SEA_Y + 0.4, b.z, (Math.random() - 0.5) * 6, 3, (Math.random() - 0.5) * 6, 3) } }
    ;(freg.userData.radar as G).rotation.y = sec * 1.6
    for (const [m, k, s, f] of [[kap, 'fregatte', -2.6, 14.2], [doc, 'forschung', 1.1, -7.4]] as const) { const w = vomSchiff(S[k], s, f), a = anBord(k) ? Math.atan2(p.x - w.x, p.z - w.z) : S[k].h; m.position.set(w.x, k === 'fregatte' ? FB.y + 0.06 : PLAN[k].deck, w.z); m.rotation.y += wrap(a - m.rotation.y) * Math.min(1, dt * 4); d.pose(m, 0, 0) } d.pose(wacht, 0, 0); d.pose(lehrer, 0, 0); d.pose(kom, 0, 0)
    { const w = vomSchiff(S.traeger, -27.4, 0.4); kom.position.set(w.x, TB.y + 0.06, w.z); kom.rotation.y = S.traeger.h + Math.PI / 2 + 0.5; (trg.userData.radar as G).rotation.y = sec * 1.2; (trg.userData.lift as G).position.y = LIFT.y + 0.9
      const l = vomSchiff(S.traeger, 40, -51), e = Math.hypot(p.x - l.x, p.z - l.z); if (p.y < 4 && e < 70 && !aufLift(p.x, p.z)) LIFT.ziel = LIFT.unten; if (LIFT.y !== LIFT.ziel) { const v = 4.2 * dt; LIFT.y += kl(LIFT.ziel - LIFT.y, -v, v) } }
    const tu = freg.userData.turm as G, ro = freg.userData.rohr as G; if (modus !== 'geschuetz') { gH += wrap(F.h - gH) * Math.min(1, dt); gP *= 1 - Math.min(1, dt) } tu.rotation.y = wrap(gH - F.h); ro.rotation.x = -gP; ro.position.z = 1 - Math.max(0, ladung - 0.75) * 3
  }
  /** Kran und Tauchroboter */
  const tickRov = (dt: number, sec: number) => {
    const R = S.forschung, a = forsch.userData.rahmen as G
    kran += kl(kranZiel - kran, -dt / 9, dt / 9); const u = kran, heb = glatt(u / 0.25), raus1 = glatt((u - 0.2) / 0.35), ab = glatt((u - 0.55) / 0.45)
    a.rotation.x = -(0.05 + raus1 * 0.95) + 0.35 * (1 - raus1); const f = -23.5 - raus1 * 14.5, y = DF + 0.75 + heb * 4.4 - raus1 * 0.6 - ab * (DF + 5.1 + 2.2), w = vomSchiff(R, 0, f)
    if (job?.k === 'forschung' && job.ph === 4 && job.t < 3) { const u2 = glatt(job.t / 3); rovM.position.set(rov.x + (w.x - rov.x) * u2, rov.y + (y - rov.y) * u2, rov.z + (w.z - rov.z) * u2); if (job.t > 2.9) kranZiel = 0 }
    else if (!rovDa || kran < 1 || job?.ph === 4) { if (job?.ph === 4) kranZiel = 0; rovM.position.set(w.x, y, w.z); rovM.rotation.set(Math.sin(sec * 1.4) * 0.05 * heb * (1 - ab), R.h + Math.PI * raus1, Math.sin(sec * 1.1) * 0.06 * heb * (1 - ab), 'YXZ'); if (kranZiel === 1 && u > 0.78 && u < 0.8 && Math.random() < 0.6) spritz.hit(w.x, SEA_Y, w.z, 1.4) }
    if (job?.k === 'forschung' && job.ph === 2 && kran >= 1) { job.ph = 3; job.t = 0; strom = 360; rov = { x: w.x, y, z: w.z, h: R.h + Math.PI, p: 0, r: 0, v: 0, vy: 0, w: 0 }; d.say('Jetzt steuerst du! W/S vor und zurück, A/D drehen, E hoch, R runter, G greifen.') }
    if (job?.k === 'forschung' && job.ph === 4 && kran <= 0) { job.ph = 5; job.t = 0; rovDa = false; setModus(''); d.say('Der Roboter ist an Bord. Ab nach Hause!') }
    if (job?.k === 'forschung' && job.ph === 3) {
      strom -= dt; const e = d.eingabe(); if (strom <= 0) { abbruch('Der Akku ist leer. Der Roboter wurde eingeholt.'); return }
      if (greif) { greif += dt / 2.6; const i = PROBEN.findIndex((q, k) => probM[k].visible && Math.hypot(q.x - rov.x, q.z - rov.z) < 5); if (greif >= 1) { greif = 0; if (i >= 0) { probM[i].visible = false; job.n++; d.ton('pick', 0); spritz.bubbles(rov.x, rov.y, rov.z, 8, SEA_Y); d.say(job.n >= PROBEN.length ? 'Alle Proben gesammelt! Zurück unter den Kran am Heck.' : `${PROBEN[i].name} geborgen. ${job.n} von ${PROBEN.length}.`) } } }
      const s = tauchSchritt(rov, greif ? { gas: 0, dreh: 0, tief: 0 } : e, ROV_SPEC, dt, { grund: (x, z) => SEA_Y + waterBed(x, z), spiegel: SEA_Y, stoss: (x, z) => (rov.y > SEA_Y - 4.6 ? rumpfStoss(R, x, z, 1) : null), wasser: (x, z) => inSea(x, z) }); rov = s.q; const wx = vomSchiff(R, 0, -38), dx = rov.x - wx.x, dz = rov.z - wx.z, l = Math.hypot(dx, dz); if (l > 160) { rov.x = wx.x + (dx / l) * 160; rov.z = wx.z + (dz / l) * 160; if (Math.floor(sec) % 5 === 0) d.say('Das Kabel ist straff, weiter geht es nicht.') }
      // beim Greifen rückt der Roboter so an die Probe heran, dass der Arm sie genau erreicht
      if (greif && greif < 0.48) { const i = PROBEN.findIndex((q, k) => probM[k].visible && Math.hypot(q.x - rov.x, q.z - rov.z) < 5); if (i >= 0) { const q = PROBEN[i], a = Math.atan2(q.x - rov.x, q.z - rov.z) - 0.21, k = 1 - Math.exp(-dt * 4), sh = Math.sin(rov.h), ch = Math.cos(rov.h); rov = { ...rov, v: 0, vy: 0, w: 0, h: rov.h + wrap(a - rov.h) * k, x: rov.x + (q.x - ch * 0.5 - sh * 2.25 - rov.x) * k, z: rov.z + (q.z + sh * 0.5 - ch * 2.25 - rov.z) * k, y: rov.y + (SEA_Y + waterBed(q.x, q.z) + 1.15 - rov.y) * k } } }
      rovM.position.set(rov.x, rov.y, rov.z); rovM.rotation.set(-rov.p, rov.h, rov.r, 'YXZ'); if (Math.random() < dt * (2 + Math.abs(rov.v) * 2)) spritz.bubbles(rov.x, rov.y + 0.6, rov.z, 1, SEA_Y)
    }
    if (rovDa || Math.hypot(d.ich().x - rovM.position.x, d.ich().z - rovM.position.z) < 60) {
      const f = job?.k === 'forschung' && job.ph === 3, bl = d.blick(); rovMod.tick({ v: f ? rov.v : 0, dreh: f ? rov.w : 0, steig: f ? rov.vy : 0, greif: Math.min(1, greif), yaw: f ? bl.orbit : 0, pitch: f ? bl.pitch : 0, proben: job?.k === 'forschung' ? job.n : 0, tief: rovM.position.y < SEA_Y - 1.5, dt, sec })
      // die Probe hängt im Greifer, bis sie im Korb liegt
      if (haelt(greif)) { const i = PROBEN.findIndex((q, k) => probM[k].visible && Math.hypot(q.x - rov.x, q.z - rov.z) < 5); if (i >= 0) { rovMod.hand(handP); probM[i].position.copy(handP); probM[i].scale.setScalar(0.45) } }
    }
    const sp = vomSchiff(R, 0, -28 - Math.sin(-a.rotation.x) * 6), hy = DF + Math.cos(a.rotation.x) * 6, A = new THREE.Vector3(sp.x, hy, sp.z), B = rovM.position.clone(); B.y += 0.75; const L = A.distanceTo(B); seil.visible = heb > 0.02 || rovDa; seil.position.copy(A).add(B).multiplyScalar(0.5); seil.scale.set(1, L, 1); seil.quaternion.setFromUnitVectors(new THREE.Vector3(0, 1, 0), A.sub(B).normalize())
  }
  let feuerWar = false
  const tickUboot = (dt: number, sec: number) => {
    tief0 = Math.max(0, tief0 - dt)
    crew.tick(dt, sec)
    if (modus === 'uboot') { const f = d.eingabe().feuer; if (f && !feuerWar) torpedo(); feuerWar = f } else if (modus === 'ausguck') { const f = d.eingabe().feuer; if (f && !feuerWar) crew.ausguckFeuer(boot.h + d.blick().orbit); feuerWar = f }
    if (crew.an() && crew.chef() && !crew.sinkt()) {
      const e = crew.steuer(dt), sp = crew.tempo() > 1 ? { ...UBOOT_SPEC, max: UBOOT_SPEC.max * crew.tempo(), acc: UBOOT_SPEC.acc * 1.6 } : UBOOT_SPEC, s = tauchSchritt(boot, e, sp, dt, { grund: (x, z) => SEA_Y + waterBed(x, z), spiegel: SEA_Y, stoss: (x, z) => { for (const o of [0, 26, -26]) { const X = x + Math.sin(boot.h) * o, Z = z + Math.cos(boot.h) * o; const st = bootStoss2(X, Z); if (st) return st } return null }, wasser: (x, z) => inSea(x, z) }); boot = s.q; setzU(); if (s.hit > 6) uTreffer(Math.min(20, s.hit * 1.2))
      if (boot.y > SEA_Y - 5) for (const m of minen) if (!m.weg && rumpfStoss(S.uboot, m.x, m.z, 0.9)) mineHoch(m)
    }
    if (Math.abs(boot.v) > 2 && Math.random() < dt * 10) { const w = vomSchiff(S.uboot, 0, -34); spritz.bubbles(w.x, boot.y, w.z, 1, SEA_Y) }
    if (!crew.an() && !crew.belegt() && !amLiegeplatz('uboot')) { boot = { ...boot, v: boot.v * Math.exp(-dt), y: Math.min(SEA_Y - 1.2, boot.y + dt * 2) }; setzU(); const p = d.ich(); if (!crew.wrack() && Math.hypot(p.x - boot.x, p.z - boot.z) > 220) ubootHeim() }
    sub.position.set(boot.x, boot.y, boot.z); sub.rotation.set(-boot.p, boot.h, boot.r, 'YXZ'); (sub.userData.schraube as G).rotation.z = sec * (0.4 + boot.v); setzKiel(kSub, boot.x, boot.z, boot.h, boot.y > SEA_Y - 3.5 ? boot.v : 0, 66, 60)
    // Schießen am Geschütz: Blickrichtung der Figur
    if (modus === 'geschuetz') { const e = d.eingabe(), p = d.ich(); if (e.dreh) d.setFuss({ h: p.h + e.dreh * dt * 1.1 }); if (e.gas) d.neige(e.gas * dt * 0.5); const a = kl(wrap(p.h - S.fregatte.h), -2.35, 2.35); gH += wrap(S.fregatte.h + a - gH) * Math.min(1, dt * 7); gP += (kl(d.blick().pitch - 0.02, -0.34, 0.6) - gP) * Math.min(1, dt * 7); const w = vomSchiff(S.fregatte, gPlatz.s, gPlatz.f); d.setFuss({ x: w.x, y: gPlatz.y, z: w.z, sw: false }); if (e.feuer && ladung <= 0) granate() }
    if (modus === 'ruder') { const w = vomSchiff(S.fregatte, 0.3, 15.4); d.setFuss({ x: w.x, y: FB.y, z: w.z, h: S.fregatte.h, sw: false }) }
  }
  const bootStoss2 = (x: number, z: number) => { const s = bootStoss(x, z, 3.9); if (!s) return null; const eig = rumpfStoss(S.uboot, x, z, 3.9); return eig && eig.nx === s.nx && eig.nz === s.nz ? null : boot.y < SEA_Y - 8 ? null : s }

  const tick = (dt: number, sec: number) => {
    const p = d.ich(), da = p.x > 560 && p.z > -1500 && p.z < 1700; root.visible = da || modus === 'frachter' || p.x > 560; fr.tick(dt, sec); st.tick(dt, sec)
    brueckenSchritt(dt, p.x < 900 ? d.boote() : [], d.belegt)
    if (!p.ok && modus) { setModus(''); if (job) abbruch('Der Auftrag auf See ist abgebrochen.') }
    if (job) job.t += dt; kick = Math.max(0, kick - dt * 2.5); if (schraub) { schraub.t += dt; const m = schraub.mi; if (Math.hypot(p.x - m.x, p.z - m.z) > 4.5) schraub = null }
    if (!da && !job) return
    tickSchiffe(dt, sec); tickUboot(dt, sec); tickRov(dt, sec); tickFeinde(dt, sec); tickWaffen(dt)
    for (const m of [...minen]) { if (m.weg) { m.weg -= dt; if (m.extra) { root.remove(m.m); minen.splice(minen.indexOf(m), 1) } else if (m.weg <= 0) { m.weg = 0; m.m.visible = true } continue } if (m.extra) { const e = Math.hypot(S.fregatte.x - m.x, S.fregatte.z - m.z); if (e > 150) { m.x += ((S.fregatte.x - m.x) / e) * 7 * dt; m.z += ((S.fregatte.z - m.z) / e) * 7 * dt } } m.m.position.set(m.x + Math.sin(sec * 0.5 + m.ph) * 0.25, m.y + Math.sin(sec * 1.1 + m.ph) * 0.13, m.z); m.m.rotation.set(Math.sin(sec * 0.8 + m.ph) * 0.12, m.ph + sec * 0.05, Math.cos(sec * 0.7 + m.ph) * 0.12); if (p.boot && Math.hypot(p.x - m.x, p.z - m.z) < 3.1) mineHoch(m); else if (Math.abs(S.fregatte.v) > 0.5 && rumpfStoss(S.fregatte, m.x, m.z, 0.8)) mineHoch(m) }
    truh.forEach((t) => { if (t.auf) { t.auf = Math.min(1, t.auf + dt * 1.4); t.t -= dt; if (t.t <= 0) { t.auf = 0; t.t = 0 } } t.dk.rotation.x = -t.auf * 1.7; t.h.visible = !t.auf || t.t > 412 })
    goldM.forEach((m, i) => { if (goldW[i] > 0) { goldW[i] -= dt; if (goldW[i] <= 0) m.visible = true } }); if (ausr && !p.ok) { ausr = false; tragen = 0 }
    const z = ziel3(); pfeil.visible = strahl2.visible = !!z && modus !== 'geschuetz'; if (z) { { const o = modus === 'rov' ? rov : p, e = Math.hypot(z.x - o.x, z.z - o.z); if (e < 9) { pfeil.visible = false; if (modus === 'rov') strahl2.visible = false } } const uw = z.y < SEA_Y; strahl2.position.set(z.x, z.y + (uw ? 0.6 : 1.4), z.z); const br = Math.max(uw ? 0.5 : 1, Math.min(5, ((o) => Math.hypot(z.x - o.x, z.z - o.z))(modus === 'rov' ? rov : modus === 'uboot' ? boot : p) * 0.014)); strahl2.scale.set(br, uw ? SEA_Y + 3 - z.y : 34, br); (strahl2.material as T.MeshBasicMaterial).opacity = 0.5 + Math.sin(sec * 3) * 0.12;  pfeil.position.set(z.x, z.y + Math.sin(sec * 3.5) * 0.4, z.z); pfeil.rotation.y = sec * 2 }
    if (job?.k === 'patrouille' && job.ph === 1 && !anBord('fregatte') && modus !== 'geschuetz') { if (job.t > 6 && Math.hypot(p.x - S.fregatte.x, p.z - S.fregatte.z) > 180) { schiffHeim('fregatte', false); abbruch('Mann über Bord! Die Patrouille ist abgebrochen.') } }
  }
  const nah = <Q extends Punkt>(l: Q[]): Q | null => { const p = d.ich(); return l.reduce<Q | null>((a, b) => (!a || Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a), null) }
  const ziel = (): Punkt | null => {
    const j = job; if (!j) return st.ziel() ?? fr.ziel()
    if (j.k === 'uboot') return crew.an() ? crew.naechstes() : { x: LIEGE.uboot.x - 7, z: LIEGE.uboot.z }
    if (j.k === 'patrouille') return anBord('fregatte') ? (j.ph === 0 ? vomSchiff(S.fregatte, -1.9, 14.4) : modus === 'geschuetz' ? nah(feinde.filter((f) => !f.sinkt).map((f) => f.q)) : vomSchiff(S.fregatte, 2.8, 15)) : { x: TREPPEN[0].x0 - 1, z: -632 }
    if (j.k === 'forschung') { if (j.ph === 3) { if (j.n >= PROBEN.length) return vomSchiff(S.forschung, 0, -38); return PROBEN.filter((_, i) => probM[i].visible).reduce<Punkt | null>((a, b) => (!a || Math.hypot(b.x - rov.x, b.z - rov.z) < Math.hypot(a.x - rov.x, a.z - rov.z) ? b : a), null) } return j.ph ? null : anBord('forschung') ? vomSchiff(S.forschung, 0, -8.2) : { x: TREPPEN[1].x0 - 1, z: -687 } }
    if (j.k === 'gold') { if (!ausr || j.n >= 5) return TAUCHSHOP; return nah(GOLD.filter((_, i) => goldW[i] <= 0)) }
    if (j.k === 'drogen') { if (!d.ich().fliegt) return Math.hypot(d.ich().x - S.traeger.x, d.ich().z - S.traeger.z) < 170 && d.ich().y > 10 ? vomSchiff(S.traeger, -21, -58) : vomSchiff(S.traeger, 40, -51); return nah(feinde.filter((f) => !f.sinkt).map((f) => f.q)) }
    if (j.k === 'minen') return nah(minen.filter((m) => !m.weg)); return nah(feinde.filter((f) => !f.sinkt).map((f) => f.q))
  }
  const ziel3 = (): { x: number; y: number; z: number } | null => { const z = ziel(); if (!z || !job) return null; const y = job.k === 'gold' ? (z === TAUCHSHOP ? 3.4 : SEA_Y + waterBed(z.x, z.z) + 3.2) : job.k === 'drogen' ? (deckTop(z.x, z.z, 18) > 10 ? 22 : 14) : job.k === 'patrouille' && anBord('fregatte') ? FB.y + 2.5 : job.k === 'forschung' && job.ph === 3 ? (job.n >= PROBEN.length ? SEA_Y - 1 : SEA_Y + waterBed(z.x, z.z) + 3.4) : (job.k === 'forschung' || job.k === 'patrouille') && job.ph === 0 && deckTop(z.x, z.z, 6) > 1 ? deckTop(z.x, z.z, 6) + 3.2 : modus === 'uboot' || modus === 'geschuetz' || job.k === 'banditen' ? 15 : job.k === 'minen' ? 4 : 3.4; return { x: z.x, y, z: z.z } }
  const ui = (): EinsatzUi | null => {
    { const u = crew.ui(); if (u) return u }
    const j = job; if (!j && st.im()) return st.ui(); if (!j && fr.im()) return fr.ui(); if (!j) return null
    const Sch = (l: Array<[string, boolean]>) => { const n = l.findIndex(([, ok]) => !ok); return l.map(([t, ok], k) => ({ t, ok, jetzt: k === n })) }, b = { titel: info(j.k).titel, frage: false, rest: 0 }
    if (j.k === 'uboot') return { ...b, funk: 'Das U-Boot liegt am Ponton der Landungsbrücken.', schritte: Sch([['Steig ins U-Boot', j.n > 0], [`Versenk die Frachter (${j.n}/3)`, false]]), stand: Math.round((j.n / 3) * 100) }
    if (j.k === 'patrouille') return { ...b, funk: j.ph ? `Fregatte ${Math.max(0, Math.ceil(fregHp))} %` : 'Die Treppe steht am großen Pier.', schritte: Sch([['Geh an Bord der Fregatte', j.ph > 0 || anBord('fregatte')], ['Geh die Treppe hoch zum Kapitän auf der Brücke', j.ph > 0], ['Beschütz das Schiff mit dem Geschütz', false]]), stand: Math.round((wp / PATROUILLE.length) * 100) }
    if (j.k === 'forschung') return { ...b, funk: j.ph === 3 ? `Tiefe ${Math.round(SEA_Y - rov.y)} m · Akku ${Math.max(0, Math.round((strom / 360) * 100))} %` : j.ph === 1 ? 'Unterwegs zu den heißen Quellen …' : j.ph === 2 ? 'Der Roboter wird abgesetzt …' : '', schritte: Sch([['Geh an Bord der „Meeresstern“', j.ph > 0 || anBord('forschung')], ['Sprich mit Dr. Meer', j.ph > 0], [`Sammle Proben (${j.n}/${PROBEN.length})`, j.n >= PROBEN.length], ['Bring den Roboter zurück ans Heck', j.ph > 3]]), stand: Math.round((j.n / PROBEN.length) * 100) }
    if (j.k === 'gold') return { ...b, funk: ausr ? `Du trägst ${tragen} Goldbarren.` : 'Das Tauchzentrum ist in der Bootshalle im Militärhafen.', schritte: Sch([['Leih dir die Taucherausrüstung', ausr], [`Birg fünf Goldbarren (${Math.min(5, j.n)}/5)`, j.n >= 5], ['Bring das Gold ins Tauchzentrum', false]]), stand: Math.min(5, j.n) * 20 }
    if (j.k === 'drogen') { const p = d.ich(), v = nah(feinde.filter((f) => !f.sinkt && !f.auf).map((f) => f.q)), e = v ? Math.hypot(v.x - p.x, v.z - p.z) : 9999, st = Math.max(0, Math.min(8, Math.ceil((1 - e / 900) * 8))); return { ...b, funk: p.fliegt ? (p.y > ORT_H ? `Zu hoch für die Ortung! Flieg tiefer als ${ORT_H} m.` : v ? `Ortung ${'▮'.repeat(st)}${'▯'.repeat(8 - st)}` : 'Alle U-Boote sind geortet.') : 'Der Träger liegt weit draußen. Fahr mit einem Boot zum Außenaufzug.', schritte: Sch([['Fahr mit dem Boot zum Flugzeugträger', p.fliegt || p.y > 10 || j.n > 0], ['Starte mit einem Jet', p.fliegt || j.n > 0], [`Orte und versenk die U-Boote (${j.n}/3)`, false]]), stand: Math.round((j.n / 3) * 100) } }
    if (j.k === 'minen') return { ...b, funk: 'Halte Abstand! Schieß aus der Ferne oder tauch zum Entschärfen hin.', schritte: Sch([[`Schalte Minen aus (${j.n}/5)`, false]]), stand: j.n * 20 }
    return { ...b, funk: 'Boote liegen am kleinen Pier.', schritte: Sch([[`Versenk die Schnellboote (${j.n}/4)`, false]]), stand: j.n * 25 }
  }
  /** Ziele für Schusswaffen */
  const ziele = (): Array<{ x: number; y: number; z: number; r: number; hit: () => void }> => [...fr.ziele(), ...feinde.filter((f) => !f.sinkt && f.auf > 0.5).map((f) => ({ x: f.q.x, y: 1.2, z: f.q.z, r: f.art === 'frachter' ? 9 : f.art === 'schmuggler' ? 6 : 3, hit: () => treffer(f, f.art === 'frachter' ? 0.02 : 0.3) })), ...minen.filter((m) => !m.weg).map((m) => ({ x: m.x, y: m.y + 0.2, z: m.z, r: 1.1, hit: () => mineHoch(m) }))]
  /** Kamera im U-Boot, am Roboter, Geschütz und Ruder. false = normale Kamera */
  const kamera = (cam: T.PerspectiveCamera): boolean => {
    if (!modus) return false; if (modus === 'frachter') { fr.kamera(cam, d.blick()); return true } if (modus === 'stille') { st.kamera(cam); return true } const b = d.blick(), sh = (Math.random() - 0.5) * kick * 0.5; cam.up.set(0, 1, 0)
    const hinter = (x: number, y: number, z: number, h: number, L: number, hoch: number, pitch: number) => { const a = h + b.orbit, c = Math.cos(pitch), px = x - Math.sin(a) * L * c, pz = z - Math.cos(a) * L * c; let py = y + hoch - Math.sin(pitch) * L; const gr = inWater(px, pz) ? SEA_Y + waterBed(px, pz) + 0.8 : 0.8; if (py < gr) py = gr; cam.position.set(px, py + sh, pz); cam.lookAt(x + Math.sin(a) * L * 0.4, y + hoch * 0.35 + Math.sin(pitch) * L * 0.4, z + Math.cos(a) * L * 0.4) }
    if (modus === 'insel') { const f = crew.floss(); if (!f) return false; hinter(f.x, SEA_Y + 0.8, f.z, f.h + 2.2 + Math.min(1.2, f.t * 0.1), 11, 3.6, b.pitch); cam.fov = 62; return true }
    if (modus === 'uboot' || modus === 'ausguck') { if ((b.ego || modus === 'ausguck') && boot.y > SEA_Y - 5.5) { const w = vomSchiff(S.uboot, 0, 7), a = boot.h + b.orbit; const py = Math.max(SEA_Y + 2, boot.y + 12.4); cam.position.set(w.x, py + sh, w.z); cam.lookAt(w.x + Math.sin(a) * 50, py + Math.sin(b.pitch - 0.03) * 50, w.z + Math.cos(a) * 50); cam.fov = 38 } else if (b.ego) { const w = vomSchiff(S.uboot, 0, 36), a = boot.h + b.orbit; cam.position.set(w.x, boot.y + 1 + sh, w.z); cam.lookAt(w.x + Math.sin(a) * 30, boot.y + 1 + Math.sin(b.pitch + boot.p) * 30, w.z + Math.cos(a) * 30); cam.fov = 70 } else { const ob = boot.y > SEA_Y - 3.2; hinter(boot.x, ob ? SEA_Y + 2 : Math.min(boot.y, SEA_Y - 5.5), boot.z, boot.h, ob ? 62 : 50, ob ? 13 : 5, b.pitch); if (!ob && cam.position.y > SEA_Y - 0.8) cam.position.y = SEA_Y - 0.8; cam.fov = 62 } }
    else if (modus === 'rov') { const q = job?.ph === 3 ? rov : { x: rovM.position.x, y: rovM.position.y, z: rovM.position.z, h: S.forschung.h + 0.9 }; if (job?.ph === 3 && b.ego) { cam.position.set(q.x + Math.sin(q.h) * 1.2, q.y + 0.1, q.z + Math.cos(q.h) * 1.2); const a = q.h + b.orbit; cam.lookAt(q.x + Math.sin(a) * 20, q.y + Math.sin(b.pitch - 0.12) * 20, q.z + Math.cos(a) * 20); cam.fov = 74 } else { hinter(q.x, q.y, q.z, q.h, job?.ph === 3 ? (job.t < 5 ? 3.4 : 6.2) : 13, job?.ph === 3 ? 1.9 : 3, b.pitch); cam.fov = 64
      // Greifen: Die Kamera schwenkt nach vorn zur Seite, damit man den Arm arbeiten sieht
      if (greif) { const u = glatt(Math.min(1, greif / 0.16)) * glatt(Math.min(1, (1 - greif) / 0.08)), a = q.h + 0.95 - greif * 0.35, bx = q.x + Math.sin(a) * 4.1, bz = q.z + Math.cos(a) * 4.1, w = cam.position.clone().lerp(new THREE.Vector3(bx, Math.max(q.y + 0.75, SEA_Y + waterBed(bx, bz) + 0.7), bz), u); cam.position.copy(w); cam.lookAt(q.x + Math.sin(q.h) * 1.3 * u, q.y + (1 - u) * 0.6 - 0.25 * u, q.z + Math.cos(q.h) * 1.3 * u); cam.fov = 64 - 16 * u } } }
    else if (modus === 'geschuetz') { const w = vomSchiff(S.fregatte, 0, 34.6), c = Math.cos(gP); cam.position.set(w.x - Math.sin(gH) * 6.2 * c + Math.cos(gH) * 1.3, D + 5.4 - Math.sin(gP) * 3 + sh, w.z - Math.cos(gH) * 6.2 * c - Math.sin(gH) * 1.3); augeG.copy(cam.position); cam.lookAt(augeG.x + Math.sin(gH) * 160 * c, augeG.y + Math.sin(gP) * 160, augeG.z + Math.cos(gH) * 160 * c); cam.fov = 58 }
    else if (!b.ego) { const w = vomSchiff(S.fregatte, -0.6, 13.6), a = S.fregatte.h + b.orbit; cam.position.set(w.x, FB.y + 1.95 + sh * 0.3, w.z); cam.lookAt(w.x + Math.sin(a) * 40, FB.y + 1.95 + Math.sin(b.pitch - 0.05) * 40, w.z + Math.cos(a) * 40); cam.fov = 68 }
    else { hinter(S.fregatte.x, D + 6, S.fregatte.z, S.fregatte.h, 92, 24, b.pitch); cam.fov = 60 }
    return true
  }
  return { navVon: () => (modus === 'rov' && job?.ph === 3 ? { x: rov.x, z: rov.z, h: rov.h + d.blick().orbit } : undefined), tauchzeug: () => ausr, tick, ui, ziel, ziele, hinweis, taste, kamera, raus, starte: start, im: () => !!job || fr.im() || st.im(), stille: st, job: () => job?.k ?? '', fracht: fr, modus: () => modus, lenkt: () => modus !== '', anBord: () => anBord('fregatte') || anBord('forschung'), druck: (x: number, y: number, z: number, r: number) => { if (y < 6) einschlag(x, 2, z, r) }, sicht: () => (modus === 'uboot' || modus === 'ausguck' ? 120 : modus === 'stille' ? 105 : modus === 'rov' ? 46 : 0),
    netz: (): [number, number] | undefined => undefined, crew, ubootModell: () => bau.mach('uboot'), stop: () => { if (job) abbruch('Auftrag abgebrochen.'); else if (st.im()) st.stop(); else if (fr.im()) fr.stop() }, stand: () => ({ boot, rov, kran, wp, fregHp, bootHp, feinde: feinde.map((f) => ({ x: f.q.x, z: f.q.z, s: f.sinkt, a: f.art })), minen: minen.filter((m) => !m.weg).length, fracht: fr.stand(), br: BRUECKEN.map((b) => b.auf), job }), dispose: () => { crew.dispose(); fr.dispose(); st.dispose(); aufraeumen(); scene.remove(root); Object.assign(S.fregatte, LIEGE.fregatte); Object.assign(S.uboot, LIEGE.uboot); Object.assign(S.forschung, LIEGE.forschung); LIFT.y = LIFT.ziel = LIFT.unten } }
}
