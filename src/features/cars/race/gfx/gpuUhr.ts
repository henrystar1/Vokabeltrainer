/** Misst, wie lange Grafikkarte und Prozessor für ein Bild brauchen (für die Zeile unten im Clip). Die Grafikzeit gibt es nur, wo der Browser sie verrät (Chrome und Edge am PC). */
export interface GpuUhr { an: () => void; aus: () => void; gpu: number; cpu: number; bild: (ms: number) => void }
export function makeGpuUhr(gl: WebGL2RenderingContext): GpuUhr {
  const x = gl.getExtension('EXT_disjoint_timer_query_webgl2') as { TIME_ELAPSED_EXT: number; GPU_DISJOINT_EXT: number } | null; let q: WebGLQuery | null = null, laeuft = false, n = 0
  const u: GpuUhr = {
    gpu: 0, cpu: 0, bild(ms) { u.cpu += (ms - u.cpu) * 0.05 },
    an() { if (!x) return; if (q && !laeuft) { if (!gl.getQueryParameter(q, gl.QUERY_RESULT_AVAILABLE)) return; if (!gl.getParameter(x.GPU_DISJOINT_EXT)) { const ms = Number(gl.getQueryParameter(q, gl.QUERY_RESULT)) / 1e6; if (ms > 0 && ms < 500) u.gpu = u.gpu ? u.gpu + (ms - u.gpu) * 0.25 : ms } gl.deleteQuery(q); q = null } if (!q && ++n % 11 === 0) { q = gl.createQuery(); if (q) { gl.beginQuery(x.TIME_ELAPSED_EXT, q); laeuft = true } } },
    aus() { if (x && laeuft) { gl.endQuery(x.TIME_ELAPSED_EXT); laeuft = false } },
  }; return u
}
