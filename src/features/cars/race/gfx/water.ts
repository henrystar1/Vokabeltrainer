import type * as T from 'three'
type THREE = typeof T

let nTex: T.DataTexture | null = null
/** Kachelbare Wellen-Normalen aus überlagerten Sinuswellen */
function waveNormals(THREE: THREE): T.DataTexture {
  if (nTex) return nTex
  const S = 256, H = new Float32Array(S * S)
  let s = 77; const R = () => { s = (s * 16807) % 2147483647; return s / 2147483647 }
  for (let k = 0; k < 42; k++) { const fx = Math.round((R() - 0.5) * 18), fy = Math.round((R() - 0.3) * 18), f = Math.hypot(fx, fy) || 1, a = 1 / Math.pow(f, 1.15), ph = R() * 6.28; for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) H[y * S + x] += a * Math.sin(((fx * x + fy * y) / S) * Math.PI * 2 + ph) }
  const d = new Uint8Array(S * S * 4)
  for (let y = 0; y < S; y++) for (let x = 0; x < S; x++) {
    const dx = (H[y * S + ((x + 1) % S)] - H[y * S + ((x + S - 1) % S)]) * 5, dy = (H[((y + 1) % S) * S + x] - H[((y + S - 1) % S) * S + x]) * 5, l = Math.hypot(dx, dy, 1), i = (y * S + x) * 4
    d[i] = 128 - (dx / l) * 127; d[i + 1] = 128 - (dy / l) * 127; d[i + 2] = (1 / l) * 127 + 128; d[i + 3] = 255
  }
  const t = new THREE.DataTexture(d, S, S); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.magFilter = THREE.LinearFilter; t.minFilter = THREE.LinearMipmapLinearFilter; t.generateMipmaps = true; t.anisotropy = 8; t.needsUpdate = true
  return (nTex = t)
}
/** Wasser: bewegte Wellen, Himmel spiegelt sich, am Ufer hell und klar, draußen tief und dunkel. Attribut `shore`: 1 = Uferlinie, 0 = tiefes Wasser. */
export function waterMaterial(THREE: THREE, o: { deep: number; shallow: number; wave: number; /** Deckkraft [tief, flach] */ alpha?: [number, number] }): { mat: T.MeshStandardMaterial; tick: (sec: number) => void } {
  const time = { value: 0 }, mat = new THREE.MeshStandardMaterial({ color: 0xffffff, roughness: 0.07, metalness: 0.02, transparent: true, envMapIntensity: 1.25 })
  mat.userData.shared = true
  mat.onBeforeCompile = (sh) => {
    sh.uniforms.uTime = time; sh.uniforms.uWave = { value: waveNormals(THREE) }; sh.uniforms.uDeep = { value: new THREE.Color(o.deep) }; sh.uniforms.uShal = { value: new THREE.Color(o.shallow) }
    sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float shore; varying float vShore; varying vec2 vWp;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvShore = shore; vWp = (modelMatrix * vec4(transformed, 1.0)).xz;')
    sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vShore; varying vec2 vWp; uniform float uTime; uniform sampler2D uWave; uniform vec3 uDeep, uShal; vec3 wvN;')
      .replace('#include <color_fragment>', `#include <color_fragment>
        vec3 w1 = texture2D(uWave, vWp / 9.0 + uTime * vec2(0.021, 0.013)).xyz, w2 = texture2D(uWave, vWp.yx / 23.0 - uTime * vec2(0.011, 0.017)).xyz, w3 = texture2D(uWave, vWp / 71.0 + uTime * vec2(0.004, -0.006)).xyz;
        wvN = (w1 + w2 * 1.2 + w3 * 1.3) / 1.75 - 1.0;
        float far = smoothstep(40.0, 700.0, length(vViewPosition));
        float sh1 = pow(clamp(vShore, 0.0, 1.0), 1.6);
        diffuseColor.rgb = mix(uDeep, uShal, sh1);
        float foam = smoothstep(0.80, 0.97, vShore + 0.09 * sin(uTime * 0.9 + (vWp.x + vWp.y) * 0.11) + (w1.x - 0.5) * 0.25) * smoothstep(0.38, 0.62, w2.y);
        #ifdef VT_SPAR
          // ohne Spiegelung: Himmelsfarbe fest dazu, Wellen als leichte Helligkeit
          diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.42, 0.55), 0.38 + 0.3 * far) * (0.8 + 0.4 * w2.y);
        #endif
        diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.9), foam * 0.75);
        diffuseColor.a = mix(${(o.alpha?.[0] ?? 0.97).toFixed(2)}, ${(o.alpha?.[1] ?? 0.72).toFixed(2)}, sh1);`)
      .replace('#include <normal_fragment_maps>', `#include <normal_fragment_maps>
        { vec3 up = normalize((viewMatrix * vec4(0.0, 1.0, 0.0, 0.0)).xyz), ax = normalize((viewMatrix * vec4(1.0, 0.0, 0.0, 0.0)).xyz), az = normalize((viewMatrix * vec4(0.0, 0.0, 1.0, 0.0)).xyz);
          normal = normalize(up + (ax * wvN.x + az * wvN.y) * ${o.wave.toFixed(2)} * mix(1.0, 0.28, far)); }`)
  }
  mat.customProgramCacheKey = () => `wasser-${o.wave}-${o.alpha ?? ''}`
  return { mat, tick: (s) => { time.value = s % 5000 } }
}
