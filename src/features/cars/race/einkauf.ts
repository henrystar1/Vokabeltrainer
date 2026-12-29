import type * as T from 'three'
import type { PerkItem } from '../../../services/cars'
import type { Poi } from './poi'
import { Batch, setShadow } from './gfx/meshKit'
type THREE = typeof T
type G = T.Group
/** Einkaufen im Supermarkt: Die Artikel stehen im Aktionsregal, man legt sie in den Wagen (oder trägt zwei) und bezahlt sie an der Kasse. Erst dann wirken sie. */
export type KaufItem = Exclude<PerkItem, 'hearts'>
export const ARTIKEL: ReadonlyArray<{ id: KaufItem; name: string; kurz: string; cost: number; max: number; farbe: string }> = [
  { id: 'spawn', name: 'Autoschlüssel-Paket', kurz: 'SCHLÜSSEL', cost: 10, max: 1, farbe: '#1d4ed8' }, { id: 'speed', name: 'Turnschuhe', kurz: 'TURNSCHUHE', cost: 10, max: 1, farbe: '#ea580c' }, { id: 'jump', name: 'Sprungfedern', kurz: 'FEDERN', cost: 10, max: 1, farbe: '#7c3aed' },
  { id: 'armor', name: 'Schutzweste', kurz: 'WESTE', cost: 15, max: 1, farbe: '#334155' }, { id: 'heal', name: 'Gesundheitspaket', kurz: 'ERSTE HILFE', cost: 3, max: 5, farbe: '#16a34a' },
]
/** Lage des Regals im Ladenplan (Mitte, Breite) und seiner fünf Fächer */
export const REGAL_P = { u: 2.5, v: 6.6, w: 7 }, fachU = (i: number): number => REGAL_P.u + (i - 2) * (REGAL_P.w / 5)
export const OHNE_WAGEN = 2, REIHE = 9
export interface EinkaufDeps { THREE: THREE; scene: T.Scene; laeden: Poi[]; ich: () => { x: number; y: number; z: number; h: number; innen: boolean; ok: boolean }; /** der eigene Wagen, wenn er in der Nähe steht oder geschoben wird */ wagen: () => G | null; /** eigener Wagen ist unterwegs */ wagenWeg: () => boolean; wagenModell: () => G; packs: () => number; say: (t: string) => void; ton: (k: 'pick' | 'open' | 'jam' | 'punch', d: number) => void; aendert: (l: KaufItem[]) => void }
const FL = 0.27
export function makeEinkauf(d: EinkaufDeps) {
  const { THREE, scene } = d, ware = new THREE.Group(); ware.name = 'Aktionsregal'; ware.visible = false; scene.add(ware)
  let laden: Poi | null = null, W = 18, D = 14, gebaut = false, korb: KaufItem[] = [], band = false, sah = 0; const imKorb: G[] = [], reihe: G[] = [], stuecke = new Map<KaufItem, G[]>()
  const std = (c: number | string, r = 0.6, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), weiss = std(0xf3f5f6, 0.45), dunkel = std(0x1d2127, 0.7), stahl = std(0xc9ced4, 0.25, 0.85), rot = std(0xd3281e, 0.5), gruen = std(0x15803d, 0.55), orange = std(0xea580c, 0.55), blau = std(0x1d4ed8, 0.5), gold = std(0xe3b341, 0.25, 0.8), lila = std(0x7c3aed, 0.3, 0.5), oliv = std(0x3b4450, 0.85), regalM = std(0x33383f, 0.6), holz = std(0xd8c3a0, 0.8)
  const tafel = (w: number, h: number, mal: (c: CanvasRenderingContext2D, W: number, H: number) => void): T.Mesh => { const c = document.createElement('canvas'); c.width = 512; c.height = Math.round((512 * h) / w); mal(c.getContext('2d')!, c.width, c.height); const t = new THREE.CanvasTexture(c); t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return new THREE.Mesh(new THREE.PlaneGeometry(w, h), new THREE.MeshStandardMaterial({ map: t, roughness: 0.6, emissive: 0xffffff, emissiveMap: t, emissiveIntensity: 0.18 })) }
  /** Ein Stück Ware, Ursprung unten in der Mitte, Vorderseite +z */
  const modell = (id: KaufItem): G => {
    const g = new THREE.Group(), b = new Batch(THREE)
    if (id === 'speed') { b.box(orange, 0.3, 0.1, 0.36, 0, 0.05, 0).box(weiss, 0.31, 0.02, 0.37, 0, 0.1, 0); for (const s of [-1, 1]) { const x = s * 0.075; b.geo(new THREE.CapsuleGeometry(0.045, 0.17, 5, 12).rotateX(Math.PI / 2).scale(1, 0.45, 1), weiss, x, 0.135, 0.01).geo(new THREE.CapsuleGeometry(0.041, 0.13, 6, 12).rotateX(Math.PI / 2).scale(1, 0.95, 1), s > 0 ? orange : rot, x, 0.168, 0.015).geo(new THREE.CylinderGeometry(0.043, 0.047, 0.08, 14), s > 0 ? orange : rot, x, 0.205, -0.065).geo(new THREE.CylinderGeometry(0.031, 0.031, 0.082, 12), dunkel, x, 0.207, -0.065); for (let k = 0; k < 4; k++) b.box(weiss, 0.05, 0.007, 0.01, x, 0.212 - k * 0.006, -0.012 + k * 0.024) } }
    else if (id === 'jump') { for (const s of [-1, 1]) { const x = s * 0.09, p = Array.from({ length: 60 }, (_, i) => new THREE.Vector3(x + Math.cos(i * 0.62) * 0.052, 0.03 + i * 0.0036, Math.sin(i * 0.62) * 0.052)); b.geo(new THREE.TubeGeometry(new THREE.CatmullRomCurve3(p), 150, 0.009, 7), stahl).geo(new THREE.CylinderGeometry(0.075, 0.08, 0.03, 20), lila, x, 0.015, 0).geo(new THREE.CapsuleGeometry(0.052, 0.13, 5, 12).rotateX(Math.PI / 2).scale(1, 0.4, 1), lila, x, 0.265, 0.02).box(dunkel, 0.13, 0.02, 0.035, x, 0.29, 0.04) } }
    else if (id === 'armor') { const f = (x: number, y: number, w: number, h: number, t: number, m: T.Material, z = 0) => b.box(m, w, h, t, x, y, z); f(0, 0.21, 0.36, 0.3, 0.09, oliv); f(0, 0.36, 0.26, 0.07, 0.085, oliv); for (const s of [-1, 1]) { f(s * 0.1, 0.42, 0.065, 0.1, 0.1, oliv); f(s * 0.185, 0.16, 0.03, 0.18, 0.11, dunkel) } for (let i = 0; i < 3; i++) { f(-0.115 + i * 0.115, 0.13, 0.095, 0.12, 0.05, dunkel, 0.06); f(-0.115 + i * 0.115, 0.185, 0.1, 0.03, 0.055, oliv, 0.062) } for (let i = 0; i < 3; i++) f(0, 0.24 + i * 0.035, 0.33, 0.012, 0.012, dunkel, 0.049); f(0, 0.345, 0.15, 0.045, 0.01, weiss, 0.047) }
    else if (id === 'heal') { b.box(gruen, 0.34, 0.24, 0.16, 0, 0.13, 0).box(weiss, 0.12, 0.036, 0.006, 0, 0.13, 0.083).box(weiss, 0.036, 0.12, 0.006, 0, 0.13, 0.083).box(dunkel, 0.345, 0.012, 0.165, 0, 0.17, 0).geo(new THREE.TorusGeometry(0.055, 0.011, 8, 18, Math.PI), dunkel, 0, 0.25, 0); for (const s of [-1, 1]) b.box(stahl, 0.03, 0.045, 0.012, s * 0.11, 0.17, 0.084) }
    else { b.box(blau, 0.26, 0.34, 0.012, 0, 0.19, -0.03).box(weiss, 0.22, 0.06, 0.004, 0, 0.31, -0.022); for (let i = 0; i < 5; i++) { const a = -0.9 + i * 0.45, x = Math.sin(a) * 0.075, y = 0.21 - Math.cos(a) * 0.09; b.geo(new THREE.CapsuleGeometry(0.018, 0.045, 5, 12).scale(1, 1, 0.5), [dunkel, rot, gold, orange, weiss][i], x, y, 0, 0, 0, a).box(stahl, 0.009, 0.05, 0.004, x * 1.75, y - 0.045, 0, 0, 0, a) } b.geo(new THREE.TorusGeometry(0.03, 0.005, 8, 22), gold, 0, 0.235, 0.004) }
    b.build(g); setShadow(g); return g
  }
  const bauen = (p: Poi) => {
    const r = p.rot ?? 0; W = (r % 2 ? p.b.d : p.b.w) / 2; D = (r % 2 ? p.b.w : p.b.d) / 2; laden = p; ware.position.set(p.b.x, 0, p.b.z); ware.rotation.y = (r * Math.PI) / 2; ware.updateMatrixWorld(true)
    if (gebaut) return; gebaut = true
    const b = new Batch(THREE), { u, v, w } = REGAL_P, g = new THREE.Group(); b.box(regalM, w, 2.1, 0.08, u, FL + 1.05, v).box(regalM, w, 0.2, 1.14, u, FL + 0.1, v)
    for (const s of [-1, 1]) { for (const y of [0.62, 1.12, 1.62]) b.box(holz, w, 0.035, 0.46, u, FL + y, v + s * 0.29).box(weiss, w, 0.055, 0.012, u, FL + y - 0.005, v + s * 0.525) } for (let i = 0; i <= 5; i++) b.box(regalM, 0.05, 2.1, 1.1, u - w / 2 + (i * w) / 5, FL + 1.05, v)
    b.build(g); setShadow(g); ware.add(g)
    ARTIKEL.forEach((a, i) => { const l: G[] = [], x = fachU(i), m0 = modell(a.id); for (const s of [-1, 1]) { for (const y of [0.2, 0.64, 1.14]) for (let k = 0; k < 3; k++) { const m = m0.clone(); m.position.set(x + (k - 1) * 0.42, FL + y, v + s * 0.3); m.rotation.y = s > 0 ? 0 : Math.PI; ware.add(m); l.push(m) }
      const t = tafel(1.3, 0.4, (c, cw, ch) => { c.fillStyle = a.farbe; c.fillRect(0, 0, cw, ch); c.fillStyle = '#fff'; c.textAlign = 'center'; c.textBaseline = 'middle'; c.font = '800 58px Arial'; c.fillText(a.kurz, cw / 2, ch * 0.34); c.fillStyle = '#ffe45c'; c.font = '800 46px Arial'; c.fillText(`${a.cost} Vokabeln`, cw / 2, ch * 0.74) }); t.position.set(x, FL + 1.87, v + s * 0.56); t.rotation.y = s > 0 ? 0 : Math.PI; ware.add(t) } stuecke.set(a.id, l) })
    // Einkaufswagen: ineinandergeschoben in einer Reihe zwischen zwei Bügeln
    for (let i = 0; i < REIHE; i++) { const m = d.wagenModell(); m.position.set(-W + 2, FL, -D + 5.55 - i * 0.29); m.rotation.y = Math.PI; m.userData.neu = false; ware.add(m); reihe.push(m) }
  }
  const lokal = (): { u: number; v: number } => { const p = d.ich(), c = Math.cos(ware.rotation.y), s = Math.sin(ware.rotation.y), dx = p.x - (laden?.b.x ?? 0), dz = p.z - (laden?.b.z ?? 0); return { u: dx * c - dz * s, v: dx * s + dz * c } }
  const nah = (): number => { const p = d.ich(); if (!laden || !ware.visible || !p.innen || !p.ok || band) return -1; const q = lokal(), dv = Math.abs(q.v - REGAL_P.v); if (dv > 2.1 || dv < 0.3) return -1; const i = Math.round((q.u - REGAL_P.u) / (REGAL_P.w / 5)) + 2; return i >= 0 && i < 5 && Math.abs(q.u - fachU(i)) < 0.75 ? i : -1 }
  const legHin = () => { for (const m of imKorb) m.removeFromParent(); imKorb.length = 0; const w = d.wagen(); korb.forEach((id, i) => { const m = modell(id); m.userData.neu = true; if (band) { m.position.set(2.0 - 0.05, FL + 0.9, -D + 4.4 + i * 0.42); ware.add(m) } else if (w) { m.position.set(((i % 2) - 0.5) * 0.2, 0.53 + Math.floor(i / 4) * 0.2, 0.22 - (Math.floor(i / 2) % 2) * 0.32); m.rotation.y = i * 1.3; m.scale.setScalar(0.85); w.add(m) } else return; imKorb.push(m) }) }
  const setz = (l: KaufItem[]) => { korb = l; legHin(); d.aendert([...l]) }
  const nimm = (i: number) => {
    const a = ARTIKEL[i], n = korb.filter((q) => q === a.id).length + (a.id === 'heal' ? d.packs() : 0); if (n >= a.max) { d.say(a.id === 'heal' ? 'Mehr als fünf Gesundheitspakete kannst du nicht mitnehmen.' : `${a.name} hast du schon ${d.wagen() ? 'im Wagen' : 'in der Hand'}.`); d.ton('jam', 0); return }
    if (!d.wagen() && korb.length >= OHNE_WAGEN) { d.say('Deine Hände sind voll. Hol dir vorn einen Einkaufswagen.'); d.ton('jam', 0); return }
    const l = stuecke.get(a.id)!, frei = l.find((m) => m.visible); if (frei) { frei.visible = false; window.setTimeout(() => { frei.visible = true }, 25000) } d.ton('pick', 0); setz([...korb, a.id]); d.say(korb.length === 1 ? `${a.name} eingepackt. Bezahlen kannst du vorn an der Kasse.` : `${a.name} eingepackt.`)
  }
  return {
    hinweis: (): string | null => { const i = nah(); return i < 0 ? null : `${ARTIKEL[i].name} ${d.wagen() ? 'in den Wagen legen' : 'nehmen'} (G)` }, taste: (): boolean => { const i = nah(); if (i < 0) return false; nimm(i); return true },
    tick: (dt: number) => {
      const p = d.ich(); let b: Poi | null = null, e = 80; for (const l of d.laeden) { const q = Math.hypot(l.b.x - p.x, l.b.z - p.z); if (q < e) { e = q; b = l } } ware.visible = !!b; if (b && b !== laden) bauen(b); if (!b) { if (korb.length && !band) setz([]); return }
      const weg = d.wagenWeg() ? 1 : 0; reihe.forEach((m, i) => { m.visible = i >= weg })
      // ohne Bezahlen hinaus: die Ware geht zurück ins Regal
      sah -= dt; if (korb.length && !p.innen && !band && sah <= 0 && laden) { const q = lokal(); if (Math.abs(q.u) > W + 1 || Math.abs(q.v) > D + 1) { sah = 2; setz([]); d.ton('jam', 0); d.say('Piep! Du hast nicht bezahlt. Die Sachen kommen zurück ins Regal.') } }
      if (band) imKorb.forEach((m, i) => { const z = -D + 4.6 + i * 0.42; m.position.z += (z - m.position.z) * Math.min(1, dt * 3) }); else if (korb.length && d.wagen() && !imKorb.length) legHin()
    },
    /** An der Kasse: Ware aufs Band oder zurück in den Wagen */ kasse: (an: boolean) => { if (band === an) return; band = an; legHin() }, bezahlt: (id: KaufItem) => { const i = korb.indexOf(id); if (i < 0) return; d.ton('pick', 0); setz(korb.filter((_, k) => k !== i)) }, zurueck: (id: KaufItem) => { const i = korb.indexOf(id); if (i >= 0) setz(korb.filter((_, k) => k !== i)) },
    korb: () => [...korb], dev: () => ({ ware, laden, W, D }), dispose: () => { scene.remove(ware) },
  }
}
