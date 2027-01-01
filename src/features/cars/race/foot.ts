import { BUNKER, bunkerClamp } from './bunker'
import { bridgeH, cityPush, onDeck, roofH, tunnelAt, tunnelClamp, tunnelD, tunnelRamp } from './city'
import { climbK, gradient, hillH } from './mountains'
import { treePush } from './forest'
import { badDepth, badPush, badTop, inBad } from './freibad'
import { stationPush, stationTop } from './skiarea'
import { customPush, customTop } from './customData'
import { bkPush, bkTop } from './baukasten'
import { portPush, portTop } from './port'
import { kanalPush } from './fluss'
import { inselPush } from './insel'
import { villaPush, villaTop } from './villa'
import { bwPush, bwTop, treppenStoss } from './bauwerk'
import { inSchnitt, mineClamp, minePush } from './mine'
import { amFels, GR, gStand, grubeBoden, grubeDecke, grubeSchritt, imEinschnitt, imSchacht, passt } from './grube'
import { KELLER, kellerClamp } from './keller'
import { durchLoch, offen } from './schaden'
import { deckPush, deckTop } from './meer'
import { raumBoden, raumClamp, raumDecke } from './raum'
import { ALL_LVL, allBoden, allClamp, allDecke } from './weltraum'
import { BAHN, bahnClamp, bahnY, halte, lage } from './autobahn'
import { huettePush, huetteTop } from './huette'
import { transitPush, transitTop } from './transit'
import { parkPush, parkSurfaces } from './parkhaus'
import { buildingAt, interiorPush, interiorSurfaces } from './interior'
import { dockPush, inWater, onIce, waterBed, waterLevel } from './lake'
import { SPACE_Y, spacePush, spaceTop } from './space'
import { carPush, carTop } from './carSolid'
import { onTop, roofGround, roofPush } from './roofs'

/** Zu Fuß in der Stadt: Spielfigur, Kollision mit Häusern/Bäumen und Verletzungen durch Autos. */
export interface Walker {
  x: number; z: number
  /** Blickrichtung (wie beim Auto: 0 = +z) */
  h: number
  y: number; vy: number
  /** Stoßgeschwindigkeit (Rückstoß, Schwung beim Aussteigen) */
  vx: number; vz: number
  hp: number
  /** Betäubt/umgeworfen (s): keine Steuerung */
  stun: number
  /** Unverwundbar nach einem Treffer (s) */
  inv: number
  /** Laufphase für die Animation */
  ph: number
  /** Geschwindigkeit in m/s (für die Animation) */
  sp: number
  /** Ebene: 0 Straße/Gelände, −1 Tunnel, 1 Brücke, −2 KSK-Bunker */
  lvl?: number
  /** schwimmt im See */
  sw?: boolean
  /** getaucht: Kopf unter Wasser */
  dv?: boolean
  /** geduckt */
  du?: boolean
  /** Aufprall in diesem Schritt (m/s), 0 = keiner */
  auf?: number
  /** in der Erzgrube: hält sich am Fels fest (Sekunden Nachlauf) */
  kl?: number
}
export interface WalkInput {
  /** Klettern in der Erzgrube: 1 hoch, −1 runter */ kletter?: number; fwd: boolean; back: boolean; left: boolean; right: boolean; run?: boolean; jump?: boolean; /** ducken */ duck?: boolean; /** Tempo-Faktor (Polizisten laufen langsamer) */ pace?: number; turn?: number; /** Seitschritt: +1 rechts, −1 links (Maussteuerung am PC) */ side?: number; /** im Wasser: −1 abtauchen, +1 auftauchen */ dive?: number; /** Blick hoch/runter (rad): unter Wasser schwimmt man dorthin, wohin man schaut */ look?: number }
export const WALK = 4.4
export const RUN = 7.6
/** Lauf- und Sprinttempo (vom Admin im Showroom einstellbar) */
export const footConfig = {
  walk: WALK, run: RUN, /** Shop: Tempo- und Sprung-Faktor */ speed: 1, jump: 1, /** Training im Kraftraum: für kurze Zeit schneller */ kraft: 1,
  /** Fallbeschleunigung (m/s²; Erde 24 im Spiel) */ grav: 24,
  /** Sprunghöhe in m (0 = Standard der Erde); Startgeschwindigkeit ergibt sich aus Gravitation */ jumpH: 0,
}
/** Fahrgeschwindigkeit des Rovers (m/s, negativ = rückwärts) */
export const setFootSpeeds = (walk?: number | null, run?: number | null): void => {
  footConfig.walk = walk && walk >= 1 && walk <= 40 ? walk : WALK
  footConfig.run = run && run >= 1 && run <= 40 ? run : RUN
}
export const JUMP_V = 7.4
export const HP_MAX = 100
/** Maximale Leben der eigenen Figur (Fitnessstudio erhöht sie bis 200) */
export const hpCfg = { max: HP_MAX, /** Schadensfaktor (Schutzweste aus dem Shop: 0,5) */ armor: 1 }
export const WALK_R = 0.45

export const newWalker = (x: number, z: number, h: number, y?: number): Walker => ({ x, z, h, y: y ?? hillH(x, z), vy: 0, vx: 0, vz: 0, hp: hpCfg.max, stun: 0, inv: 0, ph: 0, sp: 0 })

/** Boden unter der Figur: Gelände oder Parkhaus-Ebene, die höchstens 0,6 m über den Füßen liegt. */
export function groundAt(x: number, z: number, y: number, lvl = 0): number {
  if (lvl === -3) return x < -900 ? KELLER.y : 0 // Bunker der Villa bzw. Stollen der Mine
  if (lvl === -5) return raumBoden(x, z, y) // Innenräume (raum.ts)
  if (lvl === BAHN) return bahnY(x, z)
  if (lvl === ALL_LVL) return allBoden(x, z, y) // Raumschiff und ISS (weltraum.ts)
  if (lvl === -4) return Math.max(grubeBoden(x, z, y), x > GR.x0 ? bkTop(x, z, y) : -Infinity)
  if (lvl === 0 && x > 240 && x < 268 && imEinschnitt(x, z)) return 0
  if (lvl === 0 && x > 230 && x < 710 && inSchnitt(x, z)) return 0
  const g0 = lvl === 0 && inBad(x, z) ? -badDepth(x, z) : groundAt0(x, z, y, lvl)
  return lvl === 0 && y > -50 ? Math.max(g0, stationTop(x, z, y), customTop(x, z, y), badTop(x, z, y), portTop(x, z, y), deckTop(x, z, y), x < -1000 ? villaTop(x, z, y) : -Infinity, transitTop(x, z, y), z > 880 ? huetteTop(x, z, y) : -Infinity, spaceTop(x, z, y), carTop(x, z, y), bkTop(x, z, y), bwTop(x, z, y)) : g0
}
function groundAt0(x: number, z: number, y: number, lvl: number): number {
  if (lvl === -2) return BUNKER.y
  if (lvl === -1) return -tunnelD(x, z)
  if (lvl === 1) return bridgeH(x, z)
  const bi = buildingAt(x, z)
  if (bi) {
    // Oben auf dem Haus: genau auf der gezeichneten Dachform laufen (roofs.ts)
    if (onTop(bi, y) && !offen(bi, x, bi.h, z)) return roofGround(bi, x, z, y)
    const is = interiorSurfaces(bi, x, z)
    let gi = -Infinity
    for (const h of is) if (h <= y + 0.6) gi = Math.max(gi, h)
    return gi === -Infinity ? is[0] : gi
  }
  const ps = parkSurfaces(x, z)
  // Hausdach: wer oben steht (Füße höchstens 0,6 m unter der Kante), läuft auf dem Dach statt durchzufallen
  const roof = y > 3 ? roofH(x, z) : 0
  const onRoof = roof > 0 && roof <= y + 0.6
  if (!ps.length) return onRoof ? Math.max(roof, hillH(x, z)) : hillH(x, z)
  let g = -Infinity
  for (const h of ps) if (h <= y + 0.6) g = Math.max(g, h)
  if (onRoof) g = Math.max(g, roof)
  return g === -Infinity ? ps[0] : g
}

/** Stößt die Figur (Kreis) gegen etwas? Gibt die Rückschubrichtung zurück. */
export function pushAt(x: number, z: number, px: number, pz: number, y: number, outside = false) {
  // Im Weltall (Mond, Mars, Venus, Jupiter, Raumstation) gilt die Weltgrenze der Erde nicht: sonst wird man beim Aussteigen zurückgeschoben
  if (y > SPACE_Y - 100) return spacePush(x, z, y)
  const bi = buildingAt(x, z)
  if (bi && onTop(bi, y)) return roofPush(bi, x, z, y) ?? bkPush(x, z, y)
  // Von außen kommt man nur durch die Tür hinein, nie durch eine Wand weiter oben (z. B. beim Abspringen an der Dachkante)
  if (bi && y > 3 && outside && !durchLoch(bi, x, y, z)) { const c = cityPush(x, z); if (c) return c }
  if (bi) return interiorPush(bi, x, z, y) ?? carPush(x, z, y)
  const c = cityPush(x, z)
  return (c && !(c.lo !== undefined && y + 1.9 < c.lo) && !(c.top !== undefined && c.top > 1 && y >= c.top - 0.6) ? c : null) /* unter Garagentoren hindurch */ ?? badPush(x, z, y) ?? treePush(x, z) ?? stationPush(x, z, y) ?? customPush(x, z, y) ?? dockPush(x, z, y) ?? portPush(x, z, y) ?? deckPush(x, z, y) ?? (x > 1900 ? inselPush(x, z, y) : null) ?? (x < -990 ? villaPush(x, z, y) : null) ?? bwPush(x, z, y) ?? treppenStoss(x, z, y) ?? (z > 880 ? huettePush(x, z, y) : null) ?? (z > 1370 ? minePush(x, z, y) : null) ?? (y < 2 && y > -0.6 ? kanalPush(x, z) : null) ?? transitPush(x, z, y) ?? spacePush(x, z, y) ?? parkPush(x, z, y, px, pz) ?? carPush(x, z, y) ?? bkPush(x, z, y)
}

/** Ein Schritt zu Fuß (in Teilschritten ≤ 0,2 m, damit man auch bei Rucklern nicht durch Wände läuft). */
export function stepWalker(w: Walker, inp: WalkInput, dt: number): Walker {
  const fast = Math.hypot(w.vx, w.vz) + (inp.fwd ? footConfig.run * 1.3 : 0) + 8
  const n = Math.max(1, Math.min(40, Math.ceil((fast * dt) / 0.2)))
  let cur = w, auf = 0
  for (let i = 0; i < n; i++) { cur = stepOnce(cur, i === 0 ? inp : { ...inp, jump: false }, dt / n); auf = Math.max(auf, cur.auf ?? 0) }
  if (auf !== cur.auf) cur.auf = auf
  return cur
}

function stepOnce(w: Walker, inp: WalkInput, dt: number): Walker {
  const stunned = w.stun > 0
  let h = w.h
  const lvl0 = w.lvl ?? 0
  const steerIn = (inp.left ? 1 : 0) - (inp.right ? 1 : 0) - (inp.turn ?? 0)
  if (!stunned) h += steerIn * 2.7 * dt
  const g0 = groundAt(w.x, w.z, w.y, lvl0)
  const grounded = w.y <= g0 + 0.05 && w.vy <= 0
  const swim = lvl0 === 0 && w.y < 0.7 && inWater(w.x, w.z)
  const air = !grounded && !swim
  const du = !!inp.duck && !swim && !stunned && !inp.jump
  const base = swim ? footConfig.walk * 1.0 : du && !air ? footConfig.walk * 0.5 * (inp.pace ?? 1) : (inp.run ? footConfig.run : footConfig.walk) * footConfig.speed * footConfig.kraft * (inp.pace ?? 1) * (air ? 1.3 : 1)
  const sp = stunned ? 0 : (inp.fwd ? 1 : 0) * base - (inp.back ? 1 : 0) * footConfig.walk * 0.55
  // Eis: Schlittschuhlaufen – Eingabe beschleunigt nur, Schwung bleibt lange erhalten
  const ice = grounded && lvl0 === 0 && onIce(w.x, w.z)
  const sd = stunned || ice ? 0 : (inp.side ?? 0) * base * (inp.fwd || inp.back ? 0.6 : 0.8)
  const dec = Math.exp(-(ice ? 0.25 : 2.2) * dt)
  let vx = w.vx * dec, vz = w.vz * dec
  if (ice) { vx += Math.sin(h) * sp * 0.5 * dt; vz += Math.cos(h) * sp * 0.5 * dt }
  if (Math.hypot(vx, vz) < (ice ? 0.01 : 0.05)) { vx = 0; vz = 0 }
  const spUsed = ice ? 0 : sp
  let x = w.x + (Math.sin(h) * spUsed - Math.cos(h) * sd + vx) * dt, z = w.z + (Math.cos(h) * spUsed + Math.sin(h) * sd + vz) * dt
  let lvl = lvl0, steigt = false, schacht = false, kl = Math.max(0, (w.kl ?? 0) - dt), klettert = 0
  // Berge: Bergauf wird man langsamer, steile Hänge kommt man nicht hoch und rutscht ab. Auf Dächern, Stegen und in Häusern zählt das Gelände nicht.
  if (lvl0 === 0 && !swim) {
    const ground = hillH(w.x, w.z), q = (ground > 0.3 || hillH(x, z) > 0.3) && w.y < ground + 1.7 && w.y > ground - 0.5 && g0 < ground + 0.3 ? gradient(x, z) : null
    if (q && q.g > 0.22) {
      const dx = x - w.x, dz = z - w.z, len = Math.hypot(dx, dz), up = dx * q.x + dz * q.z
      if (up > 0 && len > 1e-6) { const back = up * (1 - climbK((up / len) * q.g, q.g)); x -= q.x * back; z -= q.z * back }
      if (q.g > 1.1 && grounded) { const s = Math.min(3.2, (q.g - 1.1) * 5) * dt; x -= q.x * s; z -= q.z * s }
    }
  }
  // Ebenenwechsel: Tunnelrampe hinunter, Brücke hinauf, wieder heraus
  if (lvl === 0) {
    const d = tunnelD(x, z)
    if (d > 0.05 && w.y <= 0.3 && tunnelRamp(x, z)) lvl = -1 // von vorn die Rampe hinunter oder von der Seite hineinspringen
    else if (onDeck(x, z) && bridgeH(x, z) > 0.05 && w.y >= bridgeH(x, z) - 0.6 && w.y <= bridgeH(x, z) + 1) lvl = 1
    else if (x > 230 && x < 710 && w.y < 1.2 && inSchnitt(x, z)) lvl = -3
    else if (x > 240 && x < 268 && w.y < 1.2 && imEinschnitt(x, z)) lvl = -4
  } else if (lvl === -4) { const c = grubeSchritt(w.x, w.z, x, z, w.y); x = c.x; z = c.z; if (c.raus) lvl = 0; if (x > GR.x0) { const q = bkPush(x, z, w.y); if (q) { const X = x + q.nx * q.depth, Z = z + q.nz * q.depth; if (passt(X, w.y, Z)) { x = X; z = Z } else { x = w.x; z = w.z } } } schacht = imSchacht(x, z, w.y); const a = c.raus || stunned || grounded ? null : amFels(x, z, w.y, h), will = inp.kletter ?? 0
    // Am Fels klettern: Springen halten = hoch, runter = Umschalt, loslassen = festhalten. An der Kante zieht man sich von selbst hinauf. Ein kurzer Sprung bleibt ein Sprung.
    if (a && (kl > 0 || will < 0 || (will > 0 && w.vy < 2.5))) { steigt = true; kl = 1; klettert = will > 0 ? (a.oben ? 0 : 1) : will; if (will > 0 && a.oben) { const q = grubeSchritt(x, z, x + a.dx * 2 * dt, z + a.dz * 2 * dt, w.y); x = q.x; z = q.z } } else if (!a) kl = 0
  } else if (lvl === -5) { const c = raumClamp(x, z, w.y); x = c.x; z = c.z
  } else if (lvl === ALL_LVL) { const c = allClamp(x, z, w.y); x = c.x; z = c.z
  } else if (lvl === BAHN) { const c = bahnClamp(x, z, w.x, w.z); x = c.x; z = c.z
  } else if (lvl === -3) { const c = x < -900 ? kellerClamp(x, z) : mineClamp(x, z); x = c.x; z = c.z; if (c.raus) lvl = 0
  } else if (lvl === -2) { const c = bunkerClamp(x, z); x = c.x; z = c.z
  } else if (lvl === -1) { if (!tunnelAt(x, z)) lvl = 0 } else if (lvl === 1 && !onDeck(x, z)) lvl = 0
  if (lvl === -1 && tunnelD(x, z) > 1.5) { const c = tunnelClamp(x, z); if (c) { x = c.x; z = c.z } }
  // Kollision: vier Punkte um die Figur
  const out = lvl === 0 && w.y > 3 && !buildingAt(w.x, w.z)
  if (lvl === 0) for (let it = 0; it < 2; it++) {
    let bd = 0, bn = 0, bm = 0
    for (const [ox, oz] of [[WALK_R, 0], [-WALK_R, 0], [0, WALK_R], [0, -WALK_R]] as const) {
      const p = pushAt(x + ox, z + oz, w.x + ox, w.z + oz, w.y, out)
      if (p && p.depth > bd) { bd = p.depth; bn = p.nx; bm = p.nz }
    }
    if (bd <= 0) break
    x += bn * bd; z += bm * bd
    const into = -(vx * bn + vz * bm)
    if (into > 0) { vx += bn * into; vz += bm * into }
  }
  // Unter Wasser kommt man nicht durch die Beckenwand oder ins Ufer
  if (lvl === 0 && w.sw && w.y < waterLevel(w.x, w.z) - 0.55 && !inWater(x, z)) { if (inWater(x, w.z)) z = w.z; else if (inWater(w.x, z)) x = w.x; else { x = w.x; z = w.z } vx = 0; vz = 0 }
  const swimNow = lvl === 0 && inWater(x, z) && w.y < (w.sw || !inBad(x, z) ? 0.7 : Math.min(0.7, waterLevel(x, z) + 0.05 + Math.max(0, -w.vy * dt)))
  const g = swimNow ? waterLevel(x, z) - 0.12 : groundAt(x, z, w.y, lvl)
  let y = w.y, vy = w.vy, auf = 0
  let dv = false
  if (swimNow) {
    // Eintauchen: Wasser bremst den Fall, danach treibt man auf. Abtauchen und Schwimmen in Blickrichtung drücken nach unten.
    const bed = Math.min(waterBed(x, z) + 0.3, g), want = stunned ? 0 : inp.dive ?? 0, deep = y < g - 0.45, up = deep && !stunned && inp.fwd ? Math.sin(inp.look ?? 0) * base * 1.1 : 0
    const go = want < 0 ? -2.2 : want > 0 ? 2.6 : deep ? up || (inp.dive === undefined || inp.look === undefined ? 1.6 : 0.5) : Math.min(2.4, (g - y) * 6)
    vy += (go - vy) * Math.min(1, dt * (vy < -3 ? 4.4 : 5)); y += vy * dt
    if (y < bed) { y = bed; vy = Math.max(0, vy) } if (y > g && want >= 0 && w.y <= g + 0.01) { y = g; vy = 0 } else if (y > g + 0.35) y = g + 0.35
    dv = y < g - 0.45
  }
  else if (inp.jump && grounded && !stunned) { vy = (footConfig.jumpH > 0 ? Math.sqrt(2 * footConfig.grav * footConfig.jumpH) : JUMP_V) * footConfig.jump; y = w.y + 0.02 }
  if (steigt) { vy = 0; y = Math.max(g, w.y + 2.6 * gStand.tempo * klettert * dt) } // Klettern in der Erzgrube
  else if (swimNow) { /* Auftrieb: Höhe folgt dem Wasser */ } else if (y > g + 0.02 || vy > 0) { vy -= footConfig.grav * dt; y += vy * dt; if (y <= g) { y = g; auf = Math.max(0, -vy); vy = 0 } } else { y = g; vy = 0 }
  if (schacht && vy < -1.6) { vy = -1.6; y = Math.max(g, w.y - 1.6 * dt) }
  if (lvl === -5) { const d = raumDecke(w.y) - 1.82; if (y > d) { y = Math.max(g, d); vy = Math.min(0, vy) } }
  if (lvl === ALL_LVL) { const d = allDecke(x, z, w.y) - 1.8; if (y > d) { y = Math.max(g, d); vy = Math.min(0, vy) } }
  if (lvl === -4) { const d = grubeDecke(x, z, w.y) - 1.78; if (y > d) { y = Math.max(g, d); vy = Math.min(0, vy) } }
  const speed = Math.hypot(Math.sin(h) * sp - Math.cos(h) * sd + vx, Math.cos(h) * sp + Math.sin(h) * sd + vz)
  return { ...w, x, z, h, y, vy, vx, vz, lvl, stun: Math.max(0, w.stun - dt), inv: Math.max(0, w.inv - dt), ph: w.ph + Math.min(speed, 8) * dt * (swimNow ? 1.6 : 1.7), sp: speed, sw: swimNow, dv, du: du && !swimNow, auf, kl }
}
/** Schaden beim Aufprall nach einem Sturz: bis gut 4 m nichts, 10 m sehr schmerzhaft, ab rund 20 m tödlich */
export const FALL_FREI = 14.2
export const fallSchaden = (v: number): number => (v <= FALL_FREI ? 0 : Math.round((v - FALL_FREI) * 6))

/** Auto-Daten für die Treffer-Prüfung (Hitbox: Länge/Breite, Tempo in m/s). */
export interface HitCar { x: number; z: number; h: number; v: number; len: number; wid: number; y?: number; fly?: number }
export const HIT_MIN_V = 3
/** Schaden eines Aufpralls bei Tempo v (m/s). */
export const hitDamage = (v: number) => Math.min(HP_MAX, Math.round(Math.round((Math.abs(v) - 2) * 3.4) * hpCfg.armor))

/** Überfährt das Auto die Figur? Dann Schaden und Rückstoß (die Figur fliegt ein Stück vom Auto weg und nach oben). */
export function carHit(w: Walker, c: HitCar): Walker | null {
  if (w.inv > 0 || Math.abs(c.v) < HIT_MIN_V) return null
  if (Math.abs((c.y ?? 0) - w.y) > 2.2) return null
  // Figur im Auto-Koordinatensystem: vorwärts f, seitlich s
  const fx = Math.sin(c.h), fz = Math.cos(c.h)
  const dx = w.x - c.x, dz = w.z - c.z
  const f = dx * fx + dz * fz, s = dx * fz - dz * fx
  const m = WALK_R + 0.25
  if (Math.abs(f) > c.len / 2 + m || Math.abs(s) > c.wid / 2 + m) return null
  const dir = Math.sign(c.v)
  // nur die „vordere“ Seite trifft (bei Rückwärtsfahrt das Heck)
  if (f * dir < -c.len * 0.15) return null
  const sp = Math.abs(c.v)
  const k = sp * 0.7 + 4
  const dmg = hitDamage(sp)
  const sd = Math.abs(s) < 0.2 ? 0 : Math.sign(s) * Math.min(1, Math.abs(s) / (c.wid / 2)) * 0.45
  const ax = fx * dir + fz * sd, az = fz * dir - fx * sd, al = Math.hypot(ax, az) || 1
  return { ...w, hp: Math.max(0, w.hp - dmg), vx: (ax / al) * k, vz: (az / al) * k, vy: 5 + sp * 0.18, y: w.y + 0.05, stun: 1.6 + Math.min(1.5, sp * 0.04), inv: 0.9 }
}

/** Aussteigen während der Fahrt: Schwung des Autos geht auf die Figur über, bei hohem Tempo gibt es Schaden. Der Ausstiegsort muss auf der Höhe des Autos liegen (Parkhaus!). */
export function exitFromCar(c: { x: number; z: number; h: number; v: number; wid: number; y?: number; lvl?: number }, side = 1, hp = hpCfg.max): Walker {
  const lvl = c.lvl ?? 0
  const cy = lvl === -1 ? -tunnelD(c.x, c.z) : lvl === 1 ? bridgeH(c.x, c.z) : (c.y ?? 0)
  const rx = Math.cos(c.h), rz = -Math.sin(c.h)
  const off = c.wid / 2 + 0.9
  let x = c.x, z = c.z
  let found = false
  for (const [sd, k] of [[side, 1], [-side, 1], [side, 1.7], [-side, 1.7], [side, 2.6], [-side, 2.6]] as const) {
    const tx = c.x + rx * sd * off * k, tz = c.z + rz * sd * off * k
    const ok = lvl === 0 ? !pushAt(tx, tz, c.x, c.z, cy) && groundAt(tx, tz, cy) >= cy - 0.7 : lvl === -1 ? tunnelAt(tx, tz) !== null : lvl === BAHN ? ((l) => halte(l.s, l.q, lage(c.x, c.z), 0.5).wand === 0)(lage(tx, tz)) : onDeck(tx, tz)
    if (ok) { x = tx; z = tz; found = true; break }
  }
  const w = newWalker(x, z, c.h, cy)
  const sp = Math.abs(c.v)
  const fall = sp > 11 ? Math.round((sp - 11) * 2.6) : 0
  const sd = found && (x - c.x) * rx + (z - c.z) * rz < 0 ? -1 : 1
  return { ...w, lvl, y: cy, vx: Math.sin(c.h) * c.v * 0.55 + rx * sd * Math.min(3, sp * 0.1), vz: Math.cos(c.h) * c.v * 0.55 + rz * sd * Math.min(3, sp * 0.1), hp: Math.max(1, hp - Math.min(90, fall)), stun: sp > 15 ? 0.9 : 0, inv: 1.2 }
}

/** Nächstes Auto in Reichweite zum Einsteigen (Abstand zur Mitte ≤ r). */
export function nearestCar<T extends { x: number; z: number }>(w: { x: number; z: number }, cars: ReadonlyArray<T>, r = 5): T | null {
  let best: T | null = null, bd = r
  for (const c of cars) { const d = Math.hypot(c.x - w.x, c.z - w.z); if (d < bd) { bd = d; best = c } }
  return best
}
