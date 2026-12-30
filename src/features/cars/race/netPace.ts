/** Sendetakt der Stadt: Supabase erlaubt im Gratis-Tarif 100 Nachrichten je Sekunde für alle zusammen, und jede Nachricht zählt einmal beim Senden und einmal je Empfänger.
 *  Bei n Leuten kostet eine Positionsmeldung also n; senden alle mit Takt f, sind das n · n · f. Deshalb: je mehr Leute, desto seltener – und im Stand oder allein fast gar nicht. */
export const NET_BUDGET = 72, NET_FAST = 12, NET_SLOW = 0.8, NET_IDLE = 1
/** Meldungen je Sekunde. `others`: Mitspielende, `near`: jemand in Sichtweite, `moving`: ich bewege mich, `busy`: ich steuere auch Polizei oder Bots */
export function netRate(i: { others: number; near: boolean; moving: boolean; busy?: boolean; /** gedrosselt, weil der Server wegen zu vieler Nachrichten getrennt hat */ slow?: boolean }): number {
  const n = i.others + 1, share = (NET_BUDGET * (i.slow ? 0.5 : 1)) / (n * n)
  if (i.others === 0 || (!i.moving && !i.busy)) return NET_IDLE
  return Math.max(NET_SLOW, Math.min(i.near ? NET_FAST : 4, share))
}
/** Nachrichten je Sekunde in der ganzen Lobby, wenn sich alle bewegen (Grundlage für die Tests) */
export const lobbyLoad = (players: number, rate = netRate({ others: players - 1, near: true, moving: true })): number => players * players * rate

/** Sammelt Meldungen über Polizei, Bots und geparkte Autos (nur die neueste je Teil) und hängt sie an die eigene Positionsmeldung */
export class Outbox {
  private m = new Map<string, Record<string, unknown>>()
  put(p: Record<string, unknown>): void { this.m.set(String(p.u), p) }
  get size(): number { return this.m.size }
  take(max = 40): Array<Record<string, unknown>> { const o: Array<Record<string, unknown>> = []; for (const [k, v] of this.m) { if (o.length >= max) break; o.push(v); this.m.delete(k) } return o }
}
/** Wartezeit vor dem n-ten neuen Verbindungsversuch (ms), mit Zufall, damit nicht alle gleichzeitig anklopfen */
export const retryWait = (n: number, rnd = Math.random()): number => Math.min(15000, 800 * 2 ** Math.min(n, 5)) * (0.7 + 0.6 * rnd)

/** Bremse für alles, was über den Spiel-Server geht. Der trennt alle, sobald die Lobby zusammen über 100 Nachrichten je Sekunde kommt. Früher war nur die eigene Position gebremst,
 *  Schüsse, Polizei, Züge oder Raub kamen obendrauf: getrennt, neu verbunden, wieder getrennt. Jetzt teilen sich alle Meldungen ein Guthaben; was nicht passt, wartet kurz und geht gebündelt raus. */
export class SbPace<T> {
  private tok = 4; private at = -1; private f = 1
  readonly q: T[] = []
  constructor(private budget = 74) {}
  /** erlaubte Nachrichten je Sekunde für dieses Gerät bei n Leuten */
  rate(n: number): number { return Math.max(0.7, (this.budget * this.f) / (n * n)) }
  private fill(t: number, n: number): void { const dt = this.at < 0 ? 0 : Math.max(0, t - this.at) / 1000; this.at = t; this.f = Math.min(1, this.f + dt / 600); const r = this.rate(n); this.tok = Math.min(Math.max(1.5, Math.min(5, r * 0.5)), this.tok + dt * r) }
  /** Darf jetzt eine Nachricht raus? Zieht sie dann auch ab */
  take(t: number, n: number): boolean { this.fill(t, n); if (this.tok < 1) return false; this.tok--; return true }
  /** Der Server hat getrennt: halb so viel senden, über zehn Minuten langsam wieder mehr */
  limit(): void { this.f = Math.max(0.15, this.f * 0.5) }
  get kraft(): number { return this.f }
}
