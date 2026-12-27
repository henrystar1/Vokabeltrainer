import type * as T from 'three'
import type { Boom } from './boom'
import { FIRE, HOSPITAL, POLICE, type Bld } from './city'
import { BOT_AUS, DAUER, TITEL, einsatzJetzt, fahrt, fahrzeit, lauf, lauflang, stelle, wachs, wasTun, weg, type Dienst, type Einsatz, type Fahrt, type Kante } from './einsatz'
import type { Pt } from './route'
type THREE = typeof import('three')
type G = T.Group

export interface Wo { x: number; z: number; y: number; h: number }
export interface Deps {
  THREE: THREE; scene: T.Scene; boom: Boom; kanten: Kante[]
  /** Modelle */ wagen: (art: 'leiter' | 'lf' | 'kdow' | 'rtw' | 'pol') => G; mann: (art: 'f' | 'm') => G; opfer: (n: number) => G; trage: () => G; wrack: (kind: string, color: string) => G
  leiter: (g: G, k: number, yaw: number) => void; blau: (g: G, ms: number) => void; pose: (m: G, ph: number, sp: number) => void
  boden: (x: number, z: number) => number
  /** ich: zu Fuß oder im Fahrzeug */ ich: () => Wo & { fuss: boolean; v: number; kind: string; haus: Bld | null; blick: { x: number; y: number; z: number } }
  dienst: () => '' | Dienst; name: () => string
  /** sind andere Menschen als Feuerwehr im Dienst? */ helfer: (d: Dienst) => number
  /** Position eines Mitspielers */ wer: (id: string) => Wo | null
  senden: (p: Record<string, unknown>) => void; id: string
  say: (s: string) => void; ton: (k: 'alarm' | 'pick' | 'open' | 'punch', d: number) => void
  /** Einsatz bezahlt */ lohn: (d: Dienst) => void
  /** Minispiel öffnen; ruft `ok` mit der Güte 0–1 auf */ spiel: (k: 'puls' | 'op', ok: (q: number) => void) => void
  hurt: (d: number) => void; aendert: () => void
}
export interface EinsatzUi { titel: string; frage: boolean; funk: string; schritte: Array<{ t: string; ok: boolean; jetzt: boolean }>; rest: number; stand?: number; /** auch ohne Dienst zeigen (Hof, Meer) */ frei?: boolean }
interface Unit { art: 'leiter' | 'lf' | 'kdow' | 'rtw' | 'pol'; m: G; hin: Fahrt; los: number; an: number; heim: { x: number; z: number }; back: Fahrt | null; ab: number; x: number; z: number; h: number; v: number; da: boolean; quer?: number; weg?: boolean }
interface Mann { m: G; art: 'f' | 'm'; u: Unit; n: number; x: number; z: number; ph: number }
type Stufe = 'hin' | 'arbeit' | 'laden' | 'klinik' | 'sperre' | 'sichern'

const DROPS = 260, STOCK = ['Erdgeschoss', '1. Stock', '2. Stock', '3. Stock']
export function makeEinsatz(d: Deps) {
  const { THREE, scene, boom } = d, root = new THREE.Group(); scene.add(root)
  // Wasser: ein Vorrat Tropfen für alle Strahlen
  const dg = new THREE.IcosahedronGeometry(0.07, 0), dm = new THREE.MeshStandardMaterial({ color: 0xcfe9f7, roughness: 0.15, metalness: 0.1, transparent: true, opacity: 0.72 }), drops = new THREE.InstancedMesh(dg, dm, DROPS); drops.frustumCulled = false; drops.count = 0; scene.add(drops)
  const o = new THREE.Object3D(); let dn = 0, wt = 0, dampf = 0
  const strahl = (ax: number, ay: number, az: number, bx: number, by: number, bz: number, n = 34) => {
    const L = Math.hypot(bx - ax, by - ay, bz - az), up = L * 0.09
    for (let i = 0; i < n && dn < DROPS; i++) { const u = (i / n + wt * (16 / Math.max(6, L))) % 1, j = u * 0.5; o.position.set(ax + (bx - ax) * u + (Math.random() - 0.5) * j, ay + (by - ay) * u + Math.sin(u * Math.PI) * up + (Math.random() - 0.5) * j, az + (bz - az) * u + (Math.random() - 0.5) * j); o.scale.setScalar(1 + u * 1.6); o.scale.y *= 0.8; o.updateMatrix(); drops.setMatrixAt(dn++, o.matrix) }
    if (dampf > 0.07) boom.smoke(bx, by, bz, 0.7, 1)
  }
  const schlauchM = new THREE.MeshStandardMaterial({ color: 0xd9c9a3, roughness: 0.9 }), schlauchG = new THREE.CylinderGeometry(0.045, 0.045, 1, 6).rotateX(Math.PI / 2)
  const pfeil = new THREE.Mesh(new THREE.ConeGeometry(0.35, 0.8, 4), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); pfeil.rotation.x = Math.PI; pfeil.visible = false; scene.add(pfeil)

  let e: Einsatz | null = null, units: Unit[] = [], maenner: Mann[] = [], opfer: G | null = null, trage: G | null = null, deko: T.Object3D[] = [], schlauch: T.Mesh[] = []
  let bot = [0, 0, 0, 0], mein = [0, 0, 0, 0]; const andere = new Map<string, number[]>()
  /** 0 liegt, 1 versorgt, 2 auf der Trage, 3 im Wagen, 4 fertig; `wer` = Mensch, der sich kümmert */
  let op = { ph: 0, wer: '', t: 0 }, fertigT = 0, letzt = 0, gesendet = '', leiterK = 0, angesagt = -1, abgelehnt = -1, sperreT = 0, einsatzN = 0
  let mis: { slot: number; d: Dienst; st: Stufe; q: number; art: Einsatz['art']; op?: boolean } | null = null

  const raus = () => { root.clear(); for (const m of schlauch) scene.remove(m); units = []; maenner = []; opfer = trage = null; deko = []; schlauch = [] }
  const add = <M extends T.Object3D>(m: M): M => { root.add(m); return m }
  const spot = (q: Einsatz, u: number, v = 0) => ({ x: q.x + Math.sin(q.h) * u + Math.cos(q.h) * v, z: q.z + Math.cos(q.h) * u - Math.sin(q.h) * v })
  const unit = (art: Unit['art'], von: { x: number; z: number }, nach: { x: number; z: number }, los: number, quer?: number) => { const hin = fahrt(von, nach), m = add(d.wagen(art)); units.push({ art, m, hin, los, an: los + fahrzeit(hin), heim: von, back: null, ab: 0, x: von.x, z: von.z, h: 0, v: 0, da: false, quer }) }
  const start = (q: Einsatz) => {
    raus(); e = q; bot = [0, 0, 0, 0]; mein = [0, 0, 0, 0]; andere.clear(); op = { ph: 0, wer: '', t: 0 }; fertigT = 0; leiterK = 0; sperreT = 0; einsatzN = (Date.now() - q.startMs) / 1000
    const hof = (s: { x: number; z: number }) => ({ x: s.x, z: s.z }), fw = FIRE.slots, kh = HOSPITAL.slots[1], pw = POLICE.slots
    if (q.art === 'kueche') { unit('kdow', hof(fw[4]), spot(q, -11), 5); unit('lf', hof(fw[2]), spot(q, 0), 7); unit('leiter', hof(fw[1]), spot(q, 12.5), 10) }
    if (q.art === 'unfall') { unit('lf', hof(fw[2]), spot(q, -15, 2), 8); if (d.dienst() !== 'p') { unit('pol', hof(pw[0]), spot(q, -27), 3, 1.1); unit('pol', hof(pw[1]), spot(q, 27), 5, 1.1) } }
    if (q.opfer) { unit('rtw', hof(kh), spot(q, q.art === 'unfall' ? 13 : -20, 1), 9); opfer = add(d.opfer(q.slot)); trage = add(d.trage()); trage.visible = false }
    for (const u of units) { if (u.art === 'lf') for (let n = 0; n < 4; n++) maenner.push({ m: add(d.mann('f')), art: 'f', u, n, x: u.x, z: u.z, ph: n * 2 }); if (u.art === 'rtw') for (let n = 0; n < 2; n++) maenner.push({ m: add(d.mann('m')), art: 'm', u, n, x: u.x, z: u.z, ph: n * 2 }) }
    for (const m of maenner) m.m.visible = false
    for (const w of q.wracks) { const m = add(d.wrack(w.kind, w.color)); m.position.set(w.x, d.boden(w.x, w.z), w.z); m.rotation.y = w.h; deko.push(m) }
    if (q.zu) { // Pylonen quer über die Straße
      const cg = new THREE.ConeGeometry(0.2, 0.62, 12).translate(0, 0.34, 0), fuss = new THREE.BoxGeometry(0.46, 0.05, 0.46), cm = new THREE.MeshStandardMaterial({ color: 0xf0560f, roughness: 0.6 }), wm = new THREE.MeshStandardMaterial({ color: 0xf4f4f0, roughness: 0.5 }), band = new THREE.CylinderGeometry(0.105, 0.14, 0.13, 12).translate(0, 0.4, 0)
      for (const u of [-31, 31]) for (let v = -6; v <= 6; v += 2.4) { const s = spot(q, u, v), g = new THREE.Group(); g.add(new THREE.Mesh(cg, cm), new THREE.Mesh(fuss, cm), new THREE.Mesh(band, wm)); g.position.set(s.x, d.boden(s.x, s.z), s.z); g.userData.kegel = u; add(g); deko.push(g) }
    }
  }
  /** Schaden am Feuer durch alle zusammen (100 = aus) */
  const nass = (i: number) => { let k = bot[i] + mein[i]; for (const l of andere.values()) k += l[i] ?? 0; return k }
  const zeit = (ms: number) => (e ? (ms - e.startMs) / 1000 : 0)
  const brennt = (i: number, t: number) => (e && e.herde[i] && !fertigT ? wachs(e.herde[i], t) * Math.max(0, 1 - nass(i) / 100) : 0)
  const alleAus = (t: number) => { if (!e) return true; const an = e.herde.map((h, i) => (t >= h.ab ? nass(i) < 100 : false)); return !an.some(Boolean) && t > (e.herde[0]?.ab ?? 0) }
  const opferFertig = () => !e?.opfer || op.ph >= 3

  const tickUnits = (t: number, ms: number) => {
    for (const u of units) {
      if (u.art === 'rtw' && op.wer && !u.da) { u.weg = true } // ein Mensch übernimmt den Patienten
      if (u.weg) { u.m.visible = false; continue }
      const ox = u.x, oz = u.z; let s: { x: number; z: number; h: number }
      if (u.ab && t > u.ab) { u.back ??= fahrt({ x: u.x, z: u.z }, u.heim); u.da = false; const q = t - u.ab; s = stelle(u.back, weg(u.back, q)); if (q > fahrzeit(u.back)) { u.weg = true; continue } }
      else { s = stelle(u.hin, weg(u.hin, t - u.los)); u.da = t >= u.an; if (u.quer) s.h += u.quer * Math.max(0, Math.min(1, (t - u.an + 2) / 2)) }
      u.x = s.x; u.z = s.z; u.h = s.h; u.v = Math.hypot(s.x - ox, s.z - oz) * 60; const m = u.m, wh = (m.userData.wheels ?? []) as G[]; m.visible = t >= u.los
      m.position.set(s.x, d.boden(s.x, s.z), s.z); m.rotation.y = s.h; if (u.v < 200) for (const w of wh) for (const c of w.children) c.rotation.x += Math.hypot(s.x - ox, s.z - oz) / ((m.userData.wheelR as number | undefined) ?? 0.5)
      if (!u.ab || t < u.ab) d.blau(m, ms)
    }
  }
  const seite = (u: Unit, n: number): Pt => { const s = n % 2 ? 1 : -1; return [u.x + Math.cos(u.h) * s * 1.9 - Math.sin(u.h) * (n > 1 ? 2 : 0), u.z - Math.sin(u.h) * s * 1.9 - Math.cos(u.h) * (n > 1 ? 2 : 0)] }
  const heck = (u: { x: number; z: number; h: number }, s = 0): Pt => [u.x - Math.sin(u.h) * 4.3 + Math.cos(u.h) * s, u.z - Math.cos(u.h) * 4.3 - Math.sin(u.h) * s]
  const knien = (m: G, pump: number) => { const u = m.userData as Record<string, G>; if (!u.legL) return; u.legL.rotation.x = u.legR.rotation.x = -0.35; if (u.kneeL) u.kneeL.rotation.x = u.kneeR.rotation.x = 1.9; m.position.y -= 0.38; u.armL.rotation.x = u.armR.rotation.x = -1.05 + pump * 0.12; if (u.elbowL) u.elbowL.rotation.x = u.elbowR.rotation.x = -0.1 - pump * 0.25; if (m.children[0]) m.children[0].rotation.x = 0.35 + pump * 0.1 }

  const tickLeute = (t: number, dt: number) => {
    if (!e) return; const me = d.ich(), innen = !!e.b && me.haus === e.b
    for (const m of maenner) {
      const u = m.u, g = m.m; m.ph += dt * 9; if (u.weg || (!u.da && !u.ab)) { g.visible = false; continue }
      const s0 = t - u.an - 0.8 - m.n * 0.45, st = seite(u, m.n); let p = { x: st[0], z: st[1], h: u.h, da: true }, sicht = s0 > 0, y: number | null = null, geht = false
      if (m.art === 'f') {
        const zur = fertigT ? t - fertigT - 1.5 - m.n * 0.5 : -1, ziel: Pt[] = [st]
        const hi = m.n >= 2 && e.herde.length > 2 ? m.n : m.n % Math.max(1, e.herde.length), H = e.herde[hi] ?? null
        if (e.tuer && m.n < 2) { const D = e.tuer; ziel.push([D.x + D.nx * 3.4 + D.nz * (m.n ? 0.7 : -0.7), D.z + D.nz * 3.4 + D.nx * (m.n ? 0.7 : -0.7)], [D.x + D.nx * 0.2, D.z + D.nz * 0.2]) }
        else if (H && e.tuer) ziel.push([H.x + H.nx * 8 + H.nz * (m.n - 2.5) * 2.4, H.z + H.nz * 8 + H.nx * (m.n - 2.5) * 2.4])
        else if (H) ziel.push([H.x - Math.sin(e.h) * (5 + m.n) + Math.cos(e.h) * (m.n - 1.5) * 1.7, H.z - Math.cos(e.h) * (5 + m.n) - Math.sin(e.h) * (m.n - 1.5) * 1.7])
        else ziel.push([e.x + Math.cos(m.n * 1.6) * 5, e.z + Math.sin(m.n * 1.6) * 5])
        if (zur > 0) { const r = [...ziel].reverse(), q = lauf(r, zur); p = q; geht = !q.da; if (q.da) sicht = false }
        else if (s0 > 0) {
          const q = lauf(ziel, s0); p = q; geht = !q.da
          if (q.da && e.tuer && m.n < 2) { // im Haus: nur zu sehen, wenn man selbst drin ist
            const k = e.herde.findIndex((h, i) => t >= h.ab && nass(i) < 100), h = e.herde[k < 0 ? 0 : k]; sicht = innen
            if (innen) { const a = m.n ? 0.7 : -0.7; p = { x: h.ix - h.nx * 2.6 + h.nz * a, z: h.iz - h.nz * 2.6 + h.nx * a, h: Math.atan2(h.nx, h.nz), da: true }; y = h.iy; if (k >= 0 && !m.n) strahl(p.x + h.nx * 0.5, y + 1.15, p.z + h.nz * 0.5, h.ix, h.iy + 0.7, h.iz, 22) }
          } else if (q.da && H && !fertigT) { p.h = Math.atan2(H.x - q.x, H.z - q.z); if (t >= H.ab && nass(hi) < 100) strahl(q.x + Math.sin(p.h) * 0.6, d.boden(q.x, q.z) + 1.2, q.z + Math.cos(p.h) * 0.6, H.x, H.y, H.z) }
        }
      } else {
        const V = e.opfer!, sd = m.n ? 1 : -1, an: Pt[] = [heck(u, sd * 0.6), [V.x + Math.cos(V.h) * sd * 0.75, V.z - Math.sin(V.h) * sd * 0.75]], T1 = lauflang(an) / 3.2, T2 = T1 + 14, T3 = T2 + lauflang(an) / 1.7, q0 = t - u.an - 1
        sicht = q0 > 0 && !op.wer
        if (q0 < T1) { p = lauf(an, q0); geht = true } else if (q0 < T2) { p = { x: an[1][0], z: an[1][1], h: Math.atan2(V.x - an[1][0], V.z - an[1][1]), da: true }; if (!op.wer && op.ph < 1 && q0 > T2 - 0.5) op = { ...op, ph: 1 } }
        else if (q0 < T3) { const q = lauf([[V.x, V.z], heck(u)], q0 - T2, 1.7), vor = m.n ? 1.1 : -1.1; p = { x: q.x + Math.sin(q.h) * vor, z: q.z + Math.cos(q.h) * vor, h: q.h, da: false }; geht = true; if (!op.wer) { op = { ...op, ph: 2 }; if (!m.n) legTrage(q.x, q.z, q.h) } }
        else { sicht = false; if (!op.wer && op.ph < 3) { op = { ...op, ph: 3 }; u.ab = t + 2 } }
        if (q0 >= T1 && q0 < T2 && sicht) { g.position.set(p.x, d.boden(p.x, p.z), p.z); g.rotation.y = p.h; d.pose(g, 0, 0); knien(g, m.n ? 0 : Math.max(0, Math.sin(t * 11))); g.visible = true; continue }
      }
      g.visible = sicht; if (!sicht) continue
      m.x = p.x; m.z = p.z; g.position.set(p.x, y ?? d.boden(p.x, p.z), p.z); g.rotation.y = p.h; d.pose(g, m.ph, geht ? 4 : 0); const a = g.userData as Record<string, G>; if (a.armL && (m.art === 'm' ? op.ph === 2 : true)) { a.armL.rotation.x = -1.05; a.armR.rotation.x = -0.95 }
    }
    // Schläuche vom Löschzug zu den Leuten draußen
    const lf = units.find((u) => u.art === 'lf' && u.da && !u.weg); let k = 0
    if (lf && !fertigT && e.herde.length) for (const m of maenner) { if (m.art !== 'f' || m.u !== lf || !m.m.visible || t - lf.an < 3) continue; const q = (schlauch[k] ??= (() => { const h = new THREE.Mesh(schlauchG, schlauchM); scene.add(h); return h })()), a = heck(lf), dx = m.x - a[0], dz = m.z - a[1], L = Math.hypot(dx, dz); q.visible = L > 1; q.position.set((m.x + a[0]) / 2, d.boden(m.x, m.z) + 0.07, (m.z + a[1]) / 2); q.rotation.y = Math.atan2(dx, dz); q.scale.set(1, 1, L); k++ }
    for (; k < schlauch.length; k++) schlauch[k].visible = false
  }
  const legTrage = (x: number, z: number, h: number, y = d.boden(x, z)) => { if (!trage || !opfer) return; trage.visible = opfer.visible = true; trage.position.set(x, y + 0.62, z); trage.rotation.y = h; opfer.position.set(x + Math.sin(h) * 0.85, y + 0.86, z + Math.cos(h) * 0.85); opfer.rotation.set(-Math.PI / 2, h, 0, 'YXZ') }
  const tickOpfer = () => {
    if (!e?.opfer || !opfer || !trage) return; const V = e.opfer
    if (op.ph < 2) { trage.visible = false; opfer.visible = true; opfer.position.set(V.x + Math.sin(V.h) * 0.85, d.boden(V.x, V.z) + 0.14, V.z + Math.cos(V.h) * 0.85); opfer.rotation.set(-Math.PI / 2, V.h, 0, 'YXZ') }
    else if (op.ph === 2 && op.wer) { const w = op.wer === d.id ? d.ich() : d.wer(op.wer); if (w) legTrage(w.x + Math.sin(w.h) * 1.7, w.z + Math.cos(w.h) * 1.7, w.h, w.y) }
    else if (op.ph >= 3) opfer.visible = trage.visible = false
  }
  const melden = () => { if (!e) return; const p = { s: e.slot, u: d.id, d: mein.map(Math.round), o: op.wer === d.id ? op.ph : -1 }, k = JSON.stringify(p), n = performance.now(); if ((k !== gesendet && n - letzt > 700) || (n - letzt > 5000 && (mein.some(Boolean) || op.wer === d.id))) { letzt = n; gesendet = k; d.senden(p) } }

  // ── Mein Einsatz ──
  const aufgeben = (text = '') => { if (!mis) return; if (op.wer === d.id && op.ph < 3) { op = { ph: Math.min(op.ph, 1), wer: '', t: 0 }; d.senden({ s: e?.slot ?? 0, u: d.id, d: mein.map(Math.round), o: -2 }) } mis = null; if (text) d.say(text); d.aendert() }
  const geschafft = (text: string) => { const q = mis; if (!q) return; mis = null; d.say(text); d.ton('pick', 0); d.lohn(q.d); d.aendert() }
  const sperren = () => (e ? [spot(e, -27), spot(e, 27)] : [])
  const klinik = { x: (HOSPITAL.lot.x0 + HOSPITAL.lot.x1) / 2, z: HOSPITAL.lot.z1 - 12 }
  const tickMis = (dt: number, t: number) => {
    const q = mis; if (!q) return; const me = d.ich()
    if (d.dienst() !== q.d) { aufgeben(); return }
    if (q.st !== 'klinik' && (!e || e.slot !== q.slot)) { aufgeben('Der Einsatz ist vorbei.'); return }
    if (!e && q.st !== 'klinik') return
    if (q.d === 'f' && e) { if (q.st === 'hin' && (Math.hypot(me.x - e.x, me.z - e.z) < 45 || (!!e.b && d.ich().haus === e.b))) { q.st = 'arbeit'; d.say(q.art === 'kueche' ? 'Einsatzleiter: „Steig aus, nimm den Schlauch (F) und lösch die Brandherde. Geh ruhig rein!“' : 'Einsatzleiter: „Sicher die Unfallstelle und lösch, falls es brennt!“') } if (q.st === 'arbeit' && fertigT) { if (mein.reduce((a, b) => a + b, 0) > 20 || !e.herde.length) geschafft('Feuer aus! Starke Arbeit.'); else aufgeben('Das Feuer ist aus. Diesmal waren die anderen schneller.') } }
    if (q.d === 'm') {
      if (q.st === 'hin' && op.wer && op.wer !== d.id) { aufgeben('Ein anderer Sanitäter kümmert sich schon.'); return }
      if (q.st === 'hin' && op.wer !== d.id && op.ph > 0) { aufgeben('Die Kollegen haben den Patienten schon versorgt.'); return }
      if (q.st === 'klinik' && me.kind === 'ambulance' && Math.hypot(me.x - klinik.x, me.z - klinik.z) < 30 && Math.abs(me.v) < 4 && !q.op) { q.op = true; if (q.q < 0.75) { d.say('Der Patient muss operiert werden – du hilfst dem Arzt.'); d.spiel('op', (k) => geschafft(k > 0.6 ? 'Operation gelungen! Der Patient wird wieder gesund.' : 'Knapp, aber geschafft. Der Patient lebt.')) } else geschafft('Patient übergeben. Ihm geht es schon besser!') }
    }
    if (q.d === 'p' && e) {
      if (q.st === 'hin' && !me.fuss && Math.abs(me.v) < 1.2 && sperren().some((s) => Math.hypot(s.x - me.x, s.z - me.z) < 10)) { sperreT += dt; if (sperreT > 1.5) { q.st = 'sichern'; d.say('Straße gesperrt! Bleib hier, bis Feuerwehr und Sanitäter fertig sind.') } } else if (q.st === 'hin') sperreT = 0
      if (q.st === 'sichern' && t > 30 && (fertigT || alleAus(t)) && opferFertig()) { if (Math.hypot(me.x - e.x, me.z - e.z) < 60) geschafft('Unfallstelle geräumt. Gute Arbeit!'); else aufgeben('Du warst zu weit weg von der Unfallstelle.') }
    }
  }
  const nahOpfer = (me: Wo) => !!e?.opfer && Math.hypot(e.opfer.x - me.x, e.opfer.z - me.z) < 2.6
  /** Mein Krankenwagen in der Nähe (abgestellt) */
  let rtwNah: (x: number, z: number) => boolean = () => false
  const hinweis = (): string | null => {
    const q = mis; if (!q || !e || q.d !== 'm') return null; const me = d.ich(); if (!me.fuss) return null
    if (q.st === 'hin' && nahOpfer(me) && !op.wer) return 'Patient versorgen (G)'
    if (q.st === 'laden' && rtwNah(me.x, me.z)) return 'Patient einladen (G)'
    return null
  }
  const taste = (): boolean => {
    const w = hinweis(), q = mis; if (!w || !q || !e) return false
    if (q.st === 'hin') { op = { ph: 0, wer: d.id, t: 0 }; const s = e.slot; d.senden({ s, u: d.id, d: mein.map(Math.round), o: 0 }); d.spiel('puls', (k) => { if (!mis || mis.slot !== s) return; mis.q = k; mis.st = 'laden'; op = { ph: 2, wer: d.id, t: 0 }; d.say(k > 0.75 ? 'Stabil! Schieb die Trage zum Krankenwagen.' : 'Er atmet, muss aber operiert werden. Schnell zum Krankenwagen!'); d.aendert() }); return true }
    if (q.st === 'laden') { op = { ...op, ph: 3 }; q.st = 'klinik'; d.ton('open', 0); d.say('Patient ist drin. Fahr ihn ins Krankenhaus!'); d.aendert(); return true }
    return false
  }
  const ziel = (): { x: number; z: number } | null => {
    const q = mis; if (!q) return null; const me = d.ich()
    if (q.st === 'klinik') return klinik; if (!e) return null
    if (q.st === 'hin') {
      const kind = q.d === 'f' ? 'firetruck' : q.d === 'm' ? 'ambulance' : '', weit = Math.hypot(me.x - e.x, me.z - e.z) > 70
      if (kind && weit && me.kind !== kind) { const s = q.d === 'f' ? FIRE.slots[0] : HOSPITAL.slots[0]; if (Math.hypot(me.x - s.x, me.z - s.z) < Math.hypot(me.x - e.x, me.z - e.z)) return { x: s.x, z: s.z } }
      if (q.d === 'p') return sperren().sort((a, b) => Math.hypot(a.x - me.x, a.z - me.z) - Math.hypot(b.x - me.x, b.z - me.z))[0]
      return q.d === 'm' && e.opfer ? e.opfer : { x: e.x, z: e.z }
    }
    return null
  }
  const ui = (): EinsatzUi | null => {
    const D = d.dienst(), ms = Date.now(), t = zeit(ms); if (!mis) { if (!e || !D || !wasTun(e.art, D) || abgelehnt === e.slot || fertigT || t > 150 || (D === 'm' && (!e.opfer || op.ph > 0 || op.wer))) return null; return { titel: TITEL[e.art], frage: true, funk: e.art === 'kueche' ? 'In einer Küche hat der Herd Feuer gefangen.' : e.art === 'unfall' ? 'Zwei Autos sind zusammengestoßen.' : 'Jemand liegt auf dem Gehweg.', schritte: [], rest: Math.max(0, Math.round(Math.hypot(d.ich().x - e.x, d.ich().z - e.z))) } }
    const q = mis, S = (l: Array<[string, Stufe[]]>) => { const i = l.findIndex(([, s]) => s.includes(q.st)); return l.map(([tx], k) => ({ t: tx, ok: k < i, jetzt: k === i })) }, me = d.ich(), mit = q.d === 'f' ? me.kind === 'firetruck' : q.d === 'm' ? me.kind === 'ambulance' : true
    const los = q.d === 'f' ? (mit ? 'Fahr zum Einsatz' : 'Hol den Löschzug an der Wache oder lauf hin') : q.d === 'm' ? (mit ? 'Fahr zum Patienten' : 'Hol den Krankenwagen am Krankenhaus') : 'Fahr zur Unfallstelle'
    let funk = '', stand: number | undefined
    if (q.d === 'f' && e) { const l = e.herde.map((h, i) => ({ h, i })).filter((x) => t >= x.h.ab && nass(x.i) < 100); stand = l.length ? Math.round(100 - l.reduce((a, x) => a + Math.max(0, 100 - nass(x.i)), 0) / l.length) : 100; if (q.st === 'arbeit') funk = l.length ? `${l.length === 1 ? 'Noch ein Brandherd' : `${l.length} Brandherde`}: ${e.b ? l.map((x) => STOCK[x.h.stock] ?? 'oben').filter((v, i, a) => a.indexOf(v) === i).join(', ') : 'am Motor'}. Folge dem gelben Pfeil.` : 'Alles unter Kontrolle.' }
    if (q.d === 'm') funk = q.st === 'laden' ? 'Schieb die Trage hinten an deinen Krankenwagen.' : q.st === 'klinik' ? 'Fahr auf den Hof des Krankenhauses und halt an.' : ''
    if (q.d === 'p') funk = q.st === 'hin' ? 'Stell dein Auto quer an den markierten Punkt.' : q.st === 'sichern' ? 'Bleib in der Nähe, bis alle fertig sind.' : ''
    return { titel: TITEL[q.art], frage: false, funk, stand, rest: 0, schritte: q.d === 'f' ? S([[los, ['hin']], [q.art === 'kueche' ? 'Brandherde löschen' : 'Unfallstelle sichern und löschen', ['arbeit']]]) : q.d === 'm' ? S([[los, ['hin']], ['Patient versorgen und einladen', ['laden']], ['Ins Krankenhaus bringen', ['klinik']]]) : S([[los, ['hin']], ['Straße gesperrt halten', ['sichern']]]) }
  }

  return {
    jetzt: () => e, ui, ziel, hinweis, taste, aufgeben, im: () => !!mis, setRtw: (f: (x: number, z: number) => boolean) => { rtwNah = f },
    annehmen: () => { const D = d.dienst(); if (!e || !D || mis || fertigT) return; mis = { slot: e.slot, d: D, st: 'hin', q: 1, art: e.art }; d.ton('alarm', 0); d.say('Einsatz angenommen. Der Pfeil am Tacho zeigt den Weg.'); d.aendert() },
    ablehnen: () => { if (e) abgelehnt = e.slot; d.aendert() },
    /** Fahrzeuge der Bots, z. B. als Hindernis */ wagen: () => units.filter((u) => !u.weg && u.m.visible).map((u) => ({ x: u.x, z: u.z, h: u.h, v: Math.min(20, u.v), mesh: u.m, kind: u.art === 'kdow' || u.art === 'pol' ? 'suv' : u.art === 'rtw' ? 'ambulance' : 'firetruck' })).concat(e ? e.wracks.map((w, i) => ({ x: w.x, z: w.z, h: w.h, v: 0, mesh: deko[i] as G, kind: w.kind })) : []),
    /** gesperrtes Straßenstück? */ zu: (a: { i: number; j: number }, b: { i: number; j: number }) => { const z = e?.zu; return !!z && !fertigT && ((z[0] === a.i && z[1] === a.j && z[2] === b.i && z[3] === b.j) || (z[2] === a.i && z[3] === a.j && z[0] === b.i && z[1] === b.j)) },
    /** Wasserstrahl eines Menschen: trifft den Herd, auf den er zielt (von außen das Fenster, drinnen das Feuer im Zimmer) */
    wasser: (ax: number, ay: number, az: number, dx: number, dy: number, dz: number, reach: number, power: number, grob = false): void => {
      let best = -1, ba = 0.2, bx = ax + dx * reach, by = Math.max(d.boden(ax + dx * reach, az + dz * reach), ay + dy * reach), bz = az + dz * reach; const t = zeit(Date.now()), innen = !!e?.b && d.ich().haus === e.b
      e?.herde.forEach((h, i) => { if (t < h.ab || nass(i) >= 100 || fertigT) return; const px = innen ? h.ix : h.x, py = innen ? h.iy + 0.7 : h.y, pz = innen ? h.iz : h.z, l = Math.hypot(px - ax, py - ay, pz - az); if (l > reach || (innen && Math.abs(py - ay) > 2.4)) return; const a = grob ? Math.abs(Math.atan2((px - ax) * dz - (pz - az) * dx, (px - ax) * dx + (pz - az) * dz)) * 0.45 : Math.acos(Math.min(1, ((px - ax) * dx + (py - ay) * dy + (pz - az) * dz) / l)) - 0.7 / l; if (a < ba) { ba = a; best = i; bx = px; by = py; bz = pz } })
      strahl(ax, ay, az, bx, by, bz, 60); if (best >= 0) { const vor = nass(best); mein[best] += power * (innen ? 1.5 : 1); if (vor < 100 && nass(best) >= 100) { boom.smoke(bx, by, bz, 2.4, 1); d.say('Brandherd gelöscht!') } }
    },
    /** alte Meldung „gelöscht“ (Admin-Bots) */ hilf: () => { bot = bot.map((x) => x + 60) },
    net: (p: Record<string, unknown>) => {
      const u = typeof p.u === 'string' ? p.u : ''; if (!e || Number(p.s) !== e.slot || !u || u === d.id) return
      if (Array.isArray(p.d)) andere.set(u, p.d.slice(0, 4).map((x) => Math.max(0, Math.min(400, Number(x) || 0))))
      const k = Number(p.o); if (k === -2 && op.wer === u) op = { ph: 0, wer: '', t: 0 }; else if (k >= 0 && k <= 4 && (!op.wer || op.wer === u)) op = { ph: k, wer: u, t: performance.now() }
    },
    tick: (dt: number) => {
      const ms = Date.now(), q = einsatzJetzt(ms, d.kanten); dn = 0; wt += dt; dampf += dt
      if (q && q.slot !== e?.slot) start(q)
      else if (e && !q && (ms > e.endMs + 55_000 || ms < e.startMs)) { raus(); e = null }
      if (e) {
        const t = zeit(ms), me = d.ich(), nah = Math.hypot(me.x - e.x, me.z - e.z)
        if (angesagt !== e.slot && t < 60) { angesagt = e.slot; const D = d.dienst(); if (D && wasTun(e.art, D) && !(D === 'm' && !e.opfer)) d.ton('alarm', 0); d.aendert() }
        // Bots löschen: drinnen zwei, draußen zwei; sind Menschen im Dienst, lassen sie ihnen mehr übrig
        const lf = units.find((u) => u.art === 'lf'); if (lf && !fertigT) { const von = einsatzN, bis = t, sek = Math.min(400, Math.max(0, bis - von)), f = d.helfer('f') || mis?.d === 'f' ? 0.3 : 1, los = lf.an + 11; for (const team of [[0, 1], [2, 3]]) { let rest = Math.max(0, bis - Math.max(von, los)); if (rest > sek) rest = sek; for (const i of team) { const h = e.herde[i]; if (!h || rest <= 0 || nass(i) >= 100) continue; const nutz = Math.min(rest, Math.max(0, bis - Math.max(von, h.ab))); if (nutz <= 0) continue; const br = Math.min(nutz * BOT_AUS * f, 100 - nass(i)); bot[i] += br; rest -= br / (BOT_AUS * f) } } } einsatzN = t
        if (!fertigT && t > 12 && (e.herde.length ? alleAus(t) || t > DAUER - 4 : opferFertig() || t > DAUER - 4) && (!e.zu || opferFertig() || t > DAUER - 4)) { fertigT = t; if (nah < 120 && e.herde.length) d.say('Feuer aus!'); d.aendert() }
        if (fertigT) for (const u of units) if (!u.ab && u.da && (u.art !== 'rtw' || opferFertig() || t > DAUER)) u.ab = Math.max(t, fertigT + 14) + (u.art === 'pol' ? 3 : 0)
        tickUnits(t, ms); tickLeute(t, dt); tickOpfer()
        // Drehleiter löscht den höchsten Herd von oben
        const dl = units.find((u) => u.art === 'leiter'); if (dl) { leiterK = Math.max(0, Math.min(1, leiterK + (dl.da && !fertigT ? dt / 4 : -dt / 3))); const i = e.herde.reduce((a, h, k) => (t >= h.ab && nass(k) < 100 && (a < 0 || h.y > e!.herde[a].y) ? k : a), -1), Z = e.herde[Math.max(0, i)], yaw = Math.atan2(Math.sin(Math.atan2(Z.x - dl.x, Z.z - dl.z) - dl.h), Math.cos(Math.atan2(Z.x - dl.x, Z.z - dl.z) - dl.h)); d.leiter(dl.m, leiterK, yaw); if (leiterK > 0.95 && i >= 0) { const w = dl.h + yaw; strahl(dl.x - Math.sin(dl.h) * 3.6 + Math.sin(w) * 8.4, d.boden(dl.x, dl.z) + 13.6, dl.z - Math.cos(dl.h) * 3.6 + Math.cos(w) * 8.4, Z.x, Z.y, Z.z, 44) } }
        for (const k of deko) if (k.userData.kegel !== undefined) k.visible = t > 26 && (!fertigT || t < fertigT + 8)
        // Flammen und Rauch nur in der Nähe
        if (nah < 420) {
          const innen = !!e.b && me.haus === e.b
          e.herde.forEach((h, i) => {
            const k = brennt(i, t); if (k <= 0.02) { if (nass(i) >= 100 && nah < 90 && Math.random() < dt * 3) boom.smoke(h.x, h.y + 0.5, h.z, 0.8, 0.6); return }
            if (innen) { boom.burn(h.ix, h.iy + 0.35, h.iz, 0.45 + k * 0.75, dt * (0.6 + k)); if (Math.random() < dt * 5 * k) boom.smoke(h.ix, h.iy + 2.1, h.iz, 0.7, 0.1); if (Math.hypot(me.x - h.ix, me.z - h.iz) < 1.7 && Math.abs(me.y - h.iy) < 2 && d.dienst() !== 'f') d.hurt(dt * 12 * k) }
            else { const an = e!.b ? 0.35 : 0; boom.burn(h.x + h.nx * an, h.y - (e!.b ? 0.5 : 0), h.z + h.nz * an, 0.4 + k * 0.95, dt * (0.5 + k * 1.1)); if (Math.random() < dt * (4 + 12 * k)) boom.smoke(h.x + h.nx * 0.7, h.y + 1.2, h.z + h.nz * 0.7, 0.9 + k * 1.2, 0.03) }
          })
        }
        const M = mis?.d === 'f' && mis.st === 'arbeit' ? e.herde.map((h, i) => ({ h, i })).filter((x) => t >= x.h.ab && nass(x.i) < 100).sort((a, b) => Math.hypot(a.h.x - me.x, a.h.z - me.z) - Math.hypot(b.h.x - me.x, b.h.z - me.z))[0] : null, S = mis?.d === 'p' && mis.st === 'hin' ? ziel() : null
        const innen = !!e.b && me.haus === e.b; pfeil.visible = !!M || !!S; if (M) pfeil.position.set(innen ? M.h.ix : M.h.x + M.h.nx * 0.8, (innen ? M.h.iy + 2.6 : M.h.y + 2) + Math.sin(wt * 4) * 0.15, innen ? M.h.iz : M.h.z + M.h.nz * 0.8); else if (S) pfeil.position.set(S.x, d.boden(S.x, S.z) + 3 + Math.sin(wt * 4) * 0.3, S.z); pfeil.rotation.y += dt * 2
        melden()
      } else pfeil.visible = false
      tickMis(dt, zeit(ms)); if (dampf > 0.07) dampf = 0
      drops.count = dn; drops.instanceMatrix.needsUpdate = true
    },
    dispose: () => { raus(); scene.remove(root, drops, pfeil); dg.dispose(); dm.dispose(); drops.dispose(); schlauchG.dispose(); schlauchM.dispose() },
  }
}
export type EinsatzSys = ReturnType<typeof makeEinsatz>
