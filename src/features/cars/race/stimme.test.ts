import { describe, expect, it } from 'vitest'
import { kompass } from './HelmHud'
import { LAGE0, Lumi, befehl, bericht, neues } from './stimme'

describe('Lumi', () => {
  it('sagt Neues an, aber nichts doppelt', () => {
    const k = (a: object, b: object) => neues({ ...LAGE0, ...a }, { ...LAGE0, ...b }).map((s) => s.k)
    expect(k({}, { sterne: 1 })).toEqual(['jagd']); expect(k({ sterne: 1 }, { sterne: 1 })).toEqual([]); expect(k({ sterne: 1 }, { sterne: 2 })).toEqual(['mehr']); expect(k({ sterne: 3 }, {})).toEqual(['frei']); expect(k({ sterne: 2 }, { sterne: 2, sucht: true })).toEqual(['weg'])
    expect(k({ hp: 80 }, { hp: 20 })).toEqual(['wenig']); expect(k({}, { rakete: true, sterne: 1 })[0]).toBe('rakete'); expect(k({ sterne: 2 }, { knast: true })).toEqual(['knast']); expect(k({ knast: true }, { knast: true, sterne: 1 })).toEqual([])
  })
  it('hält Pausen ein, Dringendes geht vor', () => { let t = 0; const l = new Lumi(() => t); l.an = true; const s = { k: 'a', t: 'Hallo du', p: 1 as const, pause: 10 }; expect(l.sag(s)).toBe(true); expect(l.sag(s)).toBe(false); expect(l.sag({ ...s, k: 'b', p: 0 })).toBe(false); expect(l.sag({ ...s, k: 'c', p: 2 })).toBe(true); t = 11000; expect(l.sag(s)).toBe(true); l.an = false; t = 90000; expect(l.sag(s)).toBe(false) })
  it('versteht Befehle, aber kein normales Reden', () => {
    const f: Array<[string, string | null]> = [['Lumi, schalte mich stumm', 'stumm'], ['Lumi sende den Clip in den Chat', 'clipsenden'], ['Clip speichern', 'clip'], ['hey Lumi lande', 'landen'], ['Lumi, Anzug aus!', 'anzugaus'], ['Lumi Anzug anziehen', 'anzug'], ['Status', 'status'], ['Lumi', null], ['ich finde die Karte in dem Spiel richtig gut', null], ['Lumi, wo sind die Feinde?', 'scan'], ['Lumi Mikrofon an', 'mikro']]
    for (const [t, b] of f) expect(befehl(t), t).toBe(b)
  })
  it('Bericht und Kompass', () => { expect(bericht({ ...LAGE0, sterne: 2, hoehe: 120 }, 1)).toContain('Höhe 120 Meter'); expect([0, 45, 360, -90, 30].map(kompass)).toEqual(['N', 'NO', 'N', 'W', '30']) })
})
