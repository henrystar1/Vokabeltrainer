import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { SEA_Y, inSea, waterBed } from './lake'
import { bootStoss, tauchSchritt, type Punkt, type Tauch } from './meer'
import type { MeerDeps, Modus } from './meerSys'
/** Stille Fracht: Der Spieler fährt selbst das Schmuggler-U-Boot. Ware unter dem Mutterschiff holen, an den Sonarbooten vorbei zur Palmeninsel bringen.
 *  Entdeckt wird, wer laut (schnell), flach und nah ist. Im Seetang, im Wrack und mit gestopptem Motor am Grund ist man fast unsichtbar. */
export const KAPITAEN = { x: 869, z: 636 }, MUTTER = { x: 1500, z: 480, h: 0.5 }, NETZ_Y = SEA_Y - 11
export const VERSTECKE: ReadonlyArray<{ x: number; z: number; r: number; art: 'tang' | 'wrack' }> = [{ x: 1548, z: 300, r: 30, art: 'tang' }, { x: 1660, z: 190, r: 24, art: 'wrack' }, { x: 1640, z: 20, r: 32, art: 'tang' }, { x: 1770, z: -90, r: 30, art: 'tang' }, { x: 1740, z: -240, r: 24, art: 'wrack' }]
/** Streifen: Mitte und Radius ihrer Runde, Tempo (m/s, Vorzeichen = Drehsinn) */
export const STREIFEN: ReadonlyArray<{ x: number; z: number; r: number; v: number }> = [{ x: 1590, z: 300, r: 105, v: 9 }, { x: 1650, z: 90, r: 120, v: -10 }, { x: 1720, z: -80, r: 110, v: 9 }, { x: 1800, z: -260, r: 85, v: -8 }]
export const STILL_SPEC = { max: 17, zur: 6, acc: 6.5, dreh: 0.95, steig: 5.5, halb: 9.5, unten: 2.6, oben: 1 }
/** Bucht vor der Palmeninsel: genug Wasser, um getaucht anzukommen */
export const BUCHT = { x: 1898, z: -330 }
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export const versteckt = (x: number, y: number, z: number): number => { const g = SEA_Y + waterBed(x, z); return y < g + 17 ? VERSTECKE.findIndex((q) => Math.hypot(q.x - x, q.z - z) < q.r) : -1 }
/** Wie weit ein Sonar das Boot hört (m) */
export function hoerweite(v: number, tiefe: number, schutz: boolean): number { const laut = 0.22 + 0.78 * Math.min(1, Math.abs(v) / STILL_SPEC.max) ** 1.3; return 230 * laut * (1.15 - 0.5 * kl(tiefe / 36)) * (schutz ? (Math.abs(v) < 2.5 ? 0.1 : 0.45) : 1) }
export interface StilleDeps extends Pick<MeerDeps, 'THREE' | 'bau' | 'spritz' | 'boom' | 'ich' | 'setFuss' | 'eingabe' | 'blick' | 'figur' | 'pose' | 'say' | 'ton' | 'lohn' | 'blende' | 'knall' | 'poliboot'> { root: T.Group; setModus: (m: Modus) => void; modus: () => Modus; frei: () => boolean; andererJob: () => boolean; fertig: () => void }
interface Streife { m: T.Group; a: number; x: number; z: number; h: number; ping: number; ring: T.Mesh; rt: number; bombe: number }
export function makeStille(d: StilleDeps) {
  const { THREE, root } = d, welt = new THREE.Group(); welt.name = 'Stille Fracht'; welt.visible = false; root.add(welt)
  let job: { ph: number; t: number; lad: number; hp: number; alarm: number; pakete: number } | null = null, q: Tauch = { x: 0, y: 0, z: 0, h: 0, p: 0, r: 0, v: 0, vy: 0, w: 0 }, kick = 0, warn = 0, gebaut = false, jagd = false
  const kap = d.figur('schmuggler'); kap.position.set(KAPITAEN.x, 0.32, KAPITAEN.z); root.add(kap)
  const boot = d.bau.mach('schmuggler', 1); boot.visible = false; boot.userData.neu = true; root.add(boot)
  const streifen: Streife[] = [], bomben: Array<{ m: T.Mesh; x: number; y: number; z: number; ty: number }> = [], paket: T.Group = new THREE.Group()
  const M = (c: number, r = 0.9) => new THREE.MeshStandardMaterial({ color: c, roughness: r, side: THREE.DoubleSide }), licht = (c: number, o: number) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: o, depthWrite: false, side: THREE.DoubleSide, fog: false })
  const zielRing = new THREE.Mesh(new THREE.TorusGeometry(9, 0.35, 8, 40).rotateX(Math.PI / 2), licht(0xfacc15, 0.85)); zielRing.userData.neu = true
  const bauen = () => {
    if (gebaut) return; gebaut = true
    // Mutterschiff mit dem Netz voller Pakete darunter
    const ms = d.bau.mach('frachter', 1); ms.position.set(MUTTER.x, SEA_Y, MUTTER.z); ms.rotation.y = MUTTER.h; welt.add(ms)
    const folie = M(0x20242a, 0.4), band = M(0xd9b13a, 0.6), netz = M(0x3d6b58); for (let i = 0; i < 6; i++) { const g = new THREE.Group(), k = new THREE.Mesh(new THREE.BoxGeometry(1.3, 0.8, 1), folie), b = new THREE.Mesh(new THREE.BoxGeometry(1.33, 0.83, 0.16), band); g.add(k, b); g.position.set((i % 3) * 1.45 - 1.45, Math.floor(i / 3) * 0.86, (i % 2) * 0.3); g.rotation.y = i * 0.4; paket.add(g) }
    for (const [x, z] of [[-2.2, -1], [2.2, -1], [-2.2, 1.2], [2.2, 1.2]]) { const s = new THREE.Mesh(new THREE.CylinderGeometry(0.05, 0.05, 10, 6), netz); s.position.set(x * 0.5, 5.6, z * 0.5); s.rotation.set(z * 0.1, 0, -x * 0.1); paket.add(s) }
    paket.position.set(MUTTER.x, NETZ_Y - 3.4, MUTTER.z); welt.add(paket)
    // Seetangwälder: gebogene Bänder vom Grund bis weit nach oben
    const blatt = new THREE.PlaneGeometry(0.75, 15, 1, 8).translate(0, 7.5, 0), P = blatt.attributes.position as T.BufferAttribute; for (let i = 0; i < P.count; i++) { const y = P.getY(i); P.setX(i, P.getX(i) * (1 - (y / 15) * 0.65) + Math.sin(y * 0.55) * 0.7); P.setZ(i, Math.cos(y * 0.4) * 0.7) } blatt.computeVertexNormals()
    const tang = new THREE.MeshStandardMaterial({ color: 0x5d8a35, roughness: 0.8, side: THREE.DoubleSide, emissive: 0x1c3312, emissiveIntensity: 0.6 }), m4 = new THREE.Matrix4(), qq = new THREE.Quaternion(), up = new THREE.Vector3(0, 1, 0), rnd = (k: number) => Math.abs(Math.sin(k * 127.1 + 3.7) * 43758.5) % 1
    VERSTECKE.forEach((v, n) => {
      if (v.art === 'tang') { const N = 190, im = new THREE.InstancedMesh(blatt, tang, N); for (let i = 0; i < N; i++) { const a = rnd(i + n * 500) * 6.283, r = v.r * Math.sqrt(rnd(i * 3 + n)) * 0.98, x = v.x + Math.cos(a) * r, z = v.z + Math.sin(a) * r, s = 0.8 + rnd(i * 7) * 0.55; im.setMatrixAt(i, m4.compose(new THREE.Vector3(x, SEA_Y + waterBed(x, z) - 0.3, z), qq.setFromAxisAngle(up, a * 3), new THREE.Vector3(1.3, s, 1.3))) } im.frustumCulled = false; welt.add(im) }
      else { // gebrochener Rumpf: Spanten wie ein Tor, durch das man hineinfährt
        const g = new THREE.Group(), rost = M(0x6b4630), gr = SEA_Y + waterBed(v.x, v.z); for (let i = 0; i < 9; i++) { const s = new THREE.Mesh(new THREE.TorusGeometry(9.5, 0.45, 8, 22, Math.PI * (1.02 + 0.1 * rnd(i + n))), rost); s.position.set(0, 0.5, -16 + i * 4); s.rotation.z = 0.15 * (rnd(i * 5) - 0.5); g.add(s) }
        for (const s of [-1, 1]) for (let i = 0; i < 5; i++) { const w = new THREE.Mesh(new THREE.BoxGeometry(0.3, 4.2, 5.4), rost); w.position.set(s * (9 - i * 0.2), 2 + i * 0.7, -14 + i * 6.4); w.rotation.z = -s * (0.1 + i * 0.05); g.add(w) } const mast = new THREE.Mesh(new THREE.CylinderGeometry(0.3, 0.4, 20, 10), rost); mast.position.set(6, 9, 13); mast.rotation.set(0.5, 0, 0.6); g.add(mast); g.position.set(v.x, gr, v.z); g.rotation.y = n; welt.add(g) }
    })
    for (const o of STREIFEN) { const m = d.poliboot(); m.userData.neu = true; welt.add(m); const ring = new THREE.Mesh(new THREE.CylinderGeometry(1, 1, 1, 48, 1, true), licht(0x46ff8a, 0)); ring.userData.neu = true; ring.frustumCulled = false; welt.add(ring); streifen.push({ m, a: 0, x: o.x + o.r, z: o.z, h: 0, ping: Math.random() * 4, ring, rt: 9, bombe: 0 }) }
    welt.add(zielRing)
  }
  const beiKap = () => { const p = d.ich(); return d.frei() && Math.abs(p.y - 0.32) < 1.4 && Math.hypot(p.x - KAPITAEN.x, p.z - KAPITAEN.z) < 3 }
  const start = (): boolean => {
    if (job || d.andererJob()) { d.say('Du hast schon einen Auftrag auf See.'); return false } if (!d.ich().fuss) { d.say('Steig erst aus.'); return false }
    bauen(); welt.visible = boot.visible = true; paket.visible = true; streifen.forEach((s, i) => { s.a = i * 1.7; s.ping = 1 + i; s.rt = 9 })
    job = { ph: 0, t: 0, lad: 0, hp: 100, alarm: 0, pakete: 0 }; jagd = false; q = { x: 1120, y: SEA_Y - 6, z: 600, h: Math.PI / 2 + 0.3, p: 0, r: 0, v: 5, vy: 0, w: 0 }
    d.blende(); d.setModus('stille'); d.ton('open', 0); d.say('Der Kapitän: „Hol die Pakete unter dem Mutterschiff und bring sie zur Palmeninsel. Fahr leise und tief!“ W/S Fahrt, A/D drehen, E hoch, R runter.'); return true
  }
  const ende = () => { for (const b of bomben) root.remove(b.m); bomben.length = 0; job = null; welt.visible = boot.visible = false; if (d.modus() === 'stille') d.setModus(''); d.blende(); d.setFuss({ x: KAPITAEN.x - 3, y: 0.34, z: KAPITAEN.z, h: Math.PI / 2, sw: false }) }
  const stop = (t = 'Auftrag abgebrochen.') => { ende(); d.say(t) }
  const treffer = (n: number) => { if (!job) return; job.hp -= n; kick = 1; if (job.ph === 1 && job.pakete > 1 && job.hp < 100 - (4 - job.pakete) * 30) { job.pakete--; d.say(`Treffer! Ein Paket ist weg. Noch ${job.pakete}.`) } if (job.hp <= 0) { d.ton('bigboom', 5); stop('Das U-Boot ist gesunken. Ein Fischer hat dich aus dem Wasser gezogen.') } }
  const hinweis = (): string | null => (d.modus() === 'stille' ? null : beiKap() ? (d.andererJob() ? null : 'Schmuggler-U-Boot fahren (G)') : null)
  const taste = (): boolean => { if (d.modus() === 'stille' || !beiKap() || d.andererJob()) return false; start(); return true }
  const zielP = (): Punkt => (job && job.ph === 0 ? MUTTER : BUCHT)
  const tick = (dt: number, sec: number) => {
    { const p = d.ich(), e = Math.hypot(p.x - KAPITAEN.x, p.z - KAPITAEN.z); kap.visible = e < 220; if (e < 40) { d.pose(kap, 0, 0); if (e < 14) kap.rotation.y += wrap(Math.atan2(p.x - KAPITAEN.x, p.z - KAPITAEN.z) - kap.rotation.y) * Math.min(1, dt * 4) } }
    if (!job) return; if (!d.ich().ok) { stop('Der Auftrag ist abgebrochen.'); return }
    job.t += dt; kick = Math.max(0, kick - dt * 1.6); warn -= dt
    const s = tauchSchritt(q, d.eingabe(), STILL_SPEC, dt, { grund: (x, z) => SEA_Y + waterBed(x, z), spiegel: SEA_Y, stoss: (x, z) => (q.y > SEA_Y - 9 ? bootStoss(x, z, 3) : null), wasser: (x, z) => inSea(x, z) }); q = s.q; if (s.hit > 7) { d.ton('crash', 4); treffer(Math.min(18, s.hit)) } if (!job) return
    boot.position.set(q.x, q.y, q.z); boot.rotation.set(-q.p, q.h, q.r, 'YXZ'); d.setFuss({ x: q.x, y: q.y, z: q.z, h: q.h, sw: false }); if (Math.abs(q.v) > 3 && Math.random() < dt * Math.abs(q.v)) d.spritz.bubbles(q.x - Math.sin(q.h) * 9, q.y, q.z - Math.cos(q.h) * 9, 1, SEA_Y)
    const tiefe = SEA_Y - q.y, vs = versteckt(q.x, q.y, q.z), R = hoerweite(q.v, tiefe, vs >= 0); jagd = jagd ? job.alarm > 0.35 : job.alarm >= 1; job.alarm = Math.max(0, job.alarm - dt * (vs >= 0 && Math.abs(q.v) < 2.5 ? 0.11 : Math.abs(q.v) < 1.5 ? 0.05 : 0.02))
    streifen.forEach((b, i) => {
      const o = STREIFEN[i], e0 = Math.hypot(q.x - b.x, q.z - b.z), hin = jagd && e0 < 420
      if (hin) { const a = Math.atan2(q.x - b.x, q.z - b.z), dh = wrap((e0 < 14 ? b.h : a) - b.h); b.h += kl(dh, -1.1 * dt, 1.1 * dt); const v = e0 < 30 ? 9 : 17; b.x += Math.sin(b.h) * v * dt; b.z += Math.cos(b.h) * v * dt; b.a = Math.atan2(b.z - o.z, b.x - o.x) } else { b.a += (o.v / o.r) * dt; const tx = o.x + Math.cos(b.a) * o.r, tz = o.z + Math.sin(b.a) * o.r, dx = tx - b.x, dz = tz - b.z, l = Math.hypot(dx, dz), v = Math.min(l, 15 * dt); if (l > 0.01) { b.x += (dx / l) * v; b.z += (dz / l) * v; b.h += wrap(Math.atan2(dx, dz) - b.h) * Math.min(1, dt * 3) } }
      b.m.position.set(b.x, SEA_Y + 0.15 + Math.sin(sec * 1.7 + i) * 0.08, b.z); b.m.rotation.set(-0.03, b.h, Math.sin(sec * 1.2 + i) * 0.03, 'YXZ')
      // Sonar: Ein grüner Ring läuft vom Boot nach außen; trifft er ein lautes U-Boot, steigt die Gefahr
      b.ping -= dt; if (b.ping <= 0) { b.ping = hin ? 1.9 : 3.8; b.rt = 0; if (e0 < 260) d.ton('msg', 6 + e0 * 0.1) }
      const r0 = b.rt * 95; b.rt += dt; const r1 = b.rt * 95; b.ring.visible = r1 < 250; if (b.ring.visible) { b.ring.scale.set(r1, 38, r1); b.ring.position.set(b.x, SEA_Y - 19, b.z); (b.ring.material as T.MeshBasicMaterial).opacity = 0.2 * (1 - r1 / 250) }
      if (e0 >= r0 && e0 < r1 && e0 < R && job) { const vorher = job.alarm; job.alarm = Math.min(1.15, job.alarm + 0.16 + 0.34 * (1 - e0 / R)); if (warn <= 0) { warn = 5; d.say(job.alarm >= 1 ? 'Entdeckt! Wasserbomben! Tauch ab und versteck dich im Seetang oder im Wrack!' : 'Das Sonar hat dich gestreift! Langsamer und tiefer.') } if (vorher < 1 && job.alarm >= 1) d.ton('alarm', 0) }
      b.bombe -= dt; if (hin && e0 < 26 && b.bombe <= 0) { b.bombe = 2.3; const m = new THREE.Mesh(new THREE.CylinderGeometry(0.4, 0.4, 1.1, 14).rotateZ(Math.PI / 2), M(0x33383d, 0.6)); m.userData.neu = true; const x = b.x - Math.sin(b.h) * 4, z = b.z - Math.cos(b.h) * 4; m.position.set(x, SEA_Y, z); root.add(m); bomben.push({ m, x, y: SEA_Y, z, ty: Math.max(q.y + (Math.random() - 0.5) * 5, SEA_Y + waterBed(x, z) + 0.5) }); d.spritz.hit(x, SEA_Y, z, 1) }
    })
    if (!job) return
    for (const b of [...bomben]) { b.y -= 7.5 * dt; b.m.position.y = b.y; b.m.rotation.x += dt * 2; if (Math.random() < dt * 14) d.spritz.bubbles(b.x, b.y + 0.6, b.z, 1, SEA_Y); if (b.y <= b.ty) { root.remove(b.m); bomben.splice(bomben.indexOf(b), 1); const e = Math.hypot(b.x - q.x, b.y - q.y, b.z - q.z); d.boom.fire(b.x, b.y, b.z, 1.6, SEA_Y - 60); d.spritz.bubbles(b.x, b.y, b.z, 40, SEA_Y); d.spritz.hit(b.x, SEA_Y, b.z, 3); d.ton('bigboom', e); if (e < 17) treffer(30 * (1 - e / 19)); if (!job) return } }
    // Ware laden und ausladen
    const z = zielP(), nah = Math.hypot(q.x - z.x, q.z - z.z) < (job.ph ? 13 : 9), ruhig = Math.abs(q.v) < 2.2, tief = job.ph === 1 || Math.abs(q.y - NETZ_Y + 2) < 6; zielRing.position.set(z.x, job.ph ? SEA_Y - 3 : NETZ_Y - 2, z.z); zielRing.scale.setScalar(1 + Math.sin(sec * 3) * 0.05); (zielRing.material as T.MeshBasicMaterial).color.setHex(nah && ruhig && tief ? 0x34d399 : 0xfacc15)
    job.lad = kl(job.lad + (nah && ruhig && tief && !jagd ? dt / 3.5 : -dt))
    if (job.lad >= 1) { job.lad = 0; d.ton('pick', 0); if (job.ph === 0) { job.ph = 1; job.pakete = 4; paket.visible = false; d.say('Vier Pakete an Bord! Jetzt leise an den Sonarbooten vorbei zur Palmeninsel. Im Seetang und im Wrack hört dich keiner.') } else { const n = job.pakete; ende(); d.say(`Geschafft! ${n} von 4 Paketen sind angekommen. „Du bist ein Geist!“, sagt der Kapitän.`); d.lohn('Stille Fracht'); d.fertig() } }
  }
  const kamera = (cam: T.PerspectiveCamera): void => {
    const b = d.blick(), a = q.h + b.orbit, sh = (Math.random() - 0.5) * kick * 0.6; cam.up.set(0, 1, 0)
    if (b.ego) { const f = 9.6; cam.position.set(q.x + Math.sin(q.h) * f, q.y + 0.4 + sh, q.z + Math.cos(q.h) * f); cam.lookAt(cam.position.x + Math.sin(a) * 20, cam.position.y + Math.sin(b.pitch + q.p) * 20, cam.position.z + Math.cos(a) * 20); cam.fov = 74; return }
    const L = 21, c = Math.cos(b.pitch), ob = q.y > SEA_Y - 1.6, x = q.x - Math.sin(a) * L * c, z = q.z - Math.cos(a) * L * c; let y = q.y + 5.6 - Math.sin(b.pitch) * L; y = Math.max(y, SEA_Y + waterBed(x, z) + 1); if (!ob) y = Math.min(y, SEA_Y - 0.8); else y = Math.max(y, SEA_Y + 1.5); cam.position.set(x, y + sh, z); cam.lookAt(q.x + Math.sin(a) * 7, q.y + 1.5 + Math.sin(b.pitch) * 7, q.z + Math.cos(a) * 7); cam.fov = 66
  }
  const ui = (): EinsatzUi | null => {
    if (!job) return null; const st = [job.ph > 0, false], balk = (v: number) => '▮'.repeat(Math.round(kl(v) * 6)) + '▯'.repeat(6 - Math.round(kl(v) * 6)), vs = versteckt(q.x, q.y, q.z), laut = hoerweite(q.v, 0, vs >= 0) / 260
    return { titel: 'Stille Fracht', frage: false, rest: 0, funk: `Tiefe ${Math.max(0, Math.round(SEA_Y - q.y))} m · Lärm ${balk(laut)} · Gefahr ${balk(job.alarm)} · Rumpf ${Math.ceil(job.hp)} %${vs >= 0 ? ' · Versteckt' : ''}`, schritte: [{ t: 'Hol die Pakete unter dem Mutterschiff (langsam in den Ring)', ok: st[0], jetzt: !st[0] }, { t: `Bring sie ungesehen zur Palmeninsel${job.ph ? ` (${job.pakete} Pakete)` : ''}`, ok: false, jetzt: st[0] }], stand: Math.round(job.lad > 0.05 ? job.lad * 100 : job.ph ? 100 * kl(1 - Math.hypot(q.x - BUCHT.x, q.z - BUCHT.z) / 900) : 100 * kl(1 - Math.hypot(q.x - MUTTER.x, q.z - MUTTER.z) / 400)) }
  }
  return { tick, hinweis, taste, start, stop, kamera, ui, raus: () => stop('Du hast den Auftrag abgebrochen und bist zurück am Steg.'), ziel: (): Punkt | null => (job ? zielP() : null), im: () => !!job, stand: () => ({ job, q, jagd, streifen: streifen.map((s) => [Math.round(s.x), Math.round(s.z)]) }), setz: (o: Partial<Tauch>) => { q = { ...q, ...o } }, dispose: () => { root.remove(welt, boot, kap) } }
}
