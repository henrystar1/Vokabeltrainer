import type * as T from 'three'
import { isBicycle } from '../bicycles'
import { buildBicycle } from './bicycleMesh'
/** Fahrradträger am Heck des 200 Gold. Kennung `tr`: '' = keiner, '-' = leer, sonst „Art|Farbe“ des Rads darauf. */
export const TRAEGER_AUTOS: readonly string[] = ['zweigold', 'kristall']
export interface Rad { kind: string; color: string; /** eigenes Rad */ cid: string; top: number | null }
const KEY = 'vt-traeger'
export interface TStand { an: boolean; rad: Rad | null }
export const tLaden = (): Record<string, TStand> => { try { const q = JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, Partial<TStand>>, o: Record<string, TStand> = {}; for (const [k, v] of Object.entries(q ?? {})) if (v && typeof v === 'object') { const r = v.rad; o[k] = { an: !!v.an, rad: r && isBicycle(r.kind) && /^#[0-9a-f]{6}$/i.test(r.color) ? { kind: r.kind, color: r.color, cid: String(r.cid ?? ''), top: Number(r.top) || null } : null } } return o } catch { return {} } }
export const tSichern = (s: Record<string, TStand>): void => { try { localStorage.setItem(KEY, JSON.stringify(s)) } catch { /* privat */ } }
export const trText = (s: TStand | undefined): string => (!s?.an ? '' : s.rad ? `${s.rad.kind}|${s.rad.color}` : '-')
export const trLesen = (x: unknown): string => { if (x === '-') return '-'; if (typeof x !== 'string') return ''; const [k, c] = x.split('|'); return isBicycle(k) && /^#[0-9a-f]{6}$/i.test(c ?? '') ? x : '' }
/** Träger (und Rad) ans Auto bauen oder abnehmen; baut nur neu, wenn sich etwas ändert */
export function traegerAn(THREE: typeof T, auto: T.Object3D, tr: string): void {
  if ((auto.userData.tr ?? '') === tr) return
  auto.userData.tr = tr; const alt = auto.userData.trM as T.Group | undefined; if (alt) { alt.removeFromParent(); alt.traverse((o) => { const m = o as T.Mesh; if (m.isMesh) m.geometry.dispose() }) } auto.userData.trM = undefined; if (!tr) return
  const L = (auto.userData.len as number | undefined) ?? 4.7, g = new THREE.Group(), s = new THREE.MeshStandardMaterial({ color: 0x1b1d22, roughness: 0.4, metalness: 0.7 }), a = new THREE.MeshStandardMaterial({ color: 0xc9a13a, roughness: 0.3, metalness: 0.8 }), rot = new THREE.MeshBasicMaterial({ color: 0xff2a20, toneMapped: false }), z = -L / 2
  const box = (m: T.Material, w: number, h: number, t: number, x: number, y: number, zz: number) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m); q.position.set(x, y, zz); q.castShadow = true; g.add(q) }
  box(s, 0.12, 0.1, 0.75, 0, 0.36, z - 0.3); box(s, 1.7, 0.05, 0.07, 0, 0.4, z - 0.32); box(s, 1.7, 0.05, 0.07, 0, 0.4, z - 0.68)
  for (const x of [-0.62, 0.62]) box(a, 0.42, 0.035, 0.12, x, 0.445, z - 0.5) // Radschienen
  box(s, 0.06, 1.0, 0.06, 0.12, 0.9, z - 0.3); box(a, 0.5, 0.05, 0.05, -0.02, 1.38, z - 0.3); box(a, 0.05, 0.05, 0.24, -0.2, 1.18, z - 0.4); for (const x of [-0.78, 0.78]) box(rot, 0.16, 0.08, 0.02, x, 0.42, z - 0.73); box(new THREE.MeshStandardMaterial({ color: 0xf3f4f6 }), 0.5, 0.12, 0.02, 0, 0.36, z - 0.73)
  if (tr !== '-') { const [k, c] = tr.split('|'), r = buildBicycle(THREE, k, c); { const rd = r.userData.rider as T.Object3D | undefined; if (rd) rd.visible = false } r.rotation.y = Math.PI / 2; r.position.set(0, 0.46, z - 0.5); g.add(r) }
  auto.userData.trM = g; auto.add(g)
}
