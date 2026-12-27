import { describe, expect, it, vi } from 'vitest'
import * as THREE from 'three'
import { Vorrat, tafelMass } from './gfx/speicher'
import { sparLicht, sparPars } from './gfx/spar'
import { Stages } from './gfx/stages'
import { AutoQuality, QUALITY } from './gfx/quality'
import { armHaltung, haelt } from './rovMesh'
describe('Update 223: iPad', () => {
  it('Vorrat gibt das am längsten nicht Gesehene frei und behält das Sichtbare', () => {
    const v = new Vorrat<object>(100, 5), k = [0, 1, 2, 3].map(() => ({})), frei: number[] = []
    k.forEach((q, i) => v.sieh(q, i, () => ({ bytes: 40, frei: () => frei.push(i) }))); expect(v.bytes).toBe(160)
    v.sieh(k[0], 20, () => ({ bytes: 0, frei: () => undefined })); expect(v.raeum(20)).toBe(2); expect(frei).toEqual([1, 2]); expect(v.bytes).toBe(80); expect(v.raeum(20)).toBe(0)
    expect(v.raeum(20, true)).toBe(2); expect(v.bytes).toBe(0)
  })
  it('unter dem Budget bleibt alles liegen, auch Altes', () => { const v = new Vorrat<object>(100); v.sieh({}, 0, () => ({ bytes: 90, frei: () => undefined })); expect(v.raeum(999)).toBe(0) })
  it('ein gescheiterter Bauauftrag wird später nachgeholt', () => {
    const w = vi.spyOn(console, 'warn').mockImplementation(() => undefined), s = new Stages(); let platz = false, da = false, ruf = 0; s.knapp = () => { ruf++ }
    s.add(() => { if (!platz) throw new Error('kein Speicher'); da = true }); while (!s.done) s.step(1000); expect(s.failed).toBe(1); expect(ruf).toBe(3); expect(da).toBe(false)
    platz = true; expect(s.nachholen()).toBe(true); while (!s.done) s.step(1000); expect(da).toBe(true); expect(s.failed).toBe(0); expect(s.nachholen()).toBe(false); w.mockRestore()
  })
  it('große Tafeln werden geviertelt, kleine bleiben', () => { expect(tafelMass(1024, 256)).toEqual([512, 128]); expect(tafelMass(128, 64)).toEqual([128, 64]) })
  it('Sparlicht ändert die Shader von three und stellt sie zurück', () => {
    const C = THREE.ShaderChunk as unknown as Record<string, string>, a = C.lights_physical_pars_fragment, f = C.lights_physical_fragment, c = C.common
    expect(sparPars(a)).not.toContain('directSpecular += irradiance'); expect(sparPars(a)).not.toMatch(/#define RE_IndirectSpecular\s/)
    sparLicht(THREE, true); expect(C.lights_physical_fragment).not.toBe(f); expect(C.common).toContain('VT_SPAR'); sparLicht(THREE, false); expect([C.lights_physical_pars_fragment, C.lights_physical_fragment, C.common]).toEqual([a, f, c])
  })
  it('die Automatik geht bis „Flüssig“ hinunter', () => { const q = new AutoQuality('hoch', 34), l: string[] = []; for (let i = 0; i < 4000; i++) { const n = q.frame(1 / 20); if (n) l.push(n) } expect(l).toEqual(['mittel', 'niedrig', 'fluessig']); expect(QUALITY.fluessig.shadow).toBe(0) })
})
describe('Tauchroboter', () => {
  it('der Greifarm bewegt sich stetig und endet in Ruhe', () => { let a = armHaltung(0); for (let k = 0.005; k <= 1; k += 0.005) { const b = armHaltung(k); b.forEach((v, i) => expect(Math.abs(v - a[i])).toBeLessThan(0.2)); a = b } expect(armHaltung(1)).toEqual(armHaltung(0)); expect(haelt(0.6)).toBe(true); expect(haelt(0)).toBe(false) })
})
