/** Autopilot des Privatjets/Raumschiffs: automatisch landen (auf dem nächsten Boden) oder zu einem Planeten/zur Erde/zum eigenen Dach fliegen. Reine Rechnung: liefert nur die „Tasten“ für stepIron. */
export interface AutoTarget { id: string; name: string; x: number; y: number; z: number }
export type Auto = { t: 'land' } | { t: 'goto'; to: AutoTarget }
export interface AutoCmd { fwd: boolean; left: boolean; right: boolean; up: boolean; down: boolean }
export interface AutoResult { cmd: AutoCmd; done: boolean }

/** Reiseflughöhe über der Stadt (höher als alle Häuser) */
export const AUTO_CRUISE = 170
/** Ab dieser Entfernung zum Ziel (waagerecht) beginnt der Sinkflug / die Landung */
export const AUTO_ARRIVE = 15
const norm = (a: number): number => { while (a > Math.PI) a -= Math.PI * 2; while (a < -Math.PI) a += Math.PI * 2; return a }

/** Ein Schritt. p: Position und Blickrichtung (h = 0 zeigt nach +z), groundY: Höhe des Bodens/Dachs unter dem Flugzeug. */
export function autoStep(a: Auto, p: { x: number; y: number; z: number; h: number }, groundY: number): AutoResult {
  const cmd: AutoCmd = { fwd: false, left: false, right: false, up: false, down: false }
  if (a.t === 'land') {
    if (p.y <= groundY + 0.4) return { cmd, done: true }
    cmd.down = true
    return { cmd, done: false }
  }
  const to = a.to
  const dx = to.x - p.x, dz = to.z - p.z, d = Math.hypot(dx, dz)
  if (d <= AUTO_ARRIVE) {
    // über dem Ziel: senkrecht aufsetzen
    const floor = Math.max(to.y, groundY)
    if (p.y <= floor + 0.6) return { cmd, done: true }
    cmd.down = true
    return { cmd, done: false }
  }
  const dh = norm(Math.atan2(dx, dz) - p.h)
  if (dh > 0.04) cmd.left = true
  else if (dh < -0.04) cmd.right = true
  // Flughöhe: weit weg Reiseflughöhe (bzw. Ziel-Höhe im All), nah am Ziel direkt darüber
  const alt = d > 120 ? Math.max(AUTO_CRUISE, to.y + 30) : to.y + 25
  if (p.y < alt - 4) cmd.up = true
  else if (p.y > alt + 4) cmd.down = true
  // erst auf sichere Höhe steigen (Häuser!), dann vorwärts; Kurs muss ungefähr stimmen
  cmd.fwd = Math.abs(dh) < 0.5 && p.y >= Math.min(alt, AUTO_CRUISE) - 8
  return { cmd, done: false }
}
