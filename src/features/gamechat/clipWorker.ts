import { kuerze, schreibMp4, type Probe } from './clipMp4'
/** Aufnahme im Hintergrund: bekommt fertige Bilder und Töne, packt sie ein und behält nur die letzte Minute. Das Spiel selbst merkt davon fast nichts. */
export type ClipAuftrag = { a: 'start'; w: number; h: number; rate: number } | { a: 'bild'; f: VideoFrame | ImageBitmap; t: number; text: string } | { a: 'ton'; port: MessagePort; rate: number } | { a: 'hol' }
const W = self as unknown as { onmessage: ((e: { data: ClipAuftrag }) => void) | null; postMessage: (m: unknown, t?: Transferable[]) => void }
const LANG = 60_000_000, jetzt = () => (performance.timeOrigin + performance.now()) * 1000
let enc: VideoEncoder | null = null, B = 1280, H = 720, codec = '', info: Uint8Array | null = null, lw: OffscreenCanvas, g: OffscreenCanvasRenderingContext2D, letzterKey = -1e12; const bilder: Probe[] = []
let aenc: AudioEncoder | null = null, aCodec = '', aInfo: Uint8Array | null = null, aRate = 48000, aT = 0; const toene: Probe[] = []
const bytes = (d: AllowSharedBufferSource): Uint8Array => (ArrayBuffer.isView(d) ? new Uint8Array(d.buffer as ArrayBuffer, d.byteOffset, d.byteLength).slice() : new Uint8Array(d as ArrayBuffer).slice())
async function start(w: number, h: number, rate: number): Promise<void> {
  B = w; H = h; if (typeof VideoEncoder === 'undefined' || typeof OffscreenCanvas === 'undefined') { W.postMessage({ geht: false }); return }
  lw = new OffscreenCanvas(w, h); g = lw.getContext('2d', { alpha: false, desynchronized: true })!
  for (const c of ['avc1.4d0028', 'avc1.42e028', 'avc1.42001f', 'vp09.00.31.08']) for (const hw of c.startsWith('avc') ? (['prefer-hardware', 'no-preference'] as const) : (['no-preference'] as const)) {
    const cfg: VideoEncoderConfig = { codec: c, width: w, height: h, bitrate: rate, framerate: 30, latencyMode: 'realtime', hardwareAcceleration: hw, ...(c.startsWith('avc') ? { avc: { format: 'avc' as const } } : {}) }
    try {
      if (!(await VideoEncoder.isConfigSupported(cfg)).supported) continue
      enc = new VideoEncoder({ output: (k, m) => { const q = m?.decoderConfig?.description; if (q) info = bytes(q); const d = new Uint8Array(k.byteLength); k.copyTo(d); bilder.push({ d, t: k.timestamp, key: k.type === 'key' }); if (k.type === 'key') { kuerze(bilder, LANG); while (toene.length && toene[0].t < bilder[0].t) toene.shift() } }, error: () => { enc = null; W.postMessage({ geht: false }) } }); enc.configure(cfg); codec = c; W.postMessage({ geht: true }); return
    } catch { /* nächste Art */ }
  } W.postMessage({ geht: false })
}
function bild(f: VideoFrame | ImageBitmap, t: number, text: string): void {
  if (enc && enc.encodeQueueSize < 3) {
    const fw = 'displayWidth' in f ? f.displayWidth : f.width, fh = 'displayHeight' in f ? f.displayHeight : f.height, k = Math.min(B / fw, H / fh), w = fw * k, h = fh * k; if (w < B - 1 || h < H - 1) { g.fillStyle = '#000'; g.fillRect(0, 0, B, H) } g.drawImage(f, (B - w) / 2, (H - h) / 2, w, h)
    g.font = '600 16px system-ui, sans-serif'; g.fillStyle = 'rgba(0,0,0,.55)'; g.fillRect(0, H - 26, g.measureText(text).width + 16, 26); g.fillStyle = '#fff'; g.fillText(text, 8, H - 8)
    const q = new VideoFrame(lw, { timestamp: t }), key = t - letzterKey > 2_000_000; if (key) letzterKey = t; enc.encode(q, { keyFrame: key }); q.close()
  } f.close(); W.postMessage({ frei: 1 })
}
async function ton(port: MessagePort, rate: number): Promise<void> {
  if (typeof AudioEncoder === 'undefined') return; aRate = rate
  for (const c of ['mp4a.40.2', 'opus']) { const cfg: AudioEncoderConfig = { codec: c, sampleRate: rate, numberOfChannels: 1, bitrate: 96000 }; try { if (!(await AudioEncoder.isConfigSupported(cfg)).supported) continue; aenc = new AudioEncoder({ output: (k, m) => { const q = m?.decoderConfig?.description; if (q) aInfo = bytes(q); const d = new Uint8Array(k.byteLength); k.copyTo(d); toene.push({ d, t: k.timestamp, key: true }) }, error: () => { aenc = null } }); aenc.configure(cfg); aCodec = c; break } catch { /* nächste Art */ } }
  // Die Zeit läuft mit den Tönen mit; war der Ton angehalten, springt sie nach
  port.onmessage = (e: MessageEvent<Float32Array<ArrayBuffer>>) => { if (!aenc || !bilder.length) return; const d = e.data, da = jetzt() - (d.length / aRate) * 1e6; if (Math.abs(da - aT) > 250_000) aT = da; const a = new AudioData({ format: 'f32-planar', sampleRate: aRate, numberOfFrames: d.length, numberOfChannels: 1, timestamp: Math.round(aT), data: d }); aT += (d.length / aRate) * 1e6; aenc.encode(a); a.close() }
}
W.onmessage = ({ data: m }) => {
  if (m.a === 'start') void start(m.w, m.h, m.rate); else if (m.a === 'bild') bild(m.f, m.t, m.text); else if (m.a === 'ton') void ton(m.port, m.rate)
  else { kuerze(bilder, LANG); const sek = bilder.length ? (bilder[bilder.length - 1].t - bilder[0].t) / 1e6 : 0; if (sek < 2) { W.postMessage({ clip: null }); return } const t0 = bilder[0].t, t1 = bilder[bilder.length - 1].t, d = schreibMp4({ codec, w: B, h: H, info, proben: bilder }, aenc && toene.some((q) => q.t >= t0 && q.t < t1) ? { codec: aCodec, rate: aRate, kan: 1, info: aInfo, proben: toene.filter((q) => q.t >= t0 && q.t < t1) } : null); W.postMessage({ clip: d, sek }, [d.buffer as ArrayBuffer]) }
}
