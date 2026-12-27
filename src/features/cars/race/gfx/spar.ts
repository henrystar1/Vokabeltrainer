import type * as T from 'three'
type THREE = typeof T
/** Sparlicht für die Grafikstufe „Flüssig“: Die Standard-Materialien rechnen nur noch Farbe mal Licht (kein Glanz, keine Spiegelung, keine Oberflächenstruktur).
 *  Umgestellt werden die Shader-Bausteine; danach müssen alle Materialien neu übersetzt werden (`needsUpdate`). */
let alt: { pars: string; frag: string; common: string } | null = null
export function sparLicht(THREE: THREE, an: boolean): void {
  const C = THREE.ShaderChunk as unknown as Record<string, string>
  alt ??= { pars: C.lights_physical_pars_fragment, frag: C.lights_physical_fragment, common: C.common }
  C.lights_physical_pars_fragment = an ? sparPars(alt.pars) : alt.pars
  // Metall lebt sonst nur von Spiegelungen und wäre schwarz
  C.lights_physical_fragment = an ? alt.frag.replace('( 1.0 - metalnessFactor )', '( 1.0 - metalnessFactor * 0.35 )') : alt.frag
  C.common = an ? `#define VT_SPAR\n${alt.common}` : alt.common
}
export const sparPars = (s: string): string => s.replace(/reflectedLight\.directSpecular \+= irradiance \* BRDF_GGX\([^;]*;/, '').replace(/#define RE_IndirectSpecular\s+RE_IndirectSpecular_Physical/, '')
