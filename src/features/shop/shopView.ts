import type { ShopItem } from '../../types'

/** Ordnung im Shop: alle Artikel einer Art in einer Liste – limitierte und Jubiläums-Artikel stehen normal dazwischen. */
export type ShopFilter = 'alle' | 'mein' | 'neu' | 'kaufbar' | 'limitiert'
export type ShopSort = 'shop' | 'auf' | 'ab' | 'name'
export const FILTERS: Array<{ id: ShopFilter; label: string }> = [{ id: 'alle', label: 'Alle' }, { id: 'mein', label: 'Gehört mir' }, { id: 'neu', label: 'Fehlt mir' }, { id: 'kaufbar', label: 'Kann ich kaufen' }, { id: 'limitiert', label: 'Limitiert' }]
export const U100_IDS = ['tag_u100', 'theme_u100_gold', 'theme_u100']
/** Gratis-Artikel haben in der Datenbank teils den Platzhalter-Preis 1 */
const priceOf = (i: ShopItem): number => (U100_IDS.includes(i.id) || i.claim_only ? 0 : i.price)
export function shopView(list: ShopItem[], filter: ShopFilter, sort: ShopSort, balance: number): ShopItem[] {
  const lim = (i: ShopItem) => i.limited != null || i.id === 'tag_u100' || i.id === 'theme_u100_gold', sold = (i: ShopItem) => !i.owned && i.limited != null && (i.taken ?? 0) >= i.limited
  const out = list.filter((i) => filter === 'alle' || (filter === 'mein' ? i.owned : filter === 'neu' ? !i.owned : filter === 'limitiert' ? lim(i) : !i.owned && !i.plus_only && !i.claim_only && !sold(i) && i.price <= balance))
  const name = (a: ShopItem, b: ShopItem) => a.name.localeCompare(b.name, 'de')
  // „Empfohlen“: nach Preis eingereiht, nur Vergriffenes steht am Ende
  const cmp: Record<ShopSort, (a: ShopItem, b: ShopItem) => number> = { shop: (a, b) => Number(sold(a)) - Number(sold(b)) || priceOf(a) - priceOf(b) || name(a, b), auf: (a, b) => priceOf(a) - priceOf(b) || name(a, b), ab: (a, b) => priceOf(b) - priceOf(a) || name(a, b), name }
  return out.sort(cmp[sort])
}
