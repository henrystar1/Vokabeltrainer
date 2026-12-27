import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { ANIMALS, FARM, NESTER, PARCOURS, SCHAF_START, schafSchritt, type Schaf } from './farm'
import type { FarmView } from './farmMesh'
type THREE = typeof T
type G = T.Group

/** Arbeiten auf dem Martinshof: Melken, Scheren, Eier, ausgerissene Schafe, Springreiten, Ernte. Läuft nur auf dem eigenen Gerät. */
export type HofJob = 'schafe' | 'eier' | 'milch' | 'wolle' | 'reiten' | 'ernte'
export const HOF_JOBS: ReadonlyArray<{ k: HofJob; titel: string; text: string }> = [
  { k: 'schafe', titel: 'Schafe hüten', text: 'Drei Schafe sind ausgerissen! Lauf hinter sie und treib sie durch das Tor zurück auf die Weide. Bello hilft dir.' },
  { k: 'eier', titel: 'Eier sammeln', text: 'Die Hühner haben gelegt. Sammle alle Eier rund um den Hühnerstall und in der Scheune.' },
  { k: 'milch', titel: 'Kühe melken', text: 'Melk zwei Kühe auf der Weide. Drück dazu im Takt G.' },
  { k: 'wolle', titel: 'Schafe scheren', text: 'Zwei Schafe brauchen dringend einen Haarschnitt.' },
  { k: 'reiten', titel: 'Springreiten', text: 'Hol dir ein Pferd von der Weide und spring der Reihe nach über alle sechs Hindernisse.' },
  { k: 'ernte', titel: 'Getreide ernten', text: 'Nimm den Traktor und ernte das reife Getreide auf dem Acker. Danach kannst du pflügen.' },
]
export interface HofDeps {
  THREE: THREE; scene: T.Scene; farm: FarmView
  ich: () => { x: number; y: number; z: number; h: number; sp: number; fuss: boolean; pferd: boolean; traktor: boolean; ok: boolean }
  bauer: () => G; pose: (m: G, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'pick' | 'punch' | 'open', d: number) => void; lohn: (grund: string) => void; heil: () => void
}
const STRICHE = 8

export function makeHof(d: HofDeps) {
  const { THREE, scene, farm } = d, root = new THREE.Group(); root.name = 'Hofarbeit'; scene.add(root)
  let job: { k: HofJob; n: number; t: number } | null = null, naechster = 0, arbeit: { i: number; art: 'cow' | 'sheep'; n: number; puls: number; aus: number } | null = null, herde: Array<{ q: Schaf; m: G }> = [], tor = 0, fehler = 0, lastSeite = 0, ernteDa = false, jubel = 0
  const eier = NESTER.map(() => 0) // Zeit, bis wieder ein Ei liegt
  const bauer = d.bauer(); bauer.position.set(FARM.bauer.x, 0.1, FARM.bauer.z); bauer.rotation.y = FARM.bauer.h; root.add(bauer)
  const hund = farm.mach('dog', 0); root.add(hund); const bello = { x: (FARM.hut.x0 + FARM.hut.x1) / 2, z: FARM.hut.z1 + 1.4, h: 0, sp: 0, s: 0, sitzt: 1, freut: 0, mit: false }
  // Eimer
  const zink = new THREE.MeshStandardMaterial({ color: 0xb9c0c4, roughness: 0.3, metalness: 0.85, side: THREE.DoubleSide }), milchM = new THREE.MeshStandardMaterial({ color: 0xfbf7ec, roughness: 0.4 }), eimer = new THREE.Group(), milch = new THREE.Mesh(new THREE.CylinderGeometry(0.14, 0.14, 0.01, 18), milchM), strahl = new THREE.Mesh(new THREE.CylinderGeometry(0.006, 0.006, 0.34, 5), milchM)
  eimer.add(new THREE.Mesh(new THREE.CylinderGeometry(0.17, 0.13, 0.3, 20, 1, true), zink), milch, strahl); eimer.children[0].position.y = 0.15; strahl.position.y = 0.46; eimer.visible = false; root.add(eimer)
  // Wolle fliegt beim Scheren weg
  const flocken = Array.from({ length: 14 }, () => { const m = new THREE.Mesh(new THREE.IcosahedronGeometry(0.09, 1), new THREE.MeshStandardMaterial({ color: 0xf1ebdd, roughness: 1 })); m.visible = false; root.add(m); return { m, vx: 0, vy: 0, vz: 0, t: 0 } }); let fl = 0
  const pfeil = new THREE.Mesh(new THREE.ConeGeometry(0.45, 1.1, 4), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); pfeil.rotation.x = Math.PI; pfeil.visible = false; root.add(pfeil)
  const info = (k: HofJob) => HOF_JOBS.find((j) => j.k === k)!

  const aufraeumen = () => { for (const s of herde) root.remove(s.m); herde = []; PARCOURS.forEach((_, i) => farm.stange(i, false)); pfeil.visible = false; if (arbeit) { farm.halte(arbeit.i, false); arbeit = null; eimer.visible = false } }
  const fertig = (t: string) => { const j = job; job = null; aufraeumen(); jubel = 3; d.ton('pick', 0); d.say(t); if (j) d.lohn(info(j.k).titel) }
  const start = (k: HofJob) => {
    aufraeumen(); job = { k, n: 0, t: 0 }; const i = info(k); d.say(`Bauer Martin: „${i.text}“`); d.ton('open', 0)
    if (k === 'schafe') { herde = SCHAF_START.map(([x, z], n) => { const m = farm.mach('sheep', n + 2); root.add(m); return { m, q: { x, z, h: n * 2, sp: 0, s: 0, drin: false, m: n } } }); bello.mit = true }
    if (k === 'eier') eier.fill(0)
    if (k === 'reiten') { tor = 0; fehler = 0; lastSeite = 0 }
  }
  const nahBauer = () => { const p = d.ich(); return p.fuss && !p.pferd && !p.traktor && p.y < 2 && Math.hypot(p.x - FARM.bauer.x, p.z - FARM.bauer.z) < 2.8 }
  const nahEi = () => { const p = d.ich(); return p.fuss && !p.pferd && !p.traktor && p.y < 2 ? NESTER.findIndex((n, i) => eier[i] <= 0 && Math.hypot(n.x - p.x, n.z - p.z) < 1.8) : -1 }
  const nahHund = () => { const p = d.ich(); return p.fuss && !p.pferd && !p.traktor && p.y < 2 && Math.hypot(bello.x - p.x, bello.z - p.z) < 1.9 && p.sp < 1 && bello.freut <= 0 }
  const hinweis = (): string | null => {
    if (!d.ich().ok) return null
    if (arbeit) return `${arbeit.art === 'cow' ? 'Melken' : 'Scheren'}: ${arbeit.n}/${STRICHE} (G)`
    if (nahBauer()) return job ? 'Hofarbeit abbrechen (G)' : `${info(HOF_JOBS[naechster % HOF_JOBS.length].k).titel} (G)`
    if (nahEi() >= 0) return 'Eier einsammeln (G)'
    return nahHund() ? 'Bello streicheln (G)' : null
  }
  const taste = (): boolean => {
    if (!d.ich().ok) return false
    if (arbeit) {
      const a = arbeit; if (a.puls > 0.25) { d.say('Nicht so hastig, im Takt!'); return true } a.puls = 0.55; a.n++; d.ton('punch', 6)
      if (a.art === 'sheep') { farm.wolle(a.i, 1 - a.n / STRICHE); const l = farm.lage(a.i); for (let k = 0; k < 3; k++) { const f = flocken[fl++ % flocken.length]; f.m.visible = true; f.m.position.set(l.x, 1, l.z); f.vx = (Math.random() - 0.5) * 2.4; f.vz = (Math.random() - 0.5) * 2.4; f.vy = 1.6 + Math.random(); f.t = 2 } }
      if (a.n >= STRICHE) { const kuh = a.art === 'cow'; a.aus = 1.2; if (kuh) d.heil(); if (job && ((job.k === 'milch' && kuh) || (job.k === 'wolle' && !kuh))) { job.n++; if (job.n >= 2) { farm.halte(a.i, false); arbeit = null; eimer.visible = false; fertig(kuh ? 'Der Eimer ist voll! Bauer Martin freut sich über die frische Milch.' : 'Schön kurz! Die Wolle kommt in die Scheune.') } else d.say(kuh ? 'Fertig! Noch eine Kuh.' : 'Fertig! Noch ein Schaf.') } else d.say(kuh ? 'Frische Milch! Du bist wieder ganz fit.' : 'Das Schaf ist frisch geschoren.') }
      return true
    }
    if (nahBauer()) { if (job) { job = null; aufraeumen(); d.say('Bauer Martin: „Schade. Komm wieder, wenn du Zeit hast!“') } else start(HOF_JOBS[naechster++ % HOF_JOBS.length].k); return true }
    const e = nahEi(); if (e >= 0) { eier[e] = job?.k === 'eier' ? 9999 : 150; farm.ei(e, false); d.ton('pick', 0); if (job?.k === 'eier') { const rest = eier.filter((t) => t <= 0).length; if (!rest) fertig('Alle Eier im Korb! Bauer Martin macht Rührei.'); else d.say(`Noch ${rest} ${rest === 1 ? 'Nest' : 'Nester'}.`) } else d.say('Frische Eier! Sprich mit Bauer Martin, er hat Arbeit für dich.'); return true }
    if (nahHund()) { bello.freut = 4; bello.mit = true; d.say('Bello wedelt und läuft dir jetzt nach.'); return true }
    return false
  }
  /** Tier zum Melken oder Scheren festhalten */
  const anfangen = (i: number): boolean => { const k = ANIMALS[i]?.kind; if (arbeit || (k !== 'cow' && k !== 'sheep')) return false; const l = farm.halte(i, true); arbeit = { i, art: k, n: 0, puls: 0, aus: 0 }; if (k === 'cow') { eimer.visible = true; eimer.position.set(l.x - Math.sin(l.h) * 0.45, 0.11, l.z - Math.cos(l.h) * 0.45); milch.position.y = 0.03; strahl.visible = false } d.say(k === 'cow' ? 'Drück im Takt G: Der Eimer füllt sich.' : 'Drück G, bis die Wolle ab ist.'); return true }
  /** Traktor auf dem Acker */
  const geerntet = (phase: string) => { if (phase === 'reif') { ernteDa = true; if (job?.k === 'ernte') fertig('Die Ernte ist eingefahren! Jetzt kannst du den Acker pflügen.'); else d.say('Die Ernte ist eingefahren! Jetzt kannst du den Acker pflügen.') } else if (phase === 'stoppeln') { d.say('Fertig gepflügt und gesät! In einer Minute steht neues Getreide.'); d.heil() } }

  const tick = (dt: number, sec: number) => {
    const p = d.ich(), fern = Math.hypot(p.x - 200, p.z - 870); root.visible = fern < 380; if (fern > 420) { if (job) { job = null; aufraeumen(); d.say('Du bist zu weit weg. Die Hofarbeit ist abgebrochen.') } return }
    if (job) job.t += dt; jubel = Math.max(0, jubel - dt)
    { const nah = Math.hypot(p.x - FARM.bauer.x, p.z - FARM.bauer.z) < 9, h = nah ? Math.atan2(p.x - FARM.bauer.x, p.z - FARM.bauer.z) : FARM.bauer.h; bauer.rotation.y += Math.atan2(Math.sin(h - bauer.rotation.y), Math.cos(h - bauer.rotation.y)) * Math.min(1, dt * 3); d.pose(bauer, 0, 0); const u = bauer.userData as Record<string, G | undefined>; if (u.armR && (nah || jubel)) u.armR.rotation.x = jubel ? -2.7 + Math.sin(sec * 12) * 0.3 : -0.25 + Math.sin(sec * 2) * 0.05 }
    eier.forEach((t, i) => { if (t > 0 && t < 9000) { eier[i] = t - dt; if (eier[i] <= 0) farm.ei(i, true) } else if (t > 9000 && job?.k !== 'eier') eier[i] = 60; else if (t <= 0) farm.ei(i, true) })
    // Bello: folgt, sitzt neben dir oder hilft beim Hüten
    { let zx = (FARM.hut.x0 + FARM.hut.x1) / 2, zz = FARM.hut.z1 + 1.4, stopp = 0.4; const rest = herde.filter((s) => !s.q.drin)
      if (rest.length && job?.k === 'schafe') { const s = rest.reduce((a, b) => (Math.hypot(b.q.x - p.x, b.q.z - p.z) < Math.hypot(a.q.x - p.x, a.q.z - p.z) ? b : a)).q, gx = FARM.pen.x1 + (s.x > FARM.pen.x1 + 14 ? 9 : 0), gz = 897, dx = s.x - gx, dz = s.z - gz, l = Math.hypot(dx, dz) || 1; zx = s.x + (dx / l) * 7 + (p.z > s.z ? 0 : 1); zz = s.z + (dz / l) * 7; stopp = 0.8 }
      else if (bello.mit && fern < 200 && p.fuss) { zx = p.x - Math.sin(p.h) * 1.8 + Math.cos(p.h); zz = p.z - Math.cos(p.h) * 1.8 - Math.sin(p.h); stopp = 1.6 } else if (bello.mit && fern > 200) bello.mit = false
      const dx = zx - bello.x, dz = zz - bello.z, dd = Math.hypot(dx, dz), will = dd > stopp ? Math.min(8.5, dd * 1.6 + 0.6) : 0; bello.sp += (will - bello.sp) * Math.min(1, dt * 5)
      if (dd > stopp) { const a = Math.atan2(dx, dz); bello.h += Math.atan2(Math.sin(a - bello.h), Math.cos(a - bello.h)) * Math.min(1, dt * 8) } else if (Math.hypot(p.x - bello.x, p.z - bello.z) < 8) { const a = Math.atan2(p.x - bello.x, p.z - bello.z); bello.h += Math.atan2(Math.sin(a - bello.h), Math.cos(a - bello.h)) * Math.min(1, dt * 3) }
      bello.x += Math.sin(bello.h) * bello.sp * dt; bello.z += Math.cos(bello.h) * bello.sp * dt; bello.s += bello.sp * dt; bello.freut = Math.max(0, bello.freut - dt); bello.sitzt += ((bello.sp < 0.3 && dd <= stopp + 0.5 ? 1 : 0) - bello.sitzt) * Math.min(1, dt * 4)
      hund.position.set(bello.x, 0.1, bello.z); hund.rotation.y = bello.h; farm.beweg(hund, { s: bello.s, sp: bello.sp, t: sec % 5000, wedelt: bello.freut > 0 || Math.hypot(p.x - bello.x, p.z - bello.z) < 5, sitzt: bello.sitzt }) }
    // Schafherde
    if (herde.length) { const angst = [{ x: p.x, z: p.z, r: 9 }, { x: bello.x, z: bello.z, r: 8 }]; let neu = 0; for (const s of herde) { const war = s.q.drin; s.q = schafSchritt(s.q, angst, dt); if (!war && s.q.drin) neu++; s.m.position.set(s.q.x, 0.1, s.q.z); s.m.rotation.y = s.q.h; farm.beweg(s.m, { s: s.q.s, sp: s.q.sp, t: sec % 5000, frisst: s.q.sp < 0.2 ? 1 : 0 }) } if (neu && job?.k === 'schafe') { job.n = herde.filter((s) => s.q.drin).length; d.ton('pick', 0); if (job.n >= herde.length) fertig('Alle Schafe sind wieder auf der Weide. Gut gemacht, Hirte!'); else d.say(`Noch ${herde.length - job.n} ${herde.length - job.n === 1 ? 'Schaf' : 'Schafe'}!`) } }
    // Melken und Scheren
    if (arbeit) { const a = arbeit, l = farm.lage(a.i); a.puls = Math.max(0, a.puls - dt); strahl.visible = a.art === 'cow' && a.puls > 0.15; milch.position.y += (0.03 + (a.n / STRICHE) * 0.22 - milch.position.y) * Math.min(1, dt * 4); if (a.aus > 0) { a.aus -= dt; if (a.aus <= 0) { farm.halte(a.i, false); arbeit = null; eimer.visible = false } } else if (Math.hypot(p.x - l.x, p.z - l.z) > 5.5 || !p.ok) { farm.halte(a.i, false); arbeit = null; eimer.visible = false } }
    for (const f of flocken) if (f.t > 0) { f.t -= dt; f.vy -= 3 * dt; const m = f.m.position; m.x += f.vx * dt; m.y = Math.max(0.12, m.y + f.vy * dt); m.z += f.vz * dt; if (m.y <= 0.12) f.vx = f.vz = 0; if (f.t <= 0) f.m.visible = false }
    // Springreiten: Seitenwechsel an der Stange
    if (job?.k === 'reiten' && p.pferd) { const q = PARCOURS[tor], u = (p.x - q.x) * Math.sin(q.h) + (p.z - q.z) * Math.cos(q.h), v = (p.x - q.x) * Math.cos(q.h) - (p.z - q.z) * Math.sin(q.h), s = Math.sign(u); if (lastSeite && s && s !== lastSeite && Math.abs(v) < 2.3 && Math.abs(u) < 3) { if (p.y < 0.5) { fehler++; farm.stange(tor, true); d.ton('punch', 0); d.say('Stange gerissen! Spring mit der Leertaste kurz davor ab.') } else { d.ton('pick', 0); d.say(`Hindernis ${tor + 1} von ${PARCOURS.length} sauber übersprungen!`) } tor++; lastSeite = 0; job.n = tor; if (tor >= PARCOURS.length) fertig(fehler ? `Im Ziel mit ${fehler} ${fehler === 1 ? 'Abwurf' : 'Abwürfen'}!` : 'Null Fehler! Ein perfekter Ritt!') } else if (Math.abs(u) < 12) lastSeite = s || lastSeite; else lastSeite = 0 }
    if (job?.k === 'ernte' && ernteDa && job.t < 0.1) ernteDa = false;
    const z = ziel(); pfeil.visible = !!z && !!job; if (z) { pfeil.position.set(z.x, 3 + Math.sin(sec * 4) * 0.25, z.z); pfeil.rotation.y = sec * 2 }
  }
  const ziel = (): { x: number; z: number } | null => {
    const j = job; if (!j) return null; const p = d.ich(), nah = (l: Array<{ x: number; z: number }>) => l.reduce<{ x: number; z: number } | null>((a, b) => (!a || Math.hypot(b.x - p.x, b.z - p.z) < Math.hypot(a.x - p.x, a.z - p.z) ? b : a), null), tiere = (k: string) => nah(ANIMALS.flatMap((a, i) => (a.kind === k ? [farm.lage(i)] : [])))
    if (j.k === 'schafe') return nah(herde.filter((s) => !s.q.drin).map((s) => s.q)); if (j.k === 'eier') return nah(NESTER.filter((_, i) => eier[i] <= 0)); if (j.k === 'milch') return arbeit ? null : tiere('cow'); if (j.k === 'wolle') return arbeit ? null : tiere('sheep')
    if (j.k === 'reiten') return p.pferd ? PARCOURS[tor] ?? null : tiere('horse'); return p.traktor ? { x: (FARM.field.x0 + FARM.field.x1) / 2, z: (FARM.field.z0 + FARM.field.z1) / 2 } : { x: farm.tractor.position.x, z: farm.tractor.position.z }
  }
  let ernteP = 0
  const ui = (): EinsatzUi | null => {
    const j = job; if (!j) return null; const i = info(j.k), p = d.ich(), S = (l: Array<[string, boolean]>) => { const n = l.findIndex(([, ok]) => !ok); return l.map(([t, ok], k) => ({ t, ok, jetzt: k === n })) }
    const eiN = NESTER.length - eier.filter((t) => t <= 0).length
    return { titel: i.titel, frage: false, rest: 0, funk: '', ...(j.k === 'schafe' ? { stand: Math.round((j.n / 3) * 100), schritte: S([['Lauf hinter die Schafe', j.n > 0], [`Treib alle durch das Tor (${j.n}/3)`, false]]) } : j.k === 'eier' ? { stand: Math.round((eiN / NESTER.length) * 100), schritte: S([[`Sammle die Eier ein (${eiN}/${NESTER.length})`, false]]) } : j.k === 'milch' || j.k === 'wolle' ? { stand: j.n * 50, schritte: S([[j.k === 'milch' ? `Melk zwei Kühe (${j.n}/2)` : `Scher zwei Schafe (${j.n}/2)`, false]]) } : j.k === 'reiten' ? { stand: Math.round((tor / PARCOURS.length) * 100), schritte: S([['Steig auf ein Pferd', p.pferd || tor > 0], [`Spring über die Hindernisse (${tor}/${PARCOURS.length})`, false]]) } : { stand: Math.round(ernteP * 100), schritte: S([['Steig in den Traktor', p.traktor || ernteP > 0], ['Fahr durch das reife Getreide', false]]) }) }
  }
  return { arbeitet: () => !!arbeit, tick, ui, ziel, hinweis, taste, anfangen, geerntet, ernte: (v: number) => { ernteP = v }, im: () => !!job, starte: start, stop: () => { if (job) { job = null; aufraeumen(); d.say('Hofarbeit abgebrochen.') } }, dispose: () => { aufraeumen(); scene.remove(root) } }
}
