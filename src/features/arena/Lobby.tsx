import { useEffect, useRef } from 'react'
import type * as T from 'three'
import type { Mode } from './arena'
import { snd } from './arenaSfx'

export interface LobbyLeute { id: string; name: string; bereit: boolean; spielt: boolean }
/** Plätze im Halbkreis: Mitte zuerst, dann abwechselnd links und rechts, hintere Reihe versetzt */
export function platz(i: number): { x: number; z: number; h: number } { const vorn = i < 5, n = vorn ? i : i - 5, s = n % 2 ? 1 : -1, k = Math.ceil(n / 2) * s, a = k * (vorn ? 0.36 : 0.26) + (vorn ? 0 : 0.13), r = vorn ? 4.6 : 6.4; return { x: Math.sin(a) * r, z: r - Math.cos(a) * r - (vorn ? 0 : 1.9), h: -a * 0.55 } }
interface Fig { m: T.Group; name: T.Sprite; t: number; weg: number; i: number; id: string; ring: T.Mesh }

/** Wartebereich in 3D: Alle, die in der Umkleide sind, stehen zusammen auf der Bühne. Neue kommen von oben herein. */
export default function Lobby({ mode, leute }: { mode: Mode; leute: LobbyLeute[] }) {
  const cv = useRef<HTMLCanvasElement>(null), box = useRef<HTMLDivElement>(null), list = useRef(leute); list.current = leute
  useEffect(() => {
    let tot = false, raf = 0, stop = () => {}
    void Promise.all([import('three'), import('../cars/race/walkerMesh')]).then(([THREE, W]) => {
      const c = cv.current, b = box.current; if (tot || !c || !b) return
      let gl: T.WebGLRenderer; try { gl = new THREE.WebGLRenderer({ canvas: c, antialias: true }) } catch { return }
      const laser = mode === 'lasertag', scene = new THREE.Scene(), cam = new THREE.PerspectiveCamera(34, 2, 0.1, 80); scene.background = new THREE.Color(laser ? 0x0b0718 : 0x2b1a12); scene.fog = new THREE.Fog(scene.background as T.Color, 14, 34); gl.toneMapping = THREE.ACESFilmicToneMapping; gl.toneMappingExposure = laser ? 2.1 : 1.35; gl.shadowMap.enabled = true; gl.shadowMap.type = THREE.PCFSoftShadowMap
      scene.add(new THREE.HemisphereLight(laser ? 0x9c92ff : 0xfff0dc, 0x3a3050, laser ? 1.7 : 1.9)); const key = new THREE.SpotLight(laser ? 0xd8ccff : 0xfff2dd, 420, 40, 0.7, 0.6); key.position.set(4, 11, 9); key.castShadow = true; key.shadow.mapSize.set(1024, 1024); scene.add(key, key.target); const f1 = new THREE.PointLight(laser ? 0x22d3ee : 0xfb923c, 60, 26), f2 = new THREE.PointLight(laser ? 0xe879f9 : 0x60a5fa, 60, 26); f1.position.set(-8, 4, -3); f2.position.set(8, 4, -3); scene.add(f1, f2)
      const std = (color: number, roughness: number, metalness = 0, e = 0) => new THREE.MeshStandardMaterial({ color, roughness, metalness, emissive: e, emissiveIntensity: e ? 1.6 : 0 }), add = (g: T.BufferGeometry, m: T.Material, x: number, y: number, z: number) => { const q = new THREE.Mesh(g, m); q.position.set(x, y, z); q.receiveShadow = true; scene.add(q); return q }
      add(new THREE.CylinderGeometry(8.4, 8.7, 0.5, 64), std(laser ? 0x17122b : 0x5a4636, 0.55, 0.2), 0, -0.25, 0.6); add(new THREE.TorusGeometry(8.45, 0.06, 8, 96).rotateX(Math.PI / 2), std(0x111111, 0.4, 0, laser ? 0x22d3ee : 0xfb923c), 0, 0, 0.6); add(new THREE.PlaneGeometry(80, 60).rotateX(-Math.PI / 2), std(laser ? 0x0d0a19 : 0x3a2a1f, 0.9), 0, -0.5, 0)
      // Rückwand mit Paneelen, davor Spinde
      for (let i = -6; i <= 6; i++) { const m = add(new THREE.BoxGeometry(2.3, 6, 0.4), std(laser ? 0x1c1636 : i % 2 ? 0x6d4c35 : 0x7a573d, 0.7), i * 2.4, 2.4, -7.4 - Math.abs(i) * -0.12); m.rotation.y = -i * 0.05; if (i % 3 === 0) add(new THREE.BoxGeometry(0.09, 5, 0.1), std(0x111111, 0.4, 0, i % 2 ? (laser ? 0xe879f9 : 0x60a5fa) : laser ? 0x22d3ee : 0xfb923c), i * 2.4 + 1.2, 2.4, -7) }
      const schild = (t: string, w: number, farbe: string) => { const q = document.createElement('canvas'); q.width = 512; q.height = 96; const g = q.getContext('2d')!; g.font = 'bold 54px system-ui, sans-serif'; g.textAlign = 'center'; g.textBaseline = 'middle'; const l = Math.min(500, g.measureText(t).width + 50); g.fillStyle = 'rgba(5,8,18,.72)'; g.beginPath(); g.roundRect(256 - l / 2, 8, l, 80, 40); g.fill(); g.fillStyle = farbe; g.fillText(t, 256, 50, 460); const tx = new THREE.CanvasTexture(q); tx.colorSpace = THREE.SRGBColorSpace; const s = new THREE.Sprite(new THREE.SpriteMaterial({ map: tx, depthTest: false })); s.scale.set(w, w * 0.1875, 1); return s }
      const figs = new Map<string, Fig>(), ringG = new THREE.RingGeometry(0.5, 0.6, 40).rotateX(-Math.PI / 2), strahl = new THREE.Mesh(new THREE.CylinderGeometry(0.55, 0.55, 9, 24, 1, true), new THREE.MeshBasicMaterial({ color: laser ? 0x67e8f9 : 0xffd9a8, transparent: true, opacity: 0, side: THREE.DoubleSide, depthWrite: false, blending: THREE.AdditiveBlending })); strahl.position.y = 4.5; scene.add(strahl)
      const frei = () => { for (let i = 0; i < 14; i++) if (![...figs.values()].some((f) => f.i === i)) return i; return 0 }; let strahlT = 9, erst = true
      const sync = () => {
        const l = list.current.slice(0, 12), ids = new Set(l.map((q) => q.id))
        for (const q of l) { let f = figs.get(q.id); if (!f) { let n = 0; for (const x of q.id) n = (n * 31 + x.charCodeAt(0)) % 997; const m = W.makeWalkerModel(THREE, ['#0ea5e9', '#f97316', '#22c55e', '#a855f7', '#ef4444', '#eab308'][n % 6], '#1f2937', 'zivil', n); m.traverse((o) => { if ((o as T.Mesh).isMesh) o.castShadow = true }); const i = figs.size === 0 ? 0 : frei(), p = platz(i), name = schild(q.name, 1.9, '#ffffff'); name.position.y = 2.12; m.add(name); m.position.set(p.x, 0, p.z); const ring = new THREE.Mesh(ringG, new THREE.MeshBasicMaterial({ color: 0xffffff, transparent: true, opacity: 0.5 })); ring.position.set(p.x, 0.02, p.z); scene.add(m, ring); f = { m, name, t: erst ? 2 : 0, weg: 0, i, id: q.id, ring }; figs.set(q.id, f); if (!erst) { strahlT = 0; strahl.position.x = p.x; strahl.position.z = p.z; snd('start') } } (f.ring.material as T.MeshBasicMaterial).color.set(q.spielt ? 0x94a3b8 : q.bereit ? 0x4ade80 : 0xffffff); f.weg = 0 }
        for (const [id, f] of figs) if (!ids.has(id)) f.weg ||= 0.001
        erst = false
      }
      const fit = () => { const r = b.getBoundingClientRect(); if (!r.width) return; gl.setPixelRatio(Math.min(2, devicePixelRatio || 1)); gl.setSize(r.width, r.height, false); cam.aspect = r.width / r.height; cam.updateProjectionMatrix() }; fit(); const ro = new ResizeObserver(fit); ro.observe(b)
      let last = 0, sy = 9; const ruhe = matchMedia('(prefers-reduced-motion: reduce)').matches
      const loop = (now: number) => {
        raf = requestAnimationFrame(loop); const dt = Math.min(0.05, last ? (now - last) / 1000 : 0.016); last = now; if ((sy += dt) > 0.4) { sy = 0; sync() } const t = now / 1000
        for (const [id, f] of [...figs]) {
          f.t += dt; const p = platz(f.i), fall = Math.max(0, 1 - f.t / 0.55), u = f.m.userData as Record<string, T.Group>; if (f.weg) { f.weg += dt; if (f.weg > 0.5) { scene.remove(f.m, f.ring); figs.delete(id); continue } }
          W.poseWalker(f.m, 0, 0, 0, fall > 0.05); f.m.position.set(p.x, fall * fall * 7 + (f.weg ? f.weg * f.weg * 30 : 0), p.z); f.m.rotation.y = p.h + (ruhe ? 0 : Math.sin(t * 0.5 + f.i) * 0.08); f.m.children[0].position.y += Math.sin(t * 1.7 + f.i * 2) * 0.006
          // winkt nach der Ankunft, danach lockere Haltung
          if (u.armR) { const w = f.t > 0.6 && f.t < 3; if (w) { u.armR.rotation.z = -2.5 + Math.sin(f.t * 11) * 0.25; u.armR.rotation.x = 0 } else { u.armR.rotation.z = -0.12; u.armL.rotation.z = 0.12; u.armL.rotation.x = Math.sin(t * 1.1 + f.i) * 0.05 } }
        }
        strahlT += dt; (strahl.material as T.MeshBasicMaterial).opacity = Math.max(0, 0.55 * (1 - strahlT / 0.9)); const a = ruhe ? 0 : Math.sin(t * 0.16) * 0.22, D = 6 + Math.max(0, figs.size - 3) * 0.5 + Math.max(0, 1.5 - cam.aspect) * 4; cam.position.set(Math.sin(a) * D, 2.1, Math.cos(a) * D); cam.lookAt(0, 1.05, 0); gl.render(scene, cam)
      }
      raf = requestAnimationFrame(loop); stop = () => { cancelAnimationFrame(raf); ro.disconnect(); scene.traverse((o) => { const m = o as T.Mesh; m.geometry?.dispose?.(); const q = m.material as T.Material | T.Material[] | undefined; for (const k of Array.isArray(q) ? q : q ? [q] : []) { (k as T.MeshBasicMaterial).map?.dispose(); k.dispose() } }); gl.dispose() }
    }).catch(() => undefined)
    return () => { tot = true; stop() }
  }, [mode])
  return <div ref={box} className="relative h-[17rem] overflow-hidden rounded-3xl bg-black sm:h-[22rem]" role="img" aria-label={`Wartebereich: ${leute.map((l) => l.name).join(', ')}`}><canvas ref={cv} className="absolute inset-0 h-full w-full" /></div>
}
