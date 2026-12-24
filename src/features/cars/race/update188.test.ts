import { describe, expect, it } from 'vitest'
import * as THREE from 'three'
import { CITY, city } from './city'
import { stepWalker, newWalker } from './foot'
import { Stages } from './gfx/stages'
import { buildFront, frontOf, isHome } from './houseFronts'
import { JACK, besideCar, jackAt } from './jack'
import { GUARD, guardState, newJail, pickLock, tickJail } from './jail'
import { pois } from './poi'
import { GO_R, QUESTS, startQuest, stepOf, tickQuest, type QuestCtx } from './quests'
import { buildSkier, putOnSkis } from './skiMesh'
import { chooseToward, nodePos, planNext, type TDir, type TNode } from './traffic'
import { makeWalkerModel } from './walkerMesh'

const ctx = (o: Partial<QuestCtx> = {}): QuestCtx => ({ x: 0, z: 0, place: () => ({ x: 500, z: 0 }), hot: false, robbed: new Set(), loot: { bank: 0, jewel: 0 }, need: { bank: 3, jewel: 3 }, hunted: false, stars: 0, busted: false, ko: false, ski: null, ...o })

describe('Aufträge', () => {
  it('Kassensturz: ausrauben, entkommen, Anteil abgeben', () => {
    let r = startQuest('kiosk')
    expect(tickQuest(r, ctx(), 0.1).ev).toBeNull()
    let q = tickQuest(r, ctx({ robbed: new Set(['shop']) }), 0.1); expect(q.ev?.ev).toBe('step'); r = q.r
    for (let i = 0; i < 50; i++) { q = tickQuest(r, ctx({ hunted: true, stars: 2 }), 0.1); expect(q.ev).toBeNull(); r = q.r }
    for (let i = 0; i < 15 && stepOf(r)?.t === 'escape'; i++) r = tickQuest(r, ctx(), 0.1).r
    expect(stepOf(r)?.t).toBe('go')
    expect(tickQuest(r, ctx({ x: 500 - GO_R + 1 }), 0.1).ev?.ev).toBe('done')
  })
  it('scheitert bei Festnahme und abgelaufener Zeit', () => {
    expect(tickQuest(startQuest('auto'), ctx({ busted: true }), 0.1).ev?.ev).toBe('fail')
    expect(tickQuest({ ...startQuest('kurier'), left: 0.05 }, ctx(), 0.1).ev?.ev).toBe('fail')
  })
  it('das geklaute Auto muss mitgebracht werden', () => { const r = { ...startQuest('auto'), i: 2 }; expect(tickQuest(r, ctx({ x: 500 }), 0.1).ev).toBeNull(); expect(tickQuest(r, ctx({ x: 500, hot: true }), 0.1).ev?.ev).toBe('done') })
  it('jeder Laden im Auftrag hat eine Kasse', () => { for (const q of QUESTS) for (const s of q.steps) if (s.t === 'rob') expect(pois().find((p) => p.kind === s.poi)?.till, s.poi).toBeTruthy() })
})
describe('Gefängnis', () => {
  it('Zellen liegen in der Wache, Tür als Hindernis', () => { const p = pois().find((q) => q.kind === 'police')!; expect(p.cells).toHaveLength(3); for (const c of p.cells!) { expect(Math.abs(c.x - p.b.x)).toBeLessThan(p.b.w / 2); expect(Math.abs(c.z - p.b.z)).toBeLessThan(p.b.d / 2); expect(p.solids).toContain(c.gate) } })
  it('Strafe läuft ab, Schloss knacken klappt nur ohne Wärter', () => {
    let j = newJail(0, 2), n = 0; while (!tickJail(j, 0.5).free && n++ < 200) j = tickJail(j, 0.5).j; expect(n).toBeLessThan(110)
    j = { ...newJail(0, 2), t: GUARD.every - 0.5, pick: 0.6 }; expect(guardState(j.t)).toBe('schaut'); const e = pickLock(j); expect(e.ev).toBe('erwischt'); expect(e.j.pick).toBe(0)
    j = { ...newJail(0, 2), t: 1, pick: 0.95 }; expect(pickLock(j).ev).toBe('offen')
  })
})
describe('Autos klauen und Verkehr', () => {
  it('Ablauf: Tür auf, Fahrer raus, einsteigen, Tür zu', () => { expect(jackAt(0).pull).toBe(-1); expect(jackAt(JACK.open).door).toBeCloseTo(1); expect(jackAt(JACK.pull).pull).toBe(1); expect(jackAt(JACK.end)).toMatchObject({ done: true, enter: 1 }); expect(besideCar({ x: 0, z: 0, h: 0 }, 2)).toEqual({ x: 2, z: 0 }) })
  it('jedes Auto kommt an sein eigenes Ziel', () => {
    for (const goal of [{ i: 4, j: -3 }, { i: -5, j: 5 }] as TNode[]) {
      let n: TNode = { i: 0, j: 0 }, d: TDir = 0, k = 0
      while (Math.abs(n.i - goal.i) + Math.abs(n.j - goal.j) > 1 && k++ < 400) { const p = planNext(n, d, (_, b) => Math.abs(b.i) < 7 && Math.abs(b.j) < 7, CITY.pitch, undefined, goal); n = p.node; d = p.dir }
      expect(k).toBeLessThan(400)
    }
    expect(chooseToward({ i: 0, j: 0 }, 0, { i: 9, j: 0 }, () => true, () => 0.5)).toBe(1); expect(nodePos({ i: 1, j: 0 }, 120).x).toBe(120)
  })
})
describe('Häuser, Ski und Start', () => {
  it('jedes Wohnhaus hat auf jeder Etage Fenster und wächst nicht über seine Wände hinaus', () => {
    let tris = 0, n = 0
    for (const b of city().buildings) {
      if (!isHome(b)) continue
      const F = frontOf(b), g = { pos: [] as number[], nor: [] as number[], col: [] as number[], idx: [] as number[] }, extra: typeof F.wins = []; buildFront(b, F, g, extra); tris += g.idx.length / 3; n++
      const top = Math.max(...F.wins.map((w) => w.y + w.h / 2)); expect(b.h - top).toBeLessThan(5.2)
      let out = 0, fin = true; for (let i = 0; i < g.pos.length; i += 3) { out = Math.max(out, Math.abs(g.pos[i] - b.x)); fin &&= Number.isFinite(g.pos[i + 1]) }
      expect(out).toBeLessThan(b.w / 2 + 1.7); expect(fin).toBe(true)
    }
    expect(n).toBeGreaterThan(50); expect(tris / n).toBeLessThan(9000)
  })
  it('auf den Ski steht die eigene Figur', () => { const s = buildSkier(THREE, '#38bdf8'), w = makeWalkerModel(THREE, '#ff0000'); putOnSkis(THREE, s, w); expect(w.parent).toBe(s.userData.rider); const bb = new THREE.Box3().setFromObject(w); expect(bb.min.y).toBeGreaterThan(-0.15); expect(bb.max.y).toBeLessThan(2) })
  it('Seitschritt: rechts ist bei Blick nach +z die −x-Seite', () => { const w = newWalker(6, 60, 0, 0), q = stepWalker(w, { fwd: false, back: false, left: false, right: false, side: 1 }, 0.2); expect(q.x).toBeLessThan(6); expect(q.h).toBe(0) })
  it('Bauabschnitte laufen in Häppchen und melden das Ende', () => { const s = new Stages(), out: number[] = []; s.add(() => { out.push(1) }); s.add(() => { out.push(2) }); s.onDone(() => out.push(3)); for (let i = 0; i < 20 && !s.done; i++) s.step(1); expect(out).toEqual([1, 2, 3]) })
})
