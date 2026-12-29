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
import { klingel, leuteAus, setStadtLeute, stadtAus, useErreichbar } from './telefonNetz'

let abbau: Promise<unknown> = Promise.resolve()

/** Telefon für die ganze Website (Update 236): Wer die Seite offen hat, ist in einem gemeinsamen Kanal angemeldet und kann angerufen werden.
 *  Über den Kanal geht nur das Klingeln, der Ton läuft direkt von Gerät zu Gerät (gamechat/voice.ts). In der Stadt zeigt das Spiel den Anruf selbst an. */
export default function Telefon() {
  const { user, displayName, profileReady, blocked, approved, hidePresence } = useAuth(), { locked } = useLocks(), c = useChat(), nav = useNavigate(), da = useErreichbar()
  const me = user?.id, name = displayName?.trim() || 'Spieler', an = !!me && profileReady && approved && !blocked && !locked.has('chat'), zeig = !hidePresence, stadt = c.inStadt, call = c.call
  const leute = useRef<Person[]>([]), ich = useRef({ name, zeig, da, stadt }), kanal = useRef<RealtimeChannel | null>(null); ich.current = { name, zeig, da, stadt }
  /** So stehe ich in der Liste: Name, in der Stadt (s) und ob man mich anrufen darf (a) */
  const karte = (): Record<string, unknown> => ({ n: ich.current.name, s: ich.current.stadt ? 1 : 0, ...(ich.current.da ? {} : { a: 0 }) })
  useEffect(() => {
    if (!an || !me) return
    let tot = false, joined = false; leute.current = []
    // Erst muss der alte Kanal ganz weg sein, sonst gibt Supabase denselben noch einmal heraus
    void abbau.then(() => {
      if (tot) return
      const ch = supabase.channel('vt-telefon', { config: { broadcast: { self: false }, presence: { key: me } } }); kanal.current = ch
      ch.on('presence', { event: 'sync' }, () => { if (tot) return; const s = ch.presenceState(); leute.current = leuteAus(s, me); setStadtLeute(stadtAus(s)); gameChat.neueLeute() })
      for (const e of ['ca', 'tx'] as const) ch.on('broadcast', { event: e }, ({ payload }) => { const p = payload as Record<string, unknown> | undefined; if (!tot && p?.to === me && (ich.current.da || e !== 'ca' || p.k !== 'ring')) gameChat.receive(e, p) })
      ch.subscribe((s) => { joined = s === 'SUBSCRIBED'; if (joined && ich.current.zeig) void ch.track(karte()) })
      gameChat.connectBasis({
        me, name: ich.current.name, people: () => leute.current, sound: klingel,
        send: (to, event, payload) => { if (!joined || !to) return false; void ch.send({ type: 'broadcast', event, payload }).catch(() => undefined); return true },
      })
    })
    return () => { tot = true; gameChat.connectBasis(null); leute.current = []; setStadtLeute([]); const ch = kanal.current; kanal.current = null; if (ch) abbau = supabase.removeChannel(ch).catch(() => undefined) }
  }, [an, me])
  // Name geändert, Stadt betreten oder verlassen, nicht mehr erreichbar: nur die eigene Anmeldung ändern
  useEffect(() => { const ch = kanal.current; if (ch?.state !== 'joined') return; if (zeig) void ch.track(karte()); else void ch.untrack() }, [name, zeig, da, stadt])
  // Klingelt es, während man in einem anderen Fenster ist, sieht man es am Titel (und als Mitteilung, falls erlaubt)
  const klingelt = call?.phase === 'klingelt' ? call.name : ''
  useEffect(() => {
    if (!klingelt) return
    const alt = document.title; let k = 0; const t = window.setInterval(() => { document.title = ++k % 2 ? `📞 ${klingelt} ruft an` : alt }, 900)
    let m: Notification | null = null; try { if (document.hidden && 'Notification' in window && Notification.permission === 'granted') { m = new Notification(`${klingelt} ruft dich an`, { body: 'Tippe hier, um ranzugehen.' }); m.onclick = () => { window.focus(); m?.close() } } } catch { /* am Handy nur über den Service Worker */ }
    return () => { window.clearInterval(t); document.title = alt; m?.close() }
  }, [klingelt])
  if (!an || c.inStadt || (!call && !c.banners.length)) return null
  return createPortal(<Banners hint="" onOpen={() => nav('/anrufen')} />, document.body)
}
