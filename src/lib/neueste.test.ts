import { describe, expect, it } from 'vitest'
import { darfJetzt, darfVersuch, liesStand, skriptAus, type Lage } from './neueste'
const L: Lage = { offen: 1e6, weg: 0, ruhe: 1000, wechsel: false, wichtig: false, spiel: false }
describe('Neueste Version', () => {
  it('lädt sofort beim Öffnen, beim Seitenwechsel, nach einer Pause und wenn niemand etwas tut', () => { expect(darfJetzt({ ...L, offen: 900 })).toBe(true); expect(darfJetzt({ ...L, wechsel: true })).toBe(true); expect(darfJetzt({ ...L, weg: 61_000 })).toBe(true); expect(darfJetzt({ ...L, ruhe: 91_000 })).toBe(true); expect(darfJetzt(L)).toBe(false) })
  it('nie mitten im Quiz, beim Schreiben oder Telefonieren; im Spiel erst nach längerer Pause', () => { for (const q of [{ offen: 1 }, { weg: 1e7 }, { ruhe: 1e7 }, { wechsel: true }]) expect(darfJetzt({ ...L, ...q, wichtig: true })).toBe(false); expect(darfJetzt({ ...L, spiel: true, ruhe: 1e7 })).toBe(false); expect(darfJetzt({ ...L, spiel: true, weg: 100_000 })).toBe(false); expect(darfJetzt({ ...L, spiel: true, weg: 200_000 })).toBe(true) })
  it('höchstens zwei Versuche je Version, keine Endlosschleife', () => { const m = new Map<string, string>(), s = { getItem: (k: string) => m.get(k) ?? null, setItem: (k: string, v: string) => void m.set(k, v) }; expect([1, 1, 1, 2].map((b) => darfVersuch(b, s))).toEqual([true, true, false, true]) })
  it('liest Antwort und Seite', () => { expect(liesStand({ nr: 267, bau: 5 })).toEqual({ nr: 267, bau: 5 }); expect(liesStand('<html>')).toBeNull(); expect(liesStand({ nr: 1 })).toBeNull(); expect(skriptAus('<script type="module" crossorigin src="/V/assets/main-uebS-M.js"></script>')).toBe('/V/assets/main-uebS-M.js'); expect(skriptAus('Anmeldung im WLAN')).toBeNull() })
})
