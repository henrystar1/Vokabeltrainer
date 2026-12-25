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
