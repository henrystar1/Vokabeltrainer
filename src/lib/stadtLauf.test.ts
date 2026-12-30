import { describe, expect, it } from 'vitest'
import { stadtAbbruch, stadtEnde, stadtMerken, stadtWeiter } from './stadtLauf'
const lager = () => { const m = new Map<string, string>(); return { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v), removeItem: (k: string) => void m.delete(k) } }
describe('Zurück in die Stadt nach einem Abbruch', () => {
  it('geht nur weiter, wenn das Spiel wirklich abgebrochen ist und das nicht lange her ist', () => { const s = lager(); expect(stadtWeiter(1e6, s)).toBe(false); stadtMerken({ t: 1e6, x: 5, z: 6, ok: true }, s); expect(stadtAbbruch(1e6 + 9000, s)?.x).toBe(5); expect(stadtWeiter(1e6 + 400_000, s)).toBe(false); expect(stadtWeiter(1e6 + 9000, s)).toBe(true); stadtEnde(s); expect(stadtWeiter(1e6 + 9000, s)).toBe(false) })
  it('läuft nicht im Kreis: nach drei Neustarts ist Schluss', () => { const s = lager(), l: boolean[] = []; for (let i = 0; i < 5; i++) { stadtMerken({ t: 1e6 + i * 20_000, x: 0, z: 0, ok: true }, s); l.push(stadtWeiter(1e6 + i * 20_000 + 5000, s)) } expect(l).toEqual([true, true, true, false, false]) })
})
