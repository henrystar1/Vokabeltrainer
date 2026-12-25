import type { LockKey } from '../../services/koins'
import { NAV_ITEMS, STAFF_NAV_ITEM, type NavItem } from '../../lib/navigation'

/** Orte der Stadt und welche Bereiche der Website dort zu finden sind. Jeder Menüpunkt gehört an genau einen Ort (Test in places.test.ts). */
export type PlaceId = 'schule' | 'bank' | 'laden' | 'spielhalle' | 'casino' | 'autohaus' | 'halle' | 'arena' | 'toni' | 'wache' | 'handy'
export interface Place { id: PlaceId; name: string; icon: string; text: string; /** Farben des Fensters */ a: string; b: string; paths: string[] }
export const PLACES: readonly Place[] = [
  { id: 'schule', name: 'Schule', icon: '🏫', text: 'Lernen, Tests, Bücher und Hausaufgaben', a: '#38bdf8', b: '#6366f1', paths: ['/boss', '/lernen', '/test', '/buecher', '/karteikarten', '/hausaufgaben', '/crashkurs', '/ueben', '/abschreiben', '/grammatik', '/unregelmaessig', '/konjugieren', '/genus', '/schnelllesen', '/mathe', '/auswendig', '/suche'] },
  { id: 'laden', name: 'Laden', icon: '🛍️', text: 'Shop, Loot Drop, 3D-Druck und Plus', a: '#f472b6', b: '#a855f7', paths: ['/boutique', '/shop', '/loot', '/advent', '/druckshop', '/plus'] },
  { id: 'bank', name: 'Bank', icon: '🏦', text: 'Aktien kaufen und verkaufen', a: '#fbbf24', b: '#15803d', paths: ['/boerse'] },
  { id: 'spielhalle', name: 'Spielhalle', icon: '🕹️', text: 'Arcade, Online-Spiele, Parkour und Deathrun', a: '#22d3ee', b: '#d946ef', paths: ['/spiele', '/mehrspieler', '/parkour', '/deathrun'] },
  { id: 'casino', name: 'Casino', icon: '🎰', text: 'Alle Glücksspiele und Chips tauschen', a: '#fb7185', b: '#b45309', paths: ['/gambling'] },
  { id: 'autohaus', name: 'Autohaus', icon: '🚗', text: 'Autos kaufen, Tuning, Rennen', a: '#60a5fa', b: '#0f766e', paths: ['/autohaus'] },
  { id: 'halle', name: 'Paintball & Lasertag', icon: '🎨', text: 'Zwei Hallen: gegen Bots oder mit Freunden', a: '#fb923c', b: '#c026d3', paths: ['/paintball', '/lasertag'] },
  { id: 'arena', name: 'Fitnessstudio', icon: '🏆', text: 'Duelle, Sprint, Rangliste und Statistik', a: '#fb923c', b: '#e11d48', paths: ['/duell', '/live-duell', '/sprint', '/rangliste', '/statistik'] },
  { id: 'toni', name: 'Tonis Treffpunkt', icon: '🎯', text: 'Quests und Belohnungen', a: '#facc15', b: '#ea580c', paths: ['/quests'] },
  { id: 'wache', name: 'Polizeiwache', icon: '👮', text: 'Verwaltung für Mods und Admins', a: '#93c5fd', b: '#1e40af', paths: ['/verwaltung'] },
  { id: 'handy', name: 'Handy', icon: '📱', text: 'Chat, Freunde, Profil und Einstellungen', a: '#34d399', b: '#0891b2', paths: ['/chat', '/online', '/brett', '/websites', '/profil', '/einstellungen', '/feedback', '/'] },
]
export const placeOf = (id: PlaceId): Place => PLACES.find((p) => p.id === id)!
/** Punkte, die es nur in der Stadt gibt oder die kein eigener Menüpunkt sind */
const EXTRA: Record<string, { label: string; hub: string; lock?: LockKey; emoji: string }> = {
  '/boss': { label: 'Boss-Kampf', hub: 'Besiege Monster mit Vokabeln', lock: 'learn', emoji: '👾' },
  '/boutique': { label: 'Boutique', hub: 'Ansehen, anprobieren, kaufen', lock: 'shop', emoji: '✨' },
  '/live-duell': { label: 'Live-Duell', hub: 'Gleichzeitig gegeneinander', lock: 'duels', emoji: '⚡' },
  '/paintball': { label: 'Paintball', hub: 'Farbkugeln, zwei Teams, helle Halle', lock: 'games', emoji: '🎨' },
  '/lasertag': { label: 'Lasertag', hub: 'Phaser, Nebel und Neon', lock: 'games', emoji: '🔆' },
}
/** Bunte Symbole für die Kacheln im Spiel */
const EMOJI: Record<string, string> = {
  '/lernen': '🧠', '/test': '📝', '/buecher': '📚', '/karteikarten': '🃏', '/hausaufgaben': '📒', '/crashkurs': '🚀', '/ueben': '🔘', '/abschreiben': '✏️', '/grammatik': '🧩', '/unregelmaessig': '🔀', '/konjugieren': '🗣️', '/genus': '⚖️', '/schnelllesen': '👁️', '/mathe': '➗', '/auswendig': '🥧', '/suche': '🔎',
  '/shop': '🛒', '/loot': '🎁', '/advent': '🎄', '/druckshop': '🖨️', '/plus': '👑', '/boerse': '📈', '/spiele': '👾', '/mehrspieler': '🎲', '/parkour': '🏃', '/deathrun': '💀', '/gambling': '🎰', '/autohaus': '🏎️', '/duell': '⚔️', '/sprint': '⏱️', '/rangliste': '🏆', '/statistik': '📊', '/quests': '🎯', '/verwaltung': '🛠️',
  '/chat': '💬', '/online': '👥', '/brett': '📌', '/websites': '🌐', '/profil': '🙂', '/einstellungen': '⚙️', '/feedback': '💡', '/': '🏠',
}
export interface WorldItem { to: string; label: string; hub: string; emoji: string; lock?: LockKey; langs?: string[] }
const navOf = (to: string): NavItem | undefined => (to === STAFF_NAV_ITEM.to ? STAFF_NAV_ITEM : NAV_ITEMS.find((i) => i.to === to))
/** Was gibt es an einem Ort? Gesperrtes und nicht passende Sprachen fehlen. */
export function itemsAt(id: PlaceId, locked: ReadonlySet<LockKey>, language: string, staff: boolean): WorldItem[] {
  if (id === 'wache' && !staff) return []
  return placeOf(id).paths.flatMap((to): WorldItem[] => {
    const x = EXTRA[to], n = navOf(to), it: WorldItem | null = x ? { to, label: x.label, hub: x.hub, emoji: x.emoji, lock: x.lock } : n ? { to, label: to === '/' ? 'Übersicht' : n.label, hub: n.hub ?? (to === '/boerse' ? 'Aktien kaufen und verkaufen' : ''), emoji: EMOJI[to] ?? '✦', lock: n.lock, langs: n.langs } : null
    return !it || (it.lock && locked.has(it.lock)) || (it.langs && !it.langs.includes(language)) ? [] : [it]
  })
}
/** App-Suche im Handy: Name zuerst, dann Wortanfänge in Beschreibung und Ort, dann alles andere */
export function searchApps<T extends { i: { label: string; hub: string }; p: { name: string } }>(list: readonly T[], key: string): T[] {
  const rank = ({ i, p }: T) => { const l = i.label.toLowerCase(), all = `${l} ${i.hub} ${p.name}`.toLowerCase(); return l.startsWith(key) ? 0 : ` ${all}`.includes(` ${key}`) ? 1 : all.includes(key) ? 2 : 9 }
  return list.map((x) => ({ x, r: rank(x) })).filter((q) => q.r < 9).sort((a, b) => a.r - b.r).map((q) => q.x)
}
/** Zu welchem Ort gehört eine Adresse? Auch Unterseiten (/duell/abc); unbekannt = Handy */
export function placeOfPath(path: string): PlaceId {
  let best: PlaceId = 'handy', len = 0
  for (const p of PLACES) for (const q of p.paths) if (q !== '/' && (path === q || path.startsWith(`${q}/`)) && q.length > len) { best = p.id; len = q.length }
  if (!len) { if (path === '/spielen') return 'spielhalle'; if (path === '/laden') return 'laden'; if (path.startsWith('/team') || path.startsWith('/laeufe')) return 'spielhalle' }
  return best
}
