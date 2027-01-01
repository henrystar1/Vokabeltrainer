import { useEffect, useState, type ReactNode } from 'react'
import { matchSubTab } from '../lib/subTabs'
import { useSearchParams } from 'react-router-dom'
import { Ban, BellRing, Box, Sparkles, ListOrdered, Palette, Printer, Calculator, Flag, Gift, KeyRound, UserPlus, Power, MessageSquarePlus, Radio, ShieldCheck, SlidersHorizontal, Store, Ticket, Users } from 'lucide-react'
import PageHeader from '../components/ui/PageHeader'
import { ErrorBox, Spinner } from '../components/ui/States'
import { useAuth } from '../features/auth/AuthProvider'
import { useAsync } from '../lib/useAsync'
import LimitedTab from './admin/LimitedTab'
import SpectateTab from './admin/SpectateTab'
import { getMyPermissions, staffCanSeeGames, staffCanSeeOnline } from '../services/koins'
import FeedbackTab from './admin/FeedbackTab'
import { CodesSection, GrantSection, ItemsSection } from './admin/KoinsTab'
import AccountsTab from './admin/AccountsTab'
import LocksTab from './admin/LocksTab'
import ModRightsTab from './admin/ModRightsTab'
import StaffRightsTab from './admin/StaffRightsTab'
import OnlineTab from './admin/OnlineTab'
import ReviewsTab from './admin/ReviewsTab'
import RulesTab from './admin/RulesTab'
import UsersTab from './admin/UsersTab'
import StocksTab from './admin/StocksTab'
import CarsTab from './admin/CarsTab'
import BackupTab from './admin/BackupTab'
import UmzugTab from './admin/UmzugTab'
import QueueTab from './admin/print/QueueTab'
import CatalogTab from './admin/print/CatalogTab'
import ColorsTab from './admin/print/ColorsTab'
import PricesTab from './admin/print/PricesTab'
import BansTab from './admin/print/BansTab'
import PlusTab from './admin/PlusTab'
import PlusMoneyTab from './admin/PlusMoneyTab'
import GameDbsTab from './admin/GameDbsTab'
import PushTab from './admin/PushTab'
import { adminPlusCounts } from '../services/plus'
import { usePrintTodo } from '../features/print/hooks'

type Tab = 'reviews' | 'feedback' | 'online' | 'users' | 'staff' | 'modrights' | 'rules' | 'shop' | 'codes' | 'grant' | 'locks' | 'accounts' | 'pqueue' | 'pcatalog' | 'pcolors' | 'pprices' | 'gamedbs' | 'push' | 'pbans' | 'plus' | 'plusmoney' | 'limited' | 'spectate' | 'stocks' | 'cars' | 'backup' | 'umzug'

/** Adresse ?bereich=… → Startseite der Verwaltung. */
const DEEP_LINKS: Record<string, Tab> = { druck: 'pqueue', 'druck-katalog': 'pcatalog', 'druck-preise': 'pprices' }
interface TabDef { id: Tab; label: string; icon: ReactNode }
interface Group { id: string; label: string; icon: ReactNode; tabs: TabDef[] }

/** Verwaltung: oben die Bereiche, darunter die Seiten des Bereichs. Was jemand sieht, hängt von seinen Rechten ab. */
export default function Admin() {
  const { isAdmin, role } = useAuth()
  const perms = useAsync(getMyPermissions, [])
  const p = perms.data
  const seeGames = useAsync(() => (isAdmin ? Promise.resolve(true) : staffCanSeeGames().catch(() => false)), [isAdmin])
  const seeOnline = useAsync(() => (isAdmin ? Promise.resolve(true) : staffCanSeeOnline().catch(() => false)), [isAdmin])
  const todo = usePrintTodo()
  const [params] = useSearchParams()
  const plusCounts = useAsync(() => (isAdmin ? adminPlusCounts() : Promise.resolve({ requests: 0, ai_problem: false })), [isAdmin])
  useEffect(() => {
    const t = window.setInterval(() => plusCounts.reload(), 60_000)
    return () => window.clearInterval(t)
  }, [plusCounts.reload])
  const plusTodo = (plusCounts.data?.requests ?? 0) + (plusCounts.data?.ai_problem ? 1 : 0)

  const groups: Group[] = [
    {
      id: 'mod',
      label: 'Moderation',
      icon: <ShieldCheck size={16} />,
      tabs: [
        { id: 'reviews', label: 'Prüfanfragen', icon: <Flag size={15} /> },
        { id: 'feedback', label: 'Feedback', icon: <MessageSquarePlus size={15} /> },
        ...(isAdmin ? [{ id: 'limited' as const, label: 'Limitierte Artikel', icon: <Sparkles size={15} /> }] : []),
        ...(isAdmin || seeGames.data ? [{ id: 'spectate' as const, label: 'Spiele ansehen', icon: <Radio size={15} /> }] : []),
        ...(isAdmin || seeOnline.data ? [{ id: 'online' as const, label: isAdmin ? 'Online & Nachrichten' : 'Live-Sicht', icon: <Radio size={15} /> }] : []),
      ],
    },
    ...(isAdmin
      ? [{
          id: 'people',
          label: 'Nutzer',
          icon: <Users size={16} />,
          tabs: [
            { id: 'users' as const, label: 'Benutzer', icon: <Users size={15} /> },
            { id: 'accounts' as const, label: 'Konten anlegen', icon: <UserPlus size={15} /> },
            { id: 'modrights' as const, label: 'Standard-Rechte', icon: <KeyRound size={15} /> },
          ],
        }]
      : []),
    ...(p && (p.settings || p.shop || isAdmin)
      ? [{
          id: 'economy',
          label: 'Regeln & Wirtschaft',
          icon: <SlidersHorizontal size={16} />,
          tabs: [
            ...(p.settings ? [{ id: 'rules' as const, label: 'Zahlen', icon: <SlidersHorizontal size={15} /> }] : []),
            ...(p.shop ? [{ id: 'shop' as const, label: 'Shop-Preise', icon: <Store size={15} /> }] : []),
            ...(isAdmin ? [{ id: 'codes' as const, label: 'Codes', icon: <Ticket size={15} /> }, { id: 'grant' as const, label: 'Coins schenken', icon: <Gift size={15} /> }, { id: 'gamedbs' as const, label: 'Spiel-Datenbanken', icon: <Radio size={15} /> }, { id: 'push' as const, label: 'Mitteilungen', icon: <BellRing size={15} /> }, { id: 'locks' as const, label: 'Sperren', icon: <Power size={15} /> }, { id: 'stocks' as const, label: 'Börse', icon: <Store size={15} /> }, { id: 'cars' as const, label: 'Autos', icon: <Store size={15} /> }, { id: 'backup' as const, label: 'Backup', icon: <Power size={15} /> }, { id: 'umzug' as const, label: 'Umzug', icon: <Radio size={15} /> }] : []),
          ],
        }]
      : []),
    ...(isAdmin
      ? [{
          id: 'print',
          label: todo && todo.todo > 0 ? `3D-Druck (${todo.todo})` : '3D-Druck',
          icon: <Printer size={16} />,
          tabs: [
            { id: 'pqueue' as const, label: todo && todo.todo > 0 ? `Warteschlange (${todo.todo})` : 'Warteschlange', icon: <ListOrdered size={15} /> },
            { id: 'pcatalog' as const, label: 'Katalog', icon: <Box size={15} /> },
            { id: 'pcolors' as const, label: 'Farben', icon: <Palette size={15} /> },
            { id: 'pprices' as const, label: 'Preise & Werte', icon: <Calculator size={15} /> },
            { id: 'pbans' as const, label: 'Gesperrt', icon: <Ban size={15} /> },
          ],
        },
        {
          id: 'plus',
          label: plusTodo > 0 ? `Plus & Pro (${plusTodo})` : 'Plus & Pro',
          icon: <Sparkles size={16} />,
          tabs: [
            { id: 'plus' as const, label: plusTodo > 0 ? `Anfragen & KI (${plusTodo})` : 'Anfragen & KI', icon: <Sparkles size={15} /> },
            { id: 'plusmoney' as const, label: 'Preise & Verdienst', icon: <Calculator size={15} /> },
          ],
        }]
      : []),
  ]

  const [tab, setTab] = useState<Tab>(DEEP_LINKS[params.get('bereich') ?? ''] ?? (matchSubTab('/verwaltung', params.get('t')) as Tab | null) ?? 'reviews')
  const group = groups.find((g) => g.tabs.some((t) => t.id === tab)) ?? groups[0]
  const active = group.tabs.some((t) => t.id === tab) ? tab : group.tabs[0].id

  const pill = (on: boolean) =>
    `inline-flex min-h-[44px] items-center gap-2 rounded-xl px-4 text-sm font-medium transition ${
      on ? 'bg-accent-cyan/10 text-accent-cyan shadow-[inset_0_0_0_1px_rgb(var(--c-cyan)/0.25)]' : 'text-slate-400 hover:bg-white/5 hover:text-slate-100'
    }`

  return (
    <div>
      <PageHeader eyebrow={role === 'admin' ? 'Admin' : role === 'alphamod' ? 'Alphamod' : 'Mod'} title="Verwaltung" />
      {perms.error && <ErrorBox message={perms.error} onRetry={perms.reload} />}
      {perms.loading && !p && <Spinner />}
      <nav aria-label="Bereiche" className="mb-3 flex flex-wrap gap-2 border-b border-white/10 pb-3">
        {groups.map((g) => (
          <button key={g.id} type="button" onClick={() => setTab(g.tabs[0].id)} className={pill(g.id === group.id)}>
            {g.icon} {g.label}
          </button>
        ))}
      </nav>
      {group.tabs.length > 1 && (
        <div className="mb-5 flex flex-wrap gap-1.5" role="tablist">
          {group.tabs.map((t) => (
            <button key={t.id} type="button" role="tab" aria-selected={t.id === active} onClick={() => setTab(t.id)} className={`${pill(t.id === active)} !min-h-[40px] !px-3`}>
              {t.icon} {t.label}
            </button>
          ))}
        </div>
      )}
      {group.tabs.length === 1 && <div className="mb-5" />}
      {active === 'reviews' && <ReviewsTab />}
      {active === 'feedback' && <FeedbackTab />}
      {active === 'stocks' && isAdmin && <StocksTab />}
      {active === 'cars' && isAdmin && <CarsTab />}
      {active === 'backup' && isAdmin && <BackupTab />}
      {active === 'umzug' && isAdmin && <UmzugTab />}
      {active === 'online' && (isAdmin || seeOnline.data) && <OnlineTab />}
      {active === 'limited' && isAdmin && <LimitedTab />}
      {active === 'spectate' && (isAdmin || seeGames.data) && <SpectateTab />}
      {active === 'users' && isAdmin && <UsersTab />}
      {active === 'accounts' && isAdmin && <AccountsTab />}
      {active === 'staff' && isAdmin && <StaffRightsTab />}
      {active === 'modrights' && isAdmin && <ModRightsTab />}
      {active === 'rules' && p?.settings && <RulesTab perms={p} />}
      {active === 'shop' && p?.shop && <ItemsSection />}
      {active === 'codes' && isAdmin && <CodesSection />}
      {active === 'grant' && isAdmin && <GrantSection />}
      {active === 'locks' && isAdmin && <LocksTab />}
      {active === 'gamedbs' && isAdmin && <GameDbsTab />}
      {active === 'push' && isAdmin && <PushTab />}
      {active === 'pqueue' && isAdmin && <QueueTab />}
      {active === 'pcatalog' && isAdmin && <CatalogTab />}
      {active === 'pcolors' && isAdmin && <ColorsTab />}
      {active === 'pprices' && isAdmin && <PricesTab />}
      {active === 'pbans' && isAdmin && <BansTab />}
      {active === 'plus' && isAdmin && <PlusTab />}
      {active === 'plusmoney' && isAdmin && <PlusMoneyTab />}
    </div>
  )
}
