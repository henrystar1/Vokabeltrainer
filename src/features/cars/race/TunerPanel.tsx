import { useState } from 'react'
import CoinIcon from '../../../components/ui/CoinIcon'
import { UP_LABEL, UP_MAX, UP_PARTS, upPrice, type Up, type UpPart } from '../tuning'
import { panzerGratis } from '../../../services/cars'
import { GLOWS, GLOW_RAINBOW } from './underglow'

export interface TunerUi { kind: string; name: string; color: string; glow: string; up: Up; /** Preis des Autos (für die Tuning-Preise), null = unbekannt */ price: number | null; /** eigenes Auto: Leistung kaufen und Farben merken */ mine: boolean; glowOk: boolean; /** Fahrradträger: undefined = passt nicht an dieses Auto */ traeger?: boolean; rad?: string }
const PAINTS = ['#c81e1e', '#f97316', '#facc15', '#22c55e', '#14b8a6', '#0ea5e9', '#1d4ed8', '#7c3aed', '#db2777', '#f8fafc', '#94a3b8', '#111827'] as const
type Tab = 'lack' | 'licht' | 'kraft' | 'extra'

/** Bedienfeld in der Tuner-Werkstatt: Lack, Unterbodenlicht, Leistung. Das Auto dreht sich dahinter und ändert sich sofort. */
export function TunerPanel({ ui, coins, onPaint, onGlow, onUp, onTraeger, onClose }: { ui: TunerUi; coins: number | null; onPaint: (c: string) => void; onGlow: (c: string) => void; onUp: (p: UpPart) => Promise<string | null>; onTraeger: (an: boolean) => void; onClose: () => void }) {
  const [tab, setTab] = useState<Tab>('lack'), [busy, setBusy] = useState(false), [err, setErr] = useState('')
  const dot = (c: string, on: boolean, label: string, pick: () => void, bg = c) => <button key={c} type="button" aria-label={label} aria-pressed={on} onClick={pick} className={`h-11 w-11 rounded-full border-2 ${on ? 'scale-110 border-white ring-2 ring-pink-400' : 'border-white/30'}`} style={{ background: bg }} />
  const own = (value: string, set: (c: string) => void, label: string) => <label className="flex min-h-[44px] items-center gap-2 rounded-lg bg-white/10 px-3 text-sm font-semibold">Eigene Farbe<input type="color" aria-label={label} value={/^#[0-9a-f]{6}$/i.test(value) ? value : '#22d3ee'} onChange={(e) => set(e.target.value)} className="h-8 w-10 rounded" /></label>
  const buy = async (p: UpPart) => { setBusy(true); setErr(''); setErr((await onUp(p)) ?? ''); setBusy(false) }
  return (
    <section aria-label="Tuner-Werkstatt" className="absolute inset-x-0 bottom-0 z-40 mx-auto max-h-[58%] w-full max-w-2xl overflow-y-auto rounded-t-2xl border border-pink-400/50 bg-slate-950/90 p-3 text-white shadow-2xl">
      <div className="mb-2 flex items-center gap-2">
        <h2 className="min-w-0 flex-1 truncate text-base font-black">Tuner-Box · {ui.name}</h2>
        {coins !== null && <span className="inline-flex items-center gap-1 text-sm font-bold tabular-nums text-amber-200"><CoinIcon size={14} /> {coins.toLocaleString('de-DE')}</span>}
        <button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-pink-500 px-4 text-sm font-bold text-slate-950">Fertig</button>
      </div>
      <div className="mb-3 grid gap-1.5" style={{ gridTemplateColumns: `repeat(${ui.traeger === undefined ? 3 : 4}, minmax(0, 1fr))` }} role="tablist" aria-label="Was ändern?">
        {([['lack', '🎨 Lack'], ['licht', '💡 Unterboden'], ['kraft', '⚙️ Leistung'], ['extra', '🚲 Träger']] as const).filter(([k]) => k !== 'extra' || ui.traeger !== undefined).map(([k, n]) => <button key={k} type="button" role="tab" aria-selected={tab === k} onClick={() => setTab(k)} className={`min-h-[44px] rounded-lg text-sm font-bold ${tab === k ? 'bg-pink-500 text-slate-950' : 'bg-white/10'}`}>{n}</button>)}
      </div>
      {tab === 'lack' && <div className="flex flex-wrap items-center gap-2">{PAINTS.map((c) => dot(c, ui.color.toLowerCase() === c, `Lack ${c}`, () => onPaint(c)))}{own(ui.color, onPaint, 'Eigene Lackfarbe')}</div>}
      {tab === 'licht' && (ui.glowOk ? <div className="flex flex-wrap items-center gap-2">
        <button type="button" aria-pressed={!ui.glow} onClick={() => onGlow('')} className={`min-h-[44px] rounded-lg px-3 text-sm font-bold ${ui.glow ? 'bg-white/10' : 'bg-pink-500 text-slate-950'}`}>Aus</button>
        {GLOWS.map((c) => dot(c, ui.glow === c, `Unterbodenlicht ${c}`, () => onGlow(c)))}
        {dot(GLOW_RAINBOW, ui.glow === GLOW_RAINBOW, 'Unterbodenlicht Regenbogen', () => onGlow(GLOW_RAINBOW), 'conic-gradient(red,yellow,lime,cyan,blue,magenta,red)')}
        {own(ui.glow, onGlow, 'Eigene Lichtfarbe')}
      </div> : <p className="text-sm text-slate-300">An dieses Fahrzeug passt kein Unterbodenlicht.</p>)}
      {tab === 'extra' && ui.traeger !== undefined && <div className="flex items-center gap-3 rounded-xl bg-white/5 p-3">
        <div className="min-w-0 flex-1"><p className="text-sm font-bold">Fahrradträger</p><p className="text-xs text-slate-300">{ui.rad ? 'Gerade ist ein Fahrrad drauf. Lade es zuerst ab.' : 'Kommt ans Heck. Stell dein Fahrrad dahinter ab und lade es mit G auf.'}</p></div>
        <button type="button" disabled={!!ui.rad} onClick={() => onTraeger(!ui.traeger)} className="min-h-[44px] shrink-0 rounded-lg bg-amber-300 px-4 text-sm font-bold text-slate-950 disabled:opacity-40">{ui.traeger ? 'Abbauen' : 'Anbauen'}</button>
      </div>}
      {tab === 'kraft' && (!ui.mine ? <p className="text-sm text-slate-300">Leistung gibt es nur für dein eigenes Auto.</p> : <ul className="space-y-2">
        {UP_PARTS.map((p) => { const l = ui.up[p], cost = ui.price === null ? null : upPrice(ui.price, l); return (
          <li key={p} className="flex items-center gap-3 rounded-xl bg-white/5 p-2">
            <div className="min-w-0 flex-1"><p className="text-sm font-bold">{UP_LABEL[p].name} <span aria-label={`Stufe ${l} von ${UP_MAX}`} className="ml-1 tracking-tight text-pink-300">{'■'.repeat(l)}<span className="text-white/25">{'■'.repeat(UP_MAX - l)}</span></span></p><p className="text-xs text-slate-300">{UP_LABEL[p].text}</p></div>
            <button type="button" disabled={busy || l >= UP_MAX || (!(p === 'panzer' && panzerGratis()) && cost !== null && coins !== null && coins < cost)} onClick={() => void buy(p)} className="min-h-[44px] shrink-0 rounded-lg bg-amber-300 px-3 text-sm font-bold text-slate-950 disabled:opacity-40">{l >= UP_MAX ? 'Voll' : p === 'panzer' && panzerGratis() ? 'Gratis einbauen' : cost === null ? 'Einbauen' : `${cost.toLocaleString('de-DE')} Coins`}</button>
          </li>) })}
      </ul>)}
      {err && <p className="mt-2 text-sm font-semibold text-rose-300" role="alert">{err}</p>}
      {!ui.mine && (tab === 'lack' || tab === 'licht') && <p className="mt-2 text-xs text-slate-400">Das ist nicht dein eigenes Auto: Die Farbe hält nur, solange du es fährst.</p>}
    </section>
  )
}
