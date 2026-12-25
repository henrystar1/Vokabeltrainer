import { Navigate } from 'react-router-dom'
import Dashboard from '../../pages/Dashboard'
import { useStartsGame } from './gameMode'

/** Startseite: normale Übersicht oder, im Spielmodus, direkt die Stadt */
export default function StartPage() { return useStartsGame() ? <Navigate to="/spiel" replace /> : <Dashboard /> }
