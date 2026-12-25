import { Route, Routes } from 'react-router-dom'
import { Gate, pageRoutes } from '../../pageRoutes'
import ArenaGame from '../arena/ArenaGame'
import BossFight from './BossFight'
import Boutique from './Boutique'

/** Alle Seiten der Website plus die Extras der Stadt */
export default function HubPages() {
  return (
    <Routes>
      <Route path="boss" element={<Gate k="learn"><BossFight /></Gate>} />
      <Route path="boutique" element={<Gate k="shop"><Boutique /></Gate>} />
      <Route path="paintball" element={<Gate k="games"><ArenaGame key="p" mode="paintball" /></Gate>} />
      <Route path="lasertag" element={<Gate k="games"><ArenaGame key="l" mode="lasertag" /></Gate>} />
      {pageRoutes()}
    </Routes>
  )
}
