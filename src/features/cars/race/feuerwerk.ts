import type * as T from 'three'
import type { Bild } from './silvester'
import { cityLift } from './gfx/lift'
type THREE = typeof T
/** Funken, Rauch und Lichtschein. Jeder Funke steht einmal im Speicher (Ort, Tempo, Startzeit, Farbe); seine Bahn rechnet die Grafikkarte. So kosten auch 30 000 Funken kaum Rechenzeit. */
export type Ton = 'boeller' | 'bumm' | 'knister' | 'pfeif' | 'zisch' | 'erbse' | 'schuss'
export interface FwDeps { THREE: THREE; scene: T.Scene; sparsam: boolean; ton: (k: Ton, dist: number) => void; /** Lichtschein auf die Stadt */ schein: (r: number, g: number, b: number, k: number) => void }
const N = 18
export const FARBEN: ReadonlyArray<readonly [number, number, number]> = [[1, 0.16, 0.12], [0.2, 1, 0.35], [0.25, 0.5, 1], [1, 0.72, 0.25], [0.92, 0.95, 1], [0.78, 0.3, 1], [1, 0.42, 0.08], [0.15, 0.95, 0.95], [1, 0.3, 0.65]]
const GOLD = FARBEN[3], WEISS: readonly [number, number, number] = [1, 0.95, 0.85]
type F3 = readonly [number, number, number]
const rng = (s: number) => { let a = (s * 2654435761) >>> 0; return () => { a = (a + 0x6d2b79f5) >>> 0; let t = Math.imul(a ^ (a >>> 15), 1 | a); t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t; return ((t ^ (t >>> 14)) >>> 0) / 4294967296 } }
const VERT = `attribute vec3 aO; attribute vec3 aV; attribute vec4 aT; attribute vec4 aC; attribute vec4 aD; uniform float uT; uniform float uPx; varying vec4 vC; varying float vH;
void main(){ float t=uT-aT.x, u=t/aT.y; if(t<0.0||u>1.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; vC=vec4(0.0); vH=0.0; return; }
 float k=max(aT.z,0.001), e=1.0-exp(-k*t); vec3 p=aO+aV*(e/k); p.y-=aT.w*(t-e/k)/k;
 float a=1.0-smoothstep(0.5,1.0,u), h=1.0-smoothstep(0.0,0.35,u), s=aC.w; float z=fract(sin(dot(aV.xy,vec2(12.98,78.23))+aT.x)*43758.5);
 if(aD.w>0.5&&aD.w<1.5){ a*=step(0.55,fract(t*(5.0+z*3.0)+z))*1.6; s*=1.25; }
 else if(aD.w>1.5&&aD.w<2.5){ float q=0.55+z*0.42; float f=smoothstep(q-0.02,q,u)*(1.0-smoothstep(q+0.012,q+0.06,u)); a=a*0.35*step(u,q)+f*2.4; s*=1.0+f*1.8; h=max(h,f); }
 else if(aD.w>2.5){ a=(1.0-u)*(1.0-u); h=1.0; }
 vC=vec4(mix(aC.rgb,aD.rgb,smoothstep(0.25,0.7,u)),a); vH=h; vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; float px=s*uPx/max(0.3,-mv.z); if(px<2.6){ vC.a*=max(0.4,px/2.6); px=2.6; } gl_PointSize=min(px,aD.w>2.5?420.0:120.0); }`
const FRAG = `varying vec4 vC; varying float vH; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard; float a=(exp(-d*d*3.2)-0.04)*1.25; vec3 c=mix(vC.rgb,vec3(1.0),smoothstep(0.55,0.0,d)*(0.25+0.6*vH)); gl_FragColor=vec4(c*a*vC.a,1.0); }`
const RV = `attribute vec3 aO; attribute vec3 aV; attribute vec4 aT; attribute vec4 aC; attribute vec4 aD; uniform float uT; uniform float uPx; varying vec4 vC;
void main(){ float t=uT-aT.x, u=t/aT.y; if(t<0.0||u>1.0){ gl_Position=vec4(2.0,2.0,2.0,1.0); gl_PointSize=0.0; vC=vec4(0.0); return; } float k=max(aT.z,0.001), e=1.0-exp(-k*t); vec3 p=aO+aV*(e/k); p.y-=aT.w*(t-e/k)/k; p.x+=0.5*t;
 vC=vec4(mix(aC.rgb,aD.rgb,smoothstep(0.0,0.4,u)),aD.w*smoothstep(0.0,0.06,u)*(1.0-u)); vec4 mv=modelViewMatrix*vec4(p,1.0); gl_Position=projectionMatrix*mv; gl_PointSize=min(260.0,aC.w*(0.35+1.3*sqrt(u))*uPx/max(0.6,-mv.z)); }`
const RF = `varying vec4 vC; void main(){ float d=length(gl_PointCoord-0.5)*2.0; if(d>1.0) discard; float a=(1.0-d*d); gl_FragColor=vec4(vC.rgb,vC.a*a*a); }`
class Topf {
  readonly p: T.Points; private a: Float32Array; private b: T.InterleavedBuffer; private i = 0; private lo = 1e9; private hi = -1; ende = 0
  constructor(THREE: THREE, private n: number, mat: T.ShaderMaterial) {
    this.a = new Float32Array(n * N); this.b = new THREE.InterleavedBuffer(this.a, N); this.b.setUsage(THREE.DynamicDrawUsage)
    for (let k = 0; k < n; k++) this.a[k * N + 6] = -1e6
    const g = new THREE.BufferGeometry(), at = (name: string, s: number, o: number) => g.setAttribute(name, new THREE.InterleavedBufferAttribute(this.b, s, o)); at('aO', 3, 0); at('aV', 3, 3); at('aT', 4, 6); at('aC', 4, 10); at('aD', 4, 14); g.setAttribute('position', g.getAttribute('aO')); g.boundingSphere = new THREE.Sphere(new THREE.Vector3(), 1e6)
    this.p = new THREE.Points(g, mat); this.p.frustumCulled = false; this.p.visible = false; this.p.userData.neu = true; this.p.userData.noCast = true; this.p.renderOrder = 6
  }
  setz(x: number, y: number, z: number, vx: number, vy: number, vz: number, t0: number, leb: number, k: number, g: number, c: F3, s: number, d: F3, art: number): void {
    const a = this.a, o = this.i * N; a[o] = x; a[o + 1] = y + cityLift(x, z); a[o + 2] = z; a[o + 3] = vx; a[o + 4] = vy; a[o + 5] = vz; a[o + 6] = t0; a[o + 7] = leb; a[o + 8] = k; a[o + 9] = g; a[o + 10] = c[0]; a[o + 11] = c[1]; a[o + 12] = c[2]; a[o + 13] = s; a[o + 14] = d[0]; a[o + 15] = d[1]; a[o + 16] = d[2]; a[o + 17] = art
    if (this.i < this.lo) this.lo = this.i; if (this.i > this.hi) this.hi = this.i; if (t0 + leb > this.ende) this.ende = t0 + leb; this.i++
    if (this.i >= this.n) { this.i = 0; this.b.addUpdateRange(this.lo * N, (this.hi - this.lo + 1) * N); this.lo = 1e9; this.hi = -1; this.b.needsUpdate = true }
  }
  raus(t: number): void { this.p.visible = t < this.ende; if (this.hi >= 0) { this.b.addUpdateRange(this.lo * N, (this.hi - this.lo + 1) * N); this.lo = 1e9; this.hi = -1; this.b.needsUpdate = true } }
  weg(): void { this.p.geometry.dispose() }
}
export class Feuerwerk {
  /** eigene Uhr in Sekunden */ t = 0
  private f: Topf; private r: Topf; private uT = { value: 0 }; private uPx = { value: 800 }; private ohr = { x: 0, y: 0, z: 0 }; private mats: T.ShaderMaterial[]
  private toene: Array<{ at: number; k: Ton; d: number }> = []; private licht: Array<{ at: number; c: F3; k: number; l: number }> = []; private an = false; private nTon = 0; private viel: number; private jahr = new Map<number, Array<[number, number]>>()
  constructor(private d: FwDeps) {
    const { THREE } = d, u = { uT: this.uT, uPx: this.uPx }, m = new THREE.ShaderMaterial({ uniforms: u, vertexShader: VERT, fragmentShader: FRAG, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, toneMapped: false, fog: false }), q = new THREE.ShaderMaterial({ uniforms: u, vertexShader: RV, fragmentShader: RF, transparent: true, depthWrite: false, toneMapped: false, fog: false })
    this.mats = [m, q]; this.viel = d.sparsam ? 0.5 : 1; this.f = new Topf(THREE, d.sparsam ? 13000 : 34000, m); this.r = new Topf(THREE, d.sparsam ? 260 : 800, q); this.r.p.renderOrder = 5; d.scene.add(this.r.p, this.f.p)
  }
  tick(dt: number, cam: T.PerspectiveCamera, hoehe: number): void {
    this.t += dt; this.uT.value = this.t; this.uPx.value = hoehe / (2 * Math.tan((cam.fov * Math.PI) / 360)); this.ohr.x = cam.position.x; this.ohr.y = cam.position.y; this.ohr.z = cam.position.z
    this.nTon = Math.max(0, this.nTon - dt * 14); this.toene = this.toene.filter((q) => { if (q.at > this.t) return true; if (this.nTon < 7) { this.nTon++; this.d.ton(q.k, q.d) } return false })
    let r = 0, g = 0, b = 0, k = 0; this.licht = this.licht.filter((q) => { const u = (this.t - q.at) / q.l; if (u >= 1) return false; if (u >= 0) { const w = q.k * (1 - u) * (1 - u); r += q.c[0] * w; g += q.c[1] * w; b += q.c[2] * w; k += w } return true })
    if (k > 0.004) { this.an = true; this.d.schein(r / k, g / k, b / k, Math.min(1.1, k)) } else if (this.an) { this.an = false; this.d.schein(1, 1, 1, 0) }
    this.f.raus(this.t); this.r.raus(this.t)
  }
  /** Geräusch, das so spät ankommt, wie der Schall wirklich braucht */
  laut(k: Ton, x: number, y: number, z: number, at = this.t, leise = 1): void { const e = Math.hypot(x - this.ohr.x, y - this.ohr.y, z - this.ohr.z); if (e > 1500) return; this.toene.push({ at: at + e / 340, k, d: e * (k === 'bumm' ? 0.1 : k === 'knister' ? 0.14 : k === 'boeller' ? 0.3 : 0.5) * leise }) }
  blitz(x: number, y: number, z: number, c: F3, k: number, l: number, at = this.t): void { const e = Math.hypot(x - this.ohr.x, y - this.ohr.y, z - this.ohr.z); this.licht.push({ at, c, k: k * Math.exp(-e / 420), l }); if (this.licht.length > 40) this.licht.shift() }
  funke(x: number, y: number, z: number, vx: number, vy: number, vz: number, leb: number, c: F3, s: number, o: { k?: number; g?: number; d?: F3; art?: number; at?: number } = {}): void { this.f.setz(x, y, z, vx, vy, vz, o.at ?? this.t, leb, o.k ?? 1.5, o.g ?? 9, c, s, o.d ?? c, o.art ?? 0) }
  rauch(x: number, y: number, z: number, s: number, leb: number, a: number, c: F3 = [0.62, 0.62, 0.66], vy = 0.6, at = this.t): void { this.r.setz(x, y, z, (Math.random() - 0.5) * 0.7, vy, (Math.random() - 0.5) * 0.7, at, leb, 0.5, -0.05, c, s, [c[0] * 0.55, c[1] * 0.55, c[2] * 0.6], a) }

  /** Rakete oder Bombe steigt mit Funkenschweif; liefert, wo und wann sie ankommt */
  steig(x: number, y: number, z: number, vx: number, vy: number, vz: number, dauer: number, at = this.t, c: F3 = GOLD, dick = 1): { x: number; y: number; z: number; at: number } {
    const K = 0.42, ort = (t: number) => { const e = (1 - Math.exp(-K * t)) / K; return [x + vx * e, y + vy * e, z + vz * e] as const }, gr = dick > 1.3, n = Math.round(dauer * (gr ? 60 : 120) * this.viel), sg = gr ? 0.75 : 0.2; this.f.setz(x, y, z, vx, vy, vz, at, dauer, K, 0, WEISS, gr ? 2.2 : 0.4 * dick, c, 0)
    for (let i = 0; i < n; i++) { const t = (i / n) * dauer, p = ort(t); this.f.setz(p[0], p[1], p[2], (Math.random() - 0.5) * 1.6, -1.5 - Math.random() * 3, (Math.random() - 0.5) * 1.6, at + t, 0.35 + Math.random() * 0.55, 1.2, 4, WEISS, sg * dick, c, 0) }
    const p = ort(dauer); return { x: p[0], y: p[1], z: p[2], at: at + dauer }
  }
  /** Funkenschweif entlang einer Bahn mit Knicken (abgeprallte Rakete) */
  spur(p: ReadonlyArray<readonly [number, number, number]>, dt: number, at: number, c: F3, dick: number): void {
    const n = Math.max(1, Math.round(dt * 150 * this.viel)); for (let i = 0; i < p.length - 1; i++) { const a = p[i], b = p[i + 1], vx = (b[0] - a[0]) / dt, vy = (b[1] - a[1]) / dt, vz = (b[2] - a[2]) / dt; this.f.setz(a[0], a[1], a[2], vx, vy, vz, at + i * dt, dt * 1.3, 0.001, 0, WEISS, 0.4 * dick, c, 0); for (let k = 0; k < n; k++) { const u = k / n; this.f.setz(a[0] + (b[0] - a[0]) * u, a[1] + (b[1] - a[1]) * u, a[2] + (b[2] - a[2]) * u, (Math.random() - 0.5) * 1.6, -1 - Math.random() * 2, (Math.random() - 0.5) * 1.6, at + (i + u) * dt, 0.3 + Math.random() * 0.5, 1.2, 4, WEISS, 0.2 * dick, c, 0) } }
  }
  /** ein Bild am Himmel; r = Größe in etwa 20–60 m */
  bild(b: Bild, x: number, y: number, z: number, fi: number, r: number, seed: number, at = this.t, text = ''): void {
    const R = rng(seed + 1), c = FARBEN[fi % FARBEN.length], c2 = FARBEN[(fi + 2 + Math.floor(R() * 5)) % FARBEN.length], f = this.f, e = Math.hypot(x - this.ohr.x, z - this.ohr.z), fern = e > 700 ? 0.6 : 1, V = this.viel * fern
    /** gleichmäßig auf einer Kugel */
    const kugel = (n: number, i: number): F3 => { const q = 1 - (2 * (i + 0.5)) / n, w = Math.sqrt(1 - q * q), a = i * 2.39996 + seed; return [Math.cos(a) * w, q, Math.sin(a) * w] }
    const stern = (v: F3, sp: number, leb: number, k: number, g: number, a: F3, s: number, d: F3, art: number, schweif: number) => { f.setz(x, y, z, v[0] * sp, v[1] * sp, v[2] * sp, at, leb, k, g, a, s, d, art); for (let j = 1; j <= schweif; j++) f.setz(x, y, z, v[0] * sp, v[1] * sp, v[2] * sp, at + j * 0.034, leb, k, g, a, s * (1 - (j / (schweif + 1)) * 0.75), d, art) }
    f.setz(x, y, z, 0, 0, 0, at, 0.16, 1, 0, WEISS, r * 0.75, c, 3); this.blitz(x, y, z, c, 1.15, 0.7, at)
    const S = r < 30 ? 0.16 + r * 0.018 : 0.75 + r * 0.045
    if (b !== 'jahr') { f.setz(x, y, z, 0, 0, 0, at, 0.9, 1, 0, [c[0] * 0.3, c[1] * 0.3, c[2] * 0.3], r * 2.6, [c[0] * 0.2, c[1] * 0.2, c[2] * 0.2], 3) } // Schein in der Luft
    if (b === 'kugel') { const n = Math.round(150 * V); for (let i = 0; i < n; i++) stern(kugel(n, i), r * 1.9 * (0.93 + R() * 0.1), 1.7 + R() * 0.4, 1.7, 5, c, S, c, 0, 2) }
    else if (b === 'chrys') { const n = Math.round(110 * V); for (let i = 0; i < n; i++) stern(kugel(n, i), r * 1.8 * (0.9 + R() * 0.14), 2 + R() * 0.5, 1.5, 5, c, S * 0.85, c2, 0, 6) }
    else if (b === 'weide') { const n = Math.round(80 * V); for (let i = 0; i < n; i++) stern(kugel(n, i), r * 1.35 * (0.75 + R() * 0.35), 3.4 + R() * 1.1, 1.05, 7.5, GOLD, S * 0.7, [1, 0.5, 0.12], 0, 11) }
    else if (b === 'palme') { const n = 11; for (let i = 0; i < n; i++) { const a = (i / n) * 6.283 + R() * 0.3, h = 0.35 + R() * 0.5; stern([Math.cos(a) * 0.9, h, Math.sin(a) * 0.9], r * 1.6, 2.4 + R() * 0.4, 1.2, 9, c, S * 1.7, GOLD, 0, Math.round(16 * V)) } }
    else if (b === 'ring') { const n = Math.round(70 * V), a = R() * 1.1 - 0.55, g = R() * 6; for (let i = 0; i < n; i++) { const w = (i / n) * 6.283, u = Math.cos(w), v = Math.sin(w); stern([u * Math.cos(g) - v * Math.sin(a) * Math.sin(g), v * Math.cos(a), u * Math.sin(g) + v * Math.sin(a) * Math.cos(g)], r * 2, 1.7, 1.7, 5, c, S, c, 0, 3) } const m = Math.round(50 * V); for (let i = 0; i < m; i++) stern(kugel(m, i), r * 0.8, 1.6, 1.7, 5, c2, S * 0.9, c2, 0, 1) }
    else if (b === 'blink') { const n = Math.round(130 * V); for (let i = 0; i < n; i++) stern(kugel(n, i), r * 1.5 * (0.55 + R() * 0.5), 3 + R() * 1.2, 1.7, 3.4, WEISS, S * 1.1, c, 1, 0) }
    else if (b === 'knister') { const n = Math.round(150 * V); for (let i = 0; i < n; i++) stern(kugel(n, i), r * 1.6 * (0.6 + R() * 0.5), 2 + R() * 0.7, 1.6, 4, GOLD, S * 0.9, GOLD, 2, 1); this.laut('knister', x, y, z, at + 1) }
    else if (b === 'doppel') { const n = Math.round(105 * V), m = Math.round(65 * V); for (let i = 0; i < n; i++) stern(kugel(n, i), r * 1.95, 1.8 + R() * 0.3, 1.7, 5, c, S, c2, 0, 2); for (let i = 0; i < m; i++) stern(kugel(m, i), r * 0.95, 2 + R() * 0.3, 1.7, 5, c2, S, WEISS, 0, 1) }
    else {
      // Herz und Jahreszahl stehen dem Betrachter zugewandt am Himmel
      const l = Math.max(1, e), rx = (this.ohr.z - z) / l, rz = -(this.ohr.x - x) / l
      if (b === 'herz') { const n = Math.round(84 * Math.max(0.7, V)); for (let i = 0; i < n; i++) { const a = (i / n) * 6.283, u = Math.sin(a) ** 3, v = (13 * Math.cos(a) - 5 * Math.cos(2 * a) - 2 * Math.cos(3 * a) - Math.cos(4 * a)) / 16; f.setz(x, y, z, u * r * 1.9 * rx, v * r * 1.9, u * r * 1.9 * rz, at, 2.4, 1.7, 3, [1, 0.18, 0.35], S * 1.15, [1, 0.35, 0.6], 0) } }
      else for (const [u, v] of this.schrift(text)) f.setz(x, y, z, u * r * 5 * rx, v * r * 5, u * r * 5 * rz, at, 5.4 + Math.random() * 0.6, 3.2, 1, c, S * 1.15, WEISS, 0)
    }
    this.laut('bumm', x, y, z, at); if (e < 420) for (let i = 0; i < 3; i++) this.rauch(x + (R() - 0.5) * r * 0.5, y + (R() - 0.5) * r * 0.5, z + (R() - 0.5) * r * 0.5, r * 0.55, 5, 0.07, [0.3 + c[0] * 0.25, 0.3 + c[1] * 0.25, 0.34 + c[2] * 0.25], -0.3, at + 0.15)
  }
  /** Punkte einer Schrift, Breite −1 … 1 */
  private schrift(s: string): Array<[number, number]> {
    const key = Number(s) || 0, da = this.jahr.get(key); if (da) return da; const o: Array<[number, number]> = [], c = document.createElement('canvas'); c.width = 128; c.height = 44; const g = c.getContext('2d', { willReadFrequently: true })
    if (g) { g.font = '900 46px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; g.fillText(s, 64, 24, 124); const d = g.getImageData(0, 0, 128, 44).data; for (let y = 0; y < 44; y += 3) for (let x = 0; x < 128; x += 3) if (d[(y * 128 + x) * 4 + 3] > 130) o.push([(x - 64) / 64, (22 - y) / 64]) }
    this.jahr.set(key, o); return o
  }
  /** Böller: Blitz, Funken, Papierfetzen, Rauch */
  knall(x: number, y: number, z: number, stark = 1): void {
    const n = Math.round(46 * stark); this.funke(x, y + 0.1, z, 0, 0, 0, 0.12, WEISS, 2.6 * stark, { art: 3 }); for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, h = Math.random() * 1.2, v = (4 + Math.random() * 9) * stark; this.funke(x, y + 0.06, z, Math.cos(a) * v, h * v, Math.sin(a) * v, 0.18 + Math.random() * 0.3, WEISS, 0.07, { k: 4, d: [1, 0.55, 0.15] }) }
    for (let i = 0; i < 22 * stark; i++) { const a = Math.random() * 6.283, v = 1.5 + Math.random() * 3.5; this.r.setz(x, y + 0.1, z, Math.cos(a) * v, 2 + Math.random() * 4, Math.sin(a) * v, this.t, 1.6 + Math.random() * 1.2, 2.2, 7, [0.75, 0.1, 0.08], 0.045, [0.6, 0.08, 0.06], 1.6) }
    for (let i = 0; i < 4; i++) this.rauch(x + (Math.random() - 0.5) * 0.3, y + 0.2, z + (Math.random() - 0.5) * 0.3, 1.2 * stark, 2.6 + Math.random(), 0.34); this.blitz(x, y, z, WEISS, 0.5 * stark, 0.14); this.laut('boeller', x, y, z, this.t, 1 / stark)
  }
  /** Knallerbse */
  plopp(x: number, y: number, z: number): void { this.funke(x, y + 0.03, z, 0, 0, 0, 0.07, WEISS, 0.4, { art: 3 }); for (let i = 0; i < 12; i++) { const a = Math.random() * 6.283, v = 1 + Math.random() * 2.5; this.funke(x, y + 0.03, z, Math.cos(a) * v, 1 + Math.random() * 2.5, Math.sin(a) * v, 0.12 + Math.random() * 0.14, WEISS, 0.035, { k: 4 }) } this.rauch(x, y + 0.05, z, 0.3, 0.9, 0.3); this.laut('erbse', x, y, z) }
  /** Lunte glimmt und sprüht */
  lunte(x: number, y: number, z: number, n: number): void { for (let i = 0; i < n; i++) { const a = Math.random() * 6.283, v = 0.3 + Math.random() * 0.9; this.funke(x, y, z, Math.cos(a) * v, 0.2 + Math.random() * 1.1, Math.sin(a) * v, 0.1 + Math.random() * 0.2, WEISS, 0.016, { k: 3, d: [1, 0.6, 0.2] }) } if (Math.random() < n * 0.09) this.rauch(x, y, z, 0.12, 0.9, 0.22) }
  dispose(): void { this.d.scene.remove(this.f.p, this.r.p); this.f.weg(); this.r.weg(); for (const m of this.mats) m.dispose(); if (this.an) this.d.schein(1, 1, 1, 0) }
}
