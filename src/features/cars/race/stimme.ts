import { fernEingabe } from '../../gamechat/fern'
/** „Lumi“, die Stimme der Stadt: sagt Wichtiges an (Polizei, Raketen, wenig Leben) und hört auf Wunsch auf Sprachbefehle. Gesprochen wird mit der Stimme des Geräts. */
export interface Lage { sterne: number; /** verfolgt, aber gerade nicht gesehen */ sucht: boolean; hp: number; anzug: boolean; /** Anzug vollständig angelegt */ bereit: boolean; hoehe: number; rakete: boolean; ko: boolean; knast: boolean }
export const LAGE0: Lage = { sterne: 0, sucht: false, hp: 100, anzug: false, bereit: false, hoehe: 0, rakete: false, ko: false, knast: false }
export interface Spruch { k: string; t: string; /** 2 = sofort, unterbricht anderes */ p: 0 | 1 | 2; /** Pause in Sekunden, bis derselbe Spruch wieder kommt */ pause: number }
const S = (k: string, p: Spruch['p'], pause: number, ...t: string[]) => (n: number): Spruch => ({ k, p, pause, t: t[n % t.length] })
const T = {
  jagd: S('jagd', 1, 20, 'Die Polizei verfolgt dich.', 'Achtung, die Polizei ist hinter dir her.', 'Blaulicht hinter dir. Gib Gas.'),
  mehr: S('mehr', 1, 14, 'Die Polizei holt Verstärkung.', 'Noch ein Stern. Es kommen mehr Streifen.'),
  gross: S('gross', 1, 40, 'Großeinsatz. Jetzt suchen dich alle.', 'Spezialeinheit ist unterwegs. Das wird ernst.'),
  weg: S('weg', 1, 15, 'Sie haben dich verloren. Bleib in Deckung.', 'Kein Sichtkontakt mehr. Halt dich versteckt.'),
  gesehen: S('gesehen', 1, 18, 'Sie haben dich wieder entdeckt.', 'Sichtkontakt. Sie kommen.'),
  frei: S('frei', 1, 10, 'Du bist entkommen. Gut gemacht.', 'Die Luft ist rein.'),
  wenig: S('wenig', 2, 25, 'Du bist schwer verletzt. Such Deckung.', 'Wenig Leben. Zieh dich zurück.'),
  rakete: S('rakete', 2, 6, 'Rakete im Anflug. Ausweichen!', 'Achtung, Rakete!'),
  ko: S('ko', 1, 20, 'Das war knapp daneben. Beim nächsten Mal klappt es.', 'Kurze Pause. Gleich geht es weiter.'),
  knast: S('knast', 1, 30, 'Willkommen im Gefängnis. Ich warte draußen.', 'Erwischt. Zeit zum Nachdenken.'),
  an: S('an', 1, 8, 'Hallo, ich bin Lumi. Alle Systeme laufen.', 'Anzug sitzt. Bereit zum Abheben.', 'Lumi ist online. Wohin fliegen wir?'),
  aus: S('aus', 0, 8, 'Anzug aus. Bis gleich.'),
  hoch: S('hoch', 0, 90, 'Tausend Meter. Schöne Aussicht.', 'Sehr hoch hier oben. Denk an den Rückweg.'),
}
/** Was gibt es seit dem letzten Blick Neues zu sagen? */
export function neues(a: Lage, b: Lage, n = 0): Spruch[] {
  const o: Spruch[] = []; if (b.knast && !a.knast) return [T.knast(n)]; if (b.knast) return []; if (b.ko && !a.ko) return [T.ko(n)]; if (b.ko) return []
  if (b.rakete && !a.rakete) o.push(T.rakete(n)); if (b.hp < 30 && b.hp > 0 && a.hp >= 30) o.push(T.wenig(n))
  if (b.sterne > 0 && a.sterne === 0) o.push(b.sterne >= 4 ? T.gross(n) : T.jagd(n)); else if (b.sterne > a.sterne) o.push(b.sterne >= 5 && a.sterne < 5 ? T.gross(n) : T.mehr(n)); else if (b.sterne === 0 && a.sterne > 0) o.push(T.frei(n))
  else if (b.sterne > 0 && b.sucht !== a.sucht) o.push(b.sucht ? T.weg(n) : T.gesehen(n))
  if (b.bereit && !a.bereit) o.push(T.an(n)); if (!b.anzug && a.anzug) o.push(T.aus(n)); if (b.anzug && b.hoehe > 1000 && a.hoehe <= 1000) o.push(T.hoch(n)); return o
}
/** Kurzer Bericht auf Nachfrage */
export const bericht = (l: Lage, feinde: number): string => `${l.sterne ? `${l.sterne} ${l.sterne === 1 ? 'Stern' : 'Sterne'}, ${feinde ? `${feinde} Verfolger in der Nähe` : 'niemand in der Nähe'}` : 'Keine Polizei'}. Leben ${Math.round(l.hp)}. ${l.hoehe > 3 ? `Höhe ${Math.round(l.hoehe)} Meter.` : 'Du bist am Boden.'}`

export type Befehl = 'stumm' | 'mikro' | 'clip' | 'clipsenden' | 'karte' | 'scan' | 'status' | 'anzug' | 'anzugaus' | 'landen' | 'ruhe' | 'hilfe'
const REGELN: ReadonlyArray<[Befehl, RegExp]> = [
  ['clipsenden', /(clip|klip|video|aufnahme)\S* .*(send|schick|teil)|(send|schick|teil)\S* .*(clip|klip|video|aufnahme)/], ['clip', /\b(clip|klip|aufnahme|video)\b/], ['stumm', /stumm|mute|mikro\S* aus/], ['mikro', /mikro\S* an|laut schalten|mich hören/],
  ['ruhe', /\b(ruhe|sei still|leise)\b/], ['anzugaus', /anzug (aus|weg|ablegen)|ausziehen/], ['anzug', /anzug/], ['landen', /\bland(e|en|ung)?\b|runter/], ['scan', /scan|such\S* (gegner|feinde|polizei)|wo sind/], ['karte', /karte|navi/], ['status', /status|bericht|wie sieht/], ['hilfe', /hilfe|was kannst du/],
]
/** Satz verstehen: mit dem Namen „Lumi“ davor immer, ohne Namen nur, wenn er sehr kurz ist (sonst löst normales Reden etwas aus) */
export function befehl(satz: string): Befehl | null {
  const t = satz.toLowerCase().replace(/[.,!?]/g, ' ').replace(/\s+/g, ' ').trim(), name = /\b(lumi|lumie|lumy|blumi|loomi|lumia)\b/, da = name.test(t), rest = t.replace(name, ' ').replace(/\b(hey|hallo|ok|okay)\b/g, ' ').replace(/\s+/g, ' ').trim()
  if (!rest || (!da && rest.split(' ').length > 2)) return null; return REGELN.find(([, r]) => r.test(rest))?.[0] ?? null
}

const KEY = 'vt-lumi'
type Rec = { lang: string; continuous: boolean; interimResults: boolean; onresult: ((e: { resultIndex: number; results: ArrayLike<ArrayLike<{ transcript: string }> & { isFinal: boolean }> }) => void) | null; onend: (() => void) | null; onerror: ((e: { error: string }) => void) | null; start: () => void; stop: () => void; abort: () => void }
export class Lumi {
  an = (() => { try { return localStorage.getItem(KEY) !== '0' } catch { return true } })()
  /** hört auf Befehle */
  hoert = false
  /** letzte Zeile zum Mitlesen */
  zeile = ''; bis = 0; version = 0
  onBefehl: (b: Befehl) => void = () => undefined
  onHinweis: (t: string) => void = () => undefined
  private zuletzt = new Map<string, number>(); private subs = new Set<() => void>(); private rec: Rec | null = null; private n = 0; private spricht = 0
  constructor(private jetzt: () => number = () => performance.now()) {}
  subscribe = (f: () => void): (() => void) => { this.subs.add(f); return () => { this.subs.delete(f) } }
  snapshot = (): number => this.version
  private bump(): void { this.version++; for (const f of [...this.subs]) f() }
  setAn(v: boolean): void { this.an = v; try { localStorage.setItem(KEY, v ? '1' : '0') } catch { /* egal */ } if (!v) this.still(); this.bump() }
  still(): void { try { speechSynthesis.cancel() } catch { /* gibt es hier nicht */ } this.zeile = ''; this.spricht = 0 }
  private stimme(): SpeechSynthesisVoice | null { const l = speechSynthesis.getVoices().filter((v) => v.lang.toLowerCase().startsWith('de')); return l.find((v) => /natural|premium|enhanced|google/i.test(v.name)) ?? l.find((v) => /anna|petra|katja|helena/i.test(v.name)) ?? l[0] ?? null }
  sag(s: Spruch): boolean {
    const t = this.jetzt(); if (!this.an || t < (this.zuletzt.get(s.k) ?? -1e9) + s.pause * 1000 || (s.p < 2 && t < this.spricht - (s.p ? 1200 : 0))) return false
    this.zuletzt.set(s.k, t); const dauer = 900 + s.t.length * 62; this.spricht = t + dauer; this.zeile = s.t; this.bis = t + dauer + 1600; this.bump()
    try { if (typeof speechSynthesis === 'undefined') return true; if (s.p === 2) speechSynthesis.cancel(); const u = new SpeechSynthesisUtterance(s.t), v = this.stimme(); u.lang = 'de-DE'; if (v) u.voice = v; u.rate = s.p === 2 ? 1.18 : 1.06; u.pitch = 1.08; u.volume = 0.9; u.onend = () => { this.spricht = Math.min(this.spricht, this.jetzt()) }; speechSynthesis.speak(u) } catch { /* nur Text */ } return true
  }
  frei(k: string, t: string, p: Spruch['p'] = 1): void { this.sag({ k, t, p, pause: 0.5 }) }
  sieh(a: Lage, b: Lage): void { for (const s of neues(a, b, this.n)) if (this.sag(s)) { this.n++; break } }
  static hoerbar(): boolean { return typeof window !== 'undefined' && ('SpeechRecognition' in window || 'webkitSpeechRecognition' in window) }
  /** Zuhören ein- oder ausschalten; nur nach einem Tipp der Person */
  hoer(an: boolean): void {
    if (!an) { this.hoert = false; const r = this.rec; this.rec = null; try { r?.abort() } catch { /* egal */ } this.bump(); return }
    if (this.hoert || fernEingabe()) return; const W = window as unknown as { SpeechRecognition?: new () => Rec; webkitSpeechRecognition?: new () => Rec }, C = W.SpeechRecognition ?? W.webkitSpeechRecognition; if (!C) { this.onHinweis('Dieser Browser versteht leider keine Sprachbefehle.'); return }
    const r = new C(); this.rec = r; r.lang = 'de-DE'; r.continuous = true; r.interimResults = false; let kurz = 0, seit = this.jetzt()
    r.onresult = (e) => { if (this.jetzt() < this.spricht) return; for (let i = e.resultIndex; i < e.results.length; i++) { const q = e.results[i]; if (!q.isFinal) continue; const b = befehl(q[0].transcript); if (b) this.onBefehl(b) } }
    r.onerror = (e) => { if (e.error === 'not-allowed' || e.error === 'service-not-allowed' || e.error === 'audio-capture') { this.hoer(false); this.onHinweis('Lumi darf nicht zuhören. Erlaube das Mikrofon im Browser.') } else if (e.error === 'network') { this.hoer(false); this.onHinweis('Die Spracherkennung ist gerade nicht erreichbar.') } }
    // Browser beenden das Zuhören nach einer Pause von selbst: wieder starten, aber nicht endlos
    r.onend = () => { if (this.rec !== r) return; kurz = this.jetzt() - seit < 1500 ? kurz + 1 : 0; if (kurz > 5) { this.hoer(false); return } seit = this.jetzt(); window.setTimeout(() => { if (this.rec === r) try { r.start() } catch { /* läuft noch */ } }, 300) }
    try { r.start(); this.hoert = true; this.bump() } catch { this.rec = null; this.onHinweis('Zuhören klappt gerade nicht.') }
  }
  ende(): void { this.hoer(false); this.still(); this.onBefehl = () => undefined; this.onHinweis = () => undefined }
}
export const lumi = new Lumi()
