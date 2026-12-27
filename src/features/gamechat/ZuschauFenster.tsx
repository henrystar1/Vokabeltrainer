import { useEffect, useMemo, useRef, useState, useSyncExternalStore } from 'react'
import { createPortal } from 'react-dom'
import { saeubern, zuschauer } from './zuschauen'

const stil = (): string => { let s = ''; for (const b of [...document.styleSheets]) try { for (const r of [...b.cssRules]) s += `${r.cssText}\n` } catch { /* fremdes Stylesheet */ } return s.replace(/<\/style/gi, '') }
/** Was die andere Person sieht: unten das Video der 3D-Stadt, darüber ihre Knöpfe und Fenster in einem gesperrten Rahmen (ohne Skripte, ohne fremde Adressen) */
export default function ZuschauFenster() {
  const z = zuschauer; useSyncExternalStore(z.subscribe, z.snapshot, z.snapshot)
  const box = useRef<HTMLDivElement>(null), rahmen = useRef<HTMLIFrameElement>(null), film = useRef<HTMLVideoElement>(null), [platz, setPlatz] = useState({ w: 800, h: 500 }), [bereit, setBereit] = useState(false), an = z.phase !== 'aus', b = z.bild
  const leer = useMemo(() => (an ? `<!doctype html><html><head><meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; img-src data: ${location.origin}; font-src data: ${location.origin}"><base href="${location.origin}/"><style>${stil()}</style><style>html,body{background:transparent!important;color-scheme:normal!important;margin:0;overflow:hidden}*{animation-duration:0s!important;transition:none!important}</style></head><body></body></html>` : ''), [an])
  useEffect(() => { if (!an) { setBereit(false); return } const e = box.current; if (!e) return; const m = () => setPlatz({ w: e.clientWidth, h: e.clientHeight }), o = new ResizeObserver(m); o.observe(e); m(); return () => o.disconnect() }, [an])
  useEffect(() => { if (!an) return; const k = (e: KeyboardEvent) => { e.stopPropagation(); if (e.key === 'Escape') z.stop() }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [an, z])
  useEffect(() => { const v = film.current; if (v && v.srcObject !== z.video) { v.srcObject = z.video; void v.play().catch(() => undefined) } })
  useEffect(() => {
    const d = rahmen.current?.contentDocument; if (!d?.body || !b || !bereit) return
    const q = new DOMParser().parseFromString(`<body>${b.html}</body>`, 'text/html'); saeubern(q); d.documentElement.className = b.k; d.documentElement.setAttribute('style', b.s); if (b.t) d.documentElement.setAttribute('data-theme', b.t)
    d.body.replaceChildren(...[...q.body.childNodes].map((n) => d.importNode(n, true)))
  }, [b, bereit])
  if (!an) return null
  const k = b ? Math.min(platz.w / b.w, platz.h / b.h) : 1
  return createPortal(
    <div className="zuschau" role="dialog" aria-modal="true" aria-label={`Zuschauen: ${z.ziel?.name ?? ''}`}>
      <header><p><b translate="no">{z.ziel?.name}</b> {z.phase === 'laeuft' ? 'live' : ''}</p><button type="button" onClick={() => z.stop()}>Zuschauen beenden</button></header>
      <div ref={box} className="zuschau-flaeche">
        {z.phase !== 'laeuft' && <p className="m-auto max-w-sm p-6 text-center" role="status">{z.phase === 'ruft' ? 'Verbinden … Das dauert ein paar Sekunden.' : z.text}</p>}
        {an && <div className="zuschau-bild" style={{ width: b?.w ?? 0, height: b?.h ?? 0, left: (platz.w - (b?.w ?? 0) * k) / 2, top: (platz.h - (b?.h ?? 0) * k) / 2, transform: `scale(${k})` }}>
          <video ref={film} muted playsInline autoPlay style={b?.v ? { left: b.v[0], top: b.v[1], width: b.v[2], height: b.v[3] } : { display: 'none' }} />
          <iframe ref={rahmen} title="Bildschirm" sandbox="allow-same-origin" srcDoc={leer} onLoad={() => setBereit(true)} tabIndex={-1} />
        </div>}
      </div>
    </div>, document.body)
}
