import { useEffect, useMemo, useState } from 'react'
import { carBuy, carList } from '../../../services/cars'
import { errorMessage } from '../../../lib/errors'
import { Turntable } from '../Showroom'
import { BICYCLE_COLORS, BICYCLE_INFO, BICYCLE_KINDS, BICYCLE_OFFERS, type BicycleKind } from '../bicycles'

/** Fahrradlädle: Hardtail, Rennrad, Gravel und Fully in mehreren Farben ansehen und kaufen (Münzen). Gekaufte Räder stehen danach in der Garage/Autoauswahl. */
export default function BikeShop({ coins, onKoins, onClose, gratis = false, onHolen }: { coins: number | null; onKoins: (k: number) => void; onClose: () => void; /** Der Laden gehört mir: alle Räder umsonst */ gratis?: boolean; onHolen?: (o: { id: string }) => void }) {
  const [kind, setKind] = useState<BicycleKind>('hardtail')
  const [col, setCol] = useState(0)
  const [owned, setOwned] = useState<Set<string>>(new Set())
  const [busy, setBusy] = useState(false)
  const [msg, setMsg] = useState('')
  useEffect(() => { void carList().then((l) => setOwned(new Set(l.filter((c) => c.owned).map((c) => c.id)))).catch(() => undefined) }, [])
  const offer = useMemo(() => BICYCLE_OFFERS.find((o) => o.kind === kind && o.color === BICYCLE_COLORS[col].hex)!, [kind, col])
  const buy = () => {
    setBusy(true); setMsg('')
    void carBuy(offer.id).then((k) => { onKoins(k); setOwned((o) => new Set(o).add(offer.id)); setMsg('Gekauft! Wähle es im Fahrzeugmenü zum Fahren.') }).catch((e) => setMsg(errorMessage(e))).finally(() => setBusy(false))
  }
  return (
    <div className="absolute inset-0 z-30 grid place-items-center bg-black/60 p-3" role="dialog" aria-label="Fahrradlädle">
      <div className="max-h-full w-full max-w-md overflow-auto rounded-2xl border border-lime-400/60 bg-slate-900/95 p-4 text-white shadow-2xl">
        <div className="mb-2 flex items-center justify-between"><h2 className="text-lg font-black text-lime-300">Fahrradlädle</h2><button type="button" onClick={onClose} className="min-h-[44px] rounded-lg bg-white/15 px-3 text-sm font-bold">Schließen</button></div>
        <p className="mb-2 text-xs text-slate-300">{gratis ? 'Das ist dein Laden: Alle Räder sind für dich kostenlos.' : coins !== null ? `Deine Coins: ${coins}` : ''}</p>
        <div className="mb-2 grid grid-cols-4 gap-1" role="tablist">
          {BICYCLE_KINDS.map((k) => <button key={k} type="button" role="tab" aria-selected={k === kind} onClick={() => setKind(k)} className={`min-h-[44px] rounded-lg px-1 text-xs font-bold ${k === kind ? 'bg-lime-400 text-slate-950' : 'bg-white/10'}`}>{BICYCLE_INFO[k].label}</button>)}
        </div>
        <div className="h-44 overflow-hidden rounded-xl bg-slate-800"><Turntable kind={kind} color={BICYCLE_COLORS[col].hex} /></div>
        <p className="mt-2 text-sm text-slate-200">{BICYCLE_INFO[kind].desc} Tempo bis {BICYCLE_INFO[kind].kmh} km/h.</p>
        <div className="my-2 flex flex-wrap gap-2" role="radiogroup" aria-label="Farbe">
          {BICYCLE_COLORS.map((c, i) => <button key={c.id} type="button" role="radio" aria-checked={i === col} aria-label={c.label} onClick={() => setCol(i)} style={{ background: c.hex }} className={`h-11 w-11 rounded-full border-4 ${i === col ? 'border-white' : 'border-transparent'}`} />)}
        </div>
        <div className="flex items-center gap-3">
          <b className="flex-1 text-sm">{offer.name} · {gratis ? 'kostenlos' : `${offer.price} Coins`}</b>
          {gratis ? <button type="button" onClick={() => onHolen?.(offer)} className="min-h-[44px] rounded-lg bg-lime-400 px-4 text-sm font-bold text-slate-950">Nehmen</button> : owned.has(offer.id) ? <span className="rounded-lg bg-emerald-500/30 px-2 py-1 text-xs font-bold text-emerald-200">Besitz ✓</span>
            : <button type="button" disabled={busy} onClick={buy} className="min-h-[44px] rounded-lg bg-lime-400 px-4 text-sm font-bold text-slate-950 disabled:opacity-50">Kaufen</button>}
        </div>
        {msg && <p className="mt-2 text-sm font-bold text-amber-200" role="status">{msg}</p>}
      </div>
    </div>
  )
}
