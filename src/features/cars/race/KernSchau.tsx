import { useEffect, useRef, useState } from 'react'
import { createPortal } from 'react-dom'
import type * as T from 'three'

const KEY = 'vt-kern-sauber', STUNDEN = 3
/** Wie staubig ist der Stein? Nach dem Putzen setzt sich in drei Stunden neuer Staub ab. */
export const staub = (sauberSeit: number, jetzt: number): number => (sauberSeit > 0 && sauberSeit <= jetzt ? Math.min(1, (jetzt - sauberSeit) / (STUNDEN * 3600_000)) : 1)
const lies = (): number => { try { return Number(localStorage.getItem(KEY)) || 0 } catch { return 0 } }
/** Fläche in n² kleine Dreiecke teilen, damit man Staub an jeder Stelle wegwischen kann */
export function teile(p: ArrayLike<number>, n: number): number[] {
  const out: number[] = []
  for (let f = 0; f < p.length; f += 9) {
    const q = (i: number, j: number) => [0, 1, 2].map((k) => p[f + k] + ((p[f + 3 + k] - p[f + k]) * i + (p[f + 6 + k] - p[f + k]) * j) / n)
    for (let i = 0; i < n; i++) for (let j = 0; j < n - i; j++) { out.push(...q(i, j), ...q(i + 1, j), ...q(i, j + 1)); if (i + j < n - 1) out.push(...q(i + 1, j), ...q(i + 1, j + 1), ...q(i, j + 1)) }
  }
  return out
}

/** Der Kern der Stadt aus der Nähe: drehen, heranholen und mit dem Tuch putzen (nur Admin) */
export default function KernSchau({ halter, onClose }: { /** wer gerade die Kraft hat */ halter: string | null; onClose: () => void }) {
  const box = useRef<HTMLDivElement>(null), tuch = useRef<HTMLDivElement>(null), [putzen, setPutzen] = useState(false), art = useRef(false), [sauber, setSauber] = useState(0), [fehler, setFehler] = useState(false); art.current = putzen
  useEffect(() => { const k = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') onClose() }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [onClose])
  useEffect(() => {
    const host = box.current!; let aus = false, weg = () => undefined as void
    void import('three').then((THREE) => {
      if (aus) return
      const r = new THREE.WebGLRenderer({ antialias: true, alpha: true }); r.setPixelRatio(Math.min(2, window.devicePixelRatio)); host.appendChild(r.domElement); r.domElement.style.cssText = 'display:block;width:100%;height:100%;touch-action:none'; r.toneMapping = THREE.ACESFilmicToneMapping
      const s = new THREE.Scene(), cam = new THREE.PerspectiveCamera(38, 1, 0.1, 50); let zoom = 5.2
      s.add(new THREE.HemisphereLight(0xcfefff, 0x1a2230, 1.5)); for (const [x, y, z, c, i] of [[4, 5, 5, 0xffffff, 2.6], [-5, 1, 2, 0x66d9ff, 1.4], [2, -4, -3, 0x9b7bff, 1.2]] as const) { const l = new THREE.DirectionalLight(c, i); l.position.set(x, y, z); s.add(l) }
      // Rohkristall: grobe Flächen, leicht unregelmäßig
      const roh = new THREE.IcosahedronGeometry(1, 1), a = roh.attributes.position; for (let i = 0; i < a.count; i++) { const x = a.getX(i), y = a.getY(i), z = a.getZ(i), h = 1 + 0.07 * Math.sin(Math.round(x * 50) * 12.9 + Math.round(y * 50) * 7.3 + Math.round(z * 50) * 3.7); a.setXYZ(i, x * h, y * h * 1.18, z * h) }
      const pos = teile(a.array, 9), geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute(pos, 3)); geo.computeVertexNormals()
      const n = pos.length / 3, dreck = new Float32Array(n), st = staub(lies(), Date.now()), fleck = (x: number, y: number, z: number) => 0.5 + 0.5 * Math.sin(x * 5.1 + Math.sin(z * 4.3) * 1.7) * Math.sin(y * 4.7 + Math.sin(x * 3.1) * 1.9)
      for (let i = 0; i < n; i++) dreck[i] = Math.min(1, st * (0.55 + 0.6 * fleck(pos[i * 3], pos[i * 3 + 1], pos[i * 3 + 2])))
      const da = new THREE.BufferAttribute(dreck, 1); da.setUsage(THREE.DynamicDrawUsage); geo.setAttribute('staub', da); const start = Math.max(1, n * 0.85); let summe = dreck.reduce((q, v) => q + v, 0)
      const mat = new THREE.MeshStandardMaterial({ color: 0x55dcf5, emissive: 0x18b4ee, emissiveIntensity: 0.4, roughness: 0.12, metalness: 0.1 })
      mat.onBeforeCompile = (sh) => {
        sh.vertexShader = sh.vertexShader.replace('#include <common>', '#include <common>\nattribute float staub; varying float vSt; varying vec3 vOrt;').replace('#include <begin_vertex>', '#include <begin_vertex>\nvSt = staub; vOrt = position;')
        sh.fragmentShader = sh.fragmentShader.replace('#include <common>', '#include <common>\nvarying float vSt; varying vec3 vOrt; float korn(vec3 p){ return fract(sin(dot(floor(p * 46.0), vec3(12.98, 78.2, 37.7))) * 43758.5); }')
          .replace('#include <color_fragment>', '#include <color_fragment>\nfloat sD = clamp(vSt * (0.82 + 0.36 * korn(vOrt)), 0.0, 1.0); diffuseColor.rgb = mix(diffuseColor.rgb, vec3(0.20, 0.145, 0.09) * (0.75 + 0.5 * korn(vOrt * 1.7)), sD);')
          .replace('#include <roughnessmap_fragment>', '#include <roughnessmap_fragment>\nroughnessFactor = mix(roughnessFactor, 0.95, sD);').replace('#include <emissivemap_fragment>', '#include <emissivemap_fragment>\ntotalEmissiveRadiance *= 1.0 - 0.97 * sD;')
      }
      const stein = new THREE.Mesh(geo, mat), g = new THREE.Group(); g.add(stein); s.add(g); g.rotation.set(0.25, 0.4, 0)
      const schein = [1.3, 1.55, 1.8].map((q, i) => { const m = new THREE.Mesh(new THREE.SphereGeometry(q, 32, 20), new THREE.MeshBasicMaterial({ color: 0x2fc6ff, transparent: true, opacity: 0, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.BackSide })); m.userData.o = [0.16, 0.09, 0.045][i]; s.add(m); return m })
      const funken = Array.from({ length: 26 }, () => { const m = new THREE.Mesh(new THREE.OctahedronGeometry(0.03), new THREE.MeshBasicMaterial({ color: 0xe6fbff })); m.visible = false; s.add(m); return { m, t: 9, v: new THREE.Vector3() } }); let fn = 0
      const funke = (p: T.Vector3) => { const f = funken[fn++ % funken.length]; f.t = 0; f.m.position.copy(p); f.v.set(Math.random() - 0.5, Math.random() - 0.2, Math.random() - 0.2) }
      const groesse = () => { const w = host.clientWidth || 1, h = host.clientHeight || 1; r.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() }; groesse(); const ro = new ResizeObserver(groesse); ro.observe(host)
      let fertig = summe / start < 0.02; const zeige = () => setSauber(fertig ? 100 : Math.max(0, Math.min(99, Math.round((1 - summe / start) * 100)))); zeige()
      const ray = new THREE.Raycaster(), maus = new THREE.Vector2(), P = new THREE.Vector3()
      const wisch = (cx: number, cy: number): boolean => {
        const b = r.domElement.getBoundingClientRect(); maus.set(((cx - b.left) / b.width) * 2 - 1, 1 - ((cy - b.top) / b.height) * 2); ray.setFromCamera(maus, cam); const h = ray.intersectObject(stein)[0]; if (!h) return false
        stein.worldToLocal(P.copy(h.point)); const R = 0.34; let neu = 0
        for (let i = 0; i < n; i++) { if (dreck[i] <= 0) continue; const e = Math.hypot(pos[i * 3] - P.x, pos[i * 3 + 1] - P.y, pos[i * 3 + 2] - P.z); if (e < R) { const w = Math.min(dreck[i], 0.55 * (1 - e / R) + 0.05); dreck[i] -= w; neu += w } }
        if (neu > 0) { summe -= neu; da.needsUpdate = true; if (Math.random() < 0.35) funke(h.point); if (!fertig && summe / start < 0.03) { fertig = true; dreck.fill(0); summe = 0; try { localStorage.setItem(KEY, String(Date.now())) } catch { /* egal */ } for (let i = 0; i < 26; i++) funke(P.setFromSphericalCoords(1.3, Math.random() * 3.1, Math.random() * 6.3).clone()) } zeige() }
        return true
      }
      const f = new Map<number, { x: number; y: number; w: boolean }>(); let vx = 0, vy = 0.25, weite = 0
      const dreh = (dx: number, dy: number) => { const q = new THREE.Quaternion().setFromEuler(new THREE.Euler(dy, dx, 0)); g.quaternion.premultiply(q) }
      const zeigTuch = (e: PointerEvent, an: boolean) => { const t = tuch.current; if (!t) return; const b = host.getBoundingClientRect(); t.style.opacity = an ? '1' : '0'; t.style.transform = `translate(${e.clientX - b.left - 30}px,${e.clientY - b.top - 30}px) rotate(${(e.clientX + e.clientY) % 24 - 12}deg)` }
      const ab = (e: PointerEvent) => { r.domElement.setPointerCapture(e.pointerId); vx = vy = 0; const w = art.current && !f.size && wisch(e.clientX, e.clientY); f.set(e.pointerId, { x: e.clientX, y: e.clientY, w }); weite = 0; zeigTuch(e, w) }
      const zieh = (e: PointerEvent) => {
        const q = f.get(e.pointerId); if (!q) { if (e.pointerType === 'mouse') zeigTuch(e, art.current); return } const dx = e.clientX - q.x, dy = e.clientY - q.y
        if (f.size === 2) { q.x = e.clientX; q.y = e.clientY; const [m, o] = [...f.values()], d = Math.hypot(m.x - o.x, m.y - o.y); if (weite) zoom = Math.max(3, Math.min(8, (zoom * weite) / d)); weite = d; zeigTuch(e, false); return }
        if (q.w) { const k = Math.max(1, Math.ceil(Math.hypot(dx, dy) / 14)); for (let i = 1; i <= k; i++) wisch(q.x + (dx * i) / k, q.y + (dy * i) / k); zeigTuch(e, true) } else { vx = dy * 0.008; vy = dx * 0.008; dreh(vy, vx) } q.x = e.clientX; q.y = e.clientY
      }
      const hoch = (e: PointerEvent) => { f.delete(e.pointerId); weite = 0; if (e.pointerType !== 'mouse') zeigTuch(e, false) }, rad = (e: WheelEvent) => { e.preventDefault(); zoom = Math.max(3, Math.min(8, zoom * (1 + e.deltaY * 0.001))) }
      const c = r.domElement; c.addEventListener('pointerdown', ab); c.addEventListener('pointermove', zieh); c.addEventListener('pointerup', hoch); c.addEventListener('pointercancel', hoch); c.addEventListener('wheel', rad, { passive: false })
      let raf = 0, alt = performance.now()
      const bild = (t: number) => {
        raf = requestAnimationFrame(bild); const dt = Math.min(0.05, (t - alt) / 1000); alt = t; cam.position.z += (zoom - cam.position.z) * Math.min(1, dt * 8 + (cam.position.z ? 0 : 1))
        if (!f.size && !art.current) { dreh(vy * dt * 14 + 0.12 * dt, vx * dt * 14); vx *= Math.exp(-2.5 * dt); vy *= Math.exp(-2.5 * dt) }
        const k = Math.max(0, 1 - summe / start), puls = 1 + 0.12 * Math.max(0, Math.sin(t * 0.0044)); mat.emissiveIntensity = 0.4 * puls; for (const m of schein) (m.material as T.MeshBasicMaterial).opacity = (m.userData.o as number) * k * puls
        for (const q of funken) { q.t += dt; q.m.visible = q.t < 0.9; if (q.m.visible) { q.m.position.addScaledVector(q.v, dt * 1.6); q.m.scale.setScalar(1.6 * (1 - q.t / 0.9)); q.m.rotation.y += dt * 9 } }
        r.render(s, cam)
      }; raf = requestAnimationFrame(bild)
      weg = () => { cancelAnimationFrame(raf); ro.disconnect(); geo.dispose(); roh.dispose(); mat.dispose(); for (const m of [...schein, ...funken.map((q) => q.m)]) { m.geometry.dispose(); (m.material as T.Material).dispose() } r.dispose(); r.forceContextLoss(); c.remove() }
    }).catch(() => setFehler(true))
    return () => { aus = true; weg() }
  }, [])
  return createPortal(
    <div className="kern-schau" role="dialog" aria-modal="true" aria-label="Der Kern der Stadt">
      <header><div className="min-w-0 flex-1"><h2>Der Kern der Stadt</h2><p>{halter ? <>Die Kraft hat gerade <span translate="no">{halter}</span>.</> : 'Sicher im Bunker. Niemand hat seine Kraft.'}</p></div><button type="button" onClick={onClose}>Zurücklegen</button></header>
      <div ref={box} className="kern-buehne">{fehler && <p className="p-10 text-center">Das klappt auf diesem Gerät gerade nicht.</p>}<div ref={tuch} className="kern-tuch" aria-hidden /></div>
      <footer>
        <div className="kern-wahl" role="group" aria-label="Was möchtest du tun?"><button type="button" aria-pressed={!putzen} onClick={() => setPutzen(false)}>Drehen</button><button type="button" aria-pressed={putzen} onClick={() => setPutzen(true)}>Putzen</button></div>
        <p role="status">{sauber >= 100 ? 'Blitzblank! Der Kern strahlt wieder.' : putzen ? `Wisch über den Stein: ${sauber} % sauber. Daneben ziehen dreht ihn.` : `Zieh, um ihn zu drehen. ${sauber} % sauber.`}</p>
        <div className="kern-balken" aria-hidden><i style={{ width: `${sauber}%` }} /></div>
      </footer>
    </div>, document.body)
}
