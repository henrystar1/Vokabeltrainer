import type { CSSProperties } from 'react'
import type { Role, ShopKind } from '../../types'
import { customNameColor, customTheme, getCustom } from './custom'

/**
 * Aussehen der Shop-Artikel. Die Datenbank kennt nur ID, Name und Preis;
 * wie ein Artikel aussieht, steht hier (Schlüssel = Artikel-ID).
 */

export const AVATARS: Record<string, string> = {
  avatar_rocket: '🚀',
  avatar_cat: '🐱',
  avatar_fox: '🦊',
  avatar_panda: '🐼',
  avatar_owl: '🦉',
  avatar_robot: '🤖',
  avatar_alien: '👽',
  avatar_octopus: '🐙',
  avatar_ghost: '👻',
  avatar_unicorn: '🦄',
  avatar_lion: '🦁',
  avatar_dragon: '🐲',
  avatar_wizard: '🧙',
  avatar_ninja: '🥷',
  avatar_crown: '👑',
  avatar_diamond: '💎',
  // Vokabeltrainer +
  avatar_plus_stern: '🌟',
  avatar_plus_kristall: '🔮',
  avatar_plus_supernova: '💥',
  avatar_plus_portal: '🌀',
  avatar_plus_aurora: '🌌',
  avatar_plus_galaxie: '🪐',
}

/** Namensfarben: Einzelfarbe oder Verlauf. */
export const NAME_COLORS: Record<string, { solid?: string; gradient?: string }> = {
  color_cyan: { solid: '#22d3ee' },
  color_pink: { solid: '#f472b6' },
  color_emerald: { solid: '#34d399' },
  color_orange: { solid: '#fb923c' },
  color_violet: { solid: '#a78bfa' },
  color_gold: { solid: '#fbbf24' },
  color_rose: { solid: '#fb7185' },
  color_lime: { solid: '#a3e635' },
  color_sunset: { gradient: 'linear-gradient(90deg,#f97316,#ec4899,#8b5cf6)' },
  color_ocean: { gradient: 'linear-gradient(90deg,#22d3ee,#3b82f6,#6366f1)' },
  color_candy: { gradient: 'linear-gradient(90deg,#f9a8d4,#c4b5fd,#93c5fd)' },
  color_void: { gradient: 'linear-gradient(90deg,#1d4ed8,#38bdf8,#e0f2fe,#38bdf8,#1d4ed8)' },
  color_aurora: { gradient: 'linear-gradient(90deg,#34d399,#22d3ee,#a78bfa,#f472b6)' },
  // Vokabeltrainer +
  color_plus_nordlicht: { gradient: 'linear-gradient(90deg,#34d399,#06b6d4,#8b5cf6,#d946ef,#34d399)' },
  color_plus_rosegold: { gradient: 'linear-gradient(90deg,#fda4af,#fde68a,#fb7185,#fcd9b6)' },
  color_plus_eis: { gradient: 'linear-gradient(90deg,#e0f2fe,#7dd3fc,#ffffff,#a5f3fc)' },
  color_plus_lava: { gradient: 'linear-gradient(90deg,#fde047,#fb923c,#ef4444,#7f1d1d,#ef4444,#fb923c)' },
  color_plus_galaxie: { gradient: 'linear-gradient(90deg,#818cf8,#c084fc,#f472b6,#22d3ee,#818cf8)' },
  color_plus_hologramm: { gradient: 'linear-gradient(90deg,#a7f3d0,#67e8f9,#c4b5fd,#fbcfe8,#fde68a,#a7f3d0)' },
}

/** Effekt-Artikel → CSS-Klasse (Definition in index.css). */
export const EFFECT_CLASSES: Record<string, string> = {
  effect_glow: 'fx-glow',
  effect_pulse: 'fx-pulse',
  effect_float: 'fx-float',
  effect_sparkle: 'fx-sparkle',
  effect_neon: 'fx-neon',
  effect_shimmer: 'fx-shimmer',
  effect_rainbow: 'fx-rainbow',
  effect_fire: 'fx-fire',
  effect_zocker: 'fx-zocker',
  // Nur für Mods/Admins
  effect_mod_aura: 'fx-mod-aura',
  effect_mod_bolt: 'fx-mod-bolt',
  effect_admin_royal: 'fx-admin-royal',
  effect_admin_void: 'fx-admin-void',
  effect_vortex: 'fx-vortex',
  effect_piano: 'fx-piano',
  effect_bike: 'fx-bike',
  effect_frog: 'fx-frog',
  // Vokabeltrainer +
  effect_plus_glanz: 'fx-plus-glanz',
  effect_plus_blitz: 'fx-plus-blitz',
  effect_plus_hologramm: 'fx-plus-hologramm',
}

/** Spender-Tags aus dem Shop (Klasse in index.css). */
export const TAGS: Record<string, { label: string; className: string }> = {
  tag_supporter: { label: 'Unterstützer', className: 'tag-supporter' },
  tag_big: { label: 'Big Spender', className: 'tag-big' },
  tag_master: { label: 'Master Spender', className: 'tag-master' },
  tag_legend: { label: 'Legende', className: 'tag-legend' },
  tag_king: { label: 'Coin-König', className: 'tag-king' },
  tag_gg: { label: 'GG', className: 'tag-gg' },
  tag_hot: { label: 'HOT', className: 'tag-hot' },
  tag_vip: { label: 'VIP', className: 'tag-vip' },
  tag_og: { label: 'OG', className: 'tag-og' },
  tag_star: { label: '★', className: 'tag-star' },
  tag_pro: { label: 'PRO', className: 'tag-pro' },
  tag_mvp: { label: 'MVP', className: 'tag-mvp' },
  tag_elite: { label: 'ELITE', className: 'tag-elite' },
  tag_plus: { label: '+', className: 'tag-plus' },
  // Update 100 (begrenzt: die ersten 10)
  tag_u100: { label: '100', className: 'tag-u100' },
  tag_u200: { label: 'Goldjäger', className: 'tag-u100' },
  // Limitiert (je 4 Stück)
  tag_ltd_phoenix: { label: 'PHÖNIX', className: 'tag-phoenix' },
  tag_ltd_glitch: { label: 'GL1TCH', className: 'tag-glitch' },
  tag_ltd_frost: { label: 'FROST', className: 'tag-frost' },
  tag_ltd_royal: { label: '♛ KRONE', className: 'tag-royal' },
  tag_ltd_neon: { label: 'NEON', className: 'tag-neon' },
}

/** Automatische Rollen-Tags (nicht kaufbar). */
export const ROLE_TAGS: Partial<Record<Role, { label: string; className: string }>> = {
  mod: { label: 'MOD', className: 'tag-mod' },
  alphamod: { label: 'MOD', className: 'tag-alphamod' },
  admin: { label: 'ADMIN', className: 'tag-admin' },
}

/** Rahmenfarbe um den Namen in der Rangliste = Hauptfarbe des gewählten Designs (Standarddesign: kein Rahmen). */
export function themeFrameColor(themeId: string | null | undefined): string | null {
  if (!themeId || themeId === DEFAULT_THEME) return null
  return resolveTheme(themeId)?.cyan ?? null
}

/** Eingebautes oder eigenes Design nach ID. */
export function resolveTheme(themeId: string | null | undefined): ThemePalette | undefined {
  if (!themeId) return undefined
  if (THEMES[themeId]) return THEMES[themeId]
  const c = getCustom(themeId)
  return c && c.kind === 'theme' ? customTheme(c) : undefined
}

export function nameColorStyle(colorId: string | null | undefined): { className: string; style: CSSProperties } {
  const c = colorId ? NAME_COLORS[colorId] : undefined
  if (!c) {
    const own = getCustom(colorId)
    return own && own.kind === 'color' ? customNameColor(own) : { className: '', style: {} }
  }
  if (c.gradient) return { className: 'bg-clip-text text-transparent', style: { backgroundImage: c.gradient } }
  return { className: '', style: { color: c.solid } }
}

export type Decor = 'stars' | 'bubbles' | 'petals' | 'confetti' | 'fireflies' | 'code' | 'sparkles' | 'blackhole' | 'mountains' | 'football' | 'food' | 'balloons' | 'fireworks'

export interface ThemePalette {
  /** Hex-Werte der Hintergrundtöne (dunkel → heller). */
  s950: string
  s900: string
  s800: string
  s700: string
  s600: string
  cyan: string
  violet: string
  blue: string
  decor: Decor
  /** Farben der Dekoration. */
  decorColors: string[]
  /** Vorschau-Verlauf im Shop. */
  preview: string
  /** Sondereffekt für alle Knöpfe: Glanz oder durchlaufender Regenbogen. */
  fx?: 'shine' | 'rainbow' | 'hue' | 'hole' | 'alps' | 'pitch' | 'tavern'
}

export const DEFAULT_THEME = 'theme_space'

export const THEMES: Record<string, ThemePalette> = {
  // Vokabeltrainer +
  theme_plus_mitternacht: {
    s950: '#060616', s900: '#0b0b24', s800: '#12123a', s700: '#1c1b55', s600: '#2a2878',
    cyan: '#c084fc', violet: '#818cf8', blue: '#38bdf8',
    decor: 'sparkles', decorColors: ['#e9d5ff', '#a5b4fc', '#67e8f9'], preview: 'linear-gradient(135deg,#060616,#2a2878 50%,#c084fc,#38bdf8)', fx: 'shine',
  },
  theme_plus_glut: {
    s950: '#14070a', s900: '#1e0b10', s800: '#2e1018', s700: '#481826', s600: '#66223a',
    cyan: '#fb7185', violet: '#f59e0b', blue: '#f472b6',
    decor: 'fireflies', decorColors: ['#fdba74', '#fb7185', '#fde68a'], preview: 'linear-gradient(135deg,#14070a,#66223a 50%,#fb7185,#f59e0b)', fx: 'hue',
  },
  theme_plus_nebel: {
    s950: '#0a0716', s900: '#120b26', s800: '#1c1238', s700: '#2d1b5a', s600: '#43287f',
    cyan: '#f0abfc', violet: '#a78bfa', blue: '#67e8f9',
    decor: 'sparkles', decorColors: ['#f5d0fe', '#c4b5fd', '#a5f3fc'], preview: 'linear-gradient(135deg,#0a0716,#43287f 45%,#f0abfc,#67e8f9)', fx: 'hue',
  },
  theme_plus_cyber: {
    s950: '#020a0a', s900: '#041413', s800: '#072423', s700: '#0b3a37', s600: '#10524d',
    cyan: '#2dfcc4', violet: '#f0abfc', blue: '#22d3ee',
    decor: 'stars', decorColors: ['#2dfcc4', '#f0abfc', '#67e8f9'], preview: 'linear-gradient(135deg,#020a0a,#10524d 50%,#2dfcc4,#f0abfc)', fx: 'rainbow',
  },
  theme_space: {
    s950: '#05070f', s900: '#080c1a', s800: '#0d1326', s700: '#141c36', s600: '#1d2747',
    cyan: '#22d3ee', violet: '#8b5cf6', blue: '#3b82f6',
    decor: 'stars', decorColors: ['#e2e8f0'], preview: 'linear-gradient(135deg,#05070f,#1d2747 60%,#8b5cf6)',
  },
  theme_mono: {
    s950: '#0a0a0a', s900: '#111111', s800: '#171717', s700: '#222222', s600: '#2e2e2e',
    cyan: '#e5e5e5', violet: '#a3a3a3', blue: '#d4d4d4',
    decor: 'stars', decorColors: ['#a3a3a3'], preview: 'linear-gradient(135deg,#0a0a0a,#2e2e2e 60%,#e5e5e5)',
  },
  theme_ocean: {
    s950: '#03121c', s900: '#061c2b', s800: '#0a2a40', s700: '#0f3a57', s600: '#164c70',
    cyan: '#2dd4bf', violet: '#38bdf8', blue: '#0ea5e9',
    decor: 'bubbles', decorColors: ['#7dd3fc', '#5eead4'], preview: 'linear-gradient(135deg,#03121c,#164c70 60%,#2dd4bf)',
  },
  theme_forest: {
    s950: '#06100a', s900: '#0a1a10', s800: '#0f2718', s700: '#163a24', s600: '#1f4f31',
    cyan: '#86efac', violet: '#4ade80', blue: '#a3e635',
    decor: 'fireflies', decorColors: ['#fde68a', '#bef264'], preview: 'linear-gradient(135deg,#06100a,#1f4f31 60%,#86efac)',
  },
  theme_sunset: {
    s950: '#150a10', s900: '#1f0e16', s800: '#2e1420', s700: '#431d2c', s600: '#5c2838',
    cyan: '#fb923c', violet: '#f43f5e', blue: '#f59e0b',
    decor: 'stars', decorColors: ['#fed7aa', '#fecdd3'], preview: 'linear-gradient(135deg,#150a10,#5c2838 55%,#fb923c)',
  },
  theme_sakura: {
    s950: '#140a12', s900: '#1d0f1a', s800: '#2b1626', s700: '#3f2038', s600: '#552b4c',
    cyan: '#f9a8d4', violet: '#d8b4fe', blue: '#fda4af',
    decor: 'petals', decorColors: ['#fbcfe8', '#f9a8d4', '#fecdd3'], preview: 'linear-gradient(135deg,#140a12,#552b4c 55%,#f9a8d4)',
  },
  theme_party: {
    s950: '#0f0720', s900: '#170b30', s800: '#221046', s700: '#321863', s600: '#44217f',
    cyan: '#22d3ee', violet: '#e879f9', blue: '#facc15',
    decor: 'confetti', decorColors: ['#f472b6', '#22d3ee', '#facc15', '#a3e635', '#c084fc'], preview: 'linear-gradient(135deg,#0f0720,#44217f 50%,#e879f9,#facc15)',
  },
  theme_candy: {
    s950: '#150b1c', s900: '#1e1028', s800: '#2c1639', s700: '#3f2053', s600: '#552b6e',
    cyan: '#f9a8d4', violet: '#a5b4fc', blue: '#7dd3fc',
    decor: 'bubbles', decorColors: ['#fbcfe8', '#c7d2fe', '#bae6fd'], preview: 'linear-gradient(135deg,#150b1c,#552b6e 50%,#f9a8d4,#7dd3fc)',
  },
  theme_neon: {
    s950: '#050510', s900: '#0a0a1c', s800: '#10102c', s700: '#1a1a45', s600: '#26266a',
    cyan: '#00f5ff', violet: '#ff2bd6', blue: '#7c3aed',
    decor: 'sparkles', decorColors: ['#00f5ff', '#ff2bd6'], preview: 'linear-gradient(135deg,#050510,#26266a 50%,#ff2bd6,#00f5ff)',
  },
  theme_matrix: {
    s950: '#010a04', s900: '#021208', s800: '#04200f', s700: '#07331a', s600: '#0b4a27',
    cyan: '#4ade80', violet: '#22c55e', blue: '#86efac',
    decor: 'code', decorColors: ['#22c55e'], preview: 'linear-gradient(135deg,#010a04,#0b4a27 60%,#4ade80)',
  },
  theme_aurora: {
    s950: '#04101a', s900: '#071a24', s800: '#0b2733', s700: '#10394a', s600: '#175066',
    cyan: '#34d399', violet: '#a78bfa', blue: '#22d3ee',
    decor: 'stars', decorColors: ['#a7f3d0', '#ddd6fe'], preview: 'linear-gradient(135deg,#04101a,#175066 45%,#34d399,#a78bfa)',
  },
  theme_gold: {
    s950: '#0e0b04', s900: '#171207', s800: '#241c0a', s700: '#37290e', s600: '#4d3a14',
    cyan: '#fbbf24', violet: '#f59e0b', blue: '#fcd34d',
    decor: 'sparkles', decorColors: ['#fde68a', '#fbbf24'], preview: 'linear-gradient(135deg,#0e0b04,#4d3a14 55%,#fbbf24)',
  },
  theme_lava: {
    s950: '#140503', s900: '#1f0a05', s800: '#2e0f08', s700: '#45170c', s600: '#5e2210',
    cyan: '#fb923c', violet: '#ef4444', blue: '#fbbf24',
    decor: 'sparkles', decorColors: ['#fb923c', '#ef4444', '#fde68a'], preview: 'linear-gradient(135deg,#140503,#5e2210 50%,#ef4444,#fb923c)',
  },
  theme_ice: {
    s950: '#040d16', s900: '#07151f', s800: '#0b2230', s700: '#12354a', s600: '#1b4d69',
    cyan: '#a5f3fc', violet: '#93c5fd', blue: '#e0f2fe',
    decor: 'stars', decorColors: ['#e0f2fe', '#a5f3fc'], preview: 'linear-gradient(135deg,#040d16,#1b4d69 50%,#a5f3fc,#e0f2fe)',
  },
  theme_cyber: {
    s950: '#0a0a02', s900: '#121204', s800: '#1c1c06', s700: '#2d2d0a', s600: '#444410',
    cyan: '#facc15', violet: '#22d3ee', blue: '#f472b6',
    decor: 'code', decorColors: ['#facc15', '#22d3ee'], preview: 'linear-gradient(135deg,#0a0a02,#444410 45%,#facc15,#22d3ee)',
  },
  theme_royal: {
    s950: '#0b0618', s900: '#120a26', s800: '#1b1038', s700: '#2a1856', s600: '#3b2275',
    cyan: '#fbbf24', violet: '#a78bfa', blue: '#f0abfc',
    decor: 'sparkles', decorColors: ['#fbbf24', '#c4b5fd'], preview: 'linear-gradient(135deg,#0b0618,#3b2275 50%,#a78bfa,#fbbf24)',
  },
  theme_mint: {
    s950: '#03130f', s900: '#061d17', s800: '#0a2b23', s700: '#10413a', s600: '#185a50',
    cyan: '#6ee7b7', violet: '#5eead4', blue: '#bef264',
    decor: 'bubbles', decorColors: ['#a7f3d0', '#99f6e4'], preview: 'linear-gradient(135deg,#03130f,#185a50 50%,#6ee7b7,#bef264)',
  },
  theme_vapor: {
    s950: '#0f0420', s900: '#190733', s800: '#260c4d', s700: '#3a1273', s600: '#521a9c',
    cyan: '#22d3ee', violet: '#f472b6', blue: '#c084fc',
    decor: 'bubbles', decorColors: ['#f472b6', '#22d3ee', '#c084fc'], preview: 'linear-gradient(135deg,#0f0420,#521a9c 45%,#f472b6,#22d3ee)',
  },
  theme_shine: {
    s950: '#0c0a04', s900: '#161208', s800: '#231c0c', s700: '#382c12', s600: '#52411a',
    cyan: '#fcd34d', violet: '#fbbf24', blue: '#fde68a', fx: 'shine',
    decor: 'sparkles', decorColors: ['#fef3c7', '#fcd34d'], preview: 'linear-gradient(110deg,#0c0a04,#52411a 30%,#fff7d6 48%,#fcd34d 55%,#52411a 75%)',
  },
  theme_chroma: {
    s950: '#05080f', s900: '#0a0f1d', s800: '#111a30', s700: '#1b2848', s600: '#283a66',
    cyan: '#22d3ee', violet: '#a78bfa', blue: '#3b82f6', fx: 'hue',
    decor: 'sparkles', decorColors: ['#e0f2fe', '#fbcfe8', '#d9f99d'], preview: 'linear-gradient(90deg,#0ea5e9,#8b5cf6,#ec4899,#f59e0b,#22c55e,#0ea5e9)',
  },
  theme_blackhole: {
    s950: '#010103', s900: '#03040b', s800: '#070a18', s700: '#0d1230', s600: '#161d4a',
    cyan: '#7dd3fc', violet: '#818cf8', blue: '#38bdf8', fx: 'hole',
    decor: 'blackhole', decorColors: ['#e0f2fe', '#7dd3fc', '#818cf8'], preview: 'radial-gradient(circle at 50% 50%,#000 0 17%,#e0f2fe 19%,#38bdf8 27%,#312e81 48%,#010103 75%)',
  },
  theme_mountain: {
    s950: '#040c1e', s900: '#071230', s800: '#0c1c46', s700: '#142c66', s600: '#1f4088',
    cyan: '#7dd3fc', violet: '#818cf8', blue: '#bae6fd', fx: 'alps',
    decor: 'mountains', decorColors: ['#fff7ed', '#fdba74', '#f472b6'], preview: 'linear-gradient(180deg,#04122e 0%,#0f3b8a 38%,#8fd0ff 62%,#34609f 63%,#14316a 82%,#030b21 100%)',
  },
  theme_football: {
    s950: '#03110a', s900: '#061a0f', s800: '#0b2616', s700: '#12381f', s600: '#1c5130',
    cyan: '#4ade80', violet: '#facc15', blue: '#f8fafc', fx: 'pitch',
    decor: 'football', decorColors: ['#f8fafc', '#4ade80', '#facc15'], preview: 'linear-gradient(180deg,#041322 0%,#0b2a3a 38%,#1f7a3d 40%,#16602f 62%,#0f4a24 100%)',
  },
  theme_food: {
    s950: '#120804', s900: '#1a0d07', s800: '#2a160c', s700: '#3d2113', s600: '#57301a',
    cyan: '#fbbf24', violet: '#ef4444', blue: '#fde68a', fx: 'tavern',
    decor: 'food', decorColors: ['#fbbf24', '#ef4444', '#fde68a'], preview: 'repeating-linear-gradient(90deg,rgba(190,24,40,.55) 0 12px,rgba(255,255,255,.1) 12px 24px),linear-gradient(180deg,#3d1a0c,#1a0d07)',
  },
  // Update 100: für alle (Luftballons) und begrenzt (goldenes Feuerwerk)
  theme_u100: {
    s950: '#07091f', s900: '#0c1030', s800: '#141a48', s700: '#202a66', s600: '#2d3a88',
    cyan: '#fbbf24', violet: '#f472b6', blue: '#22d3ee', fx: 'shine',
    decor: 'balloons', decorColors: ['#f43f5e', '#f59e0b', '#22d3ee'], preview: 'radial-gradient(circle at 25% 70%,#f43f5e 0 9%,transparent 10%),radial-gradient(circle at 55% 45%,#22d3ee 0 10%,transparent 11%),radial-gradient(circle at 80% 68%,#f59e0b 0 9%,transparent 10%),linear-gradient(180deg,#0c1030,#2d3a88)',
  },
  theme_u100_gold: {
    s950: '#0a0703', s900: '#120c04', s800: '#1c1306', s700: '#2d1f09', s600: '#45300d',
    cyan: '#fde047', violet: '#f97316', blue: '#fff7ed', fx: 'shine',
    decor: 'fireworks', decorColors: ['#fde047', '#f97316', '#fff7ed'], preview: 'radial-gradient(circle at 30% 35%,#fde047 0 3%,transparent 4%),radial-gradient(circle at 72% 28%,#f97316 0 3%,transparent 4%),radial-gradient(circle at 58% 62%,#fff7ed 0 2.5%,transparent 3.5%),linear-gradient(100deg,#1c1306 20%,#a16207 48%,#fde047 52%,#1c1306 80%)',
  },
  // Limitiert (je 4 Stück)
  theme_ltd_polar: {
    s950: '#020c14', s900: '#04141f', s800: '#08293a', s700: '#0f4a5c', s600: '#17707a',
    cyan: '#5eead4', violet: '#c084fc', blue: '#7dd3fc', fx: 'rainbow',
    decor: 'sparkles', decorColors: ['#5eead4', '#c084fc', '#a5f3fc'], preview: 'linear-gradient(160deg,#020c14 10%,#0f766e 40%,#5eead4 55%,#a855f7 75%,#020c14)',
  },
  theme_ltd_void: {
    s950: '#000000', s900: '#050308', s800: '#0c0714', s700: '#1a0f2e', s600: '#2b1850',
    cyan: '#e9d5ff', violet: '#a855f7', blue: '#6366f1', fx: 'shine',
    decor: 'blackhole', decorColors: ['#f5f3ff', '#a855f7', '#4338ca'], preview: 'radial-gradient(circle at 50% 50%,#000 0 20%,#f5f3ff 22%,#a855f7 32%,#2b1850 55%,#000 80%)',
  },
  theme_ltd_sakura: {
    s950: '#14070d', s900: '#1f0b14', s800: '#3a1424', s700: '#5c2038', s600: '#862f52',
    cyan: '#fbcfe8', violet: '#f472b6', blue: '#fda4af', fx: 'shine',
    decor: 'petals', decorColors: ['#fbcfe8', '#f9a8d4', '#fff1f2'], preview: 'radial-gradient(circle at 30% 40%,#fbcfe8 0 5%,transparent 6%),radial-gradient(circle at 70% 65%,#f9a8d4 0 4%,transparent 5%),linear-gradient(160deg,#1f0b14,#862f52)',
  },
  theme_ltd_lava: {
    s950: '#120503', s900: '#1c0805', s800: '#34100a', s700: '#5a1a0d', s600: '#8a2a10',
    cyan: '#fdba74', violet: '#ef4444', blue: '#facc15', fx: 'shine',
    decor: 'fireflies', decorColors: ['#f97316', '#ef4444', '#fde047'], preview: 'radial-gradient(circle at 50% 100%,#fde047 0 12%,#f97316 28%,#7f1d1d 60%,#120503 90%)',
  },
  theme_ltd_matrix: {
    s950: '#000a03', s900: '#00140a', s800: '#02240f', s700: '#053d19', s600: '#0a5c26',
    cyan: '#4ade80', violet: '#86efac', blue: '#22c55e', fx: 'rainbow',
    decor: 'code', decorColors: ['#4ade80', '#22c55e', '#bbf7d0'], preview: 'repeating-linear-gradient(90deg,#00140a 0 6px,#0a5c26 6px 7px),linear-gradient(180deg,#000a03,#053d19)',
  },
  theme_rainbow: {
    s950: '#07060f', s900: '#0d0b1c', s800: '#161230', s700: '#231d4d', s600: '#322a70',
    cyan: '#22d3ee', violet: '#e879f9', blue: '#facc15', fx: 'rainbow',
    decor: 'confetti', decorColors: ['#f43f5e', '#f59e0b', '#84cc16', '#22d3ee', '#8b5cf6'], preview: 'linear-gradient(90deg,#f43f5e,#f59e0b,#84cc16,#22d3ee,#8b5cf6)',
  },
}

export const KIND_LABEL: Record<ShopKind, string> = {
  avatar: 'Profilbilder',
  color: 'Namensfarben',
  effect: 'Effekte',
  theme: 'Designs',
  tag: 'Tags',
}

export function hexToTriplet(hex: string): string {
  const h = hex.replace('#', '')
  const n = parseInt(h, 16)
  return `${(n >> 16) & 255} ${(n >> 8) & 255} ${n & 255}`
}

/** HSL (Grad, %, %) → "r g b" für die CSS-Variablen. */
export function hslTriplet(h: number, sat: number, light: number): string {
  const s = sat / 100
  const l = light / 100
  const k = (n: number) => (n + h / 30) % 12
  const a = s * Math.min(l, 1 - l)
  const f = (n: number) => Math.round(255 * (l - a * Math.max(-1, Math.min(k(n) - 3, Math.min(9 - k(n), 1)))))
  return `${f(0)} ${f(8)} ${f(4)}`
}
