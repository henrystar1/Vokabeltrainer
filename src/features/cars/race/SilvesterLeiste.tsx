import { useRef, type ReactNode } from 'react'
import { WARE, type Art } from './silvester'
import type { SilvUi } from './silvesterSys'

/** kleine Zeichnungen der Feuerwerkskörper */
const P: Record<Art, ReactNode> = {
  erbse: <><circle cx="8" cy="15" r="3" /><circle cx="16" cy="16" r="3" /><path d="m8 12-1.500-4h3z m8 1-1.500-4h3z" /></>,
  kerze: <><path d="M12 22V9" /><path d="M12 7V3 M8.500 8.500 6 6 M15.500 8.500 18 6 M7.500 11H4 M16.500 11H20" /></>,
  boeller: <><rect x="8" y="9" width="8" height="12" rx="1.500" /><path d="M8 13h8 M8 17h8 M12 9c0-3 3-2 3-5" /><circle cx="15.500" cy="3" r="1" fill="currentColor" /></>,
  kette: <><path d="M12 3v18" /><path d="m12 6-5 2 m5 1 5 2 m-5 1-5 2 m5 1 5 2 m-5 1-5 2" strokeWidth="3" /></>,
  kreisel: <><ellipse cx="12" cy="14" rx="8" ry="4" /><path d="M4 14c0 5 16 5 16 0 M12 10V6 M3 7c2-2 4-2 6-2 M21 7c-2-2-4-2-6-2" /></>,
  vulkan: <><path d="m9.500 11-4 10h13l-4-10z" /><path d="M12 9V3 M9.500 9 7 5 M14.500 9 17 5" /></>,
  bat16: <><path d="M4 10h16v10H4z M4 10l2-3h12l2 3" /><path d="M9 5V2 M15 5V2 M9 14h6" /></>,
  bat49: <><path d="M3 11h18v10H3z M3 11l2-3h14l2 3" /><path d="M7 6 5.500 2 M12 6V2 M17 6l1.500-4 M8 15h8 M8 18h8" /></>,
  rgold: <><path d="M12 2 9 7v7h6V7z M9 10h6 M12 14v8" /></>, rbunt: <><path d="M12 2 9 7v7h6V7z M9 10h6 M12 14v8" /><circle cx="18.500" cy="5" r="1.500" /><circle cx="5.500" cy="9" r="1.500" /></>, rblink: <><path d="M12 2 9 7v7h6V7z M9 10h6 M12 14v8" /><path d="M19 3v4 M17 5h4 M5 8v4 M3 10h4" /></>,
}
const TON: Record<Art, string> = { erbse: '#fcd34d', kerze: '#93c5fd', boeller: '#fca5a5', kette: '#fdba74', kreisel: '#c4b5fd', vulkan: '#fbbf24', bat16: '#6ee7b7', bat49: '#fde68a', rgold: '#fcd34d', rbunt: '#f9a8d4', rblink: '#e9d5ff' }
export const SilvBild = ({ a, size = 28 }: { a: Art; size?: number }) => <svg viewBox="0 0 24 24" width={size} height={size} fill="none" stroke={TON[a]} strokeWidth="1.700" strokeLinejoin="round" strokeLinecap="round" aria-hidden>{P[a]}</svg>

/** Leiste mit dem Feuerwerk, das man gerade benutzen kann */
export default function SilvesterLeiste({ u, maus, onWahl, onProbe, onBereit, onKiste, onWurf, onPlan, onRuf }: { onRuf: () => void; onPlan: () => void; u: SilvUi; maus: boolean; onWahl: (a: Art) => void; onProbe: () => void; onBereit: () => void; onKiste: () => void; onWurf: () => void }) {
  const t = u.zuend ? null : u.brennt !== null && u.hand !== 'kerze' ? 'Kurz drücken wirft nah, lange halten wirft weit' : u.hand === 'erbse' ? 'Klicken: werfen' : u.hand === 'kerze' && u.brennt !== null ? 'Halten: Kreise malen' : maus ? '1–9: auswählen · R: fallen lassen oder weglegen · #: fertig' : null
  return (
    <div className="silv-leiste" role="group" aria-label="Feuerwerk">
      {u.brennt !== null && <div className="silv-lunte" role="progressbar" aria-label="Lunte" aria-valuenow={Math.round(u.brennt * 100)}><i style={{ width: `${u.brennt * 100}%` }} /></div>}
      {u.kraft >= 0 && <div className="silv-kraft" aria-hidden><i style={{ width: `${20 + u.kraft * 80}%` }} /></div>}
      {u.brennt === null && !u.zuend && <div className="silv-alles">
        {!u.schleppt && !u.schiebt && <button type="button" onClick={onRuf}>Kiste rufen{maus && <kbd>N</kbd>}</button>}
        {u.bereit !== 'ein' && <button type="button" onClick={onPlan}>Selbst aufstellen{maus && <kbd>P</kbd>}</button>}
        {u.bereit && <button type="button" onClick={onBereit}>{u.bereit === 'auf' ? 'Alles bereit machen' : 'Wieder einpacken'}{maus && <kbd>B</kbd>}</button>}
        {u.kisteNah && <button type="button" className="silv-heiss" onClick={onKiste}>Kiste anzünden{maus && <kbd>K</kbd>}</button>}
        {u.zielNah && <button type="button" className="silv-heiss" onClick={onWurf}>Feuerzeug werfen{maus && <kbd>L</kbd>}</button>}
      </div>}
      <div className="silv-reihe">
        {u.liste.length ? u.liste.map((q, i) => <button key={q.a} type="button" aria-pressed={u.hand === q.a} aria-label={`${WARE[q.a].name}, ${q.n} Stück`} onClick={() => onWahl(q.a)}><SilvBild a={q.a} /><span>{WARE[q.a].kurz}</span><b>{q.n}</b>{maus && i < 9 && <kbd>{i + 1}</kbd>}</button>) : <p>{u.bereit === 'ein' ? 'Dein Feuerwerk steht bereit.' : 'Kein Feuerwerk hier. Im Supermarkt gibt es alles umsonst.'}</p>}
        {u.admin && <button type="button" className="silv-probe" onClick={onProbe}><span aria-hidden className="silv-stern">🎆</span><span>Probe</span></button>}
      </div>
      {(t || !u.feuer) && <p className={`bau-text ${u.feuer ? '' : 'bau-nein'}`}>{u.feuer ? t : 'Feuerzeug weg! Es blinkt rot am Boden.'}</p>}
    </div>
  )
}
/** Beim Anzünden: gedrückt halten macht die Flamme an, bewegen führt sie zur Lunte */
export function SilvesterZuenden({ u, touch, onSchieb, onFlamme, onAus }: { u: SilvUi; touch: boolean; onSchieb: (dx: number, dy: number) => void; onFlamme: (an: boolean) => void; onAus: () => void }) {
  const p = useRef<{ id: number; x: number; y: number } | null>(null), ende = () => { p.current = null; onFlamme(false) }
  return (
    <div className="silv-zuend" onPointerDown={(e) => { if (document.pointerLockElement) return; e.currentTarget.setPointerCapture(e.pointerId); p.current = { id: e.pointerId, x: e.clientX, y: e.clientY }; onFlamme(true) }} onPointerMove={(e) => { const q = p.current; if (!q || q.id !== e.pointerId) return; onSchieb((e.clientX - q.x) * 1.15, (e.clientY - q.y) * 1.15); q.x = e.clientX; q.y = e.clientY }} onPointerUp={ende} onPointerCancel={ende}>
      <div className="silv-tipp"><p><b>{u.nah > 0 ? 'Gut so, dranbleiben!' : 'Flamme an die Lunte'}</b><span>{touch ? 'Finger halten und ziehen' : 'Maustaste halten und Maus bewegen'}</span></p><div className="silv-nah"><i style={{ width: `${u.nah * 100}%` }} /></div><button type="button" onPointerDown={(e) => e.stopPropagation()} onClick={onAus}>Abbrechen</button></div>
    </div>
  )
}
/** Countdown und Neujahrsgruß */
export const SilvesterZahl = ({ u }: { u: SilvUi }) => u.cd !== null ? <div className="silv-cd" role="status">{u.cd > 0 ? <strong key={u.cd}>{u.cd}</strong> : <p><strong className="silv-neu">{u.jahr}</strong><span>Frohes neues Jahr!</span></p>}</div> : u.rest !== null ? <div className="silv-rest" role="timer">Noch {Math.floor(u.rest / 60)}:{String(u.rest % 60).padStart(2, '0')} bis Mitternacht</div> : null
/** Einladung zum großen Silvester-Auftrag */
export function SilvesterKarte({ jahr, onLos, onSpaeter }: { jahr: number; onLos: () => void; onSpaeter: () => void }) {
  return (
    <div className="silv-karte" role="dialog" aria-modal="true" aria-labelledby="silv-titel" onKeyDown={(e) => { e.stopPropagation(); if (e.key === 'Escape') onSpaeter() }}>
      <div>
        <svg viewBox="0 0 400 190" className="silv-himmel" aria-hidden><defs><linearGradient id="sh" x1="0" y1="0" x2="0" y2="1"><stop offset="0" stopColor="#0b0a24" /><stop offset="1" stopColor="#3b1c4f" /></linearGradient></defs><rect width="400" height="190" fill="url(#sh)" />
          {([[90, 62, 44, '#fbbf24', 22], [214, 46, 34, '#f472b6', 18], [318, 76, 50, '#38bdf8', 24], [160, 100, 22, '#34d399', 14]] as const).map(([x, y, r, c, n]) => <g key={x} stroke={c} strokeWidth="2" strokeLinecap="round">{Array.from({ length: n }, (_, i) => { const a = (i / n) * Math.PI * 2, k = i % 2 ? 0.72 : 1; return <line key={i} x1={x + Math.cos(a) * r * 0.32} y1={y + Math.sin(a) * r * 0.32} x2={x + Math.cos(a) * r * k} y2={y + Math.sin(a) * r * k + r * 0.08} /> })}</g>)}
          <path d="M0 190v-38h26v-22h30v30h22v-44h34v52h28v-26h36v18h30v-52h26v60h34v-34h40v26h26v-46h36v52h32v24z" fill="#070613" />{Array.from({ length: 26 }, (_, i) => <rect key={i} x={8 + ((i * 53) % 384)} y={150 + ((i * 17) % 34)} width="4" height="5" fill={i % 3 ? '#fcd34d' : '#1e1b3a'} />)}</svg>
        <h2 id="silv-titel">Silvester in der Stadt</h2>
        <p>Hol dir im Supermarkt Böller, Raketen und Batterien. Alles ist umsonst. Pack den Einkaufswagen voll und fahr hin, wo du feiern willst.</p>
        <p>Um 0 Uhr knallt es rund um die ganze Stadt, drei Stunden lang. Willkommen in {jahr}!</p>
        <button type="button" autoFocus onClick={onLos} className="silv-los">Auftrag starten</button><button type="button" onClick={onSpaeter} className="silv-spaeter">Später</button>
        <small>Im echten Leben: erst ab 18, mit Abstand, und nie einen Blindgänger noch mal anzünden.</small>
      </div>
    </div>
  )
}
