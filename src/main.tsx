import { StrictMode } from 'react'
import { createRoot } from 'react-dom/client'
import { BrowserRouter } from 'react-router-dom'
import './fonts/fonts.css'
import App from './App'
import { AuthProvider } from './features/auth/AuthProvider'
import { LocksProvider } from './features/locks/LocksProvider'
import PresenceProvider from './features/presence/PresenceProvider'
import { WalletProvider } from './features/koins/WalletProvider'
import ThemeApplier from './features/shop/ThemeProvider'
import { SettingsProvider } from './features/settings/SettingsProvider'
import './index.css'
import Fehlerschutz from './components/ui/Fehlerschutz'
import AbsturzWache from './features/absturz/AbsturzWache'
import NeueVersion from './features/version/NeueVersion'
import Telefon from './features/telefon/Telefon'
import { schutzAn } from './lib/absturz'
import { registerServiceWorker } from './lib/serviceWorker'
import { flushOfflineQueue } from './services/rpc'

schutzAn()
registerServiceWorker()
void flushOfflineQueue().catch(() => undefined)
window.addEventListener('online', () => { void flushOfflineQueue().catch(() => undefined) })

createRoot(document.getElementById('root')!).render(
  <StrictMode>
    <Fehlerschutz>
    <BrowserRouter basename={import.meta.env.BASE_URL}>
      <AuthProvider>
        <ThemeApplier />
        <WalletProvider>
          <SettingsProvider>
            <LocksProvider>
              <PresenceProvider>
                <App />
                <Telefon />
                <AbsturzWache />
                <NeueVersion />
              </PresenceProvider>
            </LocksProvider>
          </SettingsProvider>
        </WalletProvider>
      </AuthProvider>
    </BrowserRouter>
    </Fehlerschutz>
  </StrictMode>,
)
