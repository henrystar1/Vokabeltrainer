import { expect, it } from 'vitest'
import { FRACHTER, SHIP, SHIP_X, DECK, portPush, portTop, lageVon } from './port'
import { inSea } from './lake'
import { MINEN, SCHIFFE, rumpfStoss, CB, deckTop, deckPush, vomSchiff } from './meer'
import { TAKT, allesFrei, anlegen, fahrplan, frachterTick, gibFrei, haken, hub, inRumpf, steuern, tafel, uebernimm, LADUNG, HUB, kaiPlatz, deckPlatz, PLAETZE } from './frachter'
const ecken = (p: { x: number; z: number; h: number }) => [-1, 0, 1].flatMap((s) => [-1, -0.5, 0, 0.5, 1].map((f) => vomSchiff({ ...p, art: 'frachter', v: 0 }, s * 17, f * 94)))
it('Schiffe fahren ohne Sprung, nur im Wasser, nicht durch Schiffe oder Minen', () => {
  const ids = FRACHTER.map((f) => f.id); let weg = 0
  for (let t = 0; t < TAKT * 2; t += 2) {
    const ps = ids.map((i) => fahrplan(i, t).pose); if (ps.some((p) => !p.fest)) weg++
    ps.forEach((p, i) => {
      const n = fahrplan(ids[i], t + 0.1).pose; if (p.da && n.da) { expect(Math.hypot(n.x - p.x, n.z - p.z), `${ids[i]} ${t}`).toBeLessThan(3); expect(Math.abs(Math.atan2(Math.sin(n.h - p.h), Math.cos(n.h - p.h)))).toBeLessThan(0.05) }
      if (!p.da || p.x > 2300) return
      for (const e of ecken(p)) { expect(inSea(e.x, e.z), `${ids[i]} t${t} ${e.x | 0},${e.z | 0}`).toBe(true); for (const s of Object.values(SCHIFFE)) expect(rumpfStoss(s, e.x, e.z, 1), `${ids[i]} ${t} ${s.art}`).toBeNull(); ps.forEach((q, j) => { if (i !== j && q.da) expect(inRumpf({ ...FRACHTER[j], ...q }, e.x, e.z), `${ids[i]}/${ids[j]} ${t}`).toBe(false) }) }
      for (const m of MINEN) expect(inRumpf({ ...FRACHTER[i], ...p }, m.x, m.z), `Mine ${ids[i]} ${t} ${m.x | 0},${m.z | 0}`).toBe(false)
    })
  }
  expect(weg / TAKT).toBeGreaterThan(0.9) // es ist fast immer ein Schiff unterwegs
})
it('Deck, Reling und Brücke fahren mit', () => {
  allesFrei(); uebernimm('nord', { x: 1300, z: 100, h: 1, v: 5 }, 'ich', true, 10); frachterTick(10, 0.02, { x: 1300, z: 100 }); const f = lageVon('nord'); expect(f.fest).toBe(false)
  const p = vomSchiff({ art: 'frachter', ...f }, 0, -65); expect(portTop(p.x, p.z, DECK.top)).toBe(DECK.top)
  const r = vomSchiff({ art: 'frachter', ...f }, 17.6, -65), s = portPush(r.x, r.z, DECK.top)!; expect(s).not.toBeNull(); expect(Math.hypot(r.x + s.nx * s.depth - f.x, r.z + s.nz * s.depth - f.z)).toBeLessThan(Math.hypot(r.x - f.x, r.z - f.z))
  const b = vomSchiff({ art: 'frachter', ...f }, 0, CB.z0 + 3); expect(deckTop(b.x, b.z, CB.y)).toBe(CB.y); expect(deckPush(b.x, b.z, CB.y)).toBeNull()
  expect(portTop(SHIP_X, 440 - 65, DECK.top)).toBe(-Infinity) // Liegeplatz ist leer
  gibFrei('nord', 11); frachterTick(20, 0.02, { x: 0, z: 0 }); expect(Math.abs(lageVon('nord').x - 1300) > 1).toBe(true); allesFrei()
})
it('Kran bringt Container vom Schiff auf den Kai und zurück', () => {
  for (let i = 0; i < LADUNG; i++) { const a = haken({ n: i, u: 0.2, rueck: false, aktiv: true }, 220), b = haken({ n: i, u: 0.739, rueck: false, aktiv: true }, 220); expect(a.last && b.last).toBe(true); expect(Math.hypot(a.x - deckPlatz(i, 220).x, a.z - deckPlatz(i, 220).z)).toBeLessThan(0.01); expect(b.y).toBeCloseTo(kaiPlatz(i, 220).y, 1) }
  expect(hub(10 + HUB * 12.5).n).toBe(LADUNG); expect(hub(10 + HUB * 26).n).toBe(0); expect(hub(10 + HUB * 26)).toMatchObject({ aktiv: false }); expect(10 + HUB * 26).toBeLessThan(440)
})
it('Steuern: träge, prallt ab; Schlepper bringen es genau an den Platz', () => {
  let q = { x: 1500, z: 0, h: -Math.PI / 2, v: 0 }; for (let i = 0; i < 60 * 20; i++) q = steuern(q, { gas: 1, dreh: 0 }, 1 / 60, (x, z) => inSea(x, z, 2)).q; expect(q.v).toBeGreaterThan(12); expect(q.x).toBeLessThan(1400)
  let hit = 0; for (let i = 0; i < 60 * 60; i++) { const s = steuern(q, { gas: 1, dreh: 0 }, 1 / 60, (x, z) => inSea(x, z, 2)); q = s.q; hit = Math.max(hit, s.hit) } expect(hit).toBeGreaterThan(5); expect(q.x).toBeGreaterThan(830 + SHIP.len / 2 - 5)
  const e = anlegen({ x: 940, z: 260, h: -1.2 }, 220, 1); expect(e).toMatchObject({ x: SHIP_X, z: 220 }); expect(Math.abs(e.h)).toBe(0)
  expect(tafel(100).length).toBe(4); expect(tafel(100).every((r) => PLAETZE.some((p) => p.nr === r.platz))).toBe(true)
})
