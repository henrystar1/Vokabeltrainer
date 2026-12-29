import type * as T from 'three'
type THREE = typeof T

/** Himmel: Luftfarbe nach Sonnenstand, Sonnenscheibe mit Hof, ziehende Wolken, nachts Sterne und Mond. */
export interface Sky { mesh: T.Mesh; sunDir: T.Vector3; /** n = Nacht 0–1, t = Zeit in s, cloud = Bewölkung 0–1 */ update: (n: number, t: number, cloud: number) => void; /** graue Decke 0–1, Nebel 0–1, Blitz 0–1 */ wetter: (grau: number, nebel: number, blitz: number) => void; /** Farbe am Horizont (für den Nebel) */ horizon: T.Color; /** kleine Szene für die Spiegelungen */ envScene: () => T.Scene }
export function buildSky(THREE: THREE, radius: number): Sky {
  const sunDir = new THREE.Vector3(0.52, 0.62, 0.42).normalize(), horizon = new THREE.Color(0xbfd3e2)
  const mat = new THREE.ShaderMaterial({
    side: THREE.BackSide, depthWrite: false, fog: false,
    uniforms: { uSun: { value: sunDir }, uN: { value: 0 }, uT: { value: 0 }, uC: { value: 0.45 }, uLow: { value: 1 }, uG: { value: 0 }, uF: { value: 0 }, uB: { value: 0 }, uH: { value: new THREE.Color() } },
    vertexShader: 'varying vec3 vD; void main(){ vD = position; gl_Position = projectionMatrix * modelViewMatrix * vec4(position, 1.0); }',
    fragmentShader: `varying vec3 vD; uniform vec3 uSun; uniform float uN, uT, uC, uLow, uG, uF, uB; uniform vec3 uH;
      float h2(vec2 p){ p = fract(p * vec2(123.34, 456.21)); p += dot(p, p + 45.32); return fract(p.x * p.y); }
      float n2(vec2 p){ vec2 i = floor(p), f = fract(p); f = f * f * (3.0 - 2.0 * f); return mix(mix(h2(i), h2(i + vec2(1, 0)), f.x), mix(h2(i + vec2(0, 1)), h2(i + vec2(1, 1)), f.x), f.y); }
      float fbm(vec2 p){ float a = 0.5, s = 0.0; for (int i = 0; i < 5; i++) { s += a * n2(p); p = p * 2.03 + 17.0; a *= 0.5; } return s; }
      void main(){
        vec3 d = normalize(vD); float y = max(d.y, 0.0), mu = max(dot(d, uSun), 0.0);
        vec3 day = mix(vec3(0.60, 0.72, 0.82), vec3(0.10, 0.27, 0.58), pow(y, 0.48));
        day += vec3(1.0, 0.78, 0.5) * (0.22 * pow(mu, 8.0) + 0.5 * pow(mu, 90.0));
        day += vec3(20.0, 17.5, 13.0) * smoothstep(0.99955, 0.99985, mu) * uLow;
        vec3 night = mix(vec3(0.035, 0.05, 0.09), vec3(0.006, 0.010, 0.028), pow(y, 0.5));
        vec2 sp = d.xz / (y + 0.25) * 190.0; float st = step(0.9965, h2(floor(sp))) * smoothstep(0.5, 0.1, length(fract(sp) - 0.5));
        night += st * vec3(0.9, 0.95, 1.0) * smoothstep(0.03, 0.2, y);
        night += vec3(1.5, 1.55, 1.7) * smoothstep(0.9992, 0.9995, mu) + vec3(0.12, 0.14, 0.2) * pow(mu, 60.0);
        vec3 c = mix(day, night, uN);
        if (d.y > 0.015) {
          vec2 q = d.xz / (d.y + 0.12) * 1.5 + uT * vec2(0.004, 0.0025);
          float f = fbm(q), cov = smoothstep(1.0 - uC, 1.28 - uC, f + 0.17 * fbm(q * 3.1)), lit = fbm(q + uSun.xz * 0.16);
          vec3 cc = mix(mix(vec3(1.02, 1.0, 0.97), vec3(0.52, 0.57, 0.65), clamp((lit - 0.38) * 2.6, 0.0, 1.0)), vec3(0.035, 0.045, 0.07), uN);
          c = mix(c, cc + vec3(0.3, 0.22, 0.12) * pow(mu, 12.0) * (1.0 - uN), cov * 0.93 * smoothstep(0.015, 0.16, d.y));
        }
        if (uG > 0.0) { float w = fbm(d.xz / (y + 0.2) * 1.1 + uT * vec2(0.012, 0.007)); vec3 g = mix(vec3(0.36, 0.40, 0.45), vec3(0.62, 0.66, 0.70), w) * mix(1.0, 0.09, uN) * mix(1.0, 0.6, smoothstep(0.86, 1.0, uG)); c = mix(c, g, uG * (0.72 + 0.28 * w)); }
        c = mix(c, uH, uF * smoothstep(0.75, 0.05, y)); c += vec3(0.75, 0.8, 1.0) * uB * (0.35 + 0.65 * smoothstep(0.7, 0.0, y));
        gl_FragColor = vec4(c, 1.0);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
  })
  const mesh = new THREE.Mesh(new THREE.SphereGeometry(radius, 32, 20), mat)
  mesh.renderOrder = -10; mesh.frustumCulled = false
  const day = new THREE.Color(0.60, 0.72, 0.82), dark = new THREE.Color(0.035, 0.05, 0.09), trueb = new THREE.Color(0.52, 0.56, 0.60); let grauN = 0, dunst = 0
  return {
    mesh, sunDir, horizon,
    update(n, t, cloud) { mat.uniforms.uN.value = n; mat.uniforms.uT.value = t; mat.uniforms.uC.value = cloud; horizon.copy(day).lerp(trueb, Math.max(grauN * 0.85, dunst)).multiplyScalar(1 - 0.32 * Math.max(0, grauN - 0.86) / 0.14).lerp(dark, n); mat.uniforms.uH.value.copy(horizon) },
    wetter(g, f, b) { grauN = g; dunst = f; mat.uniforms.uG.value = g; mat.uniforms.uF.value = Math.min(1, f * 1.2 + g * 0.35); mat.uniforms.uB.value = b },
    envScene() {
      const s = new THREE.Scene(), m = mat.clone(); m.uniforms.uN.value = mat.uniforms.uN.value; m.uniforms.uC.value = mat.uniforms.uC.value; m.uniforms.uLow.value = 0.25; m.toneMapped = false
      s.add(new THREE.Mesh(new THREE.SphereGeometry(50, 24, 16), m))
      const g = new THREE.Mesh(new THREE.CircleGeometry(49, 24), new THREE.MeshBasicMaterial({ color: new THREE.Color(0.2, 0.21, 0.2).multiplyScalar(1 - 0.85 * mat.uniforms.uN.value) })); g.rotation.x = -Math.PI / 2; g.position.y = -1.5; s.add(g)
      return s
    },
  }
}
