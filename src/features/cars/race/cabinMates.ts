import type * as T from 'three'
import type { Place } from './cabinSpec'
import { sitOn } from './jack'
import { poseWalker } from './walkerMesh'

/** Wer sitzt wo? Der Fahrer auf Platz 0, die Mitfahrer nach Kennung sortiert: so sehen alle dieselbe Aufteilung, ohne eigene Nachricht. */
export function seating(driver: string, riders: readonly string[], /** gewünschte Plätze; steht der Besitzer mit drin, sitzt er dort und nicht am Steuer */ wunsch: ReadonlyMap<string, number> = new Map()): Array<{ id: string; seat: number }> {
  const w0 = wunsch.get(driver) ?? 0, belegt = new Set([w0]), out = [{ id: driver, seat: w0 }], rest: string[] = []
  for (const id of [...new Set(riders)].filter((r) => r !== driver).sort()) { const w = wunsch.get(id) ?? 0; if (w > 0 && !belegt.has(w)) { belegt.add(w); out.push({ id, seat: w }) } else rest.push(id) }
  let i = 1; for (const id of rest) { while (belegt.has(i)) i++; belegt.add(i); out.push({ id, seat: i }) }
  return out
}
export interface Mates { /** Rückgabe: mein Platz. `me` sieht sich selbst nicht, `skip` = kniet gerade an der Hecktür */ tick: (list: ReadonlyArray<{ id: string; seat: number }>, places: readonly Place[], me: string, steer: number, sec: number, skip?: ReadonlySet<string>) => number; clear: () => void }
/** Mitfahrer als sitzende Figuren im Innenraum */
export function makeMates(root: T.Object3D, figure: (id: string) => { key: string; make: () => T.Group }): Mates {
  const on = new Map<string, { key: string; m: T.Group }>()
  const drop = (id: string) => { const q = on.get(id); if (q) { root.remove(q.m); on.delete(id) } }
  return {
    tick(list, places, me, steer, sec, skip) {
      for (const id of [...on.keys()]) if (id === me || skip?.has(id) || !list.some((q) => q.id === id && q.seat < places.length)) drop(id)
      let mine = 0
      for (const { id, seat } of list) {
        if (id === me) { mine = Math.min(seat, places.length - 1); continue }
        const c = places[seat]; if (!c || skip?.has(id)) continue
        const f = figure(id); let q = on.get(id); if (q && q.key !== f.key) { drop(id); q = undefined }
        if (!q) { const m = f.make(); m.traverse((o) => { o.frustumCulled = false; o.castShadow = false }); m.scale.setScalar(0.86); root.add(m); on.set(id, (q = { key: f.key, m })) }
        const m = q.m, u = m.userData as Record<string, T.Group | undefined>; m.rotation.y = Math.PI + c.h; poseWalker(m, 0, 0, 0, false); m.position.set(c.x, 0, c.z); sitOn(m, c.y)
        // Fahrer: Hände ans Lenkrad. Alle lehnen sich leicht in die Kurve und schauen sich ab und zu um.
        if (seat === 0) for (const s of ['L', 'R']) { const a = u[`arm${s}`], e = u[`elbow${s}`]; if (a) a.rotation.x = -0.95 + (s === 'L' ? 1 : -1) * steer * 0.12; if (e) e.rotation.x = -0.5 }
        const inner = m.children[0]; if (Math.abs(c.h) < 0.5) inner.rotation.z = steer * 0.05
        inner.rotation.y = seat === 0 ? -steer * 0.12 : Math.max(-0.7, Math.min(0.7, Math.sin(sec * 0.45 + seat * 2.1) * 1.3)) * 0.35
      }
      return mine
    },
    clear() { for (const id of [...on.keys()]) drop(id) },
  }
}
