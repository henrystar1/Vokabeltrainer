import { useSyncExternalStore } from 'react'
import type { Person } from '../gamechat/store'

/** Leute aus der Anmeldeliste des Kanals: jeder einmal (auch mit zwei Fenstern), ohne mich, Namen gesäubert. `a: 0` = will nicht angerufen werden */
export function leuteAus(state: Record<string, unknown>, me: string, /** Admin: auch die mit „Anrufe aus“ */ alle = false): Person[] {
  const l: Person[] = []
  for (const [id, m] of Object.entries(state)) { if (!id || id === me || id.length > 80 || !Array.isArray(m) || !m.length) continue; const aus = m.every((q) => (q as { a?: unknown }).a === 0); if (aus && !alle) continue; const n = (m[m.length - 1] as { n?: unknown }).n; l.push({ id, name: (typeof n === 'string' ? n.replace(/\s+/g, ' ').trim().slice(0, 24) : '') || 'Spieler', ...(aus ? { aus } : {}) }) }
  return l.sort((a, b) => a.name.localeCompare(b.name))
}

/** Wer ist gerade in der 3D-Stadt? (`s: 1` in der Anmeldung; bei mehreren Fenstern reicht eines) */
export function stadtAus(state: Record<string, unknown>): string[] { return Object.entries(state).flatMap(([id, m]) => (id && Array.isArray(m) && m.some((q) => (q as { s?: unknown } | null)?.s === 1) ? [id] : [])).sort() }
let stadt: readonly string[] = []; const stadtSubs = new Set<() => void>()
export function setStadtLeute(l: readonly string[]): void { if (l.join() === stadt.join()) return; stadt = l; for (const f of [...stadtSubs]) f() }
/** Kennungen aller, die gerade in der Stadt sind (für „Wer ist da?“) */
export const useStadtLeute = (): readonly string[] => useSyncExternalStore((f) => { stadtSubs.add(f); return () => { stadtSubs.delete(f) } }, () => stadt, () => stadt)

const KEY = 'vt-erreichbar', subs = new Set<() => void>()
const lies = (): boolean => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } }
export function setErreichbar(on: boolean): void { try { localStorage.setItem(KEY, on ? '1' : '0') } catch { /* egal */ } for (const f of [...subs]) f() }
/** Darf man mich gerade anrufen? (auf diesem Gerät gemerkt) */
export const useErreichbar = (): boolean => useSyncExternalStore((f) => { subs.add(f); return () => { subs.delete(f) } }, lies, () => true)

let melder: (() => void) | null = null
export const setMelder = (f: (() => void) | null): void => { melder = f }
/** Dem Admin sofort Bescheid geben, dass ein Absturzbericht da ist. Der Inhalt geht nicht durch den Kanal, den holt er sich aus der Datenbank. */
export const absturzMelden = (): void => melder?.()

let ctx: AudioContext | null = null
/** Kurze Töne außerhalb der Stadt */
export function klingel(k: 'msg' | 'ring' | 'end', /** Wichtigkeit: ab 2 lauter und länger */ w = 0): void {
  try {
    ctx ??= new AudioContext(); void ctx.resume(); const c = ctx, t0 = c.currentTime + 0.02
    const ton = (f: number, t: number, d: number, v: number) => { const o = c.createOscillator(), g = c.createGain(); o.type = 'sine'; o.frequency.value = f; g.gain.setValueAtTime(0.0001, t0 + t); g.gain.exponentialRampToValueAtTime(v, t0 + t + 0.02); g.gain.exponentialRampToValueAtTime(0.0001, t0 + t + d); o.connect(g).connect(c.destination); o.start(t0 + t); o.stop(t0 + t + d + 0.05) }
    if (k === 'ring' && w >= 2) for (const s of [0, 0.7, 1.4]) { ton(784, s, 0.2, 0.3); ton(1047, s + 0.16, 0.2, 0.3); ton(1319, s + 0.32, 0.3, 0.3) } else if (k === 'ring') for (const s of [0, 0.55]) { ton(784, s, 0.22, 0.16); ton(988, s + 0.14, 0.3, 0.16) } else if (k === 'msg') ton(880, 0, 0.18, 0.1); else { ton(520, 0, 0.16, 0.1); ton(390, 0.14, 0.24, 0.1) }
  } catch { /* ohne Ton */ }
}
