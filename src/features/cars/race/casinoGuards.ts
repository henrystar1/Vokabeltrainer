import type * as T from 'three'
import { CHIEF, CS, GUARDS, guardOn, guardOut, lookOf, notices, zoneOf, type CasinoJob } from './casino'

/** Was die Wachen vom Spiel brauchen (Figuren bauen, zielen, schießen) */
export interface GuardCtx {
  make: (chief: boolean, i: number) => T.Group
  pose: (m: T.Group, ph: number, sp: number, aim: boolean) => void
  /** Schuss von (x, y, z) auf den Spieler */
  shoot: (x: number, y: number, z: number, dist: number) => void
  say: (t: string) => void
}
interface Man { m: T.Group; u: number; v: number; h: number; ph: number; /** wie lange er jemanden schon sieht (s) */ see: number; hot: boolean; hits: number }
/** Bereich, in dem sich eine Wache bewegen darf (kanonisch) */
const ROOM: Record<string, [number, number, number, number]> = { saal: [-24.6, -10.5, -0.6, 2], gang: [CS.hall.u0 + 0.8, CS.hall.u1 - 0.8, CS.hall.v0 + 0.6, CS.hall.v1 - 0.6], hof: [-26, 40, 23, 56], tresor: [0, 0, 0, 0] }
/** Sekunden, bis eine Wache nach dem Entdecken Alarm schlägt */
export const CALL_S = 5

/** Sicherheitsleute im Casino: stehen Wache, bemerken einen, schießen und schlagen Alarm, wenn man sie nicht schnell ausschaltet */
export class CasinoGuards {
  men: Array<Man | null> = GUARDS.map(() => null)
  private cd = 0
  private call = 0
  private card: T.Object3D | null = null
  constructor(private THREE: typeof T, private scene: T.Scene, private b: { x: number; z: number }, private c: GuardCtx) {}
  drop(): void { for (const q of this.men) if (q) this.scene.remove(q.m); this.men = GUARDS.map(() => null); if (this.card) { this.scene.remove(this.card); this.card = null } this.call = 0; this.cd = 0 }
  /** Schüsse in der Nähe: alle im selben Raum wissen Bescheid */
  alert(u: number, v: number): void { const z = zoneOf(u, v); this.men.forEach((q, i) => { if (q && GUARDS[i].zone === z) q.hot = true }) }
  /** Ausgeschaltete Wache liegt hier (Schlüsselkarte) */
  cardAt(): { u: number; v: number } | null { const q = this.men[CHIEF]; return q ? { u: q.u, v: q.v } : { u: GUARDS[CHIEF].u, v: GUARDS[CHIEF].v } }
  /** Wachen, die man von (u, v) aus treffen kann */
  targets(j: CasinoJob | null, u: number, v: number): Array<{ i: number; x: number; z: number }> {
    const z = zoneOf(u, v), l: Array<{ i: number; x: number; z: number }> = []
    if (j) this.men.forEach((q, i) => { if (q && guardOn(j, i) && (GUARDS[i].zone === z || Math.hypot(q.u - u, q.v - v) < 4)) l.push({ i, x: this.b.x + q.u, z: this.b.z + q.v }) })
    return l
  }
  /** Treffer mit Schaden n (wie bei Polizisten); true = ausgeschaltet */
  /** steht ahnungslos da? */
  calm(i: number): boolean { const q = this.men[i]; return !!q && !q.hot }
  hit(i: number, n: number): boolean { const q = this.men[i]; if (!q) return false; q.hot = true; q.hits += n; return q.hits >= GUARDS[i].hp }
  /** Ein Bild weiter. `me` = Spieler (kanonisch) oder null. Liefert 'alarm', wenn eine Wache Alarm schlägt */
  tick(dt: number, j: CasinoJob | null, near: boolean, y: number, me: { u: number; v: number; up: number } | null): 'alarm' | null {
    if (!near) { if (this.men.some(Boolean)) this.drop(); return null }
    const zone = me && me.up < 3 ? zoneOf(me.u, me.v) : ''
    let shooter: Man | null = null, sees = 0, bd = 1e9
    GUARDS.forEach((g, i) => {
      const on = j ? guardOn(j, i) : g.zone === 'saal', lies = !!j && guardOut(j, i)
      let q = this.men[i]
      if (!on && !(lies && q)) { if (q) { this.scene.remove(q.m); this.men[i] = null } return }
      if (!q) { q = this.men[i] = { m: this.c.make(!!g.chief, i), u: g.u, v: g.v, h: g.h, ph: 0, see: 0, hot: g.wave > 0, hits: 0 }; this.scene.add(q.m) }
      if (lies) { q.m.position.set(this.b.x + q.u, y + 0.25, this.b.z + q.v); q.m.rotation.set(-Math.PI / 2, q.h, 0, 'YXZ'); return }
      const d = me ? Math.hypot(me.u - q.u, me.v - q.v) : 1e9, same = !!me && zone === g.zone && !!j
      if (same && !q.hot) { q.see = notices(q, me!.u, me!.v) ? q.see + dt * (d < 5 ? 2.2 : 1) : Math.max(0, q.see - dt * 0.6); if (q.see > 0.9) { q.hot = true; this.c.say(g.chief ? 'Der Sicherheitschef hat dich gesehen!' : 'Eine Wache hat dich gesehen! Schalte sie aus, bevor sie Alarm schlägt.') } }
      let sp = 0
      if (same && q.hot && me) {
        // näher heran, dann seitlich ausweichen
        const a = Math.atan2(me.u - q.u, me.v - q.v), R = ROOM[g.zone], far = d > (g.chief ? 6 : 8), wob = Math.sin(performance.now() / 700 + i * 2.1)
        const du = far ? Math.sin(a) * 2.7 : Math.cos(a) * wob * 1.3, dv = far ? Math.cos(a) * 2.7 : -Math.sin(a) * wob * 1.3
        if (!g.chief || j!.alarm) { q.u = Math.max(R[0], Math.min(R[1], q.u + du * dt)); q.v = Math.max(R[2], Math.min(R[3], q.v + dv * dt)); sp = Math.hypot(du, dv) }
        q.h += wrap(a - q.h) * Math.min(1, dt * 7); sees++
        if (d < bd) { bd = d; shooter = q }
      } else if (!q.hot) q.h += wrap(lookOf(i, performance.now()) - q.h) * Math.min(1, dt * 4)
      q.ph += sp * dt * 2.4
      q.m.position.set(this.b.x + q.u, y, this.b.z + q.v); q.m.rotation.set(0, q.h, 0); this.c.pose(q.m, q.ph, sp, q.hot && !!j)
    })
    // Schlüsselkarte neben dem Chef
    const show = !!j && guardOut(j, CHIEF) && !j.card
    if (show && !this.card) { const T3 = this.THREE, o = new T3.Group(), k = new T3.Mesh(new T3.BoxGeometry(0.5, 0.02, 0.32), new T3.MeshBasicMaterial({ color: 0x35e08a })), beam = new T3.Mesh(new T3.CylinderGeometry(0.22, 0.22, 2.4, 16, 1, true), new T3.MeshBasicMaterial({ color: 0x35e08a, transparent: true, opacity: 0.28, depthWrite: false, side: T3.DoubleSide })); beam.position.y = 0.9; o.add(k, beam); this.card = o; this.scene.add(o) }
    if (this.card) { if (!show) { this.scene.remove(this.card); this.card = null } else { const p = this.cardAt()!; this.card.position.set(this.b.x + p.u, y + 0.35, this.b.z + p.v); this.card.rotation.y += dt * 1.5 } }
    if (!j) return null
    this.cd -= dt
    if (shooter && this.cd <= 0) { const q = shooter as Man; this.cd = Math.max(0.28, 0.75 - sees * 0.1) + Math.random() * 0.45; this.c.shoot(this.b.x + q.u + Math.sin(q.h) * 0.7, y + 1.35, this.b.z + q.v + Math.cos(q.h) * 0.7, bd) }
    if (j.alarm) { this.call = 0; return null }
    const hot = this.men.some((q, i) => !!q?.hot && guardOn(j, i))
    this.call = hot ? this.call + dt : 0
    if (this.call > CALL_S) { this.call = 0; return 'alarm' }
    return null
  }
}
const wrap = (d: number): number => { while (d > Math.PI) d -= Math.PI * 2; while (d < -Math.PI) d += Math.PI * 2; return d }
