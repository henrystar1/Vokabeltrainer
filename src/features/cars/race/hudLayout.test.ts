import { describe, expect, it } from 'vitest'
import { clampPos, HUD_KEY, loadLayout, saveLayout, type HudKV } from './hudLayout'
const mem = (): HudKV & { m: Map<string, string> } => { const m = new Map<string, string>(); return { m, getItem: (k) => m.get(k) ?? null, setItem: (k, v) => { m.set(k, v) }, removeItem: (k) => { m.delete(k) } } }
describe('hudLayout', () => {
  it('begrenzt auf die Spielfläche', () => {
    expect(clampPos(-5, 120, 20, 10)).toEqual({ x: 0, y: 90 })
    expect(clampPos(95, 50, 20, 10)).toEqual({ x: 80, y: 50 })
  })
  it('speichert, lädt und ignoriert Müll', () => {
    const kv = mem()
    saveLayout(kv, { poi: { x: 70, y: 40 } })
    expect(loadLayout(kv)).toEqual({ poi: { x: 70, y: 40 } })
    kv.m.set(HUD_KEY, '{"a":{"x":"q","y":1},"b":{"x":500,"y":-3}}')
    expect(loadLayout(kv)).toEqual({ b: { x: 100, y: 0 } })
    saveLayout(kv, {}); expect(kv.m.has(HUD_KEY)).toBe(false)
    kv.m.set(HUD_KEY, 'kaputt'); expect(loadLayout(kv)).toEqual({})
    expect(loadLayout(null)).toEqual({})
  })
})
