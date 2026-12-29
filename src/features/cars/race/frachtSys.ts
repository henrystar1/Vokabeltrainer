import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { SEA_Y, inSea } from './lake'
import { CB, MINEN, bootStoss, insSchiff, vomSchiff, type Punkt } from './meer'
import type { MeerDeps, Modus } from './meerSys'
import { makeWachen } from './bordWachen'
import { CT, DECK, FRACHTER, SHIP, lageVon, yardStacks, type FLage, type FrachterId } from './port'
import { DREH_X, LADUNG, PLAETZE, WEG, allesFrei, anlegen, fahrplan, frachterTick, freierPlatz, fremdVon, gibFrei, hub, inRumpf, minuten, rinne, steuern, tafel, uebernimm, verspaetung } from './frachter'

/** Handelshafen: Frachter steuern (Lotsenauftrag oder geklaut), Hafenmeisterin mit Abfahrtstafel, Schmuggelware suchen. Hängt in meerSys.ts. */
export type FrachtJob = 'lotse' | 'schmuggel'
export const FRACHT_JOBS: ReadonlyArray<{ k: FrachtJob; titel: string; text: string }> = [
  { k: 'lotse', titel: 'Frachter einlaufen', text: 'Die „MS Fernweh“ wartet weit draußen. Bring sie durch die Bojen an den freien Liegeplatz. Dann entlädt sie der Hafenkran.' },
  { k: 'schmuggel', titel: 'Schmuggelware', text: 'In einem Containerstapel am Kai steckt Schmuggelware. Das Suchgerät piept schneller, je näher du kommst.' },
]
/** Hafenmeisterin und Tafel, Treffpunkt der Schmuggler auf See */
export const MEISTERIN = { x: 818, z: 28 }, HEHLER_SEE = { x: 1430, z: 340 }
const KAI_AN = { x: 817, z: 20 }, SUCHZEIT = 180
/** Frachterraub: Motor starten (s), Poller mit den Leinen (Schiffskoordinaten), Abstand zwischen zwei Enterkommandos (s) */
export const MOTOR = 16, POLLER: ReadonlyArray<{ s: number; f: number; t: string }> = [{ s: -16.2, f: 47, t: 'Bugleine' }, { s: -16.2, f: -58, t: 'Heckleine' }], ENTER = 42
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export interface FrachtDeps extends Pick<MeerDeps, 'THREE' | 'bau' | 'ich' | 'setFuss' | 'eingabe' | 'figur' | 'pose' | 'say' | 'ton' | 'lohn' | 'blende' | 'senden' | 'stern' | 'name' | 'spur' | 'hurt'> {
  root: T.Group; setModus: (m: Modus) => void; modus: () => Modus; frei: () => boolean; andererJob: () => boolean; fertig: (k: FrachtJob) => void
}
export function makeFracht(d: FrachtDeps) {
  const { THREE, root } = d, jetzt = () => Date.now() / 1000
  let job: { k: FrachtJob | 'klau'; ph: number; t: number; n: number; platz: number; ladung: number; stapel: number; tore: number[] } | null = null, mein: FrachterId | null = null, naechster = 0
  let q = { x: 0, z: 0, h: 0, v: 0 }, los = 0, schlepp: { a: { x: number; z: number; h: number }; z0: number; t: number } | null = null, vertaeut: { z0: number; seit: number } | null = null, sendT = 0, stossT = 0, piep = 0, warn = '', tafelT = 0, hupT = 0
  // Hafenmeisterin mit Tafel
  const frau = d.figur('hafen'); frau.position.set(MEISTERIN.x, 0.05, MEISTERIN.z); frau.rotation.y = Math.PI; root.add(frau)
  const cv = document.createElement('canvas'); cv.width = 768; cv.height = 384; const tex = new THREE.CanvasTexture(cv); tex.colorSpace = THREE.SRGBColorSpace; tex.userData.live = true
  { const g = new THREE.Group(), stahl = d.bau.E(0x334155, 0.6, 0.4), tm = new THREE.MeshBasicMaterial({ map: tex }); tm.userData.live = true; g.position.set(MEISTERIN.x, 0, MEISTERIN.z + 3); for (const x of [-3.4, 3.4]) { const p = new THREE.Mesh(new THREE.BoxGeometry(0.25, 5.4, 0.25), stahl); p.position.set(x, 2.7, 0); g.add(p) } const r = new THREE.Mesh(new THREE.BoxGeometry(7.2, 3.7, 0.22), stahl); r.position.y = 3.5; const s = new THREE.Mesh(new THREE.PlaneGeometry(6.8, 3.4), tm); s.position.set(0, 3.5, -0.13); s.rotation.y = Math.PI; const dach = new THREE.Mesh(new THREE.BoxGeometry(7.8, 0.16, 2.6), stahl); dach.position.set(0, 5.5, -1); g.add(r, s, dach); root.add(g) }
  const tafelMal = () => { const c = cv.getContext('2d')!; c.fillStyle = '#0b1623'; c.fillRect(0, 0, 768, 384); c.fillStyle = '#facc15'; c.font = 'bold 40px system-ui, sans-serif'; c.fillText('SCHIFFE IM HAFEN', 24, 54); tafel(jetzt()).forEach((r, i) => { const y = 122 + i * 66; c.fillStyle = r.liegt ? '#34d399' : '#fb923c'; c.beginPath(); c.arc(38, y - 11, 11, 0, 7); c.fill(); c.fillStyle = '#e2e8f0'; c.font = 'bold 32px system-ui, sans-serif'; c.fillText(r.name, 64, y, 280); c.font = '30px system-ui, sans-serif'; c.fillText(`Platz ${r.platz}`, 362, y); c.fillText(r.text, 480, y, 272) }); tex.needsUpdate = true }
  tafelMal()
  // Bojentore der Fahrrinne, Schmugglerboot, Leuchtring am Ziel
  const rot = d.bau.E(0xdc2626, 0.5, 0.1), gruen = d.bau.E(0x16a34a, 0.5, 0.1), boje = (m: T.Material) => { const g = new THREE.Group(), k = new THREE.Mesh(new THREE.ConeGeometry(1.5, 4.6, 12), m), f = new THREE.Mesh(new THREE.CylinderGeometry(2.1, 1.7, 1.2, 14), m), l = new THREE.Mesh(new THREE.SphereGeometry(0.55, 10, 8), new THREE.MeshBasicMaterial({ color: m === rot ? 0xff5a4a : 0x5affa0 })); k.position.y = 2.6; l.position.y = 5.2; g.add(f, k, l); g.visible = false; root.add(g); return g }
  const tore = Array.from({ length: 5 }, () => [boje(rot), boje(gruen)] as const); let torOrt: Array<{ x: number; z: number; h: number }> = []
  const ring = new THREE.Mesh(new THREE.TorusGeometry(70, 1.1, 8, 72).rotateX(Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.75, depthWrite: false, fog: false })); ring.visible = false; ring.userData.neu = true; root.add(ring)
  const wachen = makeWachen({ root, figur: () => d.figur('wache'), pose: d.pose, ich: d.ich, spur: d.spur, hurt: d.hurt }); let leinen = [false, false], amKai = false, enterT = 0, enterN = 0
  const schm = d.bau.mach('schnellboot', 1); schm.visible = false; root.add(schm)

  const lage = (): FLage | null => (mein ? lageVon(mein) : null)
  /** Schiff, auf dem die Figur steht (Deck oder Brücke) */
  const anBord = (): FLage | null => { const p = d.ich(); if (!p.fuss || p.y < DECK.top - 1.3 || p.y > CB.y + 9) return null; return FRACHTER.find((f) => { if (!f.da) return false; const l = insSchiff({ ...f, art: 'frachter' }, p.x, p.z); return Math.abs(l.s) < SHIP.wid / 2 + 0.5 && Math.abs(l.f) < SHIP.len / 2 + 3 }) ?? null }
  const amRuder = (): FLage | null => { const p = d.ich(); if (!d.frei() || Math.abs(p.y - CB.y) > 1.4) return null; const f = anBord(); if (!f) return null; const w = vomSchiff({ ...f, art: 'frachter' }, 0, CB.z1 - 3.4); return Math.hypot(p.x - w.x, p.z - w.z) < 2.3 ? f : null }
  const beiMeisterin = () => { const p = d.ich(); return d.frei() && p.y < 2 && Math.hypot(p.x - MEISTERIN.x, p.z - MEISTERIN.z) < 3 }
  const amStapel = (): boolean => { const p = d.ich(), s = job?.k === 'schmuggel' ? yardStacks()[job.stapel] : null; return !!s && d.frei() && p.y < 2 && Math.abs(p.x - s.x) < CT.wid / 2 + 2 && Math.abs(p.z - s.z) < CT.len / 2 + 2 }
  const amZiel = () => !!job && mein !== null && !schlepp && !vertaeut && Math.abs(q.v) < 4.5 && (job.k === 'lotse' ? Math.hypot(q.x - 930, q.z - job.platz) < 115 : job.k === 'klau' && job.ph === 3 && Math.hypot(q.x - HEHLER_SEE.x, q.z - HEHLER_SEE.z) < 105)
  const melde = (sofort = false) => { if (!mein || (!sofort && sendT > 0)) return; sendT = d.modus() === 'frachter' ? 0.25 : 1; d.senden({ id: mein, x: Math.round(q.x * 10) / 10, z: Math.round(q.z * 10) / 10, h: Math.round(q.h * 1000) / 1000, v: Math.round(q.v * 10) / 10, ...(vertaeut ? { p: vertaeut.z0, s: Math.round(vertaeut.seit * 10) / 10 } : {}), n: d.name() }) }
  const setz = () => { if (mein) uebernimm(mein, { ...q, platz: vertaeut?.z0 ?? null, seit: vertaeut?.seit ?? 0 }, d.name(), true, jetzt()) }
  const lass = () => { wachen.weg(); if (mein) { q.v = 0; setz(); melde(true); gibFrei(mein, jetzt()) } mein = null; schlepp = null; vertaeut = null; los = 0; if (d.modus() === 'frachter') d.setModus('') }
  const weg = () => { for (const t of tore) for (const b of t) b.visible = false; ring.visible = schm.visible = false; torOrt = [] }
  const anLand = (t: string) => { d.blende(); if (d.modus() === 'frachter') d.setModus(''); d.setFuss({ x: KAI_AN.x, y: 0.1, z: KAI_AN.z, h: 0, sw: false }); d.say(t) }
  const ansRuder = () => { d.setModus('frachter'); setz(); melde(true) }
  const start = (k: FrachtJob): boolean => {
    if (job || d.andererJob()) { d.say('Du hast schon einen Auftrag auf See.'); return false }
    if (!d.ich().fuss) { d.say('Steig erst aus.'); return false }
    const info = FRACHT_JOBS.find((j) => j.k === k)!
    if (k === 'lotse') {
      const f = fremdVon('fern'); if (f && !f.ich && !f.frei) { d.say(`Hafenmeisterin: „Die Fernweh steuert gerade ${f.wer}. Versuch es gleich noch einmal!“`); return false }
      const z0 = freierPlatz('fern'), l = rinne(z0), s0 = Math.min(l.len - 200, 1050), i = l.d.findIndex((e) => e >= s0), a = l.p[i], b = l.p[i - 4]
      q = { x: a[0], z: a[1], h: Math.atan2(b[0] - a[0], b[1] - a[1]), v: 3 }; mein = 'fern'; vertaeut = null; schlepp = null
      torOrt = [860, 680, 500, 320, 150].map((e) => { const n = l.d.findIndex((o) => o >= e), A = l.p[n], B = l.p[n - 3]; return { x: A[0], z: A[1], h: Math.atan2(B[0] - A[0], B[1] - A[1]) } })
      torOrt.forEach((o, n) => tore[n].forEach((b2, e) => { const w = e ? -36 : 36; b2.position.set(o.x + Math.cos(o.h) * w, SEA_Y, o.z - Math.sin(o.h) * w); b2.visible = true }))
      job = { k, ph: 0, t: 0, n: 0, platz: z0, ladung: 100, stapel: 0, tore: [] }; setz(); frachterTick(jetzt(), 0, d.ich()); d.blende(); const w = vomSchiff({ ...lageVon('fern'), art: 'frachter' }, 0, CB.z1 - 3.4); d.setFuss({ x: w.x, y: CB.y + 0.05, z: w.z, h: q.h, sw: false }); ansRuder(); d.ton('schiffshorn', 0)
      d.say(`Du steuerst die „MS Fernweh“! Platz ${PLAETZE.find((p) => p.z === z0)?.nr} ist frei. Fahr zwischen den Bojen durch. W/S Fahrt, A/D Ruder, C Ansicht.`); return true
    }
    const l = yardStacks(), p = d.ich(); let s = l.findIndex((o) => o.rand); for (let i = 0; i < 60; i++) { const n = Math.floor(Math.random() * l.length); if (!l[n].rand) continue; s = n; if (Math.hypot(l[s].x - p.x, l[s].z - p.z) > 140 && Math.hypot(l[s].x - p.x, l[s].z - p.z) < 460) break }
    job = { k, ph: 0, t: 0, n: 0, platz: 0, ladung: 100, stapel: s, tore: [] }; d.ton('open', 0); d.say(info.text); return true
  }
  const fertig = (t: string) => { const j = job; job = null; weg(); d.ton('pick', 0); d.say(t); if (j) { d.lohn(j.k === 'klau' ? 'Frachter verkauft' : FRACHT_JOBS.find((o) => o.k === j.k)!.titel); if (j.k !== 'klau') d.fertig(j.k) } }
  const stop = (t = 'Auftrag abgebrochen.') => { const an = !!anBord(); job = null; weg(); lass(); if (an) anLand(t); else d.say(t) }

  /** Poller, an dem man gerade steht und dessen Leine noch fest ist */
  const amPoller = (): number => { if (job?.k !== 'klau' || job.ph !== 1 || !mein) return -1; const p = d.ich(); if (Math.abs(p.y - DECK.top) > 1.4) return -1; const r = insSchiff({ ...lage()!, art: 'frachter' }, p.x, p.z); return POLLER.findIndex((o, i) => !leinen[i] && Math.hypot(o.s - r.s, o.f - r.f) < 3) }
  const hinweis = (): string | null => {
    if (d.modus() === 'frachter') return schlepp ? null : amZiel() ? (job!.k === 'lotse' ? 'Schlepper rufen und anlegen (G)' : 'Schiff den Schmugglern übergeben (G)') : null
    if (d.modus()) return null
    if (amStapel()) return 'Container aufbrechen (G)'
    { const i = amPoller(); if (i >= 0) return `${POLLER[i].t} losmachen (G)` }
    if (beiMeisterin()) return job ? 'Auftrag abbrechen (G)' : d.andererJob() ? null : `${FRACHT_JOBS[naechster % FRACHT_JOBS.length].titel} (G)`
    const f = amRuder(); if (!f) return null; if (f.id === mein) return vertaeut || schlepp || (job?.k === 'klau' && job.ph < 2) ? null : wachen.wach() && job?.k === 'klau' ? null : 'Ans Ruder (G)'
    const a = fremdVon(f.id); return (a && !a.frei) || job || d.andererJob() ? null : 'Frachter klauen (G)'
  }
  const taste = (): boolean => {
    if (!hinweis()) return false
    if (d.modus() === 'frachter') {
      if (job!.k === 'lotse') { schlepp = { a: { x: q.x, z: q.z, h: q.h }, z0: job!.platz, t: 0 }; q.v = 0; d.ton('schiffshorn', 0); d.say('Die Schlepper übernehmen und ziehen dich an den Platz.') }
      else { lass(); fertig('„Gutes Schiff! Hier ist dein Anteil.“ Ein Schnellboot bringt dich an Land.'); anLand('Ein Schnellboot hat dich an Land gebracht.') }
      return true
    }
    if (amStapel()) { d.ton('jam', 0); fertig(['Volltreffer! Kisten voller geklauter Handys. Der Zoll zahlt dir eine Belohnung.', 'Gefunden! Falsche Turnschuhe bis unter die Decke. Der Zoll zahlt dir eine Belohnung.', 'Gefunden! Ein gestohlener Sportwagen. Der Zoll zahlt dir eine Belohnung.'][Math.floor(Math.random() * 3)]); return true }
    if (beiMeisterin()) { if (job) stop(); else start(FRACHT_JOBS[naechster++ % FRACHT_JOBS.length].k); return true }
    { const i = amPoller(); if (i >= 0) { leinen[i] = true; d.ton('open', 0); if (leinen.every(Boolean)) { job!.ph = 2; d.say('Alle Leinen los! Zurück auf die Brücke ans Ruder.') } else d.say(`${POLLER[i].t} ist los. Jetzt die ${POLLER[1 - i].t}!`); return true } }
    const f = amRuder()!; if (f.id === mein) { if (job?.k === 'klau' && job.ph === 2) { job.ph = 3; los = amKai ? 9 : 0; enterT = ENTER; enterN = 0; d.stern(4); d.ton('schiffshorn', 0); d.say('Volle Fahrt! Polizeiboote und die Marine sind unterwegs. Bring das Schiff zum Boot der Schmuggler.') } ansRuder(); return true }
    mein = f.id; q = { x: f.x, z: f.z, h: f.h, v: f.v }; los = 0; vertaeut = null; schlepp = null; job = { k: 'klau', ph: 0, t: 0, n: 0, platz: 0, ladung: 100, stapel: 0, tore: [] }; amKai = f.fest; leinen = f.fest ? [false, false] : [true, true]; setz(); melde(true); d.stern(2); d.ton('alarm', 0); wachen.weg(); for (const s of [-7, 7]) wachen.neu(s, CB.z0 + 1.2, CB.y, 3)
    d.say(`Alarm auf der „${f.name}“! Bleib am Ruder, bis der Motor läuft, und wehr die Wachen ab.`); return true
  }
  const raus = () => { if (schlepp) { d.say('Warte, bis das Schiff fest liegt.'); return } d.setModus(''); const f = lage(); if (f) { const w = vomSchiff({ ...f, art: 'frachter' }, -2.6, CB.z1 - 4); d.setFuss({ x: w.x, y: CB.y + 0.05, z: w.z }) } d.say('Ruder losgelassen. Das Schiff treibt aus.') }
  const frei = (x: number, z: number): boolean => inSea(x, z, 2) && !bootStoss(x, z, 1) && !FRACHTER.some((f) => f.id !== mein && inRumpf(f, x, z, 1))

  const tick = (dt: number, sec: number) => {
    const p = d.ich(), jz = jetzt(); sendT -= dt; stossT = Math.max(0, stossT - dt); hupT = Math.max(0, hupT - dt); if (job) job.t += dt
    const bord = anBord(), rel = bord ? insSchiff({ ...bord, art: 'frachter' }, p.x, p.z) : null, h0 = bord?.h ?? 0
    if (mein) {
      if (schlepp) {
        schlepp.t += dt / 18; const n = anlegen(schlepp.a, schlepp.z0, schlepp.t); q = { ...n, v: 0 }
        if (schlepp.t >= 1) { vertaeut = { z0: schlepp.z0, seit: jz }; schlepp = null; if (job) { job.ph = 1; job.t = 0 } weg(); if (d.modus() === 'frachter') { d.setModus(''); const w = vomSchiff({ x: q.x, z: q.z, h: 0, v: 0, art: 'frachter' }, 0, CB.z0 + 3); d.setFuss({ x: w.x, y: CB.y + 0.05, z: w.z, h: 0 }) } d.ton('schiffshorn', 0); d.say('Festgemacht! Der Hafenkran entlädt jetzt dein Schiff. Mit dem Aufzug hinten kommst du aufs Deck.'); melde(true) }
      } else if (!vertaeut) {
        const e = d.modus() === 'frachter' ? d.eingabe() : { gas: 0, dreh: 0 }
        if (job?.k === 'klau' && job.ph < 3) q.v = 0
        else if (los > 0) { los -= dt; q = { ...q, x: q.x + 7 * dt, h: q.h + 0.03 * dt } }
        else { const r = steuern(q, e, dt, frei); q = r.q; if (r.hit > 0.8 && stossT <= 0) { stossT = 2; d.ton('crash', 10); if (job) { job.ladung = Math.max(0, job.ladung - r.hit * 5); d.say(job.ladung > 0 ? `Rums! Ladung noch ${Math.ceil(job.ladung)} %.` : 'Die Ladung ist hin!') } } }
        for (const m of MINEN) if (stossT <= 0 && inRumpf({ ...lageVon(mein), ...q }, m.x, m.z, 1)) { stossT = 8; d.ton('bigboom', 10); q.v *= 0.4; if (job) job.ladung = Math.max(0, job.ladung - 30); d.say('Eine Seemine! Halt dich an die Bojen.') }
        if (job?.k === 'lotse') torOrt.forEach((o, i) => { if (job!.tore.includes(i)) return; const dx = q.x - o.x, dz = q.z - o.z; if (Math.abs(dx * Math.cos(o.h) - dz * Math.sin(o.h)) < 36 && Math.abs(dx * Math.sin(o.h) + dz * Math.cos(o.h)) < 40) { job!.tore.push(i); d.ton('pick', 0); for (const b of tore[i]) b.visible = false } })
        if (job && job.ladung <= 0) { stop('Das Schiff ist zu stark beschädigt. Schlepper holen es ab.'); return }
      }
      setz(); melde()
      if (vertaeut && job?.k === 'lotse') { const n = hub(jz - vertaeut.seit, 6, true).n; job.n = n; if (n >= LADUNG) { const g = job.tore.length, l = Math.round(job.ladung); lass(); fertig(`Alles entladen! Ladung ${l} %, Bojentore ${g} von ${torOrt.length || 5}.${l >= 95 && g >= 5 ? ' Perfekte Fahrt!' : ''}`) } }
      if (job?.k === 'klau' && !vertaeut) {
        const L = { ...lage()!, art: 'frachter' as const }, r = insSchiff(L, p.x, p.z), oben = Math.abs(p.y - CB.y) < 1.5
        if (job.ph === 0) { const da = oben && Math.hypot(r.s, r.f - (CB.z1 - 3.4)) < 3.4; job.n = Math.max(0, Math.min(MOTOR, job.n + (da ? dt : -dt * 0.5))); if (job.n >= MOTOR) { if (leinen.every(Boolean)) { job.ph = 2; d.say('Der Motor läuft! Ans Ruder mit dir.') } else { job.ph = 1; for (const o of POLLER) for (const e of [-4, 5]) wachen.neu(o.s, o.f + e, DECK.top, 1); d.ton('schiffshorn', 0); d.say('Der Motor läuft! Jetzt runter an Deck: Mach Bugleine und Heckleine los. Vorsicht, Wachen!') } } }
        else if (job.ph === 3) { enterT -= dt; if (enterT <= 0 && enterN < 3) { enterN++; enterT = ENTER + 8; for (let i = 0; i <= enterN; i++) wachen.neu(-8 + i * (16 / enterN), CB.z0 + 1.2, CB.y, 3.5); d.ton('alarm', 0); d.say('Ein Enterkommando ist auf der Brücke! Lass das Ruder los (X) und wehr dich!') } }
        wachen.tick(dt, L)
      }
      if (!p.ok && job) { stop('Der Auftrag im Hafen ist abgebrochen.') }
      else if (job && !vertaeut && !bord && d.modus() !== 'frachter' && Math.hypot(p.x - q.x, p.z - q.z) > 200) { job = null; weg(); lass(); d.say('Du hast das Schiff verlassen. Schlepper holen es ab.') }
    }
    frachterTick(jz, dt, p)
    // wer an Bord steht, fährt mit
    if (bord && rel) {
      const pl = fahrplan(bord.id, jz - verspaetung(bord.id))
      if (!bord.da) anLand('Das Schiff fährt aufs offene Meer. Ein Lotsenboot hat dich zurückgebracht.')
      else {
        const w = vomSchiff({ ...bord, art: 'frachter' }, rel.s, rel.f); if (d.modus() === 'frachter' && bord.id === mein) { const r = vomSchiff({ ...bord, art: 'frachter' }, 0, CB.z1 - 3.4); d.setFuss({ x: r.x, y: CB.y + 0.02, z: r.z, h: bord.h, sw: false }) } else if (Math.abs(w.x - p.x) + Math.abs(w.z - p.z) > 1e-4) d.setFuss({ x: w.x, z: w.z, h: p.h + bord.h - h0 })
        if (bord.id !== mein && pl.liegt && pl.rest < 25 && bord.fest && warn !== `${bord.id}${Math.floor((jz + pl.rest) / 60)}`) { warn = `${bord.id}${Math.floor((jz + pl.rest) / 60)}`; d.say(`Die „${bord.name}“ legt gleich ab! Du kannst mitfahren oder über die Gangway gehen.`) }
      }
    }
    // Schiffshorn beim Ablegen und Einlaufen
    if (hupT <= 0) for (const f of FRACHTER) { const pl = fahrplan(f.id, jz - verspaetung(f.id)), e = Math.hypot(p.x - f.x, p.z - f.z); if (f.id !== mein && f.da && e < 650 && ((pl.liegt && pl.rest < 1) || (!pl.liegt && Math.abs(pl.rest - WEG * 0.45) < 0.5))) { hupT = 5; d.ton('schiffshorn', e * 0.25) } }
    d.pose(frau, 0, 0); { const e = Math.hypot(p.x - MEISTERIN.x, p.z - MEISTERIN.z); if (e < 14) { const a = Math.atan2(p.x - MEISTERIN.x, p.z - MEISTERIN.z); frau.rotation.y += Math.atan2(Math.sin(a - frau.rotation.y), Math.cos(a - frau.rotation.y)) * Math.min(1, dt * 4) } tafelT -= dt; if (tafelT <= 0 && e < 90) { tafelT = 1; tafelMal() } }
    if (job?.k === 'schmuggel') {
      const s = yardStacks()[job.stapel], e = Math.hypot(p.x - s.x, p.z - s.z), n = kl(1 - e / 170); job.n = n; piep -= dt; if (piep <= 0) { piep = 0.18 + (1 - n) * 1.7; if (n > 0) d.ton('msg', (1 - n) * 26) }
      if (job.t > SUCHZEIT) { job = null; d.say('Zu spät! Die Schmuggler haben die Ware abgeholt.') } else if (!p.ok) { job = null; d.say('Der Auftrag im Hafen ist abgebrochen.') }
    }
    const z = job && !vertaeut && !schlepp ? (job.k === 'lotse' ? { x: 940, z: job.platz } : job.k === 'klau' && job.ph === 3 ? HEHLER_SEE : null) : null; ring.visible = !!z; if (z) { ring.position.set(z.x, SEA_Y + 1 + Math.sin(sec * 2) * 0.3, z.z); (ring.material as T.MeshBasicMaterial).color.setHex(amZiel() ? 0x34d399 : 0xfacc15) }
    schm.visible = job?.k === 'klau'; if (schm.visible) { schm.position.set(HEHLER_SEE.x, SEA_Y + 0.15 + Math.sin(sec * 1.3) * 0.15, HEHLER_SEE.z); schm.rotation.set(0, sec * 0.05, Math.sin(sec) * 0.04) }
    for (const t of tore) for (const b of t) if (b.visible) b.rotation.set(Math.sin(sec * 1.1 + b.position.x) * 0.07, 0, Math.cos(sec * 0.9 + b.position.z) * 0.07)
  }
  const ziel = (): Punkt | null => { if (!job) return null; if (job.k === 'schmuggel' || vertaeut || schlepp) return null; if (job.k === 'klau') { if (job.ph === 1) { const o = POLLER[leinen[0] ? 1 : 0]; return vomSchiff({ ...lage()!, art: 'frachter' }, o.s, o.f) } return job.ph < 3 ? null : HEHLER_SEE } const i = torOrt.findIndex((o, n) => !job!.tore.includes(n) && o.x < q.x + 20); return i >= 0 ? torOrt[i] : { x: 940, z: job.platz } }
  const ui = (): EinsatzUi | null => {
    if (!job) return null; const S = (l: Array<[string, boolean]>) => { const n = l.findIndex(([, ok]) => !ok); return l.map(([t, ok], k) => ({ t, ok, jetzt: k === n })) }, kmh = `${Math.round(Math.abs(q.v) * 3.6)} km/h`
    if (job.k === 'schmuggel') return { titel: 'Schmuggelware', frage: false, rest: Math.max(0, Math.round(SUCHZEIT - job.t)), funk: `Signal ${Math.round(job.n * 100)} %`, schritte: S([['Folge dem Piepen zum richtigen Stapel', job.n > 0.93], ['Brich den Container auf', false]]), stand: Math.round(job.n * 100) }
    if (job.k === 'klau' && job.ph < 3) return { titel: 'Frachter klauen', frage: false, rest: 0, funk: `${wachen.wach() ? `${wachen.wach()} Wachen an Bord` : 'Keine Wachen in Sicht'}${job.ph === 0 ? ` · Motor ${Math.round((job.n / MOTOR) * 100)} %` : ''}`, schritte: S([['Bleib am Ruder, bis der Motor läuft', job.ph > 0], [`Mach die Leinen an Deck los (${leinen.filter(Boolean).length}/2)`, job.ph > 1], ['Geh zurück ans Ruder', false]]), stand: Math.round(job.ph === 0 ? (job.n / MOTOR) * 40 : job.ph === 1 ? 40 + leinen.filter(Boolean).length * 25 : 95) }
    if (job.k === 'klau') return { titel: 'Frachter geklaut', frage: false, rest: 0, funk: `${kmh} · Rumpf ${Math.ceil(job.ladung)} %`, schritte: S([['Fahr zum Boot der Schmuggler', Math.hypot(q.x - HEHLER_SEE.x, q.z - HEHLER_SEE.z) < 105], ['Bremse und übergib das Schiff', false]]), stand: Math.round(kl(1 - Math.hypot(q.x - HEHLER_SEE.x, q.z - HEHLER_SEE.z) / 700) * 100) }
    const nah = Math.hypot(q.x - 930, q.z - job.platz) < 115
    return { titel: 'Frachter einlaufen', frage: false, rest: 0, funk: vertaeut ? `Container ${job.n}/${LADUNG} an Land` : `${kmh} · Ladung ${Math.ceil(job.ladung)} % · Tore ${job.tore.length}/${torOrt.length}`, schritte: S([[`Fahr zum freien Platz ${PLAETZE.find((o) => o.z === job!.platz)?.nr}`, nah || job.ph > 0 || !!schlepp], ['Bremse im gelben Ring und ruf die Schlepper', job.ph > 0 || !!schlepp], ['Warte, bis der Kran entladen hat', false]]), stand: vertaeut ? Math.round((job.n / LADUNG) * 100) : Math.round(kl(1 - (q.x - DREH_X) / 1000) * 60) }
  }
  /** Kamera am Ruder: Brücke oder von schräg hinten */
  const kamera = (cam: T.PerspectiveCamera, b: { orbit: number; pitch: number; ego: boolean }): void => {
    const f = lage()!, a = f.h + b.orbit, L = { ...f, art: 'frachter' as const }; cam.up.set(0, 1, 0)
    if (b.ego) { const w = vomSchiff(L, -1.6, CB.z1 - 0.9); cam.position.set(w.x, CB.y + 1.95, w.z); cam.lookAt(w.x + Math.sin(a) * 60, CB.y + 1.95 + Math.sin(b.pitch - 0.12) * 60, w.z + Math.cos(a) * 60); cam.fov = 70 }
    else { const R = 165, c = Math.cos(b.pitch); cam.position.set(f.x - Math.sin(a) * R * c, Math.max(6, 58 - Math.sin(b.pitch) * R), f.z - Math.cos(a) * R * c); cam.lookAt(f.x + Math.sin(a) * 60, 6 + Math.sin(b.pitch) * 40, f.z + Math.cos(a) * 60); cam.fov = 60 }
  }
  const net = (raw: unknown) => { const m = raw as { id?: unknown; x?: unknown; z?: unknown; h?: unknown; v?: unknown; p?: unknown; s?: unknown; n?: unknown } | null; if (!m || typeof m !== 'object') return; const id = FRACHTER.find((f) => f.id === m.id)?.id, ok = (v: unknown, g: number): v is number => typeof v === 'number' && Number.isFinite(v) && Math.abs(v) <= g; if (!id || !ok(m.x, 4000) || !ok(m.z, 4000) || !ok(m.h, 1e4) || !ok(m.v, 20)) return; uebernimm(id, { x: m.x, z: m.z, h: m.h, v: m.v, platz: PLAETZE.some((q2) => q2.z === m.p) ? (m.p as number) : null, seit: ok(m.s, 1e11) ? Math.min(jetzt(), m.s) : 0 }, typeof m.n === 'string' ? m.n.slice(0, 24) : 'jemand', false, jetzt()) }
  return { tick, hinweis, taste, raus, ziele: wachen.ziele, /** Fahrt des Schiffs, das man gerade steuert */ steuert: (): { v: number } | null => (d.modus() === 'frachter' ? { v: q.v } : null), start, stop, ziel, ui, kamera, net, im: () => !!job, job: () => job?.k ?? '', kranFrei: (id: FrachterId): string | null => { const f = lageVon(id), pl = fahrplan(id, jetzt() - verspaetung(id)); return f.fest && f.z === pl.z ? null : `Der Liegeplatz ist leer. Das Schiff ist in ${minuten(pl.rest)} wieder da.` }, stand: () => ({ job, q, mein, vertaeut, schlepp: !!schlepp }), dispose: () => { allesFrei() } }
}
