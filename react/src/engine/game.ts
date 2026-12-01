// La classe Game : une boucle à pas fixe autour des règles pures.
// C'est la seule partie du moteur qui connaît le temps ; elle ne connaît toujours pas le DOM.

import { Emitter } from './emitter.ts'
import { addBricksForFood, createState, step, targetCountForMode, withTargets } from './rules.ts'
import type { Direction, GameMode, GameState, Level, PlayerSetup } from './types.ts'

export type GameEvents = {
  start: GameState
  tick: GameState
  score: { readonly playerId: string; readonly score: number }
  over: GameState
}

export type GameOptions = {
  /** Règles additionnelles appliquées à la partie. */
  readonly mode?: GameMode
  /** Durée d'un tick en millisecondes. */
  readonly tickMs?: number
  /** Générateur aléatoire injectable (tests, serveur). */
  readonly random?: () => number
  /** Planificateur d'image : `requestAnimationFrame` dans le navigateur, autre chose sur un serveur. */
  readonly schedule?: (callback: (now: number) => void) => number
  readonly cancel?: (handle: number) => void
}

// Le moteur ne dépend pas du DOM : requestAnimationFrame est cherché à l'exécution dans globalThis,
// et un serveur fournit son propre planificateur (ou n'utilise que les règles pures, voir Room).
type AnimationGlobals = {
  readonly requestAnimationFrame?: (callback: (now: number) => void) => number
  readonly cancelAnimationFrame?: (handle: number) => void
}
const animation: AnimationGlobals = globalThis as AnimationGlobals

function browserSchedule(callback: (now: number) => void): number {
  if (animation.requestAnimationFrame === undefined) throw new Error('Game : pas de requestAnimationFrame ici, fournir options.schedule')
  return animation.requestAnimationFrame(callback)
}

function browserCancel(handle: number): void {
  animation.cancelAnimationFrame?.(handle)
}

export class Game {
  readonly events = new Emitter<GameEvents>()

  private state: GameState
  private inputs: Record<string, Direction> = {}
  private readonly tickMs: number
  private readonly random: () => number
  private readonly schedule: (callback: (now: number) => void) => number
  private readonly cancel: (handle: number) => void
  private readonly level: Level
  private readonly setups: readonly PlayerSetup[]
  private mode: GameMode
  private foodsConsumedInMode = 0
  private handle = 0
  private previous = 0
  private accumulator = 0
  private paused = false

  constructor(level: Level, setups: readonly PlayerSetup[], options: GameOptions = {}) {
    this.level = level
    this.setups = setups
    this.mode = options.mode ?? 'default'
    this.tickMs = options.tickMs ?? 120
    this.random = options.random ?? Math.random
    this.schedule = options.schedule ?? browserSchedule
    this.cancel = options.cancel ?? browserCancel
    this.state = createState(level, setups, this.mode)
  }

  /** L'état courant, en lecture seule. */
  get snapshot(): GameState {
    return this.state
  }

  setMode(mode: GameMode): void {
    if (mode === this.mode) return
    this.mode = mode
    this.foodsConsumedInMode = 0
  }

  /** (Re)démarre une partie depuis le début. */
  start(): void {
    this.stop()
    this.state = withTargets(
      { ...createState(this.level, this.setups, this.mode), status: 'running' },
      this.random,
      targetCountForMode(this.mode),
    )
    this.inputs = {}
    this.foodsConsumedInMode = 0
    this.previous = 0
    this.accumulator = 0
    this.events.emit('start', this.state)
    this.handle = this.schedule(this.frame)
  }

  pause(): void {
    if (this.state.status !== 'running' || this.paused) return
    this.paused = true
    if (this.handle !== 0) this.cancel(this.handle)
    this.handle = 0
  }

  resume(): void {
    if (!this.paused || this.state.status !== 'running') return
    this.paused = false
    this.previous = 0
    this.handle = this.schedule(this.frame)
  }

  stop(): void {
    if (this.handle !== 0) this.cancel(this.handle)
    this.handle = 0
    this.paused = false
  }

  /** Enregistre la direction demandée par un joueur pour le prochain tick. */
  turn(playerId: string, direction: Direction): void {
    if (this.paused) return
    this.inputs[playerId] = direction
  }

  private readonly frame = (now: number): void => {
    if (this.paused) return
    if (this.previous === 0) this.previous = now
    this.accumulator += now - this.previous
    this.previous = now

    // Pas fixe : quel que soit le taux de rafraîchissement, un tick dure tickMs.
    while (this.accumulator >= this.tickMs && this.state.status === 'running') {
      this.accumulator -= this.tickMs
      this.advance()
    }

    if (this.state.status === 'running') this.handle = this.schedule(this.frame)
    else this.handle = 0
  }

  private advance(): void {
    const before = this.state
    let next = step(before, this.inputs, this.random)
    this.inputs = {}

    const foodCount = next.players.reduce(
      (total, player, index) => total + player.score - before.players[index].score,
      0,
    )
    const brickResult = addBricksForFood(
      next,
      foodCount,
      this.foodsConsumedInMode,
      this.mode,
      this.random,
    )
    this.foodsConsumedInMode = brickResult.foodsConsumed
    this.state = brickResult.state
    this.events.emit('tick', this.state)

    this.state.players.forEach((player, i) => {
      if (player.score !== before.players[i].score) {
        this.events.emit('score', { playerId: player.id, score: player.score })
      }
    })

    if (this.state.status === 'over') this.events.emit('over', this.state)
  }
}
