import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { baueRaum, type RaumBau } from './raumMesh'
import { ORT, RAEUME, R_LVL, raumAt, raumClamp, tueren, type RaumId, type Stelle, type Tuer } from './raum'
import type { makeCrew } from './crewSys'
type THREE = typeof T
type G = T.Group
/** Innenräume betreten, verlassen und benutzen (Häuser der Hafenstadt, Schiffsrümpfe, U-Boot). Gebaut wird ein Raum erst beim ersten Betreten. */
export interface RaumDeps {
  THREE: THREE; scene: T.Scene; ich: () => { x: number; y: number; z: number; h: number; lvl: number; fuss: boolean; ok: boolean }; setFuss: (p: { x?: number; y?: number; z?: number; h?: number; lvl?: number; sw?: boolean }) => void
  figur: (n: number, name?: string) => G; pose: (m: G, ph: number, sp: number) => void; say: (t: string) => void; ton: (k: string, d: number) => void; heil: (n: number) => void; musik: (n: number) => void; blende: () => void; lohn: (c: number, t: string) => void; crew: () => ReturnType<typeof makeCrew> | undefined; frei: () => boolean
}
const RUNDGANG = 'vt-raum-rundgang'
export function makeRaeume(d: RaumDeps) {
  const bauten = new Map<RaumId, RaumBau>(), an: Record<string, number> = {}, warte = new Map<Stelle, number>(); let hier: RaumId | null = null, schiff: Tuer['schiff'], da = new Set<number>(), lied = 0, tuerT = 0, nahT: Tuer | null = null
  /* ---- Eingänge von außen: Portale an den Häusern, offene Luken auf den Schiffen ---- */
  const { THREE } = d, eing = new THREE.Group(), luken: Array<{ g: G; k: string }> = []; eing.name = 'Eingaenge'; d.scene.add(eing)
  const M = (c: number, r = 0.7, m = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m }), holz = M(0x23483f, 0.55), stein = M(0xd8cdb4, 0.85), stahl = M(0x8d979e, 0.45, 0.6), gelb = M(0xe5b322, 0.6), dunkel = new THREE.MeshBasicMaterial({ color: 0x0b0d10 }), warm = new THREE.MeshBasicMaterial({ color: 0xffdca0 })
  const kiste = (g: G, m: T.Material, w: number, h: number, t: number, x: number, y: number, z: number, rx = 0) => { const q = new THREE.Mesh(new THREE.BoxGeometry(w, h, t), m); q.position.set(x, y, z); q.rotation.x = rx; g.add(q); return q }
  const tafel = (t: string) => { const c = document.createElement('canvas'); c.width = 768; c.height = 128; const x = c.getContext('2d')!; x.fillStyle = '#14324a'; x.fillRect(0, 0, 768, 128); x.strokeStyle = '#d9b45a'; x.lineWidth = 6; x.strokeRect(8, 8, 752, 112); x.fillStyle = '#f7efd9'; x.textAlign = 'center'; x.textBaseline = 'middle'; let f = 72; do { x.font = `800 ${f}px Arial`; f -= 4 } while (x.measureText(t).width > 710); x.fillText(t, 384, 68); const q = new THREE.CanvasTexture(c); q.colorSpace = THREE.SRGBColorSpace; q.anisotropy = 8; return new THREE.MeshBasicMaterial({ map: q }) }
  const portal = (name: string): G => {
    const g = new THREE.Group(); kiste(g, stein, 0.3, 3, 0.34, -1.25, 1.5, 0); kiste(g, stein, 0.3, 3, 0.34, 1.25, 1.5, 0); kiste(g, stein, 3.1, 0.3, 0.42, 0, 3.1, 0); kiste(g, stein, 3.1, 0.1, 0.7, 0, 0.03, 0.15)
    for (const s of [-1, 1]) { kiste(g, holz, 1.06, 2.9, 0.1, s * 0.54, 1.5, 0.02); kiste(g, warm, 0.66, 1.1, 0.03, s * 0.54, 2.05, 0.08); kiste(g, holz, 0.05, 1.1, 0.05, s * 0.54, 2.05, 0.09); kiste(g, holz, 0.66, 0.05, 0.05, s * 0.54, 2.05, 0.09); kiste(g, gelb, 0.05, 0.34, 0.06, s * 0.12, 1.15, 0.12); kiste(g, stahl, 0.16, 0.34, 0.2, s * 1.62, 2.5, 0.12); kiste(g, warm, 0.12, 0.24, 0.16, s * 1.62, 2.5, 0.16) }
    const q = new THREE.Mesh(new THREE.PlaneGeometry(3.6, 0.6), tafel(name)); q.position.set(0, 3.62, 0.24); g.add(q); kiste(g, stahl, 3.7, 0.7, 0.08, 0, 3.62, 0.18); return g
  }
  const luke = (): G => { const g = new THREE.Group(); for (const s of [-1, 1]) { kiste(g, gelb, 0.1, 0.24, 1.3, s * 0.62, 0.12, 0); kiste(g, gelb, 1.34, 0.24, 0.1, 0, 0.12, s * 0.62) } kiste(g, dunkel, 1.16, 0.02, 1.16, 0, 0.05, 0); kiste(g, warm, 0.5, 0.012, 0.3, 0, 0.066, -0.3); kiste(g, stahl, 1.3, 1.3, 0.07, 0, 0.82, -0.76, -0.16); kiste(g, gelb, 0.3, 0.05, 0.1, 0, 1.1, -0.74, -0.16); for (const s of [-1, 1]) { const b = new THREE.Mesh(new THREE.TorusGeometry(0.3, 0.025, 8, 18, Math.PI), stahl); b.position.set(s * 0.32, 0.24, 0.5); b.rotation.y = Math.PI / 2; b.scale.y = 2.6; g.add(b) } for (let i = 0; i < 3; i++) kiste(g, stahl, 0.6, 0.03, 0.05, 0, 0.07, 0.1 + i * 0.16); return g }
  const kurz: Partial<Record<RaumId, string>> = { wunder: 'MINIATURWELT', kaffee: 'KAFFEERÖSTEREI', teppich: 'TEPPICHLAGER', grusel: 'GRUSELKELLER', hostel: 'HAFENHOSTEL', schoko: 'SCHOKOLADENFABRIK', fisch: 'FISCHMARKT', landung: 'LANDUNGSBRÜCKEN', konzert: 'GROSSER SAAL', tee: 'TEEKONTOR' }
  const stellEin = () => { const l = tueren(); for (const t of l) { const k = t.id + (t.schiff ?? ''); let q = luken.find((e) => e.k === k); if (!q) { const n = kurz[t.id]; q = { k, g: n ? portal(n) : luke() }; q.g.userData.neu = true; eing.add(q.g); luken.push(q) } const a = kurz[t.id] ? 0.74 : 1.05; q.g.position.set(t.x - Math.sin(t.h) * a, t.y - 0.02, t.z - Math.cos(t.h) * a); q.g.rotation.y = t.h } for (const q of luken) if (q.k.startsWith('frachter')) q.g.visible = l.some((t) => t.id + (t.schiff ?? '') === q.k) }
  const geschafft = (): Set<string> => { try { return new Set(JSON.parse(localStorage.getItem(RUNDGANG) ?? '[]') as string[]) } catch { return new Set() } }
  const hole = (id: RaumId): RaumBau => { let b = bauten.get(id); if (!b) { b = baueRaum(d.THREE, id, d.figur, d.pose); const o = ORT[id]; b.g.position.set(o.x, o.y, o.z); b.g.userData.neu = true; b.g.visible = false; d.scene.add(b.g); bauten.set(id, b) } return b }
  const drin = (): RaumId | null => { const p = d.ich(); return p.lvl === R_LVL ? raumAt(p.y)?.id ?? null : null }
  const rein = (t: Tuer) => { const r = RAEUME[t.id], o = ORT[t.id]; hole(t.id); schiff = t.schiff; da = new Set(); d.blende(); d.ton('open', 0); const c = raumClamp(o.x + r.ein.u + Math.sin(r.ein.h) * 1.7, o.z + r.ein.v + Math.cos(r.ein.h) * 1.7, o.y); d.setFuss({ x: c.x, y: o.y, z: c.z, h: r.ein.h, lvl: R_LVL, sw: false }); d.say(r.art === 'schiff' ? `${r.name}: Schau dich um. Überall, wo ein Knopf erscheint, kannst du etwas ausprobieren.` : `Willkommen: ${r.name}`) }
  const raus = () => { const id = drin(); if (!id) return; if (id === 'uboot') { const c = d.crew(); if (c?.an()) { c.raus(); return } } const l = tueren(), t = l.find((q) => q.id === id && q.schiff === schiff) ?? l.find((q) => q.id === id); d.blende(); d.ton('open', 0); if (t) d.setFuss({ x: t.x, y: t.y + 0.05, z: t.z, h: t.h, lvl: 0, sw: false }); else d.setFuss({ x: 1008, y: 0.05, z: 800, h: 0, lvl: 0, sw: false }) }
  const lokal = () => { const p = d.ich(), id = drin(); return id ? { id, u: p.x - ORT[id].x, v: p.z - ORT[id].z, y: p.y - ORT[id].y } : null }
  const stelle = (): { s: Stelle; i: number } | null => { const q = lokal(); if (!q) return null; let b: { s: Stelle; i: number } | null = null, bd = 99; RAEUME[q.id].stellen.forEach((s, i) => { if (s.w.e === 'station') return; const e = Math.hypot(q.u - s.u, q.v - s.v); if (e < (s.r ?? 1.7) && e < bd && (warte.get(s) ?? 0) <= 0) { b = { s, i }; bd = e } }); return b }
  const amAusgang = () => { const q = lokal(); if (!q) return false; const r = RAEUME[q.id]; return Math.hypot(q.u - r.ein.u, q.v - r.ein.v) < 1.35 }
  const nutze = ({ s, i }: { s: Stelle; i: number }) => {
    const w = s.w, id = drin()!; warte.set(s, w.e === 'an' ? Math.min(6, w.s) : 4)
    if (w.e === 'heil') { d.heil(w.n); d.ton('pick', 0) } else if (w.e === 'schlaf') { d.blende(); d.heil(100) } else if (w.e === 'musik') { d.musik(lied++) } else if (w.e === 'ton') d.ton(w.ton, 0); else if (w.e === 'an') { an[w.id] = w.s; if (w.ton) d.ton(w.ton, w.ton === 'bigboom' ? 14 : 0) } if (s.sag) d.say(s.sag)
    const l = RAEUME[id].stellen, n = l.filter((q) => q.zaehlt).length; if (s.zaehlt) { da.add(i); if (n > 1 && da.size === n) { const g = geschafft(), neu = !g.has(id); g.add(id); try { localStorage.setItem(RUNDGANG, JSON.stringify([...g])) } catch { /* egal */ } da = new Set(); d.ton('jubel', 0); if (neu) d.lohn(120, `Rundgang ${RAEUME[id].name}`); else d.say('Alles ausprobiert!') } }
  }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok) return null; if (p.lvl === R_LVL) { const c = drin() === 'uboot' ? d.crew() : undefined; if (c?.sinkt() && Math.hypot(lokal()!.u, lokal()!.v + 2) < 3.4) return { t: 'Raus aus dem Boot! (G)', tu: raus }; const q = c?.aktion(); if (q) return q; const s = stelle(); if (s) return { t: s.s.t, tu: () => nutze(s) }; return amAusgang() ? { t: RAEUME[drin()!]?.art === 'schiff' ? 'Hinaufklettern (G)' : 'Hinausgehen (G)', tu: raus } : null }
    return nahT && Math.hypot(p.x - nahT.x, p.z - nahT.z) < 1.9 && Math.abs(p.y - nahT.y) < 1.3 && d.frei() ? { t: nahT.t, tu: () => rein(nahT!) } : null
  }
  return {
    aktion, raus, drin, tueren, plan: (id: RaumId) => ({ ...RAEUME[id], ort: ORT[id] }), hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true }, bau: () => (drin() === 'uboot' || d.crew()?.an() ? hole('uboot') : null), rein: (id: RaumId) => { const t = tueren().find((q) => q.id === id); if (t) rein(t) },
    tick: (dt: number, sec: number) => {
      for (const k in an) an[k] = Math.max(0, an[k] - dt); for (const [s, t] of warte) if (t > 0) warte.set(s, t - dt)
      const id = drin(); if (id !== hier) { hier = id; for (const [k, b] of bauten) b.g.visible = k === id } if (id) { const b = hole(id); b.g.visible = true; b.tick(sec, dt, an); b.g.updateMatrixWorld(true); return }
      const p = d.ich(); eing.visible = p.x > 640; if (eing.visible) { stellEin(); eing.updateMatrixWorld(true) }
      tuerT -= dt; if (tuerT <= 0) { tuerT = 0.2; nahT = p.x > 800 && p.fuss ? tueren().filter((t) => Math.hypot(t.x - p.x, t.z - p.z) < 4 && Math.abs(t.y - p.y) < 2).sort((a, c) => Math.hypot(a.x - p.x, a.z - p.z) - Math.hypot(c.x - p.x, c.z - p.z))[0] ?? null : null }
    },
    ui: (): EinsatzUi | null => { const id = drin(); if (!id || id === 'uboot') return null; const l = RAEUME[id].stellen.filter((s) => s.zaehlt), n = l.length; return { titel: RAEUME[id].name, frage: false, rest: 0, funk: `Ausprobiert: ${da.size} von ${n}`, schritte: RAEUME[id].stellen.map((s, i) => ({ t: s.t.replace(' (G)', ''), ok: da.has(i), jetzt: false })).filter((q) => q.t), stand: Math.round((da.size / n) * 100) } },
    dispose: () => { d.scene.remove(eing); for (const b of bauten.values()) d.scene.remove(b.g) },
  }
}
