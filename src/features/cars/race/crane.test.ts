import { beforeEach, describe, expect, it } from 'vitest'
import { CT, DECK, GANGWAY, SHIPS, SHIP, SHIP_X, containerPos, gangwayY, portPush, portTop, resetPort, warehouseOf, isTaken } from './port'
import { CRANE, containerUnder, liftPress, overTruck, resetTrucks, startCrane, stepCrane, stepTrucks, stored, truckOf, setActiveCrane, type CraneInput, type CraneSim } from './crane'
import { SEA } from './lake'
import { newWalker, stepWalker } from './foot'

const none: CraneInput = { fwd: false, back: false, left: false, right: false }
const run = (c: CraneSim, inp: CraneInput, sec: number) => { for (let i = 0; i < sec * 60; i++) { stepCrane(c, inp, 1 / 60); stepTrucks(1 / 60) } }
const goTo = (c: CraneSim, x: number, z: number) => { c.x = x; c.z = z; c.vx = c.vz = 0 }
beforeEach(() => { resetPort(); resetTrucks(); setActiveCrane(null) })

describe('Schiffe begehbar', () => {
  const s = SHIPS[1]
  it('Gangway steigt vom Kai bis zum Deck, Deck ist begehbar, Bug und Wasser nicht', () => {
    const gz = s.z + GANGWAY.lz
    expect(portTop(GANGWAY.x0 + 0.1, gz, 0)).toBeCloseTo(gangwayY(GANGWAY.x0 + 0.1), 1)
    expect(portTop((GANGWAY.x0 + GANGWAY.x1) / 2, gz, 4.5)).toBeGreaterThan(3)
    expect(portTop(SHIP_X - DECK.hx + 1, gz, DECK.top)).toBe(DECK.top)
    expect(portTop(SHIP_X, s.z - 70, 0)).toBe(-Infinity) // Wasser unter dem Schiff
    expect(portTop(SHIP_X, s.z + 70, DECK.top)).toBe(-Infinity) // Bug gesperrt
    expect(portTop(SEA.x0 - 20, s.z, 0)).toBe(-Infinity)
  })
  it('Zu Fuß von der Gangway aufs Deck laufen und nicht über die Reling fallen', () => {
    let w = newWalker(GANGWAY.x0 + 0.5, s.z + GANGWAY.lz, Math.PI / 2, 0.05)
    for (let i = 0; i < 60 * 12 && w.y < DECK.top - 0.2; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false }, 1 / 60)
    expect(w.y).toBeGreaterThan(DECK.top - 0.3)
    for (let i = 0; i < 60 * 8; i++) w = stepWalker(w, { fwd: true, back: false, left: false, right: false }, 1 / 60)
    expect(w.y).toBeGreaterThan(DECK.top - 0.3)
    expect(Math.abs(w.x - SHIP_X)).toBeLessThan(SHIP.wid / 2) // läuft nicht ins Meer
  })
  it('Container, Brücke, Lagerhalle sind fest; weg ist weg', () => {
    const p = containerPos(s, 5, 4)
    expect(portPush(p.x, p.z, DECK.top)).not.toBeNull()
    expect(portPush(SHIP_X, s.z - SHIP.len / 2 + 14, DECK.top)).not.toBeNull()
    const w = warehouseOf(s); expect(portPush((w.x0 + w.x1) / 2, (w.z0 + w.z1) / 2, 0)).not.toBeNull()
    expect(portPush(SHIP_X, s.z + 0, -0.3)).not.toBeNull() // Rumpf von unten
    expect(portPush(SEA.x0 - 20, s.z, 0)).toBeNull()
  })
})

describe('Kran-Minispiel', () => {
  const id = 'mitte' as const, s = SHIPS[1]
  it('W/S fährt die Katze vor/zurück, A/D den Kran seitlich – animiert und begrenzt', () => {
    const c = startCrane(id, () => 0)
    const x0 = c.x, z0 = c.z
    run(c, { ...none, fwd: true }, 0.5); expect(c.x).toBeGreaterThan(x0 + 1); expect(c.vx).toBeGreaterThan(0)
    run(c, { ...none, back: true }, 10); expect(c.x).toBe(CRANE.x0)
    run(c, { ...none, right: true }, 0.5); expect(c.z).toBeGreaterThan(z0 + 1)
    run(c, { ...none, left: true }, 20); expect(c.z).toBe(s.z - CRANE.dz)
    expect(Math.abs(c.camX - c.x)).toBeLessThan(40)
  })
  it('Heben: Container aufnehmen, über Transporter ablegen → Lager; Auftrag erfüllt', () => {
    const c = startCrane(id, () => 0) // Auftrag A1
    setActiveCrane(c)
    const p = containerPos(s, 0, 0)
    goTo(c, p.x, p.z); expect(containerUnder(c)).toBe('A1')
    liftPress(c); run(c, none, 4)
    expect(c.carry).toBe('A1'); expect(c.sy).toBe(CRANE.top); expect(c.action).toBe('idle')
    liftPress(c); expect(c.action).toBe('idle') // nicht über dem Transporter
    goTo(c, CRANE.truckX, truckOf(id).z); expect(overTruck(c)).toBe(true)
    liftPress(c); run(c, none, 4)
    expect(c.carry).toBeNull(); expect(c.quest.done).toBe(1); expect(isTaken(id, 'A1')).toBe(true)
    expect(truckOf(id).state).toBe('go')
    run(c, none, 30)
    expect(truckOf(id).state).toBe('wait'); expect(truckOf(id).load).toBeNull(); expect(stored(id)).toBe(1)
  })
  it('Falscher Container: Fehlgriff, bleibt auf dem Schiff; Katze steht beim Senken still', () => {
    const c = startCrane(id, () => 0)
    const p = containerPos(s, 3, 3); goTo(c, p.x, p.z)
    liftPress(c); stepCrane(c, { ...none, right: true }, 0.1); stepCrane(c, { ...none, right: true }, 0.1); expect(c.z).toBe(p.z)
    run(c, none, 4); expect(c.carry).toBe('D4')
    goTo(c, CRANE.truckX, truckOf(id).z); liftPress(c); run(c, none, 4)
    expect(c.quest.strikes).toBe(1); expect(isTaken(id, 'D4')).toBe(false); expect(c.carry).toBeNull(); expect(truckOf(id).state).toBe('wait')
  })
  it('Zwischen den Containern ist nichts zu greifen; Quest endet nach 3 Fehlgriffen', () => {
    const c = startCrane(id, () => 0)
    goTo(c, SHIP_X - 17, s.z); expect(containerUnder(c)).toBeNull(); liftPress(c); expect(c.action).toBe('idle')
    for (let i = 0; i < 3; i++) { const p = containerPos(s, 4 + i, 4); goTo(c, p.x, p.z); liftPress(c); run(c, none, 3); goTo(c, CRANE.truckX, truckOf(id).z); liftPress(c); run(c, none, 4) }
    expect(c.quest.state).toBe('lost'); liftPress(c); expect(c.action).toBe('idle')
    expect(CT.hei).toBeGreaterThan(0)
  })
})
