import type * as T from 'three'
import { finger, rumpf } from './menschMesh'
/** Gehen, Joggen, Rennen und Stehen für die Figuren mit Skelett. In der Standphase bleibt der Fuß am Boden stehen und rollt ab, in der Schwungphase zieht das Knie durch.
 *  Becken und Schultern drehen gegeneinander, der Kopf bleibt ruhig, in Kurven legt sich der Körper hinein. */
const kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v)), mix = (a: number, b: number, t: number) => a + (b - a) * t, glatt = (x: number) => { x = kl(x); return x * x * (3 - 2 * x) }
/** Doppelschritte je Sekunde */
export const takt = (sp: number): number => (sp < 0.15 ? 0 : 0.62 + sp * 0.17)
export interface Fuss { /** Weg nach vorn (m) */ s: number; /** Höhe (m) */ h: number; /** Spitze hoch + */ neig: number; zeh: number; steht: boolean }
/** Lage eines Fußes: `c` = Stelle im Doppelschritt (0–1), `half` = halbe Schrittlänge */
export function fuss(c: number, sp: number, half: number): Fuss {
  const run = glatt((sp - 1.9) / 2.2), duty = mix(mix(0.62, 0.42, glatt(sp / 2.6)), 0.3, run)
  if (c < duty) { const k = c / duty, off = glatt((k - 0.62) / 0.38), auf = glatt(k / 0.16); return { s: mix(half, -half, k), h: off * mix(0.075, 0.105, run) + (1 - auf) * 0.012, neig: mix(0.3 * (1 - run * 0.6), 0, auf) - off * mix(0.62, 0.85, run), zeh: off * mix(0.55, 0.7, run), steht: true } }
  const k = (c - duty) / (1 - duty), e = glatt(k)
  return { s: mix(-half, half, mix(k, e, 0.75)) + Math.sin(Math.PI * k) * 0.05, h: mix(mix(0.075, 0.105, run), 0.012, k) + Math.max(0, Math.sin(Math.PI * Math.min(1, k * 1.12) ** 0.8)) * mix(0.07, 0.3, run), neig: mix(-mix(0.62, 0.85, run) - Math.sin(Math.PI * Math.min(1, k * 1.6)) * 0.55 * run, 0.3 * (1 - run * 0.6), glatt(k * 1.15)), zeh: (1 - glatt(k * 3)) * 0.5, steht: false }
}
/** Hüfte und Knie, damit der Knöchel `vor` Meter vorn und `tief` Meter unter der Hüfte ist */
export function bein(vor: number, tief: number, l1: number, l2: number): { hue: number; knie: number } {
  const d = Math.min(l1 + l2 - 0.0015, Math.max(Math.abs(l1 - l2) + 0.02, Math.hypot(vor, tief))), knie = Math.PI - Math.acos(kl((l1 * l1 + l2 * l2 - d * d) / (2 * l1 * l2), -1, 1))
  return { hue: Math.atan2(vor, tief) + Math.acos(kl((l1 * l1 + d * d - l2 * l2) / (2 * l1 * d), -1, 1)), knie }
}
interface Stand { ph: number; z: number; sp: number; t: number; yaw: number; kurve: number; aus: number }
export function gang(m: T.Group, ph: number, sp0: number, ruhe: number): void {
  const u = m.userData as Record<string, unknown> & { masse: Record<string, number>; legL: T.Group; legR: T.Group; kneeL: T.Group; kneeR: T.Group; fussL: T.Group; fussR: T.Group; zehL: T.Object3D; zehR: T.Object3D; armL: T.Group; armR: T.Group; elbowL: T.Group; elbowR: T.Group }, now = performance.now() / 1000
  const g = (u.gang as Stand | undefined) ?? ((u.gang = { ph, z: Math.random(), sp: sp0, t: now, yaw: m.rotation.y, kurve: 0, aus: Math.random() * 9 }) as Stand), dt = Math.min(0.06, Math.max(0, now - g.t)); g.t = now
  const laeuft = Math.abs(ph - g.ph) > 1e-5; g.ph = ph; g.sp += ((laeuft || ph === 0 ? sp0 : 0) - g.sp) * Math.min(1, dt * 9 + (dt === 0 ? 0.2 : 0)); const sp = g.sp, w = glatt(sp / 0.7) * (1 - ruhe), run = glatt((sp - 1.9) / 2.2); if (laeuft) g.z = (g.z + dt * takt(sp)) % 1
  let dy = m.rotation.y - g.yaw; g.yaw = m.rotation.y; dy = Math.atan2(Math.sin(dy), Math.cos(dy)); if (dt > 0) g.kurve += (kl((dy / dt) * sp * 0.012, -0.24, 0.24) - g.kurve) * Math.min(1, dt * 7)
  const { l1, l2 } = u.masse, L = l1 + l2, a = g.z * Math.PI * 2, t = now + g.aus, atem = Math.sin(t * 1.55), wieg = Math.sin(t * 0.55), still = 1 - w, duty = mix(mix(0.62, 0.42, glatt(sp / 2.6)), 0.3, run), half = Math.min(L * 0.6, (0.5 * sp * duty) / Math.max(0.3, takt(sp)))
  // Becken: auf und ab, zum Standbein geneigt, mit dem Schwungbein gedreht
  const senk = w * mix(0.02, 0.055, run) + still * 0.006, wipp = w * mix(0.018, 0.036, run) * -Math.cos(a * 2 + mix(0.2, 0.9, run)), duckH = kl((u.duckK as number | undefined) ?? 0, 0, 1) * L * 0.43, hoch = wipp - senk - duckH, seit = still * wieg * 0.014 + w * (1 - run) * Math.cos(a) * -0.014, dreh = -w * Math.sin(a) * mix(0.09, 0.14, run), kipp = w * Math.cos(a) * 0.045, vor = w * mix(0.035, 0.17, run)
  const dk = duckH / (L * 0.43); rumpf(m, vor * 0.55 + dk * 0.35, dreh, kipp - g.kurve * 0.5 + still * wieg * 0.012, vor + still * atem * 0.008 + dk * 0.3, -dreh * 1.25, -kipp * 0.7 - g.kurve - still * wieg * 0.012, seit, hoch)
  for (const [s, o, sd] of [['L', 0, 1], ['R', 0.5, -1]] as const) {
    const f = fuss((g.z + o) % 1, sp, half), leg = u[`leg${s}`], knee = u[`knee${s}`], fu = u[`fuss${s}`], stand = L - 0.004 + hoch, b = bein(w * f.s + still * (sd * 0.012) + dk * still * sd * 0.2, stand - w * f.h, l1, l2)
    leg.rotation.set(-b.hue, sd * mix(0.13, 0.04, w), sd * (still * 0.035 - w * run * 0.03) - seit * 0.9); knee.rotation.x = b.knie; fu.rotation.x = b.hue - b.knie - w * f.neig; fu.rotation.z = -leg.rotation.z; u[`zeh${s}`].rotation.x = -w * f.zeh
    // Arme gegengleich, beim Laufen angewinkelt und dicht am Körper
    const sw = Math.sin(a + o * Math.PI * 2 + Math.PI + 0.25 + Math.PI / 2) * w, arm = u[`arm${s}`], el = u[`elbow${s}`]
    arm.rotation.x = -(sw * mix(0.42, 0.72, run) + mix(0.02, -0.16, run) * w + still * atem * 0.012); arm.rotation.y = -sd * run * w * 0.25; arm.rotation.z = sd * mix(mix(0.085, 0.1, w), 0.17, run * w); el.rotation.x = -mix(0.24 + Math.max(0, sw) * 0.35, 1.5 + sw * 0.28, run * w); el.rotation.z = 0; finger(m, s, mix(0.42, 0.85, run * w))
  }
}
