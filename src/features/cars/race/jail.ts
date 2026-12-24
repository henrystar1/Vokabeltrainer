import type * as T from 'three'
import type { Cell } from './poi'
import { Batch, setShadow } from './gfx/meshKit'
import { inZone, newNeedle, type Needle } from './timing'
type THREE = typeof T

/** Gefängnis: Strafzeit absitzen oder ausbrechen. Das Schloss hat Stifte, die man im richtigen Moment setzt, solange der Wärter nicht hinschaut. Ein Dietrich aus der Fabrik macht es leichter. */
export interface Jail { cell: number; left: number; /** gesetzte Stifte, wie viele es sind, Dietrich im Schloss */ pins: number; need: number; tool: boolean; needle: Needle; /** Zeit im Takt des Wärters */ t: number; last: number; /** so oft erwischt */ caught: number }
export const GUARD = { every: 9, look: 2.2, warn: 1.2 }
/** Nach dem Ausbruch merkt es der Wärter erst nach dieser Zeit (s) – war man leise, dauert es länger */
export const HEAD_START = { quiet: 16, loud: 8 }
export const jailTime = (stars: number): number => Math.min(90, 40 + stars * 10)
const pinNeedle = (pins: number, tool: boolean, rnd?: number): Needle => newNeedle(tool ? 0.3 : 0.2, (tool ? 0.65 : 0.8) + pins * 0.12, rnd)
export const newJail = (cell: number, stars: number, tool = false, rnd?: number): Jail => ({ cell, left: jailTime(stars), pins: 0, need: tool ? 2 : 3, tool, needle: pinNeedle(0, tool, rnd), t: 0, last: -9, caught: 0 })
/** 'weg' = sicher, 'kommt' = Schritte zu hören, 'schaut' = nichts anfassen */
export function guardState(t: number): 'weg' | 'kommt' | 'schaut' { const k = t % GUARD.every, a = GUARD.every - GUARD.look; return k >= a ? 'schaut' : k >= a - GUARD.warn ? 'kommt' : 'weg' }
export function tickJail(j: Jail, dt: number): { j: Jail; free: boolean } { const n = { ...j, left: j.left - dt, t: j.t + dt, needle: { ...j.needle, t: j.needle.t + dt } }; return { j: n, free: n.left <= 0 } }
/** Einen Stift setzen. Daneben: der Zeiger springt um. Schaut der Wärter hin: ein Stift fällt zurück und die Strafe wird länger. */
export function pickLock(j: Jail, rnd?: number): { j: Jail; ev: 'ok' | 'daneben' | 'erwischt' | 'offen' | 'warten' } {
  if (j.t - j.last < 0.3) return { j, ev: 'warten' }
  const n = { ...j, last: j.t }
  if (guardState(j.t) === 'schaut') { n.pins = Math.max(0, j.pins - 1); n.left += 5; n.caught++; n.needle = pinNeedle(n.pins, j.tool, rnd); return { j: n, ev: 'erwischt' } }
  if (!inZone(j.needle)) { n.needle = pinNeedle(j.pins, j.tool, rnd); return { j: n, ev: 'daneben' } }
  n.pins++; n.needle = pinNeedle(n.pins, j.tool, rnd)
  return { j: n, ev: n.pins >= n.need ? 'offen' : 'ok' }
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
