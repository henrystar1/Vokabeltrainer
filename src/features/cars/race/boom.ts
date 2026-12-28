import type * as T from 'three'
type THREE = typeof import('three')

/** Explosionen: Feuerballen, die zu Rauch verkohlen, Funken, Trümmer, rollende Räder, Staubring am Boden, bei großen eine Schallwelle.
 *  Alles steckt in wenigen Instanz-Gruppen mit festem Vorrat: keine neuen Lichter, Geometrien oder Materialien je Explosion. */
export interface Boom {
  /** `size` 1 = Auto, 2–4 = Jet oder großer Treffer; `ground` = Höhe des Bodens darunter */
  fire: (x: number, y: number, z: number, size?: number, ground?: number, tint?: number) => void
  /** brennende Stelle, z. B. Wrack oder Triebwerk (jeden Schritt aufrufen) */
  burn: (x: number, y: number, z: number, size: number, dt: number) => void
  /** eine einzelne Rauchwolke; `pale` 0 = schwarz, 1 = weißer Reifenqualm */ smoke: (x: number, y: number, z: number, size: number, pale: number) => void
  sparks: (x: number, y: number, z: number, vx: number, vy: number, vz: number, n: number) => void
  wheel: (x: number, y: number, z: number, vx: number, vz: number, r: number, ground: number) => void
  tick: (dt: number, cam: T.Camera) => void
  /** Wackeln der Kamera (0–1) und Blendung/Druck für die Ego-Sicht (0–1) */ shake: () => number; flash: () => number
  dispose: () => void
}
const PUFF = 340, SPARK = 120, BIT = 72, WHEEL = 12, SCORCH = 24
const VERT = `
attribute vec3 iPos; attribute vec4 iDat; attribute vec2 iTone; varying vec2 vUv; varying vec4 vDat; varying vec2 vTone;
void main() { vUv = uv; vDat = iDat; vTone = iTone; vec4 mv = modelViewMatrix * vec4(iPos, 1.0); float c = cos(iDat.y), s = sin(iDat.y); mv.xy += mat2(c, s, -s, c) * position.xy * iDat.x; gl_Position = projectionMatrix * mv; }`
// Rauschen löst den Ballen von außen auf; heiß = weiß-gelb, dann orange, rot, Ruß
const FRAG = `
varying vec2 vUv; varying vec4 vDat; varying vec2 vTone; uniform float uNight;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
float fbm(vec2 p) { return n(p) * 0.5 + n(p * 2.1 + 3.7) * 0.28 + n(p * 4.3 + 9.1) * 0.15 + n(p * 8.7) * 0.07; }
void main() {
  vec2 q = vUv - 0.5; float r = length(q) * 2.0, age = vDat.z, f = fbm(vUv * 3.2 + vDat.w * 17.0 + vec2(0.0, -age * 1.3));
  float body = smoothstep(1.0, 0.35, r + (0.5 - f) * 0.9), a = body * smoothstep(1.0, 0.55, age); if (a < 0.01) discard;
  float heat = vTone.x * clamp((1.0 - age * 1.9) * 1.25 + (f - 0.5) * 1.5 - r * 0.35, 0.0, 1.0);
  vec3 fire = mix(vec3(0.55, 0.05, 0.0), mix(vec3(1.0, 0.33, 0.04), vec3(1.0, 0.86, 0.5), smoothstep(0.45, 0.95, heat)), smoothstep(0.08, 0.5, heat)) * (1.0 + heat * 1.5);
  float lit = 0.55 + 0.55 * clamp(0.5 + q.y * 1.4 + (f - 0.5), 0.0, 1.0); vec3 soot = mix(vec3(0.035), vec3(0.36, 0.35, 0.34), vTone.y) * lit * mix(1.0, 0.3, uNight);
  float k = smoothstep(0.04, 0.4, heat); vec3 col = mix(soot, fire, k);
  gl_FragColor = vec4(col, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * mix(0.82, 0.62, k));
}`
const rnd = (a: number, b: number) => a + Math.random() * (b - a)

export function makeBoom(THREE: THREE, scene: T.Scene): Boom {
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'))
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(PUFF * 3), 3), aDat = new THREE.InstancedBufferAttribute(new Float32Array(PUFF * 4), 4), aTone = new THREE.InstancedBufferAttribute(new Float32Array(PUFF * 2), 2)
  for (const [k, a] of [['iPos', aPos], ['iDat', aDat], ['iTone', aTone]] as const) { a.setUsage(THREE.DynamicDrawUsage); geo.setAttribute(k, a) }
  geo.instanceCount = 0
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uNight: { value: 0 } }, transparent: true, depthWrite: false, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  const puffs = new THREE.Mesh(geo, mat); puffs.frustumCulled = false; puffs.renderOrder = 6
  const inst = (g: T.BufferGeometry, m: T.Material, n: number, order = 0) => { const o = new THREE.InstancedMesh(g, m, n); o.frustumCulled = false; o.count = 0; o.renderOrder = order; o.instanceMatrix.setUsage(THREE.DynamicDrawUsage); scene.add(o); return o }
  const sparkM = new THREE.MeshBasicMaterial({ color: new THREE.Color(3.2, 1.15, 0.22), transparent: true, opacity: 0.95, depthWrite: false }), bitM = new THREE.MeshStandardMaterial({ color: 0x24262a, roughness: 0.75, metalness: 0.5, flatShading: true }), tyreM = new THREE.MeshStandardMaterial({ color: 0x15161a, roughness: 0.9 })
  const scorchC = document.createElement('canvas'); scorchC.width = scorchC.height = 128; const sg = scorchC.getContext('2d')
  if (sg) for (let i = 0; i < 90; i++) { const a = Math.random() * 6.28, r = Math.random() ** 0.7 * 44, s = rnd(7, 21) * (1 - r / 70); const gr = sg.createRadialGradient(64 + Math.cos(a) * r, 64 + Math.sin(a) * r, 0, 64 + Math.cos(a) * r, 64 + Math.sin(a) * r, s); gr.addColorStop(0, 'rgba(8,7,6,.42)'); gr.addColorStop(1, 'rgba(8,7,6,0)'); sg.fillStyle = gr; sg.fillRect(0, 0, 128, 128) }
  const scorchT = new THREE.CanvasTexture(scorchC), scorchM = new THREE.MeshBasicMaterial({ map: scorchT, transparent: true, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -3 }), flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2)
  const sparksI = inst(new THREE.BoxGeometry(0.022, 0.022, 1), sparkM, SPARK, 7), bitsI = inst(new THREE.TetrahedronGeometry(0.5).scale(1, 0.35, 0.8), bitM, BIT), wheelI = inst(new THREE.TorusGeometry(0.68, 0.27, 8, 18).rotateY(Math.PI / 2), tyreM, WHEEL), scorchI = inst(flat, scorchM, SCORCH, 2)
  // Staubring am Boden und Schallwelle: je drei Stück, wiederverwendet
  const ringM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec2 vUv; void main() { vUv = uv; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }', fragmentShader: 'varying vec2 vUv; uniform float uA; float h(float x) { return fract(sin(x * 91.7) * 4375.5); } void main() { vec2 q = vUv - 0.5; float r = length(q) * 2.0, an = atan(q.y, q.x) * 9.0, w = mix(h(floor(an)), h(floor(an) + 1.0), smoothstep(0.0, 1.0, fract(an))); float a = smoothstep(0.55, 0.88, r - w * 0.1) * smoothstep(1.0, 0.9, r) * uA; gl_FragColor = vec4(vec3(0.72, 0.66, 0.58), a); }' })
  const domeM = new THREE.ShaderMaterial({ transparent: true, depthWrite: false, side: THREE.DoubleSide, blending: THREE.AdditiveBlending, uniforms: { uA: { value: 0 } }, vertexShader: 'varying vec3 vN; varying vec3 vV; void main() { vec4 m = modelViewMatrix * vec4(position, 1.0); vN = normalize(normalMatrix * normal); vV = normalize(-m.xyz); gl_Position = projectionMatrix * m; }', fragmentShader: 'varying vec3 vN; varying vec3 vV; uniform float uA; void main() { float f = pow(1.0 - abs(dot(normalize(vN), normalize(vV))), 4.0); gl_FragColor = vec4(vec3(0.85, 0.93, 1.0) * f * uA, 1.0); }' })
  const sphere = new THREE.SphereGeometry(1, 40, 24), waves = Array.from({ length: 3 }, () => { const ring = new THREE.Mesh(flat, ringM.clone()), dome = new THREE.Mesh(sphere, domeM.clone()); ring.visible = dome.visible = false; ring.renderOrder = 5; dome.renderOrder = 8; scene.add(ring, dome); return { ring, dome, t: 9, s: 1 } })
  scene.add(puffs)
  interface P { on: boolean; x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; max: number; s0: number; s1: number; r: number; vr: number; seed: number; hot: number; pale: number }
  const pf: P[] = Array.from({ length: PUFF }, () => ({ on: false, x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, max: 1, s0: 1, s1: 1, r: 0, vr: 0, seed: 0, hot: 1, pale: 0 })); let pn = 0
  const puff = (x: number, y: number, z: number, vx: number, vy: number, vz: number, max: number, s0: number, s1: number, hot: number, pale: number) => { const p = pf[pn]; pn = (pn + 1) % PUFF; Object.assign(p, { on: true, x, y, z, vx, vy, vz, t: 0, max, s0, s1, r: Math.random() * 6.28, vr: rnd(-0.6, 0.6), seed: Math.random(), hot, pale }) }
  interface B { x: number; y: number; z: number; vx: number; vy: number; vz: number; t: number; s: number; g: number; a: number; b: number; roll: number }
  const mk = (n: number): B[] => Array.from({ length: n }, () => ({ x: 0, y: 0, z: 0, vx: 0, vy: 0, vz: 0, t: 0, s: 1, g: 0, a: 0, b: 0, roll: 0 })), sp = mk(SPARK), bt = mk(BIT), wh = mk(WHEEL), sc = mk(SCORCH); let sn = 0, bn = 0, wn = 0, cn = 0, wv = 0
  const o = new THREE.Object3D(), dir = new THREE.Vector3(), Z = new THREE.Vector3(0, 0, 1), eye = new THREE.Vector3(); let shake = 0, flash = 0, acc = 0, blitzAt = -1e9
  const sparks: Boom['sparks'] = (x, y, z, vx, vy, vz, n) => { for (let i = 0; i < n; i++) { const q = sp[sn]; sn = (sn + 1) % SPARK; Object.assign(q, { x, y, z, vx: vx + rnd(-4, 4), vy: vy + rnd(-1, 5), vz: vz + rnd(-4, 4), t: rnd(0.25, 0.8), s: 1, g: y - 0.4 }) } }
  const step = (m: T.InstancedMesh, l: B[], f: (q: B) => boolean) => { let k = 0; for (const q of l) { if (q.t <= 0 || !f(q)) continue; o.updateMatrix(); m.setMatrixAt(k++, o.matrix) } if (k || m.count) m.instanceMatrix.needsUpdate = true; m.count = k }
  return {
    fire: (x, y, z, size = 1, ground = y - 1, tint = 1) => {
      const big = Math.min(4, Math.max(0.3, size)), near = y - ground < 4 * big, n = Math.round(16 + 12 * Math.min(2.4, big))
      for (let i = 0; i < n; i++) { const a = Math.random() * 6.28, e = Math.acos(rnd(near ? 0 : -1, 1)), v = rnd(3, 13) * Math.sqrt(big), s = Math.sin(e); puff(x + Math.cos(a) * s * big * 0.6, y + Math.cos(e) * big * 0.5, z + Math.sin(a) * s * big * 0.6, Math.cos(a) * s * v, Math.cos(e) * v + 2, Math.sin(a) * s * v, rnd(0.9, 1.9) * Math.sqrt(big), rnd(1.2, 2.2) * big, rnd(4, 7) * big, rnd(0.85, 1.15) * tint, rnd(0, 0.3)) }
      // aufsteigender Rauchpilz
      for (let i = 0; i < 9; i++) puff(x + rnd(-1, 1) * big, y + i * 0.35 * big, z + rnd(-1, 1) * big, rnd(-1, 1), rnd(3, 6.5) * Math.sqrt(big), rnd(-1, 1), rnd(2.6, 4.4), 2 * big, rnd(6, 9) * big, 0.45 * tint, rnd(0.05, 0.35))
      for (let i = 0; i < 26 * Math.min(2, big); i++) { const q = sp[sn]; sn = (sn + 1) % SPARK; const a = Math.random() * 6.28, v = rnd(8, 30) * Math.sqrt(big); Object.assign(q, { x, y, z, vx: Math.cos(a) * v, vy: rnd(2, 20), vz: Math.sin(a) * v, t: rnd(0.5, 1.5), s: rnd(0.8, 1.6), g: ground }) }
      for (let i = 0; i < 11 + 6 * big; i++) { const q = bt[bn]; bn = (bn + 1) % BIT; const a = Math.random() * 6.28, v = rnd(3, 15) * Math.sqrt(big); Object.assign(q, { x, y, z, vx: Math.cos(a) * v, vy: rnd(5, 17), vz: Math.sin(a) * v, t: rnd(3, 6), s: rnd(0.25, 1) * Math.sqrt(big), g: ground, a: rnd(-9, 9), b: rnd(-9, 9), roll: 0 }) }
      if (near) { Object.assign(sc[cn], { x, y: ground + 0.06, z, t: 60, s: 7 * big, a: Math.random() * 6.28 }); cn = (cn + 1) % SCORCH }
      const w = waves[wv]; wv = (wv + 1) % waves.length; w.t = 0; w.s = big; w.ring.position.set(x, ground + 0.15, z); w.dome.position.set(x, y, z); w.ring.visible = near; w.dome.visible = big >= 1.6
      const d = eye.distanceTo(o.position.set(x, y, z)), k = Math.max(0, 1 - d / (34 * big)); shake = Math.min(1, shake + k * k * 1.1); { const t = performance.now(), ruhe = Math.min(1, (t - blitzAt) / 6000); const f = Math.max(0, 1 - d / (15 * big)) ** 1.5 * (0.25 + 0.75 * ruhe); if (f > 0.1) blitzAt = t; flash = Math.min(1, Math.max(flash, f)) } // mehrere Treffer hintereinander blenden kaum noch
    },
    burn: (x, y, z, size, dt) => { acc += dt * 26; while (acc > 1) { acc--; puff(x + rnd(-0.6, 0.6) * size, y, z + rnd(-0.6, 0.6) * size, rnd(-0.4, 0.4), rnd(1.6, 3.4), rnd(-0.4, 0.4), rnd(0.7, 1.3), 0.8 * size, 1.7 * size, 0.72, 0); if (Math.random() < 0.4) puff(x, y + size, z, rnd(-0.5, 0.5), rnd(2.4, 4.2), rnd(-0.5, 0.5), rnd(2, 3.4), 1.2 * size, 4.5 * size, 0, 0.12) } },
    sparks, smoke: (x, y, z, size, pale) => puff(x, y, z, rnd(-0.5, 0.5), rnd(0.8, 2.2), rnd(-0.5, 0.5), rnd(1, 1.9), size, size * 3.4, 0, pale),
    wheel: (x, y, z, vx, vz, r, ground) => { Object.assign(wh[wn], { x, y, z, vx, vy: rnd(2, 5), vz, t: 12, s: r, g: ground, a: Math.atan2(vx, vz), b: 0, roll: 0 }); wn = (wn + 1) % WHEEL },
    tick: (dt, cam) => {
      cam.getWorldPosition(eye); shake *= Math.exp(-dt * 3.4); flash *= Math.exp(-dt * 2.1)
      let k = 0
      for (const p of pf) {
        if (!p.on) continue
        p.t += dt; const u = p.t / p.max; if (u >= 1) { p.on = false; continue }
        const br = Math.exp(-dt * 2.8); p.vx *= br; p.vz *= br; p.vy = p.vy * br + dt * 5.5; p.x += p.vx * dt; p.y += p.vy * dt; p.z += p.vz * dt; p.r += p.vr * dt
        // Direkt vor den Augen wäre der Ballen nur eine Wand über dem ganzen Bild: Das nimmt die Sicht und kostet am meisten
        { const sz = p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 2.2); if (Math.hypot(p.x - eye.x, p.y - eye.y, p.z - eye.z) < sz * 0.62) continue }
        aPos.setXYZ(k, p.x, p.y, p.z); aDat.setXYZW(k, p.s0 + (p.s1 - p.s0) * (1 - (1 - u) ** 2.2), p.r, u, p.seed); aTone.setXY(k, p.hot, p.pale); k++
      }
      if (k || geo.instanceCount) aPos.needsUpdate = aDat.needsUpdate = aTone.needsUpdate = true; geo.instanceCount = k; puffs.visible = k > 0
      step(sparksI, sp, (q) => { q.t -= dt; q.vy -= 16 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.g) { q.y = q.g; q.vy *= -0.35 } dir.set(q.vx, q.vy, q.vz); const l = dir.length(); o.position.set(q.x, q.y, q.z); o.quaternion.setFromUnitVectors(Z, dir.multiplyScalar(1 / (l || 1))); o.scale.set(q.s * Math.min(1, q.t * 3), q.s * Math.min(1, q.t * 3), Math.min(1.1, l * 0.035)); return q.t > 0 })
      step(bitsI, bt, (q) => { q.t -= dt; if (q.y > q.g + 0.12 || q.vy > 0.5) { q.vy -= 20 * dt; q.roll += dt } else { q.vx *= Math.exp(-dt * 5); q.vz *= Math.exp(-dt * 5) } q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.g + 0.1) { q.y = q.g + 0.1; q.vy = Math.abs(q.vy) > 3 ? -q.vy * 0.3 : 0 } o.position.set(q.x, q.y, q.z); o.rotation.set(q.a * q.roll, q.a, q.b * q.roll); o.scale.setScalar(q.s * Math.min(1, q.t)); return q.t > 0 })
      step(wheelI, wh, (q) => { q.t -= dt; const v = Math.hypot(q.vx, q.vz); q.vy -= 20 * dt; q.x += q.vx * dt; q.y += q.vy * dt; q.z += q.vz * dt; if (q.y < q.g + q.s) { q.y = q.g + q.s; q.vy = Math.abs(q.vy) > 1.4 ? -q.vy * 0.5 : 0; const f = Math.exp(-dt * 0.45); q.vx *= f; q.vz *= f } q.roll += (v * dt) / q.s; q.b += ((v < 1.6 ? Math.PI / 2 : Math.sin(q.roll * 0.4) * 0.12) - q.b) * Math.min(1, dt * 3); if (v < 1.6) { q.y = Math.max(q.g + 0.14, q.y - q.b * q.s * 0.5) } o.position.set(q.x, v < 1.6 ? q.g + q.s * Math.cos(q.b) + 0.12 : q.y, q.z); o.rotation.order = 'YZX'; o.rotation.set(q.roll, q.a, q.b); o.scale.setScalar(q.s); return q.t > 0 }); o.rotation.order = 'XYZ'
      step(scorchI, sc, (q) => { q.t -= dt; o.position.set(q.x, q.y, q.z); o.rotation.set(0, q.a, 0); o.scale.set(q.s, 1, q.s); return q.t > 0 })
      for (const w of waves) { if (w.t > 2) { w.ring.visible = w.dome.visible = false; continue } w.t += dt; const r = 1 + w.t * 30 * w.s; w.ring.scale.set(r, 1, r); w.ring.material.uniforms.uA.value = Math.max(0, 0.6 * (1 - w.t / 0.85)); w.dome.scale.setScalar(1 + w.t * 62 * Math.sqrt(w.s)); w.dome.material.uniforms.uA.value = Math.max(0, 1.5 * (1 - w.t / 1.1)); if (w.t > 0.85) w.ring.visible = false; if (w.t > 1.1) w.dome.visible = false }
    },
    shake: () => shake, flash: () => flash,
    dispose: () => {
      scene.remove(puffs, sparksI, bitsI, wheelI, scorchI, ...waves.flatMap((w) => [w.ring, w.dome])); for (const w of waves) { w.ring.material.dispose(); w.dome.material.dispose() }
      for (const m of [sparksI, bitsI, wheelI, scorchI]) { m.geometry.dispose(); m.dispose() } base.dispose(); geo.dispose(); sphere.dispose(); scorchT.dispose(); for (const m of [mat, sparkM, bitM, tyreM, scorchM, ringM, domeM]) m.dispose()
    },
  }
}
