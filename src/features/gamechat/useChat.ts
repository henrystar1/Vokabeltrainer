import { useSyncExternalStore } from 'react'
import { gameChat, type GameChat } from './store'
export function useChat(): GameChat { useSyncExternalStore(gameChat.subscribe, gameChat.snapshot, gameChat.snapshot); return gameChat }
