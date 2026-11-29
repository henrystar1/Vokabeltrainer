/** Domain-Typen. Die Feldnamen folgen den Antworten der Datenbankfunktionen (snake_case). */

export type Direction = 'forward' | 'backward' // forward = Deutsch → Fremdsprache

export interface BookSummary {
  id: string
  name: string
  language: string
  description: string | null
  created_at: string
  unit_count: number
  page_count: number
  vocab_count: number
  mastery_percent: number
  is_public: boolean
  is_mine: boolean
  /** Anzahl der für mich aktivierten Vokabeln. */
  active_count: number
}

/** Öffentliches ("Online") Buch, das Admins/Mods veröffentlicht haben. */
export interface PublicBook {
  id: string
  name: string
  language: string
  description: string | null
  created_at: string
  published_at: string | null
  published_by_name: string | null
  unit_count: number
  page_count: number
  vocab_count: number
  mastery_percent: number
  in_library: boolean
  is_mine: boolean
  /** Preis in Coins (0 = kostenlos). */
  price: number
  /** Schon gekauft bzw. frei verfügbar. */
  purchased: boolean
}

export type Role = 'user' | 'mod' | 'alphamod' | 'admin'

export interface Cosmetics {
  avatar_id: string | null
  color_id: string | null
  effect_id: string | null
}

/** Alles, was bei einem Namen zusätzlich angezeigt wird (Rangliste, Profil, Seitenleiste). */
export interface Flair extends Cosmetics {
  role?: Role
  tag_id?: string | null
  theme_id?: string | null
}

export interface Profile extends Cosmetics {
  display_name: string
  role: Role
  blocked: boolean
  /** false: neues Konto wartet auf die Freischaltung durch einen Admin */
  approved: boolean
  theme_id: string | null
  tag_id: string | null
  tags_hidden: boolean
  hide_presence: boolean
}

export type ReviewStatus = 'open' | 'done' | 'dismissed'

export interface VocabSnapshot {
  german: string
  german_alts: string[]
  translations: string[]
}

export interface ReviewRequest {
  id: string
  status: ReviewStatus
  message: string
  created_at: string
  book_id: string
  book_name: string
  language: string
  vocabulary_id: string | null
  requested_by_name: string | null
  /** Stand der Vokabel zum Zeitpunkt der Anfrage. */
  snapshot: VocabSnapshot
  /** Aktueller Stand; null, wenn die Vokabel inzwischen ersetzt oder gelöscht wurde. */
  current: VocabSnapshot | null
  unit_number: number | null
  page_number: number | null
  resolved_by_name: string | null
  resolved_at: string | null
  resolution_note: string | null
}

export interface AdminUser {
  user_id: string
  display_name: string
  email: string | null
  role: Role
  blocked: boolean
  /** false: wartet auf Freischaltung (fehlt, solange Migration 0061 nicht eingespielt ist) */
  approved?: boolean
  created_at: string
  last_sign_in_at: string | null
  book_count: number
  public_book_count: number
  vocab_count: number
  progress_count: number
  session_count: number
  answer_count: number
  approx_bytes: number
  koins: number
}

export interface AdminBook {
  id: string
  name: string
  language: string
  is_public: boolean
  created_at: string
  page_count: number
  vocab_count: number
  approx_bytes: number
}

export interface OutlinePage {
  page_id: string
  page_number: number
  vocab_count: number
  active_count: number
}

export interface OutlineUnit {
  unit_id: string
  unit_number: number
  name: string | null
  pages: OutlinePage[]
}

/** Eine Vokabel an einer Stelle im Buch (dieselbe Vokabel kann mehrfach vorkommen). */
export interface BookEntry {
  placement_id: string
  vocabulary_id: string
  german: string
  /** Weitere gleichwertige deutsche Lösungen. */
  german_alts: string[]
  translations: string[]
  unit_number: number
  page_number: number
  position: number
  order: number
}

export interface PageEntry {
  placement_id: string
  vocabulary_id: string
  german: string
  german_alts: string[]
  position: number
  translations: string[]
}

export interface PageData {
  page: { page_id: string; unit_number: number } | null
  entries: PageEntry[]
}

export interface SaveEntryResult {
  placement_id: string
  vocabulary_id: string
  german: string
  german_alts: string[]
  merged: boolean
  position: number
  translations: string[]
}

export interface PoolVocab {
  vocabulary_id: string
  book_id: string
  german: string
  german_alts: string[]
  translations: string[]
  level: number
  /** Zeitpunkt der letzten Antwort (für Wartezeiten). */
  last_at?: string | null
}

export interface SearchResult {
  placement_id: string
  vocabulary_id: string
  german: string
  german_alts: string[]
  translations: string[]
  book_id: string
  book_name: string
  language: string
  unit_number: number
  page_number: number
}

export interface LanguageDefault { words_per_round: number; direction_to_foreign: boolean; direction_to_german: boolean }

export interface UserSettings {
  learn_language: string
  direction_to_foreign: boolean
  direction_to_german: boolean
  words_per_round: number
  case_sensitive: boolean
  /** Falsche Vokabeln am Ende so oft wiederholen, bis alle richtig sind. */
  repeat_until_correct: boolean
  /** Pro Sprache gemerkt: Abfragen pro Runde und Richtung (Schlüssel = Sprachcode). */
  language_defaults?: Record<string, LanguageDefault>
  /** Kleine Hinweise am Rand: bei @-Erwähnung im Chat. */
  notify_mentions: boolean
  /** … bei jeder neuen Chat-Nachricht. */
  notify_chat: boolean
  /** … wenn ein 3D-Druck fertig ist. */
  notify_print: boolean
  /** … wenn jemand online kommt. */
  notify_online: NotifyOnline
  /** Nachrichten vom Team: als Fenster (wie bisher) oder sofort als Hinweis am Rand. */
  notify_dm: NotifyDm
}

export type NotifyDm = 'window' | 'edge'

export type NotifyOnline = 'off' | 'staff' | 'all'

export interface HistoryDay {
  day: string
  total: number
  correct: number
}

export interface MyStats {
  level_counts: Record<'1' | '2' | '3' | '4' | '5', number>
  vocab_total: number
  learned: number
  mastery_percent: number
  due_problem: number
  answers_total: number
  answers_correct: number
  accuracy_percent: number | null
  today_vocab: number
  today_answers: number
  week_vocab: number
  week_answers: number
  history: HistoryDay[]
}

export interface LeaderboardRow extends Flair {
  rank: number
  display_name: string
  points: number
  is_me: boolean
}

export interface CommunityAverages {
  avg_accuracy_percent: number | null
  avg_learned_vocabulary: number | null
  learners: number
}

export type LeaderboardPeriod = 'week' | 'month' | 'all'

export interface RecentSession {
  id: string
  mode: 'learn' | 'test'
  started_at: string
  answers_total: number
  answers_correct: number
  book_id: string | null
}

/** Austauschformat für Bücher (Version 1). Die Reihenfolge in "vocabulary" ist die Position auf der Seite. */
export interface BookExport {
  format: 'vokabeltrainer-book'
  version: 1
  book: { name: string; language: string; description?: string | null }
  units: Array<{
    number: number
    name?: string | null
    pages: Array<{
      number: number
      vocabulary: Array<{ german: string; german_alts?: string[]; translations: string[] }>
    }>
  }>
}


/* ---------- Coins, Shop, Feedback ---------- */

export type ShopKind = 'avatar' | 'color' | 'effect' | 'theme' | 'tag'

export interface ShopItem {
  id: string
  kind: ShopKind
  name: string
  price: number
  sort: number
  owned: boolean
  equipped: boolean
  /** Nur für Mods bzw. Admins (nicht kaufbar). */
  required_role: 'mod' | 'admin' | null
  /** false = nicht mehr im Shop, aber du besitzt es noch. */
  active?: boolean
  /** Vom Admin angelegter Artikel (Aussehen steht in `style` bzw. `svg`). */
  custom?: boolean
  style?: Record<string, unknown> | null
  svg?: string | null
  /** Nur mit Vokabeltrainer + nutzbar (Preis 0, nicht kaufbar). */
  plus_only?: boolean
  /** Limitiert: so viele Stück gibt es insgesamt (Migration 0084). */
  limited?: number | null
  taken?: number | null
  claim_only?: boolean
  source?: 'shop' | 'advent' | 'both'
}

/** Eigener Artikel, wie ihn alle Nutzer zum Darstellen brauchen. */
export interface CustomItem {
  id: string
  kind: ShopKind
  name: string
  style: Record<string, unknown> | null
  svg: string | null
}

export interface PresenceRow extends Flair {
  user_id: string
  display_name: string
  last_seen_at: string
  online: boolean
  /** Nur Admins sehen das: der Nutzer hat „Wer ist da?“ für sich deaktiviert. */
  hidden?: boolean
}

export interface CoinRow extends Flair {
  rank: number
  user_id: string
  display_name: string
  koins: number
  /** Überlauf-Blöcke (Gesamt = blocks × 4,5 Billiarden + koins) */
  blocks?: number
}

export interface ChipRow extends Flair {
  rank: number
  user_id: string
  display_name: string
  chips: number
}

export interface BoardPost {
  id: string
  title: string
  body: string
  status: 'planned' | 'doing' | 'done'
  sort: number
  updated_at: string
  created_at: string
  created_by_name: string | null
  updated_by_name: string | null
}

export interface GamblingWin {
  id: number
  display_name: string
  bet: number
  payout: number
  jackpot: boolean
  created_at: string
}

export interface GamblingRow extends Flair {
  rank: number
  user_id: string
  display_name: string
  plays: number
  wagered: number
  won: number
  net: number
  best_win: number
  is_me: boolean
}

export interface LedgerEntry {
  id: number
  amount: number
  reason: string
  ref: string | null
  created_at: string
}

export type RedeemResult =
  | { ok: true; amount: number; balance: number }
  | { ok: false; message: string }

export interface KoinCode {
  code: string
  amount: number
  note: string | null
  created_at: string
  created_by_name: string | null
}

export type FeedbackKind = 'idea' | 'improvement' | 'bug' | 'other'
export type FeedbackStatus = 'new' | 'seen' | 'done' | 'declined'

export interface FeedbackItem {
  id: string
  kind: FeedbackKind
  message: string
  status: FeedbackStatus
  staff_note: string | null
  created_at: string
  user_name?: string | null
  handled_by_name?: string | null
  handled_at?: string | null
}

export type AppSettings = Record<string, number>
/** Welche Einstellungen auch Mods ändern dürfen. */
export type ModEditable = Record<string, boolean>

export interface OnlineUser {
  user_id: string
  display_name: string
  role: Role
  last_seen_at: string
  avatar_id: string | null
  color_id: string | null
  effect_id: string | null
}

export interface UserMessage {
  id: string
  body: string
  created_at: string
  from_name: string
}

export interface SentMessage {
  id: string
  to_name: string | null
  body: string
  created_at: string
  read_at: string | null
}

export interface NextPageResult {
  unit_number: number
  page_number: number
  count: number
}

// ---- Liga, Quests, Sprint, Duelle (Migration 0007) ----

export interface SprintRow extends Flair {
  rank: number
  display_name: string
  score: number
  is_me: boolean
}

export interface Streak {
  current: number
  best: number
  today_done: boolean
}

export type QuestFamily = 'answers' | 'perfect' | 'sprint' | 'duel' | 'plus_answers' | 'plus_games' | 'pro_answers' | 'pro_perfect' | 'pro_sprint' | 'pro_duel' | 'pro_games'
/** Quest-ID = Familie_Stufe, z. B. „answers_2“. */
export type QuestId = string

export interface Quest {
  id: QuestId
  family: QuestFamily
  stage: number
  stages: number
  plus_only: boolean
  progress: number
  goal: number
  reward: number
  claimed: boolean
}

export interface LeagueRow extends Flair {
  rank: number
  display_name: string
  points: number
  is_me: boolean
}

export interface LeagueLast {
  week_start: string
  tier: number
  rank: number | null
  result: 'promoted' | 'relegated' | 'stayed'
  reward: number
  points: number
}

export interface League {
  tier: number
  week_start: string
  ends_at: string
  participants: number
  relegation_active: boolean
  min_points: number
  rewards: number[]
  /** Neu (Migration 0071); fehlt bei älteren Servern, dann gelten die Standardwerte 3/3. */
  promote?: number
  relegate?: number
  my_rank?: number | null
  my_points?: number
  promote_points?: number | null
  relegate_points?: number | null
  rows: LeagueRow[]
  last: LeagueLast | null
}

/** Admin-Ansicht einer beliebigen Liga: wie `League`, dazu Zähler je Stufe. */
export interface AdminLeague extends League {
  counts: { tier: number; members: number; active: number }[]
}

export interface PlayerHit extends Flair {
  user_id: string
  display_name: string
}

export interface Duel {
  id: string
  status: 'open' | 'finished' | 'cancelled'
  created_at: string
  i_am_challenger: boolean
  opponent_name: string
  opponent: Flair
  question_count: number
  my_done: boolean
  opp_done: boolean
  my_correct: number | null
  my_total: number | null
  opp_correct: number | null
  winner: 'me' | 'opp' | 'tie' | null
}

export interface DuelQuestion {
  vocabulary_id: string
  direction: Direction
  german: string
  german_alts: string[]
  translations: string[]
}

export interface DuelDetail {
  id: string
  status: Duel['status']
  opponent_name: string
  my_done: boolean
  my_correct: number | null
  my_total: number | null
  opp_correct: number | null
  winner: Duel['winner']
  questions: DuelQuestion[]
}

export interface DuelSubmitResult {
  status: Duel['status']
  winner: Duel['winner']
  opp_correct?: number
}

// ---- Chat (Migration 0008) ----

export interface ChatMessage extends Flair {
  id: number
  kind: 'text' | 'pay' | 'whisper'
  recipient_name?: string | null
  body: string
  created_at: string
  is_me: boolean
  display_name: string
}
