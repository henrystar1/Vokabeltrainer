import { useDuty, type Duty, type SonderJob } from './dutyStore'

const JOBS: ReadonlyArray<{ id: Exclude<Duty, ''>; icon: string; name: string; text: string; a: string; b: string }> = [
  { id: 'f', icon: '🚒', name: 'Feuerwehr', text: 'Brände löschen, Unfallstellen sichern. 120 Coins je Einsatz.', a: '#fb923c', b: '#b91c1c' },
  { id: 'm', icon: '🚑', name: 'Rettungsdienst', text: 'Verletzte versorgen, ins Krankenhaus fahren, bei der Operation helfen. 80 Coins je Einsatz.', a: '#fda4af', b: '#be123c' },
  { id: 'p', icon: '👮', name: 'Polizei', text: 'Straßen sperren und Gangster jagen. 150 Coins je Einsatz.', a: '#60a5fa', b: '#1e3a8a' },
]
const SONDER: ReadonlyArray<{ id: SonderJob; icon: string; name: string; text: string }> = [
  { id: 'swat-fahren', icon: '🚐', name: 'SWAT: Fahrer', text: 'Du fährst, dein Kollege schießt auf die Reifen.' },
  { id: 'swat-schiessen', icon: '🎯', name: 'SWAT: Schütze', text: 'Hinten rausschießen, rausspringen, festnehmen.' },
  { id: 'ziel', icon: '🏹', name: 'Zielübung', text: '12 Klappscheiben im Hof der Wache, 8 musst du treffen.' },
  { id: 'sniper', icon: '🔭', name: 'Scharfschütze', text: 'Geiseln vom Dach aus retten.' },
]
const RETTER: ReadonlyArray<{ titel: string; l: ReadonlyArray<{ id: SonderJob; icon: string; name: string; text: string }> }> = [
  { titel: 'Sonderaufträge der Feuerwehr', l: [{ id: 'grossbrand', icon: '🔥', name: 'Großbrand im Hafen', text: 'Container brennen! Lösch alles, bevor das Feuer übergreift.' }, { id: 'spreizer', icon: '🧯', name: 'Eingeklemmt', text: 'Mit dem Rettungsspreizer den Fahrer befreien.' }] },
  { titel: 'Sonderaufträge des Rettungsdienstes', l: [{ id: 'organ', icon: '🫀', name: 'Das Spenderherz', text: 'Schnell ins Krankenhaus, aber ohne Rempler.' }, { id: 'busunfall', icon: '🚌', name: 'Busunfall', text: 'Vier Verletzte: Wem hilfst du zuerst?' }] },
]
/** App „Dienst“: ohne Umweg über die Wache Feuerwehrmann, Sanitäter oder Polizist werden */
export default function DutyApp() {
  const d = useDuty(); if (!d.set) return <p className="p-6 text-center text-white/75">Das geht nur, wenn du in der Stadt bist.</p>
  return <div><h1 className="app-titel">Dienst</h1>
    {d.job && <p className="mb-3 rounded-2xl bg-black/35 p-3 text-sm font-semibold" role="status">Gerade läuft: {d.job}</p>}
    <ul className="grid gap-3">{JOBS.map((j) => { const on = d.cur === j.id; return <li key={j.id} className="rounded-3xl p-4" style={{ background: `linear-gradient(150deg, ${j.a}55, ${j.b}aa)`, outline: on ? '2px solid #fff' : undefined }}>
      <div className="flex items-center gap-3"><span className="text-4xl" aria-hidden>{j.icon}</span><div className="min-w-0 flex-1"><b className="text-lg">{j.name}</b><p className="text-sm text-white/85">{j.text}</p></div></div>
      <button type="button" aria-pressed={on} onClick={() => d.set!(on ? '' : j.id)} className="mt-3 min-h-[46px] w-full rounded-2xl bg-black/35 font-bold hover:bg-black/50">{on ? 'Dienst beenden' : 'Dienst beginnen'}</button></li> })}</ul>
    <h2 className="app-titel !pb-2 !pt-6 !text-2xl">Sonderaufträge der Polizei</h2>
    <ul className="app-liste">{SONDER.map((q) => { const zu = q.id === 'sniper' && !d.sniper; return <li key={q.id} className="app-zeile"><span className="text-3xl" aria-hidden>{q.icon}</span><span className="min-w-0 flex-1"><b className="block">{q.name}</b><span className="block text-sm text-white/70">{zu ? 'Erst die Zielübung bestehen.' : q.text}</span></span><button type="button" disabled={zu} onClick={() => d.start?.(q.id)} className="min-h-[44px] rounded-full bg-sky-600 px-4 font-bold disabled:opacity-40">{zu ? 'Gesperrt' : 'Los'}</button></li> })}</ul>
    {RETTER.map((g) => <div key={g.titel}><h2 className="app-titel !pb-2 !pt-6 !text-2xl">{g.titel}</h2><ul className="app-liste">{g.l.map((q) => <li key={q.id} className="app-zeile"><span className="text-3xl" aria-hidden>{q.icon}</span><span className="min-w-0 flex-1"><b className="block">{q.name}</b><span className="block text-sm text-white/70">{q.text}</span></span><button type="button" onClick={() => d.start?.(q.id)} className="min-h-[44px] rounded-full bg-sky-600 px-4 font-bold">Los</button></li>)}</ul></div>)}
    <p className="p-4 text-center text-xs text-white/60">Etwa alle 5 Minuten kommt ein Einsatz. Du kannst immer nur einen annehmen.</p></div>
}
