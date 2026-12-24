/** Gestaffelter Aufbau: Das Nötige steht sofort, der Rest der Welt kommt in kleinen Stücken zwischen den Bildern dazu. Ein Auftrag darf weitere Aufträge zurückgeben (die kommen als Nächstes dran). */
export type Job = () => void | Job[]
export class Stages {
  private q: Job[] = []
  private all = 0
  private made = 0
  private end: Array<() => void> = []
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
      const more = this.q.shift()!(); this.made++
      if (more?.length) { this.q.unshift(...more); this.all += more.length }
    } while (this.q.length && clock() - t < ms)
    if (!this.q.length) { const l = this.end; this.end = []; for (const f of l) f() }
    return true
  }
}
