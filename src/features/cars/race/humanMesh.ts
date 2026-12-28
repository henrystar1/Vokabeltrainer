import type * as T from 'three'
import { Batch } from './gfx/meshKit'
import { menschDaten } from './menschDaten'
import { bauMensch, waermeMenschen } from './menschMesh'
import { mensch } from './outfit'
import { halter } from './halter'
type THREE = typeof T

/** Menschliche Figur (1,80 m, Blick nach +z, Ursprung an den Füßen) mit Ellbogen und Knien. Rechts = −x.
 *  Gelenke in userData: legL/legR, armL/armR (Hüfte, Schulter), kneeL/kneeR, elbowL/elbowR. */
export type Outfit = 'zivil' | 'soldat' | 'swat' | 'medic' | 'polizei'
export interface HumanLook { shirt: string; pants?: string; outfit?: Outfit; /** Zufallszahl für Haut, Haare und Kleidung */ seed?: number }
type Slot = 'skin' | 'top' | 'pants' | 'shoe' | 'hair' | 'dark' | 'gear' | 'metal' | 'accent' | 'glass'
type PartName = 'torso' | 'head' | 'armU' | 'armF' | 'legU' | 'legF'
const kits = new Map<string, Record<PartName, Array<[Slot, T.BufferGeometry]>>>()
const HIP = 0.86, KNEE = 0.41, SHOULDER = 1.43, ELBOW = 0.29

/** `nurZeug`: nur die Ausrüstung (Weste, Helm, Funkgerät) für die Figuren mit Skelett */
function kit(THREE: THREE, outfit: Outfit, hairStyle: number, nurZeug = false): Record<PartName, Array<[Slot, T.BufferGeometry]>> {
  const key = `${outfit}|${hairStyle}|${nurZeug}`, ex = kits.get(key); if (ex) return ex
  const mats = new Map<Slot, T.Material>(), M = (s: Slot) => { let m = mats.get(s); if (!m) mats.set(s, (m = new THREE.MeshBasicMaterial())); return m }
  const part = (f: (b: Batch) => void) => { const g = new THREE.Group(), b = new Batch(THREE); f(b); return b.build(g).map((o) => [[...mats].find(([, m]) => m === o.material)![0], o.geometry] as [Slot, T.BufferGeometry]) }
  const ball = (r = 1, a = 16, c = 12) => new THREE.SphereGeometry(r, a, c)
  const lathe = (p: Array<[number, number]>) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 18)
  const tac = outfit === 'soldat' || outfit === 'swat', long = tac || outfit === 'medic' || outfit === 'polizei' || hairStyle % 2 === 0
  const out: Record<PartName, Array<[Slot, T.BufferGeometry]>> = {
    torso: part((b) => { if (!nurZeug) {
      b.geo(lathe([[0.02, 0.84], [0.155, 0.86], [0.168, 0.93], [0.15, 1.06], [0.165, 1.2], [0.19, 1.34], [0.175, 1.43], [0.09, 1.49], [0.055, 1.5]]), M('top'), 0, 0, 0, 0, 0, 0, [1.12, 1, 0.72])
      b.geo(lathe([[0.02, 0.8], [0.15, 0.82], [0.172, 0.88], [0.165, 0.95]]), M('pants'), 0, 0, 0, 0, 0, 0, [1.1, 1, 0.76]); b.geo(new THREE.TorusGeometry(0.163, 0.017, 6, 22), M('dark'), 0, 0.955, 0, 0, Math.PI / 2, 0, [1.13, 0.78, 1])
      for (const s of [-1, 1]) b.geo(ball(), M('top'), s * 0.19, 1.42, 0, 0, 0, 0, [0.078, 0.075, 0.08])
      b.cyl(M('skin'), 0.058, 0.054, 0.12, 0, 1.52, -0.005, 14) }
      if (tac) {
        // Plattenträger mit Taschen, Koppel, Funkgerät, Rucksack
        const g = M('gear'), d = M('dark')
        weste(THREE, b, g, d); b.cyl(d, 0.006, 0.004, 0.2, -0.13, 1.42, 0.13, 6); b.box(M('accent'), 0.1, 0.04, 0.01, -0.05, 1.33, 0.166, -0.2)
        for (let k = 0; k < 7; k++) { const a = -1.9 + k * 0.63; b.box(g, 0.075, 0.09, 0.045, Math.sin(a) * 0.2, 0.93, Math.cos(a) * 0.15, a) }
        if (outfit === 'soldat') { b.geo(new THREE.CapsuleGeometry(0.08, 0.2, 5, 14), g, 0, 1.2, -0.21, 0, 0, 0, [1.7, 1, 0.8]); b.cyl(g, 0.052, 0.052, 0.27, 0, 1.4, -0.205, 12, 0, Math.PI / 2) }
      } else if (outfit === 'medic' || outfit === 'polizei') {
        for (const y of [1.02, 1.2]) b.geo(new THREE.TorusGeometry(nurZeug ? 0.172 : 0.168, nurZeug ? 0.014 : 0.02, 6, 28), M('accent'), 0, y, nurZeug ? 0.004 : 0, 0, Math.PI / 2, 0, nurZeug ? (y < 1.1 ? [1.0, 0.98, 1.6] : [1.02, 0.9, 1.6]) : [1.13, 0.78, 1.3])
        b.box(M('accent'), 0.2, 0.06, 0.01, 0, 1.33, -0.137); b.box(M('dark'), 0.07, 0.11, 0.05, 0.16, 0.93, 0.08); b.box(M('dark'), 0.06, 0.1, 0.05, -0.17, 0.92, 0.05)
      } else if (!nurZeug) { b.box(M('dark'), 0.012, 0.42, 0.006, 0, 1.2, 0.128); if (hairStyle > 2) for (const s of [-1, 1]) b.box(M('accent'), 0.05, 0.02, 0.09, s * 0.07, 1.475, 0.04, s * -0.5) }
    }),
    head: part((b) => {
      const sk = M('skin'); if (!nurZeug) {
      b.geo(ball(1, 24, 18), sk, 0, 1.665, 0.004, 0, 0, 0, [0.082, 0.115, 0.1]); b.geo(ball(), sk, 0, 1.6, 0.03, 0, 0, 0, [0.058, 0.055, 0.062])
      b.geo(ball(1, 10, 8), sk, 0, 1.655, 0.105, 0, 0, 0, [0.013, 0.024, 0.018]); for (const s of [-1, 1]) b.geo(ball(1, 10, 8), sk, s * 0.084, 1.66, -0.003, 0, 0, 0, [0.012, 0.028, 0.018])
      for (const s of [-1, 1]) { b.geo(ball(1, 10, 8), M('glass'), s * 0.032, 1.682, 0.088, 0, 0, 0, [0.014, 0.0085, 0.012]); b.geo(ball(1, 8, 6), M('dark'), s * 0.032, 1.682, 0.0965, 0, 0, 0, [0.0062, 0.0065, 0.005]); b.box(M('hair'), 0.034, 0.006, 0.012, s * 0.033, 1.706, 0.094, 0, 0, s * -0.12) }
      b.box(M('accent'), 0.038, 0.007, 0.01, 0, 1.612, 0.092) }
      if (tac) {
        // Kampfhelm mit Schirm, Schienen, Nachtsicht-Halter, Headset und Schutzbrille
        const g = M('gear'), d = M('dark')
        b.geo(new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56), g, 0, 1.69, -0.006, 0, 0, 0, [0.112, 0.125, 0.132]); b.geo(new THREE.TorusGeometry(0.111, 0.008, 6, 26), g, 0, 1.668, -0.006, 0, Math.PI / 2, 0, [1, 1.18, 1])
        b.box(d, 0.05, 0.045, 0.03, 0, 1.755, 0.118); for (const s of [-1, 1]) { b.box(d, 0.014, 0.022, 0.12, s * 0.112, 1.72, -0.01); b.cyl(d, 0.038, 0.038, 0.03, s * 0.098, 1.66, 0, 16, 0, Math.PI / 2); b.box(d, 0.008, 0.11, 0.012, s * 0.078, 1.6, 0.035, 0, 0.3) }
        b.geo(ball(1, 18, 10), M('metal'), 0, 1.684, 0.07, 0, 0, 0, [0.074, 0.03, 0.045])
        if (outfit === 'swat') { b.geo(ball(1, 20, 14), d, 0, 1.655, 0.012, 0, 0, 0, [0.089, 0.115, 0.104]); }
      } else if (outfit === 'polizei') { b.cyl(M('top'), 0.105, 0.125, 0.055, 0, 1.775, -0.005, 24); b.cyl(M('dark'), 0.103, 0.103, 0.03, 0, 1.745, -0.005, 24); b.box(M('dark'), 0.15, 0.01, 0.075, 0, 1.735, 0.115, 0, 0.25); b.box(M('metal'), 0.035, 0.035, 0.01, 0, 1.775, 0.115) }
      else if (!nurZeug) {
        b.geo(new THREE.SphereGeometry(1, 22, 12, 0, Math.PI * 2, 0, Math.PI * 0.52), M('hair'), 0, 1.685, -0.012, 0, -0.18, 0, [0.091, 0.112, 0.108]); b.geo(ball(), M('hair'), 0, 1.655, -0.045, 0, 0, 0, [0.084, 0.095, 0.075])
        if (hairStyle % 4 === 1) b.geo(ball(), M('hair'), 0, 1.57, -0.065, 0, 0, 0, [0.085, 0.14, 0.055]); if (hairStyle % 4 === 3) b.geo(ball(), M('hair'), 0, 1.72, -0.125, 0, 0, 0, [0.04, 0.045, 0.045])
      }
    }),
    armU: part((b) => { b.geo(lathe([[0.01, 0.045], [0.055, 0.02], [0.06, -0.06], [0.05, -0.2], [0.046, -ELBOW], [0.01, -ELBOW - 0.03]]), M('top')); if (tac) b.box(M('gear'), 0.03, 0.09, 0.07, 0, -0.1, 0.05) }),
    armF: part((b) => {
      b.geo(lathe([[0.01, 0.03], [0.046, 0], [0.047, -0.06], [0.034, -0.22], [0.01, -0.235]]), M(long ? 'top' : 'skin')); const h = M(tac ? 'dark' : 'skin')
      b.geo(ball(), h, 0, -0.275, 0.005, 0, 0, 0, [0.026, 0.052, 0.04]); b.geo(ball(1, 10, 8), h, 0, -0.33, 0.018, 0, 0.4, 0, [0.021, 0.034, 0.03]); b.geo(ball(1, 8, 6), h, 0, -0.27, 0.045, 0, 0.5, 0, [0.011, 0.028, 0.012])
      if (tac) b.cyl(M('gear'), 0.05, 0.05, 0.07, 0, 0.0, -0.012, 10)
    }),
    legU: part((b) => { b.geo(lathe([[0.01, 0.05], [0.085, 0.02], [0.094, -0.08], [0.078, -0.26], [0.062, -KNEE], [0.01, -KNEE - 0.04]]), M('pants')); if (tac) { b.box(M('pants'), 0.04, 0.15, 0.12, 0, -0.24, -0.05); b.geo(ball(), M('dark'), 0, -KNEE, 0.03, 0, 0, 0, [0.06, 0.075, 0.055]) } }),
    legF: part((b) => {
      b.geo(lathe([[0.01, 0.03], [0.061, 0], [0.064, -0.1], [0.05, -0.28], [0.045, -0.36], [0.01, -0.37]]), M('pants')); const s = M('shoe')
      if (tac) b.cyl(s, 0.056, 0.06, 0.16, 0, -0.33, 0, 14)
      b.geo(ball(), s, 0, -0.405, 0.045, 0, 0, 0, [0.047, 0.045, 0.125]); b.box(s, 0.082, 0.025, 0.235, 0, -0.436, 0.045)
    }),
  }
  kits.set(key, out); return out
}

const SKIN = ['#e6b596', '#d9a07d', '#c68660', '#a36a45', '#7c4c30', '#f0c6aa'], HAIR = ['#1c1512', '#3a2618', '#6b4423', '#a8814d', '#5b5b5e', '#7c2d12']
let camo: T.CanvasTexture | null = null
/** Flecktarn (Welt-unabhängig, über Kugelkoordinaten der Teile) */
function camoTex(THREE: THREE): T.CanvasTexture {
  if (camo) return camo
  const c = document.createElement('canvas'); c.width = c.height = 128; const g = c.getContext('2d')!; let s = 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  g.fillStyle = '#6d6f4c'; g.fillRect(0, 0, 128, 128)
  for (let i = 0; i < 230; i++) { g.fillStyle = ['#454b2c', '#2c2f20', '#6a5138', '#83815a'][i % 4]; const x = R() * 128, y = R() * 128; for (const ox of [0, -128, 128]) { g.beginPath(); g.ellipse(x + ox, y, 3 + R() * 6, 2 + R() * 4, R() * 3, 0, 7); g.fill() } }
  camo = new THREE.CanvasTexture(c); camo.wrapS = camo.wrapT = THREE.RepeatWrapping; camo.colorSpace = THREE.SRGBColorSpace; camo.repeat.set(2, 2); return camo
}

/** Figur mit Skelett (sobald die Körpermodelle geladen sind) */
/** So viele verschiedene Leute gibt es: Ihre Formen liegen nach dem Start bereit, niemand muss mitten im Spiel neu gerechnet werden (Farben der Kleidung kommen dazu) */
const LEUTE = 40, UNIFORM = 10
const wer = (outfit: Outfit, seed0: number) => { const zivil = outfit === 'zivil', seed = seed0 % (zivil ? LEUTE : UNIFORM), q = (seed * 7919) % 97; return { zivil, q, k: mensch(seed, !zivil), hut: !zivil && outfit !== 'medic', kleid: zivil ? { cut: [0, 0, 5, 6, 1, 4, 0, 9][q % 8], hose: [0, 0, 1, 4, 0, 2][q % 6], schuh: q % 9 === 0 ? 2 : 0 } : { cut: outfit === 'medic' ? 4 : 5, hose: outfit === 'polizei' ? 0 : 4, schuh: 1 } } }
/** Alle Formen nebenbei rechnen lassen */
export function leuteVorrat(THREE: THREE): void {
  if (!menschDaten()) return; const l: Parameters<typeof waermeMenschen>[1] = [], dazu = (o: Outfit, n: number) => { const w = wer(o, n); l.push({ form: w.k.form * 3 + w.k.gesicht, kopf: w.k.kopf, haar: w.k.haar, bart: w.k.bart, hut: w.hut, kleid: w.kleid }) }
  for (let i = 0; i < LEUTE; i++) { dazu('zivil', i); if (i < UNIFORM) { dazu('polizei', i); dazu('swat', i); dazu('medic', i) } } waermeMenschen(THREE, l)
}
function neuerMensch(THREE: THREE, look: HumanLook): T.Group {
  const outfit = look.outfit ?? 'zivil', { zivil, q, k, hut, kleid } = wer(outfit, Math.abs(Math.floor(look.seed ?? 3)))
  if (outfit === 'soldat' || outfit === 'swat') k.brille = 0
  const m = bauMensch(THREE, { k, kleid, top: outfit === 'swat' ? '#171b20' : outfit === 'medic' ? '#b4231c' : outfit === 'polizei' ? '#1c2f55' : outfit === 'soldat' ? '#6d6f4c' : look.shirt, pants: outfit === 'swat' ? '#14171b' : zivil ? look.pants ?? '#2b3442' : outfit === 'soldat' ? '#6d6f4c' : '#1a2230', shoes: zivil ? ['#f0f0f2', '#1c1d21', '#8a2f2a', '#3b4a66'][q % 4] : '#121316', hut, tarn: outfit === 'soldat' ? camoTex(THREE) : null })
  if (zivil) return m
  const std = (c: string | number, r = 0.85, me = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: me }), doppelt = (c: number, r: number) => { const q = std(c, r); q.side = THREE.DoubleSide; return q }, mats: Partial<Record<Slot, T.Material>> = { dark: std(0x121316, 0.6), gear: doppelt(outfit === 'swat' ? 0x20252b : 0x55583b, 0.9), metal: new THREE.MeshStandardMaterial({ color: outfit === 'polizei' ? 0xc9ccd0 : 0x1a2a33, roughness: 0.08, metalness: 0.9 }), accent: std(outfit === 'swat' ? 0xd8d8d8 : 0xe6e05a, 0.6), top: std(outfit === 'polizei' ? 0x1c2f55 : 0x55583b) }
  // Ausrüstung: je Halter eine Form mit eingefärbten Ecken, nur Glänzendes bleibt für sich
  for (const kopf of [false, true]) for (const [glanz, geo] of ausruestung(THREE, outfit, kopf, mats)) { const o = new THREE.Mesh(geo, glanz ? mats.metal : (zeugMat ??= bunt(THREE))); o.castShadow = !kopf; o.userData.kopf = kopf; if (!kopf) o.scale.set(1.05, 1, 1.04); else { o.scale.set(1.06, 1.02, 1.06); o.position.set(0, -0.036, 0.012) } halter(m, kopf ? 'kopf' : 'brust', m.children[0]).add(o) }
  return m
}

let zeugMat: T.MeshStandardMaterial | null = null; const zeugDa = new Map<string, Array<[boolean, T.BufferGeometry]>>()
const bunt = (THREE: THREE) => { const m = new THREE.MeshStandardMaterial({ vertexColors: true, roughness: 0.8, side: THREE.DoubleSide }); m.userData.shared = true; return m }
function ausruestung(THREE: THREE, outfit: Outfit, kopf: boolean, mats: Partial<Record<Slot, T.Material>>): Array<[boolean, T.BufferGeometry]> {
  const key = `${outfit}${kopf}`, da = zeugDa.get(key); if (da) return da; const o: Array<[boolean, T.BufferGeometry]> = [], l: T.BufferGeometry[] = []
  for (const [s, geo] of kit(THREE, outfit, 0, true)[kopf ? 'head' : 'torso']) { if (s === 'metal') { geo.userData.shared = true; o.push([true, geo]); continue } const g = geo.clone(), c = ((mats[s] ?? mats.dark) as T.MeshStandardMaterial).color, n = g.attributes.position.count, f = new Float32Array(n * 3); for (let i = 0; i < n; i++) f.set([c.r, c.g, c.b], i * 3); for (const a of Object.keys(g.attributes)) if (a !== 'position' && a !== 'normal') g.deleteAttribute(a); g.setAttribute('color', new THREE.BufferAttribute(f, 3)); l.push(g.index ? g.toNonIndexed() : g) }
  if (l.length) { const n = l.reduce((a, g) => a + g.attributes.position.count, 0), z = new THREE.BufferGeometry(); for (const a of ['position', 'normal', 'color']) { const f = new Float32Array(n * 3); let v = 0; for (const g of l) { f.set(g.attributes[a].array as Float32Array, v); v += g.attributes[a].count * 3 } z.setAttribute(a, new THREE.BufferAttribute(f, 3)) } z.userData.shared = true; o.push([false, z]) }
  zeugDa.set(key, o); return o
}

export function makeHuman(THREE: THREE, look: HumanLook): T.Group {
  if (menschDaten()) return neuerMensch(THREE, look)
  const outfit = look.outfit ?? 'zivil', seed = Math.abs(Math.floor(look.seed ?? 3)), std = (c: string | number, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
  const cloth = outfit === 'soldat' ? new THREE.MeshStandardMaterial({ map: camoTex(THREE), roughness: 0.95 }) : null
  const mats: Record<Slot, T.Material> = {
    skin: std(SKIN[seed % SKIN.length], 0.62), hair: std(HAIR[(seed >> 1) % HAIR.length], 0.8), top: cloth ?? std(outfit === 'swat' ? 0x171b20 : outfit === 'medic' ? 0xb4231c : outfit === 'polizei' ? 0x1c2f55 : look.shirt), pants: cloth ?? std(outfit === 'swat' ? 0x14171b : outfit === 'zivil' ? look.pants ?? '#2b3442' : 0x1a2230),
    shoe: std(outfit === 'zivil' ? 0x2c2320 : 0x111214, 0.6), dark: std(0x121316, 0.6), gear: std(outfit === 'swat' ? 0x20252b : 0x55583b, 0.9), metal: new THREE.MeshStandardMaterial({ color: outfit === 'polizei' ? 0xc9ccd0 : 0x1a2a33, roughness: 0.08, metalness: 0.9 }),
    accent: std(outfit === 'medic' || outfit === 'polizei' ? 0xe6e05a : outfit === 'swat' ? 0xd8d8d8 : '#8a4a3e', 0.6), glass: std(0xf2f0ea, 0.2),
  }
  const k = kit(THREE, outfit, seed % 6), g = new THREE.Group(), pivot = new THREE.Group(); pivot.add(g)
  const put = (p: PartName, to: T.Object3D) => { for (const [s, geo] of k[p]) to.add(new THREE.Mesh(geo, mats[s])) }
  const joint = (to: T.Object3D, x: number, y: number) => { const j = new THREE.Group(); j.position.set(x, y, 0); to.add(j); return j }
  put('torso', g); put('head', g)
  const u: Record<string, unknown> = { human: true, mats }
  for (const [n, s] of [['L', 1], ['R', -1]] as const) {
    const leg = joint(g, s * 0.095, HIP), knee = joint(leg, 0, -KNEE); put('legU', leg); put('legF', knee); u[`leg${n}`] = leg; u[`knee${n}`] = knee
    const arm = joint(g, s * 0.215, SHOULDER), el = joint(arm, 0, -ELBOW); arm.rotation.z = s * 0.07; put('armU', arm); put('armF', el); u[`arm${n}`] = arm; u[`elbow${n}`] = el
  }
  g.userData = u; pivot.userData = u
  return pivot
}

/** Schutzweste: gewölbte Platten eng am Körper, Seitengurte, Schulterriemen, Taschen */
function weste(THREE: THREE, b: Batch, g: T.Material, d: T.Material): void {
  g.side = THREE.DoubleSide; const bogen = (p: Array<[number, number]>, mitte: number, breite: number) => new THREE.LatheGeometry(p.map(([r, y]) => new THREE.Vector2(r, y)), 16, mitte - breite / 2, breite), S: [number, number, number] = [1.04, 1, 0.88]
  const vorn: Array<[number, number]> = [[0.15, 0.99], [0.172, 0.985], [0.184, 1.1], [0.194, 1.24], [0.186, 1.36], [0.176, 1.4], [0.155, 1.395]], hinten = vorn.map(([r, y]): [number, number] => [r - 0.004, y + 0.01])
  b.geo(bogen(vorn, 0, 1.85), g, 0, 0, 0.004, 0, 0, 0, S); b.geo(bogen(hinten, Math.PI, 1.95), g, 0, 0, -0.012, 0, 0, 0, S)
  b.geo(bogen([[0.16, 1.02], [0.174, 1.02], [0.178, 1.16], [0.165, 1.16]], 0, Math.PI * 2), g, 0, 0, -0.004, 0, 0, 0, S); for (const y of [1.055, 1.125]) b.geo(new THREE.TorusGeometry(0.179, 0.006, 5, 30), d, 0, y, -0.004, 0, Math.PI / 2, 0, [1.04, 0.88, 1.6])
  for (const s of [-1, 1]) { b.geo(new THREE.TorusGeometry(0.118, 0.02, 6, 16, Math.PI * 0.94), g, s * 0.098, 1.37, -0.004, Math.PI / 2, 0, 0, [1.12, 0.92, 1.5]); b.box(d, 0.045, 0.03, 0.012, s * 0.098, 1.375, 0.141, 0, -0.3) }
  for (const [x, w] of [[-0.098, -0.5], [0, 0], [0.098, 0.5]] as const) { const z = 0.176 - Math.abs(x) * 0.36; b.box(g, 0.078, 0.13, 0.036, x, 1.085, z, w); b.box(d, 0.05, 0.022, 0.01, x + Math.sin(w) * 0.02, 1.14, z + 0.018, w) }
  b.box(d, 0.06, 0.1, 0.034, 0.1, 1.28, 0.158, 0.45)
}

/** Ausrüstung für die menschliche Figur: Weste (1), Helm (2), Feuerwehr (128), Spezialeinheit (256) */
export function humanGear(THREE: THREE, inner: T.Object3D, bit: 1 | 2 | 128 | 256): void {
  // Rumpfteile hängen an der Brust (b), Kopfteile am Kopf (kb)
  const b = new Batch(THREE), kb = new Batch(THREE), anKopf = halter(inner, 'kopf', inner), std = (c: number, r = 0.85, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }); if (bit !== 1) (inner.userData.haarWeg as (() => void) | undefined)?.()
  const dome = () => new THREE.SphereGeometry(1, 24, 12, 0, Math.PI * 2, 0, Math.PI * 0.56)
  if (bit === 1 || bit === 256) {
    const g = std(bit === 256 ? 0x2c3125 : 0x23282e, 0.92), d = std(0x101114, 0.6)
    weste(THREE, b, g, d)
    if (bit === 256) { b.geo(new THREE.CapsuleGeometry(0.075, 0.2, 5, 14), g, 0, 1.22, -0.2, 0, 0, 0, [1.7, 1, 0.75]); b.cyl(d, 0.006, 0.004, 0.24, 0.155, 1.47, 0.17, 6) }
  }
  if (bit === 2 || bit === 256) {
    const g = std(bit === 256 ? 0x33382a : 0x2a2f35, 0.7, 0.1), d = std(0x0f1012, 0.5, 0.2)
    kb.geo(dome(), g, 0, 1.69, -0.006, 0, 0, 0, [0.115, 0.13, 0.136]); kb.geo(new THREE.TorusGeometry(0.114, 0.008, 6, 26), g, 0, 1.668, -0.006, 0, Math.PI / 2, 0, [1, 1.18, 1]); for (const s of [-1, 1]) kb.cyl(d, 0.04, 0.04, 0.03, s * 0.102, 1.66, 0, 16, 0, Math.PI / 2)
    if (bit === 256) { kb.geo(new THREE.SphereGeometry(1, 18, 12), d, 0, 1.63, 0.02, 0, 0, 0, [0.086, 0.08, 0.095]); kb.box(d, 0.06, 0.05, 0.05, 0, 1.76, 0.13); for (const x of [-0.045, -0.015, 0.015, 0.045]) kb.cyl(d, 0.013, 0.015, 0.075, x, 1.765, 0.175, 10, Math.PI / 2); kb.build(anKopf); kb.box(new THREE.MeshBasicMaterial({ color: 0x4dff88 }), 0.1, 0.012, 0.004, 0, 1.765, 0.215) }
    else kb.geo(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI, 0.9, 0.9), new THREE.MeshStandardMaterial({ color: 0x9fb6c4, transparent: true, opacity: 0.35, roughness: 0.05 }), 0, 1.655, 0.01, 0, 0, 0, [0.118, 0.14, 0.138])
  }
  if (bit === 128) {
    const coat = std(0x6b1f17, 0.9), refl = std(0xd9dc55, 0.4), helm = std(0xcfd0c8, 0.35, 0.1), d = std(0x14161a, 0.5), tank = std(0xc7b22a, 0.35, 0.4)
    b.geo(new THREE.LatheGeometry([[0.16, 0.74], [0.2, 0.75], [0.185, 0.95], [0.19, 1.2], [0.212, 1.36], [0.19, 1.45], [0.09, 1.51]].map(([r, y]) => new THREE.Vector2(r, y)), 22), coat, 0, 0, 0, 0, 0, 0, [1.13, 1, 0.9])
    for (const [y, r] of [[0.82, 0.198], [1.02, 0.188], [1.22, 0.194]]) b.geo(new THREE.TorusGeometry(r, 0.018, 6, 26), refl, 0, y, 0, 0, Math.PI / 2, 0, [1.12, 0.82, 1.4])
    b.cyl(tank, 0.07, 0.07, 0.42, 0, 1.2, -0.25, 16); b.geo(new THREE.SphereGeometry(0.07, 14, 8), tank, 0, 1.41, -0.25); b.box(d, 0.22, 0.4, 0.05, 0, 1.2, -0.185)
    kb.geo(dome(), helm, 0, 1.7, -0.01, 0, 0, 0, [0.13, 0.14, 0.155]); kb.geo(new THREE.TorusGeometry(0.13, 0.013, 6, 26), helm, 0, 1.675, -0.01, 0, Math.PI / 2, 0, [1.03, 1.24, 1]); kb.box(refl, 0.015, 0.03, 0.2, 0, 1.835, -0.01); kb.box(d, 0.2, 0.13, 0.02, 0, 1.58, -0.14)
    kb.geo(new THREE.SphereGeometry(1, 20, 10, 0, Math.PI, 1.05, 0.7), new THREE.MeshStandardMaterial({ color: 0xe0a040, transparent: true, opacity: 0.45, roughness: 0.05, metalness: 0.5 }), 0, 1.68, 0.01, 0, 0, 0, [0.125, 0.14, 0.155])
  }
  b.build(halter(inner, 'brust', inner)); kb.build(anKopf)
}
