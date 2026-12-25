import type * as T from 'three'
import { kindDims } from '../stats'
import { isBoat } from './lake'

/** Unterbodenlicht: eigene Farbe je Auto, auch „Regenbogen“. Wird mitgeschickt (`ug`), damit andere es sehen. */
export const GLOW_RAINBOW = 'bunt'
export const GLOWS = ['#22d3ee', '#3b82f6', '#a855f7', '#ec4899', '#ef4444', '#f97316', '#facc15', '#22c55e', '#ffffff'] as const
const KEY = 'vt-car-glow:'
export const validGlow = (v: unknown): v is string => typeof v === 'string' && (v === GLOW_RAINBOW || /^#[0-9a-f]{6}$/i.test(v))
export function getGlow(id: string): string { try { const v = localStorage.getItem(KEY + id); return validGlow(v) ? v : '' } catch { return '' } }
export function setGlow(id: string, v: string): void { try { if (v) localStorage.setItem(KEY + id, v); else localStorage.removeItem(KEY + id) } catch { /* egal */ } }
export const canGlow = (kind: string): boolean => !isBoat(kind) && !['tank', 'heli', 'ski', 'quad', 'armycar'].includes(kind)

let tex: T.CanvasTexture | null = null
/** Licht am Fahrzeug an-, um- oder ausschalten */
export function applyGlow(THREE: typeof T, g: T.Object3D, kind: string, v: string): void {
  const old = g.userData.under as T.Group | undefined
  if ((g.userData.underC ?? '') === v) return
  g.userData.underC = v
  if (old) { g.remove(old); g.userData.under = undefined }
  if (!v || !canGlow(kind)) return
  if (!tex) {
    const c = document.createElement('canvas'); c.width = 64; c.height = 128; const x = c.getContext('2d')
    if (x) { x.setTransform(1, 0, 0, 2, 0, 0); const q = x.createRadialGradient(32, 32, 8, 32, 32, 31); q.addColorStop(0, 'rgba(255,255,255,1)'); q.addColorStop(0.5, 'rgba(255,255,255,.62)'); q.addColorStop(1, 'rgba(255,255,255,0)'); x.fillStyle = q; x.fillRect(0, 0, 64, 64) }
    tex = new THREE.CanvasTexture(c)
  }
  const { wid: W, len: L } = kindDims(kind), o = new THREE.Group(), col = new THREE.Color(v === GLOW_RAINBOW ? '#ff0040' : v)
  const pool = new THREE.MeshBasicMaterial({ map: tex, color: col, transparent: true, opacity: 0.85, depthWrite: false, polygonOffset: true, polygonOffsetFactor: -5, polygonOffsetUnits: -5 }), tube = new THREE.MeshBasicMaterial({ color: col.clone().lerp(new THREE.Color('#ffffff'), 0.35) })
  const p = new THREE.Mesh(new THREE.PlaneGeometry(W * 2.1, L * 1.4).rotateX(-Math.PI / 2), pool); p.position.y = 0.07; p.renderOrder = 1; p.userData.noCast = true; o.add(p)
  for (const s of [-1, 1]) { const t = new THREE.Mesh(new THREE.BoxGeometry(0.035, 0.03, L * 0.5), tube); t.position.set(s * W * 0.46, 0.17, 0); t.userData.noCast = true; o.add(t) }
  if (v === GLOW_RAINBOW) o.userData.cycle = [pool, tube]
  g.add(o); g.userData.under = o
}
/** Regenbogen weiterdrehen */
export function tickGlow(g: T.Object3D, now: number): void {
  const m = (g.userData.under as T.Group | undefined)?.userData.cycle as T.MeshBasicMaterial[] | undefined
  if (m) { const h = (now / 5000) % 1; m[0].color.setHSL(h, 1, 0.55); m[1].color.setHSL(h, 1, 0.75) }
}
