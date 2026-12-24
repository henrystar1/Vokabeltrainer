/** Wheelie: Leertaste oder Shift halten. Das Vorderrad steigt von selbst bis zum Kipppunkt und bleibt dort; mit Gas kippt es langsam weiter nach hinten, kurz loslassen oder S holt es zurück. Erst ganz hinten stürzt man. */
export interface Wheelie { /** Winkel (rad) und Drehtempo */ a: number; w: number; /** wie weit das Gas schon nach hinten gedrückt hat */ push: number; /** Dauer und Strecke des laufenden Wheelies */ t: number; m: number; pts: number; /** letzter gutgeschriebener Wheelie, Bestwert */ last: number; best: number; crashed: boolean }
export const BALANCE = 0.86, OVER = 1.36, COUNT_A = 0.26
export const newWheelie = (best = 0): Wheelie => ({ a: 0, w: 0, push: 0, t: 0, m: 0, pts: 0, last: 0, best, crashed: false })
export const wheelieMult = (t: number): number => Math.min(6, 1 + Math.floor(t / 4))
/** Vielspurige Mopeds steigen verschieden leicht */
export const LIFT: Record<string, number> = { crossbike: 1.2, sportbike: 1, hyperbike: 1.15, chopper: 0.85 }
export function stepWheelie(s: Wheelie, i: { pull: boolean; gas: boolean; brake: boolean; v: number; ok: boolean; lift?: number }, dt: number): Wheelie {
  const n = { ...s, crashed: false, last: 0 }, end = () => { n.last = Math.round(n.pts); n.best = Math.max(n.best, n.last); n.t = n.m = n.pts = 0 }
  if (!i.ok || (n.a <= 0 && !(i.pull && i.v > 3))) { if (n.pts > 0) end(); n.a = Math.max(0, n.a - dt * 4); n.w = 0; n.push = 0; return n }
  const k = i.lift ?? 1, sub = Math.max(1, Math.ceil(dt / 0.008)), h = dt / sub
  for (let q = 0; q < sub; q++) {
    // Ziel: gehalten → Kipppunkt, mit Gas wandert er langsam nach hinten (etwa 7 s bis zum Sturz); losgelassen → sanft nach unten
    if (i.pull && !i.brake) n.push = n.a > BALANCE - 0.12 ? n.push + (i.gas ? 0.075 : -0.12) * h : n.push; else n.push -= 0.55 * h
    n.push = Math.max(0, n.push)
    let f = i.pull && !i.brake ? 15 * k * (BALANCE + n.push - n.a) - 6.5 * n.w : (i.brake ? -8.5 : -2.6) - 2.2 * n.w
    if (i.v < 3) f -= (3 - i.v) * 5
    n.w += f * h; n.a += n.w * h
    if (n.a <= 0) { n.a = 0; n.w = 0; end(); return n }
    if (n.a > OVER) { n.crashed = true; n.push = 0; n.a = 0; n.w = 0; n.t = n.m = n.pts = 0; return n }
  }
  if (n.a > COUNT_A) { n.t += dt; n.m += i.v * dt; n.pts += i.v * dt * (0.6 + 0.9 * Math.min(1, n.a / BALANCE)) * wheelieMult(n.t) }
  return n
}
