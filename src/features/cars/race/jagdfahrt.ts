import { streetRoute } from './route'
import type { Hindernis } from './verkehr'

/** Fahrweise der Polizei auf der Straße (Update 235): einem Weg über die Straßen folgen, auf der rechten Spur, Kurven rechtzeitig anbremsen und an Autos vorbeiziehen. Ohne three. */
export interface Wegmerk { weg?: Array<[number, number]>; wegAt?: number; zx?: number; zz?: number; /** aktuelle Spur (m rechts der Mitte) */ spur?: number; spurAt?: number; /** geschätztes Tempo des Verfolgten */ tv?: number; tx?: number; tz?: number }
type P2 = [number, number]
/** Weg um `o` nach rechts versetzen; Ecken sind die Schnittpunkte der versetzten Geraden */
export function versetzt(l: readonly (readonly [number, number])[], o: number): P2[] {
  const n = l.length; if (n < 2) return l.map((q) => [q[0], q[1]])
  const r = (i: number): P2 => { const dx = l[i + 1][0] - l[i][0], dz = l[i + 1][1] - l[i][1], d = Math.hypot(dx, dz) || 1; return [-dz / d, dx / d] } // rechts der Fahrtrichtung (Norden = +z, rechts = −x)
  return l.map((q, i): P2 => {
    const a = r(Math.max(0, i - 1)), b = r(Math.min(n - 2, i)), k = 1 + a[0] * b[0] + a[1] * b[1]
    return k < 0.4 ? [q[0] + b[0] * o, q[1] + b[1] * o] : [q[0] + ((a[0] + b[0]) / k) * o, q[1] + ((a[1] + b[1]) / k) * o]
  })
}
export interface Lenkziel { x: number; z: number; /** höchstes sinnvolles Tempo */ v: number }
export function jagdweg(car: { x: number; z: number; h: number; v: number }, tgt: { x: number; z: number }, mem: Wegmerk, dt: number, P: number, K: number, spur: number, hind: readonly Hindernis[] = [], ich?: object): Lenkziel | null {
  mem.wegAt = (mem.wegAt ?? 0) - dt
  if (!mem.weg || mem.wegAt <= 0 || Math.hypot(tgt.x - (mem.zx ?? 0), tgt.z - (mem.zz ?? 0)) > 14) {
    // Start ein Stück voraus: Wer schnell fährt, plant keine Kehrtwende auf der Stelle
    const vor = Math.min(26, Math.max(0, car.v) * 0.75); mem.weg = streetRoute(car.x + Math.sin(car.h) * vor, car.z + Math.cos(car.h) * vor, tgt.x, tgt.z, P, K).map(([x, z]): P2 => [x, z]); mem.wegAt = 0.6; mem.zx = tgt.x; mem.zz = tgt.z
    if (mem.weg.length > 2 && Math.hypot(mem.weg[1][0] - mem.weg[0][0], mem.weg[1][1] - mem.weg[0][1]) < 16) mem.weg.shift() // das kurze Stück zur Straßenmitte
    if (vor > 1) { const [a, b] = mem.weg, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1; if ((Math.sin(car.h) * dx + Math.cos(car.h) * dz) / L > 0.7) mem.weg[0] = [a[0] - (dx / L) * (vor + 12), a[1] - (dz / L) * (vor + 12)] }
  }
  if (mem.weg.length < 3 && Math.hypot(tgt.x - car.x, tgt.z - car.z) > 60 && Math.min(Math.abs(tgt.x - car.x), Math.abs(tgt.z - car.z)) > 14) return null // kein Weg über die Straßen (z. B. am See)
  mem.spurAt = (mem.spurAt ?? 0) - dt; mem.spur ??= spur
  if (mem.spurAt <= 0) {
    // Spur wählen: rechts bleiben, vor langsameren Autos rechtzeitig ausscheren
    mem.spurAt = 0.2; const s = Math.sin(car.h), c = Math.cos(car.h), weit = 14 + car.v * 1.7, frei = (o: number): number => { let m = weit; for (const q of hind) { if (q.o === ich) continue; const dx = q.x - car.x, dz = q.z - car.z, a = dx * s + dz * c; if (a < 1 || a > weit) continue; const r = -dx * c + dz * s, vq = q.v * Math.cos(q.h - car.h); if (vq > car.v - 1.5 && vq > 5) continue; if (Math.abs(r - (o - jetzt)) < q.wid / 2 + 1.5) m = Math.min(m, a) } return m }
    const [a, b] = mem.weg, dx = b[0] - a[0], dz = b[1] - a[1], L = Math.hypot(dx, dz) || 1, jetzt = (-(car.x - a[0]) * dz + (car.z - a[1]) * dx) / L
    let best = spur, bw = -1e9; for (const o of [spur, 3.4, 7.4, 0, -3.4]) { const w = Math.min(frei(o), weit) - Math.abs(o - spur) * 1.2 - Math.abs(o - mem.spur) * 0.8 - (o < -1 ? 6 : 0); if (w > bw) { bw = w; best = o } }
    if (Math.cos(Math.atan2(dx, dz) - car.h) < 0.85) best = spur; mem.spur += Math.max(-1.6, Math.min(1.6, best - mem.spur))
  }
  const w = versetzt(mem.weg, mem.spur); w[w.length - 1] = [tgt.x, tgt.z]
  // nächster Punkt auf dem Weg, dann Vorausschau
  let bi = 0, bt = 0, bd = 1e9; for (let i = 0; i + 1 < Math.min(w.length, 4); i++) { const dx = w[i + 1][0] - w[i][0], dz = w[i + 1][1] - w[i][1], q = dx * dx + dz * dz || 1, t = Math.max(0, Math.min(1, ((car.x - w[i][0]) * dx + (car.z - w[i][1]) * dz) / q)), d = Math.hypot(w[i][0] + dx * t - car.x, w[i][1] + dz * t - car.z); if (d < bd - 0.5) { bd = d; bi = i; bt = t } }
  let rest = 6.5 + Math.max(0, car.v) * 0.42, x = w[w.length - 1][0], z = w[w.length - 1][1], weg = 0, v = 60, da = false
  for (let i = bi; i + 1 < w.length; i++) {
    const dx = w[i + 1][0] - w[i][0], dz = w[i + 1][1] - w[i][1], L = Math.hypot(dx, dz) || 1e-6, a = i === bi ? bt * L : 0, len = L - a
    if (!da && rest <= len) { x = w[i][0] + (dx / L) * (a + rest); z = w[i][1] + (dz / L) * (a + rest); da = true } rest -= len; weg += len
    if (i + 2 < w.length) { const ex = w[i + 2][0] - w[i + 1][0], ez = w[i + 2][1] - w[i + 1][1], M = Math.hypot(ex, ez) || 1e-6, k = Math.acos(Math.max(-1, Math.min(1, (dx * ex + dz * ez) / (L * M)))); if (k > 0.25 && M > 3) { const vk = k > 2.4 ? 5 : 24 - 8.2 * k; v = Math.min(v, Math.sqrt(vk * vk + 2 * 12 * Math.max(0, weg - 8))) } }
    if (weg > 260 && da) break
  }
  return { x, z, v }
}
