import { Component, type ErrorInfo, type ReactNode } from 'react'
import { darfNeuLaden, istLadefehler } from '../../lib/absturz'
import { neuLadenGeplant } from '../../lib/stadtLauf'
import { forceUpdate } from '../../lib/serviceWorker'

/** Fängt Fehler der ganzen Seite ab: statt einer weißen Seite gibt es eine Meldung mit Knopf zum Neuladen */
export default class Fehlerschutz extends Component<{ children: ReactNode }, { fehler: string; laden: boolean }> {
  state = { fehler: '', laden: false }
  static getDerivedStateFromError(e: unknown) { return { fehler: String((e as { message?: unknown } | null)?.message ?? e).slice(0, 300) || 'Unbekannter Fehler', laden: istLadefehler(e) } }
  componentDidCatch(e: unknown, i: ErrorInfo) { console.error(e, i.componentStack); if (istLadefehler(e) && darfNeuLaden()) { neuLadenGeplant(); window.location.reload() } }
  render() {
    const { fehler, laden } = this.state; if (!fehler) return this.props.children
    return (
      <div role="alert" style={{ position: 'fixed', inset: 0, display: 'grid', placeItems: 'center', padding: 24, background: '#0b1020', color: '#fff', textAlign: 'center' }}>
        <div style={{ maxWidth: 420 }}>
          <h1 style={{ fontSize: 24, fontWeight: 700 }}>{laden ? 'Die Seite wurde nicht ganz geladen' : 'Hier ist etwas schiefgegangen'}</h1>
          <p style={{ margin: '12px 0 20px', lineHeight: 1.5 }}>{laden ? 'Es gibt ein neues Update, oder deine Verbindung war kurz weg. Lade die Seite neu.' : 'Lade die Seite neu. Kommt das wieder, schick Henry den Text unten.'}</p>
          <button type="button" onClick={() => void forceUpdate()} style={{ minHeight: 48, padding: '0 24px', borderRadius: 14, background: '#22d3ee', color: '#06121c', fontWeight: 700 }}>Neu laden</button>
          <p translate="no" style={{ marginTop: 20, fontSize: 12, opacity: 0.7, overflowWrap: 'anywhere' }}>{fehler}</p>
        </div>
      </div>
    )
  }
}
