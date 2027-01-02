import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { baueHummel, baueRakete, type RaketenBau } from './auroraMesh'
import { baueIssInnen, baueSchiffInnen, type InnenBau } from './allInnen'
import { baueErde, bauePlanet, baueSterne } from './erdeMesh'
import { baueIss, stationsStoffe, type IssBau, type Stoffe } from './issMesh'
import { FLIGHT, ISS_POS, reise, targetById, type Target } from './space'
import { makeBasen, type BasenDeps } from './basenSys'
import { istBasis } from './basen'
import { HIMMEL } from './basenMesh'
import { ALL_LVL, ALL_ORT, ANTENNE, DOCK, HV, MISSION, N3, TIEF, allOrt, fliegSchritt, pannenPlan, stoerung, teilBei, weiter, type AllOrt, type Flieger, type StoerId } from './weltraum'
type THREE = typeof T
type G = T.Group
export interface Flug { t: number; tg: Target; von: string; dauer: number; saat: number; plan: ReadonlyArray<{ t: number; id: StoerId }> }
export interface AllDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; lvl: number; fuss: boolean; ok: boolean }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number; sw?: boolean }) => void; figur: (n: number, name: string) => G; pose: (m: G, ph: number, sp: number) => void
  say: (t: string) => void; ton: (k: 'open' | 'pick' | 'jam' | 'alarm' | 'rocket' | 'zisch' | 'msg' | 'jubel' | 'bigboom' | 'heavy' | 'punch', d: number) => void; blende: () => void; heil: (n: number) => void; lohn: (c: number, t: string) => void; senden: (p: Record<string, unknown>) => void
  anzug: (an: boolean) => void; /** Rechenaufgabe stellen; ruft bei richtiger Antwort zurück */ rechnen: (titel: string, ok: () => void, /** Frage schließt sich, sobald das nicht mehr gilt */ gilt?: () => boolean) => void; /** erforschte Proben auf dem Mond */ proben: () => number; fertig: (k: string) => void
  eingabe: () => { gas: number; dreh: number; hub: number; schnell: boolean }; blick: () => { dreh: number; nick: number }; /** Ausstieg: wo die Rakete steht */ draussen: (loc: string) => { x: number; y: number; z: number; h: number }; /** Privatschiff wieder besteigen */ privat: (p: { x: number; y: number; z: number; h: number }) => void
  aussen: BasenDeps['aussen']; wund: (n: number) => void; rover: () => boolean
  /** Hummel oder Raumspaziergang: andere Tasten zeigen */ steuert: (an: boolean) => void; start: (id: string) => void; flug: () => Flug | null; loc: () => string; /** Zielwahl im Cockpit */ ziele: (an: boolean) => void
}
const FAKTEN = ['Die ISS fliegt 28.000 km/h schnell, 16-mal am Tag um die Erde.', 'Die echte ISS ist so groß wie ein Fußballfeld und wiegt über 400 Tonnen.', 'Seit November 2000 ist immer jemand an Bord der ISS.', 'Auf der ISS geht alle 90 Minuten die Sonne auf.', 'Astronauten trainieren zwei Stunden am Tag, weil ihre Muskeln sonst schwach werden.', 'Das Trinkwasser an Bord wird zum großen Teil aus Schweiß, Atemluft und Urin gewonnen.']
interface Platz { o: AllOrt; u: number; v: number; y?: number; r: number; t: () => string | null; tu: () => void }
/** Alles, was man im Raumschiff und auf der ISS erlebt: Räume, Aussicht, Pannen, Mondmission und die „Hummel“ */
export function makeWeltraum(d: AllDeps) {
  const { THREE } = d, root = new THREE.Group(); root.name = 'Weltraum'; root.visible = false; root.userData.neu = true; d.scene.add(root)
  const basen = makeBasen({ ...d, root })
  let S: Stoffe | null = null, schiff: { g: G; innen: InnenBau; erde: ReturnType<typeof baueErde>; ziel: Map<string, T.Object3D>; wolken: G } | null = null, iss: { g: G; bau: IssBau; innen: InnenBau; erde: ReturnType<typeof baueErde>; rakete: RaketenBau; hummel: ReturnType<typeof baueHummel>; eva: G } | null = null, sterne: G | null = null
  let uhr = 0, gaerten = 1, chili = 0.9, kaputt = new Set<StoerId>(), behoben = 0, verpasst = 0, gewarnt = new Map<StoerId, number>(), arbeit: { id: StoerId; t: number } | null = null, mission = -1, warFlug: Flug | null = null, modus: '' | 'hummel' | 'eva' = '', f: Flieger = { u: 0, v: 0, y: 0, h: 0, vu: 0, vv: 0, vy: 0, nick: 0, roll: 0 }, antenneT = -1, antenneOk = false, ruckel = 0, warnT = 0, privatWeg = false, fakt = 0, sonne = 0, sonneZiel = 0, zielAn = false, dankT = 0, camDreh = 0
  const stoffe = () => (S ??= stationsStoffe(THREE)), himmel = () => { if (!sterne) { sterne = baueSterne(THREE, 4300); root.add(sterne) } return sterne }
  const holeSchiff = () => {
    if (schiff) return schiff; const g = new THREE.Group(), o = ALL_ORT.schiff, innen = baueSchiffInnen(THREE, stoffe()), erde = baueErde(THREE), ziel = new Map<string, T.Object3D>(), wolken = new THREE.Group(); g.position.set(o.x, o.y, o.z); g.add(innen.g, erde.g, wolken)
    for (const id of ['mond', 'mars', 'venus', 'jupiter']) { const p = bauePlanet(THREE, id); p.visible = false; g.add(p); ziel.set(id, p) }
    const wm = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.16, depthWrite: false, fog: false }); for (let i = 0; i < 26; i++) { const m = new THREE.Mesh(new THREE.SphereGeometry(1, 10, 8), wm); m.userData.p = i; wolken.add(m) } wolken.visible = false; root.add(g); return (schiff = { g, innen, erde, ziel, wolken })
  }
  const holeIss = () => {
    if (iss) return iss; const g = new THREE.Group(), o = ALL_ORT.iss, s = stoffe(), bau = baueIss(THREE, s), innen = baueIssInnen(THREE, s, d.figur, d.pose), erde = baueErde(THREE), rakete = baueRakete(THREE), hummel = baueHummel(THREE), eva = new THREE.Group(); g.position.set(o.x, o.y, o.z)
    erde.g.scale.setScalar(2000); erde.g.position.y = -2125; erde.g.rotation.set(0.35, 1.9, 0.5); rakete.beine(0); rakete.schiff.rotation.x = -Math.PI / 2; rakete.schiff.position.z = 26; rakete.feuer(0, false, 0); bau.dock.add(rakete.schiff); bau.hummel.add(hummel.g); g.add(bau.g, innen.g, erde.g, eva); root.add(g); return (iss = { g, bau, innen, erde, rakete, hummel, eva })
  }
  const ort = (o: AllOrt, u: number, v: number, y = 0) => ({ x: ALL_ORT[o].x + u, y: ALL_ORT[o].y + y, z: ALL_ORT[o].z + v })
  const lokal = () => { const p = d.ich(); if (p.lvl !== ALL_LVL) return null; const o = allOrt(p.x), c = ALL_ORT[o]; if (istBasis(o)) return null; return { o, u: p.x - c.x, v: p.z - c.z, y: p.y - c.y } }
  const hin = (o: AllOrt, u: number, v: number, h: number, y = 0) => { d.blende(); d.setFuss({ ...ort(o, u, v, y), h, lvl: ALL_LVL, sw: false }) }
  const schrittFertig = (id: string) => { const n = weiter(mission, id); if (n === mission) return; mission = n; d.ton('pick', 0); if (mission >= MISSION.length) { mission = -1; antenneOk = false; d.ton('jubel', 0); d.say('Mondmission geschafft! Willkommen zurück auf der Erde, Astronaut!'); d.lohn(400, 'Mondmission'); d.fertig('mondmission') } else d.say(`Geschafft! Als Nächstes: ${MISSION[mission].t}.`) }
  /* ---------- Ein- und Aussteigen ---------- */
  const anBord = () => { holeSchiff(); d.ton('open', 0); d.anzug(false); hin('schiff', -3.3, 0, Math.PI / 2); if (mission < 0 && d.loc() === 'erde') { mission = 0; d.say('Willkommen an Bord der „Aurora“! Deine Mondmission beginnt: Geh nach vorn ins Cockpit.') } else d.say('Willkommen an Bord der „Aurora“. Vorn ist das Cockpit, hinten der Maschinenraum.') }
  const aussteigen = () => {
    if (d.flug()) { d.say('Während des Flugs bleibt die Luke zu!'); return } const l = d.loc(); d.ton('open', 0)
    if (l === 'iss') { holeIss(); privatWeg = false; hin('iss', 0, 17.2, Math.PI); d.say('Willkommen auf der ISS! Blaue Griffe, Schilder über den Luken: Schau dich um.'); return }
    const p = d.draussen(l); d.blende(); d.setFuss({ ...p, lvl: 0, sw: false }); if (l !== 'erde') { d.anzug(true); d.say(`${targetById(l)?.name ?? 'Station'}: Du bist draußen. Zurück ins Schiff mit G.`) } else d.say('Zurück auf der Erde. Der Aufzug am Turm bringt dich nach unten.'); if (l === 'mond1') schrittFertig('mond')
  }
  const vonIss = () => { d.ton('open', 0); if (privatWeg) { privatWeg = false; d.blende(); d.privat({ x: ISS_POS.x + 24, y: ISS_POS.y + 16, z: ISS_POS.z + 40, h: 0.5 }); return } if (d.loc() !== 'iss') { d.say('Hier ist gerade kein Schiff angedockt.'); return } hin('schiff', -3.3, 0, Math.PI / 2) }
  /* ---------- Hummel und Weltraumspaziergang ---------- */
  const losfliegen = (m: 'hummel' | 'eva') => { holeIss(); modus = m; d.steuert(true); camDreh = 0; f = m === 'hummel' ? { u: DOCK.u, v: DOCK.v, y: DOCK.y + 2.4, h: 0, vu: 0, vv: 0, vy: 2, nick: 0, roll: 0 } : { u: -11, v: 0, y: 1.2, h: -Math.PI / 2, vu: -1, vv: 0, vy: 0, nick: 0, roll: 0 }; d.blende(); d.ton('zisch', 0); if (m === 'eva') d.anzug(true); d.say(m === 'hummel' ? 'Du steuerst die „Hummel“: Gas und Bremse, lenken, E hoch, R runter. Zurück zum gelben Ring und X zum Andocken.' : 'Weltraumspaziergang! Dein Rucksack hat Düsen: Gas und Bremse, lenken, E hoch, R runter. X: zurück in die Schleuse.') }
  const nahDock = () => Math.hypot(f.u - DOCK.u, f.v - DOCK.v, f.y - DOCK.y) < 13
  const andocken = (): boolean => { if (!modus) return false; if (modus === 'hummel' && !nahDock()) { d.say('Flieg erst näher an den gelben Ring oben auf der Station, dann X.'); return true } const m = modus; modus = ''; d.steuert(false); antenneT = -1; if (m === 'eva') d.anzug(false); d.ton('open', 0); hin('iss', m === 'hummel' ? 0.3 : -6.6, m === 'hummel' ? 13.2 : 0, m === 'hummel' ? 0 : Math.PI / 2); return true }
  const nahAntenne = () => Math.hypot(f.u - ANTENNE.u, f.v - ANTENNE.v, f.y - ANTENNE.y) < 9
  /* ---------- Was G wo macht ---------- */
  const fertigReparieren = (id: StoerId, netz = true) => { if (!kaputt.has(id)) return; kaputt.delete(id); behoben++; d.ton('pick', 0); d.say(stoerung(id).fertig); if (netz) d.senden({ k: 'fix', i: id }) }
  const plaetze: Platz[] = [
    { o: 'schiff', u: -3.7, v: 0, r: 0.95, t: () => (d.flug() ? null : d.loc() === 'iss' ? 'Zur ISS hinüber (G)' : 'Aussteigen (G)'), tu: aussteigen },
    { o: 'schiff', u: 0.75, v: 2.6, r: 1.5, t: () => 'Astronautennudeln essen (G)', tu: () => { d.heil(50); d.ton('pick', 0); d.say('Lecker! Und aus dem Fenster sieht man das ganze Weltall. +50 Leben') } },
    { o: 'schiff', u: -1.4, v: -2.1, r: 0.9, t: () => 'In die Koje legen (G)', tu: () => { d.blende(); d.heil(100); d.say('Kurz die Augen zu. Du bist wieder fit.') } },
    { o: 'schiff', u: 0, v: -9.3, r: 1, t: () => 'Reaktor ansehen (G)', tu: () => d.say('Der Antrieb läuft. Wird er rot, braucht er Kühlmittel!') },
    { o: 'iss', u: 0, v: 19.6, r: 1, t: () => (privatWeg ? 'Zurück in dein Raumschiff (G)' : d.loc() === 'iss' ? 'Zurück in die Aurora (G)' : null), tu: vonIss },
    { o: 'iss', u: 0, v: 13.7, r: 1, t: () => 'Hoch in die „Hummel“ (G)', tu: () => losfliegen('hummel') },
    { o: 'iss', u: -7.3, v: 0, r: 0.9, t: () => 'Raumanzug an und hinaus (G)', tu: () => losfliegen('eva') },
    { o: 'iss', u: N3, v: 0, r: 0.75, t: () => 'Hinunter in die Cupola (G)', tu: () => { hin('iss', N3, 0, 0, -3.25); d.ton('open', 0); d.say('Die Cupola: sieben Fenster, und unter dir die ganze Erde.') } },
    { o: 'iss', u: N3, v: 0, y: -3.25, r: 1.6, t: () => 'Wieder hinauf (G)', tu: () => hin('iss', N3 - 1.4, 0, -Math.PI / 2) },
    { o: 'iss', u: 0, v: -24, r: 0.8, t: () => 'Hinunter ins Labor Nauka (G)', tu: () => { hin('iss', 0, -20.3, Math.PI, TIEF); d.ton('open', 0) } },
    { o: 'iss', u: 0, v: -19.2, y: TIEF, r: 0.9, t: () => 'Zurück nach Swesda (G)', tu: () => hin('iss', 0, -22.6, 0) },
    { o: 'iss', u: 0, v: -28.9, y: TIEF, r: 1.2, t: () => 'Roboterarm ERA steuern (G)', tu: () => { d.ton('pick', 0); d.say('Der europäische Arm greift sich draußen ein Ersatzteil.') } },
    { o: 'iss', u: 0, v: -28, r: 1.2, t: () => 'Bordcomputer (G)', tu: () => { d.ton('msg', 0); sonneZiel = (sonneZiel + 0.125) % 1; d.say(`Bordcomputer: Höhe 418 km, Tempo 27.600 km/h. Die Solarflügel drehen sich zur Sonne. ${FAKTEN[fakt++ % FAKTEN.length]}`) } },
    { o: 'iss', u: 0.3, v: 7.8, r: 1.1, t: () => (MISSION[mission]?.id === 'labor' ? 'Mondproben untersuchen (G)' : 'Durchs Labormikroskop schauen (G)'), tu: () => { if (MISSION[mission]?.id === 'labor') d.rechnen('Mondprobe: Messwert', () => { d.say('In der Probe steckt Titan! Das freut die Forscher auf der Erde.'); schrittFertig('labor') }); else { d.ton('pick', 0); d.say('Kristalle, die nur in der Schwerelosigkeit so gleichmäßig wachsen.') } } },
    { o: 'iss', u: 0, v: 6.15, r: 0.7, t: () => 'Aus dem Bodenfenster schauen (G)', tu: () => d.say('Unter dir zieht die Erde vorbei. In 90 Minuten bist du einmal herum.') },
    { o: 'iss', u: -7.3, v: HV, r: 1.3, t: () => (gaerten > 0.85 ? 'Salat ernten (G)' : 'Salat gießen (G)'), tu: () => { if (gaerten > 0.85) { gaerten = 0.05; d.heil(60); d.ton('pick', 0); d.say('Frischer Weltraumsalat! +60 Leben'); schrittFertig('salat') } else { gaerten = Math.min(1, gaerten + 0.25); d.ton('zisch', 0); d.say('Wasser in die Wurzelkissen. Man kann fast zusehen, wie es wächst.') } } },
    { o: 'iss', u: 9.6, v: HV, r: 1.2, t: () => (chili > 0.85 ? 'Chili ernten (G)' : 'Pflanzenlabor: Licht einstellen (G)'), tu: () => { if (chili > 0.85) { chili = 0.05; d.heil(40); d.say('Weltraum-Chili. Scharf! +40 Leben') } else { chili = Math.min(1, chili + 0.3); d.say('Mehr rotes Licht, mehr Wachstum.') } d.ton('pick', 0) } },
    { o: 'iss', u: 12.5, v: HV, r: 1, t: () => 'Aus dem Fenster schauen (G)', tu: () => d.say('Draußen liegt das Außendeck von Kibo. Dort stehen Versuche direkt im Weltall.') },
    { o: 'iss', u: 8.3, v: -0.5, r: 0.9, t: () => 'Aufs Laufband (G)', tu: () => { d.heil(20); d.ton('punch', 0); d.say('Mit Gummibändern festgeschnallt läufst du an der Wand. Eine Erdrunde in 90 Minuten!') } },
    { o: 'iss', u: 0.6, v: 1.8, r: 0.8, t: () => 'Essen warm machen (G)', tu: () => { d.heil(50); d.ton('pick', 0); d.say('Gulasch aus dem Beutel, und der Löffel schwebt. +50 Leben') } },
    { o: 'iss', u: 0.5, v: 17, r: 0.8, t: () => 'In die Schlafkabine (G)', tu: () => { d.blende(); d.heil(100); d.say('Im Schlafsack an der Wand geschlafen. Oben und unten gibt es hier nicht.') } },
    { o: 'iss', u: N3, v: 7.4, r: 1, t: () => 'Vorräte durchsuchen (G)', tu: () => { d.ton('pick', 0); d.say('Ersatzteile, Socken und eine Gitarre. Die spielt hier wirklich jemand.') } },
    { o: 'iss', u: N3, v: -5.4, r: 1, t: () => 'Gegen die Wand klopfen (G)', tu: () => { d.ton('punch', 0); d.say('BEAM wurde erst im All aufgeblasen. Die Wand aus Stoff hält Meteoriten aus.') } },
  ]
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || p.lvl !== ALL_LVL) return null; if (modus) return modus === 'hummel' && !antenneOk && nahAntenne() && antenneT < 0 ? { t: 'Antenne reparieren (G)', tu: () => { antenneT = 0; d.ton('jam', 0) } } : null
    const l = lokal()!; if (arbeit) return null
    if (l.o === 'schiff') for (const id of kaputt) { const s = stoerung(id); if (Math.hypot(l.u - s.u, l.v - s.v) < 1.35) return { t: `${s.tun} (G)`, tu: () => { if (s.s) { arbeit = { id, t: 0 }; d.ton('jam', 0) } else d.rechnen('Neuer Kurs', () => fertigReparieren(id), () => kaputt.has(id)) } } }
    let b: Platz | null = null, e = 99; for (const q of plaetze) if (q.o === l.o && Math.abs(l.y - (q.y ?? 0)) < 2.4 && q.t()) { const a = Math.hypot(l.u - q.u, l.v - q.v); if (a < q.r && a < e) { b = q; e = a } } return b ? { t: b.t()!, tu: b.tu } : null
  }
  const imCockpit = () => { const l = lokal(); return !!l && l.o === 'schiff' && l.v > 6.6 }
  /* ---------- Kamera ---------- */
  const v = new THREE.Vector3(), ziel = new THREE.Vector3()
  const kamera = (cam: T.PerspectiveCamera): boolean => {
    const l = lokal(); if (!l) return false
    const fl = d.flug(); if (fl && l.o === 'schiff' && fl.tg.id === 'iss') { // Andocken von außen ansehen
      const t = fl.t - FLIGHT.countdown - FLIGHT.liftoff - fl.dauer; if (t > 0 && t < FLIGHT.landing) { const k = t / FLIGHT.landing, c = ALL_ORT.iss; cam.up.set(0, 1, 0); cam.position.set(c.x + 62 - k * 26, c.y + 26 - k * 12, c.z + 74 - k * 22); cam.lookAt(c.x, c.y + 1, c.z + 34 - k * 14); return true } }
    if (!modus || !iss) return false; const b = d.blick(), h = f.h + b.dreh + camDreh, c = ALL_ORT.iss, e = modus === 'eva' ? 4.6 : 10.5, n = Math.max(-1.2, Math.min(1.2, b.nick)), lc = Math.cos(n); v.set(c.x + f.u - Math.sin(h) * e * lc, c.y + f.y + (modus === 'eva' ? 1.9 : 3.3) - Math.sin(n) * e, c.z + f.v - Math.cos(h) * e * lc); ziel.set(c.x + f.u + Math.sin(h) * 3, c.y + f.y + 0.6 + Math.sin(n) * 2, c.z + f.v + Math.cos(h) * 3); cam.up.set(0, 1, 0); cam.position.copy(v); cam.lookAt(ziel); return true
  }
  const glatt = (a: number, b: number, x: number) => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
  /** Himmel vor den Fenstern der Aurora: hängt nur von Ort und Flugzeit ab */
  const hintergrund = { r: 0, g: 0, b: 0 }
  const aussicht = (q: NonNullable<typeof schiff>, sek: number) => {
    const fl = d.flug(), loc = d.loc(), T1 = FLIGHT.countdown, T2 = T1 + FLIGHT.liftoff, t = fl?.t ?? 0, D = fl?.dauer ?? 1, k = fl ? Math.max(0, Math.min(1, (t - T2) / D)) : 0, von = fl ? fl.von : loc, nach = fl ? fl.tg.id : loc, pl = (id: string) => targetById(id)?.planet ?? ''
    const steig = fl && von === 'erde' ? glatt(0, 0.85, (t - T1) / FLIGHT.liftoff) : von === 'erde' ? 0 : 1, setz = fl ? Math.max(0, Math.min(1, (t - T2 - D) / FLIGHT.landing)) : 0, landen = fl && nach === 'erde' ? glatt(0.15, 1, (t - T2 - D) / FLIGHT.landing) : 0, luft = Math.max(1 - steig, landen)
    hintergrund.r = 0.42 * luft * luft; hintergrund.g = 0.66 * luft ** 1.5; hintergrund.b = 0.9 * luft
    if (sterne) sterne.visible = luft < 0.5
    // Erde: am Start riesig unter und hinter uns, dann immer kleiner
    const nahe = (x: number) => 1 / (1 + 26 * x), g0 = von === 'erde' ? nahe(k) : nach === 'erde' ? nahe(1 - k) : von === 'iss' ? (nach === 'mond1' || nach === 'iss' ? 1 : nahe(k)) : 0.035, hoch = luft > 0.97 && !(fl && t > T1 + 1), e = q.erde.g, isst = nach === 'iss' && !!fl, r = 2000 * (isst ? Math.max(0.62, g0) : g0)
    e.visible = !hoch; const seite = glatt(0.0, 0.25, 1 - g0); e.scale.setScalar(Math.max(40, r)); e.position.set((nach === 'erde' ? -300 : 2300) * seite, -2100 * (1 - seite) - 260 * seite, (nach === 'erde' ? 2600 : 300) * seite); e.rotation.set(0.35, 1.9, 0.5); q.erde.tick(sek)
    for (const [id, m] of q.ziel) { const an = pl(nach) === id, ab = pl(von) === id && von !== nach; m.visible = an || ab; if (!m.visible) continue; const a = fl ? (an ? nahe(1 - k) : nahe(k)) : 1, gr = id === 'jupiter' ? 1.25 : 1; m.scale.setScalar(1150 * a * gr + 16); if (!fl) m.position.set(0, -1150 * gr - 16 - 6, 0); else if (an) { const u = glatt(0.93, 1, k), s2 = glatt(0, 1, setz), ry = 1150 * gr + 16; m.position.set(0, (-1500 * u - 90 * a) * (1 - s2) - (ry + 6) * s2, 2700 * (1 - u * 0.75) * (1 - s2)) } else m.position.set(-400 * k, -300, -1500 - 1300 * k); m.rotation.y = sek * 0.004 + 1 }
    // Wolkenfetzen beim Aufstieg und bei der Landung auf der Erde
    const steht = !fl && loc === 'erde', w = steht || (luft > 0.12 && !!fl && t > T1 + 1.5); q.wolken.visible = w; if (steht) { q.wolken.children.forEach((m, i) => { const a = i * 2.4, r = 120 + (i % 7) * 34, z = ((i * 47 + sek * 1.5) % 420) - 210; m.position.set(Math.cos(a) > 0 ? r : -r, 6 + (i % 6) * 13, z); m.scale.set(26 + (i % 4) * 8, 5 + (i % 3) * 2, 34 + (i % 5) * 10) }) } else if (w) q.wolken.children.forEach((m, i) => { const a = (i * 2.4) % 6.283, z = 40 - ((sek * (landen ? 40 : 70) + i * 13) % 90); m.position.set(Math.cos(a) * (9 + (i % 5) * 4), Math.sin(a) * (7 + (i % 4) * 3), z); m.scale.set(3 + (i % 4), 2 + (i % 3), 5 + (i % 5)) })
  }
  const pannen = (fl: Flug | null, dt: number) => {
    if (fl !== warFlug) {
      if (fl && (!warFlug || fl.saat !== warFlug.saat)) { kaputt = new Set(); gewarnt = new Map(); behoben = 0; verpasst = 0; if (fl.tg.id === 'mond1') schrittFertig('start') }
      if (!fl && warFlug && lokal()?.o === 'schiff') { const z = warFlug.tg.id; for (const id of [...kaputt]) { kaputt.delete(id); verpasst++ } arbeit = null; if (z === 'mond1' && MISSION[mission]?.id === 'pannen') schrittFertig('pannen'); if (z === 'iss') schrittFertig('iss'); if (z === 'erde') schrittFertig('heim'); if (behoben + verpasst) { const n = behoben * 15; d.say(verpasst ? `Angekommen! ${behoben} Pannen behoben, den Rest flickt die Automatik.` : `Angekommen! Alle ${behoben} Pannen behoben, saubere Arbeit!`); if (behoben > 1) d.lohn(n, 'Flug der Aurora') } }
      warFlug = fl
    }
    if (!fl || lokal()?.o !== 'schiff') { arbeit = null; return } const t = fl.t - FLIGHT.countdown - FLIGHT.liftoff
    for (const q of fl.plan) if (t > q.t && !gewarnt.has(q.id) && t < fl.dauer - 3) { gewarnt.set(q.id, 0); kaputt.add(q.id); d.ton('alarm', 0); if (q.id === 'einschlag') { d.ton('bigboom', 18); ruckel = 0.6 } d.say(stoerung(q.id).warn) }
    if (arbeit) { const s = stoerung(arbeit.id), l = lokal()!; if (!kaputt.has(arbeit.id) || Math.hypot(l.u - s.u, l.v - s.v) > 1.6) arbeit = null; else { const a = Math.floor(arbeit.t * 2); arbeit.t += dt; if (Math.floor(arbeit.t * 2) !== a) d.ton(arbeit.id === 'brand' || arbeit.id === 'kuehlung' ? 'zisch' : 'jam', 3); if (arbeit.t >= s.s) { const id = arbeit.id; arbeit = null; fertigReparieren(id) } } }
    if (kaputt.size && (warnT -= dt) <= 0) { warnT = 9; d.ton('alarm', 14) }
  }
  const himmelFarbe = (id: keyof typeof HIMMEL) => { const c = new THREE.Color(HIMMEL[id]); return { r: c.r, g: c.g, b: c.b } }
  return {
    an: () => d.ich().lvl === ALL_LVL, ort: () => lokal()?.o ?? null, imSchiff: () => lokal()?.o === 'schiff', anBord, lenkt: () => !!modus, kamera, aktion, basen, hinweis: () => (basen.innen() ? basen.hinweis() : aktion()?.t ?? null), taste: () => { if (basen.innen()) return basen.taste(); const a = aktion(); if (!a) return false; a.tu(); return true },
    /** X */ raus: (): boolean => { if (basen.raus()) return true; if (modus) return andocken(); const l = lokal(); if (!l) return false; if (l.o === 'schiff' && Math.abs(l.v) < 2 && l.u < -2) { aussteigen(); return true } d.say(l.o === 'schiff' ? 'Die Ausstiegsluke ist links in der Mitte des Schiffs.' : 'Zurück zum Schiff geht es vorn durch die Andockstelle hinter Harmony.'); return true },
    /** Mit dem eigenen Raumschiff angedockt */ privatAn: () => { holeIss(); privatWeg = true; d.ton('open', 0); hin('iss', 0, 17.2, Math.PI); d.say('Angedockt! Dein Raumschiff wartet vorn an der Andockstelle.') },
    /** Notausgang („Ich stecke fest“) */ befreie: () => { basen.befreie(); const l = lokal(); if (modus) { modus = ''; d.steuert(false); d.anzug(false) } if (!l) return; if (l.o === 'schiff') hin('schiff', 0, 1, 0); else hin('iss', 0, 14, 0) },
    fix: (i: unknown) => { if (typeof i === 'string' && kaputt.has(i as StoerId)) fertigReparieren(i as StoerId, false) },
    dunkel: () => (basen.innen() ? himmelFarbe(basen.wo()!.id) : d.ich().lvl === ALL_LVL ? (lokal()!.o === 'schiff' ? hintergrund : { r: 0, g: 0, b: 0 }) : null), ruck: () => ruckel,
    schwer: () => (basen.innen() ? { g: 24, jumpH: 0 } : lokal()?.o === 'iss' ? { g: 3.2, jumpH: 0.9 } : { g: 24, jumpH: 0 }),
    tick: (dt: number, sek: number, cam: T.Vector3) => {
      const l = lokal(), fl = d.flug(); uhr = sek; pannen(fl, dt); if (MISSION[mission]?.id === 'proben' && d.proben() >= 3) schrittFertig('proben')
      basen.tick(dt, sek, cam); if (!l && basen.innen()) { root.visible = true; if (schiff) schiff.g.visible = false; if (iss) iss.g.visible = false; const w = basen.wo()!.id; himmel().position.copy(cam); himmel().visible = w === 'mond1' || w === 'jupiter1'; return }
      root.visible = !!l; const z = !!l && !fl && imCockpit() && d.ich().ok; if (z !== zielAn) { zielAn = z; d.ziele(z) } if (!l) { if (modus) { modus = ''; d.steuert(false) } return }
      himmel().position.copy(cam); gaerten = Math.min(1, gaerten + dt / 150); chili = Math.min(1, chili + dt / 220); ruckel = Math.max(0, ruckel - dt)
      if (fl && l.o === 'schiff') { const t = fl.t - FLIGHT.countdown; if (t > 0 && t < FLIGHT.liftoff) ruckel = Math.max(ruckel, 0.34 * (1 - t / FLIGHT.liftoff) + 0.05) }
      if (fl && fl.tg.id === 'iss' && !iss && fl.t > 1.2) holeIss() // im Countdown bauen, damit beim Andocken nichts ruckelt
      const dockt = !!fl && l.o === 'schiff' && fl.tg.id === 'iss' && fl.t > FLIGHT.countdown + FLIGHT.liftoff + fl.dauer
      const zust = { teil: teilBei(l.o, l.u, l.v, l.y)?.id ?? '', gaerten, chili, kaputt, schub: fl ? 1 : 0 }
      if (schiff) schiff.g.visible = l.o === 'schiff'; if (iss) iss.g.visible = l.o === 'iss' || dockt
      if (l.o === 'schiff') { const q = holeSchiff(); q.innen.tick(sek, dt, zust); aussicht(q, sek); q.g.updateMatrixWorld(true) } else if (sterne) sterne.visible = true
      if (l.o === 'iss' || dockt) {
        const q = holeIss(); q.innen.g.visible = !modus && !dockt; q.bau.huelle.visible = !q.innen.g.visible; if (q.innen.g.visible) q.innen.tick(sek, dt, zust); q.erde.tick(sek); const da = d.loc() === 'iss' || dockt; q.rakete.schiff.visible = da
        if (dockt) { const k = Math.min(1, (fl!.t - FLIGHT.countdown - FLIGHT.liftoff - fl!.dauer) / FLIGHT.landing), e = 1 - (1 - k) ** 2.2; q.rakete.schiff.position.z = 26 + 46 * (1 - e) } else q.rakete.schiff.position.z = 26
        let dw = sonneZiel - sonne; if (dw < 0) dw += 1; sonne = (sonne + Math.min(dw, dt * 0.012)) % 1; q.bau.sonne(sonne + 0.03); q.bau.arm(sek); q.bau.antenne(!antenneOk, sek)
        if (modus) {
          const e = d.eingabe(), r = fliegSchritt(f, { gas: antenneT >= 0 ? 0 : e.gas, dreh: antenneT >= 0 ? 0 : e.dreh, hub: antenneT >= 0 ? 0 : e.hub, schnell: e.schnell }, Math.min(dt, 0.05), modus === 'eva' ? 0.9 : 1.7); f = r.f; if (r.stoss > 3) { d.ton('punch', 0); ruckel = 0.25 }
          const c = ALL_ORT.iss, m = modus === 'hummel' ? q.hummel.g : null; if (m) { if (m.parent !== q.g) q.g.add(m); m.position.set(f.u, f.y, f.v); m.rotation.set(f.nick, f.h, f.roll, 'YXZ'); q.hummel.duesen(Math.max(0, e.gas), Math.max(0, e.hub), sek) } d.setFuss({ x: c.x + f.u, y: c.y + f.y - (modus === 'eva' ? 1 : 0.9), z: c.z + f.v, h: f.h, lvl: ALL_LVL, sw: false })
          if (antenneT >= 0) { if (!nahAntenne()) antenneT = -1; else { const a = Math.floor(antenneT * 2); antenneT += dt; if (Math.floor(antenneT * 2) !== a) d.ton('jam', 2); if (antenneT > 5) { antenneT = -1; antenneOk = true; d.ton('jubel', 0); d.say('Die Antenne sendet wieder! Kommandantin Amira: „Danke, Hummel!“'); schrittFertig('antenne') } } }
        } else if (q.hummel.g.parent !== q.bau.hummel) { q.bau.hummel.add(q.hummel.g); q.hummel.g.position.set(0, 0, 0); q.hummel.g.rotation.set(0, 0, 0); q.hummel.duesen(0, 0, sek) }
        q.g.updateMatrixWorld(true)
      }
      void dankT; void uhr
    },
    /** fliegt gerade selbst: dann wird die Figur nicht gezeichnet (Hummel) */ figurWeg: () => modus === 'hummel', schwebt: () => modus === 'eva',
    ui: (): EinsatzUi | null => {
      { const q = basen.ui(); if (q) return q }
      const l = lokal(), fl = d.flug(); if (arbeit) { const s = stoerung(arbeit.id); return { titel: s.tun, frage: false, rest: 0, funk: 'Bleib hier stehen, bis es fertig ist.', schritte: [], stand: Math.round((arbeit.t / s.s) * 100) } } if (antenneT >= 0) return { titel: 'Antenne reparieren', frage: false, rest: 0, funk: 'Ruhig halten …', schritte: [], stand: Math.round((antenneT / 5) * 100) }
      if (l?.o === 'schiff' && fl && fl.t > FLIGHT.countdown + FLIGHT.liftoff) { const t = fl.t - FLIGHT.countdown - FLIGHT.liftoff, rest = Math.max(0, Math.ceil(fl.dauer - t)); return { titel: `Flug: ${fl.tg.name}`, frage: false, rest: 0, funk: kaputt.size ? [...kaputt].map((i) => stoerung(i).name).join(', ') + '!' : `Alles läuft. Ankunft in ${rest} s.`, schritte: [...kaputt].map((i) => ({ t: stoerung(i).tun, ok: false, jetzt: true })), stand: Math.round((t / fl.dauer) * 100) } }
      if (fl && l?.o === 'schiff') return null
      if (mission < 0 || (!l && d.loc() === 'erde')) return null; return { titel: 'Mondmission', frage: false, rest: 0, funk: MISSION[mission].t, schritte: MISSION.map((m, i) => ({ t: m.t, ok: i < mission, jetzt: i === mission })).slice(Math.max(0, mission - 1), mission + 2), stand: Math.round((mission / MISSION.length) * 100) }
    },
    dev: () => ({ mission, kaputt, f, modus, setMission: (n: number) => { mission = n }, setz: (o: AllOrt, u: number, w: number, h = 0, y = 0) => { if (o === 'iss') holeIss(); else holeSchiff(); d.setFuss({ ...ort(o, u, w, y), h, lvl: ALL_LVL, sw: false }) }, flieger: (q: Partial<Flieger>) => { f = { ...f, ...q } } }),
    dispose: () => { d.scene.remove(root); root.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose() }) },
  }
}
export const neuerFlug = (tg: Target, von: string, saat: number, t = 0): Flug => { const dauer = reise(von, tg.id); return { t, tg, von, dauer, saat, plan: pannenPlan(saat, dauer) } }
