import type * as T from 'three'
import { partKit } from './gfx/partKit'
import { GUNS, type GunKind } from './guns'
import { finger } from './menschMesh'
import { reloadPose, type ReloadPose } from './reload'
export type { GunKind } from './guns'

type THREE = typeof T
interface GunInfo { kind: GunKind; /** Mündung (vor dem Griff, Höhe) */ muz: [number, number]; /** Vorderschaft für die linke Hand */ fore: [number, number]; port: [number, number]; /** bewegliche Teile: Drehpunkt des Magazins [hoch, vor], Weg des Verschlusses (m) */ pivot: [number, number]; travel: number }
const INFO: Record<GunKind, Omit<GunInfo, 'kind'>> = {
  pistol: { muz: [0.2, 0.075], fore: [-0.005, -0.02], port: [0.06, 0.09], pivot: [-0.03, -0.01], travel: 0.034 }, revolver: { muz: [0.27, 0.085], fore: [-0.005, -0.02], port: [0.05, 0.08], pivot: [0.071, 0.053], travel: 0 },
  smg: { muz: [0.36, 0.06], fore: [0.2, 0.01], port: [0.09, 0.08], pivot: [-0.04, 0.122], travel: 0.05 }, shotgun: { muz: [0.74, 0.075], fore: [0.27, 0.03], port: [0.08, 0.07], pivot: [0, 0], travel: 0.1 },
  rifle: { muz: [0.66, 0.065], fore: [0.27, 0.03], port: [0.08, 0.08], pivot: [-0.08, 0.15], travel: 0.055 }, sniper: { muz: [0.95, 0.07], fore: [0.27, 0.02], port: [0.06, 0.08], pivot: [-0.018, 0.122], travel: 0.07 },
  scout: { muz: [0.8, 0.075], fore: [0.27, 0.02], port: [0.06, 0.08], pivot: [-0.018, 0.122], travel: 0.07 }, heavy: { muz: [1.16, 0.08], fore: [0.3, 0.02], port: [0.06, 0.085], pivot: [-0.03, 0.13], travel: 0.09 },
  rocket: { muz: [0.72, 0.11], fore: [0.2, 0.0], port: [0.02, 0.1], pivot: [0.11, 0.82], travel: 0 },
}
interface Parts { body: T.Mesh[]; mag: T.Mesh[]; slide: T.Mesh[] }
const cache = new Map<string, Parts>()
let goldM: T.Material | null = null, rubM: T.Material | null = null
const gold = (THREE: THREE): T.Material => (goldM ??= new THREE.MeshStandardMaterial({ color: 0xc99a3c, roughness: 0.25, metalness: 0.95 }))
const rubberOf = (THREE: THREE): T.Material => (rubM ??= new THREE.MeshStandardMaterial({ color: 0x0f1012, roughness: 0.95, metalness: 0 }))

/** Waffenmodell: Griff im Ursprung, Lauf entlang +z, oben = +y (Meter). Geometrie und Material sind geteilt. `moving`: Magazin und Verschluss als eigene Teile (`userData.mag`, `userData.slide`) für das Nachladen, sonst alles in einem Stück. */
export function makeGunModel(THREE: THREE, kind: GunKind, moving = false): T.Group {
  const g = new THREE.Group()
  const key = `${kind}${moving ? '+' : ''}`; let parts = cache.get(key)
  if (!parts) {
    const k = partKit(THREE), mk = moving ? partKit(THREE) : k, sk = moving ? partKit(THREE) : k, tmp = new THREE.Group()
    const M = (c: number, r: number, m: number) => new THREE.MeshStandardMaterial({ color: c, roughness: r, metalness: m })
    const dark = M(0x191b20, 0.38, 0.75), steel = M(0x7b828c, 0.24, 0.95), poly = M(0x24272c, 0.82, 0.08), wood = M(0x6a3a1c, 0.42, 0.05), olive = M(0x474d38, 0.72, 0.1), sand = M(0x8f7f60, 0.7, 0.08), hole = M(0x050506, 1, 0), red = new THREE.MeshBasicMaterial({ color: 0xff3b30 }), glass = M(0x3d8fc4, 0.05, 0.7)
    /** Bohrung an der Mündung */
    const bore = (z: number, y: number, r: number) => k.rod(hole, r, z - 0.004, z + 0.0008, y, 0, 14)
    const guard = (z: number, y: number, r = 0.026) => k.put(dark, new THREE.TorusGeometry(r, 0.0035, 6, 18).rotateY(Math.PI / 2).translate(0, y, z))
    const trig = (z: number, y: number) => k.slab(steel, [[z - 0.003, y + 0.018], [z + 0.004, y + 0.018], [z + 0.007, y - 0.004], [z + 0.002, y - 0.002]], 0.006, 0, 0.001)
    const screw = (z: number, y: number, x: number) => { for (const s of [-1, 1]) k.disc(steel, 0.0034, 0.002, s * x, y, z, 8) }
    /** Schiene mit Kerben */
    const rail = (z0: number, z1: number, y: number) => { k.box(dark, 0.017, 0.005, z1 - z0, 0, y, (z0 + z1) / 2); for (let z = z0 + 0.006; z < z1 - 0.004; z += 0.012) k.box(dark, 0.021, 0.0055, 0.0065, 0, y + 0.004, z) }
    /** Pistolengriff, nach hinten geneigt, mit Riffelung */
    const grip = (m: T.Material, z: number, y: number, len: number, w: number, tilt = 0.3) => { const s = (h: number) => z - h * tilt; k.slab(m, [[z + 0.024, y], [s(len * 0.45) + 0.02, y - len * 0.45], [s(len) + 0.028, y - len], [s(len) - 0.026, y - len - 0.004], [s(len * 0.4) - 0.028, y - len * 0.4], [z - 0.026, y]], w, 0, 0.006); for (let i = 1; i < 6; i++) { const h = (len * i) / 6.2; for (const q of [-1, 1]) k.box(dark, 0.0015, 0.003, 0.034, q * (w / 2 + 0.0002), y - h, s(h) - 0.002) } }
    const optic = (z0: number, z1: number, y: number, r: number, bell: number) => { k.rod(dark, r, z0, z1, y, 0, 22); k.rod(dark, r, z1 - 0.045, z1 - 0.02, y, 0, 24, bell); k.rod(dark, bell, z1 - 0.02, z1 + 0.035, y, 0, 24); k.rod(dark, bell * 0.86, z0 - 0.035, z0, y, 0, 24, r); k.rod(glass, bell * 0.86, z1 + 0.03, z1 + 0.0355, y, 0, 24); k.rod(glass, bell * 0.7, z0 - 0.0355, z0 - 0.03, y, 0, 24) }
    /** hohles Rohr: man kann hindurchschauen */
    const tube = (z0: number, z1: number, y: number, r: number) => { const pts = [[r - 0.0035, z0], [r + 0.0015, z0], [r + 0.0015, z0 + 0.01], [r, z0 + 0.012], [r, z1 - 0.02], [r + 0.003, z1 - 0.016], [r + 0.003, z1], [r - 0.002, z1], [r - 0.0035, z0]].map(([a, b]) => new THREE.Vector2(a, b)); k.put(dark, new THREE.LatheGeometry(pts, 30).rotateX(Math.PI / 2).translate(0, y, 0)); k.disc(dark, 0.009, 0.014, r + 0.006, y, (z0 + z1) / 2, 18); k.put(dark, new THREE.CylinderGeometry(0.008, 0.008, 0.012, 18).translate(0, y + r + 0.005, (z0 + z1) / 2)) }
    if (kind === 'pistol') {
      sk.slab(steel, [[-0.012, 0.064], [0.188, 0.064], [0.196, 0.072], [0.196, 0.089], [0.186, 0.098], [-0.006, 0.098], [-0.016, 0.09]], 0.027, 0, 0.0035)
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) sk.box(dark, 0.0016, 0.024, 0.0028, s * 0.0136, 0.081, 0.002 + i * 0.0062, 0.2); sk.box(hole, 0.002, 0.013, 0.032, -0.0134, 0.087, 0.075)
      k.slab(poly, [[-0.024, 0.062], [0.172, 0.062], [0.172, 0.047], [0.078, 0.042], [0.02, 0.036], [-0.03, 0.036], [-0.036, 0.05]], 0.025, 0, 0.003); for (let i = 0; i < 3; i++) k.box(poly, 0.021, 0.004, 0.007, 0, 0.044, 0.115 + i * 0.016)
      grip(poly, 0.002, 0.04, 0.105, 0.026, 0.22); mk.box(dark, 0.024, 0.008, 0.055, 0, -0.07, -0.02, 0.1); if (moving) { mk.box(steel, 0.017, 0.1, 0.034, 0, -0.018, -0.008, 0.22); mk.box(gold(THREE), 0.01, 0.008, 0.026, 0, 0.034, 0.004, 0.22) } k.rod(dark, 0.0085, 0.17, 0.2, 0.082, 0, 16); bore(0.2005, 0.082, 0.005)
      sk.box(dark, 0.004, 0.008, 0.007, 0, 0.102, 0.178); sk.box(red, 0.002, 0.003, 0.001, 0, 0.103, 0.1742); for (const s of [-1, 1]) sk.box(dark, 0.005, 0.009, 0.008, s * 0.006, 0.1025, 0.004); guard(0.052, 0.024, 0.023); trig(0.046, 0.02); screw(0.1, 0.053, 0.0132)
    } else if (kind === 'revolver') {
      k.rod(steel, 0.0105, 0.08, 0.268, 0.09, 0, 20); bore(0.2685, 0.09, 0.006); k.slab(steel, [[0.085, 0.066], [0.255, 0.066], [0.262, 0.074], [0.262, 0.086], [0.085, 0.086]], 0.014, 0, 0.003); k.box(steel, 0.009, 0.006, 0.17, 0, 0.102, 0.175); for (let i = 0; i < 4; i++) k.box(hole, 0.0095, 0.0035, 0.02, 0, 0.1015, 0.12 + i * 0.034)
      k.slab(steel, [[-0.03, 0.055], [-0.022, 0.1], [0.004, 0.108], [0.09, 0.108], [0.094, 0.05], [0.07, 0.036], [0.0, 0.034]], 0.018, 0, 0.004, false, [[0.022, 0.092], [0.05, 0.096], [0.084, 0.092], [0.088, 0.066], [0.082, 0.05], [0.05, 0.046], [0.022, 0.05], [0.018, 0.07]])
      mk.rod(steel, 0.0265, 0.025, 0.081, 0.071, 0, 24); for (let i = 0; i < 6; i++) { const a = i * 1.047 + 0.52; mk.rod(dark, 0.0065, 0.038, 0.0815, 0.071 + Math.sin(a) * 0.0262, Math.cos(a) * 0.0262, 8); const q = i * 1.047; mk.rod(hole, 0.0056, 0.079, 0.0817, 0.071 + Math.sin(q) * 0.017, Math.cos(q) * 0.017, 10) }
      k.slab(dark, [[-0.018, 0.09], [-0.006, 0.1], [-0.014, 0.12], [-0.034, 0.126], [-0.03, 0.116], [-0.022, 0.108]], 0.008, 0, 0.0015); k.slab(wood, [[-0.03, 0.06], [0.012, 0.05], [0.008, 0.02], [-0.008, -0.02], [-0.016, -0.062], [-0.034, -0.078], [-0.062, -0.07], [-0.058, -0.04], [-0.044, 0.0], [-0.044, 0.035]], 0.032, 0, 0.009, true)
      k.disc(gold(THREE), 0.006, 0.0335, 0, 0.012, -0.026, 14); k.slab(dark, [[0.236, 0.104], [0.262, 0.104], [0.258, 0.116], [0.252, 0.117]], 0.004, 0, 0.001); guard(0.042, 0.022, 0.024); trig(0.036, 0.02)
    } else if (kind === 'smg') {
      k.slab(poly, [[-0.07, 0.03], [-0.07, 0.088], [-0.05, 0.098], [0.2, 0.098], [0.218, 0.086], [0.218, 0.044], [0.19, 0.03], [0.1, 0.03], [0.02, 0.034]], 0.042, 0, 0.007); k.box(hole, 0.002, 0.018, 0.05, -0.0208, 0.074, 0.09); k.box(steel, 0.001, 0.012, 0.044, -0.0212, 0.074, 0.092)
      k.slab(dark, [[0.2, 0.04], [0.2, 0.09], [0.292, 0.086], [0.298, 0.05], [0.28, 0.04]], 0.036, 0, 0.006); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) k.box(hole, 0.002, 0.024, 0.009, s * 0.0178, 0.065, 0.222 + i * 0.018, 0.25); k.rod(dark, 0.0145, 0.296, 0.352, 0.067, 0, 20); for (let i = 0; i < 3; i++) k.rod(steel, 0.0152, 0.305 + i * 0.015, 0.309 + i * 0.015, 0.067, 0, 20); bore(0.3525, 0.067, 0.0055)
      mk.slab(dark, [[0.098, 0.034], [0.136, 0.034], [0.142, -0.05], [0.154, -0.118], [0.12, -0.124], [0.104, -0.05]], 0.022, 0, 0.004); if (moving) { sk.disc(steel, 0.007, 0.018, 0.028, 0.088, 0.16, 12); mk.box(gold(THREE), 0.01, 0.008, 0.026, 0, 0.04, 0.115) } mk.box(steel, 0.0225, 0.004, 0.03, 0, -0.121, 0.137, 0.17); grip(poly, 0.002, 0.036, 0.098, 0.031, 0.25); k.slab(poly, [[0.17, 0.034], [0.2, 0.034], [0.196, -0.03], [0.176, -0.032]], 0.026, 0, 0.006)
      for (const s of [-1, 1]) k.tube(steel, 0.0052, [[s * 0.015, 0.078, -0.06], [s * 0.015, 0.078, -0.21]], 10); k.slab(poly, [[-0.212, 0.092], [-0.205, 0.092], [-0.2, 0.05], [-0.205, -0.008], [-0.222, -0.008], [-0.226, 0.05]], 0.034, 0, 0.005)
      rail(-0.04, 0.19, 0.1); k.box(dark, 0.034, 0.008, 0.045, 0, 0.109, 0.07); k.box(dark, 0.034, 0.004, 0.03, 0, 0.145, 0.07); for (const s of [-1, 1]) k.box(dark, 0.004, 0.034, 0.03, s * 0.015, 0.128, 0.07); k.disc(dark, 0.006, 0.006, 0.019, 0.128, 0.07, 14); guard(0.05, 0.016); trig(0.043, 0.014); screw(0.02, 0.05, 0.0212); screw(0.16, 0.05, 0.0212)
    } else if (kind === 'shotgun') {
      k.rod(dark, 0.0125, 0.12, 0.735, 0.084, 0, 20); bore(0.7355, 0.084, 0.009); k.box(dark, 0.008, 0.004, 0.58, 0, 0.101, 0.43); for (let i = 0; i < 14; i++) k.box(dark, 0.005, 0.007, 0.006, 0, 0.0975, 0.16 + i * 0.041); k.rod(dark, 0.0122, 0.12, 0.6, 0.052, 0, 18); k.rod(steel, 0.0138, 0.585, 0.612, 0.052, 0, 18); k.box(dark, 0.02, 0.05, 0.014, 0, 0.068, 0.55)
      k.slab(steel, [[-0.05, 0.04], [-0.04, 0.09], [-0.02, 0.102], [0.13, 0.102], [0.145, 0.09], [0.145, 0.034], [0.05, 0.028], [-0.03, 0.028]], 0.037, 0, 0.006); k.box(hole, 0.002, 0.02, 0.062, -0.0184, 0.08, 0.075); screw(0.0, 0.05, 0.0186); screw(0.11, 0.045, 0.0186)
      sk.slab(wood, [[0.18, 0.03], [0.17, 0.062], [0.19, 0.078], [0.34, 0.078], [0.362, 0.06], [0.35, 0.03], [0.265, 0.024]], 0.046, 0, 0.012); for (let i = 0; i < 9; i++) for (const s of [-1, 1]) sk.box(hole, 0.0016, 0.03, 0.0032, s * 0.0229, 0.052, 0.2 + i * 0.016)
      if (moving) { mk.rod(M(0xb3261e, 0.5, 0), 0.0098, 0, 0.05, 0, 0, 16); mk.rod(gold(THREE), 0.0102, -0.014, 0.002, 0, 0, 16) }
      k.slab(wood, [[-0.03, 0.082], [-0.08, 0.06], [-0.13, 0.05], [-0.315, 0.045], [-0.322, -0.075], [-0.27, -0.07], [-0.14, -0.022], [-0.085, -0.036], [-0.066, -0.022], [-0.06, 0.02], [-0.03, 0.03]], 0.037, 0, 0.011); k.slab(poly, [[-0.32, 0.05], [-0.336, 0.046], [-0.343, -0.08], [-0.322, -0.08]], 0.039, 0, 0.004); k.rod(gold(THREE), 0.0032, 0.722, 0.73, 0.106, 0, 10); guard(0.012, 0.014); trig(0.006, 0.012)
      for (let i = 0; i < 4; i++) { k.put(M(0xb3261e, 0.55, 0), new THREE.CylinderGeometry(0.0095, 0.0095, 0.046, 14).translate(0.028, 0.066, 0.0 + i * 0.024)); k.put(gold(THREE), new THREE.CylinderGeometry(0.0098, 0.0098, 0.012, 14).translate(0.028, 0.04, 0.0 + i * 0.024)) }
    } else if (kind === 'rifle') {
      k.slab(dark, [[-0.06, 0.06], [-0.05, 0.092], [0.18, 0.096], [0.19, 0.09], [0.19, 0.056], [-0.05, 0.054]], 0.04, 0, 0.005); k.slab(dark, [[-0.062, 0.058], [0.186, 0.058], [0.18, 0.02], [0.148, 0.006], [0.09, 0.006], [0.082, 0.028], [-0.02, 0.03], [-0.05, 0.036]], 0.036, 0, 0.005)
      k.box(hole, 0.002, 0.015, 0.055, -0.0201, 0.076, 0.085); sk.disc(steel, 0.0075, 0.012, -0.022, 0.066, 0.03, 12); if (moving) sk.box(steel, 0.03, 0.007, 0.014, 0.016, 0.094, -0.035); screw(0.0, 0.044, 0.0182); screw(0.17, 0.044, 0.0182)
      k.put(poly, new THREE.CylinderGeometry(0.0285, 0.0285, 0.26, 8).rotateZ(Math.PI / 8).rotateX(Math.PI / 2).translate(0, 0.068, 0.32)); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.box(hole, 0.002, 0.011, 0.026, s * 0.0262, 0.068, 0.214 + i * 0.041)
      k.rod(steel, 0.0088, 0.44, 0.61, 0.068, 0, 18); k.box(dark, 0.022, 0.026, 0.028, 0, 0.074, 0.485); k.rod(dark, 0.013, 0.6, 0.66, 0.068, 0, 18); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(hole, 0.003, 0.003, 0.034, Math.cos(a) * 0.0122, 0.068 + Math.sin(a) * 0.0122, 0.634) } bore(0.6605, 0.068, 0.006)
      mk.slab(poly, [[0.098, 0.012], [0.15, 0.012], [0.154, -0.04], [0.172, -0.1], [0.198, -0.158], [0.148, -0.176], [0.122, -0.11], [0.104, -0.05]], 0.022, 0, 0.004, true); for (let i = 0; i < 4; i++) for (const s of [-1, 1]) mk.box(dark, 0.0014, 0.003, 0.038, s * 0.0112, -0.03 - i * 0.03, 0.131 + i * i * 0.0033, -0.12 * i); if (moving) mk.box(gold(THREE), 0.01, 0.008, 0.036, 0, 0.018, 0.122)
      grip(poly, 0.0, 0.03, 0.105, 0.03, 0.34); k.slab(poly, [[0.3, 0.042], [0.332, 0.042], [0.326, -0.022], [0.306, -0.026]], 0.026, 0, 0.007)
      k.rod(dark, 0.0145, -0.19, -0.05, 0.072, 0, 18); k.slab(poly, [[-0.13, 0.092], [-0.25, 0.096], [-0.272, 0.086], [-0.276, -0.026], [-0.25, -0.03], [-0.2, 0.026], [-0.135, 0.046]], 0.036, 0, 0.007); k.slab(dark, [[-0.27, 0.094], [-0.284, 0.09], [-0.288, -0.03], [-0.27, -0.03]], 0.038, 0, 0.004)
      rail(-0.045, 0.445, 0.099); tube(0.03, 0.12, 0.146, 0.022); for (const z of [0.045, 0.105]) k.box(dark, 0.02, 0.022, 0.012, 0, 0.113, z); k.slab(dark, [[0.42, 0.102], [0.44, 0.102], [0.434, 0.136], [0.428, 0.136]], 0.006, 0, 0.001); guard(0.052, 0.012); trig(0.046, 0.01)
    } else if (kind === 'rocket') {
      // Schulterrohr mit Trichter, Holz-Hitzeschutz, zwei Griffen, Visier und Gefechtskopf
      k.rod(olive, 0.046, -0.455, 0.695, 0.11, 0, 28); for (const [z, w] of [[0.655, 0.05], [0.405, 0.03], [-0.13, 0.02], [-0.4, 0.03]] as const) k.rod(dark, 0.0505, z, z + w, 0.11, 0, 28); k.put(olive, new THREE.CylinderGeometry(0.05, 0.09, 0.2, 28, 1, true).rotateX(Math.PI / 2).translate(0, 0.11, -0.55)); k.put(dark, new THREE.TorusGeometry(0.09, 0.005, 8, 32).translate(0, 0.11, -0.65)); k.rod(hole, 0.044, -0.47, -0.45, 0.11, 0, 24)
      k.rod(wood, 0.056, -0.11, 0.15, 0.11, 0, 26); k.rod(wood, 0.056, 0.21, 0.33, 0.11, 0, 26); for (let i = 0; i < 5; i++) k.rod(hole, 0.0564, -0.09 + i * 0.05, -0.086 + i * 0.05, 0.11, 0, 26)
      grip(poly, 0.0, 0.056, 0.115, 0.031, 0.2); grip(poly, 0.2, 0.056, 0.1, 0.029, 0.06); k.slab(dark, [[-0.03, 0.074], [0.1, 0.074], [0.09, 0.05], [-0.024, 0.05]], 0.032, 0, 0.004); guard(0.045, 0.034); trig(0.04, 0.032)
      k.box(dark, 0.014, 0.07, 0.02, -0.056, 0.16, 0.1); k.slab(dark, [[0.03, 0.18], [0.15, 0.18], [0.16, 0.19], [0.16, 0.222], [0.04, 0.226], [0.03, 0.215]], 0.036, -0.075, 0.005); k.rod(glass, 0.014, 0.1605, 0.166, 0.204, -0.075, 18); k.rod(rubberOf(THREE), 0.017, 0.0, 0.03, 0.204, -0.075, 18); k.slab(dark, [[0.61, 0.15], [0.63, 0.15], [0.624, 0.2], [0.616, 0.2]], 0.005, 0, 0.001)
      const nose = M(0x5a6b3a, 0.45, 0.25); mk.rod(nose, 0.03, 0.695, 0.75, 0.11, 0, 24, 0.047); mk.rod(gold(THREE), 0.0475, 0.75, 0.775, 0.11, 0, 24); mk.rod(nose, 0.047, 0.775, 0.9, 0.11, 0, 24, 0.018); mk.rod(steel, 0.013, 0.9, 0.945, 0.11, 0, 16, 0.006); if (moving) mk.rod(olive, 0.036, 0.5, 0.7, 0.11, 0, 20)
    } else if (kind === 'scout') {
      // Jagdgewehr: schlanker Holzschaft, dünner Lauf, kleines Zielfernrohr
      k.slab(wood, [[-0.02, 0.064], [0.36, 0.062], [0.385, 0.054], [0.375, 0.038], [0.2, 0.022], [0.09, 0.02], [0.03, 0.02], [0.0, 0.0], [-0.03, -0.05], [-0.062, -0.056], [-0.075, -0.03], [-0.12, -0.012], [-0.31, -0.05], [-0.322, 0.052], [-0.2, 0.056], [-0.1, 0.05], [-0.06, 0.052]], 0.038, 0, 0.012); k.slab(rubberOf(THREE), [[-0.318, 0.053], [-0.332, 0.049], [-0.334, -0.053], [-0.316, -0.052]], 0.037, 0, 0.004)
      for (let i = 0; i < 7; i++) for (const s of [-1, 1]) { k.box(hole, 0.0016, 0.013, 0.0026, s * 0.0189, 0.04, 0.2 + i * 0.016, 0.5); k.box(hole, 0.0016, 0.013, 0.0026, s * 0.0189, 0.04, 0.2 + i * 0.016, -0.5) } k.rod(gold(THREE), 0.0035, 0.375, 0.382, 0.05, 0, 10)
      k.slab(steel, [[-0.07, 0.06], [-0.06, 0.086], [0.15, 0.088], [0.16, 0.08], [0.16, 0.06]], 0.03, 0, 0.005); k.box(hole, 0.002, 0.012, 0.06, -0.0151, 0.077, 0.07); k.rod(dark, 0.0115, 0.15, 0.32, 0.076, 0, 20, 0.0095); k.rod(dark, 0.0092, 0.32, 0.79, 0.076, 0, 20, 0.0078); k.rod(steel, 0.0092, 0.785, 0.8, 0.076, 0, 18); bore(0.8005, 0.076, 0.0055); k.slab(dark, [[0.75, 0.084], [0.77, 0.084], [0.766, 0.097], [0.761, 0.097]], 0.0035, 0, 0.001)
      mk.slab(dark, [[0.095, 0.024], [0.145, 0.024], [0.147, -0.012], [0.1, -0.016]], 0.022, 0, 0.004); sk.tube(steel, 0.0045, [[-0.012, 0.08, -0.02], [-0.045, 0.066, -0.028]], 10); sk.put(steel, new THREE.SphereGeometry(0.0095, 14, 10).translate(-0.052, 0.062, -0.03))
      optic(-0.03, 0.13, 0.124, 0.0125, 0.0185); k.disc(dark, 0.0095, 0.04, 0, 0.124, 0.05, 16); k.put(dark, new THREE.CylinderGeometry(0.0095, 0.0095, 0.02, 16).translate(0, 0.143, 0.05)); for (const z of [0.0, 0.1]) { k.box(dark, 0.018, 0.026, 0.013, 0, 0.1, z); k.rod(dark, 0.015, z - 0.007, z + 0.007, 0.124, 0, 20) }
      guard(0.05, 0.004, 0.022); trig(0.044, 0.002); screw(0.12, 0.04, 0.0192)
    } else if (kind === 'heavy') {
      // Schweres Gewehr: Metallgehäuse, dicker Lauf mit großer Mündungsbremse, Kastenmagazin, sehr großes Zielfernrohr
      k.slab(olive, [[-0.08, 0.05], [-0.06, 0.098], [0.2, 0.1], [0.5, 0.098], [0.52, 0.088], [0.52, 0.05], [0.49, 0.034], [0.2, 0.026], [-0.06, 0.026]], 0.05, 0, 0.007); for (let i = 0; i < 6; i++) for (const s of [-1, 1]) k.slab(hole, [[0.235 + i * 0.045, 0.056], [0.262 + i * 0.045, 0.056], [0.27 + i * 0.045, 0.08], [0.243 + i * 0.045, 0.08]], 0.002, s * 0.0252, 0)
      k.box(hole, 0.002, 0.018, 0.09, -0.0251, 0.08, 0.075); k.rod(dark, 0.0185, 0.5, 0.62, 0.076, 0, 22, 0.017); k.rod(dark, 0.0165, 0.62, 1.03, 0.076, 0, 22, 0.0145); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(hole, 0.0045, 0.0045, 0.36, Math.cos(a) * 0.0155, 0.076 + Math.sin(a) * 0.0155, 0.81) }
      k.slab(steel, [[1.02, 0.05], [1.02, 0.102], [1.05, 0.112], [1.15, 0.112], [1.16, 0.1], [1.16, 0.052], [1.15, 0.04], [1.05, 0.04]], 0.05, 0, 0.005); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) k.slab(hole, [[1.055 + i * 0.032, 0.056], [1.072 + i * 0.032, 0.05], [1.072 + i * 0.032, 0.102], [1.055 + i * 0.032, 0.096]], 0.002, s * 0.0252, 0); bore(1.1605, 0.076, 0.01)
      mk.slab(dark, [[0.08, 0.026], [0.18, 0.026], [0.188, -0.082], [0.094, -0.09]], 0.034, 0, 0.005); for (let i = 0; i < 3; i++) for (const s of [-1, 1]) mk.box(hole, 0.0016, 0.004, 0.08, s * 0.0175, -0.01 - i * 0.022, 0.134); if (moving) mk.box(gold(THREE), 0.014, 0.01, 0.07, 0, 0.032, 0.13); sk.tube(steel, 0.006, [[-0.02, 0.084, -0.03], [-0.056, 0.074, -0.036]], 10); sk.put(dark, new THREE.SphereGeometry(0.013, 14, 10).translate(-0.066, 0.07, -0.038))
      grip(poly, -0.005, 0.03, 0.115, 0.032, 0.28); k.slab(olive, [[-0.06, 0.092], [-0.3, 0.092], [-0.32, 0.08], [-0.33, -0.05], [-0.29, -0.056], [-0.26, 0.0], [-0.08, 0.036]], 0.036, 0, 0.007, false, [[-0.11, 0.07], [-0.24, 0.072], [-0.268, 0.05], [-0.25, 0.028], [-0.12, 0.052]]); k.slab(poly, [[-0.12, 0.092], [-0.13, 0.112], [-0.27, 0.112], [-0.28, 0.092]], 0.034, 0, 0.006); k.slab(rubberOf(THREE), [[-0.318, 0.088], [-0.346, 0.08], [-0.352, -0.06], [-0.324, -0.058]], 0.044, 0, 0.006)
      rail(-0.05, 0.36, 0.104); optic(-0.06, 0.24, 0.16, 0.0205, 0.036); k.disc(dark, 0.016, 0.068, 0, 0.16, 0.08, 20); k.put(dark, new THREE.CylinderGeometry(0.016, 0.016, 0.034, 20).translate(0, 0.194, 0.08)); k.put(red as unknown as T.Material, new THREE.CylinderGeometry(0.0163, 0.0163, 0.004, 20).translate(0, 0.203, 0.08)); for (const z of [0.0, 0.17]) { k.box(dark, 0.028, 0.032, 0.024, 0, 0.126, z); k.rod(dark, 0.024, z - 0.012, z + 0.012, 0.16, 0, 22) }
      k.box(dark, 0.04, 0.018, 0.04, 0, 0.024, 0.47); for (const s of [-1, 1]) { k.tube(dark, 0.0085, [[s * 0.017, 0.018, 0.47], [s * 0.02, 0.01, 0.7]], 12); k.tube(steel, 0.006, [[s * 0.02, 0.01, 0.69], [s * 0.022, 0.006, 0.79]], 12); k.box(rubberOf(THREE), 0.02, 0.014, 0.03, s * 0.022, 0.005, 0.795) }
      guard(0.05, 0.012, 0.024); trig(0.044, 0.01); screw(0.14, 0.05, 0.0252); screw(-0.03, 0.05, 0.0252)
    } else {
      // Scharfschützengewehr: Schaft mit Daumenloch, kannelierter Lauf, großes Zielfernrohr, Zweibein
      k.slab(sand, [[-0.02, 0.066], [0.42, 0.06], [0.44, 0.05], [0.43, 0.026], [0.2, 0.014], [0.09, 0.012], [0.03, 0.01], [0.012, -0.05], [0.0, -0.092], [-0.045, -0.09], [-0.05, -0.05], [-0.085, -0.018], [-0.2, -0.05], [-0.31, -0.062], [-0.322, 0.05], [-0.29, 0.064], [-0.12, 0.06], [-0.08, 0.05]], 0.044, 0, 0.009, false, [[-0.045, 0.034], [-0.075, 0.03], [-0.07, 0.008], [-0.045, -0.008], [-0.032, 0.012]])
      k.slab(sand, [[-0.11, 0.066], [-0.12, 0.09], [-0.28, 0.09], [-0.29, 0.066]], 0.032, 0, 0.008); k.slab(rubberOf(THREE), [[-0.32, 0.056], [-0.34, 0.05], [-0.345, -0.066], [-0.32, -0.068]], 0.044, 0, 0.005); for (const z of [0.24, 0.29, 0.34, 0.39]) for (const s of [-1, 1]) k.box(hole, 0.002, 0.01, 0.03, s * 0.0222, 0.04, z)
      k.slab(dark, [[-0.07, 0.064], [-0.06, 0.09], [0.17, 0.092], [0.18, 0.084], [0.18, 0.064]], 0.034, 0, 0.005); k.box(hole, 0.002, 0.014, 0.07, -0.0171, 0.08, 0.075); k.rod(dark, 0.0135, 0.17, 0.4, 0.077, 0, 20, 0.0115); k.rod(dark, 0.0113, 0.4, 0.88, 0.077, 0, 20, 0.0098); for (let i = 0; i < 6; i++) { const a = i * 1.047; k.box(hole, 0.0034, 0.0034, 0.38, Math.cos(a) * 0.0105, 0.077 + Math.sin(a) * 0.0105, 0.63) }
      k.rod(steel, 0.0175, 0.87, 0.945, 0.077, 0, 20); for (let i = 0; i < 3; i++) k.box(hole, 0.0365, 0.011, 0.009, 0, 0.077, 0.888 + i * 0.02); bore(0.9455, 0.077, 0.007)
      mk.slab(dark, [[0.09, 0.014], [0.15, 0.014], [0.154, -0.045], [0.1, -0.05]], 0.026, 0, 0.004); sk.tube(steel, 0.0048, [[-0.012, 0.082, -0.02], [-0.045, 0.074, -0.026]], 10); sk.put(dark, new THREE.SphereGeometry(0.0105, 14, 10).translate(-0.054, 0.071, -0.028))
      rail(-0.05, 0.17, 0.096); optic(-0.04, 0.19, 0.143, 0.0165, 0.0275); k.disc(dark, 0.0125, 0.052, 0, 0.143, 0.075, 18); k.put(dark, new THREE.CylinderGeometry(0.0125, 0.0125, 0.026, 18).translate(0, 0.17, 0.075)); for (const z of [0.0, 0.135]) { k.box(dark, 0.024, 0.026, 0.02, 0, 0.114, z); k.rod(dark, 0.0195, z - 0.01, z + 0.01, 0.143, 0, 22) }
      k.box(dark, 0.034, 0.014, 0.03, 0, 0.018, 0.4); for (const s of [-1, 1]) { k.tube(dark, 0.0062, [[s * 0.014, 0.014, 0.4], [s * 0.017, 0.006, 0.6]], 10); k.tube(steel, 0.0044, [[s * 0.017, 0.006, 0.59], [s * 0.0185, 0.002, 0.68]], 10); k.box(rubberOf(THREE), 0.014, 0.01, 0.02, s * 0.0185, 0.001, 0.685) }
      guard(0.052, -0.006, 0.024); trig(0.046, -0.008); screw(0.14, 0.036, 0.0222); screw(-0.02, 0.03, 0.0222)
    }
    const [py, pz] = INFO[kind].pivot, own = (q: typeof k) => (moving ? [...q.flush(tmp).values()] : []), mag = own(mk), slide = own(sk); for (const m of mag) m.geometry.translate(0, -py, -pz)
    parts = { body: [...k.flush(tmp).values()], mag, slide }; cache.set(key, parts)
  }
  const fill = (to: T.Group, l: T.Mesh[]) => { for (const p of l) { const m = new THREE.Mesh(p.geometry, p.material); m.castShadow = true; to.add(m) } }
  fill(g, parts.body)
  if (moving) { const mag = new THREE.Group(), slide = new THREE.Group(); fill(mag, parts.mag); fill(slide, parts.slide); g.add(mag, slide); g.userData.mag = mag; g.userData.slide = slide }
  g.userData.info = { kind, ...INFO[kind] } satisfies GunInfo
  if (moving) moveGun(g, reloadPose(kind, null))
  return g
}
/** Magazin und Verschluss an ihre Stelle setzen */
export function moveGun(g: T.Group, q: ReloadPose): void {
  const mag = g.userData.mag as T.Group | undefined, slide = g.userData.slide as T.Group | undefined, i = g.userData.info as GunInfo; if (!mag || !slide) return
  const [py, pz] = i.pivot; mag.position.set(q.mx, py + q.my, pz + q.mz); mag.rotation.set(q.mr, 0, q.spin); slide.position.z = -i.travel * q.slide
  mag.visible = q.mag && (i.kind !== 'shotgun' || q.my < -0.001) // die Patrone der Schrotflinte sieht man nur beim Laden
}

/** Mündungsfeuer am Lauf (kurz sichtbar) */
const flashMat = new WeakMap<THREE, T.MeshBasicMaterial>()
function flashOf(THREE: THREE, gun: T.Group): T.Group {
  let f = gun.userData.flash as T.Group | undefined; if (f) return f
  let mt = flashMat.get(THREE)
  if (!mt) {
    const c = document.createElement('canvas'); c.width = c.height = 64; const x = c.getContext('2d')
    if (x) { const gr = x.createRadialGradient(32, 32, 0, 32, 32, 32); gr.addColorStop(0, '#ffffff'); gr.addColorStop(0.25, '#fff0b0'); gr.addColorStop(0.55, 'rgba(255,150,30,.65)'); gr.addColorStop(1, 'rgba(255,90,0,0)'); x.fillStyle = gr; x.beginPath(); for (let i = 0; i < 14; i++) { const a = (i / 14) * 6.283, r = i % 2 ? 13 : 32; x.lineTo(32 + Math.cos(a) * r, 32 + Math.sin(a) * r) } x.fill() }
    mt = new THREE.MeshBasicMaterial({ map: new THREE.CanvasTexture(c), transparent: true, blending: THREE.AdditiveBlending, depthWrite: false, side: THREE.DoubleSide, toneMapped: false }); flashMat.set(THREE, mt)
  }
  f = new THREE.Group(); const [z, y] = (gun.userData.info as GunInfo).muz
  const star = new THREE.Mesh(new THREE.PlaneGeometry(0.34, 0.34), mt); f.add(star)
  for (const r of [0, Math.PI / 2]) { const j = new THREE.Mesh(new THREE.PlaneGeometry(0.5, 0.2), mt); j.rotation.set(0, -Math.PI / 2, 0); j.rotateX(r); j.position.z = 0.16; f.add(j) }
  f.position.set(0, y, z + 0.03); f.visible = false; gun.add(f); gun.userData.flash = f; return f
}

/** Waffe an die Figur hängen bzw. wegnehmen (null) */
export function holdGun(THREE: THREE, m: T.Group, kind: GunKind | null): void {
  const old = m.userData.gunMesh as T.Group | undefined
  if ((old?.userData.info as GunInfo | undefined)?.kind === kind) return
  old?.parent?.remove(old); m.userData.gunMesh = undefined; m.userData.gunned = !!kind
  if (!kind) return
  const g = makeGunModel(THREE, kind, true); ((m.children[0] as T.Group | undefined) ?? m).add(g); m.userData.gunMesh = g; m.userData.gunThree = THREE
}
/** Schuss zeigen: Rückstoß und Mündungsfeuer */
export function kickGun(m: T.Group, now: number): void { const g = m.userData.gunMesh as T.Group | undefined; if (!g) return; m.userData.kickAt = now; const f = flashOf(m.userData.gunThree as THREE, g); f.visible = true; f.rotation.z = (now * 7.13) % 6.28; f.scale.setScalar(0.75 + ((now * 0.37) % 1) * 0.6) }
/** Mündung in Weltkoordinaten (nach dem Setzen der Haltung) */
export function muzzleOf(m: T.Group, out: T.Vector3): T.Vector3 | null { const g = m.userData.gunMesh as T.Group | undefined; if (!g) return null; const i = g.userData.info as GunInfo; g.updateWorldMatrix(true, false); return out.set(0, i.muz[1], i.muz[0]).applyMatrix4(g.matrixWorld) }
export function portOf(m: T.Group, out: T.Vector3): T.Vector3 | null { const g = m.userData.gunMesh as T.Group | undefined; if (!g) return null; const i = g.userData.info as GunInfo; g.updateWorldMatrix(true, false); return out.set(-0.03, i.port[1], i.port[0]).applyMatrix4(g.matrixWorld) }

const UP0 = 0.29, FORE0 = 0.3
interface Tmp { a: T.Vector3; b: T.Vector3; c: T.Vector3; d: T.Vector3; e: T.Vector3; m1: T.Matrix4; m2: T.Matrix4; q: T.Quaternion; eu: T.Euler }
let tmp: Tmp | null = null
/** Hilfsgrößen aus den Klassen eines vorhandenen Objekts (three wird nur bei Bedarf geladen) */
const tools = (o: T.Object3D): Tmp => {
  if (tmp) return tmp
  const V = o.position.constructor as new () => T.Vector3, M4 = o.matrix.constructor as new () => T.Matrix4, Q = o.quaternion.constructor as new () => T.Quaternion, E = o.rotation.constructor as new (x: number, y: number, z: number, k: string) => T.Euler
  return (tmp = { a: new V(), b: new V(), c: new V(), d: new V(), e: new V(), m1: new M4(), m2: new M4(), q: new Q(), eu: new E(0, 0, 0, 'YXZ') })
}
/** Hand eines Arms an den Punkt `t` (Körper-Koordinaten) führen; der Ellbogen zeigt nach unten-außen */
export function reach(arm: T.Object3D, elbow: T.Object3D | undefined, t: T.Vector3, side: number): void {
  const k = tools(arm), dir = k.a.copy(t).sub(arm.position); let d = dir.length() || 1e-6; dir.divideScalar(d)
  if (!elbow) { arm.quaternion.setFromUnitVectors(k.b.set(0, -1, 0), dir); return }
  const UP = (arm.userData.up as number | undefined) ?? UP0, FORE = (arm.userData.fore as number | undefined) ?? FORE0; d = Math.min(UP + FORE - 0.002, Math.max(0.12, d))
  const bend = Math.PI - Math.acos(Math.max(-1, Math.min(1, (UP * UP + FORE * FORE - d * d) / (2 * UP * FORE))))
  elbow.rotation.set(-bend, 0, 0)
  // lokale Achsen: Richtung Schulter→Hand, Ellbogenseite, Normale
  const l1 = k.b.set(0, -UP - FORE * Math.cos(bend), FORE * Math.sin(bend)).normalize(), l2 = k.c.set(0, -1, 0).addScaledVector(l1, l1.y).normalize()
  if (l2.lengthSq() < 0.5) l2.set(0, 0, -1)
  k.m1.makeBasis(l1, l2, k.d.crossVectors(l1, l2))
  const w2 = k.e.set(side * 0.55, -1, -0.15); w2.addScaledVector(dir, -w2.dot(dir)).normalize()
  k.m2.makeBasis(dir, w2, k.d.crossVectors(dir, w2)); k.m2.multiply(k.m1.transpose()); arm.quaternion.setFromRotationMatrix(k.m2)
}

/** Jemanden auf den Armen tragen: beide Unterarme waagerecht nach vorn, die Waffe ist so lange weg */
export function tragArme(m: T.Group): void {
  const u = m.userData as Record<string, unknown>, armR = u.armR as T.Group | undefined, armL = u.armL as T.Group | undefined; if (!armR || !armL) return
  const e = tools(armR).e, gun = u.gunMesh as T.Group | undefined; if (gun) gun.visible = false
  reach(armR, u.elbowR as T.Group | undefined, e.set(-0.24, 1.02, 0.44).clone(), -1); reach(armL, u.elbowL as T.Group | undefined, e.set(0.24, 1.02, 0.44).clone(), 1); u.ik = true; u.trag = true
}

/** Waffe anlegen: nach `poseWalker` aufrufen. `userData.aim` (0 = locker gesenkt, 1 = im Anschlag, ohne Angabe 1), `userData.aimP` = Neigung nach oben, `userData.load` = Nachladen 0–1. */
export function armUp(m: T.Group): void {
  const u = m.userData as Record<string, unknown>, armR = u.armR as T.Group | undefined, armL = u.armL as T.Group | undefined
  if (u.trag) { u.trag = false; if (u.gunMesh) (u.gunMesh as T.Group).visible = true }
  if (!u.gunned || !u.gunMesh || !armR || !armL) {
    if (u.ik) { u.ik = false; armR?.rotation.set(armR.rotation.x, 0, -0.07); armL?.rotation.set(armL.rotation.x, 0, 0.07) }
    return
  }
  const tmp = tools(armR)
  u.ik = true
  const gun = u.gunMesh as T.Group, info = gun.userData.info as GunInfo, two = GUNS[info.kind].two, now = performance.now()
  const load = u.load as number | null | undefined, rl = load != null && load > 0 && load < 1 ? reloadPose(info.kind, load) : null, env = rl ? Math.min(1, load! / 0.12, (1 - load!) / 0.12) : 0
  const aim = Math.max(0, Math.min(1, (u.aim as number | undefined) ?? 1)), s = Math.max(aim * aim * (3 - 2 * aim), 0.6 * env), age = (now - ((u.kickAt as number | undefined) ?? -1e9)) / 1000
  const kick = age < 0.35 ? Math.exp(-age * 13) * GUNS[info.kind].kick : 0, pitch = ((u.aimP as number | undefined) ?? 0) * s
  const fl = gun.userData.flash as T.Group | undefined; if (fl && age > 0.045) fl.visible = false
  const mix = (a: number, b: number) => a + (b - a) * s
  if (rl || u.reloading) { moveGun(gun, rl ?? reloadPose(info.kind, null)); u.reloading = !!rl }
  // Griffpunkt und Richtung im Körper-System: im Anschlag vor dem Auge bzw. an der Schulter, sonst locker vor dem Bauch
  const big = info.kind === 'rocket' ? s * 0.1 : 0 // Raketenwerfer liegt höher auf der Schulter
  const gx = mix(two ? -0.13 : -0.2, two ? -0.135 : -0.045) - big * 0.45, gy = big * 0.85 + mix(two ? 1.07 : 0.98, two ? 1.36 : 1.44) + pitch * (two ? 0.18 : 0.36) - env * 0.06, gz = mix(two ? 0.22 : 0.27, two ? 0.19 : 0.47) - kick * 0.065 + env * 0.06
  gun.position.set(gx, gy, gz)
  gun.quaternion.setFromEuler(tmp.eu.set(-(mix(two ? -0.62 : -0.85, 0) + pitch + kick * (two ? 0.1 : 0.32)), mix(two ? 0.65 : 0, two ? 0.05 : 0), 0))
  if (rl) { gun.position.add(tmp.d.set(rl.dx, rl.dy, rl.dz).applyQuaternion(gun.quaternion)); gun.quaternion.multiply(tmp.q.setFromEuler(tmp.eu.set(-rl.rx, rl.ry, rl.rz))) }
  const el = u.elbowR as T.Group | undefined, ell = u.elbowL as T.Group | undefined
  reach(armR, el, tmp.e.set(0, -0.012, -0.01).applyQuaternion(gun.quaternion).add(gun.position).clone(), -1)
  if (two || s > 0.25 || rl) {
    // linke Hand: Vorderschaft bzw. stützt den Griff; beim Nachladen folgt sie dem Ablauf aus reload.ts
    const h0 = tmp.e.set(two ? 0 : 0.028, info.fore[1] - (two ? 0.02 : 0.012), info.fore[0] + (two ? 0 : 0.012)); if (rl) h0.lerp(tmp.d.set(rl.hx, rl.hy, rl.hz), rl.hand); const h = h0.applyQuaternion(gun.quaternion).add(gun.position).clone()
    if (!rl && !two) h.lerp(tmp.d.set(0.24, 0.92, 0.06), 1 - Math.min(1, (s - 0.25) / 0.6))
    reach(armL, ell, h, 1)
    if (u.neu) finger(m, 'L', two ? 0.62 : 0.75)
  } else if (!u.neu) armL.rotation.set(armL.rotation.x, 0, 0.07)
  if (u.neu) finger(m, 'R', 0.72)
}

/** Nahkampf: 0 linke Gerade, 1 rechte Gerade, 2 Aufwärtshaken, 3 Tritt, 4 Schlagstock von oben. `p` läuft von 0 bis 1. */
export const STRIKE_MS = 430
export function strike(m: T.Group, p: number, kind: number): void {
  const u = m.userData as Record<string, T.Group | undefined>, inner = m.children[0] as T.Group, { armL, armR, elbowL, elbowR, legL, legR, kneeL, kneeR } = u
  if (!armL || !armR || !legL || !legR) return
  const t = tools(armR), ease = (a: number, b: number) => { const q = Math.max(0, Math.min(1, (p - a) / (b - a))); return q * q * (3 - 2 * q) }
  // Ausholen – schnell zustoßen – zurück in die Deckung
  const wind = ease(0, 0.2) * (1 - ease(0.2, 0.34)), hit = ease(0.2, 0.38) * (1 - ease(0.52, 1)), fade = ease(0, 0.12) * (1 - ease(0.82, 1))
  const hand = (side: 1 | -1, x: number, y: number, z: number) => { const a = side > 0 ? armL : armR, e = side > 0 ? elbowL : elbowR; const rest = t.e.set(side * 0.24, 0.9, 0.08), g = t.d.set(side * 0.11, 1.4, 0.24).clone(); const v = rest.clone().lerp(g, fade); v.x += (x - g.x) * fade; v.y += (y - g.y) * fade; v.z += (z - g.z) * fade; reach(a, e, v, side) }
  const S = kind === 0 ? 1 : -1 // +1 links, −1 rechts
  if (kind === 3) {
    legR.rotation.x = 0.35 * wind - 1.5 * hit; if (kneeR) kneeR.rotation.x = 1.5 * wind + 0.12 * hit; legL.rotation.x = 0.12 * hit; if (kneeL) kneeL.rotation.x = 0.18 * hit
    inner.rotation.x = -0.32 * hit; inner.rotation.y = 0.25 * hit; hand(1, 0.16, 1.32, 0.24); hand(-1, -0.2, 1.2, 0.1)
  } else if (kind === 4) {
    inner.rotation.y = -0.45 * wind + 0.4 * hit; inner.rotation.x = 0.18 * hit
    hand(1, 0.16, 1.3, 0.24); hand(-1, -0.2 + 0.18 * hit, 1.4 + 0.42 * wind - 0.28 * hit, 0.24 - 0.2 * wind + 0.3 * hit); if (elbowR && hit > wind) elbowR.rotation.x *= 0.6
    legL.rotation.x = -0.4 * hit; legR.rotation.x = 0.32 * hit
  } else {
    const up = kind === 2
    inner.rotation.y = S * (0.28 * wind - 0.62 * hit); inner.rotation.x = 0.1 * hit
    hand(S as 1 | -1, S * (0.13 - 0.13 * hit), up ? 1.2 - 0.25 * wind + 0.42 * hit : 1.4 + 0.05 * hit, 0.24 - 0.14 * wind + (up ? 0.22 : 0.4) * hit); hand(-S as 1 | -1, -S * 0.09, 1.42, 0.2)
    legL.rotation.x = -0.42 * hit; if (kneeL) kneeL.rotation.x = 0.35 * hit; legR.rotation.x = 0.34 * hit
  }
  inner.position.z = 0.2 * hit * (kind === 3 ? 0.4 : 1)
  u.striking = inner
}
/** Haltung nach dem Schlag aufräumen */
export function strikeEnd(m: T.Group): void {
  const u = m.userData as Record<string, T.Group | undefined>; if (!u.striking) return
  u.striking = undefined; (m.children[0] as T.Group).position.z = 0
  if (u.armL) u.armL.rotation.set(u.armL.rotation.x, 0, 0.07); if (u.armR) u.armR.rotation.set(u.armR.rotation.x, 0, -0.07)
}
