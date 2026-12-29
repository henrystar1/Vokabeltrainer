import type * as T from 'three'
import { KELLER as K, KERN, K_SAEULEN } from './keller'
import { CITY, city } from './city'
import { Batch } from './gfx/meshKit'
import { withSurface } from './gfx/surfaces'
type THREE = typeof T
/** Kammer mit dem Herz der Stadt: ein schlagendes Herz aus Kristall im Stahlkäfig, Adern voller Licht zu Säulen und Wänden, darum das Hologramm der echten Stadt. Alles leuchtet selbst, keine zusätzlichen Lichter. */
export interface Kammer { kern: T.Group; tick: (sec: number, s: { alarm: boolean; da: boolean }) => void }
/** Herzschlag 0–1: zwei Schläge kurz nacheinander, dann Pause */
export const herzschlag = (sec: number): number => { const t = (sec * 1.05) % 1, p = (m: number, w: number) => Math.exp(-(((t - m) / w) ** 2)); return Math.min(1, p(0.08, 0.05) + 0.65 * p(0.3, 0.06)) }
export function baueKammer(THREE: THREE, root: T.Object3D): Kammer {
  const X = K.x, Z = KERN.z, mitte = (K.t + K.k1) / 2, L = K.k1 - K.t, S = (c: number, r = 0.5, m = 0.4, e = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: e }), G = (c: number) => new THREE.MeshBasicMaterial({ color: c })
  const boden = S(0x14171d, 0.12, 0.65, 0x040507), panzer = withSurface(THREE, S(0x343b45, 0.6, 0.45, 0x0a0c0f), 'concrete', { scale: 4, bump: 0.01 }), stahl = S(0x8b95a0, 0.28, 0.85, 0x14171a), dunkel = S(0x0f1216, 0.45, 0.6, 0x030405), gold = S(0xd9a441, 0.25, 0.9, 0x2a1c05), warm = G(0xff6a5a), kalt = G(0x47d9ff)
  const uni = { uT: { value: 0 }, uS: { value: 0 }, uF: { value: new THREE.Color(0xff4a55) }, uK: { value: new THREE.Color(0x3fd3ff) }, uA: { value: 1 } }
  // Lichtfluss in Adern: helle Pulse laufen mit jedem Schlag vom Herz weg (uv.x = Weg)
  const fluss = (kalt2: boolean, takt: number) => new THREE.ShaderMaterial({ uniforms: { uT: uni.uT, uF: kalt2 ? uni.uK : uni.uF, uA: uni.uA }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, side: THREE.DoubleSide,
    vertexShader: `varying vec2 vU;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vU = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `uniform float uT; uniform vec3 uF; uniform float uA; varying vec2 vU;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 float t = fract(vU.x * ${takt.toFixed(2)} - uT * 1.05), p = exp(-pow((t - .5) / .09, 2.)) + .55 * exp(-pow((t - .28) / .07, 2.)); gl_FragColor = vec4(uF * (.22 + 1.7 * p) + vec3(.7) * p * p * .6, (.35 + p) * (.25 + .75 * uA));
#include <colorspace_fragment>
}` })
  const ader = fluss(false, 1), aderW = fluss(true, 2.5), b = new Batch(THREE)
  // ── Raum: dunkler Spiegelboden, schräge Panzerplatten, Spanten mit Lichtkanten, Kuppel ──
  b.box(boden, K.kw * 2, 0.02, L, X, 0.012, mitte)
  for (const s of [-1, 1]) for (let i = 0; i < 7; i++) {
    const z = K.t + 0.9 + i * ((L - 1.8) / 6); b.box(stahl, 0.7, 6, 0.42, X + s * (K.kw - 0.35), 3, z); b.box(stahl, 5.4, 0.55, 0.42, X + s * (K.kw - 2.5), 7.3, z, 0, 0, -s * 0.62); b.box(kalt, 0.05, 5.6, 0.1, X + s * (K.kw - 0.72), 3, z); b.box(kalt, 5, 0.05, 0.1, X + s * (K.kw - 2.66), 7.05, z, 0, 0, -s * 0.62)
    if (i < 6) { const m = z + (L - 1.8) / 12; b.box(panzer, 0.25, 2.2, 3.5, X + s * (K.kw - 0.16), 5, m); b.box(panzer, 4.8, 0.2, 3.5, X + s * (K.kw - 2.3), 7.55, m, 0, 0, -s * 0.62); b.box(dunkel, 0.5, 1.2, 3.3, X + s * (K.kw - 0.3), 0.6, m); b.box(gold, 0.06, 0.05, 3.3, X + s * (K.kw - 0.57), 1.18, m) }
  }
  // Tanks mit leuchtender Flüssigkeit in den Wandnischen
  const glas = new THREE.MeshStandardMaterial({ color: 0x9fdcf0, roughness: 0.04, metalness: 0.2, transparent: true, opacity: 0.16, depthWrite: false }), brueh = new THREE.ShaderMaterial({ uniforms: { uT: uni.uT, uK: uni.uK, uS: uni.uS }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying vec3 vP; varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vP = (modelMatrix * vec4(position, 1.)).xyz; vN = normalize(normalMatrix * normal); gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.);
#include <logdepthbuf_vertex>
}`, fragmentShader: `uniform float uT; uniform vec3 uK; uniform float uS; varying vec3 vP; varying vec3 vN;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 float w = sin(vP.y * 5. - uT * 2.4 + sin(vP.z * 6. + uT) * 1.2) * .5 + .5, k = pow(1. - abs(vN.z), 1.5), bl = 0.; for (int i = 0; i < 3; i++) { float f = float(i); vec2 q = vec2(vP.z * 7. + vP.x * 5. + f * 3.1, vP.y * 5. - uT * (2.2 + f)); vec2 c = fract(q) - .5; bl += smoothstep(.2, .02, length(c + .2 * sin(floor(q.yx) * 12.9 + f))) * step(.6, fract(sin(dot(floor(q), vec2(12.98, 78.2)) + f) * 43758.5)); }
 gl_FragColor = vec4(uK * (.2 + .35 * w + .5 * k + .25 * uS) + vec3(.7, .95, 1.) * bl * .5, .75);
#include <colorspace_fragment>
}` })
  for (const s of [-1, 1]) for (let i = 0; i < 6; i++) { const z = K.t + 0.9 + (i + 0.5) * ((L - 1.8) / 6), x = X + s * (K.kw - 1.15); if (Math.abs(z - K.t) < 1) continue; b.cyl(dunkel, 0.82, 0.92, 0.5, x, 0.25, z, 32).cyl(gold, 0.78, 0.78, 0.07, x, 0.54, z, 32).cyl(dunkel, 0.92, 0.78, 0.45, x, 4.2, z, 32).cyl(gold, 0.78, 0.78, 0.07, x, 3.95, z, 32).cyl(stahl, 0.16, 0.16, 2.6, x, 5.6, z, 14); const f = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.62, 3.4, 26, 1, true), brueh), g = new THREE.Mesh(new THREE.CylinderGeometry(0.7, 0.7, 3.4, 26, 1, true), glas); f.position.set(x, 2.26, z); g.position.copy(f.position); g.renderOrder = 3; root.add(f, g) }
  // Säulen: Spulen, an denen die Adern enden
  for (const p of K_SAEULEN) { b.cyl(dunkel, 0.98, 1.1, 0.5, p.x, 0.25, p.z, 36).cyl(gold, 1, 1, 0.06, p.x, 0.52, p.z, 36).cyl(dunkel, 0.44, 0.52, K.kh, p.x, K.kh / 2, p.z, 28); for (let i = 0; i < 9; i++) b.geo(new THREE.TorusGeometry(0.62 - Math.abs(i - 4) * 0.02, 0.085, 10, 36), i % 2 ? stahl : gold, p.x, 1.2 + i * 0.42, p.z, 0, Math.PI / 2); b.geo(new THREE.TorusGeometry(0.72, 0.05, 8, 40), warm, p.x, 5.35, p.z, 0, Math.PI / 2).cyl(dunkel, 0.75, 0.6, 0.6, p.x, 5.7, p.z, 30) }
  // Deckenmaschine: Ringe wie eine Iris über dem Herz
  for (let i = 0; i < 5; i++) b.geo(new THREE.TorusGeometry(4.6 - i * 0.78, 0.17 - i * 0.012, 10, 72), i % 2 ? gold : stahl, X, K.kh - 0.35 - i * 0.5, Z, 0, Math.PI / 2); for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283; b.geo(new THREE.BoxGeometry(0.16, 0.16, 4.1).rotateX(0.62).translate(0, 0, 2.75), dunkel, X, K.kh - 1.3, Z, a) } b.cyl(stahl, 0.9, 0.5, 1.1, X, K.kh - 2.9, Z, 36).cyl(gold, 0.62, 0.62, 0.12, X, K.kh - 3.5, Z, 36)
  // Podest in drei Stufen
  b.cyl(dunkel, 1.72, 1.78, 0.16, X, 0.1, Z, 64).cyl(gold, 1.66, 1.66, 0.05, X, 0.2, Z, 64).cyl(dunkel, 1.42, 1.56, 0.5, X, 0.45, Z, 56).cyl(stahl, 1.1, 1.36, 0.3, X, 0.85, Z, 48).geo(new THREE.TorusGeometry(1.2, 0.045, 8, 56), warm, X, 1, Z, 0, Math.PI / 2)
  // Käfig aus acht gebogenen Rippen
  for (let i = 0; i < 8; i++) { const a = (i / 8) * 6.283 + 0.39, c = new THREE.CatmullRomCurve3([[0.95, 0.95], [1.36, 1.6], [1.5, 2.6], [1.3, 3.7], [0.85, 4.7], [0.5, 5.6]].map(([r, y]) => new THREE.Vector3(X + Math.cos(a) * r, y, Z + Math.sin(a) * r))); b.geo(new THREE.TubeGeometry(c, 40, 0.055, 8), i % 2 ? stahl : gold) }
  for (const o of b.build(root)) o.receiveShadow = false
  // ── Adern: vom Herz in den Boden, zu den Säulen und unter die Wände ──
  const v = (x: number, y: number, z: number) => new THREE.Vector3(x, y, z), rohr = (p: T.Vector3[], r: number, m: T.Material, seg = 70) => { const o = new THREE.Mesh(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), seg, r, 9), m); o.renderOrder = 3; root.add(o); return o }
  for (const [i, p] of K_SAEULEN.entries()) { const dx = p.x - X, dz = p.z - Z, l = Math.hypot(dx, dz), ux = dx / l, uz = dz / l; rohr([v(X + ux * 0.35, 3.1, Z + uz * 0.35), v(X + ux * 1.5, 4.5, Z + uz * 1.5), v(X + ux * l * 0.55, 6.2, Z + uz * l * 0.55), v(X + ux * (l - 1.1), 6, Z + uz * (l - 1.1)), v(p.x - ux * 0.5, 5.4, p.z - uz * 0.5)], 0.085, ader); rohr([v(X + ux * 1.7, 0.03, Z + uz * 1.7), v(X + ux * 3.4 + uz * 0.8, 0.03, Z + uz * 3.4 - ux * 0.8), v(X + ux * 5 - uz * 0.5, 0.03, Z + uz * 5 + ux * 0.5), v(p.x - ux * 1.1, 0.03, p.z - uz * 1.1)], 0.06, ader); void i }
  for (let i = 0; i < 12; i++) { const a = (i / 12) * 6.283 + 0.26, c = Math.cos(a), s = Math.sin(a), e = Math.min((K.kw - 1.9) / Math.max(0.05, Math.abs(c)), (L / 2 - 1) / Math.max(0.05, Math.abs(s))), w = i % 2 ? 0.7 : -0.7; rohr([v(X + c * 1.75, 0.02, Z + s * 1.75), v(X + c * e * 0.45 - s * w, 0.02, Z + s * e * 0.45 + c * w), v(X + c * e * 0.75 + s * w * 0.6, 0.02, Z + s * e * 0.75 - c * w * 0.6), v(X + c * e, 0.02, Z + s * e)], 0.026, aderW, 44) }
  // ── Hologramm der echten Stadt um das Podest ──
  const M = 5.9 / (CITY.half * 1.02), haeuser = city().buildings.filter((q) => Math.hypot(q.x, q.z) * M > 1.95 && Math.hypot(q.x, q.z) * M < 6.1), hm = new THREE.ShaderMaterial({ uniforms: { uT: uni.uT, uK: uni.uK, uF: uni.uF, uA: uni.uA, uM: { value: new THREE.Vector3(X, 0, Z) } }, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, vertexShader: `varying vec3 vP; varying float vY; uniform vec3 uM;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vec4 w = modelMatrix * instanceMatrix * vec4(position, 1.); vP = w.xyz - uM; vY = position.y + .5; gl_Position = projectionMatrix * viewMatrix * w;
#include <logdepthbuf_vertex>
}`, fragmentShader: `uniform float uT; uniform vec3 uK; uniform vec3 uF; uniform float uA; varying vec3 vP; varying float vY;
#include <common>
#include <logdepthbuf_pars_fragment>
void main(){
#include <logdepthbuf_fragment>
 float r = length(vP.xz), q = fract(r / 6.2 - uT * 1.05 + .08), w = exp(-pow((q - .02) / .05, 2.)) + exp(-pow((q - .98) / .05, 2.)), f = smoothstep(6.1, 5., r); vec3 c = mix(uK, uF, w * .9); gl_FragColor = vec4(c * (.12 + .5 * vY * vY + 1.5 * w), (.35 + w) * f * (.3 + .7 * uA));
#include <colorspace_fragment>
}` }), im = new THREE.InstancedMesh(new THREE.BoxGeometry(1, 1, 1), hm, haeuser.length), m4 = new THREE.Matrix4(); haeuser.forEach((q, i) => im.setMatrixAt(i, m4.makeScale(q.w * M * 0.9, q.h * M * 1.5, q.d * M * 0.9).setPosition(X + q.x * M, 0.62 + (q.h * M * 1.5) / 2, Z + q.z * M))); im.frustumCulled = false; im.renderOrder = 4; root.add(im)
  { const p: number[] = [], n = CITY.K; for (let i = -n; i <= n; i++) { const c = i * CITY.pitch * M, h = Math.sqrt(Math.max(0, 36 - c * c)); if (h < 0.5) continue; for (const [ax, az, bx, bz] of [[c, -h, c, h], [-h, c, h, c]]) p.push(X + ax, 0.61, Z + az, X + bx, 0.61, Z + bz) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); root.add(new THREE.LineSegments(g, new THREE.LineBasicMaterial({ color: 0x2aa9d8, transparent: true, opacity: 0.35, blending: THREE.AdditiveBlending, depthWrite: false }))) }
  // ── Das Herz ──
  const kern = new THREE.Group(); kern.position.set(X, 2.65, Z); root.add(kern)
  const herz = (() => { const g = new THREE.IcosahedronGeometry(1, 5), P = g.attributes.position as T.BufferAttribute; for (let i = 0; i < P.count; i++) { let x = P.getX(i), y = P.getY(i), z = P.getZ(i); const o = Math.max(0, y); y = y * 0.95 + Math.abs(x) * 0.62 * (1 - 0.35 * Math.abs(x)) - 0.25; x = x * (1.02 + 0.12 * o) * (y < 0 ? 1 - 0.22 * y * y : 1); z *= 0.66 * (1 - 0.18 * o); const r = (Math.sin(x * 9 + y * 5) + Math.sin(z * 11 - y * 7) + Math.sin(x * 5 - z * 13)) * 0.012; P.setXYZ(i, x * (1 + r), y * (1 + r), z * (1 + r)) } g.computeVertexNormals(); return g })()
  const hM = new THREE.ShaderMaterial({ uniforms: { uT: uni.uT, uS: uni.uS, uF: uni.uF }, vertexShader: `varying vec3 vN; varying vec3 vV; varying vec3 vP;
#include <common>
#include <logdepthbuf_pars_vertex>
void main(){ vP = position; vec4 m = modelViewMatrix * vec4(position, 1.); vV = -m.xyz; vN = normalMatrix * normal; gl_Position = projectionMatrix * m;
#include <logdepthbuf_vertex>
}`, fragmentShader: `uniform float uT; uniform float uS; uniform vec3 uF; varying vec3 vN; varying vec3 vV; varying vec3 vP;
#include <common>
#include <logdepthbuf_pars_fragment>
float h(vec3 p){ p = fract(p * .3183 + .1); p *= 17.; return fract(p.x * p.y * p.z * (p.x + p.y + p.z)); }
float n(vec3 x){ vec3 i = floor(x), f = fract(x); f = f * f * (3. - 2. * f); return mix(mix(mix(h(i), h(i + vec3(1,0,0)), f.x), mix(h(i + vec3(0,1,0)), h(i + vec3(1,1,0)), f.x), f.y), mix(mix(h(i + vec3(0,0,1)), h(i + vec3(1,0,1)), f.x), mix(h(i + vec3(0,1,1)), h(i + vec3(1,1,1)), f.x), f.y), f.z); }
void main(){
#include <logdepthbuf_fragment>
 vec3 N = normalize(vN), V = normalize(vV); float r = pow(1. - max(dot(N, V), 0.), 2.4), a = n(vP * 3. + vec3(0., -uT * .5, 0.)), k = abs(n(vP * 5.5 + a * 1.6 + 7.) - .5) * 2., ad = smoothstep(.16, .0, k), g = n(vP * 9. - uT * .3);
 vec3 c = uF * (.16 + .3 * a + .12 * g) + uF * ad * (.7 + 2.2 * uS) + vec3(1., .75, .55) * ad * uS * .9 + mix(uF, vec3(1., .85, .8), .5) * r * (.8 + 1.1 * uS) + vec3(1.) * pow(max(dot(reflect(-V, N), normalize(vec3(.3, .9, .5))), 0.), 40.) * .7; gl_FragColor = vec4(c, 1.);
#include <colorspace_fragment>
}` })
  const hz = new THREE.Mesh(herz, hM); hz.scale.setScalar(0.92); kern.add(hz)
  const st = new Batch(THREE); for (const [x, z, h, r, k] of [[0.02, 0.06, 0.95, 0.15, 0.3], [-0.24, 0.02, 0.8, 0.11, -0.5], [0.26, -0.04, 0.72, 0.1, 0.55]] as const) { const c = new THREE.CatmullRomCurve3([v(x * 0.7, 0.3, z), v(x, 0.62, z), v(x + k * 0.4, 0.4 + h * 0.75, z * 1.4), v(x + k * 1.1, 0.5 + h, z * 2)]); st.geo(new THREE.TubeGeometry(c, 30, r, 14), stahl); for (let i = 1; i < 5; i++) { const p = c.getPoint(0.35 + i * 0.14); st.geo(new THREE.TorusGeometry(r * 1.12, 0.022, 8, 24), gold, p.x, p.y, p.z, 0, Math.PI / 2, -k * 0.6) } } { const g = new THREE.Group(); st.build(g); g.scale.setScalar(1.25); kern.add(g) }
  const schein = [[1.05, 0.2], [1.5, 0.1], [2.2, 0.045]].map(([r, o]) => { const m = new THREE.Mesh(new THREE.SphereGeometry(r, 28, 18), new THREE.MeshBasicMaterial({ color: 0xff5a5f, transparent: true, opacity: o, blending: THREE.AdditiveBlending, depthWrite: false })); m.userData.o = o; kern.add(m); return m })
  const ringe = [1.42, 1.62].map((r, i) => { const m = new THREE.Mesh(new THREE.TorusGeometry(r, 0.024, 8, 90), i ? kalt : gold); m.position.set(X, 2.65, Z); root.add(m); return m })
  // Funken, die aufsteigen
  const N = 140, fp = new Float32Array(N * 3), fg = new THREE.BufferGeometry(); fg.setAttribute('position', new THREE.BufferAttribute(fp, 3)); const fm = new THREE.Points(fg, new THREE.PointsMaterial({ color: 0xffb08a, size: 0.045, transparent: true, opacity: 0.85, blending: THREE.AdditiveBlending, depthWrite: false })); fm.frustumCulled = false; root.add(fm)
  const rotF = new THREE.Color(0xff4a55), kaltF = new THREE.Color(0x3fd3ff), alarmF = new THREE.Color(0xff2412), tot = new THREE.Color(0x3a4650)
  return { kern, tick: (sec, s) => {
    const p = s.da ? herzschlag(sec) : 0; uni.uT.value = sec % 3600; uni.uS.value = p; uni.uA.value = s.da ? 1 : 0; uni.uF.value.copy(s.da ? rotF : tot); const w = s.alarm && Math.sin(sec * 9) > 0; uni.uK.value.copy(w ? alarmF : kaltF); kalt.color.copy(w ? alarmF : kaltF); warm.color.copy(s.da ? rotF : tot)
    kern.visible = s.da; kern.rotation.y = Math.sin(sec * 0.35) * 0.5; hz.scale.set(0.92 * (1 + 0.1 * p), 0.92 * (1 + 0.06 * p), 0.92 * (1 + 0.13 * p)); for (const m of schein) (m.material as T.MeshBasicMaterial).opacity = (m.userData.o as number) * (0.55 + 1.3 * p); ringe.forEach((m, i) => m.rotation.set(Math.PI / 2 + Math.sin(sec * (0.5 + i * 0.3)) * 0.35, sec * (i ? -0.4 : 0.6) * (s.da ? 1 : 0.1), 0))
    fm.visible = s.da; for (let i = 0; i < N; i++) { const t = (sec * (0.09 + (i % 7) * 0.012) + i * 0.618) % 1, a = i * 2.4 + sec * 0.25 + t * 2, r = 0.5 + ((i * 0.381) % 1) * 0.9 * (1 - t * 0.6); fp[i * 3] = X + Math.cos(a) * r; fp[i * 3 + 1] = 1.1 + t * 4.4; fp[i * 3 + 2] = Z + Math.sin(a) * r } fg.attributes.position.needsUpdate = true
  } }
}
