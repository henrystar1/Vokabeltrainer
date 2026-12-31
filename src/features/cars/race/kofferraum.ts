import type * as T from 'three'
import { GUN_ORDER, type GunKind } from './guns'
import { ARTEN, PACK_MAX, WARE, liesVorrat, zahl, type Art, type Vorrat } from './silvester'

type THREE = typeof T
/** Kofferraum je Auto und die Tasche, die nach dem Tod am Boden liegen bleibt.
 *  Jeder Kofferraum gehört dem, der das Auto geparkt hat oder fährt; andere fragen ihn übers Netz (Ereignis `bw`, k = t… und k…). */
export type Sache = GunKind | 'baton'
export interface Stueck { k: Sache; /** gekaufte Waffe von diesem Spieler ('' = geliehen oder gefunden) */ o: string }
export interface Inhalt { w: Stueck[]; f: Vorrat; /** Schätze aus dem Schloss, Ware aus Containern (nur in Taschen) */ s?: number[]; c?: number[] }
/** geheimes Regal des Autohaus-Besitzers: bleibt dort liegen, egal welches Auto man fährt */
export const VERSTECK_K = 'versteck'
/** Regal im Tresorkeller unter dem Autohaus */
export const KELLER_K = 'keller'
export const REGALE: readonly string[] = [VERSTECK_K, KELLER_K]
export const W_MAX = 12, FRIST = 10 * 60000, FAHR = 'fahr'
export const leer = (): Inhalt => ({ w: [], f: {} })
export const istLeer = (i: Inhalt): boolean => !i.w.length && !zahl(i.f) && !i.s?.length && !i.c?.length
export const plus = (a: Vorrat, b: Vorrat): Vorrat => { const o = { ...a }; for (const k of ARTEN) if (b[k]) o[k] = (o[k] ?? 0) + b[k]!; return o }
const zusammen = (a: Inhalt, b: Inhalt): Inhalt => ({ w: [...a.w, ...b.w], f: plus(a.f, b.f), ...(a.s || b.s ? { s: [...(a.s ?? []), ...(b.s ?? [])] } : {}), ...(a.c || b.c ? { c: [...(a.c ?? []), ...(b.c ?? [])] } : {}) })
/** Was passt noch hinein, was bleibt übrig? */
export function einpacken(drin: Inhalt, v: Inhalt): { drin: Inhalt; rest: Inhalt } {
  const n = Math.max(0, W_MAX - drin.w.length), f = { ...drin.f }, rf: Vorrat = {}
  for (const a of ARTEN) { const m = v.f[a] ?? 0; if (!m) continue; const p = Math.max(0, Math.min(m, WARE[a].pack * PACK_MAX - (f[a] ?? 0))); if (p) f[a] = (f[a] ?? 0) + p; if (m > p) rf[a] = m - p }
  return { drin: { ...drin, w: [...drin.w, ...v.w.slice(0, n)], f }, rest: { w: v.w.slice(n), f: rf } }
}
/** Herausnehmen: `was` = Sorte oder alles; `da` ist, was wirklich da war */
export function auspacken(drin: Inhalt, was: Inhalt): { drin: Inhalt; da: Inhalt } {
  const w = [...drin.w], da: Stueck[] = [], f = { ...drin.f }, df: Vorrat = {}
  for (const q of was.w) { let i = w.findIndex((o) => o.k === q.k && o.o === q.o); if (i < 0) i = w.findIndex((o) => o.k === q.k); if (i >= 0) da.push(...w.splice(i, 1)) }
  for (const a of ARTEN) { const n = Math.min(f[a] ?? 0, was.f[a] ?? 0); if (n) { df[a] = n; if (f[a]! > n) f[a]! -= n; else delete f[a] } }
  return { drin: { ...drin, w, f }, da: { w: da, f: df } }
}
const zahlen = (x: unknown): number[] | undefined => { const l = Array.isArray(x) ? x.filter((n): n is number => Number.isInteger(n) && n >= 0 && n < 40).slice(0, 12) : []; return l.length ? l : undefined }
/** Aus dem Netz oder Speicher nur Gültiges übernehmen */
export function liesInhalt(x: unknown): Inhalt {
  const q = (x && typeof x === 'object' ? x : {}) as Record<string, unknown>, s = zahlen(q.s), c = zahlen(q.c)
  return { w: (Array.isArray(q.w) ? q.w : []).flatMap((e): Stueck[] => { const [k, o] = Array.isArray(e) ? (e as unknown[]) : []; return k === 'baton' || GUN_ORDER.includes(k as GunKind) ? [{ k: k as Sache, o: typeof o === 'string' ? o.slice(0, 64) : '' }] : [] }).slice(0, 24), f: liesVorrat(q.f), ...(s ? { s } : {}), ...(c ? { c } : {}) }
}
const flach = (i: Inhalt) => ({ w: i.w.map((q) => [q.k, q.o]), f: i.f, ...(i.s?.length ? { s: i.s } : {}), ...(i.c?.length ? { c: i.c } : {}) })

export interface KofferAuto { /** eigenes: Nummer des geparkten Autos; fremdes: Kennung beim Besitzer */ key: string; /** '' = meins */ von: string; x: number; y: number; z: number; h: number }
export interface KofferUi { hier: { w: Sache[]; f: Vorrat }; drin: { w: Stueck[]; f: Vorrat } | null; fremd: boolean; ich: string; /** Regal im Versteck */ regal?: boolean }
export interface KofferDeps {
  THREE: THREE; scene: T.Scene; id: string
  ich: () => { x: number; y: number; z: number; h: number; lvl: number; fuss: boolean; ok: boolean; /** sitzt selbst am Steuer eines Autos mit Kofferraum */ faehrt: boolean }
  /** Auto, an dessen Heck man steht */ auto: () => KofferAuto | null; /** gibt es dieses geparkte Auto noch? */ steht: (key: string) => boolean
  boden: (x: number, z: number, y: number) => number; wasser: (x: number, z: number) => number | null
  /** Waffen am Körper, ablegen (bis = 0: liegt im eigenen Kofferraum, sonst Rückgabe ins Versteck), nehmen (Fehlertext oder null) */
  waffen: () => Stueck[]; ablegen: (k: Sache, bis: number) => void; nehmen: (q: Stueck) => string | null; /** gekaufte Waffe wieder ins Versteck bzw. mit Frist */ frist: (k: Sache, bis: number) => void; /** im Kofferraum gemeldete eigene Waffen */ imAuto: () => Sache[]
  feuer: { da: () => Vorrat; geben: (a: Art | null) => Vorrat; nehmen: (v: Vorrat) => Vorrat; kiste: (v: Vorrat) => boolean; /** alles am Körper */ alles: () => Vorrat; brand: (x: number, y: number, z: number, v: Vorrat) => void; /** Rest aus alten Spielständen */ alt: () => Vorrat | null }
  beute: { geben: () => { s?: number[]; c?: number[] }; nehmen: (s: number[] | undefined, c: number[] | undefined) => void }
  modell: (i: Inhalt) => T.Object3D; say: (s: string) => void; ton: (k: 'open' | 'pick' | 'punch' | 'jam') => void; senden: (p: Record<string, unknown>) => void; zeig: (u: KofferUi | null, a?: KofferAuto | null, i?: Inhalt | null) => void
  /** Sachen fliegen zwischen Hand und Auto */ flug?: (i: Inhalt, rein: boolean, a: KofferAuto) => void; /** ein Mitspieler hat an diesem Auto die Klappe auf (oder zu) */ fremdAuf?: (von: string, key: string, auf: boolean, i: Inhalt) => void
}
interface Tasche { id: string; u: string; x: number; y: number; z: number; lvl: number; am: number; n: number; i: Inhalt; m: T.Group; nass: boolean }

export function makeKoffer(d: KofferDeps) {
  const { THREE } = d, KEY = `vt-koffer-${d.id}`, mein = new Map<string, Inhalt>(), weg = new Set<string>(), taschen = new Map<string, Tasche>(), fehlt = new Map<string, number>(), wartet = new Map<number, { am: number; zurueck: Inhalt | null }>()
  /** Kofferraum von Autos, die es nicht mehr gibt: kommt ins nächste eigene Auto */
  let rest = leer(), offen: KofferAuto | null = null, fremd: Inhalt | null = null, nr = Math.floor(Math.random() * 1e6), t1 = 0, tSend = 0, uhr = 0, geprueft = false
  const jetzt = () => Date.now(), ring = new THREE.RingGeometry(0.62, 0.72, 32).rotateX(-Math.PI / 2), ringM = new THREE.MeshBasicMaterial({ color: 0xffc83d, transparent: true, opacity: 0.6, depthWrite: false, side: THREE.DoubleSide }), stoff = new THREE.MeshStandardMaterial({ color: 0x3d4a3a, roughness: 0.95 }), gurt = new THREE.MeshStandardMaterial({ color: 0x1b1f1c, roughness: 0.9 }), sackG = new THREE.CapsuleGeometry(0.17, 0.42, 6, 14).rotateZ(Math.PI / 2), gurtG = new THREE.TorusGeometry(0.176, 0.014, 6, 20).rotateY(Math.PI / 2)
  const holt = (k: string) => mein.get(k) ?? leer(), merk = () => { try { let a = rest; for (const [k, i] of mein) if (!REGALE.includes(k)) a = zusammen(a, i); if (istLeer(a)) localStorage.removeItem(KEY); else localStorage.setItem(KEY, JSON.stringify(flach(a))); for (const r of REGALE) { const v = mein.get(r), n = `${KEY}-regal${r === VERSTECK_K ? '' : `-${r}`}`; if (v) localStorage.setItem(n, JSON.stringify(flach(v))); else localStorage.removeItem(n) } } catch { /* egal */ } }
  const setz = (k: string, i: Inhalt) => { if (istLeer(i)) mein.delete(k); else mein.set(k, i); merk() }
  try { rest = liesInhalt(JSON.parse(localStorage.getItem(KEY) ?? '{}')) } catch { /* neu */ }
  for (const r of REGALE) try { const v = liesInhalt(JSON.parse(localStorage.getItem(`${KEY}-regal${r === VERSTECK_K ? '' : `-${r}`}`) ?? '{}')); if (!istLeer(v)) mein.set(r, v) } catch { /* neu */ }

  /* ---- Tasche am Boden ---- */
  const bauTasche = (i: Inhalt): T.Group => { const g = new THREE.Group(), s = new THREE.Mesh(sackG, stoff); s.position.y = 0.15; s.scale.set(1, 0.86, 1); s.castShadow = true; g.add(s); for (const x of [-0.16, 0.16]) { const q = new THREE.Mesh(gurtG, gurt); q.position.set(x, 0.15, 0); q.scale.set(1, 0.88, 1.02); g.add(q) } const r = new THREE.Mesh(ring, ringM); r.position.y = 0.03; g.add(r, d.modell(i)); return g }
  const wegTasche = (id: string) => { const q = taschen.get(id); if (q) { d.scene.remove(q.m); taschen.delete(id) } }
  const legTasche = (id: string, u: string, x: number, y: number, z: number, lvl: number, i: Inhalt, n: number, nass: boolean) => {
    const alt = taschen.get(id); if (alt && alt.n >= n) return; if (alt) d.scene.remove(alt.m); while (taschen.size >= 40) wegTasche([...taschen.keys()][0])
    const m = bauTasche(i); m.position.set(x, y, z); m.rotation.y = (x * 7 + z * 3) % 6; d.scene.add(m); taschen.set(id, { id, u, x, y, z, lvl, am: alt?.am ?? jetzt(), n, i, m, nass })
  }
  const sendTasche = (q: Tasche) => d.senden({ k: 'ta', i: q.id, p: [q.x, q.y, q.z].map((v) => Math.round(v * 100) / 100), l: q.lvl, n: q.n, o: q.u, w: q.nass ? 1 : 0, v: flach(q.i) })
  /** legt eine neue Tasche hin; eigene Waffen darin kommen nach einer Frist von selbst ins Versteck zurück */
  const hinlegen = (x: number, y: number, z: number, lvl: number, i: Inhalt) => {
    for (const q of i.w) if (q.o === d.id) d.frist(q.k, jetzt() + FRIST)
    const w = lvl < 0 ? null : d.wasser(x, z), b = lvl < 0 ? y : d.boden(x, z, y + 0.4), nass = w !== null && w > b; const id = `${d.id.slice(0, 12)}-${nr++}`; legTasche(id, d.id, x, nass ? w : b, z, lvl, i, 1, nass); sendTasche(taschen.get(id)!)
  }
  const nahTasche = (): Tasche | null => { const p = d.ich(); let b: Tasche | null = null, e = 2; for (const q of taschen.values()) { const l = Math.hypot(q.x - p.x, q.z - p.z); if (l < e && Math.abs(q.y - p.y) < 2.4 && (q.lvl < 0) === (p.lvl < 0)) { e = l; b = q } } return b }
  /** an sich nehmen; zurück bleibt, wofür kein Platz ist */
  const anMich = (i: Inhalt): { rest: Inhalt; grund: string } => { let grund = ''; const w = i.w.filter((q) => { const f = d.nehmen(q); if (f) grund = f; return !!f }), f = d.feuer.nehmen(i.f); if (zahl(f) && !grund) grund = 'Mehr Feuerwerk passt nicht in deine Taschen.'; d.beute.nehmen(i.s, i.c); return { rest: { w, f }, grund } }
  const aufheben = (q: Tasche) => {
    const r = anMich(q.i); if (istLeer(r.rest)) { weg.add(q.id); wegTasche(q.id); d.senden({ k: 'tw', i: q.id }); d.ton('pick'); d.say(q.u === d.id ? 'Du hast deine Sachen wieder.' : 'Du hast die Sachen aufgehoben.'); return }
    const voll = JSON.stringify(flach(r.rest)) === JSON.stringify(flach(q.i)); if (!voll) { legTasche(q.id, q.u, q.x, q.y, q.z, q.lvl, r.rest, q.n + 1, q.nass); sendTasche(taschen.get(q.id)!) } d.ton(voll ? 'jam' : 'pick'); d.say(`${r.grund} ${voll ? '' : 'Der Rest liegt noch hier.'}`.trim())
  }

  /* ---- Kofferraum ---- */
  const zeig = () => { if (!offen) { d.zeig(null); return } const i = offen.von ? fremd : holt(offen.key); d.zeig({ hier: { w: d.waffen().map((q) => q.k), f: d.feuer.da() }, drin: i ? { w: i.w, f: i.f } : null, fremd: !!offen.von, ich: d.id, regal: REGALE.includes(offen.key) }, offen, i); d.senden({ k: 'kx', i: offen.key, b: offen.von || d.id, o: 1, v: flach(i ?? leer()) }) }
  const zu = () => { if (!offen) return; d.senden({ k: 'kx', i: offen.key, b: offen.von || d.id, o: 0 }); offen = null; fremd = null; d.ton('punch'); zeig() }
  const melde = (key: string) => d.senden({ k: 'ki', i: key, v: flach(holt(key)) })
  const zurueck = (i: Inhalt) => { if (istLeer(i)) return; const r = anMich(i).rest; if (istLeer(r)) return; const p = d.ich(); hinlegen(p.x + Math.sin(p.h) * 0.8, p.y, p.z + Math.cos(p.h) * 0.8, p.lvl, r); d.say('Dafür war kein Platz mehr. Es liegt neben dir.') }
  const rein = (v: Inhalt) => {
    if (!offen || istLeer(v)) return; d.flug?.(v, true, offen)
    if (offen.von) { const n = nr++; wartet.set(n, { am: uhr, zurueck: v }); if (fremd) fremd = einpacken(fremd, v).drin; d.senden({ k: 'kr', an: offen.von, i: offen.key, n, v: flach(v) }) }
    else { const r = einpacken(holt(offen.key), v); for (const q of v.w) if (q.o === d.id && !r.rest.w.includes(q)) d.frist(q.k, 0); setz(offen.key, r.drin); if (!istLeer(r.rest)) { zurueck(r.rest); d.say(REGALE.includes(offen.key) ? 'Das Regal ist voll.' : 'Der Kofferraum ist voll.') } }
    d.ton('punch'); zeig()
  }
  const raus = (was: Inhalt) => {
    if (!offen || istLeer(was)) return
    if (offen.von) { const n = nr++; wartet.set(n, { am: uhr, zurueck: null }); d.senden({ k: 'kt', an: offen.von, i: offen.key, n, v: flach(was) }); return }
    const r = auspacken(holt(offen.key), was), m = anMich(r.da); { const w = auspacken(r.da, m.rest).drin; if (!istLeer(w)) d.flug?.(w, false, offen) } setz(offen.key, zusammen(r.drin, m.rest)); for (const q of m.rest.w) if (q.o === d.id) d.frist(q.k, 0); d.ton(m.grund ? 'jam' : 'pick'); if (m.grund) d.say(m.grund); zeig()
  }
  const aktion = (): { t: string; tu: () => void } | null => {
    const p = d.ich(); if (!p.fuss || !p.ok || offen) return null; const q = nahTasche(); if (q) return { t: `${q.u === d.id ? 'Deine Sachen' : 'Tasche'} aufheben (G)`, tu: () => aufheben(q) }
    const a = d.auto(); return a ? { t: REGALE.includes(a.key) ? 'Geheimes Regal öffnen (G)' : 'Kofferraum öffnen (G)', tu: () => { offen = a; fremd = null; d.ton('open'); if (a.von) d.senden({ k: 'ka', an: a.von, i: a.key }); zeig() } } : null
  }
  const verschwunden = (k: string) => { const i = mein.get(k); if (!i) return; mein.delete(k); rest = zusammen(rest, i); merk() }
  return {
    hinweis: () => aktion()?.t ?? null, taste: () => { const a = aktion(); if (!a) return false; a.tu(); return true },
    zu, offen: () => !!offen,
    /** eine Sorte oder alles hineinlegen */
    rein: (was: Sache | Art | 'alles') => { const l = d.waffen().filter((q) => was === 'alles' || q.k === was); for (const q of l) d.ablegen(q.k, offen?.von ? jetzt() + FRIST : 0); const f = was === 'alles' ? d.feuer.geben(null) : (ARTEN as readonly string[]).includes(was) ? d.feuer.geben(was as Art) : {}; rein({ w: l, f }) },
    raus: (was: Sache | Art | 'alles') => { const i = offen?.von ? fremd : offen ? holt(offen.key) : null; if (!i) return; raus({ w: was === 'alles' ? i.w : i.w.filter((q) => q.k === was).slice(0, 1), f: was === 'alles' ? i.f : (ARTEN as readonly string[]).includes(was) ? { [was]: i.f[was as Art] } : {} }) },
    /** das ganze Feuerwerk als Kiste neben das Auto stellen */
    kiste: () => { if (!offen || offen.von) return; const i = holt(offen.key); if (!zahl(i.f)) return; if (d.feuer.kiste(i.f)) { setz(offen.key, { ...i, f: {} }); zu() } },
    /** direkt vom Einkaufswagen oder aus der Kiste: false = nicht angenommen */
    lade: (a: KofferAuto, v: Vorrat): boolean => { if (a.von) { const n = nr++; wartet.set(n, { am: uhr, zurueck: { w: [], f: v } }); d.senden({ k: 'kr', an: a.von, i: a.key, n, v: flach({ w: [], f: v }) }); return true } const r = einpacken(holt(a.key), { w: [], f: v }); setz(a.key, r.drin); zurueck(r.rest); return true },
    /** Ein- und Aussteigen: der Inhalt wandert mit */
    um: (alt: string, neu: string) => { if (neu === FAHR) verschwunden(FAHR); const i = mein.get(alt); if (!i) return; mein.delete(alt); mein.set(neu, zusammen(holt(neu), i)); merk() },
    /** Auto eines Mitspielers genommen: Kofferraum gehört jetzt dazu */
    uebernimm: (a: { key: string; von: string }) => { verschwunden(FAHR); if (a.von) d.senden({ k: 'ku', an: a.von, i: a.key }) },
    /** Auto explodiert: Feuerwerk geht hoch, Waffen fliegen heraus */
    knall: (k: string, x: number, y: number, z: number) => { const i = mein.get(k); if (!i) return; mein.delete(k); if (offen && !offen.von && offen.key === k) zu(); if (zahl(i.f)) d.feuer.brand(x, y, z, i.f); if (i.w.length) { const a = Math.random() * 6; hinlegen(x + Math.sin(a) * 3.2, y, z + Math.cos(a) * 3.2, 0, { w: i.w, f: {} }) } merk() },
    /** Tod: alles, was man bei sich hatte, bleibt liegen */
    tod: (x: number, y: number, z: number, lvl: number, waffen: boolean): boolean => { zu(); const w = waffen ? d.waffen() : []; for (const q of w) d.ablegen(q.k, jetzt() + FRIST); const i: Inhalt = { w, f: d.feuer.alles(), ...d.beute.geben() }; if (istLeer(i)) return false; hinlegen(x, y, z, lvl, i); return true },
    /** Feuerwerk aus allen eigenen Kofferräumen holen (die Kiste wird gerufen) */
    feuerwerk: (): Vorrat => { let f: Vorrat = {}; for (const [k, i] of [...mein]) if (!REGALE.includes(k) && zahl(i.f)) { f = zusammen({ w: [], f }, { w: [], f: i.f }).f; setz(k, { w: i.w, f: {} }) } if (zahl(rest.f)) { f = zusammen({ w: [], f }, { w: [], f: rest.f }).f; rest = { w: rest.w, f: {} } } merk(); return f },
    voll: () => { let a = rest; for (const [k, i] of mein) if (!REGALE.includes(k)) a = zusammen(a, i); return zahl(a.f) > 0 },
    meine: () => [...taschen.values()].filter((q) => q.u === d.id).map((q) => ({ x: q.x, z: q.z })),
    tick: (dt: number) => {
      uhr += dt; const p = d.ich(); ringM.opacity = 0.4 + 0.25 * Math.sin(uhr * 3); for (const q of taschen.values()) { q.m.visible = Math.hypot(q.x - p.x, q.z - p.z) < 220; if (q.nass) q.m.position.y = q.y - 0.08 + Math.sin(uhr * 1.6) * 0.05 }
      if (offen) { const a = d.auto(); if (!p.fuss || !p.ok || !a || a.key !== offen.key || a.von !== offen.von) zu() }
      if ((t1 += dt) < 1) return; t1 = 0
      const alt = d.feuer.alt(); if (alt) { rest = { ...rest, f: plus(rest.f, alt) }; merk() }
      if (!geprueft) { geprueft = true; for (const k of d.imAuto()) if (!rest.w.some((q) => q.k === k && q.o === d.id) && ![...mein.values()].some((i) => i.w.some((q) => q.k === k && q.o === d.id))) d.frist(k, 1) }
      for (const [n, q] of wartet) if (uhr - q.am > 6) { wartet.delete(n); if (q.zurueck) { zurueck(q.zurueck); d.say('Keine Antwort vom Besitzer des Autos. Du hast alles wieder.') } }
      for (const q of [...taschen.values()]) if (jetzt() - q.am > FRIST) { weg.add(q.id); wegTasche(q.id) }
      for (const k of [...mein.keys()]) if (k === FAHR ? p.fuss : !d.steht(k)) { const n = (fehlt.get(k) ?? 0) + 1; if (n > (k === FAHR ? 2 : 8)) { fehlt.delete(k); verschwunden(k); d.say('Dein Auto ist weg. Was im Kofferraum war, liegt im nächsten Auto, das du fährst.') } else fehlt.set(k, n) } else fehlt.delete(k)
      if (p.faehrt && !istLeer(rest)) { const r = einpacken(holt(FAHR), rest); mein.set(FAHR, r.drin); rest = r.rest; merk(); if (istLeer(rest)) d.say('Deine Sachen liegen jetzt hier im Kofferraum.') }
      if ((tSend += 1) >= 20) { tSend = 0; for (const q of taschen.values()) if (q.u === d.id) sendTasche(q) }
    },
    empfang: (m: Record<string, unknown>, u: string) => {
      const i = typeof m.i === 'string' ? m.i.slice(0, 40) : ''; if (!i) return; const n = Number(m.n) || 0
      if (m.k === 'ta') { const p = m.p; if (weg.has(i) || !Array.isArray(p) || p.length !== 3 || !p.every((v) => typeof v === 'number' && Number.isFinite(v))) return; const v = liesInhalt(m.v); if (!istLeer(v)) legTasche(i, typeof m.o === 'string' ? m.o.slice(0, 64) : u, p[0] as number, p[1] as number, p[2] as number, Number(m.l) || 0, v, n, m.w === 1); return }
      if (m.k === 'tw') { weg.add(i); wegTasche(i); return }
      if (m.k === 'ki') { if (offen?.von === u && offen.key === i) { fremd = liesInhalt(m.v); zeig() } return }
      if (m.k === 'kx') { if (typeof m.b === 'string') d.fremdAuf?.(m.b.slice(0, 64), i, m.o === 1, liesInhalt(m.v)); return }
      if (m.an !== d.id) return
      if (m.k === 'kg') { const w = wartet.get(n); if (!w) return; wartet.delete(n); const v = liesInhalt(m.v); if (w.zurueck) { zurueck(v); if (!istLeer(v)) d.say('Der Kofferraum ist voll.') } else { const r = anMich(v); if (offen) { const q = auspacken(v, r.rest).drin; if (!istLeer(q)) d.flug?.(q, false, offen) } d.ton(r.grund ? 'jam' : 'pick'); if (r.grund) d.say(r.grund); if (!istLeer(r.rest)) { if (offen) rein(r.rest); else zurueck(r.rest) } } zeig(); return }
      if (i !== FAHR && !mein.has(i) && !d.steht(i)) { if (m.k === 'kr') d.senden({ k: 'kg', an: u, i, n, v: flach(liesInhalt(m.v)) }); return }
      if (m.k === 'ka') melde(i)
      else if (m.k === 'kr') { const r = einpacken(holt(i), liesInhalt(m.v)); setz(i, r.drin); d.senden({ k: 'kg', an: u, i, n, v: flach(r.rest) }); melde(i) }
      else if (m.k === 'kt' || m.k === 'ku') { const r = m.k === 'ku' ? { drin: leer(), da: holt(i) } : auspacken(holt(i), liesInhalt(m.v)); setz(i, r.drin); for (const q of r.da.w) if (q.o === d.id) d.frist(q.k, jetzt() + FRIST); d.senden({ k: m.k === 'ku' ? 'kn' : 'kg', an: u, i, n, v: flach(r.da) }); melde(i) }
     
      if (offen && !offen.von && offen.key === i) zeig()
    },
    /** Kofferraum eines übernommenen Autos kommt an */
    bekommt: (m: Record<string, unknown>) => { if (m.an !== d.id) return; const v = liesInhalt(m.v); if (istLeer(v)) return; if (d.ich().fuss) rest = zusammen(rest, v); else mein.set(FAHR, zusammen(holt(FAHR), v)); merk(); d.say('Im Kofferraum liegt noch etwas!') },
    dev: () => ({ mein, rest: () => rest, taschen, offen, fremd }), dispose: () => { for (const k of [...taschen.keys()]) wegTasche(k); ring.dispose(); ringM.dispose(); sackG.dispose(); gurtG.dispose(); stoff.dispose(); gurt.dispose() },
  }
}
