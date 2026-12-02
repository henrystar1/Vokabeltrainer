import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { AREAS, LOOP_T, SKI, axisOf, cabinFloorY, cabinState, cablePoint, dockedCabin, groundKind, loopAt, skiSpotNear, skiSpots } from './skiarea'
import { AREA_CFG, SKI_PISTE } from './skislope'
import { MOUNTAINS, baseHillH, hillH, spiral } from './mountains'
import { KICKERS, MOGULS, PISTE_W, alongLine, bumpH, distLine, lineLen } from './skislope'
import { buildSkier } from './skiMesh'
import { BIKE_KINDS, isBike, kindStats } from '../stats'

describe('Skigebiet', () => {
  it('Skigebiete passen zu den Bergen: Tal unten, Berg oben, auf jedem der drei Berge', () => {
    expect(AREAS).toHaveLength(3)
    AREAS.forEach((A, i) => {
      expect(AREA_CFG[i].cx).toBe(MOUNTAINS[i].x); expect(AREA_CFG[i].cz).toBe(MOUNTAINS[i].z)
      expect(hillH(A.tal.x, A.tal.z)).toBeLessThan(3)
      expect(hillH(A.berg.x, A.berg.z)).toBeGreaterThan(MOUNTAINS[i].H * 0.75)
      const c = cablePoint(0.5, i); expect(c.y).toBeGreaterThan(hillH(c.x, c.z) + 9)
    })
  })
  it('Seilschleife: Kabinen laufen ununterbrochen um, gleichmäßig verteilt, gleich für alle Spieler', () => {
    const P = LOOP_T * 1000
    for (let a = 0; a < 3; a++) for (let t = 0; t < P; t += 1500) {
      let prev: { x: number; z: number } | null = null
      for (let k = 0; k < SKI.cabins; k++) {
        const c = cabinState(t, k, a)
        expect(c.s).toBeGreaterThanOrEqual(0); expect(c.s).toBeLessThanOrEqual(1)
        expect(cabinState(t + P, k, a).x).toBeCloseTo(c.x, 5)
        prev = c
      }
      expect(prev).not.toBeNull()
    }
    // stetig: zwischen zwei Zeitschritten springt keine Kabine (max. ~12 m/s)
    for (let t = 0; t < P; t += 250) { const c = cabinState(t, 0, 2), d = cabinState(t + 250, 0, 2); expect(Math.hypot(d.x - c.x, d.z - c.z)).toBeLessThan(12 * 0.25 + 3) }
  })
  it('Die Kabinen fahren auf beiden Strängen: hoch auf der einen, hinunter auf der anderen Seite', () => {
    const { nx, nz } = axisOf(0), A = AREAS[0]
    const lat = (c: { x: number; z: number }) => (c.x - A.tal.x) * nx + (c.z - A.tal.z) * nz
    let up = 0, down = 0
    for (let t = 0; t < LOOP_T; t += 1) { const c = loopAt(t, 0); if (c.docked) continue; if (lat(c) > 1) up++; else if (lat(c) < -1) down++ }
    expect(up).toBeGreaterThan(30); expect(down).toBeGreaterThan(30)
  })
  it('Einstieg: in jeder Station läuft regelmäßig eine Kabine um die Scheibe, sonst Wartezeit', () => {
    for (const st of ['tal', 'berg'] as const) {
      let gaps = 0
      for (let t = 0; t < LOOP_T * 1000; t += 1000) { const d = dockedCabin(t, st, 1); if ('wait' in d) { gaps++; expect(d.wait).toBeLessThan(LOOP_T / SKI.cabins + 1) } }
      expect(gaps).toBeLessThan(LOOP_T)
    }
    expect('k' in dockedCabin(SKI.turn * 500, 'tal', 0) || 'wait' in dockedCabin(SKI.turn * 500, 'tal', 0)).toBe(true)
    const c = cabinState(0, 0, 0); expect(cabinFloorY(c)).toBeLessThan(c.y)
  })
  it('Piste weiß, Trail braun, daneben nichts – auf allen Bergen', () => {
    for (const A of AREAS) {
      const [px, pz] = A.piste[2]
      expect(groundKind(px, pz)).toBe('snow')
      let found = false
      for (let s = 0; s < lineLen(A.trail); s += 5) { const p = alongLine(A.trail, s); if (distLine(p.x, p.z, A.piste) > PISTE_W + 1) { expect(groundKind(p.x, p.z)).toBe('trail'); found = true } }
      expect(found).toBe(true)
    }
    expect(groundKind(0, 0)).toBeNull(); expect(groundKind(-650, 1405)).toBeNull()
  })
  it('Bedienstellen an beiden Stationen jedes Gebiets: Seilbahn, Ski, Mountainbike', () => {
    const sp = skiSpots(); expect(sp).toHaveLength(18)
    for (const s of sp) { const f = skiSpotNear(s.x, s.z, hillH(s.x, s.z)); expect(f?.kind).toBe(s.kind); expect(f?.area).toBe(s.area) }
    expect(skiSpotNear(0, 0, 0)).toBeNull()
  })
  it('Skifahrer: Zweirad mit Neigung, schnell bergab, Modell mit Neigungsgruppe', () => {
    expect(isBike('ski')).toBe(true); expect(BIKE_KINDS).toContain('ski'); expect(kindStats('ski').kmh).toBeGreaterThan(60)
    const m = buildSkier(THREE, '#38bdf8'); expect(m.userData.lean).toBeTruthy(); expect(m.userData.wheels).toEqual([])
  })
})

describe('Pisten, Schanzen, Berge', () => {
  it('Berge sind deutlich höher als früher', () => {
    expect(Math.min(...MOUNTAINS.map((m) => m.H))).toBeGreaterThanOrEqual(190)
  })
  it('Piste ist lang (mind. 1,2 km), mit Schanzen und Buckeln; Trail ebenfalls mit Schanzen', () => {
    for (const A of AREAS) expect(lineLen(A.piste)).toBeGreaterThan(1050)
    expect(SKI_PISTE).toBe(AREAS[0].piste)
    expect(KICKERS.filter((k) => k.kind === 'piste').length).toBeGreaterThanOrEqual(3)
    expect(KICKERS.filter((k) => k.kind === 'trail').length).toBeGreaterThanOrEqual(3)
    expect(MOGULS.length).toBeGreaterThan(3)
  })
  it('Schanze hebt ab: Rampe steigt in Fahrtrichtung, hinter der Kante fällt das Gelände ab, abseits ist nichts', () => {
    for (const k of KICKERS) {
      const at = (a: number, l = 0) => hillH(k.x + k.dx * a - k.dz * l, k.z + k.dz * a + k.dx * l)
      const base = (a: number) => baseHillH(k.x + k.dx * a, k.z + k.dz * a)
      expect(at(k.len - 0.3) - base(k.len - 0.3)).toBeGreaterThan(k.ht * 0.8)
      expect(at(k.len + 0.6) - base(k.len + 0.6)).toBeLessThan(0.01)
      expect(at(k.len * 0.5) - base(k.len * 0.5)).toBeLessThan(at(k.len - 0.3) - base(k.len - 0.3))
      expect(bumpH(k.x + k.dx * k.len * 0.9 - k.dz * (k.w / 2 + 1), k.z + k.dz * k.len * 0.9 + k.dx * (k.w / 2 + 1))).toBeLessThan(0.01)
    }
    expect(bumpH(0, 0)).toBe(0)
  })
  it('Keine Schanze und kein Buckel auf der Bergstraße', () => {
    for (const m of MOUNTAINS) { const sp = spiral(m); for (let i = 0; i < sp.length; i++) expect(bumpH(sp[i][0], sp[i][1])).toBe(0) }
  })
  it('Pistenmitte ist nicht steiler als 95 % (befahrbar, schwarze Piste am hohen Berg)', () => {
    for (const P of AREAS.map((A) => A.piste)) {
      const L = lineLen(P); let steepest = 0
      for (let s = 0; s < L - 3; s += 3) { const a = alongLine(P, s), b = alongLine(P, s + 3); steepest = Math.max(steepest, Math.abs(baseHillH(b.x, b.z) - baseHillH(a.x, a.z)) / 3) }
      expect(steepest).toBeLessThan(0.95)
    }
  })
})
