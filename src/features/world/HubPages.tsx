import { Route, Routes } from 'react-router-dom'
import { Gate, pageRoutes } from '../../pageRoutes'
import BossFight from './BossFight'
import Boutique from './Boutique'

/** Alle Seiten der Website plus die beiden Extras der Stadt */
export default function HubPages() {
  return (
    <Routes>
      <Route path="boss" element={<Gate k="learn"><BossFight /></Gate>} />
      <Route path="boutique" element={<Gate k="shop"><Boutique /></Gate>} />
      {pageRoutes()}
    </Routes>
  )
}
