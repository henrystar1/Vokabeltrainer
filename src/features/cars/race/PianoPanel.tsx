import { useEffect, useRef, useState } from 'react'

/** Flügel spielen: zwei Oktaven zum Antippen/Klicken, am Computer auch mit der Tastatur (A S D F G H J K = weiße, W E T Y U = schwarze Tasten der unteren Oktave). */
const WHITE = ['C', 'D', 'E', 'F', 'G', 'A', 'B']
const SEMI: Record<string, number> = { C: 0, D: 2, E: 4, F: 5, G: 7, A: 9, B: 11 }
interface Key { id: string; midi: number; black: boolean; pos: number; label?: string }
const KEYS: Key[] = []
for (let o = 0; o < 2; o++) WHITE.forEach((n, i) => {
  KEYS.push({ id: `${n}${o}`, midi: 60 + o * 12 + SEMI[n], black: false, pos: o * 7 + i })
  if (n !== 'E' && n !== 'B') KEYS.push({ id: `${n}#${o}`, midi: 60 + o * 12 + SEMI[n] + 1, black: true, pos: o * 7 + i + 0.65 })
})
const KB: Record<string, string> = { a: 'C0', w: 'C#0', s: 'D0', e: 'D#0', d: 'E0', f: 'F0', t: 'F#0', g: 'G0', y: 'G#0', h: 'A0', u: 'A#0', j: 'B0', k: 'C1' }
const freq = (m: number) => 440 * Math.pow(2, (m - 69) / 12)

export default function PianoPanel({ onClose }: { onClose: () => void }) {
  const ctxRef = useRef<AudioContext | null>(null)
  const [down, setDown] = useState<Set<string>>(new Set())
  const play = (k: Key) => {
    try {
      const ctx = ctxRef.current ?? (ctxRef.current = new (window.AudioContext || (window as unknown as { webkitAudioContext: typeof AudioContext }).webkitAudioContext)())
      if (ctx.state === 'suspended') void ctx.resume()
      const t = ctx.currentTime, g = ctx.createGain()
      g.gain.setValueAtTime(0.0001, t); g.gain.exponentialRampToValueAtTime(0.35, t + 0.01); g.gain.exponentialRampToValueAtTime(0.0001, t + 1.6)
      g.connect(ctx.destination)
      for (const [type, mul, vol] of [['triangle', 1, 1], ['sine', 2, 0.35], ['sine', 0.5, 0.25]] as const) {
        const o = ctx.createOscillator(), og = ctx.createGain(); o.type = type; o.frequency.value = freq(k.midi) * mul; og.gain.value = vol
        o.connect(og); og.connect(g); o.start(t); o.stop(t + 1.7)
      }
    } catch { /* kein Audio verfügbar */ }
    setDown((s) => new Set(s).add(k.id)); window.setTimeout(() => setDown((s) => { const n = new Set(s); n.delete(k.id); return n }), 180)
  }
  const playRef = useRef(play); playRef.current = play
  useEffect(() => {
    const kd = (e: KeyboardEvent) => {
      if (e.repeat) return
      if (e.key === 'Escape' || e.key === 'g' || e.key === 'G') { e.stopPropagation(); e.preventDefault(); onClose(); return }
      const id = KB[e.key.toLowerCase()]
      e.stopPropagation(); e.preventDefault()
      const k = id ? KEYS.find((q) => q.id === id) : undefined
      if (k) playRef.current(k)
    }
    const ku = (e: KeyboardEvent) => { e.stopPropagation() }
    document.addEventListener('keydown', kd, true); document.addEventListener('keyup', ku, true)
    return () => { document.removeEventListener('keydown', kd, true); document.removeEventListener('keyup', ku, true); void ctxRef.current?.close().catch(() => undefined) }
  }, [onClose])
  const W = 100 / 14
  return (
    <div className="absolute inset-x-0 bottom-0 z-30 rounded-t-2xl border-t border-white/20 bg-slate-950/95 p-3 text-white" role="dialog" aria-label="Flügel">
      <div className="mb-2 flex items-center justify-between"><b>🎹 Flügel – tippe die Tasten (oder A S D F G H J K)</b><button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/15 px-4 text-sm font-bold">Fertig</button></div>
      <div className="relative mx-auto h-36 w-full max-w-2xl select-none touch-none">
        {KEYS.filter((k) => !k.black).map((k) => <button key={k.id} type="button" aria-label={`Taste ${k.id}`} onPointerDown={(e) => { e.preventDefault(); play(k) }} style={{ left: `${k.pos * W}%`, width: `${W}%` }} className={`absolute top-0 h-full rounded-b-md border border-slate-400 ${down.has(k.id) ? 'bg-amber-200' : 'bg-white'}`} />)}
        {KEYS.filter((k) => k.black).map((k) => <button key={k.id} type="button" aria-label={`Taste ${k.id}`} onPointerDown={(e) => { e.preventDefault(); play(k) }} style={{ left: `${k.pos * W}%`, width: `${W * 0.6}%` }} className={`absolute top-0 z-10 h-[62%] rounded-b-md border border-black ${down.has(k.id) ? 'bg-amber-500' : 'bg-slate-900'}`} />)}
      </div>
    </div>
  )
}
