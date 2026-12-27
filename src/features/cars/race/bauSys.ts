import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import type { Bld } from './city'
import { REIHEN, RUINEN_MAX, SPALTEN, auftragsWand, buehne, einschlag, einsturz, heil, kappen, lochDazu, ruinen, stelle, type Loch, type Ruine } from './schaden'
import { baueRuine, makeBrocken, type HausQuelle, type RuinenBild } from './ruineMesh'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T
type G = T.Group

const kl = (v: number, a = 0, c = 1) => Math.max(a, Math.min(c, v))
/** Kaputte Häuser (Löcher, Einsturz, Schutt), der kostenlose Bautrupp und der Bauarbeiter-Job: ganzes Haus einrüsten, mauern, streichen */
export interface BauDeps {
  THREE: THREE; scene: T.Scene
  ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; ok: boolean }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; sw?: boolean }) => void
  figur: () => G; pose: (m: G, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'pick' | 'punch' | 'open' | 'bigboom', dd: number) => void; lohn: (grund: string) => void
  staub: (x: number, y: number, z: number, n: number, gross?: boolean) => void; eingabe: () => { gas: number; dreh: number }
  senden: (p: { a: 'neu' | 'heil'; x: number; y: number; z: number; s: number }) => void; boden: (x: number, z: number) => number
  quelle: HausQuelle; /** Haus mit eigenen Möbeln (gekauft)? */ moebliert: (b: Bld) => boolean; /** weniger Ruinen gleichzeitig (iPad) */ sparsam: boolean
}
/** Bauhof mit Bauwagen am Nordfluss */
export const BAUHOF = { x: -60, z: 508 }, BAULEITER = { x: -55.6, z: 512.4, h: 0.4 }
type Phase = 0 | 1 | 2 | 3
interface Bau { q: Ruine; /** Arbeitsstelle an der Wand */ l: ReturnType<typeof stelle>; bild: RuinenBild; geruest: G; /** Lagen insgesamt */ lagen: number; teile: Array<{ im: T.InstancedMesh; je: number }>; ziegel: number; farbe: number[]; stufe: number; phase: Phase; auto: number; weg: number; /** Einsturz: Höhe, die gerade zusammenfällt */ sturz: number; alt: number }
/** Gerüst in vier Schritten */
const STUFEN = 4

export function makeBau(d: BauDeps) {
  const { THREE, scene } = d, root = new THREE.Group(); root.name = 'Baustellen'; scene.add(root)
  const S = (c: number, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  const ziegel = withSurface(THREE, S(0x97492f), 'brick', { scale: 0.9 }), putzS = withSurface(THREE, S(0xb8b2a6), 'concrete'), rohr = S(0x9aa4aa, 0.4, 0.75), brett = withSurface(THREE, S(0xa78453), 'wood'), gelb = S(0xf0b51d, 0.5), rot = S(0xc8322a, 0.6), weiss = S(0xeef0f0, 0.6), dunkel = S(0x24282c, 0.6, 0.4), sand = withSurface(THREE, S(0xc9b07c), 'plaster'), blau = S(0x2f66a8, 0.55)
  const liste: Bau[] = [], brocken = makeBrocken(THREE, scene)
  /** lokale Achsen: +z = aus dem Haus heraus, +x = entlang der Wand */
  const drehung = (l: { nx: number; nz: number }) => Math.atan2(l.nx, l.nz)

  /** Gerüst um das ganze Haus: Rohre, Bohlen und Streben je Lage, als Instanzen */
  const ruesten = (q: Ruine): { g: G; lagen: number; teile: Bau['teile'] } => {
    const g = new THREE.Group(), { b } = q, n = Math.max(2, Math.ceil((q.h0 + 1) / 2)), felder: Array<{ x: number; z: number; r: number; w: number }> = []
    for (const s of [-1, 1]) { const nx = Math.ceil((b.w + 3) / 2.6), wx = (b.w + 3) / nx, nz = Math.ceil((b.d + 3) / 2.6), wz = (b.d + 3) / nz; for (let i = 0; i < nx; i++) felder.push({ x: b.x - (b.w + 3) / 2 + (i + 0.5) * wx, z: b.z + s * (b.d / 2 + 1.35), r: s > 0 ? 0 : Math.PI, w: wx }); for (let i = 0; i < nz; i++) felder.push({ x: b.x + s * (b.w / 2 + 1.35), z: b.z - (b.d + 3) / 2 + (i + 0.5) * wz, r: (s * Math.PI) / 2, w: wz }) }
    const form = (bau: (k: Batch) => void) => { const h = new THREE.Group(), k = new Batch(THREE); bau(k); return k.build(h) }, m4 = new THREE.Matrix4(), v = new THREE.Vector3(), qu = new THREE.Quaternion(), sc = new THREE.Vector3(), Y = new THREE.Vector3(0, 1, 0), teile: Bau['teile'] = []
    for (const o of form((k) => { for (const z of [-0.6, 0.6]) { k.cyl(rohr, 0.035, 0.035, 2, -0.5, 1, z, 6); k.cyl(rohr, 0.028, 0.028, 1, 0, 1.95, z, 6, 0, Math.PI / 2) } k.cyl(rohr, 0.026, 0.026, 1.2, -0.5, 1.95, 0, 6, Math.PI / 2); for (const y of [0.55, 1.05]) k.cyl(rohr, 0.024, 0.024, 1, 0, y, 0.62, 6, 0, Math.PI / 2); for (let i = 0; i < 4; i++) k.box(brett, 1, 0.045, 0.27, 0, 2, -0.42 + i * 0.28); k.box(rohr, 0.02, 0.04, 0.04, 0, 1, 0.64); k.cyl(rohr, 0.02, 0.02, 2.2, 0, 1, 0.64, 6, 0, 0.42) })) {
      const im = new THREE.InstancedMesh(o.geometry, o.material, felder.length * n); for (let y = 0; y < n; y++) felder.forEach((f, i) => im.setMatrixAt(y * felder.length + i, m4.compose(v.set(f.x, y * 2, f.z), qu.setFromAxisAngle(Y, f.r), sc.set(f.w, 1, 1)))); im.computeBoundingSphere(); im.count = 0; im.castShadow = true; g.add(im); teile.push({ im, je: felder.length })
    }
    g.userData.fern = [b.x, b.z, 420]; root.add(g); return { g, lagen: n, teile }
  }
  const baue = (q: Ruine): Bau => { const r = ruesten(q); return { q, l: stelle(q), bild: baueRuine(THREE, scene, d.quelle, q, d.moebliert(q.b)), geruest: r.g, lagen: r.lagen, teile: r.teile, ziegel: 0, farbe: Array(SPALTEN).fill(0), stufe: 0, phase: 0, auto: 0, weg: 0, sturz: 0, alt: 999 } }
  const zeige = (b: Bau) => { const k = Math.ceil((b.lagen * Math.min(STUFEN, b.stufe)) / STUFEN); for (const t of b.teile) t.im.count = k * t.je; b.bild.bau(b.ziegel / REIHEN, b.farbe, Math.abs(b.l.nz), Math.abs(b.l.nx)); if (b.q.kappe !== null && !b.sturz) b.bild.kappe(b.q.kappe + (b.q.h0 + 12 - b.q.kappe) * (b.ziegel / REIHEN)) }
  const weg = (b: Bau) => { b.bild.weg(); heil(b.q.b); root.remove(b.geruest); for (const t of b.teile) { t.im.geometry.dispose(); t.im.dispose() } const i = liste.indexOf(b); if (i >= 0) liste.splice(i, 1); if (arbeit === b) { arbeit = null; if (oben) runter() } if (job?.b === b) { job.b = null; job.t = 0 } }

  let job: { n: number; b: Bau | null; t: number } | null = null, arbeit: Bau | null = null, oben = false, pos = 0, takt = 0, seit = 1, uhr = 0
  const neu = (h: Bld, l: Loch): Bau => {
    const q = lochDazu(h, l, uhr); let b = liste.find((o) => o.q === q)
    if (!b) { while (liste.length >= (d.sparsam ? 3 : RUINEN_MAX)) { const p = d.ich(), alt = [...liste].filter((o) => o !== arbeit && o !== job?.b).sort((x, y) => (Math.hypot(x.l.x - p.x, x.l.z - p.z) < 45 ? 1e6 : 0) + x.q.t - ((Math.hypot(y.l.x - p.x, y.l.z - p.z) < 45 ? 1e6 : 0) + y.q.t))[0]; if (!alt) break; weg(alt) } b = baue(q); liste.push(b) }
    else { b.weg = b.auto = 0; b.ziegel = 0; b.farbe.fill(0); b.phase = b.phase === 0 ? 0 : 1; q.zu = false; b.l = stelle(q); b.bild.stand(q); zeige(b) }
    const c = einsturz(q); if (c !== null) { b.alt = q.kappe ?? q.h0; b.sturz = 0.01; kappen(q, c); if (oben && arbeit === b) runter(); b.stufe = 0; b.phase = 0; b.bild.stand(q); for (const t of b.teile) t.im.count = 0; d.ton('bigboom', Math.min(90, Math.hypot(d.ich().x - h.x, d.ich().z - h.z))) }
    return b
  }
  /** Einschlag an einem Haus (eigener: wird weitergesagt) */
  const treffer = (x: number, y: number, z: number, s: number, eigen: boolean): boolean => { const e = einschlag(x, y, z, s); if (!e) return false; neu(e.b, e.l); d.staub(x, e.l.y, z, 14); const a = Math.atan2(e.l.x - e.b.x, e.l.z - e.b.z); brocken.wurf(e.l.x + Math.sin(a) * e.l.r * 0.6, e.l.y, e.l.z + Math.cos(a) * e.l.r * 0.6, Math.round(8 + s * 5), 5 + s * 2); if (eigen) d.senden({ a: 'neu', x: Math.round(x * 100) / 100, y: Math.round(y * 100) / 100, z: Math.round(z * 100) / 100, s }); return true }
  const heilen = (b: Bau, eigen: boolean) => { if (eigen) d.senden({ a: 'heil', x: b.q.b.x, y: 0, z: b.q.b.z, s: 0 }); b.phase = 3; b.weg = 0.01; b.q.zu = true }
  const fern = (p: { a: string; x: number; y: number; z: number; s: number }) => { if (p.a === 'neu') treffer(p.x, p.y, p.z, p.s, false); else { const b = liste.find((q) => Math.hypot(q.q.b.x - p.x, q.q.b.z - p.z) < 3); if (b && b !== arbeit && !b.weg) heilen(b, false) } }

  // ── Bauhof ──
  { const g = new THREE.Group(), b = new Batch(THREE); b.box(gelb, 7, 2.5, 2.7, 0, 1.85, 0); b.box(weiss, 7.2, 0.14, 2.9, 0, 3.17, 0); for (const x of [-2.2, 0.2]) { b.box(dunkel, 1.2, 0.9, 0.06, x, 2.1, 1.37); b.box(weiss, 1.34, 0.08, 0.12, x, 1.62, 1.38) } b.box(blau, 0.95, 2, 0.06, 2.4, 1.65, 1.38); for (let i = 0; i < 3; i++) b.box(rohr, 1.1, 0.07, 0.3, 2.4, 0.2 + i * 0.2, 2.1 - i * 0.26); for (const x of [-2.4, 2.4]) b.cyl(dunkel, 0.36, 0.36, 2.5, x, 0.36, 0, 18, Math.PI / 2)
    b.geo(new THREE.ConeGeometry(1.9, 1.3, 22), sand, -8, 0.65, 2); b.geo(new THREE.ConeGeometry(1.4, 0.9, 20), putzS, -11, 0.45, 0.4); for (let p = 0; p < 3; p++) { b.box(brett, 1.3, 0.12, 1.1, 8 + p * 1.8, 0.06, -0.5); for (let y = 0; y < 5; y++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (y < 4 || (i + k) % 3) b.box(ziegel, 0.27, 0.13, 0.24, 7.55 + p * 1.8 + i * 0.29, 0.2 + y * 0.135, -0.92 + k * 0.27) }
    for (let i = 0; i < 9; i++) b.cyl(rohr, 0.04, 0.04, 4.5, 8 + (i % 3) * 0.1, 0.1 + Math.floor(i / 3) * 0.09, 3.2 + (i % 3) * 0.1, 8, 0, Math.PI / 2); b.cyl(gelb, 0.55, 0.35, 1, 4.6, 1.1, 3.6, 20, 0.5); b.box(dunkel, 0.9, 0.5, 0.6, 4.6, 0.45, 3.1); for (const s of [-1, 1]) b.cyl(dunkel, 0.24, 0.24, 0.1, 4.6 + s * 0.55, 0.24, 3.2, 14, 0, Math.PI / 2)
    for (let i = 0; i < 9; i++) { const x = -14 + i * 3.6; b.box(i % 2 ? rot : weiss, 3.4, 0.24, 0.05, x, 1, 7); b.box(i % 2 ? weiss : rot, 3.4, 0.24, 0.05, x, 0.55, 7); b.box(dunkel, 0.07, 1.15, 0.07, x - 1.75, 0.57, 7); b.box(dunkel, 0.08, 0.05, 0.6, x - 1.75, 0.03, 7) }
    for (const o of b.build(g)) o.castShadow = o.receiveShadow = true; const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d')!; x.fillStyle = '#14181c'; x.font = '900 62px Arial'; x.textAlign = 'center'; x.fillText('BAUHOF', 256, 70); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sch = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.56), new THREE.MeshStandardMaterial({ map: tx, transparent: true })); sch.position.set(-1, 2.82, 1.37); g.add(sch); g.position.set(BAUHOF.x, 0.3, BAUHOF.z); g.userData.fern = [BAUHOF.x, BAUHOF.z, 420]; root.add(g) }
  const chef = d.figur(); root.add(chef); chef.position.set(BAULEITER.x, 0.32, BAULEITER.z)
  const marke = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.8, depthWrite: false })); marke.visible = false; root.add(marke)
  const kelle = new THREE.Group(); { const b = new Batch(THREE); b.box(rohr, 0.16, 0.012, 0.2, 0, 0, 0.12); b.cyl(brett, 0.018, 0.018, 0.14, 0, 0.02, -0.05, 10, Math.PI / 2); b.build(kelle) } kelle.visible = false; root.add(kelle); const rolle = new THREE.Group(); { const b = new Batch(THREE); b.cyl(weiss, 0.06, 0.06, 0.34, 0, 0, 0, 16, 0, Math.PI / 2); b.cyl(rohr, 0.012, 0.012, 0.7, 0, -0.32, 0.1, 8, 0.3); b.build(rolle) } rolle.visible = false; root.add(rolle)

  const welt = (b: { l: Bau['l'] }, s: number, v: number) => { const a = drehung(b.l); return { x: b.l.x + Math.cos(a) * s + Math.sin(a) * v, z: b.l.z - Math.sin(a) * s + Math.cos(a) * v } }
  const nahAn = (): Bau | null => { const p = d.ich(); if (!p.fuss || !p.ok) return null; let best: Bau | null = null, bd = 6.5; for (const b of liste) { if (b.weg || b.sturz) continue; const h = b.q.b, e = Math.hypot(Math.max(0, Math.abs(p.x - h.x) - h.w / 2), Math.max(0, Math.abs(p.z - h.z) - h.d / 2)); if (e > 0.2 && e < bd && p.y < 3) { bd = e; best = b } } return best }
  const nahChef = () => { const p = d.ich(); return p.fuss && p.ok && p.y < 2 && Math.hypot(p.x - BAULEITER.x, p.z - BAULEITER.z) < 2.8 }
  const wandSuchen = () => { const l = auftragsWand(d.ich().x, d.ich().z, Math.random); if (!l || !job) return; job.b = neu(l.b, l.l); job.b.q.auftrag = true; job.t = 0 }
  const hoch = (b: Bau) => { arbeit = b; oben = true; pos = 0; d.ton('open', 0) }
  const runter = () => { oben = false; kelle.visible = rolle.visible = false; const b = arbeit; if (b) { const w = welt(b, 0, 3.4); d.setFuss({ x: w.x, y: d.boden(w.x, w.z) + 0.05, z: w.z }) } }
  const posten = (b: Bau) => welt(b, (b.stufe % 2 ? 1 : -1) * (b.l.r + 1.1), 2.6)
  const aktion = (): { t: string; tu: () => void } | null => {
    if (oben && arbeit) {
      const b = arbeit; if (b.phase === 1) return { t: `Mauern: Reihe ${Math.min(REIHEN, Math.floor(b.ziegel) + 1)}/${REIHEN} (G)`, tu: () => { if (seit < 0.22) return; seit = 0; b.ziegel = Math.min(REIHEN, b.ziegel + 0.5); d.ton('punch', 0); const w = welt(b, pos, 0.8); d.staub(w.x, b.l.y - b.l.r + (b.ziegel / REIHEN) * b.l.r * 2, w.z, 2); zeige(b); if (b.ziegel >= REIHEN) { b.q.zu = true; b.phase = 2; pos = 0; d.ton('pick', 0); d.say('Alle Löcher sind zu! Jetzt streichen: Mit A und D läufst du, G rollt Farbe.') } } }
      if (b.phase === 2) { const w = (b.l.r * 2.3) / SPALTEN, i = Math.max(0, Math.min(SPALTEN - 1, Math.round(pos / w + (SPALTEN - 1) / 2))); return { t: b.farbe[i] >= 1 ? 'Hier ist fertig – lauf weiter (A/D)' : 'Farbe rollen (G)', tu: () => { if (b.farbe[i] >= 1 || seit < 0.18) return; seit = 0; b.farbe[i] = Math.min(1, b.farbe[i] + 0.34); if (b.farbe[i] > 0.98) b.farbe[i] = 1; d.ton('open', 0); zeige(b); if (b.farbe.every((q) => q >= 1)) fertig(b) } } }
      return null
    }
    if (nahChef()) return job ? { t: 'Feierabend machen (G)', tu: () => { stop(); d.say('Bauleiterin Mia: „Danke für deine Hilfe! Bis zum nächsten Mal.“') } } : { t: 'Als Bauarbeiter arbeiten (G)', tu: () => { job = { n: 0, b: null, t: 0 }; d.ton('pick', 0); const k = liste.find((b) => !b.weg && Math.hypot(b.l.x - BAUHOF.x, b.l.z - BAUHOF.z) < 500); if (k) job.b = k; else wandSuchen(); d.say('Bauleiterin Mia: „Super, dass du hilfst! An der markierten Wand fehlt ein ganzes Stück.“') } }
    const b = nahAn(); if (!b || b.auto) return null
    if (!job) return { t: 'Haus kostenlos reparieren (G)', tu: () => { b.auto = 0.01; d.ton('open', 0); d.say('Der Bautrupp legt los!') } }
    if (b.phase === 0) { const q = posten(b), p = d.ich(), da = Math.hypot(q.x - p.x, q.z - p.z) < 1.9; return { t: da ? `Gerüst aufbauen ${b.stufe}/${STUFEN} (G)` : 'Geh zum gelben Kreis', tu: () => { if (!da) return; b.stufe++; b.q.t = uhr; d.ton('punch', 0); zeige(b); if (b.stufe >= STUFEN) { b.phase = 1; d.ton('pick', 0); d.say('Das Gerüst steht. Kletter hoch (G)!') } } } }
    return { t: 'Aufs Gerüst klettern (G)', tu: () => hoch(b) }
  }
  const fertig = (b: Bau) => { d.say('Perfekt! Das ganze Haus sieht aus wie neu.'); d.ton('pick', 0); heilen(b, true); runter(); arbeit = null; if (job) { job.n++; job.b = null; job.t = 0; d.lohn('Haus repariert') } }
  const stop = () => { if (oben) runter(); const b = job?.b; job = null; arbeit = null; if (b?.q.auftrag && !b.weg) heilen(b, false) }
  const tick = (dt: number, sec: number) => {
    seit += dt; uhr += dt; brocken.tick(dt); const p = d.ich(); { const e = Math.hypot(p.x - BAULEITER.x, p.z - BAULEITER.z); if (e < 60) { d.pose(chef, 0, 0); if (e < 12) { const a = Math.atan2(p.x - BAULEITER.x, p.z - BAULEITER.z) - chef.rotation.y; chef.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 4) } } }
    for (const b of [...liste]) {
      const h = b.q.b, wo = (): [number, number, number] => { const k = Math.random() < 0.5, s = Math.random() < 0.5 ? -1 : 1; return k ? [h.x + (Math.random() - 0.5) * h.w, Math.random() * Math.min(b.q.h0, 9), h.z + (s * h.d) / 2] : [h.x + (s * h.w) / 2, Math.random() * Math.min(b.q.h0, 9), h.z + (Math.random() - 0.5) * h.d] }
      if (b.sturz) { b.sturz += dt; const u = Math.min(1, b.sturz / 1.7), c = b.q.kappe ?? 0; b.bild.kappe(b.alt + (c - b.alt) * u * u); for (let i = 0; i < 3; i++) { const [x, , z] = wo(); d.staub(x, c + Math.random() * 4 * (1 - u), z, 2, true) } if (Math.random() < dt * 14) { const [x, , z] = wo(); brocken.wurf(x, b.alt + (c - b.alt) * u, z, 5, 6) } if (u >= 1) { b.sturz = 0; b.bild.kappe(c) } }
      if (b.auto) { b.auto += dt; const u = b.auto; b.stufe = Math.min(STUFEN, Math.floor(u / 0.7)); b.ziegel = kl((u - 3.2) / 4.5) * REIHEN; b.farbe = b.farbe.map((_, i) => kl(u - 8 - i * 0.35)); if (b.ziegel >= REIHEN) b.q.zu = true; zeige(b); if (Math.random() < dt * 6) { const [x, y, z] = wo(); d.staub(x, y, z, 1) } if (u > 11) { b.auto = 0; heilen(b, true) } }
      if (b.weg) { const u = b.weg; b.weg += dt; if (u < 0.1) { b.ziegel = REIHEN; b.farbe.fill(1); b.stufe = Math.max(b.stufe, 0); zeige(b) } const k = Math.floor(((b.lagen * Math.min(STUFEN, b.stufe)) / STUFEN) * (1 - u / 1.8)); for (const t of b.teile) t.im.count = Math.max(0, Math.min(t.im.count, k * t.je)); if (u > 1.9) { weg(b); continue } }
      else if (!b.auto && b !== arbeit && b !== job?.b && uhr - b.q.t > 420 && Math.hypot(h.x - p.x, h.z - p.z) > 160) weg(b)
    }
    if (job && !job.b) { job.t += dt; if (job.t > 3) { wandSuchen(); d.say('Bauleiterin Mia: „Weiter geht es! Ich habe dir die nächste Wand markiert.“') } } if (job?.b && !liste.includes(job.b)) job.b = null
    const ziel = job?.b; marke.visible = !!ziel && ziel.phase === 0 && !ziel.weg; if (ziel && marke.visible) { const q = posten(ziel); marke.position.set(q.x, d.boden(q.x, q.z) + 0.06, q.z); marke.scale.setScalar(1 + Math.sin(sec * 4) * 0.08) }
    if (oben && arbeit) {
      const b = arbeit, e = d.eingabe(), lim = b.l.r + 0.6; if (b.phase === 1) pos += (((Math.floor(b.ziegel * 2) % 2 ? 1 : -1) * b.l.r * 0.5) - pos) * Math.min(1, dt * 3); pos = Math.max(-lim, Math.min(lim, pos + (b.phase === 2 ? e.dreh * -2.4 * dt : 0))); const w = welt(b, -pos * -1, 1.2); takt = Math.max(0, 0.3 - seit) / 0.3
      d.setFuss({ x: w.x, y: buehne(b.l) + 0.02, z: w.z, h: drehung(b.l) + Math.PI, sw: false }); const y = b.phase === 1 ? b.l.y - b.l.r + (b.ziegel / REIHEN) * b.l.r * 2 : b.l.y + Math.sin(seit * 12) * takt * 0.5, h = welt(b, pos + (b.phase === 1 ? Math.sin(seit * 14) * takt * 0.3 : 0), 0.66); const m = b.phase === 1 ? kelle : rolle; kelle.visible = b.phase === 1; rolle.visible = b.phase === 2; m.position.set(h.x, y, h.z); m.rotation.y = drehung(b.l) + Math.PI
    }
  }
  const ui = (): EinsatzUi | null => { if (!job) return null; const b = job.b, ph = b?.phase ?? 0; return { titel: 'Bauarbeiter', frage: false, rest: 0, funk: b ? `Repariert: ${job.n} ${job.n === 1 ? 'Haus' : 'Häuser'}` : 'Mia sucht die nächste Wand …', schritte: [{ t: `Haus einrüsten (${b?.stufe ?? 0}/${STUFEN})`, ok: ph > 0, jetzt: ph === 0 }, { t: `Löcher zumauern (${Math.floor(b?.ziegel ?? 0)}/${REIHEN})`, ok: ph > 1, jetzt: ph === 1 }, { t: `Streichen (${b?.farbe.filter((q) => q >= 1).length ?? 0}/${SPALTEN})`, ok: ph > 2, jetzt: ph === 2 }], stand: b ? Math.round(((b.stufe / STUFEN + b.ziegel / REIHEN + b.farbe.reduce((a, q) => a + q, 0) / SPALTEN) / 3) * 100) : 0 } }
  return {
    tick, ui, treffer, fern, im: () => !!job, stop, lenkt: () => oben, raus: runter, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    ziel: () => (job?.b && !job.b.weg ? { x: job.b.l.x + job.b.l.nx * 3, z: job.b.l.z + job.b.l.nz * 3 } : null), stand: () => ({ job: job && { n: job.n, phase: job.b?.phase }, loecher: liste.map((b) => ({ ...b.l, phase: b.phase, stufe: b.stufe, n: b.q.l.length, kappe: b.q.kappe, h0: b.q.h0, hx: b.q.b.x, hz: b.q.b.z, w: b.q.b.w, d: b.q.b.d })) }), dispose: () => { for (const b of [...liste]) weg(b); ruinen.clear(); brocken.dispose(); scene.remove(root) },
  }
}
