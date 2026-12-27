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
  const flaeche = useRef<HTMLDivElement>(null), frei = useRef(false), [maus, setMaus] = useState(false), st = z.steuert
  // Tasten: Esc beendet immer; beim Steuern gehen die anderen an das Gerät drüben, Tab gibt die Maus frei
  useEffect(() => {
    if (!an) return
    const k = (e: KeyboardEvent) => { if (!e.isTrusted) return; e.stopPropagation(); if (e.key === 'Escape') { z.stop(); return } if (!z.steuert || e.ctrlKey || e.metaKey || e.altKey) return; e.preventDefault(); if (e.key === 'Tab') { if (e.type === 'keydown' && document.pointerLockElement) { frei.current = true; document.exitPointerLock() } return } if (!(e.type === 'keydown' && e.repeat)) z.sende(['k', e.type === 'keydown' ? 1 : 0, e.key, e.code], true) }
    window.addEventListener('keydown', k, true); window.addEventListener('keyup', k, true); return () => { window.removeEventListener('keydown', k, true); window.removeEventListener('keyup', k, true) }
  }, [an, z])
  // gefangene Maus: umschauen, schießen, zielen. Esc löst sie im Browser und beendet damit auch das Zuschauen
  useEffect(() => {
    if (!an) return
    const da = () => !!flaeche.current && document.pointerLockElement === flaeche.current, zu = () => { const d = da(); setMaus(d); if (d) return; if (!frei.current && z.steuert && maus) z.stop(); frei.current = false }
    const mv = (e: MouseEvent) => { if (da() && Math.abs(e.movementX) < 500) z.sende(['m', e.movementX, e.movementY]) }, kn = (e: MouseEvent) => { if (da() && (e.button === 0 || e.button === 2)) z.sende(['b', e.type === 'mousedown' ? 1 : 0, e.button], true) }
    document.addEventListener('pointerlockchange', zu); document.addEventListener('mousemove', mv); document.addEventListener('mousedown', kn); document.addEventListener('mouseup', kn)
    return () => { document.removeEventListener('pointerlockchange', zu); document.removeEventListener('mousemove', mv); document.removeEventListener('mousedown', kn); document.removeEventListener('mouseup', kn) }
  }, [an, z, maus])
  useEffect(() => { const v = film.current; if (v && v.srcObject !== z.video) { v.srcObject = z.video; void v.play().catch(() => undefined) } })
  useEffect(() => {
    const d = rahmen.current?.contentDocument; if (!d?.body || !b || !bereit) return
    const q = new DOMParser().parseFromString(`<body>${b.html}</body>`, 'text/html'); saeubern(q); d.documentElement.className = b.k; d.documentElement.setAttribute('style', b.s); if (b.t) d.documentElement.setAttribute('data-theme', b.t)
    d.body.replaceChildren(...[...q.body.childNodes].map((n) => d.importNode(n, true)))
  }, [b, bereit])
  if (!an) return null
  const k = b ? Math.min(platz.w / b.w, platz.h / b.h) : 1
  const ort = (e: React.PointerEvent): [number, number] => { const r = flaeche.current!.getBoundingClientRect(); return [Math.round((e.clientX - r.left) / k), Math.round((e.clientY - r.top) / k)] }, nr = (e: React.PointerEvent) => Math.abs(e.pointerId) % 10
  const runter = (e: React.PointerEvent) => {
    if (!st || document.pointerLockElement) return; e.preventDefault(); const [x, y] = ort(e)
    // Knopf im Abbild: antippen. Klick mit der Maus ins 3D-Bild: Maus fangen
    const knopf = rahmen.current?.contentDocument?.elementFromPoint(x, y)?.closest('button,[role=button],img')
    if (e.pointerType === 'mouse' && !knopf && typeof flaeche.current?.requestPointerLock === 'function') { try { (flaeche.current.requestPointerLock() as unknown as Promise<void> | undefined)?.catch?.(() => undefined) } catch { /* dann eben mit Tasten */ } return }
    e.currentTarget.setPointerCapture(e.pointerId); z.sende(['p', 'd', x, y, nr(e)], true)
  }
  const zieh = (e: React.PointerEvent) => { if (st && e.currentTarget.hasPointerCapture(e.pointerId)) z.sende(['p', 'm', ...ort(e), nr(e)]) }, hoch = (e: React.PointerEvent) => { if (st && e.currentTarget.hasPointerCapture(e.pointerId)) z.sende(['p', 'u', ...ort(e), nr(e)], true) }
  return createPortal(
    <div className="zuschau" role="dialog" aria-modal="true" aria-label={`Zuschauen: ${z.ziel?.name ?? ''}`}>
      <header><p><b translate="no">{z.ziel?.name}</b> {z.phase === 'laeuft' ? (st ? 'du steuerst' : 'live') : ''}</p>{st && <p className="zuschau-tipp">{maus ? 'Tab: Maus frei · Esc: zurück' : 'Klick ins Bild: umschauen und schießen · Esc: zurück'}</p>}<div className="flex gap-2">{z.phase === 'laeuft' && <button type="button" aria-pressed={st} className="zuschau-steuer" onClick={(e) => { e.currentTarget.blur(); z.steuern(!st) }}>{st ? 'Nur zuschauen' : '🎮 Steuern'}</button>}<button type="button" onClick={() => z.stop()}>Beenden (Esc)</button></div></header>
      <div ref={box} className="zuschau-flaeche">
        {z.phase !== 'laeuft' && <p className="m-auto max-w-sm p-6 text-center" role="status">{z.phase === 'ruft' ? 'Verbinden … Das dauert ein paar Sekunden.' : z.text}</p>}
        {an && <div ref={flaeche} className="zuschau-bild" onPointerDown={runter} onPointerMove={zieh} onPointerUp={hoch} onPointerCancel={hoch} onWheel={(e) => { if (st) z.sende(['w', e.deltaY]) }} onContextMenu={(e) => e.preventDefault()} style={{ pointerEvents: st ? 'auto' : 'none', touchAction: 'none', width: b?.w ?? 0, height: b?.h ?? 0, left: (platz.w - (b?.w ?? 0) * k) / 2, top: (platz.h - (b?.h ?? 0) * k) / 2, transform: `scale(${k})` }}>
          <video ref={film} muted playsInline autoPlay style={b?.v ? { left: b.v[0], top: b.v[1], width: b.v[2], height: b.v[3] } : { display: 'none' }} />
          <iframe ref={rahmen} title="Bildschirm" sandbox="allow-same-origin" srcDoc={leer} onLoad={() => setBereit(true)} tabIndex={-1} />
        </div>}
      </div>
    </div>, document.body)
}
