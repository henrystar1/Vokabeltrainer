import { useEffect, useRef } from 'react'
import { createPortal } from 'react-dom'
import type { RealtimeChannel } from '@supabase/supabase-js'
import { useNavigate } from 'react-router-dom'
import { supabase } from '../../lib/supabaseClient'
import { useAuth } from '../auth/AuthProvider'
import Banners from '../gamechat/Banners'
import { gameChat, type Person } from '../gamechat/store'
import { useChat } from '../gamechat/useChat'
import { useLocks } from '../locks/LocksProvider'
import { verlaufDazu } from './kontaktListe'
import Kleinfenster from './Kleinfenster'
import { pruefeRuf, rufErledigt } from './ruf'
import { annehmen, hoereAufKnoepfe, rufMeldungWeg, sollRan, zeigeRuf } from './rufMeldung'
import { klingel, leuteAus, setMelder, setStadtLeute, stadtAus, useErreichbar } from './telefonNetz'

let abbau: Promise<unknown> = Promise.resolve()

/** Telefon für die ganze Website (Update 236): Wer die Seite offen hat, ist in einem gemeinsamen Kanal angemeldet und kann angerufen werden.
 *  Über den Kanal geht nur das Klingeln, der Ton läuft direkt von Gerät zu Gerät (gamechat/voice.ts). In der Stadt zeigt das Spiel den Anruf selbst an. */
export default function Telefon() {
  const { user, displayName, profileReady, blocked, approved, hidePresence, isAdmin } = useAuth(), { locked } = useLocks(), c = useChat(), nav = useNavigate(), da = useErreichbar()
  const me = user?.id, name = displayName?.trim() || 'Spieler', an = !!me && profileReady && approved && !blocked && !locked.has('chat'), zeig = !hidePresence, stadt = c.inStadt, call = c.call
  const leute = useRef<Person[]>([]), ich = useRef({ name, zeig, da, stadt, isAdmin }), kanal = useRef<RealtimeChannel | null>(null); ich.current = { name, zeig, da, stadt, isAdmin }
  /** So stehe ich in der Liste: Name, in der Stadt (s) und ob man mich anrufen darf (a) */
  const karte = (): Record<string, unknown> => ({ n: ich.current.name, s: ich.current.stadt ? 1 : 0, ...(ich.current.da ? {} : { a: 0 }) })
  useEffect(() => {
    if (!an || !me) return
    let tot = false, joined = false; leute.current = []
    // Erst muss der alte Kanal ganz weg sein, sonst gibt Supabase denselben noch einmal heraus
    void abbau.then(() => {
      if (tot) return
      const ch = supabase.channel('vt-telefon', { config: { broadcast: { self: false }, presence: { key: me } } }); kanal.current = ch
      ch.on('presence', { event: 'sync' }, () => { if (tot) return; const s = ch.presenceState(); leute.current = leuteAus(s, me, ich.current.isAdmin); setStadtLeute(stadtAus(s)); gameChat.neueLeute() })
      for (const e of ['ca', 'tx'] as const) ch.on('broadcast', { event: e }, ({ payload }) => { const p = payload as Record<string, unknown> | undefined; if (tot || p?.to !== me) return; const q = { ...p, ok: false }
        // Anruf vom Admin: klingelt auch bei „Anrufe aus“, aber erst, wenn die Datenbank ihn bestätigt
        if (e === 'ca' && p.k === 'ring' && p.nr) { void pruefeRuf(p.nr).then((n) => { if (tot || n === undefined) return; if (n?.admin) gameChat.receive(e, { ...p, ok: true, n: n.name }); else if (n) { if (ich.current.da) gameChat.receive(e, { ...p, ok: true, w: 0, n: n.name }) } else if (ich.current.da) gameChat.receive(e, { ...q, nr: undefined }) }); return }
        if (ich.current.da || e !== 'ca' || p.k !== 'ring') gameChat.receive(e, q) })
      ch.on('broadcast', { event: 'cr' }, () => { if (!tot && ich.current.isAdmin) window.dispatchEvent(new Event('vt-absturz')) })
      setMelder(() => { if (joined) void ch.send({ type: 'broadcast', event: 'cr', payload: {} }).catch(() => undefined) })
      ch.subscribe((s) => { joined = s === 'SUBSCRIBED'; if (joined && ich.current.zeig) void ch.track(karte()) })
      gameChat.connectBasis({
        me, name: ich.current.name, people: () => leute.current, sound: klingel,
        send: (to, event, payload) => { if (!joined || !to) return false; void ch.send({ type: 'broadcast', event, payload }).catch(() => undefined); return true },
      })
    })
    return () => { tot = true; setMelder(null); gameChat.connectBasis(null); leute.current = []; setStadtLeute([]); const ch = kanal.current; kanal.current = null; if (ch) abbau = supabase.removeChannel(ch).catch(() => undefined) }
  }, [an, me])
  // Name geändert, Stadt betreten oder verlassen, nicht mehr erreichbar: nur die eigene Anmeldung ändern
  useEffect(() => { const ch = kanal.current; if (ch?.state !== 'joined') return; if (zeig) void ch.track(karte()); else void ch.untrack() }, [name, zeig, da, stadt])
  // Admin-Anruf vorbei: angenommen oder abgelehnt räumt die Nachricht weg, verpasst lässt sie stehen
  const ruf = useRef<{ nr: string; ran: boolean; ab: number } | null>(null), nr = call?.nr, ran = !!call && call.phase !== 'klingelt' && call.phase !== 'ruft'
  const rein = useRef<{ u: string; name: string; ran: boolean } | null>(null)
  useEffect(() => { if (call?.phase === 'klingelt') rein.current = { u: call.u, name: call.name, ran: false }; else if (call && rein.current?.u === call.u) rein.current.ran = true; else if (!call && rein.current) { const q = rein.current; rein.current = null; verlaufDazu({ id: q.u, name: q.name, at: Date.now(), art: q.ran ? 'rein' : 'verpasst' }) } }, [call?.phase, call?.u, call])
  useEffect(() => { if (nr && call?.phase === 'klingelt') ruf.current = { nr, ran: false, ab: Date.now() }; else if (ruf.current && nr && ran) ruf.current.ran = true; else if (ruf.current && !nr) { rufErledigt(ruf.current.nr, !ruf.current.ran && !c.abgelehnt); ruf.current = null } }, [nr, ran, call?.phase, c])
  // Klingelt es, während man in einem anderen Fenster ist, sieht man es am Titel (und als Mitteilung, falls erlaubt)
  const klingelt = call?.phase === 'klingelt' ? call.name : ''
  useEffect(() => {
    if (!klingelt) return
    const alt = document.title; let k = 0; const t = window.setInterval(() => { document.title = ++k % 2 ? `📞 ${klingelt} ruft an` : alt }, 900)
    if (sollRan()) annehmen(); else if (document.hidden || !document.hasFocus()) void zeigeRuf(klingelt)
    return () => { window.clearInterval(t); document.title = alt; void rufMeldungWeg() }
  }, [klingelt])
  useEffect(() => (an ? hoereAufKnoepfe() : undefined), [an])
  if (!an) return null
  return <><Kleinfenster />{!c.inStadt && (call || c.banners.length > 0) && createPortal(<Banners hint="" onOpen={() => nav('/anrufen')} />, document.body)}</>
}
