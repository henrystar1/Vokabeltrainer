import type * as T from 'three'
import type { MineBau } from './mineMesh'
import { baueHammer } from './mineMesh'
import { HOEHLE, KRISTALLE, MINE as M, M_HAMMER, M_LANG, M_REGAL, M_RUNDE, M_SPRENG, M_STEIGER, TBM_L, gestein, mStand, zuender } from './mine'
import { reach } from './gunMesh'
import type { EinsatzUi } from './einsatzSys'
type THREE = typeof T
/** Ablauf in der Mine: Schlagbohrer → drei Sprengungen → Bohrmaschine → Durchbruch. Der Fortschritt bleibt im Browser gespeichert. */
export interface MineDeps {
  THREE: THREE; scene: T.Scene; bau: MineBau
  ich: () => { x: number; y: number; z: number; h: number; sp: number; fuss: boolean; ok: boolean; ko: boolean }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number }) => void; figur: () => T.Group; pose: (m: T.Group, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'pick' | 'open' | 'alarm' | 'jam' | 'heavy' | 'punch' | 'crash' | 'bohren', dd: number) => void; lohn: (g: string) => void; hurt: (n: number) => void
  eingabe: () => { gas: number; dreh: number }; staub: (x: number, y: number, z: number, n: number, gross?: boolean) => void; funken: (x: number, y: number, z: number, n: number) => void; knall: (x: number, y: number, z: number) => void; wackeln: (n: number) => void; frei: () => void
}
const KEY = 'vt-mine', kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
/** Vortrieb der Bohrmaschine: Tempo und Hitze je nach Gestein */
export function tbmSchritt(s: { v: number; hitze: number }, gas: number, hart: number, dt: number, stopp: boolean): { v: number; hitze: number } {
  const soll = stopp || gas <= 0.1 ? 0 : (3.4 * gas) / Math.max(0.5, hart); return { v: s.v + (soll - s.v) * Math.min(1, dt * 1.6), hitze: kl(s.hitze + (soll > 0 ? 5.2 * hart * gas - 1.8 : -16) * dt, 0, 100) }
}
export function makeMine(d: MineDeps) {
  const { THREE, bau } = d, werk = baueHammer(THREE); werk.g.visible = false
  try { const v = Number(localStorage.getItem(KEY)); if (v >= M_LANG) { mStand.fertig = true; mStand.d = M_LANG } else if (v > 0) mStand.d = v } catch { /* egal */ }
  let job = false, hat = false, bohrt = 0, ziel = -1, risse = [0, 0, 0, 0, 0, 0], fall: Array<{ m: T.Mesh; t: number; vz: number }> = [], gebohrt = [0, 0, 0, 0, 0], geladen = false, zuend = -1, rutsch = 0, faehrt = false, tb = { v: 0, hitze: 0 }, heiss = 0, wasser = 0, warWasser = false, rein = 1, sum = 0, kNr: number[] = [], gespeichert = mStand.d, tonT = 0, sagte = '', ende = -1, hoehleT = false
  const steiger = d.figur(); steiger.position.set(M_STEIGER.x, 0.05, M_STEIGER.z); steiger.rotation.y = 0.6; bau.root.add(steiger)
  const speichern = () => { gespeichert = mStand.d; try { localStorage.setItem(KEY, String(mStand.fertig ? M_LANG : Math.floor(mStand.d * 10) / 10)) } catch { /* egal */ } }
  const F = () => M.xs + mStand.d, stufe = () => (mStand.fertig ? 3 : mStand.d < M_HAMMER - 0.01 ? 0 : mStand.d < M_SPRENG - 0.01 ? 1 : 2), nah = (x: number, z: number, r: number) => { const p = d.ich(); return Math.hypot(p.x - x, p.z - z) < r }
  const stelle = () => { mStand.tbm = stufe() === 2; if (!mStand.tbm && !mStand.fertig) rein = 0; bau.zeige() }
  { mStand.tbm = stufe() === 2; stelle(); rein = 1 }
  const mal = (s: string) => { if (sagte !== s) { sagte = s; d.say(s) } }
  const vorne = () => { const p = d.ich(); return p.y < 2 && p.x > F() - 3 && p.x < F() + 0.5 && Math.abs(p.z - M.z) < 3 }
  const naechstesLoch = () => { const p = d.ich(); let b = -1, bd = 1.15; bau.loecher.forEach((_, i) => { if (gebohrt[i] >= 1) return; const e = Math.abs(M.z + (i - 2) - p.z); if (e < bd) { bd = e; b = i } }); return b }
  const start = () => { job = true; hat = true; d.frei(); d.ton('pick', 0); d.say(stufe() === 3 ? 'Glück auf! Der Stollen ist fertig. Lauf ruhig einmal durch den ganzen Berg.' : stufe() === 0 ? 'Glück auf! Hier ist dein Schlagbohrer. Geh in den Stollen und bohr die Felsblöcke heraus.' : stufe() === 1 ? 'Glück auf! Jetzt wird gesprengt: Löcher bohren, laden, Abstand halten, zünden.' : 'Glück auf! Der Maulwurf wartet. Steig hinten in den Fahrstand.') }
  const neu = () => { mStand.d = 0; mStand.fertig = false; mStand.tbm = false; gebohrt = [0, 0, 0, 0, 0]; risse = [0, 0, 0, 0, 0, 0]; geladen = false; kNr = []; hoehleT = warWasser = false; ende = -1; bau.kristalle.forEach((k) => (k.visible = true)); bau.truemmer.count = 0; speichern(); stelle(); start() }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (faehrt) return wasser > 0 ? { t: `Wassereinbruch abdichten ${6 - wasser}/6 (G)`, tu: () => { wasser--; d.ton('punch', 0); if (!wasser) { d.say('Dicht! Weiter geht es.'); d.ton('pick', 0) } } } : null
    if (!p.fuss || !p.ok) return null
    if (p.y < 3 && nah(M_STEIGER.x, M_STEIGER.z, 2.8)) return job ? { t: 'Schicht beenden (G)', tu: () => { stop(); d.say('Steiger Ruben: „Gute Arbeit! Dein Stollen wartet auf dich.“') } } : { t: 'In der Mine arbeiten (G)', tu: start }
    if (p.y < 3 && nah(M_STEIGER.x - 3.5, M_STEIGER.z + 3, 2) && mStand.fertig) return { t: 'Neuen Stollen graben (G)', tu: neu }
    if (!job || p.y > 3) return null
    if (nah(M_REGAL.x, M_REGAL.z, 2.2)) return { t: hat ? 'Schlagbohrer weglegen (G)' : 'Schlagbohrer nehmen (G)', tu: () => { hat = !hat; d.ton('pick', 0) } }
    { const k = KRISTALLE.findIndex((q, i) => !kNr.includes(i) && Math.hypot(q.x - p.x, q.z - p.z) < 2.1); if (k >= 0 && F() > HOEHLE.x) return !hat ? { t: 'Dafür brauchst du den Schlagbohrer', tu: () => undefined } : bohrt > 0 ? null : { t: `Kristall abbauen ${kNr.length}/8 (G)`, tu: () => { ziel = 100 + k; bohrt = 1.7 } } }
    if (stufe() === 0 && vorne()) return !hat ? { t: 'Hol den Schlagbohrer vom Regal', tu: () => undefined } : bohrt > 0 ? null : { t: 'Schlagbohrer ansetzen (G)', tu: () => { const s = p.z - M.z, r = [0, 1, 2, 3, 4, 5].filter((i) => risse[i] < 1).sort((a, b) => Math.abs(((a % 3) - 1) * 2.25 - s) - Math.abs(((b % 3) - 1) * 2.25 - s) || b - a); if (r.length) { ziel = r[0]; bohrt = 9 } } }
    if (stufe() === 1) {
      if (vorne() && !geladen) { const i = naechstesLoch(); if (gebohrt.some((q) => q < 1)) return !hat ? { t: 'Hol den Schlagbohrer vom Regal', tu: () => undefined } : bohrt > 0 ? null : i >= 0 ? { t: `Sprengloch bohren ${gebohrt.filter((q) => q >= 1).length}/5 (G)`, tu: () => { ziel = 50 + i; bohrt = 9 } } : { t: 'Geh zum nächsten gelben Ring', tu: () => undefined }; return { t: 'Sprengstoff einsetzen (G)', tu: () => { geladen = true; d.ton('pick', 0); d.say('Alle Löcher sind geladen. Lauf zurück zum roten Zündkasten!') } } }
      if (geladen && zuend < 0 && nah(zuender(mStand.d), M.z + 1.7, 2.3)) return { t: 'Zünden (G)', tu: () => { zuend = 3.2; d.ton('alarm', 0); d.say('Achtung, Sprengung! 3 … 2 … 1 …') } }
    }
    if (mStand.tbm && rein >= 1 && nah(F() - TBM_L, M.z, 3)) return { t: 'In den Maulwurf steigen (G)', tu: () => { faehrt = true; d.ton('open', 0); d.say('W: bohren, S: anhalten und abkühlen. Granit macht den Bohrkopf heiß, also rechtzeitig vom Gas gehen!') } }
    return null
  }
  const stop = () => { raus(); job = false; hat = false; bohrt = 0; if (zuend < 0) geladen = false }
  const raus = () => { if (!faehrt) return; faehrt = false; tb = { ...tb, v: 0 }; d.setFuss({ x: mStand.fertig ? M.xe - 4 : F() - TBM_L - 1, z: M.z + 1.2, y: 0, h: Math.PI / 2, lvl: -3 }) }
  const poltern = (n: number, weit: number) => { const m = new THREE.Matrix4(), q = new THREE.Quaternion(), e = new THREE.Euler(), v = new THREE.Vector3(), s = new THREE.Vector3(); bau.truemmer.count = n; for (let i = 0; i < n; i++) { const a = (i * 0.618) % 1, b = (i * 0.381) % 1, k = 0.45 + ((i * 0.27) % 1) * 1.1, seite = i % 2 ? 1 : -1; bau.truemmer.setMatrixAt(i, m.compose(v.set(F() - 1 - a * weit, 0.12 * k, M.z + seite * (1.9 + b * 1.2)), q.setFromEuler(e.set(i, i * 2, i * 3)), s.set(k, k, k))) } bau.truemmer.instanceMatrix.needsUpdate = true }
  const tick = (dt: number, sec: number) => {
    const p = d.ich(), fern = Math.min(Math.hypot(p.x - 235, p.z - M.z), Math.hypot(p.x - 690, p.z - M.z), p.x > 235 && p.x < 690 ? Math.abs(p.z - M.z) : 1e9); werk.g.visible = false; if (fern > 420) return
    if (fern < 90) { d.pose(steiger, 0, 0); if (nah(M_STEIGER.x, M_STEIGER.z, 9)) steiger.rotation.y += wrap(Math.atan2(p.x - M_STEIGER.x, p.z - M_STEIGER.z) - steiger.rotation.y) * Math.min(1, dt * 4) } bau.tick(sec); bau.hammerImRegal.visible = !hat; if (job && p.ko) { bohrt = 0; faehrt = false; tb.v = 0 }
    const st = stufe(), X = F()
    // ── Blöcke und Schlagbohrer ──
    bau.bloecke.forEach((m, i) => { const f = fall.find((q) => q.m === m); if (f) { f.t += dt; f.vz += 9 * dt; m.position.y = Math.max(-1.4, m.position.y - f.vz * dt); m.position.x -= dt * 1.4; m.rotation.z += dt * 1.1; m.scale.setScalar(kl(1.7 - f.t, 0.01, 1)); if (f.t > 1.6) { m.visible = false; fall = fall.filter((q) => q !== f) } return } const [z, y] = m.userData.heim as [number, number], w = ziel === i && bohrt > 0 ? 0.02 : 0; m.visible = st === 0 && risse[i] < 1; m.scale.setScalar(1); m.rotation.set(0, 0, 0); m.position.set(X + 0.35 + Math.sin(sec * 90) * w, y + Math.sin(sec * 77) * w, M.z + z) })
    if (bohrt > 0) {
      bohrt -= dt; tonT -= dt; if (tonT <= 0) { tonT = 0.085; d.ton('bohren', 0) } d.wackeln(0.05); const sx = p.x + Math.sin(p.h) * 1.55, sz = p.z + Math.cos(p.h) * 1.55; if (Math.random() < dt * 22) d.staub(Math.min(sx, X), 1.35, sz, 1); if (Math.random() < dt * 9) d.funken(Math.min(sx, X - 0.2), 1.35, sz, 2)
      const weg = ziel < 100 ? !vorne() : Math.hypot(KRISTALLE[ziel - 100].x - p.x, KRISTALLE[ziel - 100].z - p.z) > 2.6; if (weg || p.sp > 1.5) bohrt = 0
      else if (ziel >= 100) { d.setFuss({ h: Math.atan2(KRISTALLE[ziel - 100].x - p.x, KRISTALLE[ziel - 100].z - p.z) }); if (bohrt <= 0) { const k = ziel - 100; kNr.push(k); bau.kristalle[k].visible = false; d.ton('pick', 0); d.funken(KRISTALLE[k].x, 0.8, KRISTALLE[k].z, 14); if (kNr.length === 8) { d.say('Alle Kristalle geborgen! Die Mine zahlt dir einen Bonus.'); d.lohn('Kristalle') } else d.say(`Leuchtkristall geborgen (${kNr.length}/8).`) } }
      else if (ziel >= 50) { d.setFuss({ h: Math.PI / 2 }); const i = ziel - 50; gebohrt[i] = Math.min(1, gebohrt[i] + dt / 1.5); if (gebohrt[i] >= 1) { bohrt = 0; d.ton('pick', 0) } }
      else { d.setFuss({ h: Math.PI / 2 }); risse[ziel] = Math.min(1, risse[ziel] + dt / 1.35); if (risse[ziel] >= 1) { fall.push({ m: bau.bloecke[ziel], t: 0, vz: 0 }); d.ton('crash', 12); d.staub(X - 0.6, 1.4, p.z, 10); bohrt = 0; if (risse.every((r) => r >= 1)) { mStand.d = Math.min(M_HAMMER, mStand.d + 2.5); risse = [0, 0, 0, 0, 0, 0]; fall = []; bau.bloecke.forEach((m) => (m.visible = false)); poltern(Math.min(40, 10 + mStand.d * 3), 6); speichern(); stelle(); if (stufe() === 1) { d.say('Der Fels wird zu hart. Ab hier wird gesprengt! Bohr fünf Löcher bei den gelben Ringen.'); d.lohn('Stollen angelegt') } } } }
    }
    // ── Sprengung ──
    bau.stangen.visible = st === 1; bau.stangen.position.x = X; bau.loecher.forEach((g, i) => { const u = g.userData as { ziel: T.Object3D; loch: T.Object3D; lad: T.Object3D }; u.ziel.visible = gebohrt[i] < 1; u.ziel.scale.setScalar(1 + 0.12 * Math.sin(sec * 6 + i)); u.loch.visible = gebohrt[i] > 0; u.loch.scale.setScalar(Math.max(0.2, gebohrt[i])); u.lad.visible = geladen })
    bau.kasten.visible = st === 1; bau.kasten.position.set(zuender(mStand.d), 0.05, M.z + 1.7); bau.griff.position.y = zuend >= 0 ? 0.06 : 0.32
    if (zuend >= 0) { const vor = zuend; zuend -= dt; if (Math.floor(vor) !== Math.floor(zuend) && zuend > 0) d.ton('jam', 0); if (zuend < 0) {
      for (let i = 0; i < 5; i++) d.knall(X - 0.8 - i * 0.7, 1 + (i % 3) * 1.1, M.z + (i - 2)); d.wackeln(2.4); d.ton('heavy', 0); const e = X - p.x; if (p.y < 5 && e < 15 && Math.abs(p.z - M.z) < 14) { d.hurt(Math.round(90 * (1 - e / 18))); d.say('Viel zu nah dran! Halte beim Sprengen Abstand.') }
      mStand.d = Math.min(M_SPRENG, mStand.d + M_RUNDE); gebohrt = [0, 0, 0, 0, 0]; geladen = false; rutsch = 5; poltern(60, 13); speichern(); stelle(); for (let i = 0; i < 12; i++) d.staub(X + (i - 6) * 1.4, 1.6 + (i % 3), M.z + ((i * 7) % 5) - 2, 6, true); d.lohn('Sprengung')
      if (stufe() === 2) { rein = 0; d.say('Tief genug! Jetzt kommt die große Maschine: Der Maulwurf fährt ein. Mach Platz!') } else d.say(mStand.d < M_SPRENG - M_RUNDE - 1 ? 'Bumm! Zwölf Meter weiter. Noch zwei Sprengungen.' : 'Bumm! Zwölf Meter weiter. Noch eine Sprengung.')
    } }
    if (rutsch > 0) { rutsch -= dt; if (Math.random() < dt * 8) d.staub(X - 4 + Math.random() * 14, 0.6 + Math.random() * 3, M.z + (Math.random() - 0.5) * 5, 2, true) }
    // ── Bohrmaschine ──
    const t = bau.tbm; t.g.visible = mStand.tbm || mStand.fertig
    if (mStand.fertig) { t.g.position.set(727, 0, 1383); t.lampe('gruen'); if (ende < 0) t.tick(dt, sec, 0) }
    else if (mStand.tbm) {
      if (rein < 1) { rein = Math.min(1, rein + dt / 7); t.g.position.set(X - 0.35 - (1 - rein) * (mStand.d + 26), 0, M.z); t.tick(dt, sec, 0); t.lampe('gelb'); if (!faehrt && p.x < X - 1 && p.y < 2 && Math.abs(p.z - M.z) < 3 && p.x > t.g.position.x - TBM_L - 1 && p.x > M.e0) d.setFuss({ x: Math.max(M.e0 - 4, t.g.position.x - TBM_L - 1.2), lvl: t.g.position.x - TBM_L - 1.2 < M.e0 ? 0 : -3 }) }
      else {
        const e = faehrt ? d.eingabe() : { gas: 0, dreh: 0 }, g = gestein(mStand.d); if (heiss > 0) { heiss -= dt; if (heiss <= 0) d.say('Abgekühlt. Weiter, aber mit Gefühl!') }
        tb = tbmSchritt(tb, Math.max(0, e.gas), g.hart, dt, heiss > 0 || wasser > 0); if (tb.hitze >= 100 && heiss <= 0) { heiss = 4; tb.hitze = 99; d.ton('alarm', 0); d.say('Überhitzt! Der Bohrkopf steht kurz still.') }
        const alt = mStand.d; mStand.d = Math.min(M_LANG, mStand.d + tb.v * dt); t.g.position.x = F() - 0.35; t.g.position.z = M.z; t.tick(dt, sec, tb.v); t.lampe(heiss > 0 || wasser > 0 ? 'rot' : tb.hitze > 70 ? 'gelb' : tb.v > 0.1 ? 'gruen' : 'aus')
        if (tb.v > 0.05) { bau.zeige(); sum += tb.v * dt; tonT -= dt; if (tonT <= 0) { tonT = 0.24; d.ton('bohren', 9) } if (faehrt) d.wackeln(0.05 + g.hart * 0.035); if (Math.random() < dt * 14) d.staub(F() - 1.4, 0.8 + Math.random() * 3.4, M.z + (Math.random() - 0.5) * 5.5, 1); if (g.hart > 1.2 && Math.random() < dt * 8) d.funken(F() - 1, 1 + Math.random() * 3, M.z + (Math.random() - 0.5) * 5, 4); if (mStand.d - gespeichert > 6) speichern(); if (gestein(alt).name !== g.name) mal(g.name === 'Hohlraum' ? 'Was ist das? Der Bohrkopf dreht ins Leere … eine Kristallhöhle!' : g.name === 'Granit' ? 'Achtung, Granit! Der Bohrkopf wird schnell heiß.' : g.name === 'Lehm' ? 'Weicher Lehm. Gib ruhig Vollgas!' : 'Schiefer voraus.') }
        if (!hoehleT && F() - TBM_L > HOEHLE.x + HOEHLE.a - 4) { hoehleT = true; d.say('Die Maschine ist durch die Höhle. Wenn du magst, steig aus (X) und hol dir die acht goldenen Kristalle!') }
        if (!warWasser && mStand.d > 300) { warWasser = true; wasser = 6; d.ton('alarm', 0); d.say('Wassereinbruch! Drück schnell sechsmal G zum Abdichten.') } if (wasser > 0 && Math.random() < dt * 30) d.staub(F() - 2, 3.6, M.z + (Math.random() - 0.5) * 4, 1)
        if (mStand.d >= M_LANG - 0.01) { mStand.fertig = true; mStand.tbm = false; ende = 0; speichern(); bau.zeige(); for (let i = 0; i < 4; i++) d.knall(M.xe + 1 + i, 1.5 + (i % 2) * 2, M.z + (i - 1.5) * 1.6); for (let i = 0; i < 14; i++) d.staub(M.xe + i * 0.8, 2 + (i % 3), M.z + ((i * 5) % 7) - 3, 5, true); d.wackeln(2.6); d.ton('heavy', 0); d.say('DURCHBRUCH! Tageslicht! Du hast den ganzen Berg durchbohrt!'); d.lohn('Durchbruch'); window.setTimeout(() => d.lohn('Bonus vom Steiger'), 2500) }
        if (faehrt && !mStand.fertig) d.setFuss({ x: F() - 0.35 - 11.6, z: M.z + 1.7, y: 0.62, h: Math.PI / 2, lvl: -3 })
      }
    }
    // Durchbruch: Maschine rollt ins Freie
    if (ende >= 0) { ende += dt; const u = Math.min(1, ende / 6), s = u * u * (3 - 2 * u); t.g.position.set(M.xe + s * 24, 0, M.z); t.tick(dt, sec, ende < 6 ? 2 : 0); if (faehrt) d.setFuss({ x: t.g.position.x - 11.6, z: M.z + 1.7, y: 0.62, h: Math.PI / 2, lvl: -3 }); if (ende > 7) { if (faehrt) { faehrt = false; d.setFuss({ x: M.xe + 6, z: M.z + 2, y: 0, lvl: -3 }) } if (!nah(700, M.z, 60) || ende > 40) ende = -1 } }
  }
  /** Schlagbohrer in den Händen, nach der Laufhaltung aufrufen */
  const haltung = (m: T.Group) => {
    const innen = (m.children[0] as T.Group | undefined) ?? m, u = m.userData as { armL?: T.Object3D; armR?: T.Object3D; elbowL?: T.Object3D; elbowR?: T.Object3D }; if (!hat || faehrt || !u.armR || !u.armL) { werk.g.visible = false; return } if (werk.g.parent !== innen) innen.add(werk.g)
    const an = bohrt > 0, t = performance.now() / 1000, r = an ? Math.sin(t * 95) * 0.012 : 0; werk.g.visible = true; werk.g.position.set(-0.1, an ? 1.16 + r * 0.5 : 0.98, an ? 0.34 + r : 0.26); werk.g.rotation.set(an ? 0 : 0.55, an ? 0.04 : 0.5, 0, 'YXZ'); werk.meissel.position.z = 0.76 + (an ? 0.035 * Math.sin(t * 120) : 0); werk.meissel.rotation.z = an ? t * 30 : 0
    const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z).applyEuler(werk.g.rotation).add(werk.g.position); reach(u.armR, u.elbowR, v(0, 0, -0.03), -1); reach(u.armL, u.elbowL, v(0.15, 0.045, 0.56), 1); (m.userData as { ik?: boolean }).ik = true
  }
  const ui = (): EinsatzUi | null => { if (!job) return null; const s = stufe(), g = gestein(mStand.d); return { titel: 'Mine Maulwurf', frage: false, rest: 0, frei: true, funk: s === 3 ? 'Der Stollen ist fertig.' : faehrt ? `${g.name} · Bohrkopf ${Math.round(tb.hitze)} % heiß · ${tb.v.toFixed(1)} m/s` : `Stollen: ${Math.floor(mStand.d)} von ${M_LANG} Metern`, stand: Math.round((mStand.d / M_LANG) * 100), schritte: [{ t: 'Felsblöcke mit dem Schlagbohrer lösen', ok: s > 0, jetzt: s === 0 }, { t: s === 1 ? `Sprengen (${Math.round((mStand.d - M_HAMMER) / M_RUNDE)}/3): ${geladen ? 'zurück zum Zündkasten' : gebohrt.every((q) => q >= 1) ? 'Löcher laden' : 'fünf Löcher bohren'}` : 'Dreimal sprengen', ok: s > 1, jetzt: s === 1 }, { t: 'Mit dem Maulwurf durch den Berg bohren', ok: s > 2, jetzt: s === 2 }] } }
  return {
    tick, ui, haltung, stop, raus, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, im: () => job, lenkt: () => faehrt, bohrt: () => bohrt > 0, traegt: () => job && hat,
    ziel: (): { x: number; z: number } | null => (!job ? null : !hat && stufe() < 2 ? M_REGAL : stufe() === 1 && geladen ? { x: zuender(mStand.d), z: M.z } : stufe() === 3 ? null : faehrt ? null : { x: F() - (stufe() === 2 ? TBM_L : 1), z: M.z }),
    stand: () => ({ d: mStand.d, stufe: stufe(), risse, gebohrt, geladen, zuend, tb, faehrt, rein, kNr, wasser, fertig: mStand.fertig, sum }), vor: (m: number) => { mStand.d = m; risse = [0, 0, 0, 0, 0, 0]; stelle(); if (stufe() === 2) rein = 1 }, neu,
    dispose: () => { mStand.d = 0; mStand.tbm = mStand.fertig = false },
  }
}
