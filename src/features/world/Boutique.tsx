import { useMemo, useState } from 'react'
import { useNavigate } from 'react-router-dom'
import { StyledName, Avatar } from '../../components/profile/PlayerTag'
import ItemPreview from '../../components/shop/ItemPreview'
import CoinIcon from '../../components/ui/CoinIcon'
import { errorMessage } from '../../lib/errors'
import { useAsync } from '../../lib/useAsync'
import { buyItem, equipItem, getShop } from '../../services/koins'
import type { ShopItem, ShopKind } from '../../types'
import { useAuth } from '../auth/AuthProvider'
import { sfx } from '../cars/race/sfx'
import { useWallet } from '../koins/WalletProvider'
import { KIND_LABEL } from '../shop/catalog'
import { useCustomVersion } from '../shop/custom'
import { U100_IDS, shopView } from '../shop/shopView'

const KINDS: Array<{ k: ShopKind; e: string }> = [{ k: 'avatar', e: '🙂' }, { k: 'color', e: '🎨' }, { k: 'effect', e: '✨' }, { k: 'tag', e: '🏷️' }, { k: 'theme', e: '🌌' }]
const rare = (p: number) => (p >= 4000 ? { t: 'Sehr selten', c: '#facc15' } : p >= 1000 ? { t: 'Selten', c: '#c084fc' } : { t: '', c: 'rgb(255 255 255 / .18)' })

/** Boutique: Artikel auf der Bühne ansehen, am eigenen Namen anprobieren und mit zwei Tippern kaufen. Alles Weitere (Handel, Filter) gibt es im normalen Shop. */
export default function Boutique() {
  const { displayName, cosmetics, refreshProfile, themeId } = useAuth(), wallet = useWallet(), shop = useAsync(getShop, []), nav = useNavigate(), name = displayName ?? 'Du'
  const [kind, setKind] = useState<ShopKind>('avatar'), [sel, setSel] = useState<string | null>(null), [sure, setSure] = useState(false), [busy, setBusy] = useState(false), [msg, setMsg] = useState<{ ok: boolean; t: string } | null>(null)
  useCustomVersion()
  const items = useMemo(() => shopView((shop.data ?? []).filter((i) => i.kind === kind), 'alle', 'shop', wallet.balance), [shop.data, kind, wallet.balance])
  const cur: ShopItem | undefined = items.find((i) => i.id === sel) ?? items.find((i) => !i.owned) ?? items[0]
  const wearing = cur && (cur.equipped || (cur.id === 'theme_space' && !themeId)), gone = !!cur && cur.limited != null && (cur.taken ?? 0) >= cur.limited && !cur.owned, special = !!cur && !cur.owned && (U100_IDS.includes(cur.id) || !!cur.claim_only || !!cur.plus_only || !!cur.required_role), miss = cur ? cur.price - wallet.balance : 0
  const act = async (buy: boolean) => {
    if (!cur) return
    setBusy(true); setMsg(null)
    try { if (buy) await buyItem(cur.id); await equipItem(cur.id); await Promise.all([shop.reload(), refreshProfile(), wallet.refresh()]); sfx('pick'); setMsg({ ok: true, t: buy ? `Gekauft! „${cur.name}“ gehört jetzt dir.` : `„${cur.name}“ ist angelegt.` }) } catch (e) { setMsg({ ok: false, t: errorMessage(e) }) } finally { setBusy(false); setSure(false) }
  }
  const go = (id: string) => { setSel(id); setSure(false); setMsg(null) }
  return (
    <div className="space-y-4">
      <div className="flex gap-2 overflow-x-auto pb-1" role="tablist" aria-label="Regal">{KINDS.map(({ k, e }) => <button key={k} type="button" role="tab" aria-selected={kind === k} onClick={() => { setKind(k); setSel(null); setSure(false); setMsg(null) }} className={`hub-btn whitespace-nowrap ${kind === k ? '!bg-white !text-slate-950' : ''}`}>{e} {KIND_LABEL[k]}</button>)}</div>
      {shop.error && <p className="text-rose-300" role="alert">{shop.error}</p>}
      {shop.loading && !shop.data && <p className="py-16 text-center text-lg font-bold">Die Bühne wird aufgebaut …</p>}
      {cur && <div className="stage grid grid-cols-1 gap-4 p-5 md:grid-cols-[1.3fr_1fr] md:items-center">
        <div className="stage-beam" aria-hidden />
        <div className="relative flex min-h-[210px] flex-col items-center justify-end">
          <div key={cur.id} className="stage-item mb-3 flex min-h-[80px] w-40 max-w-full items-center justify-center" style={{ zoom: cur.kind === 'theme' ? 1.3 : 1.8 } as React.CSSProperties}><ItemPreview item={cur} name={name} cosmetics={cosmetics} /></div>
          <div className="stage-disc" aria-hidden />
        </div>
        <div className="relative space-y-3">
          <div><p className="text-sm font-bold" style={{ color: rare(cur.price).t ? rare(cur.price).c : '#fbcfe8' }}>{rare(cur.price).t || KIND_LABEL[cur.kind]}</p><h1 className="text-3xl font-black">{cur.name}</h1>{cur.limited != null && <p className="text-sm text-amber-200">{gone ? 'Vergriffen, nur noch im Handel' : `Noch ${cur.limited - (cur.taken ?? 0)} von ${cur.limited}`}</p>}</div>
          {cur.kind !== 'theme' && <div className="flex items-center gap-3 rounded-2xl bg-black/40 p-3"><Avatar name={name} avatarId={cur.kind === 'avatar' ? cur.id : cosmetics.avatar_id} colorId={cur.kind === 'color' ? cur.id : cosmetics.color_id} size={44} /><div className="min-w-0"><p className="text-xs text-white/60">So sehen dich die anderen</p><StyledName name={name} colorId={cur.kind === 'color' ? cur.id : cosmetics.color_id} effectId={cur.kind === 'effect' ? cur.id : cosmetics.effect_id} className="text-lg font-bold" /></div></div>}
          {wearing ? <p className="rounded-2xl bg-emerald-600/40 p-4 text-center text-lg font-black">✓ Angelegt</p>
            : cur.owned ? <button type="button" disabled={busy} onClick={() => void act(false)} className="hub-big w-full !min-h-[60px] !flex-row !items-center !justify-center text-xl font-black">Anlegen</button>
              : special || gone ? <button type="button" onClick={() => nav('/shop')} className="hub-btn w-full !min-h-[56px]">Im großen Shop ansehen</button>
                : miss > 0 ? <p className="rounded-2xl bg-black/45 p-4 text-center font-bold"><CoinIcon size={16} className="inline" /> {cur.price.toLocaleString('de-DE')} Coins<span className="block text-sm font-normal text-white/70">Dir fehlen noch {miss.toLocaleString('de-DE')}.</span></p>
                  : sure ? <div className="grid grid-cols-2 gap-2"><button type="button" onClick={() => setSure(false)} className="hub-btn !min-h-[60px]">Doch nicht</button><button type="button" disabled={busy} onClick={() => void act(true)} className="hub-btn !min-h-[60px] !bg-emerald-500 !text-slate-950">{busy ? 'Moment …' : 'Ja, kaufen!'}</button></div>
                    : <button type="button" onClick={() => setSure(true)} className="hub-big w-full !min-h-[60px] !flex-row !items-center !justify-center gap-2 text-xl font-black"><CoinIcon size={20} /> {cur.price.toLocaleString('de-DE')} kaufen</button>}
          {msg && <p className={`font-bold ${msg.ok ? 'text-emerald-300' : 'text-rose-300'}`} role="status">{msg.t}</p>}
        </div>
      </div>}
      <div className="flex snap-x gap-3 overflow-x-auto px-1 pb-3 pt-2" aria-label="Alle Artikel">{items.map((i) => <button key={i.id} type="button" onClick={() => go(i.id)} aria-pressed={cur?.id === i.id} className="shelf-item flex w-36 shrink-0 flex-col items-center gap-2 rounded-2xl border-2 bg-black/35 p-3" style={{ borderColor: cur?.id === i.id ? '#fff' : rare(i.price).c }}><span className="flex h-20 w-full items-center justify-center overflow-hidden"><ItemPreview item={i} name={name} cosmetics={cosmetics} /></span><b className="w-full truncate text-center text-sm">{i.name}</b><span className="text-xs font-bold text-amber-200">{i.equipped ? 'Angelegt' : i.owned ? 'Gehört dir' : i.plus_only ? 'Mit Plus' : i.claim_only ? 'Zu gewinnen' : `${i.price.toLocaleString('de-DE')} Coins`}</span></button>)}</div>
      <button type="button" onClick={() => nav('/shop')} className="hub-btn">Großer Shop mit Handel und Filtern</button>
    </div>
  )
}
