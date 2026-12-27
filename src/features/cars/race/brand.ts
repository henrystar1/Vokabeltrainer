import type * as T from 'three'
type THREE = typeof T

/** Brennendes Öl nach Auto-Explosionen (Update 219): dunkle Lachen, auf denen das Feuer weiterläuft. Alles aus festen Vorräten, keine neuen Lichter. */
export interface Lache { x: number; z: number; r: number; /** Sekunden, bis das Feuer hier ankommt */ start: number; /** so lange brennt es */ dauer: number }
export const OEL_CHANCE = 0.6
/** Zufall aus einer Zahl, damit alle Mitspieler dieselben Lachen sehen */
export const rngVon = (seed: number) => { let s = (Math.abs(Math.floor(seed)) % 2147483646) + 1; const f = () => (s = (s * 16807) % 2147483647) / 2147483647; f(); f(); return f }
/** Manchmal läuft Öl aus: eine große Lache neben dem Wrack und eine Spur, an der das Feuer entlangwandert */
export function lachen(x: number, z: number, seed: number): Lache[] {
  const R = rngVon(seed); if (R() > OEL_CHANCE) return []
  const a0 = R() * 6.283, r = 2.3 + R() * 1.1, out: Lache[] = [{ x: x + Math.cos(a0) * 1.3, z: z + Math.sin(a0) * 1.3, r, start: 0.3, dauer: 14 + R() * 8 }]
  let a = a0, px = out[0].x, pz = out[0].z, d = r * 0.8; const n = 1 + Math.floor(R() * 4)
  for (let i = 0; i < n; i++) { a += (R() - 0.5) * 0.9; const q = 0.9 + R() * 0.7; d += q * 0.6; px += Math.cos(a) * d; pz += Math.sin(a) * d; out.push({ x: px, z: pz, r: q, start: 1.6 + i * 1.3, dauer: 8 + R() * 7 }); d = q * 0.7 }
  return out
}
/** Stärke des Feuers (0–1) auf einer Lache zur Zeit t seit der Explosion */
export const glut = (l: Lache, t: number): number => { const u = t - l.start; return u <= 0 || u >= l.dauer ? 0 : Math.min(1, u / 1.4, (l.dauer - u) / 3.5) }
/** So lange brennt jemand nach, der durchs Feuer gelaufen ist (s), und Leben je Sekunde */
export const NACHBRENNEN = 2.4, BRAND_SCHADEN = 8
const LACHEN = 32, FLAMMEN = 260, REST = 22

export interface Brand {
  oel: (x: number, y: number, z: number, seed: number, frei?: (x: number, z: number) => boolean, /** sichtbare Bodenhöhe */ boden?: (x: number, z: number) => number) => number
  /** Feuer an dieser Stelle (Füße in Höhe y)? 0–1 */ drin: (x: number, y: number, z: number) => number
  /** diesen Schritt eine brennende Figur zeichnen (vor tick) */ figur: (x: number, y: number, z: number, k: number) => void
  tick: (dt: number, cam: T.Camera, rauch: (x: number, y: number, z: number, s: number) => void) => void
  /** Abstand zum nächsten Feuer */ nah: (x: number, z: number) => number; an: () => boolean; liste: () => ReadonlyArray<Lache & { y: number; t: number }>; dispose: () => void
}
const VERT = `
attribute vec3 iPos; attribute vec4 iDat; varying vec2 vUv; varying vec2 vK;
void main() { vUv = uv; vK = iDat.zw; vec3 to = cameraPosition - iPos; vec3 side = normalize(vec3(to.z, 0.0, -to.x) + vec3(1e-4, 0.0, 0.0)); vec3 p = iPos + side * position.x * iDat.x + vec3(0.0, (position.y + 0.5) * iDat.y, 0.0); gl_Position = projectionMatrix * viewMatrix * vec4(p, 1.0); }`
const FRAG = `
varying vec2 vUv; varying vec2 vK; uniform float uT;
float h(vec2 p) { return fract(sin(dot(p, vec2(41.3, 289.1))) * 43758.5453); }
float n(vec2 p) { vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h(i), h(i + vec2(1, 0)), f.x), mix(h(i + vec2(0, 1)), h(i + vec2(1, 1)), f.x), f.y); }
void main() {
  float y = vUv.y, t = uT * 1.9 + vK.x * 37.0; vec2 q = vec2(vUv.x * 3.0 + vK.x * 9.0, y * 2.6 - t);
  float f = n(q) * 0.6 + n(q * 2.3 + 4.1) * 0.3 + n(q * 5.1) * 0.1, x = (vUv.x - 0.5) * 2.0 + (f - 0.5) * 1.1 * y;
  float w = mix(0.62, 0.05, pow(y, 0.8)) * (0.75 + 0.5 * f), b = smoothstep(w, w * 0.25, abs(x)) * smoothstep(1.0, 0.45, y + (0.5 - f) * 0.7) * smoothstep(0.0, 0.24, y);
  float a = b * vK.y; if (a < 0.02) discard;
  float heat = clamp(b * 1.25 - y * 0.75 + (f - 0.5) * 0.5, 0.0, 1.0);
  vec3 c = mix(vec3(0.75, 0.09, 0.01), mix(vec3(0.95, 0.24, 0.015), vec3(1.0, 0.56, 0.1), smoothstep(0.5, 1.0, heat)), smoothstep(0.05, 0.45, heat)) * (0.8 + heat * 0.45);
  gl_FragColor = vec4(c, 1.0);
  #include <tonemapping_fragment>
  #include <colorspace_fragment>
  gl_FragColor = vec4(gl_FragColor.rgb * a, a * 0.88);
}`

export function makeBrand(THREE: THREE, scene: T.Object3D): Brand {
  const tex = (f: (g: CanvasRenderingContext2D) => void): T.Texture => { if (typeof document === 'undefined') return new THREE.Texture(); const c = document.createElement('canvas'); c.width = c.height = 256; const g = c.getContext('2d'); if (g) f(g); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; return t }
  const base = new THREE.PlaneGeometry(1, 1), geo = new THREE.InstancedBufferGeometry(); geo.index = base.index; geo.setAttribute('position', base.getAttribute('position')); geo.setAttribute('uv', base.getAttribute('uv'))
  const aPos = new THREE.InstancedBufferAttribute(new Float32Array(FLAMMEN * 3), 3), aDat = new THREE.InstancedBufferAttribute(new Float32Array(FLAMMEN * 4), 4); aPos.setUsage(THREE.DynamicDrawUsage); aDat.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('iPos', aPos); geo.setAttribute('iDat', aDat); geo.instanceCount = 0
  const mat = new THREE.ShaderMaterial({ vertexShader: VERT, fragmentShader: FRAG, uniforms: { uT: { value: 0 } }, transparent: true, depthWrite: false, side: THREE.DoubleSide, premultipliedAlpha: true, blending: THREE.CustomBlending, blendSrc: THREE.OneFactor, blendDst: THREE.OneMinusSrcAlphaFactor })
  const flammen = new THREE.Mesh(geo, mat); flammen.frustumCulled = false; flammen.renderOrder = 6; flammen.visible = false
  const oelT = tex((g) => { const R = rngVon(77); g.fillStyle = '#fff'; g.beginPath(); for (let i = 0; i <= 60; i++) { const a = (i / 60) * 6.2832, r = 96 + Math.sin(a * 3 + 1) * 11 + Math.sin(a * 7) * 7 + Math.sin(a * 11 + 2) * 4; g.lineTo(128 + Math.cos(a) * r, 128 + Math.sin(a) * r) } g.fill(); for (let i = 0; i < 16; i++) { const a = R() * 6.28, r = 104 + R() * 16; g.beginPath(); g.arc(128 + Math.cos(a) * r, 128 + Math.sin(a) * r, 2 + R() * 5, 0, 7); g.fill() } })
  const glT = tex((g) => { const q = g.createRadialGradient(128, 128, 0, 128, 128, 128); q.addColorStop(0, 'rgba(255,150,50,.85)'); q.addColorStop(0.5, 'rgba(255,90,15,.4)'); q.addColorStop(1, 'rgba(255,60,0,0)'); g.fillStyle = q; g.fillRect(0, 0, 256, 256) })
  const flat = new THREE.PlaneGeometry(1, 1).rotateX(-Math.PI / 2), oelM = new THREE.MeshStandardMaterial({ color: 0x07080a, map: oelT, transparent: true, opacity: 0.93, roughness: 0.12, metalness: 0.35, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -4 }), glM = new THREE.MeshBasicMaterial({ map: glT, transparent: true, depthWrite: false, blending: THREE.AdditiveBlending, polygonOffset: true, polygonOffsetFactor: -5 })
  const inst = (m: T.Material, o: number) => { const q = new THREE.InstancedMesh(flat, m, LACHEN); q.count = 0; q.frustumCulled = false; q.renderOrder = o; q.instanceMatrix.setUsage(THREE.DynamicDrawUsage); return q }, oelI = inst(oelM, 1), glI = inst(glM, 2)
  scene.add(oelI, glI, flammen)
  const o = new THREE.Object3D(), eye = new THREE.Vector3(), l: Array<Lache & { y: number; t: number; a: number; pts: Array<[number, number, number, number]> }> = [], wer: number[][] = []; let zeit = 0, rauchT = 0, voll = false
  return {
    oel(x, y, z, seed, frei = () => true, boden = () => y) {
      const neu = lachen(x, z, seed).filter((q) => frei(q.x, q.z)), R = rngVon(seed + 5)
      for (const q of neu) { while (l.length >= LACHEN) l.shift(); l.push({ ...q, y: boden(q.x, q.z), t: 0, a: R() * 6.28, pts: Array.from({ length: Math.min(34, Math.round(6 + q.r * q.r * 3)) }, () => { const a = R() * 6.28, r = Math.sqrt(R()) * q.r * 0.86; return [Math.cos(a) * r, Math.sin(a) * r, 0.7 + R() * 0.7, R()] }) }) }
      return neu.length
    },
    drin(x, y, z) { let k = 0; for (const q of l) { if (y - q.y > 1 || y - q.y < -1.2) continue; const g = glut(q, q.t); if (g > k && Math.hypot(q.x - x, q.z - z) < q.r * (0.35 + 0.6 * g) + 0.25) k = g } return k },
    figur(x, y, z, k) { if (wer.length < 14) wer.push([x, y, z, k]) },
    nah(x, z) { let d = 1e9; for (const q of l) if (glut(q, q.t) > 0.1) d = Math.min(d, Math.max(0, Math.hypot(q.x - x, q.z - z) - q.r)); return d },
    an: () => l.length > 0, liste: () => l,
    tick(dt, cam, rauch) {
      if (!l.length && !wer.length) { if (voll) { voll = false; oelI.count = glI.count = 0; geo.instanceCount = 0; flammen.visible = false } return }
      voll = true; zeit += dt; mat.uniforms.uT.value = zeit % 600; cam.getWorldPosition(eye); rauchT += dt; const qualm = rauchT > 0.16; if (qualm) rauchT = 0
      let k = 0, no = 0, ng = 0; const fl = (x: number, y: number, z: number, w: number, h: number, s: number, a: number) => { if (k < FLAMMEN) { aPos.setXYZ(k, x, y, z); aDat.setXYZW(k++, w, h, s, a) } }
      for (const [x, y, z, g] of wer) for (let i = 0; i < 9; i++) { const a = i * 2.4 + zeit * 0.7; fl(x + Math.cos(a) * 0.24, y + (i % 5) * 0.32, z + Math.sin(a) * 0.24, 0.42, 0.75 + (i % 3) * 0.16, i * 0.137, 0.85 * g) } wer.length = 0
      for (let i = l.length - 1; i >= 0; i--) {
        const q = l[i]; q.t += dt; const ende = q.start + q.dauer + REST; if (q.t > ende) { l.splice(i, 1); continue }
        if (Math.hypot(q.x - eye.x, q.z - eye.z) > 230) continue
        const g = glut(q, q.t), fuell = Math.min(1, (q.t + 0.25) / Math.max(0.6, q.start)) * Math.min(1, (ende - q.t) / 6)
        o.position.set(q.x, q.y + 0.035, q.z); o.rotation.set(0, q.a, 0); o.scale.set(q.r * 2.6 * fuell, 1, q.r * 2.35 * fuell); o.updateMatrix(); oelI.setMatrixAt(no++, o.matrix)
        if (g <= 0.01) continue
        const s = q.r * 4.4 * g * (0.94 + Math.sin(zeit * 13 + q.a * 9) * 0.06); o.position.y += 0.02; o.scale.set(s, 1, s); o.updateMatrix(); glI.setMatrixAt(ng++, o.matrix)
        for (const [x, z, h, sd] of q.pts) { const e = Math.hypot(x, z) / q.r; if (e > 0.3 + g * 0.7) continue; const hh = h * (1.35 - e * 0.55) * (0.5 + 0.5 * g) * Math.min(1.35, 0.75 + q.r * 0.2); fl(q.x + x, q.y - 0.12 * hh, q.z + z, 0.85 * hh, 1.5 * hh, sd, Math.min(1, g * 1.5) * 0.9) }
        if (qualm && Math.random() < 0.25 + q.r * 0.16) rauch(q.x + (Math.random() - 0.5) * q.r, q.y + 1.5, q.z + (Math.random() - 0.5) * q.r, 0.5 + q.r * 0.22 * g)
      }
      oelI.count = no; glI.count = ng; oelI.instanceMatrix.needsUpdate = glI.instanceMatrix.needsUpdate = true; geo.instanceCount = k; flammen.visible = k > 0; aPos.needsUpdate = aDat.needsUpdate = true
    },
    dispose() { scene.remove(oelI, glI, flammen); oelI.dispose(); glI.dispose(); for (const q of [base, geo, flat, mat, oelM, glM, oelT, glT]) q.dispose() },
  }
}
