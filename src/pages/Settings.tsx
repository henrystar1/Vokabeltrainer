import { useEffect, useState, type FormEvent } from 'react'
import { Link, useSearchParams } from 'react-router-dom'
import { matchSubTab } from '../lib/subTabs'
import { Bell, BookOpen, Gamepad2, KeyRound, LogOut, User } from 'lucide-react'
import Button from '../components/ui/Button'
import Card from '../components/ui/Card'
import { Field, Select, TextInput } from '../components/ui/Field'
import PageHeader from '../components/ui/PageHeader'
import { ErrorBox, Notice } from '../components/ui/States'
import { supabase } from '../lib/supabaseClient'
import { useAuth } from '../features/auth/AuthProvider'
import { useSettings } from '../features/settings/SettingsProvider'
import { normalizeQuestionCount } from '../features/settings/rules'
import { errorMessage } from '../lib/errors'
import { useAsync } from '../lib/useAsync'
import { listLanguages } from '../services/books'
import { updateDisplayName } from '../services/settings'
import { useNotify } from '../features/notify/NotifyProvider'
import { setGameMode, useGameMode } from '../features/world/gameMode'
import { useInWorld } from '../features/world/inWorld'
import { useLocks } from '../features/locks/LocksProvider'
import PushSettings from '../features/push/PushSettings'
import type { NotifyDm, NotifyOnline } from '../types'
import { setPanic, usePanic } from '../features/panic/panic'
import { setHidePresence, setTagsHidden } from '../services/koins'
import { AVATARS } from '../features/shop/catalog'
import { Avatar } from '../components/profile/PlayerTag'
import { AVATAR_BG_PRESETS, getAvatarBg, setAvatarBg, useAvatarBgVersion } from '../features/shop/avatarBg'

function Toggle({ label, checked, onChange }: { label: string; checked: boolean; onChange: (v: boolean) => void }) {
  return (
    <label className="flex min-h-[48px] cursor-pointer items-center justify-between gap-4 rounded-xl border border-white/10 bg-space-900/50 px-4">
      <span className="text-sm">{label}</span>
      <input type="checkbox" className="h-5 w-5 accent-cyan-400" checked={checked} onChange={(e) => onChange(e.target.checked)} />
    </label>
  )
}

export default function Settings() {
  const { user, displayName, role, setDisplayNameLocal, signOut, tagsHidden, hidePresence, refreshProfile, cosmetics } = useAuth()
  useAvatarBgVersion()
  const ownBg = displayName ? getAvatarBg(displayName) : undefined
  const emojiAvatar = !!cosmetics.avatar_id && !!AVATARS[cosmetics.avatar_id]
  const { settings, update } = useSettings()
  const panic = usePanic()
  const gameMode = useGameMode(), inWorld = useInWorld(), noGame = useLocks().locked.has('cars')
  const notify = useNotify()
  const languages = useAsync(listLanguages, [])
  const [name, setName] = useState(displayName ?? '')
  const [count, setCount] = useState(String(settings.words_per_round))
  const [message, setMessage] = useState<string | null>(null)
  const [error, setError] = useState<string | null>(null)
  const [busy, setBusy] = useState(false)
  const [params] = useSearchParams()
  const [tab, setTab] = useState<'konto' | 'spiel' | 'lernen' | 'hinweise' | 'sicherheit'>((matchSubTab('/einstellungen', params.get('t')) as 'konto' | null) ?? 'konto')
  const [oldPw, setOldPw] = useState('')
  const [newPw, setNewPw] = useState('')
  const [newPw2, setNewPw2] = useState('')

  useEffect(() => setName(displayName ?? ''), [displayName])
  useEffect(() => setCount(String(settings.words_per_round)), [settings.words_per_round])

  const both = settings.direction_to_foreign && settings.direction_to_german

  async function run(fn: () => Promise<void>, ok = 'Gespeichert.') {
    setError(null)
    setMessage(null)
    try {
      await fn()
      setMessage(ok)
    } catch (e) {
      setError(errorMessage(e))
    }
  }

  async function saveName(e: FormEvent) {
    e.preventDefault()
    const trimmed = name.trim()
    if (trimmed.length < 2 || trimmed.length > 30) return setError('Der Anzeigename braucht 2 bis 30 Zeichen.')
    if (!user) return
    setBusy(true)
    await run(async () => {
      await updateDisplayName(user.id, trimmed)
      setDisplayNameLocal(trimmed)
    })
    setBusy(false)
  }

  async function changePassword(e: FormEvent) {
    e.preventDefault()
    if (!user?.email) return
    if (newPw.length < 8) return setError('Das neue Passwort braucht mindestens 8 Zeichen.')
    if (newPw !== newPw2) return setError('Die beiden neuen Passwörter sind nicht gleich.')
    if (newPw === oldPw) return setError('Das neue Passwort muss anders sein als das alte.')
    setBusy(true)
    await run(async () => {
      // Erst das aktuelle Passwort prüfen, damit niemand mit einem offenen Gerät das Konto übernehmen kann.
      const { error: bad } = await supabase.auth.signInWithPassword({ email: user.email!, password: oldPw })
      if (bad) throw new Error('Das aktuelle Passwort stimmt nicht.')
      const { error: fail } = await supabase.auth.updateUser({ password: newPw })
      if (fail) throw fail
      setOldPw('')
      setNewPw('')
      setNewPw2('')
    }, 'Passwort geändert.')
    setBusy(false)
  }

  function setDirection(key: 'direction_to_foreign' | 'direction_to_german', value: boolean) {
    const other = key === 'direction_to_foreign' ? settings.direction_to_german : settings.direction_to_foreign
    if (!value && !other) return setError('Mindestens eine Richtung muss aktiv bleiben.')
    void run(() => update({ [key]: value }))
  }

  function commitCount() {
    const n = normalizeQuestionCount(Number.parseInt(count, 10), both)
    setCount(String(n))
    if (n !== settings.words_per_round) void run(() => update({ words_per_round: n }))
  }

  const tabs = [
    { id: 'konto', label: 'Konto', icon: User },
    { id: 'spiel', label: 'Spielmodus', icon: Gamepad2 },
    { id: 'lernen', label: 'Lernen', icon: BookOpen },
    { id: 'hinweise', label: 'Hinweise', icon: Bell },
    { id: 'sicherheit', label: 'Passwort', icon: KeyRound },
  ] as const

  return (
    <div>
      <PageHeader eyebrow="Konfiguration" title="Einstellungen" />
      <div className="max-w-2xl space-y-4">
        <div role="tablist" className="glass inline-flex flex-wrap rounded-xl p-1">
          {tabs.map(({ id, label, icon: Icon }) => (
            <button
              key={id}
              role="tab"
              aria-selected={tab === id}
              onClick={() => { setTab(id); setMessage(null); setError(null) }}
              className={`inline-flex min-h-[44px] items-center gap-2 rounded-lg px-4 text-sm font-medium transition ${tab === id ? 'bg-accent-cyan/15 text-accent-cyan' : 'text-slate-400 hover:text-white'}`}
            >
              <Icon size={16} /> {label}
            </button>
          ))}
        </div>

        {message && <Notice tone="ok">{message}</Notice>}
        {error && <ErrorBox message={error} />}

        {panic && (
          <Card className="mb-4">
            <Toggle label="Ausgeblendete Bereiche auf diesem Gerät wieder anzeigen" checked={false} onChange={(v) => { if (v) setPanic(false) }} />
          </Card>
        )}
        {tab === 'konto' && (
          <Card>
            <p className="label-mono mb-4">Profil</p>
            <form onSubmit={saveName} className="space-y-4">
              <Field label="Anzeigename" hint="Erscheint in der Rangliste und im Chat.">
                <TextInput maxLength={30} value={name} onChange={(e) => setName(e.target.value)} />
              </Field>
              <p className="text-sm text-slate-400">
                Angemeldet als {user?.email}
                {role !== 'user' && <span className="ml-2 rounded-full border border-accent-cyan/40 px-2 py-0.5 text-[10px] uppercase tracking-wider text-accent-cyan">{role === 'admin' ? 'Admin' : role === 'alphamod' ? 'Alphamod' : 'Mod'}</span>}
              </p>
              <div className="flex flex-wrap gap-2">
                <Button type="submit" busy={busy} disabled={name.trim() === (displayName ?? '')}>Namen speichern</Button>
                <Button variant="secondary" onClick={() => void signOut()}>
                  <LogOut size={16} /> Abmelden
                </Button>
              </div>
            </form>
            <div className="mt-5 border-t border-white/10 pt-4">
              <label className="flex min-h-[44px] cursor-pointer items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-cyan-400"
                  checked={tagsHidden}
                  onChange={(e) => void setTagsHidden(e.target.checked).then(refreshProfile).catch((err) => setError(errorMessage(err)))}
                />
                <span>
                  <span className="block font-medium">Tags ausblenden</span>
                  <span className="block text-xs text-slate-400">Neben deinem Namen erscheint dann weder ein gekaufter Tag noch „Admin“, „Alphamod“ oder „Mod“ – in Chat, Ranglisten und Spielen.</span>
                </span>
              </label>
              <label className="mt-2 flex min-h-[44px] cursor-pointer items-start gap-3 text-sm">
                <input
                  type="checkbox"
                  className="mt-1 h-4 w-4 accent-cyan-400"
                  checked={hidePresence}
                  onChange={(e) => void setHidePresence(e.target.checked).then(refreshProfile).catch((err) => setError(errorMessage(err)))}
                />
                <span>
                  <span className="block font-medium">Nicht in „Wer ist da?“ zeigen</span>
                  <span className="block text-xs text-slate-400">Andere sehen dann weder, dass du online bist, noch wann du zuletzt da warst. Du selbst siehst dich weiterhin.</span>
                </span>
              </label>
              {emojiAvatar && (
                <div className="mt-4 rounded-xl border border-white/10 bg-space-900/50 p-4">
                  <div className="flex items-center gap-3">
                    <Avatar name={displayName ?? ''} avatarId={cosmetics.avatar_id} colorId={cosmetics.color_id} size={48} />
                    <div>
                      <p className="text-sm font-medium">Hintergrund deines Profilbilds</p>
                      <p className="text-xs text-slate-400">Such dir die Farbe aus, die dir gefällt. Alle sehen sie so.</p>
                    </div>
                  </div>
                  <div className="mt-3 flex flex-wrap items-center gap-2">
                    {AVATAR_BG_PRESETS.map((c) => (
                      <button
                        key={c}
                        type="button"
                        aria-label={`Farbe ${c}`}
                        className={`h-9 w-9 rounded-full border-2 ${ownBg === c ? 'border-white' : 'border-white/20'}`}
                        style={{ background: c }}
                        onClick={() => void setAvatarBg(c).catch((err) => setError(errorMessage(err)))}
                      />
                    ))}
                    <label className="flex h-9 cursor-pointer items-center gap-2 rounded-full border border-white/20 px-3 text-xs">
                      Eigene
                      <input
                        type="color"
                        className="h-6 w-8 cursor-pointer border-0 bg-transparent p-0"
                        value={ownBg ?? '#6366f1'}
                        onChange={(e) => void setAvatarBg(e.target.value).catch((err) => setError(errorMessage(err)))}
                      />
                    </label>
                    <Button variant="ghost" disabled={!ownBg} onClick={() => void setAvatarBg(null).catch((err) => setError(errorMessage(err)))}>Zurücksetzen</Button>
                  </div>
                </div>
              )}
            </div>
          </Card>
        )}

        {tab === 'spiel' && (
          <Card className="space-y-4">
            <p className="label-mono">Spielmodus</p>
            <Toggle label="Spielmodus auf diesem Gerät" checked={gameMode} onChange={setGameMode} />
            <p className="text-sm text-slate-300">Ist er an, startet beim Öffnen der Website direkt die Stadt im Vollbild. Alles andere findest du darin: Lernen und Tests in der Schule, den Shop im Laden, die Aktien in der Bank, die Spiele in der Spielhalle und den Rest auf dem Handy (Taste Tab).</p>
            <p className="text-xs text-slate-400">Das gilt nur für dieses Gerät. Die normale Website bleibt erhalten: Auf dem Handy im Spiel gibt es unten „Zur Website“. Auch ohne Spielmodus sind alle Bereiche in der Stadt erreichbar.</p>
            {noGame && <Notice tone="warn">Der Admin hat das Autospiel gerade gesperrt. Solange öffnet sich die normale Website.</Notice>}
            {!inWorld && !noGame && <Link to="/spiel" className="inline-flex min-h-[48px] items-center gap-2 rounded-xl bg-gradient-to-r from-emerald-400 to-cyan-400 px-5 font-bold text-slate-950"><Gamepad2 size={18} /> Jetzt in die Stadt</Link>}
          </Card>
        )}

        {tab === 'lernen' && (
          <>
            <Card className="space-y-4">
              <p className="label-mono">Sprache, Richtung und Anzahl</p>
              <Field label="Lernsprache">
                <Select value={settings.learn_language} onChange={(e) => void run(() => update({ learn_language: e.target.value }))}>
                  {languages.data?.map((l) => (
                    <option key={l.code} value={l.code}>{l.name}</option>
                  ))}
                </Select>
              </Field>
              <div className="space-y-2">
                <Toggle label="Fremdsprache → Deutsch" checked={settings.direction_to_german} onChange={(v) => setDirection('direction_to_german', v)} />
                <Toggle label="Deutsch → Fremdsprache" checked={settings.direction_to_foreign} onChange={(v) => setDirection('direction_to_foreign', v)} />
              </div>
              <Field
                label="Abfragen pro Runde (1–200)"
                hint={both ? `Bei beiden Richtungen wird jede Vokabel zweimal abgefragt – die Zahl ist gerade (${Math.floor(settings.words_per_round / 2)} Vokabeln).` : undefined}
              >
                <TextInput
                  inputMode="numeric"
                  value={count}
                  onChange={(e) => setCount(e.target.value)}
                  onBlur={commitCount}
                  onKeyDown={(e) => e.key === 'Enter' && commitCount()}
                />
              </Field>
              <p className="text-xs text-slate-500">
                Richtung und Anzahl gelten für die gewählte Lernsprache. Die App merkt sie sich für jede Sprache getrennt und stellt sie beim Wechseln wieder ein.
                {languages.data && Object.keys(settings.language_defaults ?? {}).length > 0 && (
                  <span className="mt-1 block">
                    Gemerkt: {languages.data.filter((l) => settings.language_defaults?.[l.code]).map((l) => {
                      const d = settings.language_defaults![l.code]
                      return `${l.name} ${d.words_per_round} Abfragen, ${d.direction_to_german && d.direction_to_foreign ? 'beide Richtungen' : d.direction_to_german ? 'Fremdsprache → Deutsch' : 'Deutsch → Fremdsprache'}`
                    }).join(' · ')}
                  </span>
                )}
              </p>
            </Card>
            <Card className="space-y-4">
              <p className="label-mono">Runde</p>
              <Toggle label="Groß-/Kleinschreibung beachten" checked={settings.case_sensitive} onChange={(v) => void run(() => update({ case_sensitive: v }))} />
              <Toggle label="Falsche Vokabeln am Ende wiederholen, bis alle richtig sind" checked={settings.repeat_until_correct} onChange={(v) => void run(() => update({ repeat_until_correct: v }))} />
              <p className="text-xs text-slate-500">Nach der Lernrunde kommen alle falsch beantworteten Fragen so lange noch einmal dran, bis du jede richtig hattest. Dein Lernstand ändert sich dadurch nicht.</p>
            </Card>
          </>
        )}

        {tab === 'hinweise' && (
          <Card className="space-y-4">
            <p className="label-mono">Kleine Hinweise am Rand</p>
            <p className="text-sm text-slate-400">Sie erscheinen oben am Bildschirmrand, nehmen keinen Fokus und stören dich auch beim Lernen und Spielen nicht.</p>
            <Toggle label="Wenn mich jemand im Chat mit @ erwähnt" checked={settings.notify_mentions} onChange={(v) => void run(() => update({ notify_mentions: v }))} />
            <Toggle label="Bei jeder neuen Chat-Nachricht" checked={settings.notify_chat} onChange={(v) => void run(() => update({ notify_chat: v }))} />
            <Toggle label="Wenn mein 3D-Druck fertig ist" checked={settings.notify_print} onChange={(v) => void run(() => update({ notify_print: v }))} />
            <Field label="Wenn jemand online kommt" hint="Wer seinen Online-Status versteckt hat, löst nie einen Hinweis aus.">
              <Select value={settings.notify_online} onChange={(e) => void run(() => update({ notify_online: e.target.value as NotifyOnline }))}>
                <option value="off">Nie</option>
                <option value="staff">Nur Mods und Admins</option>
                <option value="all">Alle</option>
              </Select>
            </Field>
            <Field label="Nachrichten vom Team" hint="„Am Rand“ erscheint sofort, auch beim Lernen und Spielen, und bleibt, bis du sie wegklickst. „Fenster“ wartet, bis du fertig bist.">
              <Select value={settings.notify_dm} onChange={(e) => void run(() => update({ notify_dm: e.target.value as NotifyDm }))}>
                <option value="window">Als Fenster (nach dem Lernen/Spielen)</option>
                <option value="edge">Als Hinweis am Rand (sofort)</option>
              </Select>
            </Field>
            <Button variant="secondary" onClick={notify.preview}>Beispiel-Hinweis zeigen</Button>
            <PushSettings />
          </Card>
        )}

        {tab === 'sicherheit' && (
          <Card>
            <p className="label-mono mb-4">Passwort ändern</p>
            <form onSubmit={changePassword} className="space-y-4">
              <Field label="Aktuelles Passwort">
                <TextInput type="password" autoComplete="current-password" value={oldPw} onChange={(e) => setOldPw(e.target.value)} />
              </Field>
              <Field label="Neues Passwort" hint="Mindestens 8 Zeichen.">
                <TextInput type="password" autoComplete="new-password" value={newPw} onChange={(e) => setNewPw(e.target.value)} />
              </Field>
              <Field label="Neues Passwort wiederholen">
                <TextInput type="password" autoComplete="new-password" value={newPw2} onChange={(e) => setNewPw2(e.target.value)} />
              </Field>
              <Button type="submit" busy={busy} disabled={!oldPw || !newPw || !newPw2}>Passwort ändern</Button>
            </form>
          </Card>
        )}
      </div>
    </div>
  )
}
