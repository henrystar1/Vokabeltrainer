import type * as T from 'three'
import type { EinsatzUi } from './einsatzSys'
import { GLEICHZEITIG, KEY, TYP, TYPEN, VERBLUTEN, VERSORGEN, anzahl, feindGang, huetteVon, lebenVon, liesGang, neueGang, welleVon, type Gang, type Typ } from './gang'
import { H, HUETTEN, LICHTUNG, PLATZ, bodenY, drinnen, tuerVon } from './huette'
import { baueHuetten } from './huetteMesh'
import { newWalker, stepWalker, type Walker } from './foot'
type THREE = typeof T
type G = T.Group

/** Gangs im Spiel: Mitglieder, Einladungen, Hütte, Angriffswellen. Wer die Welle startet, rechnet die Gegner und schickt ihre Lage an die eigene Gang. */
export interface Mitspieler { id: string; name: string; x: number; y: number; z: number; sp: number; fuss: boolean; du: boolean; h?: number }
/** Wer getragen wird, liegt quer auf den Armen */
export const aufArmen = (x: number, y: number, z: number, h: number) => ({ x: x + Math.sin(h) * 0.42 + Math.cos(h) * 0.85, y: y + 0.92, z: z + Math.cos(h) * 0.42 - Math.sin(h) * 0.85, h: h + Math.PI / 2 })
export interface GangDeps {
  THREE: THREE; scene: T.Scene; id: string; name: () => string
  ich: () => { x: number; y: number; z: number; h: number; sp: number; fuss: boolean; ok: boolean; du: boolean; v: number }
  leute: () => Mitspieler[]; setFuss: (p: { x?: number; y?: number; z?: number; h?: number }) => void
  senden: (p: Record<string, unknown>) => void
  figur: (typ: Typ, farbe: string, hose: string, n: number, name: string) => G; pose: (m: G, ph: number, sp: number, liegt: number, schlag: number) => void
  frei: (ax: number, ay: number, az: number, bx: number, by: number, bz: number) => boolean
  schuss: (ax: number, ay: number, az: number, bx: number, by: number, bz: number, art: 'pistol' | 'shotgun' | 'smg') => void
  treffer: (d: number) => void; heile: (hp: number) => void; munition: () => void; leben: () => number; max: () => number
  say: (s: string) => void; ton: (k: 'alarm' | 'pick' | 'open' | 'punch' | 'jam' | 'bruch' | 'ring', d: number) => void; lohn: (g: string) => void; blende: () => void
  /** Panel neu zeichnen */ aendert: () => void
}
interface Feind { id: number; typ: Typ; w: Walker; hp: number; max: number; cd: number; ziel: string; zielT: number; tot: number; aim: number; schlag: number; hak: number; ox: number; oz: number; seite: number; m?: G; /** nur bei Zuschauern: gemeldete Lage */ tx: number; ty: number; tz: number; th: number; tsp: number }
interface Welle { host: string; n: number; rest: Typ[]; feinde: Feind[]; huette: number; leute: number; t: number; naechst: number; gesamt: number; tot: number; am: number }
interface Mitglied { id: string; name: string; g: Gang; am: number; liegt: boolean; traegt: string }
const wrap = (a: number) => Math.atan2(Math.sin(a), Math.cos(a)), kl = (v: number, a = 0, b = 1) => Math.max(a, Math.min(b, v))
export interface GangStand { gang: Gang | null; leute: Array<{ id: string; name: string; ich: boolean; chef: boolean; liegt: boolean }>; einladbar: Array<{ id: string; name: string; gang: string; gefragt: boolean }>; anfrage: { von: string; gang: Gang } | null; huette: string; welle: number; laeuft: boolean; gegner: number }

export function makeGang(d: GangDeps) {
  const { THREE, scene } = d, bau = baueHuetten(THREE); scene.add(bau.root)
  let gang: Gang | null = null; try { gang = liesGang(JSON.parse(localStorage.getItem(KEY) ?? 'null')) } catch { /* keine */ }
  const andere = new Map<string, Mitglied>(), gefragt = new Map<string, number>()
  let anfrage: GangStand['anfrage'] = null, hiT = 0, netT = 0, welle: Welle | null = null, nr = 1, schildT = 0, kasseT = 0, warnT = 0
  /** Ich liege verletzt am Boden: seit t Sekunden; wer trägt mich? */
  let liege: { t: number; traeger: string; bett: boolean } | null = null, trage = '', pflege: { id: string; t: number } | null = null
  const merk = () => { try { if (gang) localStorage.setItem(KEY, JSON.stringify(gang)); else localStorage.removeItem(KEY) } catch { /* egal */ } d.aendert() }
  const hi = () => { hiT = 5; if (gang) d.senden({ k: 'hi', g: gang, n: d.name(), l: liege ? 1 : 0, t: trage }) }
  const jetzt = () => performance.now() / 1000
  const mit = (): Mitglied[] => (gang ? [...andere.values()].filter((m) => m.g.id === gang!.id && jetzt() - m.am < 14) : [])
  const inGang = (id: string): boolean => mit().some((m) => m.id === id)
  const hi0 = () => (gang ? huetteVon(gang.id) : -1), ort = () => HUETTEN[Math.max(0, hi0())]
  const nah = (o: { x: number; z: number }, r: number): boolean => { const i = hi0(), p = d.ich(); return i >= 0 && p.fuss && p.ok && !liege && drinnen(i, p.x, p.z, p.y) && Math.hypot(p.x - HUETTEN[i].x - o.x, p.z - HUETTEN[i].z - o.z) < r }

  /* ---- Gang verwalten ---- */
  const gruende = (name: string, farbe: string): string | null => { const g = neueGang(name, farbe, d.id); if (!g) return 'Der Name braucht mindestens zwei Zeichen.'; gang = g; merk(); hi(); d.ton('open', 0); d.say(`Deine Gang „${g.name}“ ist gegründet! Eure Hütte heißt „${ort().name}“ und liegt nördlich vor der Stadt.`); return null }
  const verlasse = () => { if (!gang) return; if (welle) ende(null); d.senden({ k: 'weg' }); gang = null; trage = ''; merk(); d.say('Du hast die Gang verlassen.') }
  const lade = (id: string) => { if (!gang) return; gefragt.set(id, jetzt()); d.senden({ k: 'ein', to: id, g: gang, n: d.name() }); d.ton('pick', 0); d.aendert() }
  const antwort = (ja: boolean) => { const a = anfrage; anfrage = null; if (a && ja) { if (welle) ende(null); gang = { ...a.gang }; merk(); hi(); d.ton('open', 0); d.say(`Willkommen bei „${gang.name}“! Eure Hütte steht auf der Karte.`) } d.aendert() }

  /* ---- Wellen ---- */
  const stell = (w: Welle) => {
    const typ = w.rest.shift(); if (!typ) return; const h = ort(), a = Math.floor(Math.random() * 3) * 2.1 + w.n + Math.random() * 0.9; let x = 0, z = 0
    for (let k = 0; k < 14; k++) { const r = LICHTUNG + 12 + Math.random() * 16, b = a + k * 0.45; x = h.x + Math.sin(b) * r; z = h.z + Math.cos(b) * r; const p = stepWalker(newWalker(x, z, 0), { fwd: false, back: false, left: false, right: false }, 0.02); if (Math.hypot(p.x - x, p.z - z) < 0.02) break }
    const hp = lebenVon(typ, w.n); w.feinde.push({ id: nr++, typ, w: { ...newWalker(x, z, Math.atan2(h.x - x, h.z - z)), hp: 100 }, hp, max: hp, cd: 1 + Math.random(), ziel: '', zielT: 0, tot: 0, aim: 0, schlag: 0, hak: 0, ox: x, oz: z, seite: Math.random() < 0.5 ? 1 : -1, tx: x, ty: 0, tz: z, th: 0, tsp: 0 })
  }
  const start = () => {
    if (!gang || welle) return; const leute = 1 + mit().length, n = gang.stufe, l = welleVon(n, leute)
    welle = { host: d.id, n, rest: l, feinde: [], huette: 100, leute, t: 0, naechst: 6, gesamt: l.length, tot: 0, am: jetzt() }; d.ton('alarm', 0)
    d.say(`Welle ${n}: ${l.length} von den „${feindGang(n).name}“ greifen an!${leute > 1 ? ` Ihr seid zu ${leute === 2 ? 'zweit' : leute === 3 ? 'dritt' : `${leute}`}.` : ''} Verteidigt die Hütte!`); d.senden({ k: 'los', g: gang.id, w: n, z: l.length, n: d.name() }); d.aendert()
  }
  const weg = (f: Feind) => { if (f.m) scene.remove(f.m); f.m = undefined }
  /** sieg = true/false, null = abgebrochen */
  function ende(sieg: boolean | null, melden = true): void {
    const w = welle; if (!w) return; welle = null; for (const f of w.feinde) if (f.tot <= 0 || sieg !== true) weg(f); else window.setTimeout(() => weg(f), 4000)
    if (w.host === d.id && melden) d.senden({ k: 'aus', g: gang?.id, s: sieg === null ? 2 : sieg ? 1 : 0, w: w.n })
    if (sieg && gang) { gang = { ...gang, stufe: Math.max(gang.stufe, w.n + 1) }; merk(); hi(); d.ton('ring', 0); d.say(`Welle ${w.n} überstanden! Am Tisch startet ihr Welle ${w.n + 1}.`); if (Math.hypot(d.ich().x - ort().x, d.ich().z - ort().z) < 150) d.lohn(`Welle ${w.n}`) }
    else if (sieg === false) { d.ton('jam', 0); d.say(w.huette <= 0 ? `Die „${feindGang(w.n).name}“ haben die Hütte gestürmt. Versucht Welle ${w.n} noch einmal!` : `Alle sind verletzt, Welle ${w.n} ist verloren. Versucht es noch einmal!`) }
    if (liege) aufstehen(sieg === false ? 40 : 60, true); d.aendert()
  }
  /* ---- Verletzt und versorgen ---- */
  const helfer = () => { const h = ort(), da = new Map(d.leute().map((q) => [q.id, q])); return mit().filter((m) => { const q = da.get(m.id); return !m.liegt && q && Math.hypot(q.x - h.x, q.z - h.z) < 160 }) }
  function aufstehen(hp: number, ins: boolean): void { liege = null; const h = ort(); if (ins) { d.blende(); d.setFuss({ x: h.x - 4.6, y: bodenY(hi0()) + 0.05, z: h.z + 2.2, h: Math.PI / 2 }) } d.heile(hp); hi() }
  /** Leben auf 0: Während einer Welle an der eigenen Hütte liegt man verletzt da, statt ins Krankenhaus zu kommen */
  const faellt = (): boolean => {
    const p = d.ich(), h = ort(); if (liege) return true; if (!gang || !welle || !p.fuss || Math.hypot(p.x - h.x, p.z - h.z) > 130) return false
    if (trage) lass(); pflege = null
    if (!helfer().length) { d.say('Niemand kann dir helfen. Die Welle ist verloren.'); if (welle.host === d.id) { liege = { t: 0, traeger: '', bett: false }; ende(false) } else { liege = { t: 0, traeger: '', bett: false }; aufstehen(40, true) } return true }
    liege = { t: 0, traeger: '', bett: false }; d.ton('jam', 0); d.say('Du bist verletzt! Jemand aus deiner Gang muss dich in die Hütte tragen und versorgen.'); d.senden({ k: 'ko', g: gang.id, n: d.name() }); hi(); return true
  }
  function lass(): void { if (trage) { d.senden({ k: 'ab', to: trage }); trage = ''; hi() } }
  const verletzter = (): Mitspieler | null => { const p = d.ich(); if (!gang || !p.fuss || !p.ok || liege || trage) return null; const l = new Set(mit().filter((m) => m.liegt).map((m) => m.id)); if (!l.size || mit().length === 0) return null; return d.leute().find((q) => l.has(q.id) && ![...andere.values()].some((m) => m.traegt === q.id) && Math.hypot(q.x - p.x, q.z - p.z) < 2.6 && Math.abs(q.y - p.y) < 2) ?? null }

  const aktion = (): { t: string; tu: () => void } | null => {
    if (!gang || liege) return null; const i = hi0(), p = d.ich()
    if (pflege) return null
    if (trage) { if (i >= 0 && drinnen(i, p.x, p.z, p.y) && nah(PLATZ.liege, 2.6)) return { t: 'Auf die Liege legen und versorgen (G)', tu: () => { pflege = { id: trage, t: 0 }; d.senden({ k: 'pfl', to: trage }); d.ton('open', 0) } }; return { t: 'Absetzen (G)', tu: () => lass() } }
    const v = verletzter(); if (v) return { t: `${v.name} hochheben (G)`, tu: () => { trage = v.id; d.senden({ k: 'auf', to: v.id }); hi(); d.ton('pick', 0); d.say(`Trag ${v.name} zur Liege in der Hütte.`) } }
    if (nah(PLATZ.tisch, 2.5)) return welle ? null : { t: `Welle ${gang.stufe} starten: ${anzahl(gang.stufe, 1 + mit().length)} Gegner (G)`, tu: start }
    if (nah(PLATZ.apotheke, 2.1)) return d.leben() >= d.max() - 1 ? null : { t: kasseT > 0 ? `Verbandschrank ist leer (${Math.ceil(kasseT)} s)` : 'Verbinden (G)', tu: () => { if (kasseT > 0) return; kasseT = 30; d.heile(Math.min(d.max(), d.leben() + 60)); d.ton('pick', 0) } }
    if (nah(PLATZ.kiste, 2.3)) return { t: 'Waffen und Munition nehmen (G)', tu: () => { d.munition() } }
    return null
  }

  /* ---- Gegner rechnen (nur wer die Welle gestartet hat) ---- */
  const trefferAuf = (f: Feind, n: number) => { if (f.tot > 0) return; f.hp -= n; if (f.hp <= 0) { f.tot = 0.01; if (welle) { welle.tot++; const r = welle.gesamt - welle.tot; if (r === 5 || r === 1) d.say(r === 1 ? 'Nur noch einer!' : 'Noch fünf!') } } }
  const rechne = (w: Welle, dt: number) => {
    const h = ort(), i = hi0(), B = bodenY(i), p = d.ich(), M = mit(), Z: Mitspieler[] = [...(p.ok && !liege ? [{ id: d.id, name: '', x: p.x, y: p.y, z: p.z, sp: p.sp, fuss: p.fuss, du: p.du }] : []), ...d.leute().filter((q) => M.some((m) => m.id === q.id && !m.liegt))].filter((q) => Math.hypot(q.x - h.x, q.z - h.z) < 110)
    w.naechst -= dt; if (w.rest.length && w.naechst <= 0 && w.feinde.filter((f) => f.tot <= 0).length < GLEICHZEITIG) { stell(w); w.naechst = w.feinde.length % 4 ? 0.5 : Math.max(1.5, 5.5 - w.n * 0.25) }
    for (const f of w.feinde) {
      if (f.tot > 0) { f.tot += dt; continue }
      const T0 = TYP[f.typ], o = f.w; f.cd -= dt; f.zielT -= dt; f.schlag = Math.max(0, f.schlag - dt)
      if (f.zielT <= 0 || !Z.some((q) => q.id === f.ziel)) { f.zielT = 1 + Math.random(); let b = 1e9; f.ziel = ''; for (const q of Z) { const e = Math.hypot(q.x - o.x, q.z - o.z) + Math.random() * 8; if (e < b) { b = e; f.ziel = q.id } } }
      const q = Z.find((v) => v.id === f.ziel), ein = drinnen(i, o.x, o.z, o.y), zx = q ? q.x : h.x, zz = q ? q.z : h.z, zin = q ? drinnen(i, q.x, q.z, q.y) : true
      const e = Math.hypot(zx - o.x, zz - o.z), brust = q ? q.y + (q.du ? 0.65 : 1.15) : B + 1.2, sicht = !!q && e < Math.max(T0.reich, 4) && d.frei(o.x, o.y + 1.45, o.z, q.x, brust, q.z)
      let gx = zx, gz = zz; if (zin !== ein) { const t = tuerVon(i, o.x, o.z), A = ein ? t.innen : t.aussen, C = ein ? t.aussen : t.innen, da = Math.hypot(A.x - o.x, A.z - o.z) < 1.4 || (ein ? false : Math.abs(o.x - h.x) < 0.9 && Math.abs(o.z - h.z) < H.hz + 1.6); gx = da ? C.x : A.x; gz = da ? C.z : A.z }
      let geh = f.typ === 'schlaeger' ? e > 1.3 : !sicht || e > T0.reich * 0.75; f.aim = sicht && f.typ !== 'schlaeger' ? 1 : 0
      // niemand zu sehen: vor der Hütte stehen bleiben und sie beschießen
      const anH = Math.hypot(o.x - h.x, o.z - h.z); if (!q && anH < 13) geh = false
      let a = Math.atan2(gx - o.x, gz - o.z); const blick = sicht && !geh ? Math.atan2(zx - o.x, zz - o.z) : a
      f.hak += dt; if (f.hak > 0.8) { if (geh && Math.hypot(o.x - f.ox, o.z - f.oz) < 0.6) { f.seite = -f.seite; f.hak = -0.7 } else f.hak = 0; f.ox = o.x; f.oz = o.z } if (f.hak < 0) a += f.seite * 1.35
      // nicht ineinander laufen
      let dx = 0, dz = 0; for (const g of w.feinde) if (g !== f && g.tot <= 0) { const ex = o.x - g.w.x, ez = o.z - g.w.z, l = Math.hypot(ex, ez); if (l < 1.1 && l > 0.01) { dx += (ex / l) * (1.1 - l); dz += (ez / l) * (1.1 - l) } } if (dx || dz) { const c = Math.sin(a) + dx * 1.6, s = Math.cos(a) + dz * 1.6; a = Math.atan2(c, s) }
      const hr = geh ? a : blick; o.h += wrap(hr - o.h) * Math.min(1, dt * 9); const n = stepWalker({ ...o, stun: 0 }, { fwd: geh, back: false, left: false, right: false, pace: T0.v / 4.4 }, dt); f.w = { ...n, hp: 100 }
      if (f.cd > 0) continue
      if (f.typ === 'schlaeger' && q && e < T0.reich && Math.abs(q.y - o.y) < 1.6 && sicht) { f.cd = T0.takt; f.schlag = 0.45; schade(q, T0.schaden) }
      else if (sicht && q) { f.cd = T0.takt * (0.75 + Math.random() * 0.6); const hit = Math.random() < T0.treff * kl(1.15 - e / (T0.reich * 1.5), 0.3, 1) * (q.sp > 5 ? 0.6 : 1) * (q.du ? 0.7 : 1); feuer(f, q.x, brust, q.z, hit); if (hit) schade(q, T0.schaden) }
      else if (anH < 15 && (!q || zin)) { f.cd = T0.takt * 1.6; if (f.typ === 'schlaeger') f.schlag = 0.45; else feuer(f, h.x + (Math.random() - 0.5) * 8, B + 1.4, h.z + (Math.random() - 0.5) * 6, true); w.huette = Math.max(0, w.huette - (f.typ === 'boss' ? 1.1 : 0.75)); if (Math.random() < 0.3) d.ton('bruch', Math.hypot(p.x - o.x, p.z - o.z)) }
    }
    w.feinde = w.feinde.filter((f) => { if (f.tot > 7) { weg(f); return false } return true })
    if (warnT <= 0 && w.huette < 40) { warnT = 20; d.say('Die Hütte hält nicht mehr lange!') }
    if (w.huette <= 0) ende(false); else if (!w.rest.length && w.tot >= w.gesamt) ende(true); else if (!helfer().length && liege && w.t > 1) ende(false)
  }
  const feuer = (f: Feind, x: number, y: number, z: number, hit: boolean) => { const o = f.w, s = hit ? 0.15 : 1.3, art = f.typ === 'flinte' ? 'shotgun' : f.typ === 'boss' ? 'smg' : 'pistol', q: [number, number, number, number, number, number] = [o.x + Math.sin(o.h) * 0.7, o.y + 1.4, o.z + Math.cos(o.h) * 0.7, x + (Math.random() - 0.5) * s, y + (Math.random() - 0.5) * s, z + (Math.random() - 0.5) * s]; d.schuss(...q, art); if (mit().length) d.senden({ k: 'sch', g: gang?.id, a: q.map((v) => Math.round(v * 10) / 10), w: art }) }
  const schade = (q: Mitspieler, n: number) => { if (q.id === d.id) d.treffer(n); else d.senden({ k: 'dmg', to: q.id, g: gang?.id, d: n }) }

  /* ---- Bild ---- */
  const zeichne = (w: Welle, dt: number) => {
    const p = d.ich(), fg = feindGang(w.n)
    for (const f of w.feinde) {
      const o = f.w; if (!f.m) { f.m = d.figur(f.typ, fg.farbe, fg.hose, 500 + ((f.id * 13) % 90), f.typ === 'boss' ? `Boss der ${fg.name}` : ''); if (f.typ === 'boss') f.m.scale.setScalar(1.16); scene.add(f.m) }
      if (w.host !== d.id && f.tot <= 0) { const k = Math.min(1, dt * 9), l = Math.hypot(f.tx - o.x, f.tz - o.z); o.x += (f.tx - o.x) * (l > 8 ? 1 : k); o.y += (f.ty - o.y) * k; o.z += (f.tz - o.z) * (l > 8 ? 1 : k); o.h += wrap(f.th - o.h) * k; o.sp = f.tsp; o.ph += Math.min(8, o.sp) * dt * 1.7; f.schlag = Math.max(0, f.schlag - dt) }
      const m = f.m; m.visible = Math.hypot(o.x - p.x, o.z - p.z) < 420; if (!m.visible) continue
      if (f.tot > 0 && w.host !== d.id) f.tot += dt; m.position.set(o.x, o.y - (f.tot > 5.5 ? (f.tot - 5.5) * 0.5 : 0), o.z); m.rotation.y = o.h; (m.userData as { aim?: number }).aim = f.aim; d.pose(m, o.ph, f.tot > 0 ? 0 : o.sp, f.tot > 0 ? 1 : 0, f.schlag > 0 ? 1 - f.schlag / 0.45 : 9)
    }
  }
  const tick = (dt: number, sek: number) => {
    const p = d.ich(); bau.tick(sek, p.x, p.z); hiT -= dt; kasseT = Math.max(0, kasseT - dt); warnT -= dt; schildT -= dt; if (gang && hiT <= 0) hi()
    if (schildT <= 0) { schildT = 2; const n = new Map<number, Gang>(); for (const m of andere.values()) if (jetzt() - m.am < 14) n.set(huetteVon(m.g.id), m.g); if (gang) n.set(hi0(), gang); HUETTEN.forEach((h, i) => { const g = n.get(i); bau.schild(i, g?.name ?? h.name, g?.farbe ?? '#94a3b8') }) }
    if (liege) {
      liege.t += dt; const m = liege.traeger ? d.leute().find((q) => q.id === liege!.traeger) : null
      if (liege.bett) { const h = ort(); d.setFuss({ x: h.x - 6.1, y: bodenY(hi0()) + 0.45, z: h.z + 1.75, h: Math.PI }) } else if (m) { d.setFuss(aufArmen(m.x, m.y, m.z, m.h ?? 0)) } else if (liege.traeger) liege.traeger = ''
      if (liege.t > VERBLUTEN) { d.say('Die Hilfe kam zu spät. Du wachst geschwächt in der Hütte auf.'); aufstehen(25, true) }
    }
    if (trage) { const q = mit().find((m) => m.id === trage); if (!q || !q.liegt || !p.ok || !p.fuss) { trage = ''; pflege = null } }
    if (pflege) { pflege.t += dt; if (!trage || !nah(PLATZ.liege, 3.2)) { pflege = null; if (trage) d.senden({ k: 'auf', to: trage }) } else if (pflege.t >= VERSORGEN) { d.senden({ k: 'heil', to: pflege.id, n: d.name() }); d.ton('pick', 0); d.say('Versorgt! Weiter geht’s.'); const m = andere.get(pflege.id); if (m) m.liegt = false; pflege = null; trage = ''; hi() } }
    const w = welle; if (!w) return; w.t += dt
    if (w.host === d.id) {
      rechne(w, dt); netT -= dt
      if (welle && netT <= 0 && mit().length) { netT = 0.2; const r = (v: number) => Math.round(v * 10) / 10; d.senden({ k: 'gs', g: gang?.id, w: w.n, hh: Math.round(w.huette), r: w.gesamt - w.tot, z: w.gesamt, e: w.feinde.map((f) => [f.id, TYPEN.indexOf(f.typ), r(f.w.x), r(f.w.y), r(f.w.z), Math.round(f.w.h * 100) / 100, r(f.w.sp), f.aim, f.tot > 0 ? 1 : 0, f.schlag > 0.3 ? 1 : 0]) }) }
    } else if (jetzt() - w.am > 6) { d.say('Die Welle wurde abgebrochen.'); ende(null, false); return }
    if (welle) zeichne(welle, dt)
  }

  /* ---- Nachrichten ---- */
  const empfang = (raw: unknown) => {
    const m = raw as Record<string, unknown> | null; if (!m || typeof m !== 'object' || typeof m.u !== 'string' || m.u === d.id) return; const u = m.u, k = m.k, name = typeof m.n === 'string' ? m.n.slice(0, 24) : andere.get(u)?.name ?? 'Jemand'
    if (k === 'hi') { const g = liesGang(m.g); if (!g) return; const a = andere.get(u); andere.set(u, { id: u, name, g, am: jetzt(), liegt: m.l === 1, traegt: typeof m.t === 'string' ? m.t : '' }); if (gang && g.id === gang.id) { if (!a || a.g.id !== g.id) { d.say(`${name} ist jetzt bei „${gang.name}“ dabei.`); gefragt.delete(u); hi() } if (g.stufe > gang.stufe) { gang = { ...gang, stufe: g.stufe }; merk() } } if (!a) d.aendert(); return }
    if (k === 'weg') { andere.delete(u); d.aendert(); return }
    if (k === 'ein' && m.to === d.id) { const g = liesGang(m.g); if (!g || (gang && g.id === gang.id) || anfrage) return; anfrage = { von: name, gang: g }; d.ton('ring', 0); d.say(`${name} lädt dich in die Gang „${g.name}“ ein. Öffne „Gang“ am Handy.`); d.aendert(); return }
    if (!gang || !inGang(u)) return
    if (m.to === d.id) {
      if (k === 'dmg') { const n = Number(m.d); if (n > 0 && n <= 60 && !liege) d.treffer(n) }
      else if (k === 'auf' && liege) { liege.traeger = u; liege.bett = false; d.say(`${name} trägt dich in die Hütte.`) } else if (k === 'ab' && liege) { const T = d.leute().find((q) => q.id === u); liege.traeger = ''; liege.bett = false; if (T) d.setFuss({ x: T.x, y: T.y + 0.05, z: T.z }) }
      else if (k === 'pfl' && liege) { liege.t = Math.min(liege.t, VERBLUTEN - 12); liege.bett = true; d.say(`${name} verbindet dich …`) } else if (k === 'heil' && liege) { d.say(`${name} hat dich versorgt!`); aufstehen(Math.round(d.max() * 0.65), true) }
      return
    }
    if (k === 'ko') { const a = andere.get(u); if (a) a.liegt = true; d.ton('jam', 0); d.say(`${name} ist verletzt! Trag ihn zur Liege in der Hütte.`); return }
    if (m.g !== gang.id) return
    if (k === 'los') { d.ton('alarm', 0); d.say(`${name} hat Welle ${Number(m.w) || 1} gestartet! ${Number(m.z) || ''} Gegner greifen eure Hütte an.`) }
    else if (k === 'tr' && welle?.host === d.id) { const f = welle.feinde.find((q) => q.id === m.i), n = Number(m.d); if (f && n > 0 && n <= 500) trefferAuf(f, n) }
    else if (k === 'sch' && Array.isArray(m.a) && m.a.length === 6 && m.a.every((v) => Number.isFinite(v))) { const a = m.a as number[]; d.schuss(a[0], a[1], a[2], a[3], a[4], a[5], m.w === 'shotgun' ? 'shotgun' : m.w === 'smg' ? 'smg' : 'pistol') }
    else if (k === 'aus' && welle && welle.host === u) ende(m.s === 2 ? null : m.s === 1, false)
    else if (k === 'gs' && Array.isArray(m.e) && (!welle || welle.host !== d.id)) {
      const n = Math.max(1, Math.min(99, Number(m.w) || 1)); if (!welle || welle.host !== u) { if (welle) ende(null, false); welle = { host: u, n, rest: [], feinde: [], huette: 100, leute: 1, t: 0, naechst: 0, gesamt: 0, tot: 0, am: jetzt() }; d.aendert() }
      const w = welle; w.am = jetzt(); w.huette = kl(Number(m.hh) || 0, 0, 100); w.gesamt = Math.min(99, Number(m.z) || 0); w.tot = w.gesamt - Math.min(99, Number(m.r) || 0); const da = new Set<number>()
      for (const e of (m.e as unknown[]).slice(0, 40)) { if (!Array.isArray(e) || e.length < 10 || !e.every((v) => typeof v === 'number' && Number.isFinite(v))) continue; const [id, ty, x, y, z, h, sp, aim, tot, sl] = e as number[]; da.add(id); let f = w.feinde.find((q) => q.id === id); if (!f) { f = { id, typ: TYPEN[ty] ?? 'schlaeger', w: { ...newWalker(x, z, h, y) }, hp: 1, max: 1, cd: 0, ziel: '', zielT: 0, tot: 0, aim: 0, schlag: 0, hak: 0, ox: 0, oz: 0, seite: 1, tx: x, ty: y, tz: z, th: h, tsp: sp }; w.feinde.push(f) } Object.assign(f, { tx: x, ty: y, tz: z, th: h, tsp: sp, aim }); if (tot && f.tot <= 0) f.tot = 0.01; if (sl && f.schlag <= 0) f.schlag = 0.45 }
      w.feinde = w.feinde.filter((f) => { if (!da.has(f.id)) { weg(f); return false } return true })
    }
  }
  const zielListe = (): Array<{ x: number; y: number; z: number; r: number; hit: (n: number) => void }> => (welle ? welle.feinde.filter((f) => f.tot <= 0).map((f) => ({ x: f.w.x, y: f.w.y + 0.95, z: f.w.z, r: f.typ === 'boss' ? 1 : 0.85, hit: (n: number) => { const w = welle; if (!w) return; if (w.host === d.id) trefferAuf(f, n); else d.senden({ k: 'tr', g: gang?.id, i: f.id, d: Math.round(n * 10) / 10 }) } })) : [])
  const ui = (): EinsatzUi | null => {
    if (!gang) return null
    if (liege) return { titel: 'Verletzt', frage: false, rest: Math.max(0, Math.round(VERBLUTEN - liege.t)), funk: liege.traeger ? 'Du wirst getragen …' : 'Warte auf Hilfe aus deiner Gang.', schritte: [], stand: Math.round((1 - liege.t / VERBLUTEN) * 100) }
    if (pflege) return { titel: 'Versorgen', frage: false, rest: 0, funk: 'Bleib an der Liege.', schritte: [], stand: Math.round((pflege.t / VERSORGEN) * 100) }
    const w = welle; if (!w) return null; const r = Math.max(0, w.gesamt - w.tot), l = mit().filter((m) => m.liegt)
    return { titel: `${gang.name}: Welle ${w.n}`, frage: false, rest: 0, funk: `Gegner ${r} · Hütte ${Math.ceil(w.huette)} %`, schritte: [{ t: `Besiegt die ${feindGang(w.n).name}`, ok: false, jetzt: !l.length }, ...l.map((m) => ({ t: `Versorg ${m.name} in der Hütte`, ok: false, jetzt: true }))], stand: w.gesamt ? Math.round((w.tot / w.gesamt) * 100) : 0 }
  }
  return {
    tick, empfang, faellt, ui, ziele: zielListe, gruende, verlasse, lade, antwort,
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    im: () => !!welle || !!liege, liegt: () => !!liege, getragen: () => !!liege?.traeger, traegt: () => !!trage && !pflege, wen: () => (pflege ? '' : trage), getragenVon: (id: string) => mit().some((m) => m.id === id && !!m.traegt), mate: inGang, /** liegt gerade bei uns und wird in der Hütte versorgt, nicht vom Rettungsdienst */ patient: (id: string) => mit().some((m) => m.id === id && m.liegt),
    faust: (x: number, z: number, h: number, n: number): boolean => { const f = zielListe().find((q) => Math.hypot(q.x - x, q.z - z) < 2.5 && Math.abs(wrap(Math.atan2(q.x - x, q.z - z) - h)) < 1.2); if (!f) return false; f.hit(n); return true },
    druck: (x: number, y: number, z: number, r: number) => { for (const f of zielListe()) { const e = Math.hypot(f.x - x, f.y - y, f.z - z); if (e < r) f.hit(160 * (1 - e / (r * 1.2))) } },
    ziel: () => { if (!gang || !welle) return null; const p = d.ich(), h = ort(); return Math.hypot(p.x - h.x, p.z - h.z) > 60 ? { x: h.x, z: h.z - 16 } : null }, huette: () => (gang ? { x: ort().x, z: ort().z - 16, name: gang.name, farbe: gang.farbe } : null),
    stop: () => { if (welle?.host === d.id) ende(null); else d.say('Die Welle kann nur beenden, wer sie gestartet hat.') },
    stand: (): GangStand => { const M = mit(), P = d.leute(); return { gang, leute: gang ? [{ id: d.id, name: d.name(), ich: true, chef: gang.chef === d.id, liegt: !!liege }, ...M.map((m) => ({ id: m.id, name: m.name, ich: false, chef: gang!.chef === m.id, liegt: m.liegt }))] : [], einladbar: P.filter((q) => !M.some((m) => m.id === q.id)).map((q) => ({ id: q.id, name: q.name, gang: andere.get(q.id)?.g.name ?? '', gefragt: jetzt() - (gefragt.get(q.id) ?? -99) < 20 })), anfrage, huette: gang ? ort().name : '', welle: gang?.stufe ?? 1, laeuft: !!welle, gegner: gang ? anzahl(gang.stufe, 1 + M.length) : 0 } },
    dev: () => ({ welle, liege, trage, start, trefferAuf }), dispose: () => { if (gang) d.senden({ k: 'weg' }); if (welle) for (const f of welle.feinde) weg(f); scene.remove(bau.root) },
  }
}
