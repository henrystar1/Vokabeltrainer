import { Route, Routes } from 'react-router-dom'
import { Gate, pageRoutes } from '../../pageRoutes'
import { MessagesApp, PhoneApp, ThreadApp } from '../gamechat/apps'
import ArenaGame from '../arena/ArenaGame'
import BossFight from './BossFight'
import Boutique from './Boutique'
import DutyApp from './DutyApp'

/** Alle Seiten der Website plus die Extras der Stadt */
export default function HubPages() {
  return (
    <Routes>
      <Route path="boss" element={<Gate k="learn"><BossFight /></Gate>} />
      <Route path="boutique" element={<Gate k="shop"><Boutique /></Gate>} />
      <Route path="paintball" element={<Gate k="games"><ArenaGame key="p" mode="paintball" /></Gate>} />
      <Route path="lasertag" element={<Gate k="games"><ArenaGame key="l" mode="lasertag" /></Gate>} />
      <Route path="nachrichten" element={<Gate k="chat"><MessagesApp /></Gate>} />
      <Route path="nachrichten/:id" element={<Gate k="chat"><ThreadApp /></Gate>} />
      <Route path="dienst" element={<DutyApp />} />
      <Route path="telefon" element={<Gate k="chat"><PhoneApp /></Gate>} />
      {pageRoutes()}
    </Routes>
  )
}
