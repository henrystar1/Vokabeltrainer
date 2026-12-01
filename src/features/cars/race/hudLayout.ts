/** Verschiebbare Bedienelemente (Position in Prozent der Spielfläche, linke obere Ecke), gespeichert pro Gerät. */
export interface HudPos { x: number; y: number }
export type HudLayout = Record<string, HudPos>
export const HUD_KEY = 'vt-hud-layout'
export interface HudKV { getItem(k: string): string | null; setItem(k: string, v: string): void; removeItem(k: string): void }

/** Position so begrenzen, dass das ganze Element sichtbar bleibt (w/h = Größe in Prozent). */
export function clampPos(x: number, y: number, w: number, h: number): HudPos {
  const mx = Math.max(0, 100 - w), my = Math.max(0, 100 - h)
  return { x: Math.min(mx, Math.max(0, x)), y: Math.min(my, Math.max(0, y)) }
}
export function loadLayout(kv: HudKV | null): HudLayout {
  try {
    const v = JSON.parse(kv?.getItem(HUD_KEY) ?? '{}') as HudLayout, out: HudLayout = {}
    for (const [k, p] of Object.entries(v ?? {})) if (p && Number.isFinite(p.x) && Number.isFinite(p.y)) out[k] = { x: Math.min(100, Math.max(0, p.x)), y: Math.min(100, Math.max(0, p.y)) }
    return out
  } catch { return {} }
}
export function saveLayout(kv: HudKV | null, l: HudLayout): void {
  try { if (!kv) return; if (Object.keys(l).length) kv.setItem(HUD_KEY, JSON.stringify(l)); else kv.removeItem(HUD_KEY) } catch { /* ignorieren */ }
}
