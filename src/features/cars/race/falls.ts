import type * as T from 'three'

/** Umfallen wie ein Mensch: Knie geben nach, der Körper kippt um die Füße (erst langsam, dann schnell), schlägt auf, federt kurz und bleibt schlaff liegen.
 *  Die Richtung kommt vom Treffer: Wer von vorn getroffen wird, fällt nach hinten. */
interface Fall { m: T.Object3D; x: number; y: number; z: number; h: number; /** Kipprichtung in Weltkoordinaten */ a: number; k: number; v: number; t: number; art: number; push: number; vx: number; vz: number; laut: boolean }
const list = new Map<T.Object3D, Fall>()
const G = 11
/** `dx, dz` = Schubrichtung des Treffers (vom Schützen weg), `kraft` 0–3 (Explosion schleudert) */
export function fallen(m: T.Object3D, at: { x: number; y: number; z: number; h: number }, dx: number, dz: number, kraft = 1): void {
  const l = Math.hypot(dx, dz), a = l > 0.01 ? Math.atan2(dx, dz) : at.h + Math.PI, n = l || 1
  list.set(m, { m, ...at, a: a + (Math.random() - 0.5) * 0.7, k: 0.04, v: 0.35 + kraft * 0.7, t: 0, art: Math.floor(Math.random() * 3), push: kraft, vx: (dx / n) * kraft * 1.5, vz: (dz / n) * kraft * 1.5, laut: false })
}
export const faellt = (m: T.Object3D): boolean => list.has(m)
/** Winkel und Schwung eines Schritts: aufrecht (0) bis flach (π/2) */
export function kipp(k: number, v: number, dt: number): { k: number; v: number } { v += Math.sin(Math.max(0.12, k)) * G * dt; k += v * dt; const E = Math.PI / 2; if (k >= E) { k = E; v = v > 1.6 ? -v * 0.16 : 0 } return { k, v } }
export function aufstehen(m: T.Object3D): void { list.delete(m); m.rotation.set(0, m.rotation.y, 0); m.rotation.order = 'XYZ' }

export function tickFalls(dt: number, boden: (x: number, z: number, y: number) => number, plumps: (x: number, z: number) => void): void {
  for (const f of [...list.values()]) {
    const { m } = f; if (!m.parent) { list.delete(m); continue }
    if (f.t > 3) continue
    f.t += dt; const s = kipp(f.k, f.v, dt); f.k = s.k; f.v = s.v; if (f.k > 1.45 && !f.laut) { f.laut = true; plumps(f.x, f.z) }
    const br = Math.exp(-dt * (f.k > 1.4 ? 5 : 1.2)); f.vx *= br; f.vz *= br; f.x += f.vx * dt; f.z += f.vz * dt; const g = boden(f.x, f.z, f.y); f.y += (g - f.y) * Math.min(1, dt * 14)
    const p = Math.min(1, f.t / 0.3), knick = Math.sin(Math.min(1, f.k / 1.2) * Math.PI) * 0.3, rel = f.a - f.h, vor = Math.cos(rel), seit = Math.sin(rel), W = f.k / (Math.PI / 2)
    // Kippen um die waagerechte Achse quer zur Fallrichtung; flach liegt der Körper 14 cm über dem Boden
    m.rotation.order = 'YXZ'; m.rotation.y = f.h; m.rotation.x = f.k * vor; m.rotation.z = -f.k * seit; if (Math.abs(seit) > 0.75) m.rotation.x *= 0.6
    m.position.set(f.x, f.y + 0.15 * W * W - knick * (1 - W), f.z)
    const u = m.userData as Record<string, T.Object3D | undefined>, set = (o: T.Object3D | undefined, x: number, z?: number) => { if (!o) return; o.rotation.x += (x - o.rotation.x) * Math.min(1, dt * 9 * p + 0.02); if (z !== undefined) o.rotation.z += (z - o.rotation.z) * Math.min(1, dt * 9 * p + 0.02) }
    const auf = W > 0.92, A = f.art; set(u.legL, auf ? [0.12, -0.55, 0.05][A] : -0.45 - knick, auf ? 0.12 : 0.04); set(u.legR, auf ? [-0.1, 0.1, -0.7][A] : 0.25 - knick, auf ? -0.16 : -0.04); set(u.kneeL, auf ? [0.2, 1.1, 0.1][A] : 0.5 + knick * 2.6); set(u.kneeR, auf ? [0.12, 0.25, 1.25][A] : 0.35 + knick * 2.6)
    set(u.armL, auf ? [-0.4, -2.5, 0.3][A] : vor > 0 ? -1.5 : 0.9, auf ? [1.15, 0.35, 0.7][A] : 0.6); set(u.armR, auf ? [-0.2, 0.2, -2.2][A] : vor > 0 ? -1.3 : 0.7, auf ? [-0.9, -1.1, -0.4][A] : -0.7); set(u.elbowL, auf ? -0.35 : -0.9); set(u.elbowR, auf ? -0.6 : -0.7)
    const c = m.children[0]; if (c) { c.rotation.x *= 1 - Math.min(1, dt * 6); c.position.y *= 1 - Math.min(1, dt * 6) }
  }
}
