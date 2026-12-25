import { useEffect, useRef, useState } from 'react'
import type * as T from 'three'
import { COLORS, CUTS, HELMETS, MASKS, START_FIT, type Fit } from './outfit'

type Tab = 'top' | 'pants' | 'shoes' | 'helmet' | 'mask'
const TABS: ReadonlyArray<readonly [Tab, string, string]> = [['top', '👕', 'Oberteil'], ['pants', '👖', 'Hose'], ['shoes', '👟', 'Schuhe'], ['helmet', '🪖', 'Helm'], ['mask', '🎭', 'Maske']]
/** Klamottenladen: links die eigene Figur zum Drehen, rechts Schnitt und Farbe. Änderungen gelten erst nach „Anziehen“. */
export default function ClothesShop({ fit, skin, onWear, onClose }: { fit: Fit | null; /** trägt gerade einen eigenen Skin */ skin: boolean; onWear: (f: Fit | null) => void; onClose: () => void }) {
  const [f, setF] = useState<Fit>(fit ?? START_FIT), [tab, setTab] = useState<Tab>('top'), box = useRef<HTMLCanvasElement>(null), api = useRef<((f: Fit, t: Tab) => void) | null>(null), cur = useRef({ f, tab }); cur.current = { f, tab }
  useEffect(() => {
    let dead = false, stop = () => {}
    void Promise.all([import('three'), import('./humanMesh'), import('./outfitMesh'), import('./walkerMesh')]).then(([THREE, H, O, W]) => {
      const cv = box.current; if (dead || !cv) return
      const gl = new THREE.WebGLRenderer({ canvas: cv, antialias: true, alpha: true }), sc = new THREE.Scene(), cam = new THREE.PerspectiveCamera(30, 1, 0.1, 20); gl.setPixelRatio(Math.min(2, devicePixelRatio)); gl.toneMapping = THREE.ACESFilmicToneMapping
      sc.add(new THREE.HemisphereLight(0xffffff, 0x54607a, 2.2)); const key = new THREE.DirectionalLight(0xfff1dd, 2.6), rim = new THREE.DirectionalLight(0x88b4ff, 2); key.position.set(2, 3, 3); rim.position.set(-2, 2.5, -3); sc.add(key, rim)
      const floor = new THREE.Mesh(new THREE.CylinderGeometry(0.62, 0.68, 0.08, 48), new THREE.MeshStandardMaterial({ color: 0x2b3448, roughness: 0.35, metalness: 0.4 })); floor.position.y = -0.04; sc.add(floor)
      let man: T.Group | null = null, rot = 0.35, drag: number | null = null, raf = 0, y = 0.95, d = 4.4, ty = y, td = d, last = 0
      api.current = (q, t) => { if (man) sc.remove(man); man = H.makeHuman(THREE, { shirt: q.top, pants: q.pants, seed: 4 }); O.dressFit(THREE, man, q); sc.add(man); [ty, td] = t === 'helmet' || t === 'mask' ? [1.62, 1.7] : t === 'top' ? [1.22, 2.7] : t === 'pants' ? [0.55, 2.7] : [0.16, 1.9] }
      api.current(cur.current.f, cur.current.tab); y = ty; d = td
      const loop = (n: number) => { raf = requestAnimationFrame(loop); const dt = Math.min(0.05, (n - last) / 1000); last = n; const r = cv.getBoundingClientRect(), w = Math.round(r.width), h = Math.round(r.height); if (!w || !h) return; if (cv.dataset.s !== `${w}x${h}`) { cv.dataset.s = `${w}x${h}`; gl.setSize(w, h, false); cam.aspect = w / h; cam.updateProjectionMatrix() } if (drag === null) rot += dt * 0.35; y += (ty - y) * Math.min(1, dt * 6); d += (td - d) * Math.min(1, dt * 6); cam.position.set(0, y + d * 0.1, d); cam.lookAt(0, y, 0); if (man) { man.rotation.y = rot; W.poseWalker(man, 0, 0, 0, false) } gl.render(sc, cam) }
      raf = requestAnimationFrame(loop)
      const dn = (e: PointerEvent) => { drag = e.clientX; cv.setPointerCapture(e.pointerId) }, mv = (e: PointerEvent) => { if (drag !== null) { rot += (e.clientX - drag) * 0.012; drag = e.clientX } }, up = () => { drag = null }
      cv.addEventListener('pointerdown', dn); cv.addEventListener('pointermove', mv); cv.addEventListener('pointerup', up); cv.addEventListener('pointercancel', up)
      stop = () => { cancelAnimationFrame(raf); gl.dispose(); gl.forceContextLoss(); api.current = null }
    }).catch(() => undefined)
    return () => { dead = true; stop() }
  }, [])
  useEffect(() => { api.current?.(f, tab) }, [f, tab])
  const list = tab === 'top' ? CUTS : tab === 'helmet' ? HELMETS : tab === 'mask' ? MASKS : null, idx = tab === 'top' ? f.cut : tab === 'helmet' ? f.helmet : f.mask, col = tab === 'helmet' ? f.helmetC : tab === 'mask' ? f.maskC : f[tab], set = (p: Partial<Fit>) => setF({ ...f, ...p }), setCol = (c: string) => set(tab === 'helmet' ? { helmetC: c } : tab === 'mask' ? { maskC: c } : { [tab]: c }), noCol = (tab === 'helmet' || tab === 'mask') && idx === 0
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/70 p-2 sm:p-4" role="dialog" aria-label="Klamottenladen">
      <div className="flex max-h-full w-full max-w-4xl flex-col overflow-hidden rounded-3xl border border-rose-300/40 bg-slate-900 text-white shadow-2xl sm:h-[560px] sm:flex-row">
        <div className="relative h-[34dvh] shrink-0 bg-gradient-to-b from-slate-700 to-slate-950 sm:h-auto sm:w-[42%]"><canvas ref={box} className="absolute inset-0 h-full w-full cursor-grab touch-none" aria-label="Deine Figur, ziehen zum Drehen" /><h2 className="absolute left-4 top-3 text-xl font-black">Klamottenladen</h2></div>
        <div className="flex min-h-0 flex-1 flex-col gap-3 overflow-y-auto p-4">
          <div className="grid grid-cols-5 gap-1.5" role="tablist">{TABS.map(([k, ic, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[52px] rounded-xl text-xs font-bold ${tab === k ? 'bg-rose-400 text-slate-950' : 'bg-white/10'}`}><span className="block text-xl" aria-hidden>{ic}</span>{n}</button>)}</div>
          {list && <div className="grid grid-cols-2 gap-2 sm:grid-cols-3">{list.map((n, i) => <button key={n} type="button" aria-pressed={idx === i} onClick={() => set(tab === 'top' ? { cut: i } : tab === 'helmet' ? { helmet: i } : { mask: i })} className={`min-h-[44px] rounded-xl border px-2 text-sm font-bold ${idx === i ? 'border-rose-300 bg-rose-400/25' : 'border-white/15 bg-white/5'}`}>{n}</button>)}</div>}
          {!noCol && <div><p className="mb-2 text-sm font-bold text-slate-200">Farbe</p><div className="grid grid-cols-7 gap-2">{COLORS.map(([n, c]) => <button key={c} type="button" aria-label={n} title={n} aria-pressed={col === c} onClick={() => setCol(c)} className={`aspect-square min-h-[40px] rounded-xl border-2 ${col === c ? 'scale-105 border-white ring-2 ring-rose-300' : 'border-white/20'}`} style={{ background: c }} />)}<label className="grid aspect-square min-h-[40px] cursor-pointer place-items-center rounded-xl border-2 border-dashed border-white/40 text-lg" title="Eigene Farbe">+<input type="color" value={col} onChange={(e) => setCol(e.target.value)} className="sr-only" aria-label="Eigene Farbe" /></label></div></div>}
          {skin && <p className="rounded-xl bg-amber-400/15 px-3 py-2 text-xs text-amber-100">Du trägst gerade deinen eigenen Skin. Mit „Anziehen“ siehst du stattdessen diese Kleidung.</p>}
          <div className="mt-auto flex flex-wrap gap-2 pt-1"><button type="button" onClick={() => onWear(f)} className="min-h-[48px] flex-1 rounded-xl bg-rose-400 px-4 font-black text-slate-950">Anziehen</button>{fit && <button type="button" onClick={() => onWear(null)} className="min-h-[48px] rounded-xl bg-white/10 px-4 text-sm font-bold">Ausziehen</button>}<button type="button" onClick={onClose} className="min-h-[48px] rounded-xl bg-white/10 px-4 text-sm font-bold">Schließen</button></div>
          <p className="text-xs text-slate-400">Alles ist gratis. Mitspieler sehen deine Kleidung auch.</p>
        </div>
      </div>
    </div>
  )
}
