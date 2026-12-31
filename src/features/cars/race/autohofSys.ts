import type * as T from 'three'
import { FEST, TUNE_H, ZU, darfRein, einlassLesen, hofRaum, type Einlass, HOF, PLAETZE_H, RAD_ABHOLEN, SERVICE, VORFUEHR, ABHOLEN, autosLesen, inHof, ortBei, type HofAuto, type HofStand, type Platz } from './autohof'
import { baueHof, type HofBau } from './autohofMesh'
import { setStatisch } from './customData'
type G = T.Group
/** Autohaus neben der Villa: gehört einer Person, zeigt deren Autos; jeder kann dort seine eigenen Autos abholen */
export interface HofDeps {
  THREE: typeof T; scene: T.Scene; ich: () => { x: number; y: number; z: number; fuss: boolean; ok: boolean }; id: string; admin: () => boolean
  makeCar: (kind: string, color: string) => G; masse: (kind: string) => { len: number; wid: number }; meine: () => HofAuto[]; /** höchstens so viele Autos zeigen */ max: () => number
  say: (t: string) => void; ton: (k: 'open' | 'jubel') => void; senden: (p: Record<string, unknown>) => void; laden: () => Promise<HofStand | null>; speichern: (s: HofStand) => Promise<void>
  oeffne: (was: 'auto' | 'rad') => void; /** Servicewagen übernehmen */ wagen: (p: Platz) => void; /** steht schon jemand mit einem Wagen auf dem Platz? */ belegt: () => boolean; geaendert: (s: HofStand) => void; /** Besitzer: Einlass und Autos ablegen */ rechte: (s: HofStand) => Promise<void>; versetze: (x: number, z: number, h: number) => void
}
const MERK = 'vt-autohof', LEER: HofStand = { u: '', n: '', c: [] }
/** nur, was in eine Parklücke passt */
export const passt = (m: { len: number; wid: number }): boolean => m.len <= 7 && m.wid <= 2.7
/** so lange bleibt der Servicewagen weg */
export const WAGEN_WEG = 10 * 60000
export function makeAutohof(d: HofDeps) {
  let stand: HofStand = LEER, bau: HofBau | null = null, da: Array<{ m: G; p: Platz; b: { len: number; wid: number } }> = [], schluessel = '', holT = 0, sendT = 3, pruefT = 0, saveT = 0, tot = false, offen = true, sagT = 0, frisch = false, abgelegt = '', wegBis = 0
  try { const q = JSON.parse(localStorage.getItem(MERK) ?? 'null') as HofStand | null; if (q && typeof q.u === 'string') stand = { u: q.u, n: String(q.n), c: autosLesen(q.c), d: einlassLesen(q.d) } } catch { /* egal */ }
  const merke = () => { try { localStorage.setItem(MERK, JSON.stringify(stand)) } catch { /* voll */ } d.geaendert(stand); bau?.schild(stand.n) }
  const hole = () => { void d.laden().then((s) => { if (tot || !s) return; const neu = s.u === d.id && stand.u !== d.id; if (s.u !== stand.u || s.n !== stand.n || !stand.c.length) { stand = { ...s, c: s.c.length ? s.c : s.u === stand.u ? stand.c : [], d: s.d ?? (s.u === stand.u ? stand.d : undefined) }; merke() } else if (s.d && !frisch && s.u !== d.id && JSON.stringify(s.d) !== JSON.stringify(stand.d)) { stand = { ...stand, d: s.d }; merke() } else if (s.d && !stand.d) { stand = { ...stand, d: s.d }; merke() } if (neu) { d.ton('jubel'); d.say('Das Autohaus neben der Villa gehört jetzt dir! Deine Autos stehen dort in der Ausstellung.'); sendT = 0 } }).catch(() => undefined) }
  const zeig = (): HofAuto[] => { const l = stand.u === d.id ? d.meine() : stand.c; return (stand.u && l.length ? l : [...VORFUEHR]).filter((a) => passt(d.masse(a.k))).slice(0, Math.min(PLAETZE_H.length, d.max())) }
  const darf = () => darfRein(stand, d.id, d.admin())
  const kollision = () => setStatisch([...FEST, ...(offen ? [] : ZU), ...[...da, ...(wegBis ? [] : [{ p: SERVICE, b: d.masse('pickup') }, { p: { x: SERVICE.x, z: SERVICE.z + 5, h: Math.PI }, b: { len: 2.6, wid: 2 } }])].filter((q) => !q.p.y).map(({ p, b }) => { const quer = Math.abs(Math.sin(p.h)) > 0.7, w = (quer ? b.len : b.wid) / 2 - 0.1, l = (quer ? b.wid : b.len) / 2 - 0.1; return { x0: p.x - w, x1: p.x + w, z0: p.z - l, z1: p.z + l, y0: 0, y1: 1.25 } })])
  const raeume = () => { for (const q of da) { d.scene.remove(q.m); q.m.traverse((o) => { const m = o as T.Mesh; if (m.isMesh && !m.geometry.userData.shared) m.geometry.dispose() }) } da = []; schluessel = '' }
  const stelle = () => { const l = zeig(), k = JSON.stringify(l); if (k === schluessel) return; raeume(); schluessel = k; l.forEach((a, i) => { const p = PLAETZE_H[i], m = d.makeCar(a.k, a.c), r = m.userData.rider as T.Object3D | undefined; if (r) r.visible = false; m.position.set(p.x, (p.y ?? 0) + 0.085, p.z); m.rotation.y = p.h; m.userData.neu = true; d.scene.add(m); m.updateMatrixWorld(true); da.push({ m, p, b: d.masse(a.k) }) }); kollision() }
  const teile = () => { if (stand.u && stand.u === d.id) { const c = d.meine().filter((a) => passt(d.masse(a.k))).slice(0, PLAETZE_H.length); stand = { ...stand, c }; d.senden({ k: 'ah', c, d: stand.d }); const k = JSON.stringify([c, stand.d]); if (k !== abgelegt) { abgelegt = k; void d.rechte(stand).catch(() => { abgelegt = '' }) } } }
  kollision(); hole()
  /** Der gelbe Servicewagen: jeder darf damit fahren. Er ist dann für alle weg und steht nach zehn Minuten wieder da. */
  const wagenWeg = (bis: number) => { wegBis = bis; if (bau) bau.wagen.visible = !bis; kollision() }
  const amWagen = () => { const p = d.ich(); return !wegBis && !!bau && p.fuss && p.ok && p.y < 1.5 && Math.abs(p.x - SERVICE.x) < 2.7 && p.z > SERVICE.z - 3.8 && p.z < SERVICE.z + 4 }
  const einstieg = () => { if (!amWagen()) return false; wagenWeg(Date.now() + WAGEN_WEG); d.senden({ k: 'ah', sw: 1 }); d.ton('open'); d.wagen(SERVICE); d.say('Der Servicewagen gehört jetzt dir. Der Anhänger schwenkt mit, also Kurven weiter fahren.'); return true }
  const aktion = () => { const p = d.ich(); return p.fuss && p.ok && darf() ? ortBei(p.x, p.z, p.y) : null }
  return {
    stand: () => stand, darf, tunePlatz: (x: number, z: number) => Math.hypot(x - TUNE_H.x, z - TUNE_H.z) < TUNE_H.r && darf(),
    /** Besitzer: wer darf rein? Gilt sofort für alle, die gerade spielen */
    einlass: (e: Einlass) => { if (stand.u !== d.id) return; stand = { ...stand, d: einlassLesen(e) }; merke(); teile() }, einstieg, hinweis: () => aktion()?.t ?? (amWagen() ? 'Servicewagen fahren (G)' : null), taste: () => { const a = aktion(); if (!a) return einstieg(); d.ton('open'); d.oeffne(a.id); return true }, amSchalter: () => aktion()?.id === 'auto', amRad: () => aktion()?.id === 'rad', meins: () => !!stand.u && stand.u === d.id, plaetze: ABHOLEN, radPlaetze: RAD_ABHOLEN,
    /** Admin: verschenken (leere Kennung = niemandem) */
    schenke: async (u: string, n: string) => { const s: HofStand = { u, n, c: u === stand.u ? stand.c : u === d.id ? d.meine().slice(0, PLAETZE_H.length) : [] }; await d.speichern(s); stand = s; merke(); d.senden({ k: 'ah', neu: 1 }); d.say(u ? `Das Autohaus gehört jetzt ${n}.` : 'Das Autohaus gehört jetzt niemandem.') },
    empfang: (p: Record<string, unknown>, von: string) => { if (p.sw) { wagenWeg(Date.now() + WAGEN_WEG); return } if (p.neu) { hole(); return } if (von !== stand.u || !p.c) return; const c = autosLesen(p.c), e = einlassLesen(p.d) ?? stand.d; frisch = true; if (!c.length || JSON.stringify([c, e]) === JSON.stringify([stand.c, stand.d])) return; stand = { ...stand, c, d: e }; merke(); if (d.admin()) saveT = 4 },
    tick: (dt: number, sec: number) => {
      holT += dt; if (holT > 120) { holT = 0; hole() } sendT -= dt; if (sendT <= 0) { sendT = 45; teile() }
      // Der Admin legt die Autoliste des Besitzers mit ab, damit sie auch zu sehen ist, wenn der Besitzer nicht spielt
      if (saveT > 0 && (saveT -= dt) <= 0) void d.speichern(stand).catch(() => undefined)
      sagT -= dt; { const q = d.ich(), o = darf(); if (o !== offen) { offen = o; bau?.zu(!o); kollision() } if (!o && inHof(q.x, q.z)) { const drin = !!hofRaum(q.x, q.y, q.z), an = ZU.some((z) => Math.hypot(Math.max(z.x0 - q.x, 0, q.x - z.x1), Math.max(z.z0 - q.z, 0, q.z - z.z1)) < 1.6); if (drin && q.fuss) d.versetze(-944, 134, Math.PI); if ((drin || an) && sagT <= 0) { sagT = 8; d.say(stand.d?.m === 'zu' ? `${stand.n} hat gerade geschlossen.` : `${stand.n} lässt nur bestimmte Leute rein.`) } } }
      pruefT -= dt; const p = d.ich(), e = Math.hypot(p.x + 948, p.z - 145)
      if (pruefT <= 0) { pruefT = 0.7; if (wegBis && Date.now() > wegBis && !d.belegt()) wagenWeg(0); if (e < 420 && !bau) { bau = baueHof(d.THREE, d.makeCar); bau.schild(stand.n); bau.zu(!offen); bau.wagen.visible = !wegBis; bau.root.userData.neu = true; bau.root.userData.fern = [-948, 145, 460]; d.scene.add(bau.root); bau.root.updateMatrixWorld(true) } else if (e > 560 && bau) { d.scene.remove(bau.root); bau.weg(); bau = null } if (e < 130) stelle(); else if (e > 170 && da.length) { raeume(); kollision() } }
      if (bau && e < 160) bau.tick(sec)
    },
    drin: (x: number, z: number) => inHof(x, z, 4), dev: () => ({ stand, autos: da.length, bau: !!bau, HOF }), dispose: () => { tot = true; raeume(); if (bau) { d.scene.remove(bau.root); bau.weg() } setStatisch([]) },
  }
}
