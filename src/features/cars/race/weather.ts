/** Wetter: gemeinsame Uhr (UTC-Sekunden) für alle Spieler. Alle 20 Minuten gibt es mit etwa 35 % Wahrscheinlichkeit eine Schneephase; der Schnee bleibt danach noch eine Weile liegen und taut dann ab. */
export const WEATHER_EPOCH = 1200
const smooth = (a: number, b: number, x: number): number => { const t = Math.max(0, Math.min(1, (x - a) / (b - a))); return t * t * (3 - 2 * t) }
const rnd = (n: number): number => { const s = Math.sin(n * 127.1 + 311.7) * 43758.5453; return s - Math.floor(s) }
export interface Weather { /** 0–1: wie dick der Schnee liegt */ cover: number; /** 0–1: wie stark es gerade schneit */ snowing: number }
export function weatherAt(sec: number): Weather {
  const e = Math.floor(sec / WEATHER_EPOCH), t = sec - e * WEATHER_EPOCH
  let cover = 0, snowing = 0
  // die Schneedecke der vorigen Phase kann in diese Phase hineinreichen
  for (const k of [e - 1, e]) {
    if (rnd(k) >= 0.35) continue
    const tt = sec - k * WEATHER_EPOCH, start = 60, fall = 420, melt = start + fall + 480
    cover = Math.max(cover, smooth(start, start + 100, tt) * (1 - smooth(melt, melt + 300, tt)))
    if (k === e) snowing = smooth(start, start + 20, t) * (1 - smooth(start + fall - 30, start + fall, t))
  }
  return { cover, snowing }
}
