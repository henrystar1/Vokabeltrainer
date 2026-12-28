import { expect, it } from 'vitest'
import { copDrive, type BotMem } from './chase'
import { Verkehr, neueFahrt, ort } from './verkehr'
import { CITY } from './city'
import { inLakeArea } from './lake'
import { TRACKS, buildTrack } from './track'
import { startCar, statsFor, stepCar } from './physics'
const track = buildTrack(TRACKS[13]), st = statsFor('roadster', 195), start = () => startCar(track, 0)
it('Verfolgung über die Straßen: ohne Schleudern in Häuser, auf der rechten Seite', () => {
  const P = CITY.pitch, sum = { off: 0, links: 0, flips: 0, reset: 0, dist: 0, n: 0, dmg: 0, back: 0, spin: 0 }
  for (let s = 0; s < 8; s++) {
    let r = s * 7919 + 13; const rnd = () => (r = (r * 16807) % 2147483647) / 2147483647
    const V = new Verkehr(P), ok = (_a: unknown, b: { i: number; j: number }) => Math.abs(b.i) < 5 && Math.abs(b.j) < 5 && !inLakeArea(b.i * P, b.j * P, 10)
    const f = neueFahrt({ i: (s % 5) - 2, j: (s % 3) - 1 }, (s % 4) as 0, 5, P, 4.6, 2, 15), me = {}
    let car = { ...start(), x: ((s * 2) % 7 - 3) * P, z: ((s * 3) % 5 - 2) * P, h: 0, v: 0 }; const mem: BotMem = { stuck: 0, off: rnd() * 4 - 1.5, sicht: true }; let ls = 0
    for (let k = 0; k < 60 * 40; k++) {
      V.uhr(1 / 60); V.tick(f, 1 / 60, [], ok, { v0: 21, a: 6, ich: me, pick: rnd }); const t = ort(f), d = copDrive(car, { x: t.x, z: t.z, lvl: 0, y: 0 }, mem, 1 / 60)
      if (d.reset) { sum.reset++; car = { ...car, ...d.reset, v: 0 } } if ((mem.back ?? 0) > 0) sum.back++
      const h0 = car.h; car = stepCar(car, { ...d.inp, fly: false, chase: true } as never, 1 / 60, track, st, true)
      const dx = Math.abs(car.x - Math.round(car.x / P) * P), dz = Math.abs(car.z - Math.round(car.z / P) * P); if (dx > 12 && dz > 12) sum.off++
      if (dx < 12 && dz > 20) { const q = car.x - Math.round(car.x / P) * P; if (Math.cos(car.h) * q > 1 && Math.abs(Math.cos(car.h)) > 0.8) sum.links++ }
      const sg = Math.sign((car.h - h0) * 1e4 | 0); if (sg && ls && sg !== ls) sum.flips++; if (sg) ls = sg; if (Math.abs(car.h - h0) > 0.05) sum.spin++
      if (k > 600) { sum.dist += Math.hypot(car.x - t.x, car.z - t.z); sum.n++ }
    }
    sum.dmg += car.dmg
  }
  expect(sum.dmg).toBeLessThan(120); expect(sum.reset).toBeLessThan(3); expect(sum.off / sum.n).toBeLessThan(0.03); expect(sum.links / sum.n).toBeLessThan(0.04); expect(sum.dist / sum.n).toBeLessThan(260)
})
