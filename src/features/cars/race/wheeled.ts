/** Fahrphysik für Fahrzeuge außerhalb der Stadtstraßen (Rover auf den Planeten, Traktor auf dem Hof): Lenkwinkel, Gas, Bremse, Rückwärtsgang, Haftung und Federung – wie ein Auto, nur mit eigenen Werten. */
export interface Wheeled { x: number; z: number; y: number; h: number; v: number; /** Lenkeinschlag −1…1 */ steer: number; vy: number; /** Neigung aus Gelände und Gewicht */ pitch: number; roll: number; /** gefahrener Weg (Räder drehen) */ way: number }
export interface WheelSpec { top: number; rev: number; acc: number; brake: number; base: number; lock: number; len: number; wid: number; soft: number }
export const ROVER_SPEC: WheelSpec = { top: 25, rev: 7, acc: 7.5, brake: 13, base: 3.0, lock: 0.55, len: 3.9, wid: 3.3, soft: 1.3 }
export const TRACTOR_SPEC: WheelSpec = { top: 11, rev: 5, acc: 4.2, brake: 9, base: 2.6, lock: 0.7, len: 4.2, wid: 2.2, soft: 0.8 }
export const wheeledAt = (x: number, y: number, z: number, h: number): Wheeled => ({ x, y, z, h, v: 0, steer: 0, vy: 0, pitch: 0, roll: 0, way: 0 })
export interface WheelIn { gas: boolean; brake: boolean; /** −1 rechts … +1 links */ turn: number }
export interface WheelWorld { ground: (x: number, z: number, y: number) => number; push: (x: number, z: number, px: number, pz: number, y: number) => { nx: number; nz: number; depth: number } | null; g: number }

export function stepWheeled(c: Wheeled, i: WheelIn, s: WheelSpec, dt: number, w: WheelWorld): Wheeled {
  // Gas gibt weniger Schub, je näher am Höchsttempo; Bremse hält erst an und legt dann den Rückwärtsgang ein
  let v = c.v
  if (i.gas) v += (v < 0 ? s.brake : s.acc * (1 - Math.max(0, v) / s.top)) * dt
  if (i.brake) v = v > 0.2 ? Math.max(0, v - s.brake * dt) : Math.max(-s.rev, v - s.acc * 0.6 * dt)
  if (!i.gas && !i.brake) v -= Math.sign(v) * Math.min(Math.abs(v), (1.4 + Math.abs(v) * 0.12) * dt)
  // Lenkeinschlag baut sich auf und wird bei Tempo kleiner (sonst kippt der Wagen)
  const steer = c.steer + (Math.max(-1, Math.min(1, i.turn)) - c.steer) * Math.min(1, 5.5 * dt), lock = s.lock / (1 + (Math.abs(v) / s.top) * 1.9)
  const yaw = (v / s.base) * Math.tan(steer * lock), h = c.h + yaw * dt
  let x = c.x + Math.sin(h) * v * dt, z = c.z + Math.cos(h) * v * dt
  // Hindernisse: vier Ecken und Bug/Heck
  const fx = Math.sin(h), fz = Math.cos(h)
  for (let k = 0; k < 2; k++) {
    let bd = 0, nx = 0, nz = 0
    for (const [f, q] of [[1, 1], [1, -1], [-1, 1], [-1, -1], [1, 0], [-1, 0]]) { const ox = fx * f * s.len / 2 + fz * q * s.wid / 2, oz = fz * f * s.len / 2 - fx * q * s.wid / 2, p = w.push(x + ox, z + oz, c.x + ox, c.z + oz, c.y); if (p && p.depth > bd) { bd = p.depth; nx = p.nx; nz = p.nz } }
    if (bd <= 0) break
    x += nx * bd; z += nz * bd
    const into = -(fx * nx + fz * nz) * v; if (into > 0) v -= Math.sign(v) * Math.min(Math.abs(v), into * 0.9)
  }
  const g0 = w.ground(x, z, c.y), gy = Math.max(-1e6, g0)
  let vy = c.vy - w.g * dt, y = c.y + vy * dt
  if (y <= gy) { y = gy; vy = Math.max(0, Math.min(3, (gy - c.y) / Math.max(dt, 1e-3) * 0.25)) }
  const d = s.base / 2, sl = (w.ground(x + fx * d, z + fz * d, y + 1) - w.ground(x - fx * d, z - fz * d, y + 1)) / s.base, cr = (w.ground(x + fz * s.wid / 2, z - fx * s.wid / 2, y + 1) - w.ground(x - fz * s.wid / 2, z + fx * s.wid / 2, y + 1)) / s.wid
  const ok = (n: number) => (Number.isFinite(n) ? Math.max(-0.5, Math.min(0.5, n)) : 0)
  const tp = -Math.atan(ok(sl)) - ((v - c.v) / Math.max(dt, 1e-3)) * 0.004 * s.soft, tr = Math.atan(ok(cr)) + yaw * v * 0.0032 * s.soft
  return { x, y, z, h, v, steer, vy, pitch: c.pitch + (Math.max(-0.5, Math.min(0.5, tp)) - c.pitch) * Math.min(1, 6 * dt), roll: c.roll + (Math.max(-0.45, Math.min(0.45, tr)) - c.roll) * Math.min(1, 6 * dt), way: c.way + v * dt }
}
