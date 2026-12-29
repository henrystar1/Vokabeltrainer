import type * as T from 'three'
import { insSchiff, vomSchiff, type Lage } from './meer'
/** Bewaffnete Wachen auf einem fahrenden Schiff: laufen in Schiffskoordinaten auf den Spieler zu und schießen. Benutzt vom Frachterraub. */
export interface Wache { m: T.Group; s: number; f: number; y: number; h: number; hp: number; tot: number; cd: number; ph: number }
export interface WachenDeps { root: T.Object3D; figur: () => T.Group; pose: (m: T.Group, ph: number, sp: number) => void; ich: () => { x: number; y: number; z: number; ok: boolean }; spur: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => void; hurt: (n: number) => void }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a))
export function makeWachen(d: WachenDeps) {
  const l: Wache[] = []
  const neu = (s: number, f: number, y: number, cd = 1.5) => { const m = d.figur(); m.userData.neu = true; d.root.add(m); l.push({ m, s, f, y, h: 0, hp: 100, tot: 0, cd: cd + Math.random(), ph: 0 }) }
  const weg = () => { for (const w of l) d.root.remove(w.m); l.length = 0 }
  const tick = (dt: number, q: Lage) => {
    const p = d.ich(), z = insSchiff(q, p.x, p.z)
    for (const w of [...l]) {
      const P = vomSchiff(q, w.s, w.f); w.m.position.set(P.x, w.y, P.z)
      if (w.tot > 0) { w.tot += dt; w.m.rotation.set(-Math.min(1.5, w.tot * 4), w.h + q.h, 0, 'YXZ'); w.m.position.y = w.y + 0.12; if (w.tot > 9) { d.root.remove(w.m); l.splice(l.indexOf(w), 1) } continue }
      const ds = z.s - w.s, df = z.f - w.f, e = Math.hypot(ds, df), gleich = Math.abs(p.y - w.y) < 1.6 && p.ok, soll = Math.atan2(ds, df)
      let sp = 0; if (gleich && e < 45) { w.h += wrap(soll - w.h) * Math.min(1, dt * 8); if (e > 6.5) { sp = 3.2; let vs = Math.sin(soll), vf = Math.cos(soll); for (const o of l) if (o !== w && !o.tot && Math.hypot(o.s - w.s, o.f - w.f) < 1.5) { vs += (w.s - o.s) * 0.7; vf += (w.f - o.f) * 0.7 } w.s += vs * sp * dt; w.f += vf * sp * dt } }
      w.ph += dt * sp * 2.4; w.m.rotation.set(0, w.h + q.h, 0); d.pose(w.m, w.ph, sp)
      w.cd -= dt; if (gleich && e < 26 && w.cd <= 0) { w.cd = 0.85 + Math.random() * 0.7; const hit = Math.random() < 0.55 - e * 0.012, b = hit ? 0.2 : 1.6; d.spur(P.x, w.y + 1.4, P.z, p.x + (Math.random() - 0.5) * b, p.y + 1.1 + (Math.random() - 0.5) * b * 0.4, p.z + (Math.random() - 0.5) * b); if (hit) d.hurt(8) }
    }
  }
  return { neu, weg, tick, wach: () => l.filter((w) => !w.tot).length, liste: () => l, ziele: () => l.filter((w) => !w.tot).map((w) => ({ x: w.m.position.x, y: w.y + 1, z: w.m.position.z, r: 0.75, hit: () => { w.hp -= 34; if (w.hp <= 0) w.tot = 0.01 } })) }
}
