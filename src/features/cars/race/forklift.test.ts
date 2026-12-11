import { beforeEach, describe, expect, it } from 'vitest'
import { PICKUP_MS, SHIPS, SLOT_CODES, applyYard, forkliftHome, isSlotBusy, newOrder, padOf, padQueue, parseSlot, portSpotNear, pushPad, resetPort, setYardSync, slotPos, type YardMsg } from './port'
import { forkPress, slotAhead, startForklift, stepForklift, forkTip, FORK } from './forklift'
import { startCrane, stepTrucks, truckOf } from './crane'

const ship = SHIPS[1]
beforeEach(() => { resetPort(); setYardSync(null) })

describe('Hof-Codierung', () => {
  it('12 Stellplätze H-A1 … H-C4, Codes lassen sich lesen, Positionen sind verschieden', () => {
    expect(SLOT_CODES.length).toBe(12)
    expect(parseSlot('h-b3')).toEqual({ row: 1, col: 2 }); expect(parseSlot('H-D1')).toBeNull(); expect(parseSlot('B3')).toBeNull()
    const pos = new Set(SLOT_CODES.map((c) => { const p = slotPos(ship, c)!; return `${p.x.toFixed(1)}:${p.z.toFixed(1)}` }))
    expect(pos.size).toBe(12)
  })
  it('Aufträge nennen einen freien Ziel-Stellplatz', () => {
    expect(newOrder('mitte', () => 0).slot).toBe('H-A1')
    expect(SLOT_CODES).toContain(newOrder('nord').slot)
  })
  it('Gabelstapler steht am Kai und ist über das Spot-Label erreichbar', () => {
    const h = forkliftHome(ship)
    expect(portSpotNear(h.x, h.z)?.kind).toBe('forklift')
  })
})

describe('Gabelstapler', () => {
  const fkAt = (code: string) => {
    const f = startForklift(ship.id), p = slotPos(ship, code)!
    f.x = p.x - Math.sin(f.h) * 3.2; f.z = p.z - Math.cos(f.h) * 3.2
    return f
  }
  it('fährt vor und lenkt', () => {
    const f = startForklift(ship.id), x0 = f.x, z0 = f.z, h0 = f.h
    for (let i = 0; i < 30; i++) stepForklift(f, { fwd: true, back: false, left: true, right: false }, 0.05)
    expect(Math.hypot(f.x - x0, f.z - z0)).toBeGreaterThan(2); expect(f.h).not.toBe(h0); expect(f.v).toBeLessThanOrEqual(FORK.vMax + 0.01)
  })
  it('fährt nicht durch die Lagerhalle', () => {
    const f = startForklift(ship.id), w = { x: 808, z: ship.z + 107 }
    f.x = 826; f.z = w.z; f.h = -Math.PI / 2
    for (let i = 0; i < 200; i++) stepForklift(f, { fwd: true, back: false, left: false, right: false }, 0.05)
    expect(f.x).toBeGreaterThan(822)
  })
  it('Aufnehmen am Übergabeplatz, richtig absetzen', () => {
    pushPad(ship.id, { id: 'a', code: 'C3', slot: 'H-B3' })
    const f = startForklift(ship.id), p = padOf(ship)
    f.x = p.x - Math.sin(f.h) * 3.2; f.z = p.z - Math.cos(f.h) * 3.2
    forkPress(f); expect(f.carry?.code).toBe('C3'); expect(padQueue(ship.id).length).toBe(0)
    { const g = fkAt('H-B3'); f.x = g.x; f.z = g.z }; expect(slotAhead(f)).toBe('H-B3')
    forkPress(f); expect(f.carry).toBeNull(); expect(f.placed).toBe(1); expect(isSlotBusy(ship.id, 'H-B3')).toBe(true)
    expect(isSlotBusy(ship.id, 'H-B3', Date.now() + PICKUP_MS + 1)).toBe(false)
  })
  it('falscher Platz: Fehler, Container kommt zurück', () => {
    pushPad(ship.id, { id: 'b', code: 'A1', slot: 'H-A1' })
    const f = startForklift(ship.id), p = padOf(ship)
    f.x = p.x - Math.sin(f.h) * 3.2; f.z = p.z - Math.cos(f.h) * 3.2
    forkPress(f)
    { const g = fkAt('H-C4'); f.x = g.x; f.z = g.z }
    forkPress(f); expect(f.strikes).toBe(1); expect(f.carry).toBeNull(); expect(padQueue(ship.id).length).toBe(1); expect(isSlotBusy(ship.id, 'H-C4')).toBe(false)
  })
  it('ohne Container in Reichweite passiert nichts', () => {
    const f = startForklift(ship.id); forkPress(f); expect(f.carry).toBeNull(); expect(f.msg?.ok).toBe(false)
    expect(Math.hypot(forkTip(f).x - f.x, forkTip(f).z - f.z)).toBeCloseTo(3.2)
  })
})

describe('Kran → Transporter → Übergabeplatz → Mitspieler', () => {
  it('Transporter legt den Container samt Ziel auf den Übergabeplatz und meldet es', () => {
    const msgs: YardMsg[] = []; setYardSync((m) => msgs.push(m))
    const t = truckOf(ship.id); t.load = 'B2'; t.slot = 'H-C1'; t.state = 'unload'; t.t = 0
    stepTrucks(2)
    expect(padQueue(ship.id)).toMatchObject([{ code: 'B2', slot: 'H-C1' }]); expect(msgs[0]).toMatchObject({ op: 'pad', code: 'B2', slot: 'H-C1' })
  })
  it('Nachrichten von Mitspielern werden geprüft und übernommen (doppelt = einmal)', () => {
    applyYard({ op: 'pad', ship: 'mitte', id: 'x1', code: 'D4', slot: 'H-A2' }); applyYard({ op: 'pad', ship: 'mitte', id: 'x1', code: 'D4', slot: 'H-A2' })
    expect(padQueue('mitte').length).toBe(1)
    applyYard({ op: 'pad', ship: 'mitte', id: 'x2', code: 'ZZ', slot: 'H-A2' }); applyYard({ op: 'pad', ship: 'nix', id: 'x3', code: 'A1', slot: 'H-A1' }); applyYard(null)
    expect(padQueue('mitte').length).toBe(1)
    applyYard({ op: 'put', ship: 'mitte', slot: 'H-A2' }); expect(isSlotBusy('mitte', 'H-A2')).toBe(true)
    applyYard({ op: 'take', ship: 'mitte', id: 'x1' }); expect(padQueue('mitte').length).toBe(0)
  })
  it('Kran-Auftrag trägt den Stellplatz', () => { expect(startCrane('nord', () => 0).quest.order.slot).toBe('H-A1') })
})
