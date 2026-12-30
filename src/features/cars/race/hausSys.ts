import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { ADELE, EXTRAS, HAUS_JOBS, KONRAD, angebot, beginne, greifbar, jobVon, laufe, zielVon, type Extra, type HLauf, type HausJob, type P3 } from './hausauftrag'
import { gast } from './villaSys'
import { FEUER, TEICH, VILLA, WHIRL, villaPush } from './villa'
import { PLAZA_LIFT } from './hafenstadt'
import { waterMaterial } from './gfx/water'
import { Batch } from './gfx/meshKit'
type THREE = typeof T
type G = T.Group
/** Butler Konrad und Baronin Adele mit ihren Aufträgen, dazu Whirlpool, Feuerstelle und Flamingos im Garten der Villa. Läuft nur auf dem eigenen Gerät. */
export interface HausDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; ok: boolean; v: number }; boden: (x: number, z: number) => number
  figur: (wer: 'konrad' | 'adele' | 'dieb' | 'gast', n: number) => G; pose: (m: G, ph: number, sp: number) => void; darf: () => boolean; frei: () => boolean; /** mit dem Aufzug */ fahr: (p: P3) => void
  say: (t: string) => void; ton: (k: 'pick' | 'open' | 'jam' | 'zisch' | 'punch' | 'jubel', d: number) => void; klavier: (n: number) => void; heil: (n: number) => void; lohn: (c: number, t: string) => void; fertig: (k: HausJob) => void; done: () => Record<string, number>; funken: (x: number, y: number, z: number, n: number) => void
}
export function makeHaus(d: HausDeps) {
  const { THREE, scene } = d, root = new THREE.Group(); root.name = 'Haus-Aufträge'; scene.add(root)
  const M = (c: number, r = 0.6, m = 0, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e ? c : 0, emissiveIntensity: e })
  const mk = (g: T.BufferGeometry, m: T.Material, x = 0, y = 0, z = 0) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); return q }
  const at = (l: P3): number => (l.y > 0.05 ? l.y : d.boden(l.x, l.z)), bodenY = (x: number, z: number, y: number) => (y > 0.05 ? y : d.boden(x, z))
  // ── Garten: Whirlpool, Feuerstelle, Teich ──
  const garten = new THREE.Group(); garten.name = 'Villa-Garten'; garten.userData.fern = [VILLA.cx, VILLA.cz, 420]; root.add(garten)
  const b = new Batch(THREE), holz = M(0x7a5434, 0.75), stein = M(0x8f8b84, 0.92), dunkel = M(0x2b2d31, 0.6), stoff = M(0xe9e4d8, 0.95), kohle = M(0x1a1512, 1), rot = M(0xc65a3a, 0.9)
  b.geo(new THREE.CylinderGeometry(WHIRL.r + 0.25, WHIRL.r + 0.3, 0.72, 40, 1, true), holz, WHIRL.x, 0.42, WHIRL.z); for (let i = 0; i < 26; i++) { const a = (i / 26) * 6.283; b.box(dunkel, 0.03, 0.72, 0.03, WHIRL.x + Math.sin(a) * (WHIRL.r + 0.3), 0.42, WHIRL.z + Math.cos(a) * (WHIRL.r + 0.3)) } b.geo(new THREE.TorusGeometry(WHIRL.r + 0.12, 0.15, 12, 44).rotateX(Math.PI / 2), stoff, WHIRL.x, 0.78, WHIRL.z).geo(new THREE.CylinderGeometry(WHIRL.r, WHIRL.r, 0.05, 36), M(0x2f8fb0, 0.4), WHIRL.x, 0.2, WHIRL.z); for (const k of [0, 1]) b.box(holz, 1, 0.24, 0.42, WHIRL.x + WHIRL.r + 0.75 - k * 0.36, 0.2 + k * 0.24, WHIRL.z, Math.PI / 2)
  const blub = waterMaterial(THREE, { deep: 0x2aa3c4, shallow: 0xa8ecf2, wave: 0.06, alpha: [0.75, 0.7] }), wg = new THREE.CircleGeometry(WHIRL.r, 40).rotateX(-Math.PI / 2); wg.setAttribute('shore', new THREE.Float32BufferAttribute(new Float32Array(wg.attributes.position.count).fill(0.2), 1)); const wm = mk(wg, blub.mat, WHIRL.x, 0.68, WHIRL.z); wm.renderOrder = 2; garten.add(wm)
  const tg = new THREE.CircleGeometry(TEICH.r, 48).rotateX(-Math.PI / 2); { const q = tg.attributes.position; for (let i = 1; i < q.count; i++) { const a = Math.atan2(q.getZ(i), q.getX(i)), r = TEICH.r * (0.86 + 0.1 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a)); q.setXYZ(i, Math.cos(a) * r, 0, Math.sin(a) * r) } tg.setAttribute('shore', new THREE.Float32BufferAttribute(Array.from({ length: q.count }, (_, i) => (i ? 0.7 : 0)), 1)) } const tm = mk(tg, blub.mat, TEICH.x, 0.13, TEICH.z); tm.renderOrder = 2; garten.add(tm); b.geo(tg.clone().scale(1.04, 1, 1.04), M(0x4f8c86, 0.9), TEICH.x, 0.1, TEICH.z)
  const uferR = (a: number) => TEICH.r * (0.9 + 0.1 * Math.sin(3 * a + 1) + 0.05 * Math.sin(5 * a)); for (let i = 0; i < 58; i++) { const a = (i / 58) * 6.283, r = uferR(-a), s = 0.34 + ((i * 37) % 11) / 34; b.geo(new THREE.IcosahedronGeometry(s, 1).scale(1.2, 0.55, 1), i % 3 ? stein : M(0x77736c, 0.95), TEICH.x + Math.cos(-a) * r, 0.16, TEICH.z + Math.sin(-a) * r, i) }
  const schilf = M(0x5d7f3a, 0.9); for (let i = 0; i < 44; i++) { const a = 0.5 + (i % 11) * 0.09 + Math.floor(i / 11) * 1.7, r = uferR(a) - 0.5 + ((i * 7) % 5) * 0.16; b.geo(new THREE.ConeGeometry(0.035, 1.1 + ((i * 13) % 7) * 0.09, 5), schilf, TEICH.x + Math.cos(a) * r, 0.65, TEICH.z + Math.sin(a) * r, 0, ((i % 5) - 2) * 0.06) }
  b.geo(new THREE.CylinderGeometry(FEUER.r + 0.1, FEUER.r + 0.25, 0.46, 28, 1, true), stein, FEUER.x, 0.25, FEUER.z).geo(new THREE.TorusGeometry(FEUER.r + 0.02, 0.13, 10, 30).rotateX(Math.PI / 2), stein, FEUER.x, 0.48, FEUER.z).geo(new THREE.CylinderGeometry(FEUER.r, FEUER.r, 0.1, 24), kohle, FEUER.x, 0.3, FEUER.z).geo(new THREE.CylinderGeometry(4.6, 4.6, 0.04, 40), M(0xb9a88a, 0.98), FEUER.x, 0.08, FEUER.z); for (let i = 0; i < 5; i++) b.geo(new THREE.CylinderGeometry(0.09, 0.11, 1.3, 10).rotateZ(Math.PI / 2 - 0.35), holz, FEUER.x, 0.5, FEUER.z, i * 1.256)
  for (let i = 0; i < 3; i++) { const a = i * 2.094 + 0.5, q = 3.1, h = a + Math.PI, X = FEUER.x + Math.sin(a) * q, Z = FEUER.z + Math.cos(a) * q, s = Math.sin(h), c = Math.cos(h), o = (m: T.Material, w: number, hh: number, t: number, lx: number, y: number, lz: number) => b.box(m, w, hh, t, X + lx * c + lz * s, y, Z - lx * s + lz * c, h); o(holz, 2.3, 0.3, 0.9, 0, 0.24, 0); o(stoff, 2.1, 0.18, 0.8, 0, 0.47, 0.04); o(stoff, 2.1, 0.5, 0.18, 0, 0.72, -0.38); for (const u of [-0.7, 0.7]) o(rot, 0.42, 0.36, 0.13, u, 0.72, -0.22) }
  b.build(garten); garten.traverse((m) => { if ((m as T.Mesh).isMesh && (m as T.Mesh).material !== blub.mat) { m.castShadow = m.receiveShadow = true } })
  const flammenM = [0xff7a1a, 0xffc13d, 0xfff0b0].map((c, i) => new THREE.MeshBasicMaterial({ color: c, transparent: true, opacity: 0.85 - i * 0.1, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false })), flammen = Array.from({ length: 9 }, (_, i) => { const m = mk(new THREE.ConeGeometry(0.34 - (i % 3) * 0.08, 1, 9, 1, true).translate(0, 0.5, 0), flammenM[i % 3], FEUER.x + Math.sin(i * 2.4) * 0.33, 0.42, FEUER.z + Math.cos(i * 2.4) * 0.33); garten.add(m); return m })
  const dampfM = new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.12, depthWrite: false }), dampf = Array.from({ length: 7 }, () => { const m = mk(new THREE.SphereGeometry(0.5, 10, 8), dampfM); garten.add(m); return m })
  // Flamingos: Körper, zwei Beine, S-förmiger Hals
  const rosa = M(0xf58fa8, 0.75), pink = M(0xe8607f, 0.75), schnabel = M(0x22201f, 0.5), hell = M(0xf7d9d0, 0.6)
  const flamingo = (i: number) => {
    const g = new THREE.Group(), hals = new THREE.Group(), l = new THREE.Group(), kurve = new THREE.CatmullRomCurve3([[0, 0, 0], [0, 0.2, 0.2], [0, 0.46, 0.12], [0, 0.66, 0.03], [0, 0.84, 0.12], [0, 0.86, 0.24]].map((p) => new THREE.Vector3(p[0], p[1], p[2])))
    g.add(mk(new THREE.SphereGeometry(0.24, 18, 14).scale(0.8, 0.82, 1.35), i % 2 ? rosa : pink, 0, 0.98, 0), mk(new THREE.ConeGeometry(0.15, 0.36, 10).rotateX(-Math.PI / 2 - 0.35), pink, 0, 0.96, -0.36)); for (const s of [-1, 1]) g.add(mk(new THREE.SphereGeometry(0.2, 14, 10).scale(0.3, 0.7, 1.35), pink, s * 0.17, 1, -0.04))
    hals.position.set(0, 1.05, 0.24); hals.add(mk(new THREE.TubeGeometry(kurve, 22, 0.042, 9), rosa), mk(new THREE.SphereGeometry(0.075, 14, 10).scale(0.85, 0.95, 1.2), rosa, 0, 0.86, 0.27), mk(new THREE.ConeGeometry(0.04, 0.17, 9).rotateX(Math.PI / 2 + 0.7), hell, 0, 0.82, 0.38), mk(new THREE.ConeGeometry(0.03, 0.09, 8).rotateX(Math.PI - 0.5), schnabel, 0, 0.755, 0.425)); for (const s of [-1, 1]) hals.add(mk(new THREE.SphereGeometry(0.012, 8, 6), schnabel, s * 0.06, 0.885, 0.3)); g.add(hals)
    for (const s of [-1, 1]) { const q = s > 0 ? l : g; q.add(mk(new THREE.CylinderGeometry(0.014, 0.017, 0.8, 7), pink, s * 0.07, s > 0 ? -0.4 : 0.42, 0), mk(new THREE.SphereGeometry(0.026, 8, 6), pink, s * 0.07, s > 0 ? -0.36 : 0.45, 0)) } l.position.y = 0.82; g.add(l); g.traverse((m) => { m.castShadow = true }); garten.add(g)
    const a = i * 1.05, r = i % 3 ? 5.4 : 2.6; return { g, hals, l, x: TEICH.x + Math.sin(a) * r, z: TEICH.z + Math.cos(a) * r, h: a * 2.3, zx: 0, zz: 0, t: i * 2 + 1, ruh: true, i }
  }
  const herde = Array.from({ length: 6 }, (_, i) => flamingo(i)); let futter = 0
  // Billardkugeln, die auseinanderlaufen
  const kugeln = Array.from({ length: 10 }, (_, i) => { const m = mk(new THREE.SphereGeometry(0.042, 14, 10), M([0xf8f8f4, 0xf5c518, 0x1d4ed8, 0xd62f1f, 0x6d28d9, 0xea580c, 0x15803d, 0x7f1d1d, 0x111111, 0xf5c518][i], 0.15)); m.visible = false; root.add(m); return { m, x: 0, z: 0, vx: 0, vz: 0 } }); let kT = 0, kC = { x: 0, y: 0, z: 0 }
  // ── Menschen ──
  const wirt = { villa: d.figur('konrad', 0), schloss: d.figur('adele', 1) }; for (const [m, o] of [[wirt.villa, KONRAD], [wirt.schloss, ADELE]] as const) { m.position.set(o.x, d.boden(o.x, o.z), o.z); m.rotation.y = o.h; m.userData.neu = true; root.add(m) }
  const schildM = (t: string): T.Sprite => { const c = document.createElement('canvas'); c.width = 128; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#facc15'; x.beginPath(); x.arc(64, 64, 58, 0, 7); x.fill(); x.fillStyle = '#1f2937'; x.font = '900 92px Arial'; x.textAlign = 'center'; x.textBaseline = 'middle'; x.fillText(t, 64, 70); const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: new THREE.CanvasTexture(c) })); s.scale.setScalar(0.6); root.add(s); return s }, zeichen = { villa: schildM('!'), schloss: schildM('!') }
  // ── Gegenstände der Aufträge ──
  const gold = M(0xf2b52a, 0.25, 0.85, 0.25), papier = M(0xf7efcf, 0.9, 0, 0.15), stahl = M(0x596069, 0.4, 0.7), geistM = new THREE.MeshBasicMaterial({ color: 0xbfe9ff, transparent: true, opacity: 0.5, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }), auge = new THREE.MeshBasicMaterial({ color: 0x0b1a2a })
  const safe = new THREE.Group(), tuer = new THREE.Group(); { const o = jobVon('tresor')!.schritte[1], l = o.a === 'orte' ? o.l[0] : { x: 0, y: 0, z: 0 }; safe.position.set(l.x, l.y, 144.3); safe.rotation.y = Math.PI; safe.add(mk(new THREE.BoxGeometry(0.9, 1.1, 0.7), stahl, 0, 0.55, 0)); tuer.position.set(-0.4, 0.55, 0.36); tuer.add(mk(new THREE.BoxGeometry(0.8, 0.98, 0.07), M(0x3d444c, 0.35, 0.75), 0.4, 0, 0), mk(new THREE.CylinderGeometry(0.11, 0.11, 0.05, 22).rotateX(Math.PI / 2), gold, 0.46, 0.14, 0.06), mk(new THREE.TorusGeometry(0.12, 0.02, 8, 20), stahl, 0.46, -0.18, 0.07)); safe.add(tuer); root.add(safe) }
  const geist = (): G => { const g = new THREE.Group(), l = new THREE.LatheGeometry([[0, 1.75], [0.16, 1.72], [0.27, 1.55], [0.26, 1.38], [0.4, 1.15], [0.36, 0.7], [0.5, 0.12]].map(([x, y]) => new THREE.Vector2(x, y)), 18), helm = mk(new THREE.CylinderGeometry(0.2, 0.24, 0.34, 14, 1, true), geistM, 0, 1.58, 0); g.add(mk(l, geistM), helm, mk(new THREE.ConeGeometry(0.06, 0.4, 8), geistM, 0, 1.95, 0)); for (const s of [-1, 1]) g.add(mk(new THREE.SphereGeometry(0.04, 8, 6), auge, s * 0.09, 1.56, 0.24)); return g }
  const ding = (k: string, n: number): G => {
    const g = new THREE.Group()
    if (k === 'glas') { g.add(mk(new THREE.CylinderGeometry(0.34, 0.3, 0.03, 26), stahl, 0, 1.06, 0)); for (let i = 0; i < 4; i++) g.add(mk(new THREE.CylinderGeometry(0.05, 0.035, 0.2, 12), [rosa, gold, M(0x7ad15a, 0.3), M(0xff7a3a, 0.3)][i], Math.sin(i * 1.57) * 0.17, 1.17, Math.cos(i * 1.57) * 0.17)) }
    else if (k === 'gast') { const m = d.figur('gast', n); g.add(m) }
    else if (k === 'spur') for (let i = 0; i < 4; i++) { const f = mk(new THREE.CircleGeometry(0.12, 14).rotateX(-Math.PI / 2).scale(0.75, 1, 1.7), M(0x3a2a1c, 1), (i % 2 ? 0.16 : -0.16), 0.1, i * 0.42 - 0.6); g.add(f) }
    else if (k === 'zettel') { const m = mk(new THREE.PlaneGeometry(0.26, 0.34), papier, 0, 1.25, 0); (m.material as T.Material).side = THREE.DoubleSide; g.add(m); g.userData.dreh = 1 }
    else if (k === 'geist') { g.add(geist()); g.userData.geist = 1 }
    else if (k === 'siegel') { g.add(mk(new THREE.CylinderGeometry(0.45, 0.55, 0.8, 8), stein, 0, 0.4, 0), mk(new THREE.CylinderGeometry(0.2, 0.2, 0.05, 30).rotateX(Math.PI / 2), gold, 0, 1.15, 0), mk(new THREE.TorusGeometry(0.14, 0.02, 8, 24), rot, 0, 1.15, 0.03)); g.userData.dreh = 1 }
    return g
  }
  const pfeil = mk(new THREE.ConeGeometry(0.3, 0.7, 4).rotateX(Math.PI), new THREE.MeshBasicMaterial({ color: 0xfacc15 })); pfeil.visible = false; root.add(pfeil)
  let q: HLauf | null = null, dinge: G[] = [], ringe: T.Mesh[] = [], dieb: G | null = null, warte = 0, ruhe: Record<string, number> = {}, stufe = -1, spielT = 0, lied = 0, weit = 0
  const trage = ding('glas', 0); trage.visible = false; root.add(trage)
  const raeume = () => { for (const g of [...dinge, ...ringe]) root.remove(g); if (dieb) root.remove(dieb); for (const r of ringe) r.geometry.dispose(); dinge = []; ringe = []; dieb = null; trage.visible = pfeil.visible = false; stufe = -1 }
  const schluss = () => { q = null; gast.an = false; raeume(); warte = 5 }
  const bau = () => {
    raeume(); if (!q) return; stufe = q.i; const s = jobVon(q.k)!.schritte[q.i]
    if (s.a === 'orte') dinge = s.l.map((l, i) => { const g = ding(s.ding, i); g.position.set(l.x, at(l), l.z); g.userData.neu = true; root.add(g); return g })
    if (s.a === 'ringe') ringe = s.l.map((l) => { const m = mk(new THREE.TorusGeometry(4.6, 0.22, 12, 44), gold.clone(), l.x, at(l) + 3.4, l.z); m.rotation.y = l.h; m.userData.neu = true; root.add(m); return m })
    if (s.a === 'fang') { dieb = d.figur('dieb', 3); dieb.userData.neu = true; root.add(dieb) }
  }
  const starte = (k: HausJob): boolean => { if (q || !d.frei()) { d.say('Das geht gerade nicht.'); return false } const j = jobVon(k)!; q = beginne(k); if (j.wo === 'villa') { gast.an = true; tuer.rotation.y = 0 } bau(); d.ton('pick', 0); d.say(`${j.wo === 'villa' ? 'Konrad' : 'Adele'}: „${j.text}“${j.wo === 'villa' && !d.darf() ? ' Du hast jetzt einen Gästepass.' : ''}`); return true }
  const stop = (t = 'Auftrag abgebrochen.') => { if (!q) return; schluss(); if (t) d.say(t) }
  const nahWirt = (): 'villa' | 'schloss' | null => { const p = d.ich(); if (!p.fuss || !p.ok) return null; for (const [k, o] of [['villa', KONRAD], ['schloss', ADELE]] as const) if (Math.hypot(p.x - o.x, p.z - o.z) < 3 && Math.abs(p.y - d.boden(o.x, o.z)) < 2) return k; return null }
  const extra = (): Extra | null => { const p = d.ich(); if (!p.fuss || !p.ok || (p.x > -990 && p.x < 900) || q) return null; return EXTRAS.find((e) => Math.hypot(p.x - e.x, p.z - e.z) < e.r && Math.abs(p.y - e.y) < 1.4 && (ruhe[e.k] ?? 0) <= 0) ?? null }
  const nutze = (e: Extra) => {
    ruhe[e.k] = e.k === 'hoch' || e.k === 'runter' ? 1 : 9; spielT = 0
    if (e.k === 'hoch' || e.k === 'runter') { d.ton('open', 0); d.fahr(e.k === 'hoch' ? PLAZA_LIFT.oben : PLAZA_LIFT.unten); if (e.k === 'hoch') d.say('Die Plaza: Von hier siehst du über den ganzen Hafen.'); return }
    if (e.k === 'fisch') { d.heil(50); d.ton('pick', 0); d.say('Moin! Ein Fischbrötchen mit Zwiebeln. +50 Leben'); return }
    if (e.k === 'klavier') { d.klavier(lied++); d.say('Bravo! Eine kleine Melodie auf dem Flügel.') } else if (e.k === 'essen') { d.heil(60); d.ton('zisch', 0); d.say('Mmh, frisch gekocht! +60 Leben') } else if (e.k === 'bar') { d.heil(30); d.ton('pick', 0); d.say('Ein Fruchtsaft mit Schirmchen. +30 Leben') } else if (e.k === 'whirlpool') { d.heil(100); d.say('Blubb … herrlich warm! Du bist wieder ganz gesund.') } else if (e.k === 'feuer') { d.heil(20); d.ton('zisch', 0); d.say('Außen knusprig, innen weich. +20 Leben') } else if (e.k === 'flamingo') { futter = 9; d.ton('pick', 0); d.say('Die Flamingos kommen angelaufen.') }
    else { kT = 6; kC = { x: e.x, y: e.y + 0.92, z: e.z }; d.ton('punch', 0); kugeln.forEach((k, i) => { const r = i ? Math.floor((Math.sqrt(8 * i - 7) - 1) / 2) : 0, n = i ? i - 1 - (r * (r + 1)) / 2 : 0; k.m.visible = true; k.x = i ? 0.35 + r * 0.075 : -0.7; k.z = i ? (n - r / 2) * 0.088 : 0; k.vx = i ? 0 : 3.6; k.vz = i ? 0 : 0.08 + Math.random() * 0.12 }) }
  }
  const hinweis = (): string | null => {
    const p = d.ich(); if (!p.ok) return null
    if (q) { const s = jobVon(q.k)!.schritte[q.i]; return s.a === 'orte' && greifbar(q, p, bodenY) >= 0 ? `${s.g} (G)` : null }
    const w = nahWirt(); if (w && warte <= 0) return `${w === 'villa' ? 'Konrad' : 'Adele'}: ${angebot(w, d.done()).titel} (G)`; return extra()?.t ?? null
  }
  const taste = (): boolean => {
    const p = d.ich(); if (!p.ok) return false
    if (q) { const i = greifbar(q, p, bodenY); if (i < 0) return false; q = { ...q, wen: i, arbeit: 0 }; return true }
    const w = nahWirt(); if (w && warte <= 0) { starte(angebot(w, d.done()).k); return true } const e = extra(); if (e) { nutze(e); return true } return false
  }
  const tick = (dt: number, sec: number) => {
    const p = d.ich(); warte -= dt; for (const k in ruhe) ruhe[k] -= dt; const nahV = Math.hypot(p.x - VILLA.cx, p.z - VILLA.cz) < 320
    garten.visible = nahV
    if (nahV) {
      blub.tick(sec); flammen.forEach((m, i) => { const f = 0.75 + Math.sin(sec * (9 + i) + i * 2) * 0.22 + Math.sin(sec * 17 + i) * 0.1; m.scale.set(0.85 + f * 0.2, f * (1.15 - (i % 3) * 0.25), 0.85 + f * 0.2); m.rotation.y = sec + i }); dampf.forEach((m, i) => { const t = (sec * 0.22 + i / 7) % 1; m.position.set(WHIRL.x + Math.sin(i * 2.4 + t) * 1.2, 0.8 + t * 1.8, WHIRL.z + Math.cos(i * 2.4 + t) * 1.2); m.scale.setScalar(0.35 + t * 1.1 * (1 - t * 0.4)) })
      futter -= dt; for (const f of herde) {
        const pn = futter > 0 && Math.hypot(p.x - f.x, p.z - f.z) < 22; f.t -= dt; if (pn) { const a = f.i * 1.05; f.zx = p.x + Math.sin(a) * 1.7; f.zz = p.z + Math.cos(a) * 1.7; f.ruh = Math.hypot(f.zx - f.x, f.zz - f.z) < 0.3 } else if (f.t <= 0) { f.ruh = !f.ruh; f.t = f.ruh ? 4 + Math.random() * 7 : 6; const a = Math.random() * 6.283, r = Math.sqrt(Math.random()) * 6; f.zx = TEICH.x + Math.sin(a) * r; f.zz = TEICH.z + Math.cos(a) * r }
        const e = Math.hypot(f.zx - f.x, f.zz - f.z), geht = !f.ruh && e > 0.25; if (geht) { const a = Math.atan2(f.zx - f.x, f.zz - f.z), v = pn ? 2.1 : 0.55; f.h += Math.atan2(Math.sin(a - f.h), Math.cos(a - f.h)) * Math.min(1, dt * 4); f.x += Math.sin(f.h) * v * dt; f.z += Math.cos(f.h) * v * dt } else if (!geht && !f.ruh && !pn) f.ruh = true
        f.g.position.set(f.x, 0.04, f.z); f.g.rotation.y = f.h; f.l.rotation.x = geht ? Math.sin(sec * (pn ? 11 : 5) + f.i) * 0.5 : f.i % 2 ? 0 : 1.15; f.l.scale.y = geht || f.i % 2 ? 1 : 0.6; f.hals.rotation.x = f.ruh && (pn || Math.sin(sec * 0.25 + f.i * 1.7) > 0.35) ? 1.75 + Math.sin(sec * 3 + f.i) * 0.12 : Math.sin(sec * 1.3 + f.i) * 0.08
      }
    }
    if (kT > 0) { kT -= dt; for (let n = 0; n < 4; n++) { const h = dt / 4; for (const k of kugeln) { k.x += k.vx * h; k.z += k.vz * h; const r = Math.exp(-h * 0.7); k.vx *= r; k.vz *= r; if (Math.abs(k.x) > 1.02) { k.x = Math.sign(k.x) * 1.02; k.vx *= -0.8 } if (Math.abs(k.z) > 0.48) { k.z = Math.sign(k.z) * 0.48; k.vz *= -0.8 } } for (let i = 0; i < 10; i++) for (let j = i + 1; j < 10; j++) { const a = kugeln[i], c = kugeln[j], x = c.x - a.x, z = c.z - a.z, e = Math.hypot(x, z) || 1; if (e < 0.084) { const nx = x / e, nz = z / e, v = (a.vx - c.vx) * nx + (a.vz - c.vz) * nz, s = (0.084 - e) / 2; a.x -= nx * s; a.z -= nz * s; c.x += nx * s; c.z += nz * s; if (v > 0) { a.vx -= nx * v * 0.96; a.vz -= nz * v * 0.96; c.vx += nx * v * 0.96; c.vz += nz * v * 0.96 } } } } for (const k of kugeln) { k.m.position.set(kC.x + k.x, kC.y, kC.z + k.z); k.m.visible = kT > 0 } }
    for (const [k, o] of [['villa', KONRAD], ['schloss', ADELE]] as const) { const e = Math.hypot(p.x - o.x, p.z - o.z), m = wirt[k], z = zeichen[k]; m.visible = e < 160; z.visible = e < 90 && !q && warte <= 0; if (m.visible) { const h = e < 9 ? Math.atan2(p.x - o.x, p.z - o.z) : o.h; m.rotation.y += Math.atan2(Math.sin(h - m.rotation.y), Math.cos(h - m.rotation.y)) * Math.min(1, dt * 4); m.position.y = d.boden(o.x, o.z); if (e < 60) d.pose(m, sec * 0.2, 0); z.position.set(o.x, m.position.y + 2.35 + Math.sin(sec * 2) * 0.06, o.z) } }
    if (!q) return
    if (!p.ok) { stop('Der Auftrag ist vorbei. Komm wieder, wenn du dich erholt hast.'); return }
    const j = jobVon(q.k)!; weit = Math.hypot(p.x - (j.wo === 'villa' ? VILLA.cx : ADELE.x), p.z - (j.wo === 'villa' ? VILLA.cz : ADELE.z)); if (weit > 700) { stop('Du bist zu weit weg. Der Auftrag ist vorbei.'); return }
    const alt = q, r = laufe(q, p, dt, bodenY); q = r.q
    if (r.ev?.e === 'zeit') { d.ton('jam', 0); stop('Die Zeit ist um. Versuch es gleich noch einmal!'); return }
    if (r.ev?.e === 'fertig') { if (j.k === 'tresor') tuer.rotation.y = -1.9; schluss(); d.ton('jubel', 0); d.say(`${j.ende}`); d.lohn(j.lohn, j.titel); d.fertig(j.k); return }
    if (r.ev?.e === 'schritt') { d.ton('pick', 0); bau(); const s = j.schritte[q.i]; d.say(s.hilfe ? `${s.t}. ${s.hilfe}` : `${s.t}.`) } else if (r.ev?.e === 'stueck') { const i = r.ev.i, s = j.schritte[q.i]; d.ton('pick', 0); if (s.a === 'orte') { const o = s.l[i]; d.funken(o.x, at(o) + 1.2, o.z, 14); if (s.ding === 'zettel') d.say(`Auf dem Zettel steht eine ${[4, 9, 2][i]}.`); else if (s.ding === 'gast') d.say(['„Endlich! Danke schön.“', '„Genau das Richtige bei der Hitze!“', '„Sehr aufmerksam.“', '„Zum Wohl!“'][i]) } }
    if (stufe !== q.i) bau(); const s = j.schritte[q.i]
    if (s.a === 'orte') dinge.forEach((g, i) => { const l = s.l[i]; if (g.userData.dreh) { g.rotation.y = sec * 1.6; g.visible = !q!.ab[i] } else if (g.userData.geist) { g.visible = !q!.ab[i]; g.position.set(l.x + Math.sin(sec * 0.6 + i * 2) * 1.3, at(l) + 0.35 + Math.sin(sec * 1.7 + i) * 0.2, l.z + Math.cos(sec * 0.5 + i * 2) * 1.3); g.rotation.y = Math.atan2(p.x - g.position.x, p.z - g.position.z); g.traverse((m) => { m.castShadow = false }) } else if (s.ding === 'gast') { const m = g.children[0] as G; m.rotation.y = Math.atan2(p.x - l.x, p.z - l.z); d.pose(m, sec * 0.2 + i, 0) } })
    ringe.forEach((m, i) => { const n = q!.ab.indexOf(false); m.visible = i >= n; const mm = m.material as T.MeshStandardMaterial; mm.emissiveIntensity = i === n ? 0.7 + Math.sin(sec * 6) * 0.3 : 0.15; m.scale.setScalar(i === n ? 1.06 + Math.sin(sec * 5) * 0.03 : 1) })
    if (dieb && q.dieb) { const z = q.dieb, s2 = villaPush(z.x, z.z, 0.1, 0.5), hoch = s2 ? 1.35 : 0; dieb.position.set(z.x, dieb.position.y + ((hoch || 0.06) - dieb.position.y) * Math.min(1, dt * 9), z.z); dieb.rotation.y = z.h; const v = z.aus < 26 ? 5.3 : 1.6; d.pose(dieb, sec * v * 1.5, v); void alt }
    for (const m of [...dinge, ...ringe, ...(dieb ? [dieb] : [])]) m.updateMatrixWorld(true) // neu dazu: sofort am richtigen Platz, nicht erst beim nächsten Durchzählen der Welt
    trage.visible = q.k === 'party' && q.i === 1; if (trage.visible) trage.position.set(p.x + Math.sin(p.h) * 0.55, p.y + 0.02, p.z + Math.cos(p.h) * 0.55)
    const z = zielVon(q, p); pfeil.visible = !!z && s.a !== 'ringe'; if (z) pfeil.position.set(z.x, at(z) + 2.7 + Math.sin(sec * 3) * 0.15, z.z)
  }
  const ui = (): EinsatzUi | null => { if (!q) return null; const j = jobVon(q.k)!, s = j.schritte[q.i], n = q.ab.filter(Boolean).length; return { titel: j.titel, frage: false, rest: 0, funk: `Noch ${Math.ceil(q.rest)} s`, schritte: j.schritte.map((x, i) => ({ t: i === q!.i && x.a !== 'fang' && x.l.length > 1 ? `${x.t} (${n}/${x.l.length})` : x.t, ok: i < q!.i, jetzt: i === q!.i })), stand: Math.round(q.wen >= 0 ? q.arbeit * 100 : s.a === 'fang' ? 60 : ((q.i + n / q.ab.length) / j.schritte.length) * 100) } }
  return { tick, hinweis, taste, ui, im: () => !!q, stop: () => stop(), starte, ziel: () => { if (!q) return null; const z = zielVon(q, d.ich()), p = d.ich(); return z && Math.hypot(z.x - p.x, z.z - p.z) > 26 ? { x: z.x, z: z.z } : null }, stand: () => ({ q, spielT }), jobs: HAUS_JOBS, dispose: () => { gast.an = false; raeume(); scene.remove(root) } }
}
