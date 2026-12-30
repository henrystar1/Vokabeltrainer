import type * as T from 'three'
import { HALTE, LIFT, SUIT, TURM, amTurm, imLift, liftStand } from './bauwerk'
type G = T.Group
/** Aufzug, Empfang und Wingsuit-Schrank im Himmelblick-Hotel */
export interface TurmDeps { scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; fuss: boolean; ok: boolean }; setFuss: (p: { x?: number; y?: number; z?: number; h?: number }) => void; figur: (i: number) => G; pose: (m: G, ph: number, sp: number) => void; say: (s: string) => void; ton: (k: 'pick' | 'open' | 'ring', d: number) => void; /** Etage wählen */ tafel: (offen: boolean) => void; anzug: () => boolean; setAnzug: (an: boolean) => void }
/** Fahrzeit in Sekunden */
export const fahrzeit = (von: number, nach: number): number => 2.5 + Math.abs(nach - von) / 48
export function makeTurm(d: TurmDeps) {
  const leute = [{ x: TURM.x + 15, z: TURM.z + 11, y: 0.26, h: 0 }, { x: TURM.x + 1.5, z: TURM.z + 0.1, y: TURM.bar + 0.06, h: Math.PI }].map((q, i) => { const m = d.figur(i); m.position.set(q.x, q.y, q.z); m.rotation.y = q.h; d.scene.add(m); return { ...q, m } })
  let fahrt: { von: number; nach: number; t: number; T: number } | null = null, offen = false
  const zu = () => { if (offen) { offen = false; d.tafel(false) } }
  const fahre = (i: number) => { const z = HALTE[i], p = d.ich(); if (!z || fahrt || !imLift(p.x, p.z)) return; zu(); if (Math.abs(z.y - liftStand.y) < 1) return; fahrt = { von: liftStand.y, nach: z.y, t: 0, T: fahrzeit(liftStand.y, z.y) }; liftStand.faehrt = true; d.ton('open', 0) }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || !amTurm(p.x, p.z) || fahrt) return null
    if (imLift(p.x, p.z)) return { t: offen ? 'Etage wählen' : 'Aufzug: Etage wählen (G)', tu: () => { offen = !offen; d.tafel(offen) } }
    if (p.y > TURM.dach - 1 && Math.hypot(p.x - SUIT.x, p.z - SUIT.z) < 3.4) return { t: d.anzug() ? 'Wingsuit ausziehen (G)' : 'Wingsuit anziehen (G)', tu: () => { const an = !d.anzug(); d.setAnzug(an); d.ton('pick', 0); d.say(an ? 'Wingsuit an! Lauf über das Brett und spring. Vor = stürzen, zurück = abfangen, Leertaste = Fallschirm.' : 'Wingsuit ausgezogen.') } }
    if (p.y < 2 && Math.hypot(p.x - leute[0].x, p.z - leute[0].z - 2.6) < 3) return { t: 'Mit dem Empfang reden (G)', tu: () => { d.ton('ring', 0); d.say('Empfang: „Willkommen im Himmelblick! Die Zimmer sind heute frei, das Hallenbad ist hinter der Lobby. Der Aufzug fährt bis aufs Dach.“') } }
    if (Math.abs(p.y - TURM.bar) < 2 && Math.hypot(p.x - TURM.x, p.z - TURM.z) < 5) return { t: 'Etwas trinken (G)', tu: () => { d.ton('pick', 0); d.say('Barkeeper: „Ein Himmelsblau ohne Alkohol, bitte schön. Schönere Aussicht gibt es nur im Fallen.“') } }
    return null
  }
  return {
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, fahre, faehrt: () => !!fahrt,
    tick: (dt: number, sek: number) => {
      const p = d.ich(); if (Math.hypot(p.x - TURM.x, p.z - TURM.z) > 140) return
      if (fahrt) {
        fahrt.t += dt; const u = Math.min(1, fahrt.t / fahrt.T), k = u * u * (3 - 2 * u); liftStand.y = fahrt.von + (fahrt.nach - fahrt.von) * k
        if (p.fuss && imLift(p.x, p.z, 1.5)) d.setFuss({ x: Math.max(LIFT.x0 + 0.6, Math.min(LIFT.x1 - 0.5, p.x)), z: Math.max(LIFT.z0 + 0.4, Math.min(LIFT.z1 - 0.4, p.z)), y: liftStand.y })
        if (u >= 1) { liftStand.y = fahrt.nach; liftStand.faehrt = false; d.say(HALTE.find((q) => q.y === fahrt!.nach)?.name ?? ''); d.ton('ring', 0); fahrt = null }
      } else if (!imLift(p.x, p.z, 0.2)) { zu(); const h = HALTE.reduce((a, q) => (Math.abs(q.y - p.y) < Math.abs(a.y - p.y) ? q : a)); liftStand.y = h.y } // die Kabine wartet immer dort, wo man ist
      for (const q of leute) { q.m.visible = Math.abs(q.y - p.y) < 20; if (q.m.visible) d.pose(q.m, sek, 0) }
    },
    dispose: () => { for (const q of leute) d.scene.remove(q.m); liftStand.y = 0; liftStand.faehrt = false },
  }
}
