import type * as T from 'three'
import { tickSuit } from './ironSuit'
import { tickFalcon } from './falconSuit'
import { tickSpaceSuit } from './spaceSuit'
import { strike, strikeEnd } from './gunMesh'
import { makeHuman, type Outfit } from './humanMesh'
import { gang } from './menschGang'
type THREE = typeof import('three')

/** Spielfigur ohne eigenen Skin: menschliche Figur in der gewünschten Hemd- und Hosenfarbe */
export function makeWalkerModel(THREE: THREE, shirt: string, pants = '#1f2937', outfit: Outfit = 'zivil', seed?: number): T.Group {
  let n = seed ?? 0; if (seed === undefined) for (const c of shirt + pants) n = (n * 31 + c.charCodeAt(0)) % 997
  return makeHuman(THREE, { shirt, pants, outfit, seed: n })
}

/** Umfallen und Aufstehen mit Schwung statt Sprung: kippt beschleunigt um (etwa 0,5 s) und steht in 0,35 s wieder auf */
function liegen(m: T.Group, soll: number): number {
  const u = m.userData as { lieK?: number; lieV?: number; lieT?: number }, now = performance.now() / 1000, dt = Math.min(0.05, now - (u.lieT ?? now)); u.lieT = now
  let k = u.lieK ?? soll, v = u.lieV ?? 0; if (soll > k) { v = Math.max(0.8, v) + dt * (3 + k * 14); k = Math.min(soll, k + v * dt) } else if (soll < k) { v = 0; k = Math.max(soll, k - dt / 0.35) } else v = 0
  u.lieK = k; u.lieV = v; return k
}
/** Haltung: Laufphase `ph`, Tempo `sp` (m/s); umgeworfen (`stun` > 0) liegt die Figur, in der Luft (`air`) kippt sie nach hinten. */
export function poseWalker(m: T.Group, ph: number, sp: number, stun: number, air: boolean, punch = 0): void {
  tickSuit(m); tickSpaceSuit(m); tickFalcon(m)
  const u = m.userData as Record<string, T.Group>
  const amp = Math.min(1, sp / 3.5), run = Math.max(0, Math.min(1, (sp - 4.6) / 3)), s0 = Math.sin(ph), sw = s0 * amp * 0.9
  { const k = (m.userData.duckK as number | undefined) ?? 0, z = m.userData.duck ? 1 : 0; m.userData.duckK = Math.abs(z - k) < 0.01 ? z : k + (z - k) * 0.24 }
  const neu = !!m.userData.neu && !!u.kneeL && !!u.fussL; if (neu) gang(m, ph, sp, stun > 0 || air ? 1 : 0)
  else if (u.kneeL) {
    // Gehen/Rennen mit Gelenken: das Schwungbein beugt sich, die Arme pendeln angewinkelt gegen
    const k = (p: number) => Math.max(0, Math.cos(p)) * amp
    u.legL.rotation.x = -s0 * amp * (0.5 + 0.35 * run) - k(ph) * 0.15; u.legR.rotation.x = s0 * amp * (0.5 + 0.35 * run) - k(ph + Math.PI) * 0.15
    u.kneeL.rotation.x = 0.06 + k(ph) * (0.75 + 0.75 * run); u.kneeR.rotation.x = 0.06 + k(ph + Math.PI) * (0.75 + 0.75 * run)
    u.armL.rotation.x = s0 * amp * (0.42 + 0.4 * run); u.armR.rotation.x = -s0 * amp * (0.42 + 0.4 * run); u.armL.rotation.y = 0
    u.elbowL.rotation.x = u.elbowR.rotation.x = -0.14 - amp * 0.2 - run * 1.05
  } else { u.legL.rotation.x = sw; u.legR.rotation.x = -sw; u.armL.rotation.x = -sw * 0.8; u.armR.rotation.x = sw * 0.8 }
  const inner = m.children[0] as T.Group
  inner.rotation.order = 'YXZ'
  // Umgeworfen: in der Luft nach hinten geschleudert, am Boden liegend. Sprung aus eigener Kraft: aufrecht, Knie angezogen, Arme leicht zur Seite (weich ein- und ausgeblendet)
  const thrown = air && stun > 0, lie = liegen(m, stun > 0 ? Math.min(1, stun * 3) : 0), jp = (m.userData.jumpK as number | undefined) ?? 0, jk = (m.userData.jumpK = jp + ((air && !thrown ? 1 : 0) - jp) * 0.22)
  inner.rotation.x = thrown ? -0.9 : -lie * 1.45 + (u.kneeL && !neu ? run * 0.13 : 0) + jk * 0.1
  inner.position.y = lie * 0.18 + (u.kneeL && !neu && lie === 0 ? Math.abs(Math.cos(ph)) * amp * 0.035 : 0)
  inner.rotation.y = 0
  if (!neu && (m.userData.duckK as number) > 0) { const k = m.userData.duckK as number; inner.position.y -= 0.34 * k; inner.rotation.x += 0.22 * k; u.legL.rotation.x -= 1.15 * k; u.legR.rotation.x -= 0.75 * k; if (u.kneeL) { u.kneeL.rotation.x += 1.75 * k; u.kneeR.rotation.x += 1.55 * k } }
  if (punch > 0 && punch < 1) strike(m, punch, (m.userData.punchKind as number | undefined) ?? 1); else { strikeEnd(m); if (!neu) u.armR.rotation.z = u.kneeL ? -0.07 : 0 }
  if (jk > 0.01 && lie === 0) {
    const mix = (o: T.Object3D, v: number) => { o.rotation.x += (v - o.rotation.x) * jk }
    mix(u.legL, -0.75); mix(u.legR, u.kneeL ? 0.12 : 0.35)
    if (u.kneeL) { mix(u.kneeL, 1.15); mix(u.kneeR, 0.6); mix(u.elbowL, -0.7); mix(u.elbowR, -0.7) }
    if (!(punch > 0 && punch < 1)) { mix(u.armL, -0.35); mix(u.armR, 0.3); u.armL.rotation.z = (u.kneeL ? 0.07 : 0) + 0.45 * jk; u.armR.rotation.z = (u.kneeL ? -0.07 : 0) - 0.45 * jk }
  } else if (m.userData.jumpZ && !neu) u.armL.rotation.z = u.kneeL ? 0.07 : 0
  m.userData.jumpZ = jk > 0.01
  if (lie > 0) {
    // beim Kippen knicken die Knie ein und die Arme gehen hoch, am Boden liegt alles schlaff
    const mix = (o: T.Object3D | undefined, v: number) => { if (o) o.rotation.x += (v - o.rotation.x) * Math.min(1, lie * 1.6) }, knick = Math.sin(lie * Math.PI)
    mix(u.legL, 0.1 - knick * 0.7); mix(u.legR, -0.25 - knick * 0.4); mix(u.kneeL, 0.25 + knick * 1.1); mix(u.kneeR, 0.7 + knick * 0.8); mix(u.armL, lie > 0.9 ? -0.4 : -1.4); mix(u.armR, lie > 0.9 ? -2.1 : -1.2); u.armL.rotation.z = 0.07 + lie * 0.7; u.armR.rotation.z = -0.07 - lie * 0.35; inner.position.y -= knick * 0.18
    m.userData.jumpZ = true
  } else if (u.kneeL && m.userData.lieZ && !neu) u.armR.rotation.z = -0.07
  m.userData.lieZ = lie > 0
}

/** Minecraft-Skin (64×64 oder altes 64×32, als PNG-Daten-URL) auf eine Figur legen. Liefert null, wenn das Bild nicht passt. */
export function skinCanvas(img: CanvasImageSource, w: number, h: number): HTMLCanvasElement | null {
  if (w !== 64 || (h !== 64 && h !== 32)) return null
  const c = document.createElement('canvas'); c.width = 64; c.height = 64
  const g = c.getContext('2d'); if (!g) return null
  g.imageSmoothingEnabled = false
  g.drawImage(img, 0, 0)
  if (h === 32) {
    // altes Format: linkes Bein/Arm sind gespiegelte Kopien der rechten
    const mirror = (sx: number, sy: number, sw: number, sh: number, dx: number, dy: number) => { g.save(); g.translate(dx + sw, dy); g.scale(-1, 1); g.drawImage(c, sx, sy, sw, sh, 0, 0, sw, sh); g.restore() }
    const flipPart = (sx: number, sy: number, dx: number, dy: number) => {
      // Teil 16×16 (Beine/Arme: 4×12×4): jede der Seiten einzeln spiegeln, rechts/links vertauschen
      mirror(sx + 4, sy, 4, 4, dx + 4, dy); mirror(sx + 8, sy, 4, 4, dx + 8, dy) // oben/unten
      mirror(sx, sy + 4, 4, 12, dx + 8, dy + 4); mirror(sx + 4, sy + 4, 4, 12, dx + 4, dy + 4); mirror(sx + 8, sy + 4, 4, 12, dx, dy + 4); mirror(sx + 12, sy + 4, 4, 12, dx + 12, dy + 4)
    }
    flipPart(0, 16, 16, 48); flipPart(40, 16, 32, 48)
  }
  return c
}

/** Körper gegen einen Minecraft-Skin tauschen. Alles, was zum Gelenkmodell gehört, muss dabei weg: Ein Minecraft-Skin hat weder Knie noch Finger. Bleibt `neu` stehen, bewegt der Gang Gelenke, die es nicht mehr gibt, und das Spiel hängt. */
export function skinTausch(g: T.Group, sg: T.Group): void {
  const si = sg.children[0], u = g.userData; sg.remove(si); g.remove(g.children[0]); g.add(si); g.children.splice(g.children.indexOf(si), 1); g.children.unshift(si)
  for (const k of ['human', 'neu', 'space', 'rig', 'masse', 'finger', 'mats', 'aussehen', 'haarWeg', 'kopfWeg', 'unter', 'kopf', 'kopfHalt', 'brustHalt', 'gang']) delete u[k]
  for (const s of ['L', 'R']) for (const k of ['leg', 'knee', 'fuss', 'zeh', 'arm', 'elbow', 'hand']) delete u[k + s]
  Object.assign(u, sg.userData)
}
/** Spielfigur mit Minecraft-Skin (Körperteile als Quader mit den Skin-Flächen) – gleiche Haltung/Animation wie makeWalkerModel */
export function makeSkinWalker(THREE: THREE, canvas: HTMLCanvasElement): T.Group {
  const tex = new THREE.CanvasTexture(canvas)
  tex.magFilter = THREE.NearestFilter; tex.minFilter = THREE.NearestFilter; tex.colorSpace = THREE.SRGBColorSpace
  const base = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85 })
  const over = new THREE.MeshStandardMaterial({ map: tex, roughness: 0.85, transparent: true, alphaTest: 0.1 })
  const px = 0.055
  const g = new THREE.Group()
  /** Quader w×h×d Pixel mit Skin-Fläche ab (u0, v0); `grow` bläht die Außenschicht auf */
  const boxGeo = (w: number, h: number, d: number, u0: number, v0: number, grow = 0) => {
    const geo = new THREE.BoxGeometry((w + grow) * px, (h + grow) * px, (d + grow) * px)
    const rects: Array<[number, number, number, number]> = [
      [u0 + d + w, v0 + d, d, h], // +x (linke Seite der Figur)
      [u0, v0 + d, d, h], // −x
      [u0 + d, v0, w, d], // oben
      [u0 + d + w, v0, w, d], // unten
      [u0 + d, v0 + d, w, h], // vorn (+z)
      [u0 + 2 * d + w, v0 + d, w, h], // hinten
    ]
    const uv = geo.getAttribute('uv') as T.BufferAttribute
    rects.forEach(([x, y, rw, rh], f) => {
      const a = x / 64, b = (x + rw) / 64, t = 1 - y / 64, bt = 1 - (y + rh) / 64
      uv.setXY(f * 4, a, t); uv.setXY(f * 4 + 1, b, t); uv.setXY(f * 4 + 2, a, bt); uv.setXY(f * 4 + 3, b, bt)
    })
    uv.needsUpdate = true
    return geo
  }
  const part = (w: number, h: number, d: number, u0: number, v0: number, ou: number, ov: number, x: number, y: number, pivotY = 0) => {
    const holder = new THREE.Group(); holder.position.set(x, y, 0)
    const m1 = new THREE.Mesh(boxGeo(w, h, d, u0, v0), base); m1.position.y = pivotY; holder.add(m1)
    const m2 = new THREE.Mesh(boxGeo(w, h, d, ou, ov, 1), over); m2.position.y = pivotY; holder.add(m2)
    g.add(holder); return holder
  }
  part(8, 12, 4, 16, 16, 16, 32, 0, 0.72 + 0.33, 0)
  part(8, 8, 8, 0, 0, 32, 0, 0, 1.38 + 0.22, 0)
  g.userData.legL = part(4, 12, 4, 16, 48, 0, 48, 0.11, 0.66, -0.33)
  g.userData.legR = part(4, 12, 4, 0, 16, 0, 32, -0.11, 0.66, -0.33)
  g.userData.armL = part(4, 12, 4, 32, 48, 48, 48, 0.33, 1.38, -0.28)
  g.userData.armR = part(4, 12, 4, 40, 16, 40, 32, -0.33, 1.38, -0.28)
  const pivot = new THREE.Group(); pivot.add(g)
  pivot.userData = g.userData
  return pivot
}
