// Règles du jeu : des fonctions pures.
// Aucune ne modifie son argument ; chacune renvoie une nouvelle valeur.

import {
  BASE_LENGTH,
  TARGET_COUNT,
  type Direction,
  type GameMode,
  type GameState,
  type Inputs,
  type Level,
  type Player,
  type PlayerSetup,
  type Point,
} from './types.ts'

/** Direction opposée : on ne peut pas faire demi‑tour sur place. */
export function opposite(direction: Direction): Direction {
  switch (direction) {
    case 'up':
      return 'down'
    case 'down':
      return 'up'
    case 'left':
      return 'right'
    case 'right':
      return 'left'
  }
}

/** La case suivante à partir d'une tête et d'une direction. L'axe y pointe vers le bas. */
export function nextHead(head: Point, direction: Direction): Point {
  switch (direction) {
    case 'up':
      return { x: head.x, y: head.y - 1 }
    case 'down':
      return { x: head.x, y: head.y + 1 }
    case 'left':
      return { x: head.x - 1, y: head.y }
    case 'right':
      return { x: head.x + 1, y: head.y }
  }
}

export function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y
}

export function targetCountForMode(mode: GameMode): number {
  return TARGET_COUNT * (mode === 'portals' ? 2 : 1)
}

/** Le point est‑il dans la grille ? */
export function inside(level: Level, p: Point): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < level.width && p.y < level.height
}

/** Une case est libre si elle est dans la grille, hors des murs et hors de toutes les traces. */
export function isFree(state: GameState, p: Point): boolean {
  if (!inside(state.level, p)) return false
  if (state.level.walls.some((w) => samePoint(w, p))) return false
  if (state.bricks.some((brick) => samePoint(brick, p))) return false
  return !state.players.some((player) =>
    [...player.trail, ...(player.portalTrail ?? [])].some((segment) => samePoint(segment, p)),
  )
}

/** Toutes les cases libres de la grille (hors cibles déjà posées). */
export function freeCells(state: GameState): Point[] {
  const { width, height } = state.level
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => ({ x, y })),
  )
    .flat()
    .filter((p) => isFree(state, p))
    .filter((p) => !state.targets.some((t) => samePoint(t, p)))
}

/**
 * Ajoute une cible sur une case libre tirée au hasard.
 * `random` est injecté (et non `Math.random` en dur) pour que les tests et le serveur
 * puissent rejouer une partie à l'identique.
 */
export function spawnTarget(state: GameState, random: () => number): GameState {
  const cells = freeCells(state)
  if (cells.length === 0) return state
  const cell = cells[Math.floor(random() * cells.length)]
  return { ...state, targets: [...state.targets, cell] }
}

/** Ajoute un mur temporaire sur une case libre, ou laisse l'état inchangé si la grille est pleine. */
export function spawnBrick(state: GameState, random: () => number): GameState {
  const cells = freeCells(state)
  if (cells.length === 0) return state
  const cell = cells[Math.floor(random() * cells.length)]
  return { ...state, bricks: [...state.bricks, cell] }
}

/** En mode briques, ajoute un mur à chaque nourriture impaire consommée. */
export function addBricksForFood(
  state: GameState,
  foodCount: number,
  foodsConsumed: number,
  mode: GameMode,
  random: () => number,
): { readonly state: GameState; readonly foodsConsumed: number } {
  if (mode !== 'bricks') return { state, foodsConsumed }

  let next = state
  let totalFoods = foodsConsumed
  for (let i = 0; i < foodCount; i++) {
    totalFoods++
    if (totalFoods % 2 === 1) {
      next = spawnBrick(next, random)
    }
  }
  return { state: next, foodsConsumed: totalFoods }
}

/**
 * Fait avancer un joueur d'une case.
 * 1. Si le joueur est mort, rien ne change.
 * 2. La direction demandée est prise en compte sauf si c'est un demi‑tour.
 * 3. La tête avance ; si la case n'est pas libre, le joueur meurt.
 * 4. Si la case contient une cible, le score augmente.
 * 5. La trace garde au plus BASE_LENGTH + score cases.
 */
export function movePlayer(
  state: GameState,
  player: Player,
  wanted: Direction | undefined,
  portalExit?: Point,
): Player {
  if (!player.alive) return player
  const direction = wanted !== undefined && wanted !== opposite(player.direction) ? wanted : player.direction
  const entry = nextHead(player.trail[0], direction)
  const enteredFood = state.targets.some((target) => samePoint(target, entry))
  const teleported = enteredFood && portalExit !== undefined
  const head = teleported ? nextHead(portalExit, direction) : entry
  if (!isFree(state, head)) return { ...player, direction, alive: false }
  const score = enteredFood ? player.score + 1 : player.score
  const trail = teleported
    ? [head]
    : [head, ...player.trail].slice(0, BASE_LENGTH + score)
  const portalTrail = teleported
    ? player.trail
    : player.portalTrail?.slice(1);
  return {
    ...player,
    direction,
    trail,
    portalTrail: portalTrail?.length ? portalTrail : undefined,
    score,
  }
}

/** Complète les cibles jusqu'à TARGET_COUNT (sans faire avancer personne). */
export function withTargets(
  state: GameState,
  random: () => number,
  count = TARGET_COUNT,
): GameState {
  let next = state
  while (next.targets.length < count) {
    const spawned = spawnTarget(next, random)
    if (spawned === next) break // plus aucune case libre
    next = spawned
  }
  return next
}

/** Crée l'état de départ : chaque joueur sur son point de départ, aucune cible. */
export function createState(
  level: Level,
  setups: readonly PlayerSetup[],
  mode: GameMode = 'default',
): GameState {
  const players = setups.map((setup, i): Player => {
    const spawn = level.spawns[i % level.spawns.length]
    return {
      ...setup,
      direction: spawn.direction,
      trail: [{ x: spawn.x, y: spawn.y }],
      alive: true,
      score: 0,
    }
  })
  return { level, players, targets: [], bricks: [], mode, tick: 0, status: 'idle' }
}

/** Un tick complet : tous les joueurs avancent, les cibles mangées sont remplacées. */
export function step(state: GameState, inputs: Inputs, random: () => number): GameState {
  if (state.status !== 'running') return state

  const consumedPortalPairs = new Set<number>()
  const moved = state.players.map((player) => {
    let portalExit: Point | undefined
    if (state.mode === 'portals') {
      const requestedDirection = inputs[player.id]
      const direction =
        requestedDirection !== undefined && requestedDirection !== opposite(player.direction)
          ? requestedDirection
          : player.direction
      const entry = nextHead(player.trail[0], direction)
      const targetIndex = state.targets.findIndex((target) => samePoint(target, entry))
      if (targetIndex >= 0) {
        const pairedIndex = targetIndex % 2 === 0 ? targetIndex + 1 : targetIndex - 1
        portalExit = state.targets[pairedIndex]
      }
    }

    const nextPlayer = movePlayer(state, player, inputs[player.id], portalExit)
    if (nextPlayer.score > player.score && portalExit) {
      const requestedDirection = inputs[player.id]
      const direction =
        requestedDirection !== undefined && requestedDirection !== opposite(player.direction)
          ? requestedDirection
          : player.direction
      const entry = nextHead(player.trail[0], direction)
      const targetIndex = state.targets.findIndex((target) => samePoint(target, entry))
      if (targetIndex >= 0) {
        consumedPortalPairs.add(Math.floor(targetIndex / 2) * 2)
      }
    }
    return nextPlayer
  })

  // Deux têtes sur la même case : les deux joueurs meurent.
  const players = moved.map((p) => {
    if (!p.alive) return p
    const collision = moved.some((o) => o !== p && o.alive && samePoint(o.trail[0], p.trail[0]))
    return collision ? { ...p, alive: false } : p
  })

  const heads = players.filter((p) => p.alive).map((p) => p.trail[0])
  const targets =
    state.mode === 'portals'
      ? state.targets.filter((_, index) => !consumedPortalPairs.has(Math.floor(index / 2) * 2))
      : state.targets.filter((t) => !heads.some((h) => samePoint(h, t)))

  const next = withTargets(
    { ...state, players, targets, tick: state.tick + 1 },
    random,
    targetCountForMode(state.mode),
  )

  const status = players.some((p) => p.alive) ? 'running' : 'over'
  return { ...next, status }
}
