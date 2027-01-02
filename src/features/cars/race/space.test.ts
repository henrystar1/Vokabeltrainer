import { describe, expect, it } from 'vitest'
import { rampLen, rampPoint, setShipHouses, shipPad, shipTop, ALL_TARGETS, BRIDGE, BURN_Y, FLIGHT, ROCKET, SPACE_Y, TARGETS, TOWER, atmosphere, burnsUp, flightTotal, nearCabin, rocketPose, seatPos, spacePush, spaceTop, startplatzPush, turmPlatz, KORB, LIFT, PAD, SP, targetById } from './space'

describe('Weltall', () => {
  it('Flugzeuge und Autos verglühen, Iron Man und Rakete nicht', () => {
    expect(burnsUp('plane', BURN_Y + 1)).toBe(true)
    expect(burnsUp('car', BURN_Y + 1)).toBe(true)
    expect(burnsUp('plane', 100)).toBe(false)
    expect(burnsUp('iron', SPACE_Y + 1000)).toBe(false)
    expect(burnsUp('rocket', 3000)).toBe(false)
  })
  it('Atmosphäre wird nach oben dünner', () => {
    expect(atmosphere(0)).toBe(1)
    expect(atmosphere(SPACE_Y)).toBe(0)
    expect(atmosphere(400)).toBeGreaterThan(0)
  })
  it('Ziele: Mond und Mars mit Stationen, Rückflug zur Erde', () => {
    expect(targetById('mond1')?.name).toBe('Station Mond 1')
    expect(targetById('mars1')?.name).toBe('Station Mars 1')
    expect(targetById('erde')).toBeTruthy()
    expect(ALL_TARGETS.length).toBe(TARGETS.length + 1)
  })
  it('Aufzug und Korb: unten einsteigen, oben führt der Arm zur Kabine', () => {
    expect(turmPlatz(TOWER.x + LIFT.dx + 1.5, 0.5, TOWER.z)).toBe('unten'); const y = spaceTop(TOWER.x, TOWER.z, BRIDGE.y + 0.3); expect(y).toBeCloseTo(BRIDGE.y + 0.2, 1); expect(turmPlatz(TOWER.x + 1.5, y, TOWER.z)).toBe('oben'); expect(turmPlatz(TOWER.x, y, TOWER.z + 2.4)).toBe('korb'); expect(turmPlatz(TOWER.x - 2, y, TOWER.z)).toBeNull()
    for (const q of [SP.halle, SP.kontrolle]) expect(startplatzPush(q.x + 1, q.z)).not.toBeNull(); expect(startplatzPush(KORB.unten.x, KORB.unten.z)).toBeNull(); expect(startplatzPush(PAD.x + 21, PAD.z)).toBeNull()
    // Steg zur Kabine
    expect(spaceTop(ROCKET.x + 3, ROCKET.z, y)).toBeCloseTo(BRIDGE.y + 0.2, 1)
    expect(nearCabin(ROCKET.x + 2, ROCKET.cabinY, ROCKET.z)).toBe(true)
    expect(nearCabin(ROCKET.x + 2, 0, ROCKET.z)).toBe(false)
  })
  it('Rakete ist am Boden fest, Turmschaft auch', () => {
    expect(spacePush(ROCKET.x + 1, ROCKET.z, 1)).not.toBeNull()
    expect(spacePush(TOWER.x, TOWER.z, 1)).not.toBeNull()
    expect(spacePush(ROCKET.x + 1, ROCKET.z, ROCKET.cabinY)).toBeNull()
    expect(spacePush(0, 0, 0)).toBeNull()
  })
  it('vier Sitze in der Kabine', () => {
    const s = [0, 1, 2, 3].map((i) => seatPos(i))
    expect(new Set(s.map((p) => `${p.x},${p.z}`)).size).toBe(4)
  })
  it('Flug: Countdown, Start, Landung auf der Station', () => {
    const tg = targetById('mond1')!
    expect(rocketPose(0, tg).phase).toBe('count')
    expect(rocketPose(FLIGHT.countdown + 1, tg).phase).toBe('lift')
    expect(rocketPose(FLIGHT.countdown + FLIGHT.liftoff + 1, tg).phase).toBe('cruise')
    const end = rocketPose(flightTotal() + 1, tg)
    expect(end.phase).toBe('done')
    expect(end.x).toBeCloseTo(tg.x); expect(end.z).toBeCloseTo(tg.z); expect(end.y).toBeCloseTo(tg.y + 0.6)
    let py = -1
    for (let t = FLIGHT.countdown; t < FLIGHT.countdown + FLIGHT.liftoff; t += 0.5) { const p = rocketPose(t, tg); expect(p.y).toBeGreaterThanOrEqual(py); py = p.y }
  })
  it('Rückflug von der Station zur Erde landet auf der Rampe', () => {
    const mars = targetById('mars1')!, er = targetById('erde')!
    const e = rocketPose(flightTotal('mars1', 'erde') + 1, er, { id: 'mars1', x: mars.x, y: mars.y + 0.6, z: mars.z })
    expect(e.phase).toBe('done'); expect(e.x).toBeCloseTo(ROCKET.x); expect(e.y).toBeCloseTo(0.6)
  })
  it('Station: auf der Plattform steht man auf Höhe der Station', () => {
    const t = targetById('mars1')!
    expect(spaceTop(t.x + 3, t.z, t.y + 1)).toBe(t.y)
    expect(spaceTop(t.x + 300, t.z, t.y + 1)).toBe(-Infinity)
  })
})

import { MOON_WALK_R, RESEARCH, researchNear, researchPos, roverHome } from './space'
describe('Mond und Raumstation', () => {
  it('Mondfläche ist weit begehbar, am Rand hält ein Zaun', () => {
    const t = targetById('mond1')!
    expect(spaceTop(t.x + 150, t.z - 100, t.y)).toBe(t.y)
    expect(spaceTop(t.x + MOON_WALK_R + 30, t.z, t.y)).toBe(-Infinity)
    expect(spacePush(t.x + MOON_WALK_R - 1, t.z, t.y)).not.toBeNull()
    expect(spacePush(t.x + 50, t.z, t.y)).toBeNull()
  })
  it('Forschungsproben und Mondauto liegen auf der Fläche', () => {
    const t = targetById('mond1')!
    RESEARCH.forEach((_, i) => { const p = researchPos(i); expect(Math.hypot(p.x - t.x, p.z - t.z)).toBeLessThan(MOON_WALK_R - 10); expect(researchNear(p.x, t.y, p.z)).toBe(i) })
    expect(researchNear(t.x, t.y, t.z)).toBe(-1)
    expect(roverHome().y).toBe(t.y)
  })
  it('Raumstation über der Erde: das Schiff dockt vorn mit der Nase an', () => {
    const t = targetById('iss')!
    expect(t.y).toBeGreaterThan(SPACE_Y)
    const e = rocketPose(flightTotal('erde', 'iss') + 1, t)
    expect(e.phase).toBe('done'); expect(e.tilt).toBeCloseTo(Math.PI / 2); expect(e.z).toBeCloseTo(t.z + 47)
  })
})

describe('Privates Raumschiff', () => {
  const b = { x: 100, z: 100, w: 20, d: 24, h: 30 }
  it('Rampe führt vom Boden bis aufs Dach', () => {
    setShipHouses([b])
    const start = rampPoint(b, 0.5)
    expect(shipTop(start.x, start.z, 0)).toBeGreaterThan(0)
    // schrittweise hochlaufen: jede Stelle der Rampenmitte ist von der vorherigen aus erreichbar
    let y = 0
    for (let s = 0.5; s <= rampLen(b); s += 0.25) {
      const p = rampPoint(b, s), t = shipTop(p.x, p.z, y)
      expect(t).toBeGreaterThanOrEqual(y - 1e-6)
      y = t
    }
    expect(y).toBeCloseTo(b.h, 1)
    setShipHouses([])
  })
  it('ohne Raumschiff keine Rampe, Pad liegt auf dem Dach', () => {
    setShipHouses([])
    expect(shipTop(b.x + 12, b.z, 0)).toBe(-Infinity)
    expect(shipPad(b).y).toBe(b.h)
  })
})
