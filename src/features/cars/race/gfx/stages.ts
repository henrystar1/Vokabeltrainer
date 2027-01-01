/** Gestaffelter Aufbau: Das Nötige steht sofort, der Rest der Welt kommt in kleinen Stücken zwischen den Bildern dazu. Ein Auftrag darf weitere Aufträge zurückgeben (die kommen als Nächstes dran). */
export type Job = () => void | Job[]
export class Stages {
  private q: Job[] = []
  private all = 0
  private made = 0
  private end: Array<() => void> = []
  private tries = new Map<Job, number>()
  /** vor jedem Auftrag: liefert, wie man halb Gebautes wieder wegräumt */
  snap: (() => () => void) | null = null
  /** wird vor einem neuen Versuch gerufen: Platz schaffen */
  knapp: (() => void) | null = null
  private spaet: Job[] = []
  /** gescheiterte Aufträge noch einmal einreihen (später, wenn wieder Platz ist); true, wenn es welche gab */
  nachholen(): boolean { if (!this.spaet.length) return false; for (const j of this.spaet) this.tries.set(j, 2); this.q.push(...this.spaet); this.all += this.spaet.length; this.failed -= this.spaet.length; this.spaet = []; return true }
  /** Aufträge, die auch nach drei Versuchen nicht gingen (Anzeige im Protokoll) */
  failed = 0
  /** längster Auftrag am Stück (für den Absturzbericht): Nummer und Dauer in ms */
  lahm = { nr: 0, ms: 0 }
  add(...j: Job[]): void { this.q.push(...j); this.all += j.length }
  /** läuft, sobald alles fertig ist */
  onDone(f: () => void): void { if (this.done) f(); else this.end.push(f) }
  get done(): boolean { return this.q.length === 0 }
  get progress(): number { return this.all ? this.made / this.all : 1 }
  /** Arbeitet höchstens etwa `ms` lang (mindestens ein Auftrag); true, wenn etwas gebaut wurde */
  step(ms: number, clock: () => number = () => performance.now()): boolean {
    if (!this.q.length) return false
    const t = clock()
    do {
      const job = this.q.shift()!, undo = this.snap?.(), j0 = clock()
      try {
        const more = job(); this.made++
        if (more?.length) { this.q.unshift(...more); this.all += more.length }
      } catch (e) {
        // z. B. Speicher knapp (iPad): Reste weg und am Ende noch einmal – sonst fehlte das Teil, und man führe gegen etwas Unsichtbares
        undo?.(); const n = (this.tries.get(job) ?? 0) + 1; this.tries.set(job, n); this.knapp?.()
        if (n < 3) this.q.push(job); else { this.made++; this.failed++; this.spaet.push(job); console.warn('Bauauftrag ging nicht', e) }
      }
      const js = clock() - j0; if (js > this.lahm.ms) this.lahm = { nr: this.made, ms: Math.round(js) }
    } while (this.q.length && clock() - t < ms)
    if (!this.q.length) { const l = this.end; this.end = []; for (const f of l) f() }
    return true
  }
}
