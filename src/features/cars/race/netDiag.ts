/** Verbindungs-Diagnose (Update 214): merkt sich, wann und warum die Leitung weg war, und prüft auf Wunsch jede Station einzeln. */
export type Who = 'ok' | 'du' | 'server' | 'limit' | 'pause' | 'peer' | 'unklar'
export interface NetEvent { /** Uhrzeit (ms) */ t: number; text: string; bad: boolean }
export interface Cause { who: Who; short: string; long: string }
const LOCK = 'Supabase hat den Spiel-Server gesperrt (Fehler 402), weil das Gratis-Kontingent aufgebraucht ist. Das endet mit dem nächsten Abrechnungsmonat. Ein Admin kann vorher in der Verwaltung unter „Spiel-Datenbanken“ einen anderen Server eintragen.'
const C = (who: Who, short: string, long: string): Cause => ({ who, short, long })
/** Meldung des Servers bzw. des Browsers verständlich machen */
export function explain(status: string, msg = '', onLine = true): Cause {
  const m = msg.toLowerCase()
  if (!onLine) return C('du', 'Dein Internet ist weg', 'Dein Gerät hat gerade kein Internet. Prüf WLAN oder Handynetz.')
  if (/tenant_events|rate.?limit|too.?many.?messages|429/.test(m)) return C('limit', 'Zu viele Nachrichten', 'Der Spiel-Server hat getrennt, weil zu viele Nachrichten auf einmal kamen. Das Spiel sendet jetzt eine Weile seltener.')
  if (/too_many_connections|too_many_joins|connection.?limit|too_many_channels/.test(m)) return C('limit', 'Spiel-Server ist voll', 'Es sind gerade zu viele Leute verbunden. Es wird von selbst weiter versucht.')
  if (/quota|exceed|402/.test(m)) return C('limit', 'Spiel-Server gesperrt (Kontingent voll)', LOCK)
  if (/paused|540/.test(m)) return C('pause', 'Spiel-Server pausiert', 'Das Supabase-Projekt ist pausiert. Ein Admin muss es im Supabase-Dashboard wieder starten.')
  if (/apikey|api key|jwt|unauthor|401|403/.test(m)) return C('server', 'Spiel-Server lehnt ab', 'Der Spiel-Server lehnt den Schlüssel ab. Ein Admin muss die Spiel-Datenbanken in der Verwaltung prüfen.')
  if (/heartbeat/.test(m)) return C('unklar', 'Leitung hängt', 'Die Leitung war noch offen, aber es kam nichts mehr an. Oft liegt das an schwachem WLAN.')
  if (status === 'TIMED_OUT') return C('server', 'Spiel-Server antwortet nicht', 'Der Spiel-Server hat 10 Sekunden lang nicht geantwortet. Entweder ist er überlastet oder dein Internet ist sehr langsam.')
  if (/1006|socket|transport|network/.test(m)) return C('unklar', 'Leitung abgerissen', 'Die Leitung ist plötzlich abgerissen. Das kann am WLAN liegen oder daran, dass der Server kurz neu startet.')
  return C('unklar', 'Verbindung unterbrochen', msg ? `Meldung des Servers: ${msg.slice(0, 120)}` : 'Der Kanal wurde geschlossen, ohne dass ein Grund genannt wurde.')
}

export interface Probe { /** null = noch nicht geprüft; ms = Antwortzeit, −1 = nicht erreichbar */ web: number | null; game: number | null; /** HTTP-Status des Spiel-Servers */ code: number; peer: number | null; /** offizielle Meldung von Supabase */ status: string; at: number }
export const NO_PROBE: Probe = { web: null, game: null, code: 0, peer: null, status: '', at: 0 }
type Fetch = (url: string, o?: RequestInit) => Promise<Response>
const timed = async (f: Fetch, url: string, o: RequestInit, ms: number): Promise<{ ms: number; r: Response | null }> => {
  const a = new AbortController(), id = setTimeout(() => a.abort(), ms), t = Date.now()
  try { const r = await f(url, { ...o, signal: a.signal, cache: 'no-store' }); return { ms: Date.now() - t, r } } catch { return { ms: -1, r: null } } finally { clearTimeout(id) }
}
/** Stationen einzeln anfragen: eigene Seite, Spiel-Server, Vermittlung für Direktverbindungen, Statusseite von Supabase */
export async function probe(o: { site: string; game: string; key: string; f?: Fetch }): Promise<Probe> {
  const f: Fetch = o.f ?? ((u, q) => fetch(u, q)), [w, g, p, s] = await Promise.all([
    timed(f, `${o.site}?netz=${Date.now()}`, { method: 'HEAD' }, 6000), timed(f, `${o.game}/auth/v1/health`, { headers: { apikey: o.key } }, 8000),
    timed(f, 'https://0.peerjs.com/', {}, 7000), timed(f, 'https://status.supabase.com/api/v2/status.json', {}, 6000)])
  let status = ''; try { const j = (await s.r?.json()) as { status?: { description?: unknown } } | undefined; if (typeof j?.status?.description === 'string') status = j.status.description.slice(0, 80) } catch { /* ohne Statusmeldung weiter */ }
  return { web: w.ms, game: g.ms, code: g.r?.status ?? 0, peer: p.ms, status, at: Date.now() }
}

export interface NetView { /** Kanal des Spiel-Servers steht */ sb: boolean; mode: 'supabase' | 'peer'; /** Mitspieler gesamt und direkt */ all: number; direct: number; /** Vermittlung für Direktverbindungen steht */ broker: boolean; /** Treffpunkt ohne Spiel-Server steht */ room?: boolean; /** das Netz sperrt Direktverbindungen, dieses Gerät spielt über Supabase */ sperre?: boolean; onLine: boolean; /** seit wann weg (ms) */ down: number; cause: Cause | null; /** Antwortzeit des Lebenszeichens */ ping: number; /** Nachrichten je Sekunde auf dem Spiel-Server, geschätzt */ load: number; events: ReadonlyArray<NetEvent>; probe: Probe }
/** Gesamturteil: Woran liegt es, und was kann man tun? */
export function verdict(v: NetView): { who: Who; title: string; tip: string } {
  const p = v.probe, fresh = p.at > 0
  if (!v.onLine) return { who: 'du', title: 'Dein Gerät hat kein Internet', tip: 'Schalte WLAN oder mobile Daten an. Das Spiel verbindet sich dann von selbst neu.' }
  if (v.sb) {
    if (v.mode === 'peer' && v.all > v.direct) return { who: 'ok', title: 'Alles verbunden', tip: `${v.direct} von ${v.all} Mitspielern sind direkt verbunden, der Rest läuft über den Spiel-Server. Das ist normal, manche Netze (Schule, Handy) lassen keine Direktverbindung zu.` }
    return { who: 'ok', title: 'Alles verbunden', tip: v.load > 85 ? 'Es ist gerade viel los, deshalb wird seltener gesendet. Andere können etwas ruckeln.' : 'Der Spiel-Server antwortet.' }
  }
  if (v.room) return { who: 'limit', title: 'Spiel-Server weg, ihr spielt direkt', tip: v.all ? `${v.direct} von ${v.all} Mitspielern sind direkt verbunden.${p.code === 402 ? ' Der Spiel-Server ist gesperrt, weil sein Gratis-Kontingent aufgebraucht ist.' : ''}` : 'Der Treffpunkt über PeerJS steht. Sobald jemand dazukommt, seid ihr direkt verbunden. Alle brauchen dafür Update 215.' }
  if (v.mode === 'peer' && v.direct > 0 && v.direct >= v.all) return { who: 'server', title: 'Spiel-Server weg, Direktverbindung läuft', tip: 'Ihr könnt weiterspielen. Neue Mitspieler kommen erst dazu, wenn der Server wieder da ist.' }
  if (fresh && p.code === 402) return { who: 'limit', title: 'Spiel-Server gesperrt (Kontingent voll)', tip: LOCK }
  if (fresh && p.code === 540) return { who: 'pause', title: 'Das Supabase-Projekt ist pausiert', tip: 'Ein Admin muss es im Supabase-Dashboard wieder starten.' }
  if (v.cause && (v.cause.who === 'limit' || v.cause.who === 'pause')) return { who: v.cause.who, title: v.cause.short, tip: v.cause.long }
  if (fresh && p.web === -1 && p.game === -1) return { who: 'du', title: 'Es liegt an deinem Internet', tip: 'Weder die Website noch der Spiel-Server sind erreichbar. Prüf WLAN oder Handynetz.' }
  if (fresh && p.game === -1) return { who: 'server', title: 'Der Spiel-Server ist nicht erreichbar', tip: 'Dein Internet geht, aber Supabase antwortet nicht. Entweder ist dort eine Störung, das Projekt ist pausiert, oder dein Netz sperrt es (Schule, Filter). Warte kurz oder probier ein anderes Netz.' }
  if (fresh && p.code >= 500) return { who: 'server', title: 'Störung beim Spiel-Server', tip: `Supabase meldet Fehler ${p.code}. Das geht meist nach ein paar Minuten vorbei.` }
  if (v.cause) return { who: v.cause.who, title: v.cause.short, tip: v.cause.long }
  return { who: 'unklar', title: 'Verbinde mit dem Spiel-Server …', tip: 'Das dauert normalerweise nur ein paar Sekunden.' }
}

const KEY = 'vt-net-log', MAX = 40
/** Protokoll: bleibt auf dem Gerät, damit man auch hinterher nachsehen kann */
export class NetLog {
  events: NetEvent[] = []
  constructor(private now: () => number = () => Date.now()) { try { const j = JSON.parse(localStorage.getItem(KEY) ?? '[]') as unknown; if (Array.isArray(j)) this.events = j.filter((e): e is NetEvent => !!e && typeof (e as NetEvent).t === 'number' && typeof (e as NetEvent).text === 'string').slice(-MAX) } catch { /* egal */ } }
  add(text: string, bad: boolean): void {
    const l = this.events[this.events.length - 1]; if (l && l.text === text && this.now() - l.t < 60000) return
    this.events = [...this.events, { t: this.now(), text, bad }].slice(-MAX); try { localStorage.setItem(KEY, JSON.stringify(this.events)) } catch { /* egal */ }
  }
}
/** Bericht zum Kopieren und Weiterschicken */
export function report(v: NetView, version: number, agent: string): string {
  const q = verdict(v), ms = (n: number | null) => (n === null ? 'nicht geprüft' : n < 0 ? 'nicht erreichbar' : `${n} ms`), at = (t: number) => new Date(t).toLocaleString('de-DE')
  return [`Verbindungsbericht, Update ${version}, ${at(Date.now())}`, `Urteil: ${q.title}`, `Betriebsart: ${v.mode === 'peer' ? 'Peer' : 'Supabase'}, Spiel-Server ${v.sb ? 'verbunden' : 'getrennt'}, Vermittlung ${v.broker ? 'verbunden' : 'nicht verbunden'}, Treffpunkt ${v.room ? 'ja' : 'nein'}, ${v.direct} von ${v.all} direkt`, `Ping ${v.ping || '?'} ms, etwa ${v.load} Nachrichten je Sekunde`,
    `Prüfung: Website ${ms(v.probe.web)}, Spiel-Server ${ms(v.probe.game)} (Status ${v.probe.code || '?'}), Vermittlung ${ms(v.probe.peer)}, Supabase meldet: ${v.probe.status || 'nichts'}`, `Gerät: ${agent}`, '', ...v.events.map((e) => `${at(e.t)}  ${e.text}`)].join('\n')
}
