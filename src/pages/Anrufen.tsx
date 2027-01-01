import Card from '../components/ui/Card'
import { useAuth } from '../features/auth/AuthProvider'
import PushSettings from '../features/push/PushSettings'
import Kontakte from '../features/telefon/Kontakte'
import { setErreichbar, useErreichbar } from '../features/telefon/telefonNetz'

/** Telefon der Website: Kontakte von A bis Z, darunter die eigenen Einstellungen */
export default function Anrufen() {
  const da = useErreichbar(), { hidePresence } = useAuth()
  return (
    <div className="mx-auto max-w-xl space-y-4">
      <Kontakte />
      <Card>
        <label className="flex min-h-[44px] cursor-pointer items-center gap-3 text-sm">
          <input type="checkbox" className="h-5 w-5" checked={da && !hidePresence} disabled={hidePresence} onChange={(e) => setErreichbar(e.target.checked)} />
          <span>{hidePresence ? 'Du bist versteckt und kannst nicht angerufen werden. Das änderst du in den Einstellungen.' : 'Andere dürfen mich anrufen.'} Der Admin kann dich immer anrufen.</span>
        </label>
        <h2 className="mt-4 border-t border-white/10 pt-4 font-semibold">Auch klingeln, wenn die Website zu ist</h2>
        <p className="mb-3 mt-1 text-sm text-slate-300">Schalte dafür auf diesem Gerät die Mitteilungen ein. Am iPad geht das nur, wenn die Seite auf dem Home-Bildschirm liegt und du sie von dort öffnest.</p>
        <PushSettings />
      </Card>
    </div>
  )
}
