import { beforeEach, describe, expect, it } from 'vitest'
import { ALL_CODES, MAX_STRIKES, ORDERS_TO_WIN, PORT, SHIPS, SHIP_X, codeOf, containerPos, deskOf, grab, isTaken, newOrder, parseCode, portSpotNear, resetPort, startQuest, RESTOCK_MS } from './port'
import { SEA, inSea, inWater, lakeEject } from './lake'
import { cityPush } from './city'

beforeEach(() => resetPort())

describe('Containerhafen', () => {
  it('Raster A1–K9 hat 99 Container je Schiff, Codes lassen sich lesen', () => {
    expect(ALL_CODES.length).toBe(99)
    expect(codeOf(0, 0)).toBe('A1'); expect(codeOf(10, 8)).toBe('K9')
    expect(parseCode('f4')).toEqual({ row: 5, col: 3 }); expect(parseCode('L1')).toBeNull(); expect(parseCode('A0')).toBeNull()
  })
  it('Drei Schiffe liegen im Meer, Container passen aufs Deck', () => {
    expect(SHIPS.length).toBe(3)
    for (const s of SHIPS) {
      expect(inSea(SHIP_X, s.z)).toBe(true)
      for (const [r, c] of [[0, 0], [10, 8], [0, 8], [10, 0]] as const) { const p = containerPos(s, r, c); expect(inSea(p.x, p.z, 1)).toBe(true); expect(Math.abs(p.z - s.z)).toBeLessThan(95) }
    }
    expect(Math.abs(SHIPS[0].z - SHIPS[1].z)).toBeGreaterThan(300)
  })
  it('Kai liegt zwischen Stadt und Meer; Pult nur auf dem Land', () => {
    expect(PORT.x0).toBeGreaterThan(720); expect(PORT.x1).toBe(SEA.x0)
    for (const s of SHIPS) { const d = deskOf(s); expect(inSea(d.x, d.z)).toBe(false); expect(portSpotNear(d.x, d.z)?.ship.id).toBe(s.id) }
    expect(portSpotNear(0, 0)).toBeNull()
  })
  it('Meer ist Wasser, Ausgeworfene landen am Kai, Welt reicht bis zum Meer', () => {
    expect(inWater(1000, 0)).toBe(true); expect(inWater(780, 0)).toBe(false)
    const e = lakeEject(1000, 100)!; expect(inSea(e.x, e.z)).toBe(false)
    expect(cityPush(1400, 0)).toBeNull(); expect(cityPush(1600, 0)).toBeNull(); expect(cityPush(1400, 900)).toBeNull() // offenes Meer, keine Sperre
  })
  it('Quest: richtig holen, Fehlgriffe, Nachschub', () => {
    let q = startQuest('mitte', () => 0)
    expect(q.order.code).toBe('A1')
    const r = grab(q, 'B2'); expect(r.result).toBe('wrong'); expect(r.quest.strikes).toBe(1); q = r.quest
    const ok = grab(q, 'A1', () => 0); expect(ok.result).toBe('ok'); expect(isTaken('mitte', 'A1')).toBe(true); expect(ok.quest.done).toBe(1); expect(ok.quest.order.code).toBe('A2'); q = ok.quest
    expect(grab(q, 'A1').result).toBe('gone')
    expect(isTaken('mitte', 'A1', Date.now() + RESTOCK_MS + 1)).toBe(false)
    expect(newOrder('mitte', () => 0).code).toBe('A2')
  })
  it('Quest: gewonnen nach 5 richtigen, verloren nach 3 Fehlgriffen', () => {
    let q = startQuest('nord', () => 0)
    for (let i = 0; i < ORDERS_TO_WIN; i++) q = grab(q, q.order.code, () => 0).quest
    expect(q.state).toBe('won'); expect(grab(q, 'K9').result).toBe('over')
    q = startQuest('sued', () => 0.99)
    for (let i = 0; i < MAX_STRIKES; i++) q = grab(q, 'A1').quest
    expect(q.state).toBe('lost')
  })
})
