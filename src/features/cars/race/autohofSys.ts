import type * as T from 'three'
import { FEST, HOF, PLAETZE_H, RAD_ABHOLEN, SERVICE, VORFUEHR, ABHOLEN, autosLesen, inHof, ortBei, type HofAuto, type HofStand, type Platz } from './autohof'
import { baueHof, type HofBau } from './autohofMesh'
import { setStatisch } from './customData'
type G = T.Group
/** Autohaus neben der Villa: gehört einer Person, zeigt deren Autos; jeder kann dort seine eigenen Autos abholen */
export interface HofDeps {
  THREE: typeof T; scene: T.Scene; ich: () => { x: number; y: number; z: number; fuss: boolean; ok: boolean }; id: string; admin: () => boolean
  makeCar: (kind: string, color: string) => G; masse: (kind: string) => { len: number; wid: number }; meine: () => HofAuto[]; /** höchstens so viele Autos zeigen */ max: () => number
  say: (t: string) => void; ton: (k: 'open' | 'jubel') => void; senden: (p: Record<string, unknown>) => void; laden: () => Promise<HofStand | null>; speichern: (s: HofStand) => Promise<void>
  oeffne: (was: 'auto' | 'rad') => void; geaendert: (s: HofStand) => void
}
const MERK = 'vt-autohof', LEER: HofStand = { u: '', n: '', c: [] }
/** nur, was in eine Parklücke passt */
export const passt = (m: { len: number; wid: number }): boolean => m.len <= 7 && m.wid <= 2.7
export function makeAutohof(d: HofDeps) {
  let stand: HofStand = LEER, bau: HofBau | null = null, da: Array<{ m: G; p: Platz; b: { len: number; wid: number } }> = [], schluessel = '', holT = 0, sendT = 3, pruefT = 0, saveT = 0, tot = false
  try { const q = JSON.parse(localStorage.getItem(MERK) ?? 'null') as HofStand | null; if (q && typeof q.u === 'string') stand = { u: q.u, n: String(q.n), c: autosLesen(q.c) } } catch { /* egal */ }
  const merke = () => { try { localStorage.setItem(MERK, JSON.stringify(stand)) } catch { /* voll */ } d.geaendert(stand); bau?.schild(stand.n) }
  const hole = () => { void d.laden().then((s) => { if (tot || !s) return; const neu = s.u === d.id && stand.u !== d.id; if (s.u !== stand.u || s.n !== stand.n || !stand.c.length) { stand = { ...s, c: s.c.length ? s.c : s.u === stand.u ? stand.c : [] }; merke() } if (neu) { d.ton('jubel'); d.say('Das Autohaus neben der Villa gehört jetzt dir! Deine Autos stehen dort in der Ausstellung.'); sendT = 0 } }).catch(() => undefined) }
  const zeig = (): HofAuto[] => { const l = stand.u === d.id ? d.meine() : stand.c; return (stand.u && l.length ? l : [...VORFUEHR]).filter((a) => passt(d.masse(a.k))).slice(0, Math.min(PLAETZE_H.length, d.max())) }
  const kollision = () => setStatisch([...FEST, ...[...da, { p: SERVICE, b: d.masse('pickup') }].filter((q) => !q.p.y).map(({ p, b }) => { const quer = Math.abs(Math.sin(p.h)) > 0.7, w = (quer ? b.len : b.wid) / 2 - 0.1, l = (quer ? b.wid : b.len) / 2 - 0.1; return { x0: p.x - w, x1: p.x + w, z0: p.z - l, z1: p.z + l, y0: 0, y1: 1.25 } })])
  const raeume = () => { for (const q of da) { d.scene.remove(q.m); q.m.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose() }) } da = []; schluessel = '' }
  const stelle = () => { const l = zeig(), k = JSON.stringify(l); if (k === schluessel) return; raeume(); schluessel = k; l.forEach((a, i) => { const p = PLAETZE_H[i], m = d.makeCar(a.k, a.c), r = m.userData.rider as T.Object3D | undefined; if (r) r.visible = false; m.position.set(p.x, (p.y ?? 0) + 0.085, p.z); m.rotation.y = p.h; m.userData.neu = true; d.scene.add(m); m.updateMatrixWorld(true); da.push({ m, p, b: d.masse(a.k) }) }); kollision() }
  const teile = () => { if (stand.u && stand.u === d.id) d.senden({ k: 'ah', c: d.meine().filter((a) => passt(d.masse(a.k))).slice(0, PLAETZE_H.length) }) }
  kollision(); hole()
  const aktion = () => { const p = d.ich(); return p.fuss && p.ok ? ortBei(p.x, p.z, p.y) : null }
  return {
    stand: () => stand, hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; d.ton('open'); d.oeffne(a.id); return true }, amSchalter: () => aktion()?.id === 'auto', amRad: () => aktion()?.id === 'rad', meins: () => !!stand.u && stand.u === d.id, plaetze: ABHOLEN, radPlaetze: RAD_ABHOLEN,
    /** Admin: verschenken (leere Kennung = niemandem) */
    schenke: async (u: string, n: string) => { const s: HofStand = { u, n, c: u === stand.u ? stand.c : u === d.id ? d.meine().slice(0, PLAETZE_H.length) : [] }; await d.speichern(s); stand = s; merke(); d.senden({ k: 'ah', neu: 1 }); d.say(u ? `Das Autohaus gehört jetzt ${n}.` : 'Das Autohaus gehört jetzt niemandem.') },
    empfang: (p: Record<string, unknown>, von: string) => { if (p.neu) { hole(); return } if (von !== stand.u || !p.c) return; const c = autosLesen(p.c); if (!c.length || JSON.stringify(c) === JSON.stringify(stand.c)) return; stand = { ...stand, c }; merke(); if (d.admin()) saveT = 4 },
    tick: (dt: number, sec: number) => {
      holT += dt; if (holT > 120) { holT = 0; hole() } sendT -= dt; if (sendT <= 0) { sendT = 45; teile() }
      // Der Admin legt die Autoliste des Besitzers mit ab, damit sie auch zu sehen ist, wenn der Besitzer nicht spielt
      if (saveT > 0 && (saveT -= dt) <= 0) void d.speichern(stand).catch(() => undefined)
      pruefT -= dt; const p = d.ich(), e = Math.hypot(p.x + 948, p.z - 145)
      if (pruefT <= 0) { pruefT = 0.7; if (e < 420 && !bau) { bau = baueHof(d.THREE, d.makeCar); bau.schild(stand.n); bau.root.userData.neu = true; bau.root.userData.fern = [-948, 145, 460]; d.scene.add(bau.root); bau.root.updateMatrixWorld(true) } else if (e > 560 && bau) { d.scene.remove(bau.root); bau.weg(); bau = null } if (e < 130) stelle(); else if (e > 170 && da.length) { raeume(); kollision() } }
      if (bau && e < 160) bau.tick(sec)
    },
    drin: (x: number, z: number) => inHof(x, z, 4), dev: () => ({ stand, autos: da.length, bau: !!bau, HOF }), dispose: () => { tot = true; raeume(); if (bau) { d.scene.remove(bau.root); bau.weg() } setStatisch([]) },
  }
}
