import type * as T from 'three'
import { reach } from './gunMesh'
import { baueLaden, makeHandZeug } from './werkzeugMesh'
import { LADEN, extra, gibMarken, zeug, zeugStand } from './werkzeug'
import { kerben } from './grubeFels'
import type { EinsatzUi } from './einsatzSys'
import { AIR, ERZE, GESTEIN, GR, art, fels, dauer, ecke, entpacke, erzVon, gStand, grabbar, grubeBoden, naechstes, packe, zelle, zi, zielZelle } from './grube'
import { baueGrube } from './grubeMesh'
type THREE = typeof T
/** Ablauf in der Erzgrube: Zelle anvisieren, herausbohren, Erz einsammeln, an der Waage verkaufen. Fortschritt und Rucksack bleiben auf dem Gerät gespeichert. */
export interface GrubeDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; sp: number; lvl: number; fuss: boolean; ok: boolean; /** hängt gerade am Fels */ klettert?: boolean; /** trägt den Fluganzug */ anzug?: boolean; /** Baumodus an */ baut?: boolean; /** Blick: Richtung und Neigung */ yaw: number; pitch: number }; setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number }) => void
  /** Graben-Knopf gehalten */ halten: () => boolean; say: (t: string) => void; ton: (k: 'pick' | 'open' | 'jam' | 'crash' | 'bohren' | 'meissel' | 'schuss' | 'wumms', d: number) => void; staub: (x: number, y: number, z: number, n: number, gross?: boolean) => void; funken: (x: number, y: number, z: number, n: number) => void; wackeln: (n: number) => void
  /** Erz verkauft (Wert in Coins) */ zahle: (wert: number) => void; blende: () => void; frei: () => void; /** erster Verkauf: Auftrag erledigt */ fertig: () => void
  /** Gebautes in der Grube wegräumen */ raeume: () => void; /** Kamera */ auge: () => { x: number; y: number; z: number }; /** Berta im Bergladen */ figur: () => T.Group; pose: (m: T.Group, ph: number, sp: number) => void; laden: () => void
}
type Fund = { x: number; y: number; z: number; d: number; t: number }
type Zelle = { i: number; j: number; k: number }
const KEY = 'vt-grube', MIN = 100, MAX = 600
export function makeGrube(d: GrubeDeps) {
  const { THREE } = d; let sack: Record<number, number> = {}; const platz = () => extra('rucksack')
  try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as { f?: unknown; w?: unknown; s?: unknown }; gStand.feld = Math.max(1, Math.floor(Number(q.f) || 1)); gStand.weg = typeof q.w === 'string' ? entpacke(q.w) : new Set(); if (q.s && typeof q.s === 'object') for (const [k, v] of Object.entries(q.s)) if (erzVon(Number(k)) && Number(v) > 0) sack[Number(k)] = Math.min(150, Math.floor(Number(v))) } catch { /* neu anfangen */ } gStand.g = null
  const bau = baueGrube(THREE, d.scene), werk = makeHandZeug(THREE), bude = baueLaden(THREE, d.scene), berta = d.figur(); berta.position.set(LADEN.x0 + 1.1, 0.12, LADEN.z); berta.rotation.y = -Math.PI / 2; d.scene.add(berta)
  const pfeilG = (() => { const f = new THREE.Shape(); f.moveTo(0, 0.24); f.lineTo(0.13, 0.03); f.lineTo(0.05, 0.03); f.lineTo(0.05, -0.2); f.lineTo(-0.05, -0.2); f.lineTo(-0.05, 0.03); f.lineTo(-0.13, 0.03); f.closePath(); return new THREE.ExtrudeGeometry(f, { depth: 0.05, bevelEnabled: true, bevelSize: 0.012, bevelThickness: 0.012, bevelSegments: 1 }).translate(0, 0, -0.025).rotateX(Math.PI / 2) })()
  const pV = [0, 1, 2].map(() => new THREE.Vector3()), pM = new THREE.Matrix4()
  const pfeile = [0, 1, 2].map(() => { const m = new THREE.Mesh(pfeilG, new THREE.MeshBasicMaterial({ color: 0xffc02e, depthTest: false, depthWrite: false, transparent: true, opacity: 0.95, toneMapped: false })); m.renderOrder = 9; m.frustumCulled = false; m.visible = false; m.userData.neu = m.userData.noCast = true; bau.root.add(m); return m })
  let bohrt = 0, ort = { x: 0, y: 0, z: 0, t: 0 }, soll = 1, z: { i: number; j: number; k: number } | null = null, tonT = 0, war = false, speicherT = 0, spurT = 0, spur: Fund | null = null, spuren: Fund[] = [], rest = new Map<number, number>(), pause = 0, resetT = -1e9
  const zahl = () => Object.values(sack).reduce((a, b) => a + b, 0), wert = () => Object.entries(sack).reduce((a, [k, n]) => a + (erzVon(Number(k))?.wert ?? 0) * n, 0)
  const speichern = () => { try { localStorage.setItem(KEY, JSON.stringify({ f: gStand.feld, w: packe(gStand.weg), s: sack })) } catch { /* egal */ } }
  const innen = () => d.ich().lvl === -4, drin = () => { const p = d.ich(); return p.lvl === -4 && p.x > GR.x0 }
  const ziel = () => { const p = d.ich(); return drin() && p.fuss && p.ok ? zielZelle(p.x, p.y + 1.45, p.z, p.yaw, p.pitch) : null }
  const anWaage = () => { const p = d.ich(); return innen() && !p.baut && Math.abs(p.y) < 0.5 && Math.hypot(p.x - bau.waage.x, p.z - bau.waage.z) < 1.9 }
  /** Was ein Schlag mitnimmt: ein Stück, zwei oder drei hintereinander, oder drei mal drei */
  const mit = (c: Zelle): Zelle[] => {
    const n = zeug().zellen; if (n === 1) return [c]; const p = d.ich(), k = Math.cos(p.pitch), v = [Math.sin(p.yaw) * k, Math.sin(p.pitch), Math.cos(p.yaw) * k], a = v.map(Math.abs), q = a[1] > 0.75 ? 1 : a[0] >= a[2] ? 0 : 2, r = Math.sign(v[q]) || 1
    if (n < 9) return Array.from({ length: n }, (_, m) => ({ i: c.i + (q === 0 ? r * m : 0), j: c.j + (q === 1 ? r * m : 0), k: c.k + (q === 2 ? r * m : 0) }))
    // Waagrecht bleibt der Boden heil: die eigene Reihe und zwei darüber
    const fuss = zelle(p.x, p.y + 0.3, p.z)[1], j0 = c.j === fuss ? 0 : -1, l: Zelle[] = []; for (let s = -1; s <= 1; s++) for (let t = 0; t < 3; t++) l.push(q === 1 ? { i: c.i + s, j: c.j, k: c.k + t - 1 } : { i: c.i + (q === 2 ? s : 0), j: c.j + j0 + t, k: c.k + (q === 0 ? s : 0) }); return l
  }
  const fertig = (c: Zelle) => {
    const p = d.ich(), m = GR.c / 2, weg: Zelle[] = [], funde = new Map<number, number>(); let voll = false; speicherT = 2; pause = 0.22
    for (const q of mit(c)) {
      const t = art(q.i, q.j, q.k); if (!grabbar(t)) continue; const erz = erzVon(t); if (erz && zahl() >= platz()) { voll = true; continue }
      const n = zi(q.i, q.j, q.k); weg.push(q); gStand.weg.add(n); if (gStand.g) gStand.g[n] = AIR; rest.delete(n); kerben.delete(n); if (erz) { sack[t] = (sack[t] ?? 0) + 1; funde.set(t, (funde.get(t) ?? 0) + 1) }
      const e = ecke(q.i, q.j, q.k), b = Math.min(p.y, grubeBoden(e.x + m, e.z + m, e.y + 0.3)); if (weg.length <= 5) { d.staub(e.x + m, e.y + m, e.z + m, weg.length > 1 ? 3 : 7, true); bau.brocken(e.x + m, e.y + m, e.z + m, weg.length > 1 ? 6 : 14, b, t === 1 ? 0x84644a : t === 3 ? 0x8a6f6c : 0x7a7c84) } if (erz) { bau.brocken(e.x + m, e.y + m, e.z + m, 5, b, erz.farbe); d.funken(e.x + m, e.y + m, e.z + m, 10) }
    }
    if (weg.length) { bau.neu(weg); d.ton('crash', 14); d.wackeln(weg.length > 3 ? 0.7 : 0.35) }
    if (voll) { d.say(`Dein Rucksack ist voll (${platz()}). Das Erz bleibt in der Wand. Bring deins zur Waage am Eingang oder in den Bergladen.`); d.ton('jam', 0) } else if (funde.size) { d.ton('pick', 0); d.say(`${[...funde].map(([t, n]) => `${n > 1 ? `${n}× ` : ''}${erzVon(t)!.name}`).join(', ')}! Im Rucksack: ${zahl()} von ${platz()}.`) }
    // Hohlraum dahinter?
    if (weg.some((q) => [[1, 0, 0], [-1, 0, 0], [0, 1, 0], [0, -1, 0], [0, 0, 1], [0, 0, -1]].some(([a, b, e]) => art(q.i + a, q.j + b, q.k + e) === AIR && !gStand.weg.has(zi(q.i + a, q.j + b, q.k + e)) && q.i + a > 3))) d.say('Da ist ein Hohlraum! Schau dich um.')
  }
  // ── Fluganzug: Geschosse sprengen Kugeln aus dem Fels ──
  const schussM = new THREE.MeshBasicMaterial({ color: 0xbfefff, toneMapped: false }), schussG = new THREE.SphereGeometry(0.16, 14, 10), schuesse: Array<{ x: number; y: number; z: number; dx: number; dy: number; dz: number; t: number; m: T.Mesh }> = []
  const schiess = (r?: { x: number; y: number; z: number }) => {
    const p = d.ich(); if (pause > 0 || p.lvl !== -4 || !p.ok) return; pause = 0.17; const c = Math.cos(p.pitch), v = r ? new THREE.Vector3(r.x, r.y, r.z).normalize() : new THREE.Vector3(Math.sin(p.yaw) * c, Math.sin(p.pitch), Math.cos(p.yaw) * c), m = new THREE.Mesh(schussG, schussM); m.frustumCulled = false; m.userData.neu = true; m.position.set(p.x, p.y + 1.35, p.z); d.scene.add(m); schuesse.push({ x: p.x, y: p.y + 1.35, z: p.z, dx: v.x, dy: v.y, dz: v.z, t: 0, m }); d.ton('schuss', 0)
  }
  const sprenge = (x: number, y: number, z: number, r = 3.5) => {
    const [i, j, k] = zelle(x, y, z), m = GR.c / 2, weg: Zelle[] = [], N = Math.ceil(r / GR.c); let zuviel = 0, n = 0, wert2 = 0
    for (let a = -N; a <= N; a++) for (let b = -N; b <= N; b++) for (let c = -N; c <= N; c++) {
      const q = { i: i + a, j: j + b, k: k + c }, t = art(q.i, q.j, q.k); if (!grabbar(t)) continue; const e = ecke(q.i, q.j, q.k); if (Math.hypot(e.x + m - x, e.y + m - y, e.z + m - z) > r) continue
      const s = zi(q.i, q.j, q.k), erz = erzVon(t); gStand.weg.add(s); if (gStand.g) gStand.g[s] = AIR; rest.delete(s); kerben.delete(s); weg.push(q); if (erz) { n++; if (zahl() < platz()) sack[t] = (sack[t] ?? 0) + 1; else { zuviel++; wert2 += erz.wert } }
    }
    const b = grubeBoden(x, z, y); d.ton('wumms', 4); d.wackeln(0.7); for (let q = 0; q < 3; q++) d.staub(x, y, z, 4, true); d.funken(x, y, z, 14)
    if (!weg.length) return; bau.neu(weg); bau.brocken(x, y, z, 16, b); speicherT = 2
    if (zuviel) { gibMarken(Math.floor(wert2 / 2)); d.say(`Rucksack voll: Berta sammelt ${zuviel}× Erz für dich ein, +${Math.floor(wert2 / 2)} Marken.`) } else if (n) { d.ton('pick', 0); d.say(`${n}× Erz herausgesprengt. Im Rucksack: ${zahl()} von ${platz()}.`) }
  }
  const tickSchuesse = (dt: number) => { for (let q = schuesse.length - 1; q >= 0; q--) { const s = schuesse[q]; s.t += dt; let hin = false; for (let w = 58 * dt; w > 0 && !hin; w -= 0.3) { s.x += s.dx * Math.min(0.3, w); s.y += s.dy * Math.min(0.3, w); s.z += s.dz * Math.min(0.3, w); hin = fels(s.x, s.y, s.z) } s.m.position.set(s.x, s.y, s.z); if (Math.random() < 0.5) d.funken(s.x, s.y, s.z, 1); if (hin || s.t > 2.5) { d.scene.remove(s.m); schuesse.splice(q, 1); if (hin && s.x > GR.x0 - 0.5) sprenge(s.x + s.dx * 0.9, s.y + s.dy * 0.9, s.z + s.dz * 0.9) } } }
  const los = () => { const q = ziel(); if (!q) return false; if (!grabbar(q.t)) { d.say('Das ist Urgestein. Hier kommt kein Werkzeug durch.'); d.ton('jam', 0); pause = 0.5; return true } if (bohrt <= 0 && pause <= 0) { const n = zi(q.i, q.j, q.k); z = { i: q.i, j: q.j, k: q.k }; soll = Math.max(0.04, dauer(q.t) * zeug().faktor); bohrt = soll * (rest.get(n) ?? 1); if (!kerben.has(n)) { kerben.set(n, { x: q.x, y: q.y, z: q.z, r: 0 }); if (kerben.size > 14) { const [a, b] = kerben.entries().next().value!; kerben.delete(a); rest.delete(a); bau.rund(b.x, b.y, b.z, 1.4) } } } return true }
  const verkauf = () => { const w = wert(); if (!w) { d.say('Die Waage ist leer. Hol erst Erz aus dem Berg!'); return } if (w < MIN) { d.say(`Dein Erz ist ${w} Coins wert. Die Waage nimmt erst ab ${MIN} Coins etwas an.`); d.ton('jam', 0); return }
    // höchstens 600 Coins auf einmal: die wertvollsten Stücke zuerst
    let s = 0; for (const e of [...ERZE].reverse()) while ((sack[e.t] ?? 0) > 0 && s + e.wert <= MAX) { sack[e.t]--; s += e.wert } speichern(); d.ton('open', 0); d.zahle(s); d.fertig() }
  const neuesFeld = () => { d.raeume(); schuesse.length = 0; resetT = -1e9; rest = new Map(); kerben.clear(); bohrt = 0; const drinnen = innen(); gStand.feld++; gStand.weg = new Set(); gStand.g = null; bau.alles(); speichern(); if (drinnen) { d.blende(); d.setFuss({ x: GR.x0 + 3, y: 0, z: GR.z, h: Math.PI / 2, lvl: -4 }) } d.say(`Neues Grubenfeld ${gStand.feld}! Der Fels ist unberührt, und die Adern liegen woanders. Werkzeug und Erz hast du noch.`) }
  const nachOben = (t: string) => { d.blende(); bohrt = 0; d.setFuss({ x: GR.x0 + 3, y: 0, z: GR.z, h: -Math.PI / 2, lvl: -4 }); d.say(t) }
  const anTafel = () => { const p = d.ich(); return innen() && p.x > GR.x0 - 5 && p.x < GR.x0 - 1 && p.z < GR.z - 1 && Math.abs(p.y) < 0.5 }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (p.fuss && p.ok && p.lvl === 0 && p.y < 2 && Math.hypot(p.x - LADEN.vx, p.z - LADEN.vz) < 2.7) return { t: 'Im Bergladen einkaufen (G)', tu: d.laden }
    if (!p.fuss || !p.ok || p.lvl !== -4 || bohrt > 0 || p.baut) return null
    if (anWaage()) return { t: zahl() ? `Erz verkaufen: ${wert()} Coins (G)` : 'Erz wiegen und verkaufen (G)', tu: verkauf }
    if (anTafel() && gStand.weg.size) { const ja = performance.now() - resetT < 5000; return { t: ja ? 'Wirklich zurücksetzen? (G)' : 'Erzgrube zurücksetzen (G)', tu: () => { if (ja) neuesFeld(); else { resetT = performance.now(); d.say('Noch einmal drücken: Alle Gänge sind dann zu. Werkzeug und Erz behältst du.') } } } }
    if (p.anzug) return { t: 'Fels wegsprengen (G)', tu: () => { schiess() } }; const q = ziel(); return q ? { t: grabbar(q.t) ? `${erzVon(q.t)?.name ?? GESTEIN[q.t]} abbauen (G)` : 'Urgestein', tu: () => { los() } } : null
  }
  const tick = (dt: number) => {
    const p = d.ich(), da = p.lvl === -4; pause -= dt; gStand.tempo = extra('schuhe'); for (const m of pfeile) m.visible = false; if (!da) werk.aus(); bau.tick(dt); { const e = Math.hypot(p.x - LADEN.x, p.z - LADEN.z); berta.visible = e < 120; if (e < 60) { d.pose(berta, performance.now() / 900, 0.04); if (e < 9) berta.rotation.y = Math.atan2(p.x - berta.position.x, p.z - berta.position.z) } } bau.zeige(da || (Math.hypot(p.x - GR.x0, p.z - GR.z) < 130 && p.y < 30)); if (speicherT > 0) { speicherT -= dt; if (speicherT <= 0) speichern() }
    if (da !== war) { war = da; if (da) { d.frei(); d.say(p.anzug ? 'Glück auf! Mit dem Fluganzug fliegst du auch hier. Schießen sprengt den Fels weg.' : zeugStand.s.besitz.length > 1 ? 'Glück auf! Schau auf den Fels und halte den Schlag-Knopf oder drück G. Klettern: Springen halten.' : 'Glück auf! Du hast Hammer und Meißel. Schau auf den Fels und halte den Schlag-Knopf oder drück G. Klettern: Springen halten. Besseres Werkzeug gibt es im Bergladen draußen.') } else { bohrt = 0; speichern() } }
    const c = Math.cos(p.pitch), dx = Math.sin(p.yaw) * c, dy = Math.sin(p.pitch), dz = Math.cos(p.yaw) * c; bau.lampe(p.x + Math.sin(p.h) * 0.2, p.y + 1.72, p.z + Math.cos(p.h) * 0.2, dx, dy, dz, da ? (p.anzug ? Math.max(2, extra('lampe')) : extra('lampe')) : 0.25); tickSchuesse(dt)
    if (!da) { bau.ziel(null, 0, 0); return }
    if (p.anzug) { bohrt = 0; if (d.halten()) schiess() } else if (bohrt <= 0 && d.halten() && drin() && !p.baut) los(); const q = bohrt > 0 && z ? null : ziel(), r = bohrt > 0 && z ? z : q && grabbar(q.t) ? q : null
    if (r) { const e = ecke(r.i, r.j, r.k), m = GR.c / 2; bau.ziel({ x: e.x + m, y: e.y + m, z: e.z + m }, erzVon(art(r.i, r.j, r.k))?.farbe ?? 0xffc860, bohrt > 0 ? 0.35 : 0.6) } else bau.ziel(null, 0, 0)
    if (bohrt > 0 && z) {
      const e = ecke(z.i, z.j, z.k), m = GR.c / 2, X = e.x + m, Y = e.y + m, Z = e.z + m, t = art(z.i, z.j, z.k); if (t === AIR || Math.hypot(X - p.x, Y - p.y - 1.2, Z - p.z) > 5.4 || !p.ok) { bohrt = 0; return }
      const nr = zi(z.i, z.j, z.k), kb = kerben.get(nr), masch = zeug().maschine; bohrt -= dt; rest.set(nr, Math.max(0, bohrt / soll)); if (masch) { tonT -= dt; if (tonT <= 0) { tonT = 0.085; d.ton('bohren', 0) } d.wackeln(0.05) } { const st = Math.floor((1 - bohrt / soll) * 5); if (kb && st > 0 && bohrt > 0 && kb.r !== 0.35 + st * 0.2) { kb.r = 0.35 + st * 0.2; bau.rund(kb.x, kb.y, kb.z, kb.r + 0.7) } } const L = Math.hypot(X - p.x, Y - p.y - 1.2, Z - p.z) || 1, k = Math.max(0.6, L - 1.3) / L, sx = p.x + (X - p.x) * k, sy = p.y + 1.2 + (Y - p.y - 1.2) * k, sz = p.z + (Z - p.z) * k
      ort = { x: kb?.x ?? sx, y: kb?.y ?? sy, z: kb?.z ?? sz, t }; if (masch) { if (Math.random() < dt * 24) d.staub(sx, sy, sz, 1); if (Math.random() < dt * (t === 3 ? 22 : 9)) d.funken(sx, sy, sz, 2) }
      if (bohrt <= 0) fertig(z)
    }
    spurT -= dt; if (spurT <= 0) { spurT = 0.5; const st = extra('spuer'), l = (st ? [14, 15, 16] : [14]).flatMap((t) => { const q = naechstes(p.x, p.y, p.z, t); return q ? [{ ...q, t }] : [] }).sort((a, b) => a.d - b.d); spur = l[0] ?? null; spuren = st > 1 ? l.sort((a, b) => a.t - b.t) : l.slice(0, 1) }
    // Pfeile vor der Nase: zeigen durch den Fels zum Erz
    spuren.forEach((q, n) => { const m = pfeile[n], v = n - (spuren.length - 1) / 2; m.visible = true; m.position.set(p.x + Math.sin(p.yaw) * 1.5 - Math.cos(p.yaw) * v * 0.62, p.y + 0.55, p.z + Math.cos(p.yaw) * 1.5 + Math.sin(p.yaw) * v * 0.62); const A = d.auge(), f = pV[0].set(q.x, q.y, q.z).sub(m.position).normalize(), u = pV[1].set(A.x, A.y, A.z).sub(m.position); u.addScaledVector(f, -u.dot(f)).normalize(); pM.makeBasis(pV[2].crossVectors(u, f), u, f); m.quaternion.setFromRotationMatrix(pM) /* flache Seite immer zum Auge */; m.scale.setScalar((spuren.length > 1 ? 1.25 : 1.6) * (q.d < 4 ? 1 + 0.15 * Math.sin(performance.now() / 90) : 1)); (m.material as T.MeshBasicMaterial).color.setHex(erzVon(q.t)!.farbe) })
    if (p.y > GR.ny * GR.c) { nachOben('Die Seilwinde hat dich zurück zum Eingang gezogen.'); return }
    if (p.y < grubeBoden(p.x, p.z, p.y) - 6 || p.y < -21) d.setFuss({ y: grubeBoden(p.x, p.z, 0) })
  }
  /** Werkzeug in den Händen, zeigt auf den Fels. Hammer und Hacke schlagen im Takt. */
  const haltung = (m: T.Group) => {
    const p = d.ich(); if (p.lvl !== -4 || p.anzug || p.baut) { werk.aus(); return }
    if (p.klettert && bohrt <= 0) { // Hände und Füße am Fels, abwechselnd nach oben
      werk.aus(); const u = m.userData as { armL?: T.Object3D; armR?: T.Object3D; elbowL?: T.Object3D; elbowR?: T.Object3D; legL?: T.Object3D; legR?: T.Object3D; kneeL?: T.Object3D; kneeR?: T.Object3D; ik?: boolean }, w = Math.sin(p.y * 3.4), H = (s: number, v: number) => new THREE.Vector3(s * 0.24, 1.72 + v * 0.17, 0.36); if (u.armL && u.armR) { reach(u.armL, u.elbowL, H(1, w), 1); reach(u.armR, u.elbowR, H(-1, -w), -1); u.ik = true }
      if (u.legL && u.legR) { u.legL.rotation.x = -0.75 + w * 0.4; u.legR.rotation.x = -0.75 - w * 0.4; if (u.kneeL) u.kneeL.rotation.x = 1.15 - w * 0.45; if (u.kneeR) u.kneeR.rotation.x = 1.15 + w * 0.45 } return
    }
    const an = bohrt > 0, n = an && z ? Math.max(-0.8, Math.min(0.9, Math.atan2(ecke(z.i, z.j, z.k).y + 1.2 - p.y - 1.2, 1.6))) : 0
    if (werk.halte(m, an, n)) { d.ton('meissel', 0); d.wackeln(0.08); d.funken(ort.x, ort.y, ort.z, ort.t === 3 || ort.t >= 10 ? 5 : 2); d.staub(ort.x, ort.y, ort.z, 1); bau.brocken(ort.x, ort.y, ort.z, 2, Math.min(p.y, ort.y), erzVon(ort.t)?.farbe ?? 0x8a847c) }
  }
  const ui = (): EinsatzUi | null => {
    const p = d.ich(); if (p.lvl !== -4 || !p.fuss) return null; const s = spur, e = erzVon(s?.t ?? 14)!; let wo = 'nichts mehr in diesem Feld'
    if (s) { const w = Math.atan2(Math.sin(Math.atan2(s.x - p.x, s.z - p.z) - p.yaw), Math.cos(Math.atan2(s.x - p.x, s.z - p.z) - p.yaw)), dh = s.y - p.y - 1; wo = `${Math.round(s.d)} m ${Math.abs(w) < 0.5 ? 'vor dir' : Math.abs(w) > 2.6 ? 'hinter dir' : w > 0 ? 'links' : 'rechts'}${dh > 1.6 ? ', weiter oben' : dh < -1.6 ? ', weiter unten' : ''}` }
    return { titel: `Erzgrube, Feld ${gStand.feld} · ${zeug().name}`, frage: false, rest: 0, frei: true, funk: `Spürgerät ${e.name}: ${wo}`, stand: Math.round((zahl() / platz()) * 100), schritte: [{ t: `Rucksack ${zahl()}/${platz()}: ${ERZE.filter((q) => sack[q.t]).map((q) => `${sack[q.t]}× ${q.name}`).join(', ') || 'leer'}`, ok: false, jetzt: false }, { t: wert() >= MIN ? `Verkauf an der Waage: ${wert()} Coins` : `Waage ab ${MIN} Coins, du hast ${wert()}`, ok: wert() >= MIN, jetzt: wert() >= MIN }] }
  }
  return { tick, haltung, ui, schiess, sprenge, zurueck: neuesFeld, erzWert: wert, /** Erz im Bergladen eintauschen: liefert den Wert */ tausche: () => { const w = wert(); sack = {}; speichern(); return w }, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, im: () => innen(), traegt: () => innen(), bohrt: () => bohrt > 0, stop: () => { if (d.ich().x > GR.x0 + 9 || Math.abs(d.ich().y) > 1) nachOben('Die Seilwinde hat dich zurück zum Eingang gezogen.') }, stand: () => ({ sack, weg: gStand.weg.size, feld: gStand.feld, spur, bohrt, z }), gib: (t: number, n: number) => { sack[t] = n }, alles: () => bau.alles(), dispose: () => { speichern(); werk.aus(); bude.dispose(); d.scene.remove(berta); bau.dispose() } }
}
