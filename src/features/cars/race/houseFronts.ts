import type { Bld } from './city'
import type { Geo } from './facade'
import { garageDoor, houseEligible } from './house'
import { layoutOf } from './interior'

/** Fassaden der Wohnhäuser: Eine lange Hauswand besteht aus mehreren Hausteilen mit eigener Farbe, eigenem Stil, Gesims und Dach (Mansarde, Giebel oder Attika).
 *  Nur die Außenansicht – Kollision und Innenräume richten sich weiter nach dem Quader des Hauses. Fensterplätze liegen auf dem Raster aus windows.ts, dazwischen kommen weitere Fenster. */
export type FrontStyle = 'altbau' | 'klinker' | 'neubau' | 'reihen' | 'turm'
export interface Win { x: number; y: number; z: number; nx: number; nz: number; w: number; h: number; type: 'alt' | 'modern' | 'laden' | 'band'; frame: number; shutter?: number }
export interface Seg { nx: number; nz: number; /** Tangente */ tx: number; tz: number; /** Mitte der Wandlinie und Anfang/Ende entlang der Tangente */ wx: number; wz: number; u0: number; u1: number; top: number; color: number; kind: number; roof: 'mansarde' | 'giebel' | 'attika'; first: boolean; last: boolean; shop: number; /** Erker: Anfang/Ende entlang der Wand */ bay?: [number, number]; /** Hochhaus mit umlaufenden Balkonen */ balc?: boolean }
export interface Front { style: FrontStyle; segs: Seg[]; wins: Win[]; signs: Array<{ x: number; y: number; z: number; nx: number; nz: number; w: number; n: number }> }

const PUTZ = [0xe4d2b0, 0xd6b487, 0xc58d72, 0xb7c1ae, 0xadbcc6, 0xe2dccf, 0xd3a597, 0xc3b69c, 0xcfc6a8, 0xb98f6d], KLINKER = [0x8b4b39, 0x73402f, 0xa0604a, 0x614c45, 0x94553c], NEU = [0xdcdad4, 0xb9bbbb, 0x8d9091, 0xd2c7b4, 0x6b6e70], TURM = [0xc9cbcb, 0x9aa0a4, 0xb8b0a2, 0x7f868b]
const SHUTTER = [0x3f5b46, 0x3b4f66, 0x6b3a2c, 0x5a5f55]
export const SIGNS = ['BÄCKEREI', 'APOTHEKE', 'CAFÉ', 'BLUMEN', 'FRISEUR', 'BUCHLADEN', 'EISDIELE', 'OPTIKER', 'PIZZERIA', 'KIOSK', 'SCHUHE', 'MODE', 'SPIELWAREN', 'WEINLADEN', 'REINIGUNG', 'BISTRO']
const pal0 = (_b: Bld, i: number): number => TURM[i % TURM.length]
export const hashB = (b: Bld, k: number): number => { const s = Math.sin(b.x * 12.9898 + b.z * 78.233 + k * 37.719) * 43758.5453; return s - Math.floor(s) }
/** normales Wohnhaus (keine Wache, kein Laden, keine Sonderform) */
export const isHome = (b: Bld): boolean => !b.hid && !b.kind && b.col === undefined && b.lo === undefined && b.w > 9 && b.d > 9 && b.h > 6
export const styleOf = (b: Bld): FrontStyle => { const q = hashB(b, 71); return b.h >= 32 ? 'turm' : b.h < 15 ? (q < 0.62 ? 'reihen' : q < 0.8 ? 'klinker' : 'neubau') : q < 0.5 ? 'altbau' : q < 0.74 ? 'klinker' : 'neubau' }

export function frontOf(b: Bld): Front {
  const style = styleOf(b), lay = layoutOf(b), fh = lay.fh, d = lay.door, gd = houseEligible(b) ? garageDoor(b) : null, segs: Seg[] = [], wins: Win[] = [], signs: Front['signs'] = []
  const base = Math.floor(hashB(b, 12) * 97), nf = Math.max(1, Math.floor((b.h - 0.4) / fh))
  const sides = [{ nx: 0, nz: 1, len: b.w, bit: 4 }, { nx: 1, nz: 0, len: b.d, bit: 1 }, { nx: 0, nz: -1, len: b.w, bit: 8 }, { nx: -1, nz: 0, len: b.d, bit: 2 }]
  sides.forEach((s, si) => {
    const tx = s.nz !== 0 ? 1 : 0, tz = s.nx !== 0 ? 1 : 0, wx = b.x + (s.nx * b.w) / 2, wz = b.z + (s.nz * b.d) / 2, n = Math.max(1, Math.floor((s.len - 3) / 5.5)), p = s.len / n
    const per = style === 'turm' || style === 'neubau' ? Math.min(n, 5) : style === 'reihen' ? 2 : 3, cnt = Math.max(1, Math.round(n / per)), yard = !!((b.yd ?? 0) & s.bit)
    let from = 0
    for (let g = 0; g < cnt; g++) {
      const to = Math.round((n * (g + 1)) / cnt), k = base + si * 7 + g * 3, h1 = hashB(b, 200 + si * 11 + g), u0 = -s.len / 2 + from * p, u1 = -s.len / 2 + to * p
      const uni = style === 'neubau' || style === 'turm', pal = style === 'klinker' ? KLINKER : style === 'neubau' ? NEU : style === 'turm' ? TURM : PUTZ
      const kind = style === 'klinker' ? 1 : uni ? 2 : h1 > 0.82 ? 1 : 0, color = style === 'turm' ? pal0(b, base + (g % 2)) : kind === 1 && style !== 'klinker' ? KLINKER[k % KLINKER.length] : pal[(uni ? base : k) % pal.length]
      const roof = style === 'altbau' ? 'mansarde' : style === 'reihen' ? (h1 > 0.45 ? 'giebel' : 'mansarde') : style === 'klinker' && hashB(b, 9) > 0.5 ? 'mansarde' : 'attika'
      const top = b.h + (style === 'turm' ? [0, 1.6, 3.4][Math.floor(h1 * 3)] : uni ? 0 : h1 * 1.3), uD = (d.x - wx) * tx + (d.z - wz) * tz, hasDoor = d.nx === s.nx && d.nz === s.nz && uD > u0 - 1 && uD < u1 + 1
      const shop = !yard && !hasDoor && !gd && style !== 'reihen' && hashB(b, 300 + si * 5 + g) < 0.6 ? 1 + (k % SIGNS.length) : 0
      const mid = from + Math.floor((to - from) / 2), bc = -s.len / 2 + (mid + 0.5) * p, bay: [number, number] | undefined = !yard && !hasDoor && !gd && (style === 'altbau' || style === 'klinker') && nf > 2 && hashB(b, 400 + si * 5 + g) < 0.6 ? [bc - 1.5, bc + 1.5] : undefined
      const balc = style === 'turm' && !yard && hashB(b, 500) < 0.6 && (g + si) % 2 === 0
      segs.push({ nx: s.nx, nz: s.nz, tx, tz, wx, wz, u0, u1, top, color, kind, roof, first: g === 0, last: g === cnt - 1, shop, bay, balc })
      const at = (u: number, y: number, w: number, h: number, type: Win['type'], frame: number, shutter?: number) => { const o = bay && y > fh && y < (nf - 1) * fh && Math.abs(u - bc) < 1 ? 0.95 : 0; wins.push({ x: wx + tx * u + s.nx * o, y, z: wz + tz * u + s.nz * o, nx: s.nx, nz: s.nz, w, h, type, frame, shutter }) }
      const free = (u: number, m: number) => !(d.nx === s.nx && d.nz === s.nz && Math.abs(u - uD) < 2.3 + m) && !(gd && gd.nx === s.nx && gd.nz === s.nz && Math.abs(u - ((gd.x - wx) * tx + (gd.z - wz) * tz)) < 3.4 + m)
      const fr = uni ? (base % 2 ? 0x2c2f33 : 0x54585c) : k % 4 === 0 ? 0x4a3527 : 0xe9e6de, sh = style === 'reihen' && h1 < 0.7 ? SHUTTER[k % SHUTTER.length] : undefined
      for (let f = 0; f < nf; f++) {
        const y = f * fh + 1.9
        if (f === 0 && shop) { const w = u1 - u0 - 1.1; at((u0 + u1) / 2, 1.72, w, 2.5, 'laden', 0x26282b); signs.push({ x: wx + tx * ((u0 + u1) / 2), y: 3.3, z: wz + tz * ((u0 + u1) / 2), nx: s.nx, nz: s.nz, w: Math.min(w, 6.4), n: shop - 1 }); continue }
        for (let i = from; i < to; i++) {
          const c = -s.len / 2 + (i + 0.5) * p
          if (style === 'turm') { if (f > 0 || free(c, 1.6)) at(c, y + 0.05, p - 1, f ? 2.25 : 2.7, 'band', fr); continue }
          if (style === 'neubau') { if (f > 0 || free(c, 1.2)) at(c, y, 2.7, 1.75, 'modern', fr); if (i + 1 < to && (f > 0 || free(c + p / 2, 0.6))) at(c + p / 2, y, 0.85, 1.75, 'modern', fr); continue }
          const w = 1.42, h = style === 'reihen' ? 1.6 : f === nf - 1 ? 1.6 : 1.95
          if (f > 0 || free(c, 0.7)) at(c, y, w, h, 'alt', fr, sh); if (i + 1 < to && (f > 0 || free(c + p / 2, 0.7))) at(c + p / 2, y, w, h, 'alt', fr, sh)
        }
      }
      from = to
    }
  })
  return { style, segs, wins, signs }
}

const rgb = (c: number, k = 1): [number, number, number] => [(((c >> 16) & 255) / 255) * k, (((c >> 8) & 255) / 255) * k, ((c & 255) / 255) * k]
/** Schmuck und Dächer eines Hauses in die gemeinsame Geometrie schreiben; zusätzliche Dachfenster kommen in `wins` */
export function buildFront(b: Bld, F: Front, g: Geo, wins: Win[], k = 1): void {
  const quad = (p: number[][], c: number, m = 1) => {
    const [ax, ay, az] = p[0], u = [p[1][0] - ax, p[1][1] - ay, p[1][2] - az], v = [p[p.length - 1][0] - ax, p[p.length - 1][1] - ay, p[p.length - 1][2] - az], n = [u[1] * v[2] - u[2] * v[1], u[2] * v[0] - u[0] * v[2], u[0] * v[1] - u[1] * v[0]], l = Math.hypot(n[0], n[1], n[2]) || 1, o = g.pos.length / 3, q = rgb(c, k * m)
    for (const e of p) { g.pos.push(e[0], e[1], e[2]); g.nor.push(n[0] / l, n[1] / l, n[2] / l); g.col.push(q[0], q[1], q[2]) }
    for (let i = 1; i + 1 < p.length; i++) g.idx.push(o, o + i, o + i + 1)
  }
  const fh = layoutOf(b).fh
  for (const s of F.segs) {
    const flip = s.nx > 0 || s.nz < 0 // Tangente × oben zeigt nach innen: Reihenfolge der Ecken umdrehen
    const P = (u: number, y: number, o: number) => [s.wx + s.tx * u + s.nx * o, y, s.wz + s.tz * u + s.nz * o]
    const face = (p: number[][], c: number, m = 1) => quad(flip ? [...p].reverse() : p, c, m)
    /** vorgesetztes Band/Leiste: Vorderseite, oben, unten, Enden */
    const bar = (u0: number, u1: number, y0: number, y1: number, o: number, c: number, m = 1) => {
      face([P(u0, y0, o), P(u1, y0, o), P(u1, y1, o), P(u0, y1, o)], c, m); face([P(u0, y1, o), P(u1, y1, o), P(u1, y1, 0), P(u0, y1, 0)], c, m); face([P(u0, y0, 0), P(u1, y0, 0), P(u1, y0, o), P(u0, y0, o)], c, m * 0.7)
      face([P(u0, y0, 0), P(u0, y0, o), P(u0, y1, o), P(u0, y1, 0)], c, m * 0.9); face([P(u1, y0, o), P(u1, y0, 0), P(u1, y1, 0), P(u1, y1, o)], c, m * 0.9)
    }
    const light = 0xe6e2d8, stone = 0x8d877c, { u0, u1, top } = s, old = F.style === 'altbau' || F.style === 'reihen', L = u1 - u0
    if (top > b.h + 0.01) { face([P(u0, b.h, 0), P(u1, b.h, 0), P(u1, top, 0), P(u0, top, 0)], s.color, 0.92); face([P(u1, b.h, -0.35), P(u0, b.h, -0.35), P(u0, top, -0.35), P(u1, top, -0.35)], s.color, 0.75) }
    // Sockel, Erdgeschoss-Band, Stockwerkgesims, Dachgesims, Lisenen an den Hausgrenzen
    bar(u0, u1, 0, 0.75, 0.1, stone, 0.8)
    if (old) { bar(u0, u1, fh - 0.12, fh + 0.16, 0.2, light); bar(u0 + 0.02, u1 - 0.02, top - 0.75, top - 0.35, 0.16, light, 0.95); bar(u0 - 0.05, u1 + 0.05, top - 0.35, top, 0.46, light); bar(u0, u0 + 0.42, 0.75, top - 0.75, 0.1, light, 0.97); bar(u1 - 0.42, u1, 0.75, top - 0.75, 0.1, light, 0.97) }
    else if (F.style === 'klinker') { bar(u0, u1, fh - 0.15, fh + 0.1, 0.12, 0xb9b1a2); bar(u0, u1, top - 0.4, top, 0.3, 0xb9b1a2); bar(u0, u0 + 0.5, 0.75, top - 0.4, 0.14, s.color, 0.8); bar(u1 - 0.5, u1, 0.75, top - 0.4, 0.14, s.color, 0.8) }
    else if (F.style === 'neubau') { for (let f = 1; f * fh < top - 1; f++) bar(u0, u1, f * fh - 0.12, f * fh + 0.12, 0.09, s.color, 0.72); bar(u0, u1, top - 0.3, top + 0.02, 0.16, 0x3a3d40) }
    else { const n = Math.max(1, Math.round(L / 5.6)); for (let i = 0; i <= n; i++) { const u = u0 + (L * i) / n; bar(Math.max(u0, u - 0.32), Math.min(u1, u + 0.32), 0, top, 0.34, s.color, 0.88) } bar(u0, u1, fh - 0.35, fh + 0.05, 0.5, 0x3a3d40); bar(u0, u1, top - 0.6, top, 0.42, 0x44484c) }
    // Erker: vom ersten Stock bis unter das oberste Geschoss, mit Konsole und kleinem Dach
    if (s.bay) { const [a, e] = s.bay, y1 = (Math.max(1, Math.floor((b.h - 0.4) / fh)) - 1) * fh; bar(a, e, fh + 0.16, y1, 0.95, s.color, 1.02); bar(a + 0.4, e - 0.4, fh - 0.5, fh + 0.16, 0.6, light, 0.9); bar(a - 0.1, e + 0.1, y1, y1 + 0.25, 1.1, light); for (let f = 2; f * fh < y1 - 1; f++) bar(a - 0.03, e + 0.03, f * fh - 0.1, f * fh + 0.1, 1.02, light) }
    // Wohnturm: auf jeder Etage durchgehender Balkon mit Glasbrüstung und Trennwänden
    if (s.balc) for (let f = 1; f * fh < b.h - 1.5; f++) { bar(u0 + 0.5, u1 - 0.5, f * fh - 0.12, f * fh + 0.12, 1.5, 0xe4e4e0); bar(u0 + 0.5, u1 - 0.5, f * fh + 1.02, f * fh + 1.1, 1.5, 0x3a3d40); face([P(u0 + 0.55, f * fh + 0.12, 1.46), P(u1 - 0.55, f * fh + 0.12, 1.46), P(u1 - 0.55, f * fh + 0.62, 1.46), P(u0 + 0.55, f * fh + 0.62, 1.46)], 0x9fb4bf) }
    // Laden im Erdgeschoss: Rahmen, Schildband, Markise
    if (s.shop) {
      const c = [0x2f5a45, 0x7a2e28, 0x2d4a66, 0x5b4530, 0x3a3a3d][s.shop % 5]; bar(u0 + 0.45, u1 - 0.45, 2.98, 3.62, 0.24, c); bar(u0 + 0.45, u1 - 0.45, 0, 0.45, 0.2, c, 0.8); bar(u0 + 0.45, u0 + 0.65, 0.45, 2.98, 0.22, c); bar(u1 - 0.65, u1 - 0.45, 0.45, 2.98, 0.22, c)
      if (s.shop % 3) { const n = Math.max(3, Math.round((L - 1.4) / 0.6)), a = u0 + 0.7, w = (L - 1.4) / n; for (let i = 0; i < n; i++) { const m = i % 2 ? 0xeeeae0 : c, x0 = a + i * w, x1 = x0 + w; face([P(x0, 2.45, 1.5), P(x1, 2.45, 1.5), P(x1, 2.95, 0.22), P(x0, 2.95, 0.22)], m); face([P(x1, 2.44, 1.5), P(x0, 2.44, 1.5), P(x0, 2.94, 0.22), P(x1, 2.94, 0.22)], m, 0.6); face([P(x0, 2.25, 1.5), P(x1, 2.25, 1.5), P(x1, 2.45, 1.5), P(x0, 2.45, 1.5)], m, 0.9) } }
    }
    const tile = [0x8a4a35, 0x74402f, 0x464a50, 0x3c4046, 0x9a5a40][Math.floor(hashB(b, 31 + (F.style === 'reihen' ? Math.floor(u0) : 0)) * 5)]
    if (s.roof === 'mansarde') {
      // steile Dachschräge rundum, dahinter senkrechte Rückwand bis aufs Flachdach; an den Hausecken auf Gehrung
      const H = 2.9, I = 1.9, a = s.first ? I : 0, z = s.last ? I : 0, y = top, yb = b.h
      face([P(u0, y, 0.1), P(u1, y, 0.1), P(u1 - z, y + H, -I), P(u0 + a, y + H, -I)], tile); face([P(u0 + a, y + H, -I), P(u1 - z, y + H, -I), P(u1 - z, y + H, -I - 0.5), P(u0 + a, y + H, -I - 0.5)], tile, 0.75); face([P(u1 - z, yb, -I - 0.5), P(u0 + a, yb, -I - 0.5), P(u0 + a, y + H, -I - 0.5), P(u1 - z, y + H, -I - 0.5)], 0x9a948a, 0.8)
      if (!s.first) face([P(u0, y, 0.1), P(u0, y + H, -I), P(u0, y + H, -I - 0.5), P(u0, y, -I - 0.5)], s.color, 0.8); if (!s.last) face([P(u1, y, -I - 0.5), P(u1, y + H, -I - 0.5), P(u1, y + H, -I), P(u1, y, 0.1)], s.color, 0.8)
      // Gauben
      const n = Math.max(1, Math.round((L - 2 * Math.max(a, z)) / 4.2)), ua = u0 + a, ub = u1 - z
      for (let i = 0; i < n; i++) {
        const c = ua + ((ub - ua) * (i + 0.5)) / n, w = 0.85, y0 = y + 0.25, y1 = y + 1.95, o = -0.12, back = -1.75
        face([P(c - w, y0, o), P(c + w, y0, o), P(c + w, y1, o), P(c - w, y1, o)], s.color, 0.95); face([P(c - w, y0, back), P(c - w, y0, o), P(c - w, y1, o), P(c - w, y1, back)], tile, 0.8); face([P(c + w, y0, o), P(c + w, y0, back), P(c + w, y1, back), P(c + w, y1, o)], tile, 0.8)
        face([P(c - w, y1, o), P(c + w, y1, o), P(c, y1 + 0.55, o)], s.color, 0.95); face([P(c - w - 0.12, y1 - 0.05, o + 0.16), P(c, y1 + 0.62, o + 0.16), P(c, y1 + 0.62, back), P(c - w - 0.12, y1 - 0.05, back)].reverse(), tile, 0.9); face([P(c, y1 + 0.62, o + 0.16), P(c + w + 0.12, y1 - 0.05, o + 0.16), P(c + w + 0.12, y1 - 0.05, back), P(c, y1 + 0.62, back)].reverse(), tile, 0.9)
        const q = P(c, (y0 + y1) / 2 + 0.05, o - 0.04); wins.push({ x: q[0], y: q[1], z: q[2], nx: s.nx, nz: s.nz, w: 1, h: 1.15, type: 'alt', frame: 0xe9e6de })
      }
    } else if (s.roof === 'giebel') {
      const m = (u0 + u1) / 2, H = Math.min(4.6, L * 0.4), D = 5.5, e = 0.35
      face([P(u0, top, 0), P(u1, top, 0), P(m, top + H, 0)], s.color); face([P(u1, top, -D), P(u0, top, -D), P(m, top + H, -D)], s.color, 0.8)
      const sl = (a: number) => (H * a) / (L / 2)
      face([P(u0 - e, top - sl(e), e), P(m, top + H + 0.06, e), P(m, top + H + 0.06, -D - e), P(u0 - e, top - sl(e), -D - e)].reverse(), tile); face([P(m, top + H + 0.06, e), P(u1 + e, top - sl(e), e), P(u1 + e, top - sl(e), -D - e), P(m, top + H + 0.06, -D - e)].reverse(), tile, 0.9)
      face([P(u0 - e, top - sl(e) - 0.16, e), P(m, top + H - 0.12, e), P(m, top + H + 0.06, e), P(u0 - e, top - sl(e), e)], light); face([P(m, top + H - 0.12, e), P(u1 + e, top - sl(e) - 0.16, e), P(u1 + e, top - sl(e), e), P(m, top + H + 0.06, e)], light)
      const q = P(m, top + H * 0.36, 0); wins.push({ x: q[0], y: q[1], z: q[2], nx: s.nx, nz: s.nz, w: 1.1, h: 1.3, type: 'alt', frame: 0xe9e6de })
    } else { face([P(u0, top, 0.02), P(u1, top, 0.02), P(u1, top + 0.8, 0.02), P(u0, top + 0.8, 0.02)], s.color, 0.85); face([P(u0, top + 0.8, 0.02), P(u1, top + 0.8, 0.02), P(u1, top + 0.8, -0.3), P(u0, top + 0.8, -0.3)], 0x54585c); face([P(u1, b.h, -0.3), P(u0, b.h, -0.3), P(u0, top + 0.8, -0.3), P(u1, top + 0.8, -0.3)], s.color, 0.7) }
    // Schornstein
    if (old && hashB(b, 77 + Math.floor(u0)) > 0.45) { const c = u0 + 1.3; for (const [w, y0, y1, m2] of [[0.5, b.h, top + 4.6, 0.85], [0.6, top + 4.6, top + 4.85, 0.6]] as const) { const o = -3.1; face([P(c - w, y0, o + w), P(c + w, y0, o + w), P(c + w, y1, o + w), P(c - w, y1, o + w)], 0x8b5240, m2); face([P(c + w, y0, o - w), P(c - w, y0, o - w), P(c - w, y1, o - w), P(c + w, y1, o - w)], 0x8b5240, m2); face([P(c - w, y0, o - w), P(c - w, y0, o + w), P(c - w, y1, o + w), P(c - w, y1, o - w)], 0x8b5240, m2 * 0.9); face([P(c + w, y0, o + w), P(c + w, y0, o - w), P(c + w, y1, o - w), P(c + w, y1, o + w)], 0x8b5240, m2 * 0.9); face([P(c - w, y1, o + w), P(c + w, y1, o + w), P(c + w, y1, o - w), P(c - w, y1, o - w)], 0x2a2a2c) } }
  }
  // Haustür: Gewände, Vordach auf Konsolen, Stufe, Lampen
  const d = layoutOf(b).door, tx = d.nz !== 0 ? 1 : 0, tz = d.nx !== 0 ? 1 : 0, flip = d.nx > 0 || d.nz < 0
  const P = (u: number, y: number, o: number) => [d.x + tx * u + d.nx * o, y, d.z + tz * u + d.nz * o], c = F.style === 'neubau' || F.style === 'turm' ? 0x33373b : 0xe6e2d8
  const bx = (u0: number, u1: number, y0: number, y1: number, o0: number, o1: number, col: number, m = 1) => { for (const [p, q] of [[[P(u0, y0, o1), P(u1, y0, o1), P(u1, y1, o1), P(u0, y1, o1)], 1], [[P(u0, y0, o0), P(u0, y0, o1), P(u0, y1, o1), P(u0, y1, o0)], 0.88], [[P(u1, y0, o1), P(u1, y0, o0), P(u1, y1, o0), P(u1, y1, o1)], 0.88], [[P(u0, y1, o1), P(u1, y1, o1), P(u1, y1, o0), P(u0, y1, o0)], 1], [[P(u0, y0, o0), P(u1, y0, o0), P(u1, y0, o1), P(u0, y0, o1)], 0.6]] as Array<[number[][], number]>) quad(flip ? [...p].reverse() : p, col, m * q) }
  bx(-1.85, -1.5, 0, 3.05, 0, 0.26, c); bx(1.5, 1.85, 0, 3.05, 0, 0.26, c); bx(-1.95, 1.95, 2.82, 3.2, 0, 0.32, c); bx(-2.1, 2.1, 3.2, 3.34, 0, 1.25, c === 0xe6e2d8 ? 0x4a4f54 : 0x24272a); bx(-1.7, 1.7, 0.2, 0.32, 0, 0.9, 0x8d877c)
  for (const s of [-1, 1]) { bx(s * 1.68 - 0.08, s * 1.68 + 0.08, 2.1, 2.5, 0.26, 0.42, 0xfff1cf, 1.1) }
}
