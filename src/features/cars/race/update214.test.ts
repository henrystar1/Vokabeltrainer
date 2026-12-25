import { describe, expect, it } from 'vitest'
import { NO_PROBE, NetLog, explain, probe, report, verdict, type NetView } from './netDiag'
import { lobbyLoad, netRate } from './netPace'
import { RaceNet } from './raceNet'

const V: NetView = { sb: false, mode: 'peer', all: 0, direct: 0, broker: false, onLine: true, down: 5000, cause: null, ping: 0, load: 0, events: [], probe: NO_PROBE }
describe('Verbindungs-Diagnose', () => {
  it('übersetzt die Meldungen', () => {
    expect(explain('CHANNEL_ERROR', 'tenant_events').who).toBe('limit'); expect(explain('CHANNEL_ERROR', 'too_many_connections').short).toContain('voll'); expect(explain('CHANNEL_ERROR', 'socket closed: 1006').short).toBe('Leitung abgerissen')
    expect(explain('TIMED_OUT').who).toBe('server'); expect(explain('CHANNEL_ERROR', 'egal', false).who).toBe('du'); expect(explain('CLOSED').who).toBe('unklar'); expect(explain('', 'heartbeat timeout').short).toBe('Leitung hängt')
  })
  it('prüft jede Station einzeln', async () => {
    const f = (bad: RegExp, code = 200) => (u: string) => (bad.test(u) ? Promise.reject(new Error('weg')) : Promise.resolve({ status: u.includes('auth') ? code : 200, json: () => Promise.resolve({ status: { description: 'All Systems Operational' } }) } as unknown as Response))
    const o = { site: 'https://a/', game: 'https://b', key: 'k' }
    const a = await probe({ ...o, f: f(/health/) }); expect(a.game).toBe(-1); expect(a.web).toBeGreaterThanOrEqual(0); expect(a.status).toBe('All Systems Operational'); expect(verdict({ ...V, probe: a })).toMatchObject({ who: 'server', title: 'Der Spiel-Server ist nicht erreichbar' })
    expect(verdict({ ...V, probe: await probe({ ...o, f: f(/./) }) }).who).toBe('du'); expect(verdict({ ...V, probe: await probe({ ...o, f: f(/^$/, 540) }) }).who).toBe('pause')
  })
  it('Urteil: fehlende Direktverbindung ist kein Fehler, Direktverbindung ohne Server läuft weiter', () => {
    expect(verdict({ ...V, sb: true, all: 3, direct: 1 }).who).toBe('ok'); expect(verdict({ ...V, all: 2, direct: 2 }).title).toContain('Direktverbindung läuft'); expect(verdict({ ...V, onLine: false }).who).toBe('du'); expect(verdict({ ...V, cause: explain('', 'tenant_events') }).who).toBe('limit')
  })
  it('Protokoll fasst Wiederholungen zusammen und bleibt kurz, der Bericht enthält keinen Schlüssel', () => {
    let t = 0; const l = new NetLog(() => t); l.add('a', true); l.add('a', true); expect(l.events).toHaveLength(1); t = 70000; l.add('a', true); expect(l.events).toHaveLength(2); for (let i = 0; i < 90; i++) l.add(`x${i}`, false); expect(l.events).toHaveLength(40)
    expect(report({ ...V, events: l.events }, 214, 'Test')).toContain('Update 214')
  })
})
describe('Sendetakt', () => {
  it('bis 10 Leute unter dem Limit von 100 Nachrichten je Sekunde', () => { for (let n = 1; n <= 10; n++) expect(lobbyLoad(n)).toBeLessThan(100) })
  it('nach einer Drosselung nur halb so oft', () => { const i = { others: 4, near: true, moving: true }; expect(netRate({ ...i, slow: true })).toBeCloseTo(netRate(i) / 2) })
  it('Last wird aus gesendeten und empfangenen Nachrichten geschätzt', () => {
    let t = 0; const n = new RaceNet({ me: 'a', now: () => t, sendSb: () => undefined, sbUp: () => true, deliver: () => undefined, change: () => undefined, makePeer: () => Promise.reject(new Error('x')) }); n.load()
    for (let i = 0; i < 20; i++) { t += 100; n.sendPos({ u: 'a' }, true); n.fromSb('r', { u: 'b', _f: 'b', _n: i }) } expect(n.load()).toBe(40)
  })
})
