/** Wetter: gemeinsame Uhr (UTC-Sekunden) für alle Spieler. Alle 20 Minuten beginnt eine neue Wetterlage: Schnee (bleibt danach noch eine Weile liegen und taut dann ab), Regen, Gewitter, Nebel oder klar. */
export const WEATHER_EPOCH = 1200
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const rnd = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
export type Lage = 'schnee' | 'regen' | 'gewitter' | 'nebel' | 'klar'
export interface Weather { /** 0–1: wie dick der Schnee liegt */ cover: number; /** 0–1: wie stark es gerade schneit */ snowing: number; /** 0–1: Regen, der gerade fällt */ regen: number; /** 0–1: Gewitter (Blitze) */ gewitter: number; /** 0–1: Nebel */ nebel: number; /** 0–1: nasse Straßen (trocknen nach dem Regen langsam) */ nass: number; /** 0–1: graue Wolkendecke */ grau: number }
export const lageIn = (e: number): Lage => { const r = rnd(e); return r < 0.35 ? 'schnee' : r < 0.58 ? 'regen' : r < 0.7 ? 'gewitter' : r < 0.8 ? 'nebel' : 'klar' }
export function weatherAt(sec: number): Weather {
  const e = Math.floor(sec / WEATHER_EPOCH), t = sec - e * WEATHER_EPOCH
  const w: Weather = { cover: 0, snowing: 0, regen: 0, gewitter: 0, nebel: 0, nass: 0, grau: 0 }
  // Schneedecke und Nässe der vorigen Lage können in diese hineinreichen
  for (const k of [e - 1, e]) {
    const L = lageIn(k), tt = sec - k * WEATHER_EPOCH, start = 60, fall = 420
    if (L === 'schnee') {
      const melt = start + fall + 480
      w.cover = Math.max(w.cover, smooth(start, start + 100, tt) * (1 - smooth(melt, melt + 300, tt)))
      if (k === e) { w.snowing = smooth(start, start + 20, t) * (1 - smooth(start + fall - 30, start + fall, t)); w.grau = Math.max(w.grau, 0.6 * smooth(0, 60, t) * (1 - smooth(start + fall, start + fall + 90, t))) }
    } else if (k === e && L === 'nebel') { w.nebel = smooth(40, 160, t) * (1 - smooth(560, 700, t)); w.grau = Math.max(w.grau, 0.7 * w.nebel) }
    else if (L === 'regen' || L === 'gewitter') {
      const ende = L === 'gewitter' ? 560 : 480, stark = L === 'gewitter' ? 1 : 0.7
      w.nass = Math.max(w.nass, smooth(start, start + 70, tt) * (1 - smooth(ende + 60, ende + 420, tt)))
      if (k === e) { w.regen = stark * smooth(start, start + 45, t) * (1 - smooth(ende - 60, ende, t)); w.grau = Math.max(w.grau, (L === 'gewitter' ? 1 : 0.85) * smooth(0, 60, t) * (1 - smooth(ende, ende + 120, t))); if (L === 'gewitter') w.gewitter = smooth(110, 130, t) * (1 - smooth(ende - 80, ende - 60, t)) }
    }
  }
  return w
}
/** Blitze fallen für alle zur selben Zeit an derselben Stelle: ein Takt von 9 s, in gut der Hälfte davon einer */
export interface Blitz { /** Nummer (merkt, ob es schon gedonnert hat) */ nr: number; /** Sekunden seit dem Einschlag */ alt: number; /** Richtung und Entfernung vom Betrachter */ a: number; d: number }
export function blitzAt(sec: number): Blitz | null {
  if (weatherAt(sec).gewitter < 0.5) return null
  const n = Math.floor(sec / 9), t = sec - n * 9; if (rnd(n + 0.37) > 0.6) return null
  const t0 = rnd(n + 0.71) * 5; return t < t0 ? null : { nr: n, alt: t - t0, a: rnd(n + 0.13) * Math.PI * 2, d: 260 + rnd(n + 0.91) * 900 }
}
/** Haftung auf der Straße */
export const haftung = (w: Pick<Weather, 'nass' | 'cover'>): number => 1 - Math.max(w.nass * 0.2, w.cover * 0.3)
