import type * as T from 'three'
import type { Boom } from './boom'
import { AIRPORT } from './airport'
import { CITY, HOSPITAL } from './city'
import type { Kante } from './einsatz'
import type { EinsatzUi } from './einsatzSys'
import { SHIPS } from './port'
type THREE = typeof import('three')
type G = T.Group
/** Sonderaufträge für Feuerwehr (Großbrand im Hafen, Eingeklemmt) und Rettungsdienst (Spenderherz, Busunfall). Wie die der Polizei: über die App „Dienst“ oder die Auftragsliste, nur auf dem eigenen Gerät. */
export type RetterJob = 'grossbrand' | 'spreizer' | 'organ' | 'busunfall' | 'flugzeug'
export const RETTER_JOBS: ReadonlyArray<{ k: RetterJob; d: 'f' | 'm'; titel: string; text: string }> = [
  { k: 'grossbrand', d: 'f', titel: 'Großbrand im Hafen', text: 'Im Containerhafen brennt es! Lösch alle Brände, bevor das Feuer das ganze Lager frisst.' },
  { k: 'spreizer', d: 'f', titel: 'Eingeklemmt', text: 'Nach einem Unfall kommt der Fahrer nicht aus dem Auto. Hol den Rettungsspreizer und befrei ihn, bevor der Motor Feuer fängt.' },
  { k: 'flugzeug', d: 'f', titel: 'Flugzeug löschen', text: 'Ein Passagierflugzeug kommt mit brennendem Triebwerk zur Notlandung! Fahr mit dem Löschzug an die Landebahn.' },
  { k: 'organ', d: 'm', titel: 'Das Spenderherz', text: 'Hol die Kühlbox mit dem Herz ab und bring sie schnell und ohne Rempler ins Krankenhaus.' },
  { k: 'busunfall', d: 'm', titel: 'Busunfall', text: 'Vier Verletzte! Hilf zuerst denen, die es am schlimmsten erwischt hat, und bring den Schwerverletzten in die Klinik.' },
]
export interface RetterDeps {
  THREE: THREE; scene: T.Scene; boom: Boom; kanten: Kante[]
  ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; kind: string; v: number; ok: boolean }
  auto: (kind: string, color: string, wrack: boolean) => G; opfer: (n: number) => G; arzt: () => G; mann: () => G; trage: () => G; flieger: () => G; pose: (m: G, ph: number, sp: number) => void; blau: (m: G, ms: number) => void
  /** Dienstfahrzeug für den Spieler neben ihn stellen */ stelle: (kind: 'firetruck' | 'ambulance') => void
  /** abgestellte Dienstfahrzeuge */ geparkt: (kind: 'firetruck' | 'ambulance') => Array<{ x: number; z: number; h: number }>
  dienst: () => string; spiel: (k: 'puls' | 'op', ok: (q: number) => void) => void; boden: (x: number, z: number) => number
  say: (t: string) => void; ton: (k: 'alarm' | 'pick' | 'open' | 'punch' | 'jam' | 'bigboom', d: number) => void; lohn: (d: 'f' | 'm') => void; fertig: (k: RetterJob) => void; funken: (x: number, y: number, z: number, n: number) => void; hurt: (n: number) => void; knall: (x: number, y: number, z: number, s: number) => void
}
export interface Brandherd { x: number; y: number; z: number; hp: number; ab: number }
/** Brände am Containerblock des mittleren Schiffs: drei gleich, die anderen greifen später über */
export const hafenBraende = (): Brandherd[] => { const z = SHIPS.find((s) => s.id === 'mitte')!.z; return [[-62, 1.2, 0], [-44, 3.6, 0], [-26, 1.2, 0], [-53, 6, 45], [-35, 5.6, 80], [-17, 3.4, 115], [-70, 3.8, 150]].map(([dz, y, ab]) => ({ x: 781.2, y, z: z + dz, hp: 100, ab })) }
/** Notlandung: von Westen auf die Landebahn. Ort zur Zeit t (s), Höhe über der Bahn */
export const FLUG = { x0: -700, auf: 505, halt: 770, v: 78, bein: 3.9 }
export function flugOrt(t: number): { x: number; y: number; nase: number; v: number } {
  const F = FLUG, t1 = (F.auf - F.x0) / F.v, a = (F.v * F.v) / (2 * (F.halt - F.auf))
  if (t < t1) { const x = F.x0 + F.v * t, w = F.auf - x; return { x, y: w < 120 ? (0.085 * w * w) / 240 : 0.085 * (w - 60), nase: 0.09 * kl(1 - w / 500), v: F.v } }
  const s = Math.min(t - t1, F.v / a), v = F.v - a * s; return { x: F.auf + F.v * s - (a * s * s) / 2, y: 0, nase: 0.09 * kl(1 - s / 1.6), v: Math.max(0, v) }
}
/** Brände am Flugzeug, bezogen auf seine Mitte (w = nach vorn, u = nach links) */
const FLUG_HERDE = [{ u: -6, y: -1.9, w: 1.6, ab: 0 }, { u: -3.4, y: -1.5, w: -0.6, ab: 0 }, { u: 6, y: -1.9, w: 1.6, ab: 24 }, { u: 0, y: -1.7, w: -9, ab: 48 }, { u: -11, y: -0.9, w: -1.4, ab: 75 }] as const
export const flugBraende = (x = FLUG.halt, z = AIRPORT.runway.z, boden = 0): Brandherd[] => FLUG_HERDE.map((q) => ({ x: x + q.w, y: boden + FLUG.bein + q.y, z: z - q.u, hp: 100, ab: q.ab }))
export const FLUG_ZEIT = 210, GAESTE = 7
export const BRAND_ZEIT = 270, MOTOR_BRENNT = 165, HERZ_TEMPO = 13.5
/** Zeit (s), die ein Verletzter noch hat; Reihenfolge = Schwere */
export const VERLETZTE = [{ zeit: 105, stufe: 'rot' }, { zeit: 150, stufe: 'gelb' }, { zeit: 175, stufe: 'gelb' }, { zeit: 260, stufe: 'gruen' }] as const
const FARBE = { rot: 0xff3b30, gelb: 0xfacc15, gruen: 0x34d399 } as const
export function ortAn(edges: readonly Kante[], p: { x: number; z: number }, min: number, max: number, rnd = Math.random): { x: number; z: number; h: number; k: Kante } | null {
  const P = CITY.pitch, l = edges.map((k) => ({ k, x: k.i * P + (k.ns ? 0 : P / 2), z: k.j * P + (k.ns ? P / 2 : 0), h: k.ns ? 0 : Math.PI / 2 })).filter((q) => { const e = Math.hypot(q.x - p.x, q.z - p.z); return e > min && e < max }); return l[Math.floor(rnd() * l.length)] ?? null
}
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export function makeRetter(d: RetterDeps) {
  const { THREE, scene, boom } = d, root = new THREE.Group(); root.name = 'Sonderaufträge Retter'; scene.add(root)
  let job: { k: RetterJob; ph: number; t: number; n: number; x: number; z: number; h: number; q: number; zeit: number; kante: Kante | null } | null = null
  let flieger: G | null = null, rutsche: G | null = null, gaeste: Array<{ m: G; x: number; z: number; ab: number; da: boolean }> = [], ueber = false
  let herde: Brandherd[] = [], autos: Array<{ m: G; x: number; z: number; h: number; kind: string }> = [], leute: Array<{ m: G; x: number; z: number; h: number; zeit: number; ok: boolean; stufe: 'rot' | 'gelb' | 'gruen'; punkt: T.Mesh }> = [], figur: G | null = null, arzt: G | null = null, trage: G | null = null, arbeit = 0, wen = -1, vAlt = 0, stossT = 0, sah = 0
  const mk = (geo: T.BufferGeometry, c: number, x = 0, y = 0, z = 0) => { const m = new THREE.Mesh(geo, new THREE.MeshStandardMaterial({ color: c, roughness: 0.5, metalness: 0.2 })); m.position.set(x, y, z); m.castShadow = true; return m }
  // Rettungsspreizer und Kühlbox, die man vor sich trägt
  const spreizer = new THREE.Group(); { spreizer.add(mk(new THREE.CylinderGeometry(0.07, 0.07, 0.5, 14).rotateX(Math.PI / 2), 0xd62f1f), mk(new THREE.BoxGeometry(0.2, 0.16, 0.2), 0x22262b, 0, 0, -0.3)); for (const s of [-1, 1]) { const a = mk(new THREE.BoxGeometry(0.06, 0.07, 0.42), 0xc9ced3, s * 0.07, 0, 0.44); a.rotation.y = s * 0.16; spreizer.add(a) } spreizer.add(mk(new THREE.TorusGeometry(0.12, 0.018, 8, 18), 0x22262b, 0, 0.12, 0)) }
  const box = new THREE.Group(); { box.add(mk(new THREE.BoxGeometry(0.52, 0.36, 0.36), 0xf3f6f8), mk(new THREE.BoxGeometry(0.56, 0.08, 0.4), 0xd62f1f, 0, 0.21, 0), mk(new THREE.BoxGeometry(0.2, 0.06, 0.01), 0xd62f1f, 0, 0, 0.185), mk(new THREE.BoxGeometry(0.06, 0.2, 0.01), 0xd62f1f, 0, 0, 0.186), mk(new THREE.TorusGeometry(0.14, 0.015, 8, 18, Math.PI), 0x22262b, 0, 0.25, 0)) }
  for (const g of [spreizer, box]) { g.visible = false; g.userData.neu = true; root.add(g) }
  const pfeil = new THREE.Mesh(new THREE.ConeGeometry(0.4, 0.9, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); pfeil.visible = false; pfeil.userData.neu = true; root.add(pfeil)
  const kh = { x: (HOSPITAL.lot.x0 + HOSPITAL.lot.x1) / 2, z: HOSPITAL.lot.z1 - 12 }
  const add = (m: G, x: number, z: number, h: number): G => { m.position.set(x, d.boden(x, z), z); m.rotation.y = h; m.userData.neu = true; root.add(m); return m }
  const liegt = (m: G, x: number, z: number, h: number, y: number) => { m.position.set(x + Math.sin(h) * 0.85, y, z + Math.cos(h) * 0.85); m.rotation.set(-Math.PI / 2, h, 0, 'YXZ') }
  const wagen = (kind: string, color: string, x: number, z: number, h: number, wrack = false) => { autos.push({ m: add(d.auto(kind, color, wrack), x, z, h), x, z, h, kind }) }
  const weg = () => { for (const a of autos) root.remove(a.m); for (const l of leute) root.remove(l.m, l.punkt); for (const q of gaeste) root.remove(q.m); for (const m of [figur, arzt, trage, flieger, rutsche]) if (m) root.remove(m); flieger = rutsche = null; gaeste = []; autos = []; leute = []; herde = []; figur = arzt = trage = null; spreizer.visible = box.visible = pfeil.visible = false }
  const stop = (t = 'Auftrag abgebrochen.') => { if (!job) return; job = null; weg(); if (t) d.say(t) }
  const schaffe = (t: string) => { const j = job!, i = RETTER_JOBS.find((q) => q.k === j.k)!; job = null; d.ton('pick', 0); d.say(t); d.lohn(i.d); d.fertig(j.k); window.setTimeout(() => { if (!job) weg() }, 9000) }
  const start = (k: RetterJob): boolean => {
    if (job) { d.say('Du hast schon einen Auftrag.'); return false } const p = d.ich(); if (!p.ok) { d.say('Das geht gerade nicht.'); return false }
    weg(); const i = RETTER_JOBS.find((q) => q.k === k)!, o = k === 'grossbrand' ? { x: 787, z: -44, h: 0, k: null } : k === 'flugzeug' ? { x: 712, z: 1958, h: 0, k: null } : ortAn(d.kanten, k === 'organ' ? HOSPITAL.station : p, k === 'organ' ? 480 : 230, k === 'organ' ? 900 : 560) ?? ortAn(d.kanten, p, 100, 900); if (!o) return false
    job = { k, ph: 0, t: 0, n: 0, x: o.x, z: o.z, h: o.h, q: 100, zeit: 0, kante: k === 'organ' ? null : o.k }; arbeit = 0; wen = -1; vAlt = p.v; const at = (u: number, v: number) => ({ x: o.x + Math.sin(o.h) * u + Math.cos(o.h) * v, z: o.z + Math.cos(o.h) * u - Math.sin(o.h) * v })
    if (k === 'grossbrand') herde = hafenBraende()
    if (k === 'flugzeug') { ueber = false; wagen('ambulance', '#f8fafc', 822, 1954, -Math.PI / 2); arzt = add(d.arzt(), 816, 1951.4, -Math.PI / 2) }
    if (k === 'spreizer') { const a = at(0, 1.6), b = at(4.4, -1.4); wagen('limousine', '#334155', a.x, a.z, o.h + 0.4, true); wagen('pickup', '#b45309', b.x, b.z, o.h + 2.6, true); figur = d.opfer(11); figur.userData.neu = true; root.add(figur); const c = at(-20, 2.4); wagen('ambulance', '#f8fafc', c.x, c.z, o.h); arzt = add(d.arzt(), at(-14, 3).x, at(-14, 3).z, o.h) }
    if (k === 'organ') { const a = at(0, 8.4), b = at(3.6, 9.6); wagen('ambulance', '#f8fafc', a.x, a.z, o.h); arzt = add(d.arzt(), b.x, b.z, o.h - Math.PI / 2); job.x = b.x; job.z = b.z }
    if (k === 'busunfall') { const a = at(0, 0.6), b = at(8.4, -1.8); wagen('bus', '#eab308', a.x, a.z, o.h + 0.35, true); wagen('kombi', '#1d4ed8', b.x, b.z, o.h + 2, true); VERLETZTE.forEach((v, n) => { const q = at(-7 + n * 4.6, 6.6 + (n % 2) * 1.6), m = d.opfer(20 + n * 7), punkt = new THREE.Mesh(new THREE.OctahedronGeometry(0.24), new THREE.MeshBasicMaterial({ color: FARBE[v.stufe] })); m.userData.neu = punkt.userData.neu = true; root.add(m, punkt); leute.push({ m, ...q, h: n * 1.7, zeit: v.zeit, ok: false, stufe: v.stufe, punkt }) }) }
    if (!d.geparkt(i.d === 'f' ? 'firetruck' : 'ambulance').some((q) => Math.hypot(q.x - p.x, q.z - p.z) < 70) && p.kind !== (i.d === 'f' ? 'firetruck' : 'ambulance')) d.stelle(i.d === 'f' ? 'firetruck' : 'ambulance')
    d.ton('alarm', 0); d.say(`${i.text} Dein Wagen steht bereit.`); return true
  }
  /** Ausgang vorn rechts, von dem die Notrutsche zum Vorfeld hin abgeht (Schwelle 3,1 m hoch) */
  const TUER = { x: FLUG.halt + 13.6, z: AIRPORT.runway.z + 2, y: 3.1, weit: 4.6 }
  const rutscheBau = (): G => {
    const g = new THREE.Group(), l = Math.hypot(TUER.y, TUER.weit), a = Math.atan2(TUER.y, TUER.weit), teil = (geo: T.BufferGeometry, c: number, x: number, y: number) => { const m = mk(geo, c, x, y, l / 2); i.add(m) }, i = new THREE.Group()
    teil(new THREE.BoxGeometry(1.5, 0.14, l), 0xf2b91c, 0, 0); for (const s of [-1, 1]) teil(new THREE.CapsuleGeometry(0.2, l - 0.2, 6, 14).rotateX(Math.PI / 2), 0xe8a30c, s * 0.78, 0.14)
    i.position.y = TUER.y; i.rotation.x = a; g.add(i); return g
  }
  const brennend = () => (job ? herde.filter((h) => job!.zeit >= h.ab && h.hp > 0) : [])
  const nahAuto = (kind: 'firetruck' | 'ambulance', r = 6.5) => { const p = d.ich(); return d.geparkt(kind).some((q) => Math.hypot(q.x - Math.sin(q.h) * 3.4 - p.x, q.z - Math.cos(q.h) * 3.4 - p.z) < r) }
  /** Verletzter, bei dem man gerade steht */
  const nahWer = () => { const p = d.ich(); return leute.findIndex((l) => !l.ok && Math.hypot(l.x - p.x, l.z - p.z) < 2.4) }
  const hinweis = (): string | null => {
    const j = job, p = d.ich(); if (!j || !p.fuss || arbeit > 0) return null
    if (j.k === 'spreizer') { if (j.ph === 1 && nahAuto('firetruck')) return 'Rettungsspreizer nehmen (G)'; const a = autos[0], e = a ? Math.hypot(a.x - p.x, a.z - p.z) : 99; if (j.ph === 2 && e < 3.6) return `Tür aufspreizen ${j.n + 1}/3 (G)`; if (j.ph === 3 && e < 3.6) return 'Fahrer herausziehen (G)' }
    if (j.k === 'flugzeug' && (j.ph === 3 || j.ph === 5) && Math.hypot(TUER.x - p.x, TUER.z + 5 - p.z) < 4.2) return j.ph === 3 ? 'Notrutsche öffnen (G)' : 'Piloten herausholen (G)'
    if (j.k === 'organ' && j.ph === 0 && Math.hypot(j.x - p.x, j.z - p.z) < 3) return 'Kühlbox nehmen (G)'
    if (j.k === 'busunfall') { if (j.ph === 1 && nahWer() >= 0) return 'Verletzten versorgen (G)'; if (j.ph === 2 && Math.hypot(leute[0].x - p.x, leute[0].z - p.z) < 2.6) return 'Auf die Trage legen (G)'; if (j.ph === 3 && nahAuto('ambulance', 4)) return 'Patient einladen (G)' }
    return null
  }
  const taste = (): boolean => {
    const w = hinweis(), j = job; if (!w || !j) return false
    if (j.k === 'spreizer') { if (j.ph === 1) { j.ph = 2; spreizer.visible = true; d.ton('open', 0); d.say('Jetzt zur Fahrertür! Setz den Spreizer dreimal an und bleib dabei stehen.') } else if (j.ph === 2) { arbeit = 0.01; d.ton('jam', 0) } else { j.ph = 4; spreizer.visible = false; d.ton('open', 0); d.say('Er ist frei! Trag ihn zum Notarzt, schnell weg vom Auto!') } }
    else if (j.k === 'flugzeug') {
      if (j.ph === 5) { arbeit = 0.01; d.ton('open', 0); d.say('Du kletterst zum Cockpit. Bleib an der Rutsche!') }
      else {
        j.ph = 4; j.n = 0; sah = j.t; d.ton('bigboom', 60); d.say('Die Rutsche bläst sich auf. Alle raus hier!'); rutsche = rutscheBau(); rutsche.position.set(TUER.x, d.boden(TUER.x, TUER.z), TUER.z); rutsche.userData.neu = true; root.add(rutsche)
        for (let i = 0; i < GAESTE; i++) { const m = d.opfer(31 + i * 5); m.userData.neu = true; m.visible = false; root.add(m); gaeste.push({ m, x: TUER.x, z: TUER.z, ab: 1.6 + i * 1.25, da: false }) }
      }
    }
    else if (j.k === 'organ') { j.ph = 1; box.visible = true; j.zeit = Math.hypot(j.x - kh.x, j.z - kh.z) * 1.35 / HERZ_TEMPO + 25; j.n = j.zeit; d.ton('pick', 0); d.say(`Vorsichtig! Du hast ${Math.round(j.zeit)} Sekunden. Rempler schaden dem Herz.`) }
    else if (j.ph === 1) { wen = nahWer(); if (leute[wen].stufe === 'rot') { const n = wen; wen = -1; d.spiel('puls', (q) => { if (job !== j || leute[n]?.ok) return; if (q > 0.35) heil(n); else { leute[n].zeit = Math.max(12, leute[n].zeit - 20); d.say('Der Puls ist noch schwach. Versuch es gleich noch einmal!') } }) } else { arbeit = 0.01; d.ton('open', 0) } }
    else if (j.ph === 2) { j.ph = 3; trage = d.trage(); trage.userData.neu = true; root.add(trage); d.say('Schieb die Trage hinten an deinen Krankenwagen.') } else { j.ph = 4; if (trage) trage.visible = false; leute[0].m.visible = false; d.ton('open', 0); d.say('Blaulicht an und ab ins Krankenhaus!') }
    return true
  }
  const heil = (n: number) => { const l = leute[n]; l.ok = true; l.punkt.visible = false; job!.n++; d.ton('pick', 0); if (job!.n >= leute.length) { job!.ph = 2; d.say('Alle sind versorgt! Der Schwerverletzte muss in die Klinik. Leg ihn auf die Trage.') } else d.say(`Verbunden! Noch ${leute.length - job!.n}.`) }
  /** Wasserstrahl des Spielers: Punkt des getroffenen Brandes oder null (dann rechnet der normale Einsatz) */
  const wasser = (ax: number, ay: number, az: number, dx: number, dy: number, dz: number, reach: number, power: number, grob: boolean): { x: number; y: number; z: number } | null => {
    if (job?.k !== 'grossbrand' && !(job?.k === 'flugzeug' && job.ph === 2)) return null; let b: Brandherd | null = null, ba = grob ? 0.55 : 0.2
    for (const h of brennend()) { const px = h.x - ax, py = h.y - ay, pz = h.z - az, l = Math.hypot(px, py, pz); if (l > reach + 6) continue; const a = grob ? Math.abs(Math.atan2(px * dz - pz * dx, px * dx + pz * dz)) : Math.acos(kl((px * dx + py * dy + pz * dz) / l, -1, 1)) - 1.2 / l; if (a < ba) { ba = a; b = h } }
    if (!b) return null; const vor = b.hp; b.hp = Math.max(0, b.hp - power * 0.8); if (vor > 0 && b.hp <= 0) { boom.smoke(b.x, b.y, b.z, 3, 1); d.ton('pick', 0); const r = herde.filter((h) => h.hp > 0).length; d.say(r ? `Gelöscht! Noch ${r} ${r === 1 ? 'Brand' : 'Brände'}.` : 'Das letzte Feuer ist aus!') } return b
  }
  /** Auf den Armen tragen */
  const trag = (m: G, p: { x: number; y: number; z: number; h: number }) => { m.position.set(p.x + Math.sin(p.h) * 0.45 - Math.cos(p.h) * 0.85, p.y + 1.02, p.z + Math.cos(p.h) * 0.45 + Math.sin(p.h) * 0.85); m.rotation.set(-Math.PI / 2, p.h - Math.PI / 2, 0, 'YXZ') }
  const tick = (dt: number, ms: number) => {
    const j = job; if (!j) return; const p = d.ich(), i = RETTER_JOBS.find((q) => q.k === j.k)!; j.t += dt
    if (!p.ok) { stop('Der Auftrag ist abgebrochen.'); return } if (d.dienst() !== i.d) { stop(); return }
    for (const a of autos) if (a.kind === 'ambulance') d.blau(a.m, ms)
    const e = Math.hypot(j.x - p.x, j.z - p.z), vor = (g: T.Object3D, y: number, w = 0.62) => { g.position.set(p.x + Math.sin(p.h) * w, p.y + y, p.z + Math.cos(p.h) * w); g.rotation.set(0, p.h, 0) }
    pfeil.visible = false; const zeig = (x: number, y: number, z: number) => { pfeil.visible = true; pfeil.position.set(x, y + Math.sin(ms / 260) * 0.2, z); pfeil.rotation.y = ms / 500 }
    if (j.k === 'flugzeug') {
      const y0 = d.boden(FLUG.halt, AIRPORT.runway.z), Z = AIRPORT.runway.z, feuer = (x: number, y: number, z: number, k: number) => { boom.burn(x, y - 0.3, z + Math.sign(z - Z) * 0.7, 1.3 + k * 1.6, dt * (1.4 + k)); if (Math.random() < dt * (2 + 3 * k)) boom.smoke(x - 1.2, y + 3.4, z, 1.2 + k * 1.2, 0.03) }
      if (arzt) { d.pose(arzt, 0, 0); arzt.rotation.y = Math.atan2(p.x - arzt.position.x, p.z - arzt.position.z) }
      if (j.ph === 0) { if (e < 70) zeig(j.x, y0 + 3, j.z); if (e < 34) { j.ph = 1; j.t = 0; flieger = d.flieger(); flieger.userData.neu = true; flieger.rotation.order = 'YXZ'; root.add(flieger); d.ton('alarm', 0); d.say('Da kommt es, von Westen! Bleib von der Landebahn weg, bis es steht.') } }
      if (j.ph === 1 && flieger) {
        const o = flugOrt(j.t); flieger.position.set(o.x, y0 + FLUG.bein + o.y, Z); flieger.rotation.set(-o.nase, Math.PI / 2, 0); feuer(o.x + 1, y0 + FLUG.bein + o.y - 1.9, Z + 6, 1); boom.smoke(o.x - 6, y0 + FLUG.bein + o.y - 1, Z + 6, 2.6, 0.1)
        if (o.y <= 0) { if (j.n === 0) { j.n = 1; d.ton('jam', Math.hypot(o.x - p.x, Z - p.z)) } if (o.v > 4) d.funken(o.x - 2, y0 + 0.3, Z + 6, 3); if (!ueber && o.v > 6 && p.y < y0 + 4 && Math.abs(p.z - Z) < 4 && Math.abs(p.x - o.x) < 19) { ueber = true; d.hurt(80); d.say('Vorsicht! Weg von der Landebahn!') } }
        if (o.v <= 0) { j.ph = 2; j.n = 0; herde = flugBraende(FLUG.halt, Z, y0); d.ton('alarm', 0); d.say('Es steht! Lösch alle Brände: Löschmonitor am Wagen (Feuer-Knopf) oder Schlauch (F).') }
      }
      if (j.ph === 2) {
        j.zeit += dt; const l = brennend(); for (const h of l) { h.hp = Math.min(100, h.hp + dt * 1.1); feuer(h.x, h.y, h.z, h.hp / 100); if (p.fuss && Math.hypot(h.x - p.x, h.z - p.z) < 3) d.hurt(dt * 9) }
        if (l.length) { const n = l.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)); zeig(n.x, y0 + 7.4, n.z + (n.z > Z ? 2 : n.z < Z ? -2 : 0)) } else { j.ph = 3; herde = []; d.ton('pick', 0); d.say('Feuer aus! Jetzt müssen die Leute raus. Öffne vorn die Notrutsche.') }
        if (j.zeit > FLUG_ZEIT) { stop('Das Feuer war zu stark. Die Kollegen aus der Stadt haben alle herausgeholt.'); return }
      }
      if (j.ph > 2 && Math.random() < dt * 2.5) boom.smoke(FLUG.halt + 1, y0 + 3, Z + 6, 1.2, 0.05) // das Triebwerk qualmt nach
      if (j.ph === 3 || j.ph === 5) zeig(TUER.x, y0 + 2.9, TUER.z + 5)
      if (rutsche) rutsche.scale.z = rutsche.scale.y = kl((j.t - sah) / 1.1, 0.05)
      if (gaeste.length) {
        const t = j.t - sah
        gaeste.forEach((g, i) => {
          const s = t - g.ab; if (s < 0) return; g.m.visible = true; const zx = FLUG.halt - 4 + i * 1.5, zz = Z + 24 + (i % 2) * 1.3, r = kl(s / 0.95)
          if (r < 1) { g.m.position.set(TUER.x, y0 + TUER.y * (1 - r) - 0.25, TUER.z + 0.2 + TUER.weit * r); g.m.rotation.set(0, 0, 0); d.pose(g.m, 0, 0); const u = g.m.userData as Record<string, G>; if (u.legL) u.legL.rotation.x = u.legR.rotation.x = -1.35; g.x = TUER.x; g.z = TUER.z + 0.2 + TUER.weit; return }
          const dx = zx - g.x, dz = zz - g.z, w = Math.hypot(dx, dz)
          if (w > 0.2) { const q = Math.min(w, 4.6 * dt); g.x += (dx / w) * q; g.z += (dz / w) * q; g.m.rotation.set(0, Math.atan2(dx, dz), 0); d.pose(g.m, s * 9, 4.6) } else { if (!g.da) { g.da = true; j.n++ } g.m.rotation.set(0, Math.atan2(FLUG.halt - g.x, Z - g.z), 0); d.pose(g.m, 0, 0) }
          g.m.position.set(g.x, d.boden(g.x, g.z), g.z)
        })
        if (j.ph === 4 && j.n >= GAESTE) { j.ph = 5; d.say('Alle Reisenden sind draußen! Nur der Pilot fehlt noch, er ist verletzt. Hol ihn heraus.') }
      }
      if (arbeit > 0) { if (Math.hypot(TUER.x - p.x, TUER.z + 5 - p.z) > 5 || !p.fuss) { arbeit = 0; d.say('Bleib an der Rutsche!') } else { arbeit += dt / 4; if (arbeit >= 1) { arbeit = 0; j.ph = 6; figur = d.opfer(64); figur.userData.neu = true; root.add(figur); d.ton('pick', 0); d.say('Du hast ihn! Trag ihn zum Krankenwagen.') } } }
      if (j.ph === 6 && arzt && figur) {
        trag(figur, p); const A = arzt.position; zeig(A.x, A.y + 2.6, A.z)
        if (Math.hypot(A.x - p.x, A.z - p.z) < 3.4) { liegt(figur, A.x - 1.4, A.z + 0.4, 0, A.y + 0.14); figur.userData.liegt = true; schaffe('Alle gerettet! Der Pilot ist versorgt und das Feuer ist aus.'); return }
      }
    }
    if (j.k === 'grossbrand') {
      if (j.ph === 0 && e < 85) { j.ph = 1; d.say('Löschmonitor am Wagen (Feuer-Knopf) oder aussteigen und den Schlauch nehmen (F). Das Feuer greift über!') }
      if (j.ph === 1) j.zeit += dt; const l = brennend()
      for (const h of l) { if (j.ph === 1) h.hp = Math.min(100, h.hp + dt * 1.1); const k = h.hp / 100; if (e < 420) { boom.burn(h.x, h.y - 0.6, h.z, 1.2 + k * 1.6, dt * (1 + k)); boom.burn(h.x - 0.4, h.y + 0.6, h.z + 1.4, 0.8 + k, dt * 0.7); if (Math.random() < dt * (3 + 8 * k)) boom.smoke(h.x, h.y + 2.4, h.z, 1.6 + k * 2, 0.03) } if (p.fuss && Math.hypot(h.x - p.x, h.z - p.z) < 3.4 && h.y < 3) d.hurt(dt * 9) }
      if (l.length) { const n = l.reduce((a, b) => (Math.hypot(a.x - p.x, a.z - p.z) < Math.hypot(b.x - p.x, b.z - p.z) ? a : b)); if (e < 120) zeig(n.x + 0.8, n.y + 3.2, n.z) }
      if (j.ph === 1 && sah < ms && l.length) { sah = ms + 26000 + Math.random() * 9000; const h = l[Math.floor(Math.random() * l.length)]; if (j.zeit > 20) { d.knall(h.x + 1, h.y, h.z, 1.4); d.say('Ein Fass ist explodiert! Halte Abstand.') } }
      // Was brennt, sobald nichts mehr brennt, greift auch nicht mehr über
      if (j.ph === 1 && !l.length) { schaffe('Feuer aus! Der Hafen ist gerettet.'); return }
      if (j.zeit > BRAND_ZEIT || l.length >= 7) { stop('Das Feuer war zu stark. Die Werksfeuerwehr übernimmt.'); return }
    }
    if (j.k === 'spreizer') {
      const a = autos[0], s = Math.sin(a.h), c = Math.cos(a.h), y = d.boden(a.x, a.z); j.zeit += j.ph > 0 && j.ph < 4 ? dt : 0
      if (j.ph === 0 && e < 45) { j.ph = 1; d.say('Hol hinten am Löschzug den Rettungsspreizer!') }
      if (e < 160) { if (Math.random() < dt * (2 + j.zeit * 0.05)) boom.smoke(a.x + s * 1.7, y + 1, a.z + c * 1.7, 0.6 + j.zeit * 0.006, 0.3); if (j.zeit > MOTOR_BRENNT * 0.65) boom.burn(a.x + s * 1.6, y + 0.8, a.z + c * 1.6, 0.4 + (j.zeit / MOTOR_BRENNT) * 0.6, dt) }
      if (j.ph === 2 || j.ph === 3) { vor(spreizer, arbeit ? 0.95 : 1.05, 0.5); zeig(a.x + c * 1.2, y + 2.7, a.z - s * 1.2) }
      if (arbeit > 0) { if (Math.hypot(a.x - p.x, a.z - p.z) > 4.2 || !p.fuss) { arbeit = 0; d.say('Bleib am Auto stehen!') } else { arbeit += dt / 3; if (Math.random() < dt * 18) d.funken(p.x + Math.sin(p.h) * 1, p.y + 0.95, p.z + Math.cos(p.h) * 1, 3); if (arbeit >= 1) { arbeit = 0; j.n++; d.ton('punch', 0); if (j.n >= 3) { j.ph = 3; d.say('Die Tür ist offen! Zieh ihn heraus.') } else d.say(`Es bewegt sich! Noch ${3 - j.n}-mal.`) } } }
      if (figur) { if (j.ph < 4) { figur.position.set(a.x + c * 0.4, y - 0.42, a.z - s * 0.4); figur.rotation.set(0, a.h, 0); d.pose(figur, 0, 0); const u = figur.userData as Record<string, G>; if (u.legL) u.legL.rotation.x = u.legR.rotation.x = -1.5; if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = 1.3; figur.visible = e < 220 } else trag(figur, p) }
      if (arzt) { d.pose(arzt, 0, 0); arzt.rotation.y = Math.atan2(p.x - arzt.position.x, p.z - arzt.position.z); if (j.ph === 4) { zeig(arzt.position.x, arzt.position.y + 2.6, arzt.position.z); if (Math.hypot(arzt.position.x - p.x, arzt.position.z - p.z) < 3.2) { if (figur) liegt(figur, arzt.position.x + 1, arzt.position.z + 0.6, a.h, arzt.position.y + 0.14); figur = null; d.knall(a.x, y + 0.8, a.z, 1.6); schaffe('Gerettet! Kaum war er in Sicherheit, ist der Motor explodiert.'); return } } }
      if (j.zeit > MOTOR_BRENNT) { d.knall(a.x, y + 0.8, a.z, 2.4); if (Math.hypot(a.x - p.x, a.z - p.z) < 7) d.hurt(60); stop('Das Auto ist in Flammen aufgegangen. Kollegen konnten den Fahrer gerade noch herausholen.'); return }
    }
    if (j.k === 'organ') {
      if (arzt) { d.pose(arzt, 0, 0); arzt.visible = e < 260 }
      if (j.ph === 0) { box.visible = true; box.position.set(j.x, d.boden(j.x, j.z) + 0.2, j.z); if (e < 150) zeig(j.x, d.boden(j.x, j.z) + 2.8, j.z) }
      else { j.zeit -= dt; box.visible = p.fuss; if (p.fuss) vor(box, 0.95, 0.48); stossT -= dt; if (Math.abs(vAlt) - Math.abs(p.v) > 5.5 && !p.fuss && stossT <= 0) { stossT = 1.2; j.q -= 22; d.ton('jam', 0); d.say(j.q > 0 ? `Vorsicht! Das Herz ist noch zu ${j.q} % in Ordnung.` : 'Das Herz ist beschädigt.') } if (j.q <= 0) { stop('Das Spenderherz ist nicht mehr zu gebrauchen. Ein zweites ist unterwegs.'); return } if (j.zeit <= 0) { stop('Zu spät! Das Herz ist zu warm geworden.'); return }
        if (Math.hypot(kh.x - p.x, kh.z - p.z) < 26 && Math.abs(p.v) < 4) { schaffe(`Das Herz ist da, noch ${Math.round(j.zeit)} Sekunden übrig und zu ${j.q} % unversehrt. Die Operation beginnt!`); return } }
      vAlt = p.v
    }
    if (j.k === 'busunfall') {
      if (j.ph === 0 && e < 40) { j.ph = 1; d.say('Rot zuerst! Rote Zeichen sind lebensgefährlich verletzt, gelbe schwer, grüne leicht.') }
      leute.forEach((l, n) => { const y = d.boden(l.x, l.z); if (n === 0 && j.ph >= 3) { if (trage && j.ph === 3) { const tx = p.x + Math.sin(p.h) * 1.7, tz = p.z + Math.cos(p.h) * 1.7; trage.position.set(tx, p.y + 0.62, tz); trage.rotation.y = p.h; liegt(l.m, tx, tz, p.h, p.y + 0.86) } return } liegt(l.m, l.x, l.z, l.h, y + 0.14); l.punkt.position.set(l.x, y + 1.5 + Math.sin(ms / 300 + n) * 0.1, l.z); l.punkt.rotation.y = ms / 400; if (j.ph === 1 && !l.ok) { l.zeit -= dt; if (l.zeit < 25) l.punkt.scale.setScalar(1 + Math.sin(ms / 80) * 0.3) } })
      if (j.ph === 1 && leute.some((l) => !l.ok && l.zeit <= 0)) { stop('Du warst zu langsam. Der Notarzt aus der Nachbarstadt übernimmt.'); return }
      if (arbeit > 0) { const l = leute[wen]; if (!l || Math.hypot(l.x - p.x, l.z - p.z) > 3 || !p.fuss) { arbeit = 0; d.say('Bleib beim Verletzten!') } else { arbeit += dt / 4; if (arbeit >= 1) { arbeit = 0; heil(wen) } } }
      if (j.ph === 2) zeig(leute[0].x, d.boden(leute[0].x, leute[0].z) + 2.4, leute[0].z)
      if (j.ph === 4 && p.kind === 'ambulance' && Math.hypot(kh.x - p.x, kh.z - p.z) < 30 && Math.abs(p.v) < 4) { j.ph = 5; d.say('Du hilfst dem Arzt bei der Operation.'); d.spiel('op', (q) => { if (job === j) schaffe(q > 0.6 ? 'Operation gelungen! Alle vier werden wieder gesund.' : 'Knapp, aber geschafft! Alle vier leben.') }) }
    }
  }
  const ziel = (): { x: number; z: number } | null => {
    const j = job, p = d.ich(); if (!j) return null
    if ((j.k === 'organ' && j.ph === 1) || (j.k === 'busunfall' && j.ph === 4)) return kh
    if (j.k === 'busunfall' && j.ph === 3) { const l = d.geparkt('ambulance').sort((a, b) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(b.x - p.x, b.z - p.z))[0]; return l ? { x: l.x, z: l.z } : null }
    if (j.k === 'flugzeug' && j.ph) { const q = j.ph === 6 && arzt ? arzt.position : { x: FLUG.halt, z: AIRPORT.runway.z + 24 }; return Math.hypot(q.x - p.x, q.z - p.z) > 30 ? { x: q.x, z: q.z } : null }
    return Math.hypot(j.x - p.x, j.z - p.z) > 28 ? { x: j.x, z: j.z } : null
  }
  const ui = (): EinsatzUi | null => {
    const j = job; if (!j) return null; const S = (l: string[], n: number) => l.map((t, i) => ({ t, ok: i < n, jetzt: i === n })), b = { titel: RETTER_JOBS.find((q) => q.k === j.k)!.titel, frage: false, rest: 0 }
    if (j.k === 'grossbrand') { const l = brennend(); return { ...b, funk: j.ph ? `${l.length} ${l.length === 1 ? 'Brand' : 'Brände'} · noch ${Math.max(0, Math.round(BRAND_ZEIT - j.zeit))} s` : 'Rauch über dem Containerhafen!', schritte: S(['Fahr mit dem Löschzug zum Hafen', 'Lösch alle Brände'], j.ph), stand: Math.round(100 - herde.filter((h) => j.zeit >= h.ab).reduce((a, h) => a + h.hp, 0) / Math.max(1, herde.filter((h) => j.zeit >= h.ab).length)) } }
    if (j.k === 'flugzeug') { const l = brennend(); return { ...b, funk: j.ph === 0 ? 'Notlandung! Triebwerk brennt.' : j.ph === 1 ? 'Abstand halten, bis es steht!' : j.ph === 2 ? `${l.length} ${l.length === 1 ? 'Brand' : 'Brände'} · noch ${Math.max(0, Math.round(FLUG_ZEIT - j.zeit))} s` : j.ph === 4 ? `${j.n}/${GAESTE} in Sicherheit` : '', schritte: S(['Fahr mit dem Löschzug an die Landebahn', 'Warte, bis das Flugzeug steht', 'Lösch alle Brände', 'Öffne die Notrutsche', `Alle müssen heraus (${j.ph > 4 ? GAESTE : j.ph === 4 ? j.n : 0}/${GAESTE})`, 'Hol den Piloten heraus', 'Trag ihn zum Krankenwagen'], j.ph), stand: arbeit ? Math.round(arbeit * 100) : j.ph === 2 ? Math.round(100 - l.reduce((a, h) => a + h.hp, 0) / Math.max(1, herde.filter((h) => j.zeit >= h.ab).length)) : Math.round((j.ph / 7) * 100) } }
    if (j.k === 'spreizer') return { ...b, funk: j.ph && j.ph < 4 ? `Der Motor hält noch ${Math.max(0, Math.round(MOTOR_BRENNT - j.zeit))} s` : '', schritte: S(['Fahr mit dem Löschzug zum Unfall', 'Hol den Spreizer hinten am Löschzug', `Spreiz die Tür auf (${j.n}/3)`, 'Zieh den Fahrer heraus', 'Trag ihn zum Notarzt'], j.ph), stand: arbeit ? Math.round(arbeit * 100) : j.ph * 22 }
    if (j.k === 'organ') return { ...b, funk: j.ph ? `Noch ${Math.max(0, Math.round(j.zeit))} s · Herz ${j.q} %` : 'Der Arzt wartet am Straßenrand.', schritte: S(['Hol die Kühlbox ab', 'Bring sie auf den Hof des Krankenhauses'], j.ph), stand: j.ph ? Math.round((j.zeit / (j.n || 1)) * 100) : 0 }
    const o = leute.filter((l) => !l.ok).sort((a, c) => a.zeit - c.zeit)[0]; return { ...b, funk: j.ph === 1 && o ? `Dringendster Fall: noch ${Math.max(0, Math.round(o.zeit))} s` : '', schritte: S(['Fahr zum Busunfall', `Versorg die Verletzten (${j.n}/4)`, 'Leg den Schwerverletzten auf die Trage', 'Schieb ihn in den Krankenwagen', 'Fahr ihn ins Krankenhaus'], Math.min(4, j.ph)), stand: arbeit ? Math.round(arbeit * 100) : Math.round((j.n / 4) * 60 + Math.max(0, j.ph - 1) * 10) }
  }
  return { start, stop: () => stop(), tick, hinweis, taste, wasser, ziel, ui, im: () => !!job, /** Das notgelandete Flugzeug (fest für Autos) */ flieger: () => (flieger && job ? [{ x: flieger.position.x, y: flieger.position.y - FLUG.bein, z: flieger.position.z, h: Math.PI / 2 }] : []), stand: () => ({ job, herde, leute: leute.map((l) => [l.x, l.z, l.ok, Math.round(l.zeit)]), autos: autos.map((a) => [a.kind, a.x, a.z, a.h]), arzt: arzt && [arzt.position.x, arzt.position.z] }), hindernisse: () => autos.map((a) => ({ x: a.x, z: a.z, h: a.h, v: 0, mesh: a.m, kind: a.kind })), zu: (a: { i: number; j: number }, b: { i: number; j: number }) => { const k = job?.kante; if (!k) return false; const i2 = k.i + (k.ns ? 0 : 1), j2 = k.j + (k.ns ? 1 : 0); return (k.i === a.i && k.j === a.j && i2 === b.i && j2 === b.j) || (i2 === a.i && j2 === a.j && k.i === b.i && k.j === b.j) }, dispose: () => { weg(); scene.remove(root) } }
}
