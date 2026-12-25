import { lazy, Suspense } from 'react'
import { APP_UPDATE } from './version'
import { Route, Routes, useLocation } from 'react-router-dom'
import VersionTag from './components/ui/VersionTag'
import AppShell from './components/layout/AppShell'
import RequireAuth from './components/layout/RequireAuth'
import { isSupabaseConfigured } from './lib/supabaseClient'
import { Spinner } from './components/ui/States'
import ConfigMissing from './pages/ConfigMissing'
import { pageRoutes } from './pageRoutes'
import StartPage from './features/world/StartPage'
const GameHome = lazy(() => import('./features/world/GameHome'))
const Umzug = lazy(() => import('./pages/Umzug'))
import ForgotPassword from './pages/auth/ForgotPassword'
import Login from './pages/auth/Login'
import Impressum from './pages/legal/Impressum'
import Updates from './pages/Updates'
import Datenschutz from './pages/legal/Datenschutz'
import Register from './pages/auth/Register'
import ResetPassword from './pages/auth/ResetPassword'

/** Auf den Seiten ohne Menü (Anmelden usw.) steht die Versionsnummer fest unten; in der App zeigt sie AppShell. */
function AuthVersion() {
  const { pathname } = useLocation()
  const p = pathname.replace(/\/+$/, '').split('/').pop() ?? ''
  if (!['anmelden', 'registrieren', 'passwort-vergessen', 'passwort-neu'].includes(p)) return null
  return <VersionTag className="fixed inset-x-0 bottom-2 pointer-events-none" />
}

export default function App() {
  if (!isSupabaseConfigured) return <ConfigMissing />
  return (
    <>
    <Routes>
      <Route path="updates" element={<Updates />} />
      <Route path="impressum" element={<Impressum />} />
      <Route path="datenschutz" element={<Datenschutz />} />
      <Route path="umzug" element={<Suspense fallback={<Spinner />}><Umzug /></Suspense>} />
      <Route path="anmelden" element={<Login />} />
      <Route path="registrieren" element={<Register />} />
      <Route path="passwort-vergessen" element={<ForgotPassword />} />
      <Route path="passwort-neu" element={<ResetPassword />} />
      <Route element={<RequireAuth />}>
        <Route path="spiel" element={<Suspense fallback={<Spinner label={`Lädt … Update ${APP_UPDATE}`} />}><GameHome /></Suspense>} />
        <Route element={<AppShell />}>
          {pageRoutes(<StartPage />)}
        </Route>
      </Route>
    </Routes>
    <AuthVersion />
    </>
  )
}
