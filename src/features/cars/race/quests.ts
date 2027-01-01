import type { PoiKind } from './poi'
import { HAUS_JOBS, jobVon, type HausJob } from './hausauftrag'

/** Aufträge (wie in Gangster-Spielen): eine Liste von Schritten, die nacheinander erledigt werden. Reine Daten und Ablauf, testbar ohne 3D. */
export type PlaceKey = 'toni' | 'garage' | 'a' | 'b' | 'c' | 'hafen' | 'hehler' | 'marine' | 'stadthafen' | 'frachthafen' | 'fischerhafen' | 'grube' | 'feuerwache' | 'flughafenwache' | 'krankenhaus' | 'villa' | 'schloss' | 'museumshafen' | 'rampe'
export type Step =
  | { t: 'go'; at: PlaceKey; text: string; /** nur in einem geklauten Auto */ car?: boolean }
  | { t: 'jack'; text: string }
  | { t: 'rob'; poi: PoiKind; text: string }
  | { t: 'loot'; shop: 'bank' | 'jewel'; text: string }
  | { t: 'stars'; n: number; text: string }
  | { t: 'escape'; text: string }
  | { t: 'ski'; miss: number; text: string }
  | { t: 'meer'; on: 'uboot' | 'patrouille' | 'forschung' | 'minen' | 'banditen' | 'gold' | 'drogen' | 'insel' | 'schatz' | 'floss' | 'lotse' | 'schmuggel' | 'stille' | 'grossbrand' | 'spreizer' | 'organ' | 'busunfall' | 'flugzeug' | 'erz' | 'mondmission' | HausJob; text: string }
  | { t: 'silvester'; on: 'laden' | 'raus' | 'rakete' | 'feuer' | 'boeller'; text: string }
  | { t: 'museum'; on: 'auf' | 'beute' | 'fertig'; text: string }
  | { t: 'heist'; on: 'plan' | 'karte' | 'beute' | 'fertig'; text: string }
export interface Quest { id: string; icon: string; title: string; text: string; steps: Step[]; /** Zeitlimit in Sekunden für den ganzen Auftrag */ secs?: number; level: 1 | 2 | 3; online?: boolean; /** K. o. oder Festnahme: von vorn statt gescheitert */ soft?: boolean }

export const QUESTS: readonly Quest[] = [
  { id: 'silvester', icon: '🎆', level: 1, soft: true, title: 'Silvester in der Stadt', text: 'Hol dir im Supermarkt Feuerwerk (umsonst), such dir einen Platz und lass es krachen.', steps: [{ t: 'silvester', on: 'laden', text: 'Nimm im Supermarkt einen Wagen und pack fünf Packungen Feuerwerk ein' }, { t: 'silvester', on: 'raus', text: 'Bring alles zu deinem Platz: Wagen schieben oder ins Auto laden, dann ausladen' }, { t: 'silvester', on: 'rakete', text: 'Stell das Raketenglas auf und lass eine Rakete steigen' }, { t: 'silvester', on: 'feuer', text: 'Zünde eine Batterie, einen Vulkan oder einen Kreisel' }, { t: 'silvester', on: 'boeller', text: 'Zünde drei Böller oder Knallketten' }] },
  { id: 'casino', icon: '🎰', level: 3, online: true, soft: true, title: 'Der Casino-Raub', text: 'Triff Rudi, plane den Raub und räum den Tresor im Casino aus. Bis zu 3000 Coins.', steps: [{ t: 'go', at: 'hehler', text: 'Fahr zu Rudi, dem Hehler' }, { t: 'heist', on: 'plan', text: 'Plane den Raub an Rudis Tisch (aussteigen, G)' }, { t: 'heist', on: 'karte', text: 'Hol dir im Casino die Schlüsselkarte vom Sicherheitschef' }, { t: 'heist', on: 'beute', text: 'Knack den Tresor und pack die Beute ein' }, { t: 'heist', on: 'fertig', text: 'Flieg mit der Beute zu Rudi' }] },
  { id: 'kurier', icon: '📦', level: 1, secs: 210, title: 'Eilige Pakete', text: 'Bring drei Pakete pünktlich zu ihren Adressen.', steps: [{ t: 'go', at: 'a', text: 'Bring das erste Paket zum Ziel' }, { t: 'go', at: 'b', text: 'Bring das zweite Paket zum Ziel' }, { t: 'go', at: 'c', text: 'Bring das letzte Paket zum Ziel' }] },
  { id: 'auto', icon: '🚗', level: 1, title: 'Heiße Ware', text: 'Klau ein fahrendes Auto und bring es in Tonis Werkstatt.', steps: [{ t: 'jack', text: 'Klau ein fahrendes Auto (X neben dem Auto)' }, { t: 'escape', text: 'Häng die Polizei ab' }, { t: 'go', at: 'garage', car: true, text: 'Fahr das geklaute Auto zur Werkstatt' }] },
  { id: 'kiosk', icon: '🛒', level: 1, title: 'Kassensturz', text: 'Raub die Kasse im Supermarkt aus und entkomme.', steps: [{ t: 'rob', poi: 'shop', text: 'Raub die Kasse im Supermarkt aus (G an der Kasse)' }, { t: 'escape', text: 'Entkomme der Polizei' }, { t: 'go', at: 'toni', text: 'Bring Toni seinen Anteil' }] },
  { id: 'tour', icon: '💰', level: 2, title: 'Ladenrunde', text: 'Zwei Läden an einem Tag: Fahrradladen und Fitnessstudio.', steps: [{ t: 'rob', poi: 'bikes', text: 'Raub den Fahrradladen aus (G an der Kasse)' }, { t: 'rob', poi: 'gym', text: 'Raub das Fitnessstudio aus (G am Empfang)' }, { t: 'escape', text: 'Entkomme der Polizei' }] },
  { id: 'flucht', icon: '🚓', level: 2, title: 'Katz und Maus', text: 'Mach die Polizei wütend und häng sie wieder ab.', steps: [{ t: 'stars', n: 3, text: 'Sorge für 3 Fahndungssterne' }, { t: 'escape', text: 'Entkomme der Polizei' }] },
  { id: 'patrouille', icon: '⚓', level: 1, title: 'Leinen los!', text: 'Fahr auf der Fregatte mit und beschütz sie am Geschütz.', steps: [{ t: 'go', at: 'marine', text: 'Melde dich im Militärhafen' }, { t: 'meer', on: 'patrouille', text: 'Geh an Bord der Fregatte und überstehe die Patrouille' }] },
  { id: 'forschung', icon: '🔬', level: 1, title: 'Heiße Quellen', text: 'Fahr mit dem Forschungsschiff hinaus und steuere den Tauchroboter.', steps: [{ t: 'go', at: 'marine', text: 'Melde dich im Militärhafen' }, { t: 'meer', on: 'forschung', text: 'Hol fünf Proben aus der Tiefsee' }] },
  { id: 'minen', icon: '💣', level: 2, title: 'Freie Fahrt', text: 'Räum fünf Seeminen aus dem Weg.', steps: [{ t: 'go', at: 'marine', text: 'Melde dich im Militärhafen' }, { t: 'meer', on: 'minen', text: 'Schalte fünf Seeminen aus' }] },
  { id: 'banditen', icon: '🚤', level: 2, title: 'Piratenjagd', text: 'Vier Schnellboote der Banditen müssen weg.', steps: [{ t: 'go', at: 'marine', text: 'Melde dich im Militärhafen' }, { t: 'meer', on: 'banditen', text: 'Versenk die vier Schnellboote' }] },
  { id: 'uboot', icon: '🌊', level: 3, title: 'Lautlose Jagd', text: 'Versenk mit dem Museums-U-Boot drei Schmuggler-Frachter.', steps: [{ t: 'go', at: 'museumshafen', text: 'Geh zum U-Boot-Museum in der Hafenstadt' }, { t: 'meer', on: 'uboot', text: 'Versenk drei Frachter mit dem U-Boot' }] },
  { id: 'gold', icon: '🤿', level: 2, title: 'Gold am Grund', text: 'Leih dir eine Taucherausrüstung und birg fünf Goldbarren.', steps: [{ t: 'go', at: 'marine', text: 'Melde dich im Militärhafen' }, { t: 'meer', on: 'gold', text: 'Birg fünf Goldbarren und bring sie ins Tauchzentrum' }] },
  { id: 'lotse', icon: '🚢', level: 2, title: 'Dicker Pott', text: 'Bring einen Frachter vom offenen Meer an den freien Liegeplatz.', steps: [{ t: 'go', at: 'frachthafen', text: 'Geh zur Hafenmeisterin am Frachthafen' }, { t: 'meer', on: 'lotse', text: 'Bring die „MS Fernweh“ in den Hafen und lass sie entladen' }] },
  { id: 'schmuggel', icon: '📡', level: 1, title: 'Heiße Kisten', text: 'Finde mit dem Suchgerät den Container mit Schmuggelware.', steps: [{ t: 'go', at: 'frachthafen', text: 'Geh zur Hafenmeisterin am Frachthafen' }, { t: 'meer', on: 'schmuggel', text: 'Finde die Schmuggelware am Kai' }] },
  { id: 'goldrausch', icon: '⛏️', level: 1, title: 'Goldrausch', text: 'Grab dich in der Erzgrube durch den Fels und verkauf dein Gold.', steps: [{ t: 'go', at: 'grube', text: 'Fahr zur Erzgrube im Ostberg' }, { t: 'meer', on: 'erz', text: 'Sammle Erz für mindestens 100 Coins und verkauf es an der Waage' }] },
  { id: 'stille', icon: '🤫', level: 3, title: 'Stille Fracht', text: 'Fahr selbst das Schmuggler-U-Boot: Pakete holen und ungesehen an den Sonarbooten vorbei.', steps: [{ t: 'go', at: 'fischerhafen', text: 'Triff den Kapitän auf dem Steg im Fischerhafen' }, { t: 'meer', on: 'stille', text: 'Bring die Pakete mit dem U-Boot zur Palmeninsel' }] },
  { id: 'grossbrand', icon: '🚒', level: 2, title: 'Großbrand im Hafen', text: 'Lösch mit dem Löschzug das Feuer im Containerhafen.', steps: [{ t: 'go', at: 'feuerwache', text: 'Melde dich an der Feuerwache' }, { t: 'meer', on: 'grossbrand', text: 'Lösch alle Brände am Containerblock' }] },
  { id: 'flugzeug', icon: '🛬', level: 2, title: 'Flugzeug löschen', text: 'Ein Flugzeug landet mit brennendem Triebwerk. Lösch es und rette alle an Bord.', steps: [{ t: 'go', at: 'flughafenwache', text: 'Melde dich bei der Flughafenfeuerwehr' }, { t: 'meer', on: 'flugzeug', text: 'Lösch das Flugzeug und rette alle an Bord' }] },
  { id: 'spreizer', icon: '🧯', level: 1, title: 'Eingeklemmt', text: 'Befrei einen Fahrer mit dem Rettungsspreizer aus seinem Auto.', steps: [{ t: 'go', at: 'feuerwache', text: 'Melde dich an der Feuerwache' }, { t: 'meer', on: 'spreizer', text: 'Hol den Fahrer aus dem Wrack' }] },
  { id: 'organ', icon: '🫀', level: 1, title: 'Das Spenderherz', text: 'Bring ein Spenderherz schnell und ohne Rempler ins Krankenhaus.', steps: [{ t: 'go', at: 'krankenhaus', text: 'Melde dich am Krankenhaus' }, { t: 'meer', on: 'organ', text: 'Hol die Kühlbox und bring sie zurück' }] },
  { id: 'busunfall', icon: '🚑', level: 2, title: 'Busunfall', text: 'Versorg vier Verletzte in der richtigen Reihenfolge.', steps: [{ t: 'go', at: 'krankenhaus', text: 'Melde dich am Krankenhaus' }, { t: 'meer', on: 'busunfall', text: 'Rette alle vier Verletzten' }] },
  ...HAUS_JOBS.map((j): Quest => ({ id: j.k, icon: { party: '🍹', dieb: '🕵️', tresor: '🔐', geister: '👻', turnier: '🏇', siegel: '🛡️' }[j.k], level: j.k === 'siegel' ? 3 : j.k === 'party' || j.k === 'geister' ? 1 : 2, title: j.titel, text: j.text, steps: [{ t: 'go', at: j.wo, text: j.wo === 'villa' ? 'Geh zu Butler Konrad vor der Villa' : 'Geh zu Baronin Adele am Schlossgartenweg' }, { t: 'meer', on: j.k, text: j.schritte[0].t }] })),
  { id: 'insel', icon: '🏝️', level: 2, title: 'Einsame Insel', text: 'Überleb fünf Minuten auf einer einsamen Insel, ganz ohne Waffen.', steps: [{ t: 'go', at: 'stadthafen', text: 'Geh zu Käpt\'n Piet am Stadthafen' }, { t: 'meer', on: 'insel', text: 'Überleb fünf Minuten auf der Palmeninsel' }] },
  { id: 'schatz', icon: '🗺️', level: 1, title: 'Der Schatz der Insel', text: 'Finde die Kartenteile und grab den Piratenschatz aus.', steps: [{ t: 'go', at: 'stadthafen', text: 'Geh zu Käpt\'n Piet am Stadthafen' }, { t: 'meer', on: 'schatz', text: 'Finde den Schatz auf der Palmeninsel' }] },
  { id: 'floss', icon: '⛵', level: 2, title: 'Floß bauen', text: 'Bau ein Floß und segle an den Haien vorbei nach Hause.', steps: [{ t: 'go', at: 'stadthafen', text: 'Geh zu Käpt\'n Piet am Stadthafen' }, { t: 'meer', on: 'floss', text: 'Bau ein Floß und segle zur Boje' }] },
  { id: 'mondmission', icon: '🚀', level: 3, title: 'Mondmission', text: 'Flieg mit der „Aurora“ zum Mond, docke an der ISS an und bring alle heil zurück.', steps: [{ t: 'go', at: 'rampe', text: 'Geh zur Raketenrampe westlich der Stadt' }, { t: 'meer', on: 'mondmission', text: 'Steig die Treppe zur Rakete hinauf und schaff die ganze Mondmission' }] },
  { id: 'drogen', icon: '🛩️', level: 3, title: 'Jäger der Tiefe', text: 'Starte vom Flugzeugträger und spür Drogen-U-Boote auf.', steps: [{ t: 'go', at: 'marine', text: 'Melde dich im Militärhafen' }, { t: 'meer', on: 'drogen', text: 'Orte und versenk drei Drogen-U-Boote' }] },
  { id: 'ski', icon: '⛷️', level: 2, title: 'Pistenkurier', text: 'Fahr einen Slalom ins Ziel und verpasse höchstens 4 Tore.', steps: [{ t: 'ski', miss: 4, text: 'Fahr mit Ski einen Slalom vom Gipfel ins Ziel' }] },
  { id: 'juwelen', icon: '💎', level: 3, online: true, title: 'Funkelnde Beute', text: 'Räum den Juwelier aus und verkauf den Schmuck am Hafen.', steps: [{ t: 'loot', shop: 'jewel', text: 'Klau genug Schmuck beim Juwelier' }, { t: 'escape', text: 'Entkomme der Polizei' }, { t: 'go', at: 'hafen', text: 'Übergib den Schmuck an der Straße zum Hafen' }] },
  { id: 'museum', icon: '🏛️', level: 3, title: 'Nachts im Museum', text: 'Schalte die Laser aus, hol den Blauen Diamanten aus der Schatzkammer und bring alles zum Hehler. Bis zu 2000 Coins.', steps: [{ t: 'museum', on: 'auf', text: 'Schalte im Technikraum des Museums die Laser aus (G am Kasten)' }, { t: 'museum', on: 'beute', text: 'Nimm mindestens zwei Stücke mit' }, { t: 'museum', on: 'fertig', text: 'Bring die Beute zu Rudi, dem Hehler' }] },
  { id: 'bank', icon: '🏦', level: 3, online: true, title: 'Der große Coup', text: 'Bohr den Tresor der Bank auf, pack die Beute ein und verschwinde.', steps: [{ t: 'loot', shop: 'bank', text: 'Räum den Tresor der Bank aus' }, { t: 'escape', text: 'Entkomme der Polizei' }, { t: 'go', at: 'toni', text: 'Bring die Beute zu Toni' }] },
]
export interface QuestRun { id: string; i: number; /** Restzeit (s) */ left: number | null; /** Fluchtschritt: Wurde man in diesem Schritt überhaupt gesucht? */ calm: number }
export interface QuestCtx {
  x: number; z: number; place: (k: PlaceKey) => { x: number; z: number }
  /** sitzt gerade in einem geklauten Auto */ hot: boolean
  robbed: ReadonlySet<PoiKind>; loot: { bank: number; jewel: number }; need: { bank: number; jewel: number }
  hunted: boolean; stars: number; busted: boolean; ko: boolean
  /** gerade beendeter Skilauf: verpasste Tore */ ski: number | null
  /** Stand des Casino-Raubs */ heist?: { on: boolean; card: boolean; loot: number; done: boolean }
  /** seit Beginn des Auftrags auf See erledigt */ meer?: ReadonlySet<string>
  /** Silvester: erledigte Schritte */ silvester?: ReadonlySet<string>
  /** Stand des Museumsraubs */ museum?: { auf: boolean; loot: number; fertig: boolean }
}
export type QuestEvent = { ev: 'step' | 'done' | 'fail'; why?: string } | null
const INSEL_Q = new Set<string>(['insel', 'schatz', 'floss'])
export const questOf = (id: string): Quest | undefined => QUESTS.find((q) => q.id === id)
export const stepOf = (r: QuestRun): Step | undefined => questOf(r.id)?.steps[r.i]
export const startQuest = (id: string): QuestRun => ({ id, i: 0, left: questOf(id)?.secs ?? null, calm: 0 })
export const GO_R = 7

export function tickQuest(r: QuestRun, c: QuestCtx, dt: number): { r: QuestRun; ev: QuestEvent } {
  const q = questOf(r.id), s = stepOf(r)
  if (!q || !s) return { r, ev: { ev: 'fail', why: '' } }
  if (q.soft && (c.busted || c.ko)) return r.i ? { r: { ...r, i: 0, calm: 0 }, ev: { ev: 'step' } } : { r, ev: null }
  // Raub abgeblasen oder vorbei: zurück an den Plantisch
  if (s.t === 'heist' && s.on !== 'plan' && c.heist && !c.heist.on && !c.heist.done) return { r: { ...r, i: q.steps.findIndex((x) => x.t === 'heist'), calm: 0 }, ev: { ev: 'step' } }
  if (c.busted) return { r, ev: { ev: 'fail', why: 'Du wurdest festgenommen.' } }
  if (c.ko) return { r, ev: { ev: 'fail', why: 'Du bist zu Boden gegangen.' } }
  const left = r.left === null ? null : r.left - dt
  if (left !== null && left <= 0) return { r: { ...r, left: 0 }, ev: { ev: 'fail', why: 'Die Zeit ist abgelaufen.' } }
  let ok = false, calm = r.calm
  if (s.t === 'go') { const p = c.place(s.at); ok = (Math.hypot(p.x - c.x, p.z - c.z) < GO_R && (!s.car || c.hot)) || (s.at === 'hehler' && !!c.heist?.on) }
  else if (s.t === 'jack') ok = c.hot
  else if (s.t === 'rob') ok = c.robbed.has(s.poi)
  else if (s.t === 'loot') ok = c.loot[s.shop] >= c.need[s.shop]
  else if (s.t === 'stars') ok = c.stars >= s.n
  else if (s.t === 'heist') { const h = c.heist; ok = !!h && (s.on === 'plan' ? h.on : s.on === 'karte' ? h.card : s.on === 'beute' ? h.loot > 0 : h.done) }
  else if (s.t === 'museum') { const m = c.museum; ok = !!m && (s.on === 'auf' ? m.auf || m.loot > 1 : s.on === 'beute' ? m.loot > 1 : m.fertig) }
  else if (s.t === 'silvester') ok = !!c.silvester?.has(s.on)
  else if (s.t === 'meer') ok = !!c.meer?.has(s.on)
  else if (s.t === 'ski') ok = c.ski !== null && c.ski <= s.miss
  else { calm = c.hunted || c.stars > 0 ? 0 : calm + dt; ok = calm > 1 }
  if (!ok) return { r: { ...r, left, calm }, ev: null }
  const n = { ...r, left, i: r.i + 1, calm: 0 }
  return { r: n, ev: { ev: n.i >= q.steps.length ? 'done' : 'step' } }
}
/** Wohin zeigt die Markierung? Läden und Orte; null = kein fester Ort */
export const targetOf = (s: Step | undefined): { place?: PlaceKey; poi?: PoiKind } | null => (!s ? null : s.t === 'silvester' ? (s.on === 'laden' ? { poi: 'shop' } : null) : s.t === 'meer' ? { place: s.on === 'stille' ? 'fischerhafen' : s.on === 'erz' ? 'grube' : s.on === 'mondmission' ? 'rampe' : s.on === 'uboot' ? 'museumshafen' : s.on === 'flugzeug' ? 'flughafenwache' : s.on === 'grossbrand' || s.on === 'spreizer' ? 'feuerwache' : jobVon(s.on) ? jobVon(s.on)!.wo : s.on === 'organ' || s.on === 'busunfall' ? 'krankenhaus' : s.on === 'lotse' || s.on === 'schmuggel' ? 'frachthafen' : INSEL_Q.has(s.on) ? 'stadthafen' : 'marine' } : s.t === 'go' ? { place: s.at } : s.t === 'rob' ? { poi: s.poi } : s.t === 'loot' ? { poi: s.shop } : s.t === 'museum' ? (s.on === 'fertig' ? { place: 'hehler' } : { poi: 'museum' }) : s.t === 'heist' ? (s.on === 'plan' || s.on === 'fertig' ? { place: 'hehler' } : { poi: 'casino' }) : null)
const KEY = 'vt-race-quests'
export const loadDone = (): Record<string, number> => { try { return JSON.parse(localStorage.getItem(KEY) ?? '{}') as Record<string, number> } catch { return {} } }
export const addDone = (id: string): Record<string, number> => { const d = loadDone(); d[id] = (d[id] ?? 0) + 1; try { localStorage.setItem(KEY, JSON.stringify(d)) } catch { /* egal */ } return d }
