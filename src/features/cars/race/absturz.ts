/** Absturzbericht: Das Spiel schreibt jede Sekunde mit, wo man ist und was man gerade getan hat. Bei einem Fehler, einem Hänger oder wenn die Seite einfach weg war, wird daraus ein Bericht, mit dem man den Fehler nachstellen kann. Nur Spieldaten, keine Nachrichten. */
export interface Lage { x: number; y: number; z: number; h: number; lvl: number; wie: string; fps: number; msg: string }
export interface Bericht { art: 'fehler' | 'haenger' | 'weg' | 'selbst'; zeit: number; version: number; text: string; stapel: string; lagen: Lage[]; spur: string[]; geraet: string }
const LAUF = 'vt-lauf', LETZT = 'vt-absturz', MAX = 1900
export const TITEL: Record<Bericht['art'], string> = { fehler: 'Im Spiel ist ein Fehler passiert', haenger: 'Das Spiel hat gehangen', weg: 'Letztes Mal ist das Spiel abgestürzt', selbst: 'Bericht über ein Problem' }
const kurz = (s: string, n: number) => (s.length > n ? `${s.slice(0, n - 1)}…` : s)
/** Fehlerstapel ohne Adressen, nur Datei und Zeile */
export const stapelKurz = (s: string): string => s.split('\n').map((l) => l.trim().replace(/https?:\/\/[^\s)]*\/([^/\s)?]+)(\?[^\s):]*)?/g, '$1')).filter(Boolean).slice(0, 9).join('\n')
/** Text zum Verschicken, passt immer in eine Meldung */
export function alsText(b: Bericht): string {
  const t = new Date(b.zeit), p = (n: number) => String(n).padStart(2, '0'), kopf = `[Absturzbericht] ${TITEL[b.art]}\nUpdate ${b.version} · ${p(t.getDate())}.${p(t.getMonth() + 1)}. ${p(t.getHours())}:${p(t.getMinutes())}:${p(t.getSeconds())} · ${kurz(b.geraet, 150)}\n${kurz(b.text, 260)}`
  const l = b.lagen.slice(-5).map((q) => `x ${q.x} y ${q.y} z ${q.z} h ${q.h} E${q.lvl} ${q.wie} ${q.fps}fps`).join('\n'), st = b.stapel ? `\nStapel:\n${kurz(b.stapel, 620)}` : '', ort = `\nOrt:\n${l}`; let sp = b.spur.slice(-24).join(' | '); const rest = MAX - kopf.length - st.length - ort.length - 12; if (sp.length > rest) sp = `…${sp.slice(-Math.max(0, rest - 1))}`
  return `${kopf}${st}${ort}\nZuletzt: ${sp}`.slice(0, MAX)
}
export function liesBericht(x: unknown): Bericht | null { const b = x as Partial<Bericht> | null; return b && typeof b === 'object' && typeof b.zeit === 'number' && typeof b.text === 'string' && !!b.art && b.art in TITEL ? { art: b.art, zeit: b.zeit, version: Number(b.version) || 0, text: b.text, stapel: typeof b.stapel === 'string' ? b.stapel : '', lagen: Array.isArray(b.lagen) ? b.lagen.slice(-8) : [], spur: Array.isArray(b.spur) ? b.spur.filter((s): s is string => typeof s === 'string').slice(-30) : [], geraet: typeof b.geraet === 'string' ? b.geraet : '' } : null }
const lies = (k: string): Bericht | null => { try { return liesBericht(JSON.parse(localStorage.getItem(k) ?? 'null')) } catch { return null } }
const schreib = (k: string, b: Bericht | null) => { try { if (b) localStorage.setItem(k, JSON.stringify(b)); else localStorage.removeItem(k) } catch { /* egal */ } }
export const letzterBericht = (): Bericht | null => lies(LETZT)
export class Fahrtenschreiber {
  private lagen: Lage[] = []; private spur: string[] = []; private t = 0; private letzt = 0; private gemeldet = new Set<string>(); private wach = true; private sicht: () => void; private raus: () => void; private fehlerW: (e: ErrorEvent) => void; private taste: (e: KeyboardEvent) => void; private klick: (e: MouseEvent) => void
  /** Bericht vom letzten Mal, falls das Spiel nicht ordentlich beendet wurde */ readonly vorher: Bericht | null
  constructor(private version: number, private geraet: string, private lage: () => Lage, private melde: (b: Bericht) => void) {
    const q = lies(LAUF); this.vorher = q ? { ...q, art: 'weg', text: 'Das Spiel wurde nicht normal beendet: Es ist eingefroren, oder der Browser hat die Seite geschlossen (zum Beispiel zu wenig Speicher).' } : null; if (this.vorher) schreib(LETZT, this.vorher); schreib(LAUF, null)
    this.sicht = () => { this.wach = !document.hidden; this.letzt = 0; if (document.hidden) schreib(LAUF, null) }; this.raus = () => schreib(LAUF, null); this.fehlerW = (e) => { if (e.message && !/ResizeObserver|Script error/i.test(e.message)) this.fehler(e.error ?? e.message) }
    this.taste = (e) => { if (!e.repeat && !(e.target instanceof HTMLInputElement || e.target instanceof HTMLTextAreaElement)) this.merke(e.key === ' ' ? 'Leertaste' : e.key) }; this.klick = (e) => { const b = (e.target as Element | null)?.closest?.('button'); if (b) this.merke(`[${b.getAttribute('aria-label') ?? b.textContent ?? '?'}]`) }
    window.addEventListener('keydown', this.taste, true); window.addEventListener('click', this.klick, true); document.addEventListener('visibilitychange', this.sicht); window.addEventListener('pagehide', this.raus); window.addEventListener('error', this.fehlerW)
  }
  private bau(art: Bericht['art'], text: string, stapel = ''): Bericht { let l = this.lagen; try { l = [...l, this.lage()] } catch { /* Lage selbst kaputt */ } return { art, zeit: Date.now(), version: this.version, text, stapel, lagen: l.slice(-8), spur: this.spur.slice(-30), geraet: this.geraet } }
  /** etwas ist passiert (Taste, Meldung, Aktion) */
  merke(s: string): void { const q = kurz(s.replace(/\s+/g, ' '), 60); if (this.spur[this.spur.length - 1] === q) return; this.spur.push(q); if (this.spur.length > 40) this.spur.shift() }
  /** jedes Bild; `jetzt` in ms. Beim Laden (`laden`) ist eine Pause kein Absturz: nur mitschreiben, nicht stören. `dazu` steht im Bericht hinter der Meldung. */
  bild(jetzt: number, laden = false, dazu?: () => string): void {
    if (this.letzt && this.wach && laden && jetzt - this.letzt > 2000) this.merke(`Laden stand ${((jetzt - this.letzt) / 1000).toFixed(1)} s${dazu ? `, ${dazu()}` : ''}`)
    else if (this.letzt && this.wach && jetzt - this.letzt > 6000) { const s = Math.round((jetzt - this.letzt) / 1000), b = this.bau('haenger', `Das Bild stand ${s} Sekunden lang still.${dazu ? ` ${dazu()}` : ''}`); schreib(LETZT, b); this.melde(b) } this.letzt = jetzt
    if (jetzt - this.t < 1000) return; this.t = jetzt; const l = this.lage(); this.lagen.push(l); if (this.lagen.length > 8) this.lagen.shift(); if (this.wach) schreib(LAUF, this.bau('weg', 'läuft'))
  }
  fehler(e: unknown): Bericht | null { const t = String((e as Error)?.message ?? e).slice(0, 300); if (this.gemeldet.has(t)) return null; this.gemeldet.add(t); const b = this.bau('fehler', t, stapelKurz(String((e as Error)?.stack ?? ''))); schreib(LETZT, b); return b }
  selbst(): Bericht { const b = this.bau('selbst', 'Von Hand erstellt.'); schreib(LETZT, b); return b }
  ende(): void { window.removeEventListener('keydown', this.taste, true); window.removeEventListener('click', this.klick, true); document.removeEventListener('visibilitychange', this.sicht); window.removeEventListener('pagehide', this.raus); window.removeEventListener('error', this.fehlerW); schreib(LAUF, null) }
}
