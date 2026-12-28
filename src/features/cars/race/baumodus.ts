import type * as T from 'three'
import { BK, BK_LOCH, BK_NAME, LOCH, bkStrahl, bkUmbau, bkAlle, bkBelegt, bkDazu, bkFuss, bkHaelt, bkLies, bkLose, bkMitte, bkOhne, bkPack, bkPlan, bkTeil, bkVersion, bkWeg, bkZahl, type BkForm, type BkPlan, type BkTeil } from './baukasten'
type THREE = typeof T

/** Baumodus zum Mitspielen: Vorschau, Setzen, Zerstören, Zeichnen und der Abgleich mit den Mitspielern. */
/** 3 = Werkzeug für Fenster, Türen und Schießscharten */
export type BauTeil = BkForm | 3
export interface BauUi { t: BauTeil; /** gewählte Öffnung */ o: number; /** „Alles löschen“ wartet auf das zweite Tippen */ sicher: boolean; n: number; max: number; /** warum es hier nicht geht */ grund: string }
export interface BauDeps {
  THREE: THREE; scene: T.Scene; mich: string
  ich: () => { x: number; y: number; z: number; h: number; hoch: number; ok: boolean }
  max: () => number; /** Anhebung der Stadt */ lift: (x: number, z: number, y: number) => number
  /** höchste Fläche, die nicht über y liegt */ boden: (x: number, z: number, y: number) => number
  /** Grund, warum man hier nicht bauen darf */ verboten: (x: number, y: number, z: number) => string
  say: (t: string) => void; ton: (k: 'bau' | 'bruch' | 'klick' | 'nein', x: number, z: number) => void; staub: (x: number, y: number, z: number, n: number) => void
  senden: (p: Record<string, unknown>) => boolean; ui: (u: BauUi | null) => void
}
export type Kiste = [w: number, h: number, d: number, x: number, y: number, z: number, farbe: number, rx?: number, rz?: number]
const HOLZ = [0xc79a63, 0xb98a55, 0xd2a871, 0xad7e4b], STAHL = 0x3d4650, HELL = 0x7b8794, SIGNAL = 0xf2a51f
const KISTEN: Kiste[][] = (() => {
  const { S, H, D } = BK, a: Kiste[] = [], b: Kiste[] = [], c: Kiste[] = [], h = S / 2, holz = (i: number) => HOLZ[(i * 7 + 1) % 4]
  // Platte: Stahlrahmen, Bohlen, zwei Unterzüge
  for (const s of [-1, 1]) { a.push([S, D, 0.12, 0, D / 2, s * (h - 0.06), STAHL], [0.12, D, S - 0.24, s * (h - 0.06), D / 2, 0, STAHL], [0.1, 0.1, S - 0.24, s * 1.2, -0.03, 0, HELL]); for (const q of [-1, 1]) a.push([0.34, 0.012, 0.34, s * (h - 0.25), D + 0.004, q * (h - 0.25), SIGNAL]) }
  for (let i = 0; i < 9; i++) a.push([S - 0.26, 0.1, 0.505, 0, D - 0.055 - (i % 3) * 0.004, -h + 0.12 + 0.264 + i * 0.529, holz(i)])
  // Schräge (steigt nach +z): Wangen, Bohlen mit Trittleisten, hinten zwei Stützen
  const w = -Math.atan2(H, S), L = Math.hypot(H, S), am = (k: number, x: number, dy: number, ww: number, hh: number, d: number, f: number): Kiste => [ww, hh, d, x, D + H * (k + 0.5) + dy, S * k, f, w]
  for (const s of [-1, 1]) b.push(am(0, s * (h - 0.07), -0.08, 0.14, 0.24, L, STAHL), [0.12, H - 0.15, 0.12, s * (h - 0.1), (H - 0.15) / 2, h - 0.1, HELL])
  for (let i = 0; i < 11; i++) { const k = (i + 0.5) / 11 - 0.5; b.push(am(k, 0, -0.06, S - 0.28, 0.1, L / 11 - 0.02, holz(i + 2)), am(k, 0, 0.002, S - 0.7, 0.03, 0.05, i % 2 ? SIGNAL : HELL)) }
  b.push([S - 0.3, 0.1, 0.1, 0, H * 0.45, h - 0.1, HELL])
  // Wand: Pfosten, Riegel, Bretter, Kreuzstrebe auf beiden Seiten
  for (const s of [-1, 1]) { c.push([0.16, H, 0.26, s * (h - 0.08), H / 2, 0, STAHL], [S, 0.14, 0.24, 0, s < 0 ? 0.07 : H - 0.07, 0, STAHL]); for (const q of [-1, 1]) c.push([Math.hypot(S - 0.3, H - 0.3), 0.1, 0.03, 0, H / 2, s * 0.115, HELL, 0, q * Math.atan2(H - 0.3, S - 0.3)]); c.push([0.42, 0.42, 0.02, 0, H / 2, s * 0.14, SIGNAL, 0, Math.PI / 4]) }
  for (let i = 0; i < 6; i++) c.push([S - 0.32, 0.445, 0.14 + (i % 2) * 0.012, 0, 0.14 + 0.227 + i * 0.4535, 0, holz(i + 1)])
  // Wände mit Fenster, Tür und Schießscharte: Bretter bis an die Öffnung, dicker Rahmen, beim Fenster aufgeklappte Läden
  const mit = [1, 2, 3].map((o) => {
    const [b2, u, ob] = LOCH[o], l: Kiste[] = [], innen = h - 0.16, T0 = 0.14
    for (const s of [-1, 1]) l.push([0.16, H, 0.26, s * (h - 0.08), H / 2, 0, STAHL])
    l.push([S, T0, 0.24, 0, H - 0.07, 0, STAHL]); if (u) l.push([S, T0, 0.24, 0, 0.07, 0, STAHL]); else for (const s of [-1, 1]) l.push([h - b2, T0, 0.24, s * (h + b2) / 2, 0.07, 0, STAHL])
    for (let i = 0; i < 6; i++) {
      const y0 = T0 + i * 0.4535, y1 = y0 + 0.445, d = 0.14 + (i % 2) * 0.012, f = holz(i + 1), voll = (a: number, b: number) => { if (b - a > 0.015) l.push([innen * 2, b - a, d, 0, (a + b) / 2, 0, f]) }
      voll(y0, Math.min(y1, u)); voll(Math.max(y0, ob), y1); const a = Math.max(y0, u), b = Math.min(y1, ob); if (b - a > 0.015) for (const s of [-1, 1]) l.push([innen - b2, b - a, d, s * (innen + b2) / 2, (a + b) / 2, 0, f])
    }
    const R = o === 3 ? 0.13 : 0.1, rf = o === 3 ? STAHL : HELL; for (const s of [-1, 1]) l.push([R, ob - u + (u ? R * 2 : R), 0.3, s * (b2 + R / 2), (u + ob + (u ? 0 : R)) / 2, 0, rf]); l.push([b2 * 2 + R * 2, R, 0.31, 0, ob + R / 2, 0, o === 2 ? SIGNAL : rf]); if (u) l.push([b2 * 2 + R * 2 + (o === 1 ? 0.16 : 0), R, o === 1 ? 0.4 : 0.31, 0, u - R / 2, 0, rf])
    if (o === 1) for (const s of [-1, 1]) { l.push([0.82, ob - u, 0.05, s * (b2 + 0.56), (u + ob) / 2, 0.13, 0x3f6f5a]); for (let k = 0; k < 5; k++) l.push([0.66, 0.05, 0.03, s * (b2 + 0.56), u + 0.18 + k * 0.21, 0.165, 0x5b8f78]) }
    if (o === 3) for (const s of [-1, 1]) for (const q of [-1, 1]) l.push([0.3, 0.3, 0.02, s * 1.75, H / 2, q * 0.1, SIGNAL, 0, Math.PI / 4])
    return l
  })
  return [a, b, c, ...mit]
})()
const netzNr = (p: BkTeil): number => (p.t === 2 && p.o ? 2 + p.o : p.t)
/** Kästen mit eigener Farbe zu einer Form zusammenfassen */
export const forme = (THREE: THREE, l: Kiste[]): T.BufferGeometry => {
  const p: number[] = [], n: number[] = [], u: number[] = [], f: number[] = [], id: number[] = [], col = new THREE.Color()
  l.forEach(([w, h, d, x, y, z, farbe, rx = 0, rz = 0], k) => {
    const g = new THREE.BoxGeometry(w, h, d); if (rx) g.rotateX(rx); if (rz) g.rotateZ(rz); g.translate(x, y, z); const o = p.length / 3, m = g.attributes.position.count; col.setHex(farbe)
    for (let i = 0; i < m; i++) { p.push(g.attributes.position.getX(i), g.attributes.position.getY(i), g.attributes.position.getZ(i)); n.push(g.attributes.normal.getX(i), g.attributes.normal.getY(i), g.attributes.normal.getZ(i)); u.push(g.attributes.uv.getX(i) + k * 0.37, g.attributes.uv.getY(i) * 0.3 + k * 0.21); f.push(col.r, col.g, col.b) }
    for (let i = 0; i < g.index!.count; i++) id.push(g.index!.getX(i) + o); g.dispose()
  })
  const g = new THREE.BufferGeometry(); g.setAttribute('position', new THREE.Float32BufferAttribute(p, 3)); g.setAttribute('normal', new THREE.Float32BufferAttribute(n, 3)); g.setAttribute('uv', new THREE.Float32BufferAttribute(u, 2)); g.setAttribute('color', new THREE.Float32BufferAttribute(f, 3)); g.setIndex(id); return g
}
const maserung = (THREE: THREE): T.Texture => {
  const c = document.createElement('canvas'); c.width = 256; c.height = 128; const g = c.getContext('2d')!; g.fillStyle = '#f4f0ea'; g.fillRect(0, 0, 256, 128)
  let r = 7; const z = () => (r = (r * 16807) % 2147483647) / 2147483647
  for (let i = 0; i < 90; i++) { const y = z() * 128, a = 0.05 + z() * 0.12; g.strokeStyle = `rgba(90,60,30,${a})`; g.lineWidth = 0.6 + z() * 1.6; g.beginPath(); g.moveTo(0, y); g.bezierCurveTo(80, y + (z() - 0.5) * 9, 170, y + (z() - 0.5) * 9, 256, y); g.stroke() }
  const t = new THREE.CanvasTexture(c); t.wrapS = t.wrapT = THREE.RepeatWrapping; t.colorSpace = THREE.SRGBColorSpace; t.anisotropy = 4; return t
}
const PLATZ = 1200, NACHBAU = 170
export type Baumodus = ReturnType<typeof makeBaumodus>

export function makeBaumodus(d: BauDeps) {
  const { THREE, scene, mich } = d, geo = KISTEN.map((l) => forme(THREE, l)), tex = maserung(THREE), mat = new THREE.MeshStandardMaterial({ map: tex, vertexColors: true, roughness: 0.8, metalness: 0.08 })
  let netze: T.InstancedMesh[] | null = null
  const netz = () => netze ??= geo.map((g) => { const m = new THREE.InstancedMesh(g, mat, PLATZ); m.count = 0; m.visible = false; m.frustumCulled = false; m.castShadow = m.receiveShadow = true; m.setColorAt(0, new THREE.Color(1, 1, 1)); scene.add(m); return m })
  // Vorschau: durchsichtig mit hellen Kanten, rot, wenn es nicht geht
  const vMat = new THREE.MeshBasicMaterial({ color: 0x3fd8ff, transparent: true, opacity: 0.26, depthWrite: false, side: THREE.DoubleSide }), lMat = new THREE.LineBasicMaterial({ color: 0xbdf3ff, transparent: true, opacity: 0.85 }), schein = new THREE.Group(); schein.matrixAutoUpdate = false; schein.visible = false
  const { S, H, D } = BK, einfach = [new THREE.BoxGeometry(S - 0.06, D, S - 0.06).translate(0, D / 2, 0), new THREE.BoxGeometry(S - 0.06, D, Math.hypot(H, S) - 0.06).rotateX(-Math.atan2(H, S)).translate(0, D / 2 + H / 2, 0), new THREE.BoxGeometry(S - 0.06, H - 0.04, 0.24).translate(0, H / 2, 0), ...[1, 2, 3].map((o) => new THREE.BoxGeometry(LOCH[o][0] * 2, LOCH[o][2] - LOCH[o][1], 0.42).translate(0, (LOCH[o][1] + LOCH[o][2]) / 2, 0))]
  const vor = einfach.map((g) => { const q = new THREE.Group(), m = new THREE.Mesh(g, vMat), l = new THREE.LineSegments(new THREE.EdgesGeometry(g), lMat); m.frustumCulled = l.frustumCulled = false; m.renderOrder = 4; l.renderOrder = 5; q.add(m, l); schein.add(q); return q }); scene.add(schein)
  // Trümmer
  const tr = new THREE.InstancedMesh(new THREE.BoxGeometry(1.1, 0.07, 0.24), new THREE.MeshStandardMaterial({ color: HOLZ[0], roughness: 0.85 }), 60); tr.count = 0; tr.visible = false; tr.frustumCulled = false; scene.add(tr)
  const stuecke: Array<{ x: number; y: number; z: number; vx: number; vy: number; vz: number; a: number; b: number; w: number; t: number }> = []
  const M = new THREE.Matrix4(), Q = new THREE.Matrix4(), E = new THREE.Euler(), F = new THREE.Color(), neu = new Map<string, number>()
  /** Lage eines Teils; die Wellen der Stadt werden mitgenommen, damit alles bündig bleibt */
  const lage = (p: BkPlan, k: number, out: T.Matrix4): T.Matrix4 => {
    const m = bkMitte(p), y = p.t === 1 ? p.y : p.t === 2 ? p.y : m.y, h = p.t === 0 ? 0 : (p.r * Math.PI) / 2, c = Math.cos(h), s = Math.sin(h), L = (x: number, z: number) => d.lift(x, z, p.y), a = (L(m.x + S / 2, m.z) - L(m.x - S / 2, m.z)) / S, b = (L(m.x, m.z + S / 2) - L(m.x, m.z - S / 2)) / S, sx = 0.75 + 0.25 * k
    // Spalten: lokale x-, y-, z-Achse nach der Drehung um y, dazu die Neigung des Bodens
    return out.set(c * sx, 0, s * sx, m.x, (a * c - b * s) * sx, k, (a * s + b * c) * sx, y + L(m.x, m.z), -s * sx, 0, c * sx, m.z, 0, 0, 0, 1)
  }
  let gesehen = -1, unruhe = false
  const zeichne = (t: number) => {
    if (gesehen === bkVersion() && !unruhe) return
    if (!netze && !bkZahlAlle()) { gesehen = bkVersion(); return }
    gesehen = bkVersion(); unruhe = false; const n = geo.map(() => 0), l = netz()
    for (const p of bkAlle()) {
      const w = netzNr(p); if (n[w] >= PLATZ) continue
      const a = neu.get(p.id); let k = 1; if (a !== undefined) { const u = (t - a) / NACHBAU; if (u >= 1) neu.delete(p.id); else { k = 1 - (1 - u) ** 3 * Math.cos(u * 5); unruhe = true } }
      l[w].setMatrixAt(n[w], lage(p, Math.max(0.02, k), M)); const q = 0.4 + 0.6 * Math.max(0, p.hp / BK.HP); F.setRGB(0.25 + 0.75 * q, q, q); l[w].setColorAt(n[w]++, F)
    }
    l.forEach((m, i) => { m.count = n[i]; m.visible = n[i] > 0; m.instanceMatrix.needsUpdate = true; if (m.instanceColor) m.instanceColor.needsUpdate = true })
  }
  const bkZahlAlle = (): boolean => !bkAlle().next().done
  const brich = (p: BkTeil) => { const m = bkMitte(p); for (let i = 0; i < 7 && stuecke.length < 60; i++) stuecke.push({ x: m.x + (Math.random() - 0.5) * 3.4, y: m.y + (Math.random() - 0.3) * 1.8, z: m.z + (Math.random() - 0.5) * 3.4, vx: (Math.random() - 0.5) * 6, vy: 1.5 + Math.random() * 4, vz: (Math.random() - 0.5) * 6, a: Math.random() * 6, b: Math.random() * 6, w: (Math.random() - 0.5) * 12, t: 1.5 + Math.random() * 0.8 }); d.staub(m.x, m.y + 0.4, m.z, 6) }
  const tickStuecke = (dt: number) => {
    if (!stuecke.length) { if (tr.visible) { tr.visible = false; tr.count = 0 } return }
    for (let i = stuecke.length - 1; i >= 0; i--) { const q = stuecke[i]; q.t -= dt; if (q.t <= 0) { stuecke.splice(i, 1); continue } q.vy -= 15 * dt; q.x += q.vx * dt; q.z += q.vz * dt; q.y += q.vy * dt; q.a += q.w * dt; const g = d.boden(q.x, q.z, q.y + 0.5) + 0.06; if (q.y < g) { q.y = g; q.vy = Math.abs(q.vy) * 0.25; q.vx *= 0.6; q.vz *= 0.6; q.w *= 0.4 } }
    stuecke.forEach((q, i) => { E.set(q.a, q.b, 0); M.makeRotationFromEuler(E); const k = Math.min(1, q.t * 2); Q.makeScale(k, k, k); M.multiply(Q); M.setPosition(q.x, q.y + d.lift(q.x, q.z, q.y), q.z); tr.setMatrixAt(i, M) }); tr.count = stuecke.length; tr.visible = true; tr.instanceMatrix.needsUpdate = true
  }

  let zuletztWo = '', an = false, form: BauTeil = 0, loch = 1, ziel: BkTeil | null = null, sicherAb = -1e9, dreh = 0, halten = false, setzAt = -1e9, plan: BkPlan | null = null, grund = '', zuletzt = '', nr = 0, gesagt = -1e9, sync = false, standAt = 0, alleAt = -1; const fragAt = new Map<string, number>()
  const prefix = `${mich.replace(/[^\w-]/g, '').slice(0, 8)}${Math.random().toString(36).slice(2, 5)}`
  const sicher = () => performance.now() - sicherAb < 3500
  const zeigUi = (zu = false) => { const k = an ? `${form}|${loch}|${sicher()}|${bkZahl(mich)}|${d.max()}|${grund}` : ''; if (k === zuletzt && !zu) return; zuletzt = k; d.ui(an ? { t: form, o: loch, sicher: sicher(), n: bkZahl(mich), max: d.max(), grund } : null) }
  const schalte = (ein: boolean) => { if (ein === an) return; an = ein; halten = false; plan = null; dreh = 0; schein.visible = false; d.ton('klick', 0, 0); zeigUi(true) }
  const pruefe = (p: BkPlan): string => {
    const m = bkMitte(p)
    if (bkZahl(mich) >= d.max()) return 'Limit erreicht: zerstöre erst alte Teile'
    if (bkBelegt(p)) return 'Hier steht schon etwas'
    const v = d.verboten(m.x, p.y, m.z); if (v) return v
    const g = aufBoden(p); return g || bkHaelt({ ...p, id: '', u: mich, hp: 1, g }) ? '' : 'Hier fehlt der Halt'
  }
  const aufBoden = (p: BkPlan): boolean => bkOhne(() => bkFuss(p).some(([x, z]) => { const b = d.boden(x, z, p.y + 1); return b > p.y - 0.9 && b < p.y + 1.6 }))
  const weg = (ids: string[], laut = true) => { for (const id of ids) { const p = bkWeg(id); if (!p) continue; neu.delete(id); if (laut) brich(p) } }
  /** Fenster, Tür oder Schießscharte in die Wand vor mir; dieselbe Öffnung noch einmal macht sie wieder zu */
  const oeffne = (t: number): boolean => {
    if (!ziel || grund) { if (t - gesagt > 1500) { gesagt = t; d.ton('nein', 0, 0) } return false }
    const o = ziel.o === loch ? 0 : loch, m = bkMitte(ziel); bkUmbau(ziel.id, o); neu.set(ziel.id, t); setzAt = t; d.ton('bau', m.x, m.z); d.staub(m.x, m.y, m.z, 2); d.senden({ a: 'um', u: mich, id: ziel.id, o }); return true
  }
  /** Alles, was ich gebaut habe, abreißen. Was nur daran hing, fällt mit. */
  const alleWeg = (): number => { const l = [...bkAlle()].filter((p) => p.u === mich).map((p) => p.id); if (!l.length) return 0; l.forEach((id, i) => { const p = bkTeil(id); if (p && i % Math.ceil(l.length / 8) === 0) brich(p); weg([id], false) }); const lose = bkLose(); weg(lose); d.ton('bruch', 0, 0); d.senden({ a: 'neu', u: mich, l: [], von0: 1 }); for (let i = 0; i < lose.length; i += 60) d.senden({ a: 'weg', u: mich, l: lose.slice(i, i + 60) }); return l.length }
  const setze = (t: number): boolean => {
    if (an && form === 3) return oeffne(t)
    if (!an || !plan) return false
    if (grund) { if (t - gesagt > 1500) { gesagt = t; d.ton('nein', 0, 0); if (grund.startsWith('Limit')) d.say(`Du hast alle ${d.max()} Teile verbaut. Schieß oder schlag alte Teile kaputt, dann kannst du neue setzen.`) } return false }
    const p: BkTeil = { ...plan, id: `${prefix}-${++nr}`, u: mich, hp: BK.HP, g: aufBoden(plan) }; if (!bkDazu(p)) return false
    neu.set(p.id, t); setzAt = t; const m = bkMitte(p); d.ton('bau', m.x, m.z); d.senden({ a: 'neu', u: mich, l: [bkPack(p)] }); if (bkZahl(mich) === d.max()) d.say(`Das war dein letztes Teil (${d.max()}). Um weiterzubauen, zerstöre alte Teile.`); return true
  }
  /** Schaden an einem Teil; fällt es, fällt auch alles, was nur daran hing */
  const schaden = (l: Array<{ id: string; n: number }>) => {
    const ab: string[] = []; for (const { id, n } of l) { const p = bkTeil(id); if (!p || p.hp <= 0) continue; p.hp -= n; if (p.hp <= 0) ab.push(id); else { gesehen = -1; const m = bkMitte(p); d.staub(m.x, m.y, m.z, 1) } }
    if (!ab.length) return 0
    const m = bkMitte(bkTeil(ab[0])!); weg(ab); const lose = bkLose(); weg(lose); d.ton('bruch', m.x, m.z); const alle = [...ab, ...lose]; for (let i = 0; i < alle.length; i += 60) d.senden({ a: 'weg', u: mich, l: alle.slice(i, i + 60) }); return alle.length
  }
  const alles = () => { const l = [...bkAlle()].filter((p) => p.u === mich).map(bkPack); for (let i = 0; i < Math.max(1, l.length); i += 40) d.senden({ a: 'neu', u: mich, l: l.slice(i, i + 40), ...(i ? {} : { von0: 1 }) }) }
  const wegVon = (u: string) => weg([...bkAlle()].filter((p) => p.u === u).map((p) => p.id), false)
  const empfang = (p: Record<string, unknown>) => {
    const u = typeof p.u === 'string' ? p.u : ''; if (!u || u === mich) return
    if (p.a === 'start') { wegVon(u); if (bkZahl(mich)) alleAt = performance.now() + 200 + Math.random() * 1200 }
    else if (p.a === 'neu' && Array.isArray(p.l)) { if (p.von0 === 1) wegVon(u); let n = bkZahl(u); for (const q of p.l.slice(0, 60)) { const t = bkLies(q, u); if (!t || n >= 250) continue; if (bkDazu(t)) { n++; if (p.l.length === 1) { neu.set(t.id, performance.now()); const m = bkMitte(t); d.ton('bau', m.x, m.z) } } } }
    else if (p.a === 'weg' && Array.isArray(p.l)) { const l = p.l.filter((x): x is string => typeof x === 'string' && !!bkTeil(x)); if (l.length) { const m = bkMitte(bkTeil(l[0])!); weg(l); d.ton('bruch', m.x, m.z) } }
    else if (p.a === 'um' && typeof p.id === 'string' && typeof p.o === 'number') { const q = bkTeil(p.id); if (q?.u === u && bkUmbau(q.id, p.o)) { neu.set(q.id, performance.now()); const m = bkMitte(q); d.ton('bau', m.x, m.z) } }
    else if (p.a === 'stand' && typeof p.n === 'number' && p.n !== bkZahl(u)) { const t = performance.now(); if (t - (fragAt.get(u) ?? -1e9) > 8000) { fragAt.set(u, t); d.senden({ a: 'frag', u: mich, to: u }) } }
    else if (p.a === 'frag' && p.to === mich) alleAt = performance.now() + 100
  }
  return {
    get an() { return an }, schalte: () => schalte(!an), aus: () => schalte(false), empfang, wegVon, schaden, alleWeg,
    /** Erst fragen, beim zweiten Mal innerhalb von 3,5 Sekunden wirklich löschen */
    loesche: () => { if (!an) return; if (!bkZahl(mich)) { d.say('Du hast gerade nichts gebaut.'); return } if (!sicher()) { sicherAb = performance.now(); d.ton('klick', 0, 0); zeigUi(); return } sicherAb = -1e9; const n = alleWeg(); d.say(n === 1 ? 'Dein Teil ist weg.' : `Alle ${n} Teile gelöscht.`); zeigUi(true) },
    form: (t?: BauTeil) => { if (!an) return; form = t ?? (((form + 1) % 4) as BauTeil); dreh = 0; d.ton('klick', 0, 0); zeigUi() },
    oeffnung: (o: number) => { if (!an || !LOCH[o]?.[0]) return; form = 3; loch = o; d.ton('klick', 0, 0); zeigUi() },
    drehen: () => { if (!an) return; if (form === 3) { loch = (loch % 3) + 1; d.ton('klick', 0, 0); zeigUi(); return } dreh = (dreh + 1) % 4; d.ton('klick', 0, 0) },
    halten: (x: boolean) => { if (x && !halten && an) setze(performance.now()); halten = x },
    /** Explosion: je näher, desto mehr Schaden */
    druck: (x: number, y: number, z: number, r: number, n: number) => schaden([...bkAlle()].map((p) => { const m = bkMitte(p), e = Math.hypot(m.x - x, m.y - y, m.z - z); return { id: p.id, n: e < r ? n * (1.15 - e / r) : 0 } }).filter((q) => q.n > 0)),
    tick(dt: number, t: number) {
      if (!sync) sync = d.senden({ a: 'start', u: mich })
      if (alleAt > 0 && t > alleAt) { alleAt = -1; alles() }
      if (t - standAt > 12000) { standAt = t; d.senden({ a: 'stand', u: mich, n: bkZahl(mich) }) }
      if (an) {
        const w = d.ich(); if (!w.ok) schalte(false); else {
          if (form === 3) {
            const c = Math.cos(w.hoch) * 9, q = bkStrahl(w.x, w.y + 1.5, w.z, w.x + Math.sin(w.h) * c, w.y + 1.5 + Math.sin(w.hoch) * 9, w.z + Math.cos(w.h) * c, true)?.p ?? null
            ziel = q?.t === 2 ? q : null; grund = !ziel ? 'Schau auf eine deiner Wände' : ziel.u !== mich ? 'Das ist nicht deine Wand' : ''; plan = ziel ?? bkPlan(w, 2, 0)
          } else { ziel = null; plan = bkPlan(w, form, dreh); grund = pruefe(plan) } schein.visible = form !== 3 || !!ziel; vor.forEach((g, i) => { g.visible = i === (form === 3 ? 2 + loch : form) }); vMat.color.setHex(grund ? 0xff5a4d : 0x3fd8ff); lMat.color.setHex(grund ? 0xffb3aa : 0xbdf3ff); vMat.opacity = 0.22 + 0.06 * Math.sin(t / 220); schein.matrix.copy(lage(plan, 1, M)); schein.updateMatrixWorld(true)
          // Gedrückt halten baut beim Laufen weiter, stapelt im Stehen aber nichts übereinander
          const wo = `${Math.floor(w.x / S)}|${Math.floor(w.z / S)}|${Math.round(w.h / (Math.PI / 2))}|${form}`; if (halten && form !== 3 && t - setzAt > 210 && wo !== zuletztWo && setze(t)) zuletztWo = wo; if (!halten) zuletztWo = wo; zeigUi()
        }
      }
      zeichne(t); tickStuecke(dt)
    },
    stand: () => ({ an, form, dreh, loch, ziel, plan, grund, n: bkZahl(mich), max: d.max() }), name: () => (form === 3 ? BK_LOCH[loch] : BK_NAME[form]),
    dispose: () => { for (const p of [...bkAlle()]) bkWeg(p.id); for (const m of netze ?? []) { scene.remove(m); m.dispose() } scene.remove(schein, tr); geo.forEach((g) => g.dispose()); einfach.forEach((g) => g.dispose()); tex.dispose(); mat.dispose() },
  }
}
