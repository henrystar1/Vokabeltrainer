import type * as T from 'three'
type THREE = typeof T
/** Regen (Tropfen und Spritzer rechnet die Grafikkarte), Blitze. Alles folgt der Kamera, im Haus und unter Wasser ist es aus. */
export interface WetterFx { setze: (regen: number, zeigen: boolean) => void; tick: (sek: number, cam: T.Vector3, boden: number) => void; /** Blitz in Richtung a, Entfernung d; h = Helligkeit 0–1 */ blitz: (nr: number, a: number, d: number, h: number, cam: T.Vector3) => void }
const N = 1500, M = 420, B = 34
export function buildWetter(THREE: THREE, scene: T.Scene): WetterFx {
  const viereck = (n: number): T.BufferGeometry => { const s = new Float32Array(n * 12), e = new Float32Array(n * 8), ix: number[] = []; for (let i = 0; i < n; i++) { const a = Math.random(), b = Math.random(), c = Math.random(); for (let k = 0; k < 4; k++) { s.set([a, b, c], (i * 4 + k) * 3); e.set([k % 2 ? 1 : -1, k > 1 ? 1 : 0], (i * 4 + k) * 2) } ix.push(i * 4, i * 4 + 1, i * 4 + 2, i * 4 + 2, i * 4 + 1, i * 4 + 3) } const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.BufferAttribute(s, 3)); g.setAttribute('ecke', new THREE.BufferAttribute(e, 2)); g.setIndex(ix); return g }
  const u = { uT: { value: 0 }, uK: { value: new THREE.Vector3() }, uR: { value: 0 }, uY: { value: 0 }, uC: { value: new THREE.Color(0.72, 0.8, 0.88) } }
  const mach = (n: number, vs: string, fs: string) => { const m = new THREE.Mesh(viereck(n), new THREE.ShaderMaterial({ uniforms: u, transparent: true, depthWrite: false, side: THREE.DoubleSide, vertexShader: `attribute vec2 ecke; uniform float uT, uR, uY; uniform vec3 uK; varying float vA; varying vec2 vE; ${vs}`, fragmentShader: `uniform vec3 uC; varying float vA; varying vec2 vE; ${fs}` })); m.frustumCulled = false; m.visible = false; m.renderOrder = 20; m.userData.amAuge = true; scene.add(m); return m }
  const tropfen = mach(N, `void main(){ vec3 b = vec3(${B}.0, 22.0, ${B}.0), q = position * b; q.y -= uT * (17.0 + position.x * 6.0); q.x += uT * 1.6; vec3 p = mod(q - uK, b) - b * 0.5; float d = length(p.xz);
    vec3 w = uK + p; vec3 fall = normalize(vec3(-0.09, 1.0, 0.0)); vec3 seit = normalize(cross(fall, w - cameraPosition));
    w += fall * ecke.y * (0.45 + 0.4 * position.z) + seit * ecke.x * (0.009 + d * 0.0016); vE = ecke; vA = step(position.z, uR) * smoothstep(${B / 2}.0, ${B / 2 - 6}.0, d) * smoothstep(0.7, 2.2, d);
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, 'void main(){ if (vA < 0.01) discard; gl_FragColor = vec4(uC, vA * 0.5 * (1.0 - vE.y * 0.75)); }')
  const spritzer = mach(M, `void main(){ float z = uT * 2.6 + position.z * 9.0, f = fract(z), n = floor(z); vec2 r = fract(position.xy + vec2(n * 0.618, n * 0.387)) * 22.0; vec2 p = mod(r - uK.xz, 22.0) - 11.0; float g = 0.03 + f * 0.16;
    vec3 w = vec3(uK.x + p.x + ecke.x * g, uY + 0.05, uK.z + p.y + (ecke.y * 2.0 - 1.0) * g); vE = vec2(ecke.x, ecke.y * 2.0 - 1.0); vA = (1.0 - f) * step(position.z, uR) * smoothstep(11.0, 8.0, length(p));
    gl_Position = projectionMatrix * viewMatrix * vec4(w, 1.0); }`, 'void main(){ float r = length(vE), a = smoothstep(0.55, 0.8, r) * smoothstep(1.0, 0.85, r) * vA; if (a < 0.01) discard; gl_FragColor = vec4(uC, a * 0.6); }')
  // Blitz: gezacktes helles Band mit Ästen
  const bm = new THREE.MeshBasicMaterial({ color: 0xe8efff, transparent: true, opacity: 0, fog: false, depthWrite: false, side: THREE.DoubleSide }), bolzen = new THREE.Mesh(new THREE.BufferGeometry(), bm); bolzen.frustumCulled = false; bolzen.visible = false; bolzen.userData.amAuge = true; scene.add(bolzen); let da = -1
  const form = (nr: number): void => {
    let s = (Math.abs(nr) % 100000) + 7; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }, pos: number[] = []
    const ast = (x: number, y: number, bis: number, w: number, tief: number) => { while (y > bis) { const y1 = Math.max(bis, y - 14 - R() * 26), x1 = x + (R() - 0.5) * 42, w1 = w * 0.94; pos.push(x - w, y, 0, x + w, y, 0, x1 - w1, y1, 0, x1 - w1, y1, 0, x + w, y, 0, x1 + w1, y1, 0); if (tief < 2 && R() < 0.3) ast(x1, y1, y1 - 60 - R() * 90, w * 0.45, tief + 1); x = x1; y = y1; w = w1 } }
    ast(0, 430, 0, 3.4, 0); bolzen.geometry.dispose(); bolzen.geometry = new THREE.BufferGeometry(); bolzen.geometry.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3))
  }
  let an = 0
  return {
    setze(r, zeigen) { an = zeigen ? r : 0; u.uR.value = an; tropfen.visible = spritzer.visible = an > 0.02 },
    tick(sek, cam, boden) { if (an <= 0.02) return; u.uT.value = sek % 3600; u.uK.value.copy(cam); u.uY.value = boden; tropfen.updateMatrixWorld(); spritzer.visible = cam.y - boden < 14 },
    blitz(nr, a, d, h, cam) { bolzen.visible = h > 0.02; if (!bolzen.visible) return; if (nr !== da) { da = nr; form(nr) } bolzen.position.set(cam.x + Math.sin(a) * d, 0, cam.z + Math.cos(a) * d); bolzen.rotation.y = a + Math.PI; bolzen.scale.setScalar(0.6 + d / 900); bm.opacity = h; bolzen.updateMatrixWorld() },
  }
}
