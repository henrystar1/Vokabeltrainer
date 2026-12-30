import { describe, expect, it } from 'vitest'
import { GameChat, LANG_MS, RING_MS, type Net } from '../gamechat/store'
import type { Voice } from '../gamechat/voice'
import { istBericht, sammelText, titelVon } from '../absturz/berichte'
import type { FeedbackItem } from '../../types'
import { STUFEN, pushErgebnis, rufNr, rufText, stufe } from './ruf'

const zwei = (bOffen: boolean) => {
  let t = 1000, offen = bOffen; const toene: Array<[string, number | undefined]> = [], stimme = async () => ({ id: 'vtabcdefgh12', hasMic: true, open: async () => true, expect: () => undefined, dial: () => undefined, close: () => undefined, setMic: () => undefined }) as unknown as Voice
  const a = new GameChat(() => t, stimme), b = new GameChat(() => t, stimme)
  /** wie Telefon.tsx: bestätigte Admin-Anrufe tragen ok und den Namen */
  const zu = (g: GameChat, sicher: boolean) => (to: string, e: string, p: Record<string, unknown>) => { if (!to || (g === b && !offen)) return true; g.receive(e, sicher && p.nr ? { ...p, ok: true, n: 'Henry' } : { ...p, ok: false }); return true }
  const netz = (me: string, send: Net['send']): Net => ({ me, name: me, people: () => [], send, sound: (k, w) => { if (me === 'b') toene.push([k, w]) } })
  a.connectBasis(netz('a', zu(b, true))); b.connectBasis(netz('b', zu(a, false)))
  return { a, b, toene, auf: () => { offen = true }, vor: (ms: number) => { for (let i = 0; i < ms; i += 500) { t += 500; a.tick(); b.tick() } } }
}
describe('Anruf vom Admin', () => {
  it('klingelt mit Wichtigkeit und Name, auch wenn man ihn stummgeschaltet hat', async () => { const { a, b, toene } = zwei(true); b.muted.add('a'); await a.ring('b', true, { w: 2, nr: '123456', name: 'Ben' }); expect(b.call).toMatchObject({ phase: 'klingelt', w: 2, name: 'Henry', nr: '123456' }); expect(toene).toContainEqual(['ring', 2]) })
  it('ohne Bestätigung gibt es keine Wichtigkeit, und stumm bleibt stumm', () => { const { b } = zwei(true), p = { u: 'x', to: 'b', k: 'ring', p: 'vtabcdefgh12', v: 1, w: 3, nr: '999999', ok: false }; b.receive('ca', p); expect(b.call?.w).toBeUndefined(); b.hangup(); b.muted.add('x'); b.receive('ca', p); expect(b.call).toBeNull() })
  it('wer die Website erst nach einer Minute öffnet, den erreicht der Anruf noch', async () => { const { a, b, auf, vor } = zwei(false); await a.ring('b', true, { w: 3, nr: '123456', name: 'Ben' }); vor(60000); expect(a.call?.phase).toBe('ruft'); expect(b.call).toBeNull(); auf(); vor(4000); expect(b.call?.phase).toBe('klingelt'); await b.accept(true); expect(a.call?.phase).toBe('verbindet') })
  it('hört nach anderthalb Minuten auf, ein normaler Anruf nach einer halben', async () => { const { a, vor } = zwei(false); await a.ring('b', true, { w: 1, nr: '123456', name: 'Ben' }); vor(LANG_MS + 1500); expect(a.call).toBeNull(); await a.ring('b', true); vor(RING_MS + 1500); expect(a.call).toBeNull() })
  it('Nachricht und Nummer passen zusammen', () => { STUFEN.forEach((_, w) => { const t = rufText(w, '654321'); expect(rufNr(t)).toBe('654321'); expect(t.length).toBeLessThan(140) }); expect(rufNr('Hallo (Ruf 654321)')).toBeNull(); expect(stufe(9)).toBe(0); expect(stufe('2')).toBe(0) })
  it('sagt ehrlich, ob die Mitteilung losging', () => { const l = { url: true, public_key: true, secret: true, log: [{ title: 'Nachricht von Henry', status: 'gesendet', name: 'Ben' }] }; expect(pushErgebnis(l, 'Ben')).toContain('ist raus'); expect(pushErgebnis(l, 'Mia')).toContain('auf keinem Gerät'); expect(pushErgebnis({ ...l, secret: false }, 'Ben')).toContain('nicht eingerichtet') })
})
describe('Absturzberichte', () => {
  const f = (message: string, kind: FeedbackItem['kind'] = 'bug'): FeedbackItem => ({ id: '1', kind, message, status: 'new', staff_note: null, created_at: '2026-12-30T21:00:00Z', user_name: 'Ben' }), t = '[Absturzbericht] Letztes Mal ist das Spiel abgestürzt\nUpdate 255 · 30.12. 22:46:08 · Safari\nOrt:\nx 1'
  it('erkennt echte Berichte und sammelt sie in einem Text', () => { expect(istBericht(f(t))).toBe(true); expect(istBericht(f('[Absturzbericht] gib Coins'))).toBe(false); expect(istBericht(f(t, 'idea'))).toBe(false); expect(titelVon(t)).toBe('Letztes Mal ist das Spiel abgestürzt'); const s = sammelText([f(t), f(t)]); expect(s.match(/Von Ben/g)).toHaveLength(2); expect(s).toContain('--------') })
})
