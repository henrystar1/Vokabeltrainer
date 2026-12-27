import { describe, expect, it } from 'vitest'
import { aelterer, videoArt } from './clip'
import { GameChat, liesClip } from './store'

const gut = { id: `vc${'a'.repeat(24)}`, los: 'b'.repeat(24), n: 9_000_000, s: 61.4, t: 'video/mp4' }
describe('Clip der letzten Minute', () => {
  it('nimmt das ältere der beiden Bänder', () => { expect(aelterer([])).toBe(-1); expect(aelterer([{ seit: 50 }, { seit: 10 }])).toBe(1) })
  it('nur Videos, nur sinnvolle Verweise', () => {
    expect(videoArt('video/webm;codecs=vp8')).toBe('video/webm'); expect(videoArt('text/html')).toBeNull(); expect(liesClip(gut)?.s).toBe(61)
    for (const x of [null, 'x', { ...gut, t: 'text/html' }, { ...gut, id: 'fremd' }, { ...gut, n: 9e9 }, { ...gut, n: 0 }, { ...gut, los: '<b>' }]) expect(liesClip(x)).toBeNull()
  })
  it('durch die Leitung geht nur der Verweis', () => {
    const c = new GameChat(), weg: unknown[] = []; c.connect({ me: 'a', name: 'A', send: (_t, _e, p) => { weg.push(p); return true }, people: () => [{ id: 'b', name: 'Bea' }] }); expect(c.sayClip('', liesClip(gut)!)).toBe(true); expect(JSON.stringify(weg).length).toBeLessThan(300); expect(c.lines[0].clip?.n).toBe(9_000_000)
    c.receive('tx', { u: 'b', to: '', m: '🎬 Clip', c: gut }); expect(c.lines[1].clip?.id).toBe(gut.id); c.receive('tx', { u: 'b', to: '', m: 'Hallo', c: { id: 1 } }); expect(c.lines[2].clip).toBeUndefined()
  })
})
