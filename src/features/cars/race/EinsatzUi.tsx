import { useEffect, useRef, useState } from 'react'
import type { EinsatzUi } from './einsatzSys'

/** Einsatz-Karte: Alarm mit Annehmen/Ablehnen, danach die Schritte und der Funk des Einsatzleiters */
export function EinsatzKarte({ e, dienst, onJa, onNein, onStop }: { e: EinsatzUi; dienst: 'p' | 'm' | 'f'; onJa: () => void; onNein: () => void; onStop: () => void }) {
  const farbe = dienst === 'f' ? '#c2410c' : dienst === 'm' ? '#b91c1c' : '#1d4ed8'
  return (
    <section className="einsatz" style={{ '--ef': farbe } as React.CSSProperties} aria-label="Einsatz" role="status">
      <header><b>{e.titel}</b>{e.frage ? <span className="tabular-nums">{e.rest} m</span> : <button type="button" onClick={onStop} aria-label="Einsatz abbrechen">✕</button>}</header>
      {e.funk && <p className="einsatz-funk">{e.funk}</p>}
      {e.frage ? <div className="einsatz-wahl"><button type="button" onClick={onJa} className="einsatz-ja">Annehmen (Enter)</button><button type="button" onClick={onNein}>Ablehnen</button></div>
        : <ol>{e.schritte.map((s) => <li key={s.t} className={s.ok ? 'ist-ok' : s.jetzt ? 'ist-jetzt' : ''}><span aria-hidden>{s.ok ? '✓' : s.jetzt ? '▸' : '·'}</span>{s.t}</li>)}</ol>}
      {e.stand !== undefined && <div className="einsatz-balken" role="img" aria-label={`Gelöscht: ${e.stand} Prozent`}><i style={{ width: `${e.stand}%` }} /></div>}
    </section>
  )
}

const WERKZEUG = [['🔪', 'Skalpell'], ['🩹', 'Tupfer'], ['🗜️', 'Klemme'], ['🪡', 'Nadel'], ['💉', 'Spritze']] as const
/** Herzdruckmassage: drücken, wenn der Zeiger in der grünen Zone ist. Güte 0–1 */
function Puls({ ok }: { ok: (q: number) => void }) {
  const [n, setN] = useState(0), [gut, setGut] = useState(0), [blitz, setBlitz] = useState(''), pos = useRef(0), zeiger = useRef<HTMLSpanElement>(null), fertig = useRef(false), ZIEL = 10
  useEffect(() => { let id = 0; const t0 = performance.now(), f = () => { pos.current = 0.5 + 0.5 * Math.sin((performance.now() - t0) / 270); if (zeiger.current) zeiger.current.style.left = `${pos.current * 100}%`; id = requestAnimationFrame(f) }; id = requestAnimationFrame(f); return () => cancelAnimationFrame(id) }, [])
  const druck = () => { if (fertig.current) return; const p = Math.abs(pos.current - 0.5) < 0.2, g = gut + (p ? 1 : 0); setGut(g); setN(n + 1); setBlitz(p ? 'gut' : 'daneben'); if (n + 1 >= ZIEL) { fertig.current = true; window.setTimeout(() => ok(g / ZIEL), 500) } }
  const r = useRef(druck); r.current = druck
  useEffect(() => { const k = (e: KeyboardEvent) => { if (e.repeat) return; if (e.key === ' ' || e.key === 'g' || e.key === 'G' || e.key === 'f' || e.key === 'F') { e.preventDefault(); e.stopPropagation(); r.current() } }; window.addEventListener('keydown', k, true); return () => window.removeEventListener('keydown', k, true) }, [])
  return <><h2>Herzdruckmassage</h2><p>Drücke, wenn der Strich im grünen Feld ist.</p>
    <div className="spiel-bahn"><i /><span ref={zeiger} /></div><p className="tabular-nums" role="status">{n}/{ZIEL} · {gut} gut{blitz && ` · ${blitz === 'gut' ? 'Genau richtig!' : 'Knapp daneben'}`}</p>
    <button type="button" autoFocus onClick={druck} className="spiel-knopf">Drücken (Leertaste)</button></>
}
/** Operation: dem Arzt das richtige Werkzeug geben, die Reihenfolge wird vorher kurz gezeigt */
function Op({ ok }: { ok: (q: number) => void }) {
  const [plan] = useState(() => Array.from({ length: 5 }, (_, i) => (i * 2 + Math.floor(Math.random() * 5)) % 5)), [i, setI] = useState(-1), [fehler, setFehler] = useState(0)
  useEffect(() => { if (i >= 0) return; const t = window.setTimeout(() => setI(0), 4200); return () => window.clearTimeout(t) }, [i])
  const nimm = (k: number) => { if (i < 0 || i >= 5) return; if (k !== plan[i]) { setFehler(fehler + 1); return } if (i === 4) { setI(5); window.setTimeout(() => ok(Math.max(0, 1 - fehler * 0.2)), 500) } else setI(i + 1) }
  return <><h2>Operation</h2><p>{i < 0 ? 'Merk dir die Reihenfolge:' : i < 5 ? `Der Arzt braucht Werkzeug ${i + 1} von 5.` : 'Geschafft!'}</p>
    <div className="op-plan" aria-live="polite">{plan.map((k, n) => <span key={n} className={n < i ? 'ist-ok' : ''}>{i < 0 || n < i ? WERKZEUG[k][0] : '?'}</span>)}</div>
    <div className="op-tisch">{WERKZEUG.map(([z, t], k) => <button key={t} type="button" disabled={i < 0 || i > 4} onClick={() => nimm(k)}><span aria-hidden>{z}</span>{t}</button>)}</div>{fehler > 0 && <p role="status">{fehler}-mal falsch gegriffen</p>}</>
}
export function EinsatzSpiel({ art, ok }: { art: 'puls' | 'op'; ok: (q: number) => void }) { return <div className="spiel-wrap"><div className="spiel" role="dialog" aria-modal="true" aria-label={art === 'puls' ? 'Herzdruckmassage' : 'Operation'}>{art === 'puls' ? <Puls ok={ok} /> : <Op ok={ok} />}</div></div> }
