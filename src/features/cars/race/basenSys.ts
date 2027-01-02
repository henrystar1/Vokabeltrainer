import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import type { AllDeps } from './weltraumSys'
import { AUFTRAG, BASIS_DA, BASIS_ORT, BASIS_TUER, CREW, GEFAHR, geschuetzt, gefahrJetzt, istBasis, type BasisId } from './basen'
import { baueBasisInnen, type BasisInnen } from './basenInnen'
import type { Aussen } from './basenMesh'
import { planetAt, targetById } from './space'
const LVL = -7
export interface BasenDeps extends Pick<AllDeps, 'THREE' | 'ich' | 'setFuss' | 'figur' | 'pose' | 'say' | 'ton' | 'blende' | 'heil' | 'lohn' | 'anzug' | 'rechnen'> { root: T.Group; aussen: () => Aussen | null; /** Schaden durch Sturm, Meteoriten … */ wund: (n: number) => void; /** sitzt im Rover */ rover: () => boolean }
interface Tat { t: string; tu: () => void }
/** Stationen auf den Planeten: hinein und hinaus, Aufträge, Leute, Stürme und Beben */
export function makeBasen(d: BasenDeps) {
  const bau = new Map<BasisId, BasisInnen>(), stand: Record<string, number> = {}, belohnt = new Set<string>(); let arbeit: { id: BasisId; i: number; t: number } | null = null, phase = '', wundT = 0, ruck = 0, wort = 0, warHier: BasisId | null = null
  /** wo ich gerade bin: in einer Station, draußen auf einem Planeten oder nirgends */
  const wo = (): { id: BasisId; innen: boolean; a: number; b: number } | null => {
    const p = d.ich(); if (p.lvl === LVL) { for (const id of Object.keys(BASIS_ORT) as BasisId[]) if (Math.abs(p.x - BASIS_ORT[id].x) < 500) return { id, innen: true, a: p.x - BASIS_ORT[id].x, b: p.z - BASIS_ORT[id].z }; return null }
    if (p.lvl !== 0 || p.y < 700) return null; const t = planetAt(p.x, p.y, p.z); return t && istBasis(t.id) && p.y < t.y + 30 ? { id: t.id, innen: false, a: p.x - t.x, b: p.z - t.z } : null
  }
  const hin = (id: BasisId, u: number, v: number, h: number) => { const o = BASIS_ORT[id]; d.blende(); d.setFuss({ x: o.x + u, y: o.y, z: o.z + v, h, lvl: LVL, sw: false }) }
  const rein = (id: BasisId) => { d.ton('zisch', 0); d.anzug(false); hin(id, 0, -10.2, 0); const i = stand[id] ?? 0, A = AUFTRAG[id]; d.say(i < A.schritte.length ? `Druckausgleich … Willkommen! Auftrag „${A.name}“: ${A.schritte[i].t}.` : `Willkommen zurück in der ${targetById(id)!.name}!`) }
  const raus = (id: BasisId) => { const t = targetById(id)!; d.ton('zisch', 0); d.blende(); d.setFuss({ x: t.x + BASIS_TUER.dx, y: t.y, z: t.z + BASIS_TUER.dz + 2.5, h: 0, lvl: 0, sw: false }); d.anzug(true); if (gefahrJetzt(id, Date.now() / 1000).phase === 'da') d.say(`Vorsicht, draußen: ${GEFAHR[id].name}!`) }
  const geschafft = (id: BasisId, i: number) => {
    if ((stand[id] ?? 0) !== i) return; const A = AUFTRAG[id], s = A.schritte[i]; stand[id] = i + 1; d.ton('pick', 0); if (s.tun.includes('ernten')) d.heil(60)
    if (i + 1 < A.schritte.length) { d.say(s.fertig); window.setTimeout(() => { if ((stand[id] ?? 0) === i + 1 && wo()?.id === id) d.say(`Als Nächstes: ${A.schritte[i + 1].t}.`) }, 4200); return }
    d.ton('jubel', 0); d.say(`${s.fertig} Auftrag „${A.name}“ geschafft!`); if (!belohnt.has(id)) { belohnt.add(id); d.lohn(A.lohn, A.name) }
  }
  const orte: ReadonlyArray<{ u: number; v: number; r: number; t: string; tu: (id: BasisId) => void }> = [
    { u: 0, v: -11.2, r: 1.1, t: 'Raumanzug an und hinaus (G)', tu: raus }, { u: -1.4, v: 4, r: 1.1, t: 'Etwas essen (G)', tu: (id) => { d.heil(50); d.ton('pick', 0); d.say(id === 'mars1' ? 'Marskartoffeln mit Ketchup. +50 Leben' : id === 'venus1' ? 'Algenburger. Schmeckt besser, als er aussieht! +50 Leben' : 'Heiße Suppe, genau richtig. +50 Leben') } },
    { u: 2.6, v: 4.1, r: 1, t: 'In die Koje legen (G)', tu: () => { d.blende(); d.heil(100); d.say('Ausgeschlafen! Du bist wieder fit.') } }, { u: 2, v: 6.7, r: 0.8, t: 'Post von der Erde lesen (G)', tu: (id) => d.say(id === 'mond1' ? 'Nachricht von zu Hause, nur 1,3 Sekunden alt: „Wir winken dir zu!“' : id === 'jupiter1' ? 'Diese Nachricht war über 40 Minuten unterwegs: „Halt dich warm!“' : 'Die Nachricht ist ein paar Minuten alt: „Bring uns einen Stein mit!“') },
    { u: 0, v: -4.9, r: 1, t: 'Auf den Holotisch schauen (G)', tu: (id) => { const s = (((Date.now() / 1000) % 150) + 150) % 150; void s; const g = gefahrJetzt(id, Date.now() / 1000); d.ton('msg', 0); d.say(g.phase === 'ruhe' ? `Draußen ist es ruhig. Später ist wieder mit ${GEFAHR[id].name} zu rechnen.` : `Warnung: ${GEFAHR[id].name}!`) } },
  ]
  const schrittTat = (id: BasisId, innen: boolean, a: number, b: number): Tat | null => { const i = stand[id] ?? 0, s = AUFTRAG[id].schritte[i]; if (!s || s.innen !== innen || arbeit || Math.hypot(a - s.a, b - s.b) > (innen ? 1.5 : 5.5)) return null; return { t: `${s.tun} (G)`, tu: () => { if (s.s) { arbeit = { id, i, t: 0 }; d.ton('jam', 0) } else d.rechnen(s.tun, () => geschafft(id, i), () => wo()?.id === id) } } }
  const tat = (): Tat | null => {
    const w = wo(), p = d.ich(); if (!w || !p.fuss || !p.ok || arbeit) return null; const s = schrittTat(w.id, w.innen, w.a, w.b); if (s) return s
    if (!w.innen) return Math.hypot(w.a - BASIS_TUER.dx, w.b - BASIS_TUER.dz) < 4 ? { t: `${targetById(w.id)!.name.toUpperCase()} BETRETEN (G)`, tu: () => rein(w.id) } : null
    for (const c of CREW[w.id]) if (Math.hypot(w.a - c.u, w.b - c.v) < 1.3) return { t: `Mit ${c.name} reden (G)`, tu: () => { d.ton('msg', 0); d.say(`${c.name}: „${c.t[wort++ % c.t.length]}“`) } }
    const o = orte.find((q) => Math.hypot(w.a - q.u, w.b - q.v) < q.r); return o ? { t: o.t, tu: () => o.tu(w.id) } : null
  }
  return {
    innen: () => !!wo()?.innen, wo, hinweis: () => tat()?.t ?? null, taste: () => { const q = tat(); if (!q) return false; q.tu(); return true }, ruck: () => ruck,
    raus: (): boolean => { const w = wo(); if (!w?.innen) return false; if (w.b < -8) raus(w.id); else d.say('Hinaus geht es vorn durch die Schleuse.'); return true }, befreie: () => { const w = wo(); if (w?.innen) hin(w.id, 0, -6, 0) },
    tick: (dt: number, sek: number, cam: T.Vector3) => {
      const w = wo(); ruck = Math.max(0, ruck - dt * 1.5); if (w?.id !== warHier) { warHier = w?.id ?? null; phase = ''; arbeit = null }
      for (const [id, q] of bau) q.g.visible = !!w?.innen && w.id === id; if (!w) return
      const g = gefahrJetzt(w.id, Date.now() / 1000), G = GEFAHR[w.id], i = stand[w.id] ?? 0
      if (g.phase !== phase) { if (phase || g.phase !== 'ruhe') { if (g.phase === 'warnung') { d.ton('alarm', w.innen ? 10 : 0); d.say(w.innen ? `${G.name} im Anmarsch. Bleib lieber drin.` : G.warn) } if (g.phase === 'da') { d.say(w.innen ? `Draußen tobt ein ${G.name}. Hier drin bist du sicher.` : G.da); wundT = 1.5 } if (g.phase === 'ruhe' && phase === 'da') d.say(G.weg) } phase = g.phase }
      if (!w.innen) {
        const t = targetById(w.id)!, a = d.aussen(); cam = cam.clone(); cam.x -= t.x; cam.y -= t.y; cam.z -= t.z; if (a) { const q = a.tick(sek, dt, g.k, cam, i); ruck = Math.max(ruck, q.ruck); if (q.knall) d.ton('bigboom', 14 + Math.random() * 14) }
        if (g.phase === 'da' && !geschuetzt(w.a, w.b) && !d.rover() && d.ich().ok && (wundT -= dt) <= 0) { wundT = 1.3; d.wund(w.id === 'mond1' ? (Math.random() < 0.35 ? 14 : 0) : 5) }
      } else {
        let q = bau.get(w.id); if (!q) { q = baueBasisInnen(d.THREE, w.id, d.figur, d.pose); const o = BASIS_ORT[w.id]; q.g.position.set(o.x, o.y, o.z); d.root.add(q.g); bau.set(w.id, q); q.g.updateMatrixWorld(true) }
        q.tick(sek, dt, { stand: i, arbeit: arbeit ? arbeit.t / AUFTRAG[arbeit.id].schritte[arbeit.i].s : 0, gefahr: g.k }); if (g.phase === 'da' && w.id === 'jupiter1') ruck = Math.max(ruck, g.k * 0.18)
      }
      if (arbeit) { const s = AUFTRAG[arbeit.id].schritte[arbeit.i]; if (w.innen !== s.innen || Math.hypot(w.a - s.a, w.b - s.b) > (s.innen ? 1.9 : 6.5) || !d.ich().ok) arbeit = null; else { const v = Math.floor(arbeit.t * 2); arbeit.t += dt; if (Math.floor(arbeit.t * 2) !== v) d.ton(/kehr|dicht|eisen/.test(s.tun) ? 'zisch' : 'jam', 3); if (arbeit.t >= s.s) { const q = arbeit; arbeit = null; geschafft(q.id, q.i) } } }
    },
    ui: (): EinsatzUi | null => {
      const w = wo(); if (!w) return null; const A = AUFTRAG[w.id], i = stand[w.id] ?? 0; if (arbeit) { const s = A.schritte[arbeit.i]; return { titel: s.tun, frage: false, rest: 0, funk: 'Bleib hier stehen, bis es fertig ist.', schritte: [], stand: Math.round((arbeit.t / s.s) * 100) } }
      if (phase === 'da' && !w.innen) return { titel: GEFAHR[w.id].name, frage: false, rest: 0, funk: geschuetzt(w.a, w.b) || d.rover() ? 'Hier bist du geschützt.' : 'Lauf zur Station oder steig in den Rover!', schritte: [], stand: 100 }; if (i >= A.schritte.length) return null
      const s = A.schritte[i], weg = s.innen === w.innen ? '' : s.innen ? ' (drinnen)' : ' (draußen)', m = !w.innen ? Math.round(s.innen ? Math.hypot(w.a - BASIS_TUER.dx, w.b - BASIS_TUER.dz) : Math.hypot(w.a - s.a, w.b - s.b)) : 0
      return { titel: A.name, frage: false, rest: 0, funk: `${s.t}${weg}${m > 4 ? ` · ${m} m` : ''}`, schritte: A.schritte.map((q, k) => ({ t: q.tun, ok: k < i, jetzt: k === i })).slice(Math.max(0, i - 1), i + 2), stand: Math.round((i / A.schritte.length) * 100) }
    },
    dev: () => ({ stand, rein, raus, hin, da: BASIS_DA }),
  }
}
