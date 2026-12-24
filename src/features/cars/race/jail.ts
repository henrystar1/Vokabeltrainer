import type * as T from 'three'
import type { Cell } from './poi'
import { Batch, setShadow } from './gfx/meshKit'
type THREE = typeof T

/** Gefängnis: Strafzeit absitzen oder heimlich das Schloss knacken, wenn der Wärter nicht hinschaut. */
export interface Jail { cell: number; left: number; pick: number; /** Zeit im Takt des Wärters */ t: number; last: number }
export const GUARD = { every: 7.5, look: 2.6, warn: 1.1 }
export const jailTime = (stars: number): number => Math.min(50, 20 + stars * 5)
export const newJail = (cell: number, stars: number): Jail => ({ cell, left: jailTime(stars), pick: 0, t: 0, last: -9 })
/** 'weg' = sicher, 'kommt' = Schritte zu hören, 'schaut' = nichts anfassen */
export function guardState(t: number): 'weg' | 'kommt' | 'schaut' { const k = t % GUARD.every, a = GUARD.every - GUARD.look; return k >= a ? 'schaut' : k >= a - GUARD.warn ? 'kommt' : 'weg' }
export function tickJail(j: Jail, dt: number): { j: Jail; free: boolean } { const n = { ...j, left: j.left - dt, t: j.t + dt }; return { j: n, free: n.left <= 0 } }
/** Einmal am Schloss drehen */
export function pickLock(j: Jail): { j: Jail; ev: 'ok' | 'erwischt' | 'offen' | 'warten' } {
  if (j.t - j.last < 0.35) return { j, ev: 'warten' }
  if (guardState(j.t) === 'schaut') return { j: { ...j, pick: 0, left: j.left + 5, last: j.t }, ev: 'erwischt' }
  const pick = Math.min(1, j.pick + 0.09)
  return { j: { ...j, pick, last: j.t }, ev: pick >= 1 ? 'offen' : 'ok' }
}

/** Gitterstäbe vor den Zellen mit Schiebetüren (Weltkoordinaten). `open(i, k)` schiebt die Tür der Zelle i auf (k 0–1). */
export function buildCellBars(THREE: THREE, cells: readonly Cell[]): { group: T.Group; open: (i: number, k: number) => void } {
  const group = new THREE.Group(), steel = new THREE.MeshStandardMaterial({ color: 0x5b636b, roughness: 0.4, metalness: 0.75 }), doors: T.Group[] = []
  const bars = (b: Batch, L: number) => { for (let u = 0.08; u < L; u += 0.17) b.cyl(steel, 0.022, 0.022, 2.6, u, 1.3, 0, 8); for (const y of [0.06, 1.25, 2.56]) b.box(steel, L, 0.07, 0.05, L / 2, y, 0) }
  for (const c of cells) {
    const dx = c.b.x - c.a.x, dz = c.b.z - c.a.z, L = Math.hypot(dx, dz), g = new THREE.Group(); g.position.set(c.a.x, 0.06, c.a.z); g.rotation.y = Math.atan2(-dz / L, dx / L)
    for (const [f, t] of [[0, c.d0], [c.d1, L]]) { const p = new THREE.Group(), b = new Batch(THREE); bars(b, t - f); b.build(p); p.position.x = f; g.add(p) }
    const d = new THREE.Group(), b = new Batch(THREE); bars(b, c.d1 - c.d0); b.box(steel, 0.16, 0.24, 0.12, c.d1 - c.d0 - 0.12, 1.1, 0); b.build(d); d.position.set(c.d0, 0, 0.09); d.userData.x0 = c.d0; g.add(d); doors.push(d); group.add(g)
  }
  setShadow(group)
  return { group, open: (i, k) => { const d = doors[i]; if (d) d.position.x = (d.userData.x0 as number) - k * (cells[i].d1 - cells[i].d0) * 0.94 } }
}
