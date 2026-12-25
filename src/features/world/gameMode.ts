import { useSyncExternalStore } from 'react'
import { usePanic } from '../panic/panic'
import { useLocks } from '../locks/LocksProvider'

/** Spielmodus: Auf diesem Gerät startet beim Öffnen der Website direkt die Stadt im Vollbild. Nur auf dem Gerät gespeichert. */
const KEY = 'vt-game-mode'
const listeners = new Set<() => void>()
const read = (): boolean => { try { return localStorage.getItem(KEY) === '1' } catch { return false } }
let on = read()
/** „Zur Website“ im Spiel: gilt, bis die Seite neu geladen wird */
let left = false
export function setGameMode(v: boolean): void { on = v; left = v; try { if (v) localStorage.setItem(KEY, '1'); else localStorage.removeItem(KEY) } catch { /* ohne Speicher gilt es nur für diese Sitzung */ } listeners.forEach((l) => l()) }
export const useGameMode = (): boolean => useSyncExternalStore((cb) => { listeners.add(cb); return () => { listeners.delete(cb) } }, () => on, () => false)
export const leaveGame = (): void => { left = true }
export const enterGame = (): void => { left = false }
/** Soll die Startseite gleich ins Spiel springen? Nicht im Panik-Modus und nicht, wenn der Admin das Auto-Spiel gesperrt hat. */
export function useStartsGame(): boolean {
  const mode = useGameMode(), panic = usePanic(), { locked } = useLocks()
  return mode && !left && !panic && !locked.has('cars')
}
