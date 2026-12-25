import type * as T from 'three'
import { sitOn } from './jack'
import { poseWalker } from './walkerMesh'

/** Sitzplätze im Innenraum (cockpitMesh.ts): 0 Fahrer, 1 daneben, dann die Rückbank. x nach rechts, z nach hinten, Kopf des Fahrers im Ursprung. */
export const CABIN: ReadonlyArray<{ x: number; z: number }> = [{ x: 0, z: 0.06 }, { x: 0.76, z: 0.06 }, { x: 0.76, z: 0.98 }, { x: 0, z: 0.98 }, { x: 0.38, z: 1 }]
/** Wer sitzt wo? Der Fahrer vorn links, die Mitfahrer nach Kennung sortiert: so sehen alle dieselbe Aufteilung, ohne eigene Nachricht. */
export function seating(driver: string, riders: readonly string[]): Array<{ id: string; seat: number }> {
  return [{ id: driver, seat: 0 }, ...[...new Set(riders)].filter((r) => r !== driver).sort().map((id, i) => ({ id, seat: i + 1 }))].filter((q) => q.seat < CABIN.length)
}
export interface Mates { /** `me` sieht sich selbst nicht; Rückgabe: mein Platz */ tick: (list: ReadonlyArray<{ id: string; seat: number }>, me: string, steer: number, sec: number) => number; clear: () => void }
/** Mitfahrer als sitzende Figuren im Innenraum */
export function makeMates(root: T.Object3D, figure: (id: string) => { key: string; make: () => T.Group }): Mates {
  const on = new Map<string, { key: string; m: T.Group }>()
  const drop = (id: string) => { const q = on.get(id); if (q) { root.remove(q.m); on.delete(id) } }
  return {
    tick(list, me, steer, sec) {
      for (const id of [...on.keys()]) if (id === me || !list.some((q) => q.id === id)) drop(id)
      let mine = 0
      for (const { id, seat } of list) {
        if (id === me) { mine = seat; continue }
        const f = figure(id); let q = on.get(id); if (q && q.key !== f.key) { drop(id); q = undefined }
        if (!q) { const m = f.make(); m.traverse((o) => { o.frustumCulled = false; o.castShadow = false }); m.scale.setScalar(0.86); m.rotation.y = Math.PI; root.add(m); on.set(id, (q = { key: f.key, m })) }
        const m = q.m, c = CABIN[seat], u = m.userData as Record<string, T.Group | undefined>; poseWalker(m, 0, 0, 0, false); m.position.set(c.x, 0, c.z); sitOn(m, -0.66)
        // Fahrer: Hände ans Lenkrad. Alle lehnen sich leicht in die Kurve und schauen sich ab und zu um.
        if (seat === 0) for (const s of ['L', 'R']) { const a = u[`arm${s}`], e = u[`elbow${s}`]; if (a) a.rotation.x = -0.95 + (s === 'L' ? 1 : -1) * steer * 0.12; if (e) e.rotation.x = -0.5 }
        const inner = m.children[0]; inner.rotation.z = steer * 0.05; inner.rotation.y = seat === 0 ? -steer * 0.12 : Math.max(-0.7, Math.min(0.7, Math.sin(sec * 0.45 + seat * 2.1) * 1.3)) * 0.35
      }
      return mine
    },
    clear() { for (const id of [...on.keys()]) drop(id) },
  }
}
