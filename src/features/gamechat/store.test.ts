import { describe, expect, it } from 'vitest'
import { ALL, GameChat, TEXT_MAX, type Net } from './store'
import type { Voice } from './voice'

const pair = () => {
  let t = 1000; const now = () => t, sent: Array<[string, string]> = [], v = (id: string) => ({ id, hasMic: true, onLive: () => undefined, onEnd: () => undefined, open: () => Promise.resolve(true), expect: () => undefined, dial: () => undefined, setMic: () => undefined, close: () => undefined }) as unknown as Voice
  const a = new GameChat(now, () => Promise.resolve(v('vtaaaaaaaaaa'))), b = new GameChat(now, () => Promise.resolve(v('vtbbbbbbbbbb'))), c = new GameChat(now)
  const all = { a, b, c } as Record<string, GameChat>, people = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }, { id: 'c', name: 'Cem' }]
  const net = (me: string): Net => ({ me, name: me, people: () => people.filter((p) => p.id !== me), send: (to, e, p) => { sent.push([to, e]); for (const k of Object.keys(all)) if (k !== me) all[k].receive(e, p); return true } })
  for (const k of Object.keys(all)) all[k].connect(net(k))
  return { a, b, c, sent, step: (ms: number) => { t += ms; a.tick(); b.tick() } }
}
describe('Nachrichten in der Stadt', () => {
  it('an alle kommt bei allen an, privat nur bei einem; der Name kommt aus der Spielerliste', () => {
    const { a, b, c } = pair(); a.say(ALL, ' Hallo\n\nzusammen '); a.say('b', 'geheim')
    expect(b.lines.map((l) => [l.name, l.chat, l.text])).toEqual([['Ada', '', 'Hallo zusammen'], ['Ada', 'a', 'geheim']]); expect(c.lines).toHaveLength(1)
    expect(b.unreadAll).toBe(2); expect(b.banners).toHaveLength(2); b.view('a'); expect(b.unreadAll).toBe(1); expect(b.banners).toHaveLength(1)
  })
  it('leer, zu lang, zu viel, stumm', () => {
    const { a, b, step } = pair(); expect(a.say(ALL, '  ')).toBe(false); a.say(ALL, 'x'.repeat(900)); expect(b.lines[0].text).toHaveLength(TEXT_MAX)
    for (let i = 0; i < 20; i++) a.say(ALL, `n${i}`); expect(b.lines).toHaveLength(8); step(11000); a.say(ALL, 'wieder'); expect(b.lines).toHaveLength(9); b.mute('a', true); a.say(ALL, 'weg'); expect(b.lines).toHaveLength(9)
  })
})
describe('Anrufe', () => {
  it('klingeln, annehmen, auflegen', async () => {
    const { a, b } = pair(); await a.ring('b', true); expect(b.call?.phase).toBe('klingelt'); await b.accept(false); expect(a.call?.phase).toBe('verbindet'); expect(b.call?.mic).toBe(false); a.hangup(); expect(b.call).toBeNull(); expect(a.call).toBeNull()
  })
  it('besetzt, abgelehnt und keine Antwort', async () => {
    const { a, b, c, step } = pair(); await a.ring('b', true); c.receive('ca', { u: 'b', to: 'c', k: 'ring', p: 'x' }); expect(c.call).toBeNull()
    b.decline(); expect(a.call).toBeNull(); expect(a.banners.at(-1)?.text).toContain('geht nicht ran'); await a.ring('b', false); for (let i = 0; i < 20; i++) step(3100); expect(a.call).toBeNull(); expect(b.call).toBeNull()
  })
  it('klappt auf der ganzen Website: einer ist in der Stadt, einer nicht, und der Anruf bleibt beim Verlassen der Stadt', async () => {
    let t = 1000; const v = (id: string) => ({ id, hasMic: true, onLive: () => undefined, onEnd: () => undefined, open: () => Promise.resolve(true), expect: () => undefined, dial: () => undefined, setMic: () => undefined, close: () => undefined }) as unknown as Voice
    const a = new GameChat(() => t, () => Promise.resolve(v('vtaaaaaaaaaa'))), b = new GameChat(() => t, () => Promise.resolve(v('vtbbbbbbbbbb'))), wer = { a, b } as Record<string, GameChat>, namen = [{ id: 'a', name: 'Ada' }, { id: 'b', name: 'Ben' }]
    const basis = (me: string): Net => ({ me, name: me, people: () => namen.filter((p) => p.id !== me), send: (to, e, p) => { wer[to].receive(e, p); return true } }); a.connectBasis(basis('a')); b.connectBasis(basis('b'))
    a.connect({ me: 'a', name: 'a', people: () => [], send: () => true }); expect(a.people()).toHaveLength(1); expect(a.inStadt).toBe(true); expect(b.inStadt).toBe(false)
    await a.ring('b', true); expect(b.call).toMatchObject({ phase: 'klingelt', name: 'Ada' }); await b.accept(true); expect(a.call?.phase).toBe('verbindet'); a.connect(null); expect(a.call).not.toBeNull(); a.hangup(); expect(b.call).toBeNull()
    expect(a.say('b', 'Hallo')).toBe(true); expect(b.lines[0].text).toBe('Hallo'); expect(a.say(ALL, 'alle')).toBe(false)
    await a.ring('b', true); t += 10000; b.tick(); expect(b.call).toBeNull()
  })
})
