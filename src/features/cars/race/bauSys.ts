import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { REIHEN, SPALTEN, auftragsWand, buehne, einschlag, lagen, lochDazu, type Loch } from './schaden'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T
type G = T.Group

/** Löcher in Hauswänden (sichtbar über den Stencil-Puffer, die Fassade selbst bleibt heil) und der Bauarbeiter-Job: Gerüst, mauern, streichen */
export interface BauDeps {
  THREE: THREE; scene: T.Scene
  ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; ok: boolean }
  setFuss: (p: { x?: number; y?: number; z?: number; h?: number; sw?: boolean }) => void
  figur: () => G; pose: (m: G, ph: number, sp: number) => void
  say: (s: string) => void; ton: (k: 'pick' | 'punch' | 'open', dd: number) => void; lohn: (grund: string) => void
  staub: (x: number, y: number, z: number, n: number) => void; eingabe: () => { gas: number; dreh: number }
  senden: (p: { a: 'neu' | 'heil'; x: number; y: number; z: number; s: number }) => void; boden: (x: number, z: number) => number; stencil: boolean
}
/** Bauhof mit Bauwagen am Nordfluss */
export const BAUHOF = { x: -60, z: 508 }, BAULEITER = { x: -55.6, z: 512.4, h: 0.4 }
type Phase = 0 | 1 | 2 | 3
interface Bau { l: Loch; g: G; innen: G; geruest: G[]; steine: T.InstancedMesh; mal: T.Mesh[]; ziegel: number; farbe: number[]; stufe: number; phase: Phase; auto: number; weg: number }

export function makeBau(d: BauDeps) {
  const { THREE, scene } = d, root = new THREE.Group(); root.name = 'Baustellen'; scene.add(root)
  const S = (c: number, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  // ── Materialien für das Loch: erst Maske in den Stencil, dann Tiefe leeren, dann den Raum dahinter zeichnen ──
  const nurLoch = <M extends T.Material>(m: M): M => { m.stencilWrite = true; m.stencilRef = 1; m.stencilFunc = THREE.EqualStencilFunc; m.stencilZPass = m.stencilFail = m.stencilZFail = THREE.KeepStencilOp; return m }
  const maske = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); maske.stencilWrite = true; maske.stencilRef = 1; maske.stencilFunc = THREE.AlwaysStencilFunc; maske.stencilZPass = THREE.ReplaceStencilOp
  const leer = nurLoch(new THREE.ShaderMaterial({ vertexShader: 'void main(){ vec4 p = projectionMatrix * modelViewMatrix * vec4(position, 1.0); gl_Position = vec4(p.xy, p.w * 0.99999, p.w); }', fragmentShader: 'void main(){ gl_FragColor = vec4(0.03, 0.03, 0.03, 1.0); }', depthFunc: THREE.AlwaysDepth, side: THREE.DoubleSide }))
  const zu = new THREE.MeshBasicMaterial({ colorWrite: false, depthWrite: false, side: THREE.DoubleSide }); zu.stencilWrite = true; zu.stencilRef = 0; zu.stencilFunc = THREE.AlwaysStencilFunc; zu.stencilZPass = zu.stencilZFail = THREE.ReplaceStencilOp
  const tapete = nurLoch(S(0xb9a78c)), diele = nurLoch(S(0x7a5a3c)), decke = nurLoch(S(0xc9c4ba)), ziegelI = nurLoch(S(0x8f4630)), dunkelI = nurLoch(S(0x26211e)), moebel = nurLoch(S(0x5d7f94)), holzI = nurLoch(S(0x9a7347)), eisenI = nurLoch(S(0x5b5f63, 0.6, 0.5)), steinM = nurLoch(S(0x9c4f35)), moertel = nurLoch(S(0xb7b1a6)), farbeM = nurLoch(S(0xefe6d3, 0.7))
  for (const m of [tapete, decke, moebel]) m.emissive.setHex(0x1c1a16)
  const ziegel = withSurface(THREE, S(0x97492f), 'brick', { scale: 0.9 }), putzS = withSurface(THREE, S(0xb8b2a6), 'concrete'), rohr = S(0x9aa4aa, 0.4, 0.75), brett = withSurface(THREE, S(0xa78453), 'wood'), gelb = S(0xf0b51d, 0.5), rot = S(0xc8322a, 0.6), weiss = S(0xeef0f0, 0.6), dunkel = S(0x24282c, 0.6, 0.4), sand = withSurface(THREE, S(0xc9b07c), 'plaster'), blau = S(0x2f66a8, 0.55)
  const russ = (() => { const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!, q = g.createRadialGradient(64, 64, 18, 64, 64, 64); q.addColorStop(0, 'rgba(18,15,13,.95)'); q.addColorStop(0.55, 'rgba(28,24,20,.6)'); q.addColorStop(1, 'rgba(30,26,22,0)'); g.fillStyle = q; g.fillRect(0, 0, 128, 128); for (let i = 0; i < 26; i++) { const a = i * 2.4, r = 30 + ((i * 7) % 28); g.fillStyle = 'rgba(20,17,14,.35)'; g.beginPath(); g.arc(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 4 + (i % 5), 0, 7); g.fill() } const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return new THREE.MeshBasicMaterial({ map: t, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4, polygonOffsetUnits: -8 }) })()
  const zufall = (l: Loch, i: number) => { const s = Math.sin(l.x * 12.9 + l.z * 78.2 + l.y * 37.7 + i * 91.3) * 43758.5453; return s - Math.floor(s) }
  const rand = (l: Loch, n = 22) => Array.from({ length: n }, (_, i) => { const a = (i / n) * 6.283, r = l.r * (0.8 + 0.32 * zufall(l, i)); return new THREE.Vector2(Math.cos(a) * r, Math.max(-l.y + 0.12, Math.sin(a) * r * 0.86)) })
  const nr = (o: T.Object3D, n: number) => { o.traverse((q) => { q.renderOrder = n; (q as T.Mesh).castShadow = false }) }
  const VOR = 0.42, liste: Bau[] = [], zustand: Loch[] = []
  /** lokale Achsen: +z = aus dem Haus heraus, +x = entlang der Wand */
  const drehung = (l: Loch) => Math.atan2(l.nx, l.nz)

  const baue = (l: Loch): Bau => {
    const g = new THREE.Group(), innen = new THREE.Group(), pts = rand(l), form = new THREE.Shape(pts), B = l.r * 1.7, H0 = -Math.min(l.r, l.y - 0.1) - 0.25, H1 = l.r + 0.5, T0 = 3.2
    if (d.stencil) {
      const sg = new THREE.ShapeGeometry(form), m1 = new THREE.Mesh(sg, maske), m2 = new THREE.Mesh(sg, leer), m3 = new THREE.Mesh(sg, zu); m1.position.z = m2.position.z = m3.position.z = VOR; nr(m1, 3); nr(m2, 4); nr(m3, 8); innen.add(m1, m2, m3)
      const b = new Batch(THREE), M = (H0 + H1) / 2, HH = H1 - H0; b.box(tapete, B * 2, HH, 0.1, 0, M, -T0); for (const s of [-1, 1]) b.box(tapete, 0.1, HH, T0, s * B, M, -T0 / 2); b.box(diele, B * 2, 0.12, T0, 0, H0, -T0 / 2); b.box(decke, B * 2, 0.12, T0, 0, H1, -T0 / 2)
      // Wandstärke mit gebrochenen Ziegeln
      pts.forEach((p, i) => { const q = pts[(i + 1) % pts.length], L = Math.hypot(q.x - p.x, q.y - p.y), a = Math.atan2(q.y - p.y, q.x - p.x); for (let k = 0; k < 3; k++) b.box(k === 1 ? moertel : ziegelI, L + 0.12, 0.16 + 0.12 * zufall(l, i * 3 + k), 0.13, ((p.x + q.x) / 2) * (1.03 + 0.04 * zufall(l, i + k)), ((p.y + q.y) / 2) * 1.04, 0.2 - k * 0.14, 0, 0, a) })
      for (let i = 0; i < 5; i++) { const a = zufall(l, 40 + i) * 6.283, r = l.r * 0.78; b.cyl(eisenI, 0.022, 0.018, 0.9, Math.cos(a) * r, Math.sin(a) * r * 0.86, 0.02, 6, 0.5 * zufall(l, 50 + i), a + 1.57 + 0.6 * (zufall(l, 60 + i) - 0.5)) }
      b.box(moebel, 1.7, 0.5, 0.8, -B * 0.35, H0 + 0.35, -T0 + 0.7, 0.3); b.box(moebel, 1.7, 0.7, 0.2, -B * 0.35 - 0.1, H0 + 0.8, -T0 + 0.35, 0.3); b.box(holzI, 0.9, 1.7, 0.4, B * 0.45, H0 + 0.9, -T0 + 0.35, 0, 0, 0.14); b.box(dunkelI, 0.7, 0.5, 0.04, 0.2, 0.35, -T0 + 0.08, 0, 0, -0.2); for (let i = 0; i < 12; i++) b.box(i % 3 ? ziegelI : moertel, 0.28, 0.13, 0.15, (zufall(l, i + 70) - 0.5) * l.r * 2, H0 + 0.12 + (i % 3) * 0.1, -0.3 - zufall(l, i + 90) * 1.4, i, i * 0.4)
      const k = new THREE.Group(); b.build(k); nr(k, 5); innen.add(k)
    } else { const m = new THREE.Mesh(new THREE.ShapeGeometry(form), new THREE.MeshBasicMaterial({ color: 0x120f0d })); m.position.z = 0.3; innen.add(m) }
    g.add(innen)
    // Rußfleck, Trümmer am Boden
    const fleck = new THREE.Mesh(new THREE.PlaneGeometry(l.r * 3.6, l.r * 3.4), russ); fleck.position.z = 0.06; g.add(fleck); const tr = new THREE.Group(), t = new Batch(THREE), by = d.boden(l.x + l.nx * 2, l.z + l.nz * 2) - l.y
    for (let i = 0; i < 34; i++) { const a = (zufall(l, i + 120) - 0.5) * l.r * 2.8, w = 0.4 + zufall(l, i + 160) ** 2 * 2.6, h = Math.max(0, 0.5 - w * 0.3) * zufall(l, i + 200); if (i < 7) t.geo(new THREE.IcosahedronGeometry(0.24 + 0.2 * zufall(l, i), 0), putzS, a * 0.8, by + 0.14 + h, w, i, i); else t.box(i % 4 ? ziegel : putzS, 0.26, 0.12, 0.13, a, by + 0.07 + h, w, i * 1.3, i * 0.5, i * 0.3) } t.build(tr); tr.traverse((o) => { (o as T.Mesh).castShadow = (o as T.Mesh).receiveShadow = true }); tr.name = 'Trümmer'; g.add(tr)
    // Gerüstlagen
    const n = lagen(l), bw = l.r * 2 + 2.6, lh = (buehne(l) - by * 0 + 0) / n, geruest = Array.from({ length: n + 1 }, (_, k) => {
      const f = new THREE.Group(), q = new Batch(THREE), y0 = by + ((buehne(l) - l.y - by) * k) / n, y1 = by + ((buehne(l) - l.y - by) * (k + 1)) / n, oben = k === n, top = oben ? y0 + 1.1 : y1
      for (const x of [-bw / 2, 0, bw / 2]) for (const z of [0.75, 1.95]) q.cyl(rohr, 0.035, 0.035, top - y0, x, (y0 + top) / 2, z, 10); if (k === 0) for (const x of [-bw / 2, 0, bw / 2]) for (const z of [0.75, 1.95]) q.box(brett, 0.3, 0.05, 0.3, x, by + 0.03, z)
      if (!oben) { for (const z of [0.75, 1.95]) q.cyl(rohr, 0.03, 0.03, bw, 0, y1 - 0.08, z, 10, 0, Math.PI / 2); for (const x of [-bw / 2, 0, bw / 2]) q.cyl(rohr, 0.03, 0.03, 1.2, x, y1 - 0.08, 1.35, 10, Math.PI / 2); const L = Math.hypot(bw / 2, y1 - y0); q.cyl(rohr, 0.025, 0.025, L, (k % 2 ? 1 : -1) * bw * 0.25, (y0 + y1) / 2, 1.97, 8, 0, Math.atan2(bw / 2, y1 - y0)); for (let i = 0; i < 4; i++) q.box(brett, bw, 0.045, 0.28, 0, y1 - 0.02, 0.92 + i * 0.29) }
      else { for (const y of [0.55, 1.05]) q.cyl(rohr, 0.028, 0.028, bw, 0, y0 + y, 1.95, 10, 0, Math.PI / 2); q.box(brett, bw, 0.16, 0.03, 0, y0 + 0.1, 1.97); q.box(gelb, 0.5, 0.36, 0.36, bw / 2 - 0.5, y0 + 0.2, 1.6); q.cyl(blau, 0.13, 0.15, 0.28, -bw / 2 + 0.5, y0 + 0.15, 1.6, 16); for (let i = 0; i < 6; i++) q.box(ziegel, 0.26, 0.12, 0.13, bw / 2 - 1.1 + (i % 2) * 0.28, y0 + 0.08 + Math.floor(i / 2) * 0.125, 1.62) }
      for (const o of q.build(f)) o.castShadow = true; f.visible = false; g.add(f); return f
    })
    void lh
    // neue Ziegelreihen im Loch, darüber der Anstrich
    const cols = Math.ceil((l.r * 2.3) / 0.52), rows = REIHEN * 3, st = new THREE.InstancedMesh(new THREE.BoxGeometry(0.5, (l.r * 2) / rows - 0.02, 0.24), steinM, cols * rows), m4 = new THREE.Matrix4(); for (let r = 0; r < rows; r++) for (let c = 0; c < cols; c++) st.setMatrixAt(r * cols + c, m4.makeTranslation((c - cols / 2 + 0.5) * 0.52 + (r % 2 ? 0.13 : -0.13), -l.r + ((r + 0.5) * l.r * 2) / rows, VOR - 0.2)); st.count = 0; st.frustumCulled = false; nr(st, 6); g.add(st)
    const fuge = new THREE.Mesh(new THREE.PlaneGeometry(l.r * 2.4, 1).translate(0, 0.5, 0), moertel); fuge.position.set(0, -l.r, VOR - 0.12); fuge.scale.y = 0.001; nr(fuge, 6); g.add(fuge); st.userData.fuge = fuge
    const mal = Array.from({ length: SPALTEN }, (_, i) => { const w = (l.r * 2.3) / SPALTEN, m = new THREE.Mesh(new THREE.PlaneGeometry(w + 0.01, 1).translate(0, 0.5, 0), farbeM); m.position.set((i - (SPALTEN - 1) / 2) * w, -l.r, VOR - 0.05); m.scale.y = 0.001; nr(m, 7); g.add(m); return m })
    g.position.set(l.x, l.y, l.z); g.rotation.y = drehung(l); root.add(g)
    return { l, g, innen, geruest, steine: st, mal, ziegel: 0, farbe: Array(SPALTEN).fill(0), stufe: 0, phase: 0, auto: 0, weg: 0 }
  }
  const zeige = (b: Bau) => { b.geruest.forEach((q, i) => (q.visible = i < b.stufe)); const rows = REIHEN * 3, cols = b.steine.instanceMatrix.count / rows; b.steine.count = Math.round((b.ziegel / REIHEN) * rows) * cols; const f = b.steine.userData.fuge as T.Mesh; f.scale.y = Math.max(0.001, (b.ziegel / REIHEN) * b.l.r * 2); b.mal.forEach((m, i) => { m.scale.y = Math.max(0.001, b.farbe[i] * b.l.r * 2); m.visible = b.farbe[i] > 0 }); const tr = b.g.getObjectByName('Trümmer'); if (tr) tr.visible = b.ziegel < REIHEN / 2 }
  const weg = (b: Bau) => { root.remove(b.g); b.g.traverse((o) => { const m = o as T.InstancedMesh; if (m.isMesh) { m.geometry.dispose(); if (m.isInstancedMesh) m.dispose() } }); const i = liste.indexOf(b); if (i >= 0) liste.splice(i, 1); const k = zustand.indexOf(b.l); if (k >= 0) zustand.splice(k, 1); if (arbeit === b) { arbeit = null; if (oben) runter() } }

  let job: { n: number; b: Bau | null; t: number } | null = null, arbeit: Bau | null = null, oben = false, pos = 0, takt = 0, seit = 1
  const neu = (l: Loch): Bau => { const q = lochDazu(zustand, l); if (q.weg) { const w = liste.find((b) => b.l === q.weg); if (w) weg(w) } if (!q.neu) { const o = liste.find((b) => b.l === q.loch); if (o && o.phase === 0) { root.remove(o.g); const i = liste.indexOf(o), n = baue(q.loch); liste[i] = n; if (arbeit === o) arbeit = n; if (job?.b === o) job.b = n; return n } if (o) return o } const b = baue(q.loch); liste.push(b); return b }
  /** Einschlag an einer Wand (eigener: wird weitergesagt) */
  const treffer = (x: number, y: number, z: number, s: number, eigen: boolean) => { const l = einschlag(x, y, z, s); if (!l) return; neu(l); d.staub(l.x + l.nx, l.y, l.z + l.nz, 16); if (eigen) d.senden({ a: 'neu', x: Math.round(x * 10) / 10, y: Math.round(y * 10) / 10, z: Math.round(z * 10) / 10, s }) }
  const heilen = (b: Bau, eigen: boolean) => { if (eigen) d.senden({ a: 'heil', x: b.l.x, y: b.l.y, z: b.l.z, s: 0 }); b.phase = 3; b.weg = 0.01 }
  const fern = (p: { a: string; x: number; y: number; z: number; s: number }) => { if (p.a === 'neu') treffer(p.x, p.y, p.z, p.s, false); else { const b = liste.find((q) => Math.hypot(q.l.x - p.x, q.l.y - p.y, q.l.z - p.z) < 3); if (b && b !== arbeit && !b.weg) heilen(b, false) } }

  // ── Bauhof ──
  { const g = new THREE.Group(), b = new Batch(THREE); b.box(gelb, 7, 2.5, 2.7, 0, 1.85, 0); b.box(weiss, 7.2, 0.14, 2.9, 0, 3.17, 0); for (const x of [-2.2, 0.2]) { b.box(dunkel, 1.2, 0.9, 0.06, x, 2.1, 1.37); b.box(weiss, 1.34, 0.08, 0.12, x, 1.62, 1.38) } b.box(blau, 0.95, 2, 0.06, 2.4, 1.65, 1.38); for (let i = 0; i < 3; i++) b.box(rohr, 1.1, 0.07, 0.3, 2.4, 0.2 + i * 0.2, 2.1 - i * 0.26); for (const x of [-2.4, 2.4]) b.cyl(dunkel, 0.36, 0.36, 2.5, x, 0.36, 0, 18, Math.PI / 2)
    b.geo(new THREE.ConeGeometry(1.9, 1.3, 22), sand, -8, 0.65, 2); b.geo(new THREE.ConeGeometry(1.4, 0.9, 20), putzS, -11, 0.45, 0.4); for (let p = 0; p < 3; p++) { b.box(brett, 1.3, 0.12, 1.1, 8 + p * 1.8, 0.06, -0.5); for (let y = 0; y < 5; y++) for (let i = 0; i < 4; i++) for (let k = 0; k < 4; k++) if (y < 4 || (i + k) % 3) b.box(ziegel, 0.27, 0.13, 0.24, 7.55 + p * 1.8 + i * 0.29, 0.2 + y * 0.135, -0.92 + k * 0.27) }
    for (let i = 0; i < 9; i++) b.cyl(rohr, 0.04, 0.04, 4.5, 8 + (i % 3) * 0.1, 0.1 + Math.floor(i / 3) * 0.09, 3.2 + (i % 3) * 0.1, 8, 0, Math.PI / 2); b.cyl(gelb, 0.55, 0.35, 1, 4.6, 1.1, 3.6, 20, 0.5); b.box(dunkel, 0.9, 0.5, 0.6, 4.6, 0.45, 3.1); for (const s of [-1, 1]) b.cyl(dunkel, 0.24, 0.24, 0.1, 4.6 + s * 0.55, 0.24, 3.2, 14, 0, Math.PI / 2)
    for (let i = 0; i < 9; i++) { const x = -14 + i * 3.6; b.box(i % 2 ? rot : weiss, 3.4, 0.24, 0.05, x, 1, 7); b.box(i % 2 ? weiss : rot, 3.4, 0.24, 0.05, x, 0.55, 7); b.box(dunkel, 0.07, 1.15, 0.07, x - 1.75, 0.57, 7); b.box(dunkel, 0.08, 0.05, 0.6, x - 1.75, 0.03, 7) }
    for (const o of b.build(g)) o.castShadow = o.receiveShadow = true; const c = document.createElement('canvas'); c.width = 512; c.height = 96; const x = c.getContext('2d')!; x.fillStyle = '#14181c'; x.font = '900 62px Arial'; x.textAlign = 'center'; x.fillText('BAUHOF', 256, 70); const tx = new THREE.CanvasTexture(c); tx.colorSpace = THREE.SRGBColorSpace; const sch = new THREE.Mesh(new THREE.PlaneGeometry(3, 0.56), new THREE.MeshStandardMaterial({ map: tx, transparent: true })); sch.position.set(-1, 2.82, 1.37); g.add(sch); g.position.set(BAUHOF.x, 0.3, BAUHOF.z); g.userData.fern = [BAUHOF.x, BAUHOF.z, 420]; root.add(g) }
  const chef = d.figur(); root.add(chef); chef.position.set(BAULEITER.x, 0.32, BAULEITER.z)
  const marke = new THREE.Mesh(new THREE.RingGeometry(0.5, 0.75, 26).rotateX(-Math.PI / 2), new THREE.MeshBasicMaterial({ color: 0xfacc15, transparent: true, opacity: 0.8, depthWrite: false })); marke.visible = false; root.add(marke)
  const kelle = new THREE.Group(); { const b = new Batch(THREE); b.box(rohr, 0.16, 0.012, 0.2, 0, 0, 0.12); b.cyl(brett, 0.018, 0.018, 0.14, 0, 0.02, -0.05, 10, Math.PI / 2); b.build(kelle) } kelle.visible = false; root.add(kelle); const rolle = new THREE.Group(); { const b = new Batch(THREE); b.cyl(weiss, 0.06, 0.06, 0.34, 0, 0, 0, 16, 0, Math.PI / 2); b.cyl(rohr, 0.012, 0.012, 0.7, 0, -0.32, 0.1, 8, 0.3); b.build(rolle) } rolle.visible = false; root.add(rolle)

  const welt = (b: Bau, s: number, v: number) => { const a = drehung(b.l); return { x: b.l.x + Math.cos(a) * s + Math.sin(a) * v, z: b.l.z - Math.sin(a) * s + Math.cos(a) * v } }
  const nahAn = (): Bau | null => { const p = d.ich(); if (!p.fuss || !p.ok) return null; let best: Bau | null = null, bd = 6.5; for (const b of liste) { if (b.weg) continue; const e = Math.hypot(b.l.x + b.l.nx * 2 - p.x, b.l.z + b.l.nz * 2 - p.z); if (e < bd && p.y < 3) { bd = e; best = b } } return best }
  const nahChef = () => { const p = d.ich(); return p.fuss && p.ok && p.y < 2 && Math.hypot(p.x - BAULEITER.x, p.z - BAULEITER.z) < 2.8 }
  const wandSuchen = () => { const l = auftragsWand(d.ich().x, d.ich().z, Math.random); if (!l || !job) return; job.b = neu(l); job.b.l.auftrag = true; job.t = 0 }
  const hoch = (b: Bau) => { arbeit = b; oben = true; pos = 0; d.ton('open', 0) }
  const runter = () => { oben = false; kelle.visible = rolle.visible = false; const b = arbeit; if (b) { const w = welt(b, 0, 3.4); d.setFuss({ x: w.x, y: d.boden(w.x, w.z) + 0.05, z: w.z }) } }
  const posten = (b: Bau) => welt(b, (b.stufe % 2 ? 1 : -1) * (b.l.r + 1.1), 1.4)
  const aktion = (): { t: string; tu: () => void } | null => {
    if (oben && arbeit) {
      const b = arbeit; if (b.phase === 1) return { t: `Mauern: Reihe ${Math.min(REIHEN, Math.floor(b.ziegel) + 1)}/${REIHEN} (G)`, tu: () => { if (seit < 0.22) return; seit = 0; b.ziegel = Math.min(REIHEN, b.ziegel + 0.5); d.ton('punch', 0); const w = welt(b, pos, 0.8); d.staub(w.x, b.l.y - b.l.r + (b.ziegel / REIHEN) * b.l.r * 2, w.z, 2); zeige(b); if (b.ziegel >= REIHEN) { b.phase = 2; pos = 0; d.ton('pick', 0); d.say('Die Wand steht! Jetzt streichen: Mit A und D läufst du, G rollt Farbe.') } } }
      if (b.phase === 2) { const w = (b.l.r * 2.3) / SPALTEN, i = Math.max(0, Math.min(SPALTEN - 1, Math.round(pos / w + (SPALTEN - 1) / 2))); return { t: b.farbe[i] >= 1 ? 'Hier ist fertig – lauf weiter (A/D)' : 'Farbe rollen (G)', tu: () => { if (b.farbe[i] >= 1 || seit < 0.18) return; seit = 0; b.farbe[i] = Math.min(1, b.farbe[i] + 0.34); if (b.farbe[i] > 0.98) b.farbe[i] = 1; d.ton('open', 0); zeige(b); if (b.farbe.every((q) => q >= 1)) fertig(b) } } }
      return null
    }
    if (nahChef()) return job ? { t: 'Feierabend machen (G)', tu: () => { stop(); d.say('Bauleiterin Mia: „Danke für deine Hilfe! Bis zum nächsten Mal.“') } } : { t: 'Als Bauarbeiter arbeiten (G)', tu: () => { job = { n: 0, b: null, t: 0 }; d.ton('pick', 0); const k = liste.find((b) => !b.weg && Math.hypot(b.l.x - BAUHOF.x, b.l.z - BAUHOF.z) < 500); if (k) job.b = k; else wandSuchen(); d.say('Bauleiterin Mia: „Super, dass du hilfst! An der markierten Wand fehlt ein ganzes Stück.“') } }
    const b = nahAn(); if (!b || b.auto) return null
    if (!job) return { t: 'Wand kostenlos reparieren (G)', tu: () => { b.auto = 0.01; d.ton('open', 0); d.say('Der Bautrupp legt los!') } }
    if (b.phase === 0) { const q = posten(b), p = d.ich(), da = Math.hypot(q.x - p.x, q.z - p.z) < 1.9; return { t: da ? `Gerüst aufbauen ${b.stufe}/${b.geruest.length} (G)` : 'Geh zum gelben Kreis', tu: () => { if (!da) return; b.stufe++; d.ton('punch', 0); zeige(b); if (b.stufe >= b.geruest.length) { b.phase = 1; d.ton('pick', 0); d.say('Das Gerüst steht. Kletter hoch (G)!') } } } }
    return { t: 'Aufs Gerüst klettern (G)', tu: () => hoch(b) }
  }
  const fertig = (b: Bau) => { d.say('Perfekt! Die Wand sieht aus wie neu.'); d.ton('pick', 0); heilen(b, true); runter(); arbeit = null; if (job) { job.n++; job.b = null; job.t = 0; d.lohn('Wand repariert') } }
  const stop = () => { if (oben) runter(); const b = job?.b; job = null; arbeit = null; if (b?.l.auftrag && !b.weg) heilen(b, false) }
  const tick = (dt: number, sec: number) => {
    seit += dt; const p = d.ich(); { const e = Math.hypot(p.x - BAULEITER.x, p.z - BAULEITER.z); if (e < 60) { d.pose(chef, 0, 0); if (e < 12) { const a = Math.atan2(p.x - BAULEITER.x, p.z - BAULEITER.z) - chef.rotation.y; chef.rotation.y += Math.atan2(Math.sin(a), Math.cos(a)) * Math.min(1, dt * 4) } } }
    for (const b of [...liste]) {
      if (b.auto) { b.auto += dt; const u = b.auto; b.stufe = Math.min(b.geruest.length, Math.floor(u / 0.45)); b.ziegel = Math.max(0, Math.min(REIHEN, ((u - 2) / 4) * REIHEN)); b.farbe = b.farbe.map((_, i) => Math.max(0, Math.min(1, u - 6.2 - i * 0.35))); zeige(b); if (Math.random() < dt * 5) d.staub(b.l.x + b.l.nx * 0.8, b.l.y + (Math.random() - 0.5) * b.l.r, b.l.z + b.l.nz * 0.8, 1); if (u > 9.2) { b.auto = 0; heilen(b, true) } }
      if (b.weg) { b.weg += dt; b.innen.visible = false; b.steine.visible = false; (b.steine.userData.fuge as T.Mesh).visible = false; b.mal.forEach((m) => (m.visible = false)); b.g.children.forEach((c) => { if ((c as T.Mesh).material === russ || c.name === 'Trümmer') c.visible = false }); const k = Math.floor(b.geruest.length - b.weg / 0.35); b.geruest.forEach((q, i) => (q.visible = q.visible && i <= k)); if (b.weg > b.geruest.length * 0.35 + 0.4) weg(b) }
    }
    if (job && !job.b) { job.t += dt; if (job.t > 3) { wandSuchen(); d.say('Bauleiterin Mia: „Weiter geht es! Ich habe dir die nächste Wand markiert.“') } } if (job?.b && !liste.includes(job.b)) job.b = null
    const ziel = job?.b; marke.visible = !!ziel && ziel.phase === 0 && !ziel.weg; if (ziel && marke.visible) { const q = posten(ziel); marke.position.set(q.x, d.boden(q.x, q.z) + 0.06, q.z); marke.scale.setScalar(1 + Math.sin(sec * 4) * 0.08) }
    if (oben && arbeit) {
      const b = arbeit, e = d.eingabe(), lim = b.l.r + 0.6; if (b.phase === 1) pos += (((Math.floor(b.ziegel * 2) % 2 ? 1 : -1) * b.l.r * 0.5) - pos) * Math.min(1, dt * 3); pos = Math.max(-lim, Math.min(lim, pos + (b.phase === 2 ? e.dreh * -2.4 * dt : 0))); const w = welt(b, -pos * -1, 1.35); takt = Math.max(0, 0.3 - seit) / 0.3
      d.setFuss({ x: w.x, y: buehne(b.l) + 0.02, z: w.z, h: drehung(b.l) + Math.PI, sw: false }); const y = b.phase === 1 ? b.l.y - b.l.r + (b.ziegel / REIHEN) * b.l.r * 2 : b.l.y + Math.sin(seit * 12) * takt * 0.5, h = welt(b, pos + (b.phase === 1 ? Math.sin(seit * 14) * takt * 0.3 : 0), 0.66); const m = b.phase === 1 ? kelle : rolle; kelle.visible = b.phase === 1; rolle.visible = b.phase === 2; m.position.set(h.x, y, h.z); m.rotation.y = drehung(b.l) + Math.PI
    }
  }
  const ui = (): EinsatzUi | null => { if (!job) return null; const b = job.b, ph = b?.phase ?? 0; return { titel: 'Bauarbeiter', frage: false, rest: 0, funk: b ? `Repariert: ${job.n} ${job.n === 1 ? 'Wand' : 'Wände'}` : 'Mia sucht die nächste Wand …', schritte: [{ t: `Gerüst aufbauen (${b?.stufe ?? 0}/${b?.geruest.length ?? 3})`, ok: ph > 0, jetzt: ph === 0 }, { t: `Wand mauern (${Math.floor(b?.ziegel ?? 0)}/${REIHEN})`, ok: ph > 1, jetzt: ph === 1 }, { t: `Streichen (${b?.farbe.filter((q) => q >= 1).length ?? 0}/${SPALTEN})`, ok: ph > 2, jetzt: ph === 2 }], stand: b ? Math.round(((b.stufe / b.geruest.length + b.ziegel / REIHEN + b.farbe.reduce((a, q) => a + q, 0) / SPALTEN) / 3) * 100) : 0 } }
  return {
    tick, ui, treffer, fern, im: () => !!job, stop, lenkt: () => oben, raus: runter, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    ziel: () => (job?.b && !job.b.weg ? { x: job.b.l.x + job.b.l.nx * 3, z: job.b.l.z + job.b.l.nz * 3 } : null), stand: () => ({ job: job && { n: job.n, phase: job.b?.phase }, loecher: liste.map((b) => ({ ...b.l, b: 0, phase: b.phase, stufe: b.stufe })) }), dispose: () => { scene.remove(root) },
  }
}
