import * as THREE from 'three'
import { describe, expect, it } from 'vitest'
import view from './RaceView.tsx?raw'
import gear from './gear.ts?raw'
import { AIRPORT, AIRPORT_SOLIDS, airSpotNear, airportClear, airportPush, rollOrt, rollWeg, rollen } from './airport'
import { AREAS } from './skiarea'
import { alongLine, distLine, lineLen } from './skislope'
import { AIR_SPEC, makeAircraft, type AirKind } from './aircraftMesh'
import { trees } from './forest'
import { MOUNTAINS, OUT, WORLD, baseHillH } from './mountains'

describe('Flughafen', () => {
  it('liegt am Kartenrand auf flachem Gelände, außerhalb der Berge', () => {
    const a = AIRPORT.area
    expect(a.x1).toBeLessThanOrEqual(WORLD.x1); expect(a.z1).toBeLessThanOrEqual(OUT.z1)
    for (const [x, z] of [[a.x0, a.z0], [a.x1, a.z1], [a.x0, a.z1], [a.x1, a.z0], [AIRPORT.runway.x0, AIRPORT.runway.z], [AIRPORT.runway.x1, AIRPORT.runway.z]]) expect(baseHillH(x, z)).toBe(0)
    for (const m of MOUNTAINS) expect(Math.hypot((a.x0 + a.x1) / 2 - m.x, (a.z0 + a.z1) / 2 - m.z)).toBeGreaterThan(m.R)
    expect(AIRPORT.runway.x1 - AIRPORT.runway.x0).toBeGreaterThan(300)
  })
  it('Bahn ist frei, Hangars/Tower/Terminal sind fest, keine Bäume', () => {
    expect(airportPush(AIRPORT.runway.x0 + 100, AIRPORT.runway.z)).toBeNull()
    for (const s of AIRPORT.jetSlots) expect(AIRPORT_SOLIDS.some((r) => s.x > r.x0 && s.x < r.x1 && s.z > r.z0 && s.z < r.z1)).toBe(false)
    const h = AIRPORT.hangars[0]
    expect(airportPush(h.x0 + 0.2, (h.z0 + h.z1) / 2)).not.toBeNull(); expect(airportPush((h.x0 + h.x1) / 2 + 5, h.z0 + 2)).toBeNull()
    expect(airportPush(0, 0)).toBeNull()
    for (const t of trees()) expect(airportClear(t.x, t.z)).toBe(false)
  })
})

describe('Flugzeuge und Schwarzes Loch', () => {
  it('jedes Modell hat Teile und passende Länge', () => {
    for (const k of Object.keys(AIR_SPEC) as AirKind[]) { const m = makeAircraft(THREE, k); expect(m.children.length).toBeGreaterThan(4); expect(m.userData.len).toBe(AIR_SPEC[k].len) }
    expect(AIR_SPEC.destroyer.hp).toBeGreaterThan(AIR_SPEC.jet.hp)
  })
  it('Schwarzes Loch ist verdrahtet: Taste O, Gear-Bit 512, Laser-Tötung auch für Iron/Quad, nur vom Admin', () => {
    expect(gear).toContain('mask & 512')
    expect(view).toContain("event: 'hk'")
    expect(view).toContain('f?.ad')
    expect(view).toContain('forceKillMe')
    expect(view).toContain('holeOn ? 512')
    expect(view).toContain('airWave()')
    expect(view).toContain('laserHitMe')
    expect(view).toMatch(/st >= 10[\s\S]*tie/)
  })
})

describe('Update 169', () => {
  it('Diebstahlstellen liegen frei, sind erreichbar und die Flugwache erscheint am Terminal', () => {
    expect(AIRPORT.spots.length).toBeGreaterThanOrEqual(6)
    for (const sp of AIRPORT.spots) {
      expect(AIRPORT_SOLIDS.some((r) => sp.x > r.x0 && sp.x < r.x1 && sp.z > r.z0 && sp.z < r.z1)).toBe(false)
      expect(airSpotNear(sp.x, sp.z, 0)?.id).toBe(sp.id)
      expect(airportClear(sp.x, sp.z)).toBe(true)
    }
    expect(airSpotNear(0, 0, 0)).toBeNull(); expect(airSpotNear(AIRPORT.spots[0].x, AIRPORT.spots[0].z, 20)).toBeNull()
    expect(airportClear(AIRPORT.guardPost.x, AIRPORT.guardPost.z)).toBe(true)
    expect(airportPush(AIRPORT.guardPost.x, AIRPORT.guardPost.z)).toBeNull()
  })
  it('Mountainbike-Trail liegt abseits der Piste (Berge 1/2 durchgehend, auf der Spiralpiste des hohen Bergs zu mehr als 70 %)', () => {
    for (const A of AREAS) {
      const L = lineLen(A.trail); let far = 0, n = 0
      for (let s = 0; s < L - 90; s += 6) { const p = alongLine(A.trail, s), d = distLine(p.x, p.z, A.piste); n++; if (d > 24) far++; if (A.i < 2) expect(d).toBeGreaterThan(24) }
      expect(far / n).toBeGreaterThan(A.i < 2 ? 0.99 : 0.7)
    }
  })
  it('Loch: Minimap-Laser, Spielerauswahl und Flugwache sind verdrahtet', () => {
    expect(view).toContain('holeStrikeRef.current(')
    expect(view).toContain('holeKillRef.current(p.id)')
    expect(view).toContain('airTheftRef')
    expect(view).toContain('airSpotNear(')
    expect(view).toContain('Wer explodiert?')
  })
})

describe('Update 222', () => {
  it('jede Maschine rollt frei vom Stellplatz bis auf die Bahn', () => {
    for (const s of AIRPORT.spots.filter((q) => /^(jet|xwing|tie)/.test(q.id))) {
      const r = rollen(rollWeg(s.id)); for (let d = 0; d <= r.len; d += 1) { const p = rollOrt(r, d); expect(AIRPORT_SOLIDS.some((o) => p.x > o.x0 - 1.5 && p.x < o.x1 + 1.5 && p.z > o.z0 - 1.5 && p.z < o.z1 + 1.5)).toBe(false) }
      expect(rollOrt(r, r.len).z).toBeCloseTo(AIRPORT.runway.z)
    }
  })
  it('man kann von allen Seiten einsteigen', () => { const s = AIRPORT.jetSlots[1]; for (const [x, z] of [[0, -9], [0, 9], [-6.5, 2], [6.5, 2], [-2.5, -4]]) expect(airSpotNear(s.x + x, s.z + z, 0)?.id).toBe('jet1') })
})
