import type * as T from 'three'
import type { Bld } from './city'
import { Batch, setShadow } from './gfx/meshKit'
import type { Stages } from './gfx/stages'
import { withSurface } from './gfx/surfaces'
import { label } from './policeCar'
import { setRoof } from './roofs'
type THREE = typeof T
const PI = Math.PI

/** Begehbare Aufbauten auf dem Dach: Oberseiten von Kisten (u0, u1, v0, v1, Höhe) relativ zur Hausmitte */
export function dachKisten(b: Bld, l: ReadonlyArray<readonly [number, number, number, number, number]>): void {
  const p: number[] = [], i: number[] = []; for (const [u0, u1, v0, v1, y] of l) { const n = p.length / 3; p.push(b.x + u0, y, b.z + v0, b.x + u1, y, b.z + v0, b.x + u0, y, b.z + v1, b.x + u1, y, b.z + v1); i.push(n, n + 1, n + 2, n + 2, n + 1, n + 3) } setRoof(b, p, i, 0, i.length)
}
/** Gebogenes Band (Teil eines Zylinders) um (u, v): Winkel a0…a1, 0 = nach −v */
function band(THREE: THREE, r: number, h: number, a0: number, a1: number, n = 24): T.BufferGeometry { return new THREE.CylinderGeometry(r, r, h, n, 1, true, PI - a1, a1 - a0) }

/** Eigene Gebäudeformen der drei Wachen: Polizei mit Glaskeil und auskragendem Lagezentrum, Krankenhaus mit runden Köpfen und Terrassen, Feuerwache mit Tonnendächern über den Toren */
export function buildWachenForm(THREE: THREE, scene: T.Scene, stages: Stages, b0: Bld, art: 'police' | 'hospital' | 'fire'): void {
  const W = b0.w / 2, D = b0.d / 2, H = b0.h, S = (c: number, r = 0.7, m = 0, em = 0) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m, emissive: c, emissiveIntensity: em }), L = (c: number) => new THREE.MeshBasicMaterial({ color: c })
  stages.add(() => {
    const g = new THREE.Group(); g.position.set(b0.x, 0, b0.z); scene.add(g); const b = new Batch(THREE), frame = S(0x1d242d, 0.4, 0.7), pane = S(0x1a3a55, 0.05, 0.85), lit = new THREE.MeshStandardMaterial({ color: 0x5b6b74, roughness: 0.12, metalness: 0.5, emissive: 0xffe2a8, emissiveIntensity: 0.55 }), weiss = withSurface(THREE, S(0xeef1f3, 0.8), 'plaster', { bump: 0.02, tint: 0.4, macro: 0.3 })
    const glasD = new THREE.MeshStandardMaterial({ color: 0x8fc0dd, roughness: 0.04, metalness: 0.65, transparent: true, opacity: 0.5, side: THREE.DoubleSide }), dreh = (m: T.Material) => { m.side = THREE.DoubleSide; return m }
    if (art === 'police') {
      const navy = S(0x14295a, 0.38, 0.4), navy2 = S(0x1d3a7c, 0.36, 0.4), led = L(0x4a9dff), conc = withSurface(THREE, S(0xc3c9d0, 0.85), 'concrete', { bump: 0.02, tint: 0.5, macro: 0.4 })
      // Glaskeil über dem Foyer: unten 8 m vor dem Haus, oben an der Dachkante
      const u0 = -W + 1.4, u1 = -W + 24.6, y0 = 5.3, y1 = H + 3.2, v0 = -D - 8, v1 = -D - 0.4, n = 8, geo = new THREE.BufferGeometry(); geo.setAttribute('position', new THREE.Float32BufferAttribute([u0, y0, v0, u1, y0, v0, u0, y1, v1, u1, y1, v1, u0, y0, v1, u1, y0, v1], 3)); geo.setIndex([0, 2, 1, 1, 2, 3, 0, 4, 2, 1, 3, 5]); const gg = geo.toNonIndexed(); gg.computeVertexNormals(); g.add(new THREE.Mesh(gg, glasD))
      const l = Math.hypot(y1 - y0, v1 - v0), a = Math.atan2(v1 - v0, y1 - y0); for (let i = 0; i <= n; i++) b.box(i % n ? frame : navy, i % n ? 0.14 : 0.5, l, i % n ? 0.22 : 0.6, u0 + ((u1 - u0) * i) / n, (y0 + y1) / 2, (v0 + v1) / 2, 0, a); for (let i = 0; i <= 5; i++) { const k = i / 5; b.box(i % 5 ? frame : navy, u1 - u0 + 0.5, i % 5 ? 0.12 : 0.5, i % 5 ? 0.18 : 0.6, (u0 + u1) / 2, y0 + (y1 - y0) * k, v0 + (v1 - v0) * k) }
      b.box(led, u1 - u0 + 0.6, 0.1, 0.1, (u0 + u1) / 2, y0 - 0.3, v0 - 0.3); b.box(weiss, u1 - u0, 0.14, v1 - v0, (u0 + u1) / 2, y0 - 0.1, (v0 + v1) / 2); for (const u of [u0 + 0.6, u1 - 0.6]) { b.cyl(frame, 0.22, 0.3, y0, u, y0 / 2, v0 + 0.8, 16); b.cyl(led, 0.31, 0.31, 0.08, u, 0.5, v0 + 0.8, 16) }
      for (let i = 1; i < 4; i++) { const y = y0 + (H - y0) * (i / 4), k = (y - y0) / (y1 - y0), vv = v0 + (v1 - v0) * k; b.box(weiss, u1 - u0 - 0.6, 0.25, v1 - vv - 0.4, (u0 + u1) / 2, y, (vv + v1) / 2 + 0.2); for (let q = 0; q < 5; q++) b.box(q % 2 ? lit : led, 0.9, 0.06, 0.2, u0 + 3 + q * 4.4, y - 0.16, (vv + v1) / 2 + 0.3) }
      // Lagezentrum: ein ganzes Stockwerk, das 6 m über die Front ragt, mit schrägen Streben
      const x0 = -3, x1 = W + 1, z0 = -D - 6, z1 = D - 6, yb = H + 0.35, hh = 5.2, mx = (x0 + x1) / 2, mz = (z0 + z1) / 2; b.box(navy, x1 - x0, 0.6, z1 - z0, mx, yb + 0.3, mz); b.box(navy, x1 - x0, 0.9, z1 - z0, mx, yb + hh - 0.45, mz); for (const u of [x0 + 0.2, x1 - 0.2]) b.box(navy2, 0.4, hh, z1 - z0, u, yb + hh / 2, mz); b.box(navy2, x1 - x0, hh, 0.4, mx, yb + hh / 2, z1 - 0.2)
      const m = Math.round((x1 - x0) / 1.9); for (let i = 0; i < m; i++) { const u = x0 + 0.6 + ((i + 0.5) * (x1 - x0 - 1.2)) / m; b.box(i % 5 === 2 ? lit : pane, (x1 - x0 - 1.2) / m - 0.1, hh - 1.7, 0.1, u, yb + hh / 2 - 0.1, z0 + 0.35, 0, 0.13); if (i % 2) b.box(navy2, 0.16, hh - 0.3, 0.7, u + 0.95, yb + hh / 2, z0 + 0.05) } for (let i = 0; i < 12; i++) for (const s of [0, 1]) b.box((i + s) % 4 ? pane : lit, 0.08, hh - 2, (z1 - z0) / 13, s ? x1 + 0.02 : x0 - 0.02, yb + hh / 2, z0 + 1.6 + ((i + 0.4) * (z1 - z0 - 2)) / 12)
      b.box(led, x1 - x0 + 0.1, 0.12, 0.12, mx, yb + 0.02, z0 - 0.02); b.box(led, x1 - x0 + 0.1, 0.12, 0.12, mx, yb + hh, z0 - 0.02); for (const u of [x0 + 4, mx, x1 - 4]) { const q = new THREE.CylinderGeometry(0.22, 0.22, 8.4, 12); b.geo(q, frame, u, H - 2.9, -D - 3.2, 0, -0.75) }
      // geschlossene Sockelseiten auflockern: senkrechte Lamellen und schmale Fenster
      for (const s of [-1, 1]) for (let i = 0; i < 17; i++) { const v = -D + 2 + i * 2.18; if (i % 4 === 1) { b.box(frame, 0.1, 3.2, 1.5, s * (W + 0.14), 2.7, v); b.box(i % 8 === 1 ? lit : pane, 0.1, 3, 1.3, s * (W + 0.18), 2.7, v) } else b.box(conc, 0.35, 4.6, 0.35, s * (W + 0.24), 2.4, v) } for (let i = 0; i < 26; i++) { const u = -W + 2 + i * 2.6; if (u > W - 9) break; if (i % 4 === 1) { b.box(frame, 1.7, 3.2, 0.1, u, 2.7, D + 0.16); b.box(i % 8 === 1 ? lit : pane, 1.5, 3, 0.1, u, 2.7, D + 0.2) } else b.box(conc, 0.35, 4.6, 0.35, u, 2.4, D + 0.26) }
      dachKisten(b0, [[-22.3, -5.8, -8.3, 8.3, H + 0.16], [x0, x1, -D, z1, yb + hh], [W - 8, W - 0.5, D - 5, D + 0.2, H + 4.6]])
      const ty = yb + hh, sil = S(0xc7ced5, 0.35, 0.7), pv = S(0x122a55, 0.2, 0.6); b.box(S(0x4a525c, 0.9), x1 - x0 - 0.8, 0.06, z1 - z0 - 0.8, mx, ty + 0.03, mz); for (const s of [-1, 1]) { b.box(navy2, x1 - x0, 0.5, 0.3, mx, ty + 0.25, mz + s * ((z1 - z0) / 2 - 0.15)); b.box(navy2, 0.3, 0.5, z1 - z0, mx + s * ((x1 - x0) / 2 - 0.15), ty + 0.25, mz) } for (let i = 0; i < 6; i++) for (let k = 0; k < 2; k++) b.box(pv, 3.4, 0.07, 2, x0 + 4 + i * 4, ty + 0.55, z0 + 6 + k * 3.4, 0, 0.35); for (let i = 0; i < 3; i++) { const u = x0 + 6 + i * 6; b.cyl(sil, 0.1, 0.14, 1.6, u, ty + 0.8, z1 - 8, 12); b.geo(new THREE.SphereGeometry(1.5, 24, 10, 0, PI * 2, 0, 0.9).rotateX(PI), dreh(S(0xe6eaee, 0.45, 0.2)), u, ty + 2.9, z1 - 7.6, 0, -0.7); b.cyl(sil, 0.03, 0.03, 1.3, u, ty + 2.3, z1 - 8.4, 8, -0.7) } b.cyl(frame, 0.05, 0.14, 9, x1 - 5, ty + 4.5, z1 - 9, 10); b.geo(new THREE.SphereGeometry(0.18, 12, 8), L(0xff4433), x1 - 5, ty + 9.1, z1 - 9)
      const q = label(THREE, 'LAGEZENTRUM', 15, 1.9); q.position.set(mx, yb + hh - 0.46, z0 - 0.06); q.rotation.y = PI; g.add(q)
    } else if (art === 'hospital') {
      const teal = S(0x0f8f93, 0.35, 0.15), gruen = S(0x4f8a3f, 0.95), gruen2 = S(0x6ba552, 0.95), warm = L(0xfff2d8), hell = dreh(S(0xf4f7f8, 0.6)), pb = dreh(S(0x1d4458, 0.06, 0.8)), lb = dreh(lit)
      // runde Köpfe an beiden Enden: ab dem ersten Stock, auf schlanken Stützen
      for (const s of [-1, 1]) {
        const R = 9.5, cu = s * (W - 0.5), a0 = s > 0 ? 0 : PI; const put = (gm: T.BufferGeometry, m: T.Material, y: number, k = 1) => b.geo(gm, m, cu, y, 0, 0, 0, 0, [k, 1, 1])
        for (let r = 0; r <= 3; r++) { const y = 5.25 + r * 3.3, q = R + (r % 2 ? 0.9 : 0); put(band(THREE, q, 1.15, a0, a0 + PI), hell, y + 0.5); put(new THREE.CylinderGeometry(q, q, 0.18, 32, 1, false, a0 ? PI - (a0 + PI) : 0, PI).rotateY(0), hell, y - 0.06); if (r < 3) for (let i = 0; i < 12; i++) put(band(THREE, q - 0.25, 2.1, a0 + (i * PI) / 12 + 0.02, a0 + ((i + 1) * PI) / 12 - 0.02, 3), (i * 5 + r * 3) % 7 < 2 ? lb : pb, y + 2.1); if (r % 2) for (let i = 0; i < 16; i++) { const a = a0 + ((i + 0.5) * PI) / 16; b.geo(new THREE.SphereGeometry(1, 8, 6), i % 2 ? gruen : gruen2, cu + Math.sin(a) * (q - 0.1), y + 1.2, -Math.cos(a) * (q - 0.1), 0, 0, 0, [0.7, 0.5, 0.7]) } }
        for (let i = 1; i < 6; i++) { const a = a0 + (i * PI) / 6; b.cyl(teal, 0.2, 0.2, 5.2, cu + Math.sin(a) * (R - 0.8), 2.6, -Math.cos(a) * (R - 0.8), 14) } b.cyl(warm, 0.9, 0.9, 0.05, cu + s * 4.5, 5.12, 0, 20)
      }
      // Dachgarten mit rundem Glaspavillon und Sonnensegel
      const px = 12, ph = 4.4; b.geo(new THREE.CylinderGeometry(1, 1, ph, 40, 1, true), glasD, px, H + 0.3 + ph / 2, 1, 0, 0, 0, [11, 1, 7]); for (let i = 0; i < 26; i++) { const a = (i / 26) * PI * 2; b.cyl(hell, 0.09, 0.09, ph, px + Math.cos(a) * 11, H + 0.3 + ph / 2, 1 + Math.sin(a) * 7, 8) } b.geo(new THREE.CylinderGeometry(1, 1.04, 0.45, 40), hell, px, H + ph + 0.5, 1, 0, 0, 0, [12.4, 1, 8.3]); b.geo(new THREE.TorusGeometry(1, 0.02, 8, 48), teal, px, H + ph + 0.32, 1, 0, PI / 2, 0, [12.5, 8.4, 6])
      for (let i = 0; i < 9; i++) { const u = -W + 3 + i * 2.2; b.box(hell, 1.9, 0.6, 1.5, u, H + 0.45, -D + 2.4); for (let k = 0; k < 4; k++) b.geo(new THREE.SphereGeometry(0.5, 8, 6), k % 2 ? gruen : gruen2, u - 0.6 + k * 0.4, H + 0.95, -D + 2.4 + (k % 2) * 0.3, 0, 0, 0, [1, 0.8, 1]) }
      // geschlossene Sockelseiten: helle Rundbögen mit Fenstern
      for (let i = 0; i < 11; i++) { const u = -W + 5 + i * 6; b.box(hell, 4.6, 3.6, 0.12, u, 2.5, D + 0.14); b.box(i % 3 ? pb : lb, 4.2, 3.2, 0.12, u, 2.5, D + 0.2); b.box(teal, 4.6, 0.3, 0.7, u, 4.45, D + 0.4) }
      dachKisten(b0, [[-21, -3, -9, 9, H + 0.55], [px - 10.5, px + 10.5, -5.4, 7.4, H + ph + 0.7], [W - 10.6, W - 1.4, -D, -D + 5.8, H + 4.5]])
    } else {
      const rot = S(0xb3201b, 0.45, 0.2), ziegel = withSurface(THREE, S(0x8f2a22, 0.88), 'brick', { bump: 0.02, tint: 0.4, macro: 0.3 }), stein = withSurface(THREE, S(0xd9d2c4, 0.85), 'plaster', { bump: 0.02, tint: 0.4, macro: 0.3 }), blech = dreh(S(0x6d7880, 0.35, 0.75)), warm = L(0xffe9c4), l1 = -W + 20
      // Tonnendächer über den Toren: vorn große Halbkreisfenster aus Stahl und Glas
      const tore = [0, 1, 2, 3].map((i) => l1 + 5.6 + i * 11).filter((u) => u <= W - 5), R = 5.1, len = b0.d + 2.6
      for (const u of tore) {
        const y = H + 0.25; b.geo(new THREE.CylinderGeometry(R, R, len, 30, 1, true, PI / 2, PI).rotateX(PI / 2), blech, u, y, -0.6); for (const s of [-1, 1]) { const vv = s < 0 ? -D - 1.9 : D + 0.7; b.geo(new THREE.CircleGeometry(R - 0.25, 30, 0, PI), dreh(pane), u, y, vv + s * 0.02); b.geo(new THREE.TorusGeometry(R, 0.32, 10, 36, PI), stein, u, y, vv); for (let k = 1; k < 6; k++) b.box(frame, 0.13, R - 0.2, 0.16, u + Math.cos((k * PI) / 6) * (R / 2), y + Math.sin((k * PI) / 6) * (R / 2), vv + s * 0.06, 0, 0, (k * PI) / 6 - PI / 2); b.geo(new THREE.TorusGeometry(R * 0.5, 0.07, 8, 30, PI), frame, u, y, vv + s * 0.07); b.box(stein, R * 2 + 0.6, 0.5, 0.7, u, y - 0.15, vv) } for (let k = 0; k < 5; k++) b.geo(new THREE.TorusGeometry(R + 0.05, 0.09, 6, 26, PI), frame, u, y, -D + 3 + k * 8)
        // Pfeiler und Bogen vor jedem Tor
        for (const s of [-1, 1]) { b.box(ziegel, 1, H + 0.2, 1.3, u + s * 5.35, (H + 0.2) / 2, -D - 0.75); b.box(stein, 1.3, 0.5, 1.6, u + s * 5.35, H + 0.1, -D - 0.8); b.box(stein, 1.25, 0.6, 1.55, u + s * 5.35, 0.3, -D - 0.8); b.geo(new THREE.SphereGeometry(0.2, 14, 10), warm, u + s * 5.35, 5.4, -D - 1.55) } b.geo(new THREE.TorusGeometry(4.75, 0.35, 8, 28, PI), stein, u, 5.1, -D - 0.5, 0, 0, 0, [1, 0.24, 1])
      }
      // Übungsturm aus Stahl neben dem Schlauchturm: offene Etagen, Treppe, Geländer
      const tx = -W + 14, tz = D - 5; for (const x of [-2.6, 2.6]) for (const z of [-2.6, 2.6]) b.box(rot, 0.3, 17, 0.3, tx + x, H + 8.5, tz + z); for (let i = 1; i <= 4; i++) { const y = H + i * 4; b.box(blech, 5.6, 0.16, 5.6, tx, y, tz); for (const s of [-1, 1]) { b.box(rot, 5.6, 0.07, 0.07, tx, y + 1, tz + s * 2.75); b.box(rot, 0.07, 0.07, 5.6, tx + s * 2.75, y + 1, tz); b.box(rot, 5.6, 0.07, 0.07, tx, y + 0.5, tz + s * 2.75) } b.box(blech, 1, 0.1, 5.2, tx + (i % 2 ? -1.7 : 1.7), y - 2, tz, 0, i % 2 ? 0.8 : -0.8) } b.geo(new THREE.ConeGeometry(4.2, 1.8, 4).rotateY(PI / 4), rot, tx, H + 17.9, tz)
      for (const s of [-1, 1]) for (let i = 0; i < 8; i++) { const v = -D + 3 + i * 4.6; b.box(ziegel, 0.5, 5, 0.9, s * (W + 0.3), 2.5, v); if (i < 7) { b.box(stein, 0.14, 2.7, 2.6, s * (W + 0.14), 2.5, v + 2.3); b.box(i % 3 ? pane : lit, 0.12, 2.3, 2.2, s * (W + 0.2), 2.5, v + 2.3) } } for (let i = 0; i < 15; i++) { const u = -W + 3 + i * 4.57; b.box(stein, 2.7, 2.7, 0.14, u, 2.5, D + 0.14); b.box(i % 4 ? pane : lit, 2.3, 2.3, 0.12, u, 2.5, D + 0.2) }
      // Dachform zum Laufen: Tonnen in Streifen, Schlauchturm und Übungsturm als Klötze
      dachKisten(b0, [...tore.flatMap((u) => Array.from({ length: 12 }, (_, k): [number, number, number, number, number] => { const a = (k + 0.5) / 12, x = -R + 2 * R * a; return [u + x - R / 12, u + x + R / 12, -D, D, H + 0.25 + Math.sqrt(Math.max(0, R * R - x * x))] })), [-W + 1.8, -W + 8.2, D - 8.2, D, 34]])
    }
    b.build(g); setShadow(g)
  })
}
