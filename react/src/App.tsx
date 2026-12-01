import { useReducer, useState } from 'react'
import { GameScene } from './components/GameScene.tsx'
import { LobbyScreen } from './components/LobbyScreen.tsx'
import { OverScreen } from './components/OverScreen.tsx'
import type { GameMode } from './engine/types.ts'
import { DEFAULT_FOOD_COLOR } from './renderer.ts'
import { SessionContext, initialSession, sessionReducer } from './state/session.ts'

export function App() {
  const [session, dispatch] = useReducer(sessionReducer, initialSession)
  const [gameSettings, setGameSettings] = useState<{
    readonly mode: GameMode
    readonly foodColor: string
  }>({ mode: 'default', foodColor: DEFAULT_FOOD_COLOR })

  return (
    <SessionContext value={{ session, dispatch }}>
      <h1>Arène</h1>
      {session.screen === 'lobby' && <LobbyScreen />}
      {session.screen === 'playing' && (
        <GameScene
          level={session.level}
          players={session.players}
          initialMode={gameSettings.mode}
          initialFoodColor={gameSettings.foodColor}
          onApplySettings={setGameSettings}
          onOver={(final) => dispatch({ type: 'finish', final })}
        />
      )}
      {session.screen === 'over' && <OverScreen session={session} />}
    </SessionContext>
  )
}
