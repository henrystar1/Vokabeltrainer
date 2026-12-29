/** Tastatur: gedrückt halten (Gas, Lenken …) und einmal drücken (Aktion, Kamera …). Gehaltene Tasten werden sicher losgelassen – auch wenn das Fenster den Fokus verliert. */
export interface KeyBinds {
  /** Gehaltene Funktion zur Taste (abhängig davon, was man gerade steuert); null = keine */
  hold: (key: string) => string | null
  set: (fn: string, on: boolean) => void
  /** Einmal drücken; true = verbraucht */
  tap: (key: string) => boolean
  /** Strg: ducken. Kurz tippen schaltet um, länger halten duckt nur so lange */
  strg?: { darf: () => boolean; an: () => boolean; set: (an: boolean) => void }
}
const typing = (t: EventTarget | null): boolean => { const e = t as HTMLElement | null; return !!e && (/^(INPUT|TEXTAREA|SELECT)$/.test(e.tagName ?? '') || !!e.isContentEditable) }
export function bindKeys(win: Window, b: KeyBinds): () => void {
  const held = new Map<string, string>()
  const free = (key: string) => { const f = held.get(key); if (f === undefined) return; held.delete(key); if (![...held.values()].includes(f)) b.set(f, false) }
  const id = (e: KeyboardEvent) => (e.key.length === 1 ? e.key.toLowerCase() : e.key)
  let strgAb = 0, vorher = false, strgUnten = false
  const down = (e: KeyboardEvent) => {
    if (e.key === 'Control' && b.strg && !typing(e.target)) { if (e.repeat || !b.strg.darf()) return; strgUnten = true; strgAb = performance.now(); vorher = b.strg.an(); b.strg.set(true); return }
    if (typing(e.target) || (e.ctrlKey && !strgUnten) || e.metaKey || e.altKey) return
    const key = id(e), f = b.hold(key)
    if (f) { if (!held.has(key)) { held.set(key, f); b.set(f, true) } e.preventDefault(); return }
    // Halten löst eine Aktion nur einmal aus (sonst steigt man mit X sofort wieder ein)
    if (!e.repeat && b.tap(key)) e.preventDefault()
  }
  const up = (e: KeyboardEvent) => { if (e.key === 'Control' && strgUnten) { strgUnten = false; b.strg!.set(performance.now() - strgAb > 320 ? false : !vorher) } free(id(e)) }
  // Strg+W schließt sonst sofort den Tab: Solange Strg im Spiel gedrückt ist, fragt der Browser nach
  const frag = (e: BeforeUnloadEvent) => { if (strgUnten) { e.preventDefault(); e.returnValue = '' } }
  win.addEventListener('beforeunload', frag)
  const clear = () => { if (strgUnten) { strgUnten = false; b.strg?.set(false) } for (const k of [...held.keys()]) free(k) }
  const vis = () => { if (win.document.hidden) clear() }
  win.addEventListener('keydown', down); win.addEventListener('keyup', up); win.addEventListener('blur', clear); win.document.addEventListener('visibilitychange', vis)
  return () => { clear(); win.removeEventListener('beforeunload', frag); win.removeEventListener('keydown', down); win.removeEventListener('keyup', up); win.removeEventListener('blur', clear); win.document.removeEventListener('visibilitychange', vis) }
}
