/** Tastatur: gedrückt halten (Gas, Lenken …) und einmal drücken (Aktion, Kamera …). Gehaltene Tasten werden sicher losgelassen – auch wenn das Fenster den Fokus verliert. */
export interface KeyBinds {
  /** Gehaltene Funktion zur Taste (abhängig davon, was man gerade steuert); null = keine */
  hold: (key: string) => string | null
  set: (fn: string, on: boolean) => void
  /** Einmal drücken; true = verbraucht */
  tap: (key: string) => boolean
}
const typing = (t: EventTarget | null): boolean => { const e = t as HTMLElement | null; return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName ?? '') || !!e.isContentEditable) }
export function bindKeys(win: Window, b: KeyBinds): () => void {
  const held = new Map<string, string>()
  const free = (key: string) => { const f = held.get(key); if (f === undefined) return; held.delete(key); if (![...held.values()].includes(f)) b.set(f, false) }
  const id = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key)
  const down = (e: KeyboardEvent) => {
    if (typing(e.target) || e.ctrlKey || e.metaKey || e.altKey) return
    const key = id(e), f = b.hold(key)
    if (f) { if (!held.has(key)) { held.set(key, f); b.set(f, true) } e.preventDefault(); return }
    // Halten löst eine Aktion nur einmal aus (sonst steigt man mit X sofort wieder ein)
    if (!e.repeat && b.tap(key)) e.preventDefault()
  }
  const up = (e: KeyboardEvent) => free(id(e))
  const clear = () => { for (const k of [...held.keys()]) free(k) }
  const vis = () => { if (win.document.hidden) clear() }
  win.addEventListener('keydown', down); win.addEventListener('keyup', up); win.addEventListener('blur', clear); win.document.addEventListener('visibilitychange', vis)
  return () => { clear(); win.removeEventListener('keydown', down); win.removeEventListener('keyup', up); win.removeEventListener('blur', clear); win.document.removeEventListener('visibilitychange', vis) }
}
