import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import { specWindow, type CarSpec } from '../customCar'
import { buildMotorbike, poseRider } from './bikeMesh'
import { GARAGES } from './city'
import { newWalker, stepWalker } from './foot'
import { Outbox, lobbyLoad, netRate, retryWait } from './netPace'
import { NS, OW, signSpots, streetAt } from './streets'
import { BALANCE, newWheelie, stepWheelie } from './wheelie'

describe('Straßennamen', () => {
  it('jede Straße hat einen eigenen Namen, Schilder stehen frei', () => {
    expect(new Set([...NS, ...OW]).size).toBe(26); expect(streetAt(0, 60)).toBe('Marktstraße'); expect(streetAt(60, 0)).toBe('Hauptstraße'); expect(streetAt(0, 0)).toContain('/'); expect(streetAt(60, 60)).toBeNull(); expect(signSpots().length).toBeGreaterThan(200)
  })
})
describe('zu Fuß in den Tunnel', () => {
  it('durch jedes Garagentor hinunter', () => {
    const bad: string[] = []
    for (const g of GARAGES) { const dx = g.inn.x - g.out.x, dz = g.inn.z - g.out.z; let w = newWalker(g.out.x, g.out.z, Math.atan2(dx, dz), 0); for (let i = 0; i < 700; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false, run: true }, 1 / 60); if (w.lvl !== -1 || w.y > -5) bad.push(`${g.bx},${g.bz}`) }
    expect(bad).toEqual([])
  })
})
describe('Wheelie', () => {
  const ride = (react: number, sec: number) => {
    let s = newWheelie(), up = 0; const seen: Array<[number, number]> = []
    for (let i = 0; i < sec * 60; i++) {
      seen.push([s.a, s.w]); const [a, w] = seen[Math.max(0, seen.length - 1 - Math.round(react * 60))], p = a + w * 0.28
      s = stepWheelie(s, { pull: s.a < 0.55 && a < 0.5, gas: p < BALANCE, brake: p > BALANCE + 0.12, v: 18, ok: true, lift: 1.2 }, 1 / 60); if (s.crashed) return { up, crash: true, s }
      if (s.a > 0.3) up += 1 / 60
    }
    return { up, crash: false, s }
  }
  it('mit etwas Gefühl (0,18 s Reaktion) hält man ihn lange, Punkte zählen mit', () => { const r = ride(0.18, 15); expect(r.crash).toBe(false); expect(r.up).toBeGreaterThan(13); expect(r.s.pts).toBeGreaterThan(400) })
  it('wer nur zieht, stürzt; im Stand passiert nichts', () => {
    let s = newWheelie(), fell = false; for (let i = 0; i < 300 && !fell; i++) { s = stepWheelie(s, { pull: true, gas: true, brake: false, v: 18, ok: true }, 1 / 60); fell = s.crashed } expect(fell).toBe(true)
    expect(stepWheelie(newWheelie(), { pull: true, gas: true, brake: false, v: 0, ok: true }, 0.1).a).toBe(0)
  })
  it('Motorräder haben Räder, Fahrer und eine Haltung, die sich mitbewegt', () => {
    for (const k of ['sportbike', 'crossbike', 'chopper', 'hyperbike']) { const g = buildMotorbike(THREE, k, '#ff0000'), r = g.userData.rider as THREE.Group; expect((g.userData.wheels as unknown[]).length).toBe(2); expect(g.userData.body).toBeTruthy(); const x0 = r.rotation.x; poseRider(g, 0.8); expect(r.rotation.x).toBeLessThan(x0) }
  })
})
describe('eigene Autos: Fenster', () => {
  const base = { len: 4, wid: 1.8, wheels: [] } as unknown as CarSpec
  it('nimmt das Seitenfenster, nicht die Windschutzscheibe', () => {
    const w = specWindow(THREE, { ...base, parts: [{ t: 'box', p: [0, 0.6, 0], s: [1.8, 0.6, 4] }, { t: 'box', p: [0, 1.15, 0.9], s: [1.4, 0.5, 0.06], c: 'glass' }, { t: 'box', p: [0.72, 1.15, -0.4], s: [0.04, 0.45, 1.3], c: 'glass' }] })
    expect(w.z).toBeCloseTo(-0.4, 1); expect(w.y).toBeGreaterThan(0.95); expect(w.y).toBeLessThan(1.3); expect(w.x).toBeGreaterThan(0.7)
  })
  it('hohe Autos ohne Glas: Oberkante statt fester Höhe', () => { expect(specWindow(THREE, { ...base, parts: [{ t: 'box', p: [0, 1.2, 0], s: [1.8, 1.4, 4] }] }).y).toBeGreaterThan(1.3) })
})
describe('Sendetakt', () => {
  it('die Lobby bleibt bis 5 Leute unter 100 Nachrichten je Sekunde', () => { for (const n of [1, 2, 3, 4, 5]) expect(lobbyLoad(n)).toBeLessThan(100) })
  it('allein und im Stand fast nichts, zu zweit schnell', () => { expect(netRate({ others: 0, near: false, moving: true })).toBe(1); expect(netRate({ others: 3, near: true, moving: false })).toBe(1); expect(netRate({ others: 1, near: true, moving: true })).toBe(12) })
  it('sammelt je Teil nur die neueste Meldung; Wartezeit wächst', () => { const o = new Outbox(); o.put({ u: 'a', x: 1 }); o.put({ u: 'a', x: 2 }); o.put({ u: 'b' }); expect(o.take()).toEqual([{ u: 'a', x: 2 }, { u: 'b' }]); expect(o.size).toBe(0); expect(retryWait(5, 0.5)).toBeGreaterThan(retryWait(0, 0.5)) })
})
