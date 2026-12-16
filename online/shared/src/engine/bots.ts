// Des bots pour Arène : pur calcul sur un GameState, aucune dépendance au DOM ni au réseau.
// Tourne dans le thread principal, dans un Web Worker (S11) ou sur le serveur : le même code.
//
// Stratégie : pour chacune des trois directions possibles, simuler `depth` coups en avant
// (arbre de 3^depth feuilles) et mesurer l'espace libre atteignable depuis la tête (remplissage).
// La direction retenue est celle qui garde le plus d'espace ; à égalité, celle qui rapproche d'une cible.
// `depth` est le bouton qui rend le calcul lourd : c'est voulu, pour voir le thread principal saturer.

import { isFree, nextHead, opposite, samePoint } from './rules.ts'
import type { Direction, GameState, Player, Point } from './types.ts'

const DIRECTIONS: readonly Direction[] = ['up', 'down', 'left', 'right']

/** Les directions qu'un joueur peut prendre (tout sauf le demi‑tour). */
export function candidates(player: Player): Direction[] {
  return DIRECTIONS.filter((d) => d !== opposite(player.direction))
}

/** Nombre de cases libres atteignables depuis `from`, plafonné à `limit` (remplissage en largeur). */
export function reachableArea(state: GameState, from: Point, limit = 400): number {
  const { width } = state.level
  const seen = new Set<number>()
  const queue: Point[] = [from]
  const key = (p: Point): number => p.y * width + p.x
  if (!isFree(state, from)) return 0
  seen.add(key(from))
  while (queue.length > 0 && seen.size < limit) {
    const p = queue.shift() as Point
    for (const d of DIRECTIONS) {
      const n = nextHead(p, d)
      const k = key(n)
      if (seen.has(k) || !isFree(state, n)) continue
      seen.add(k)
      queue.push(n)
    }
  }
  return seen.size
}

/** L'état après que `player` a avancé d'une case dans `direction` (les autres restent immobiles). */
function advance(state: GameState, player: Player, direction: Direction): { state: GameState; player: Player } {
  const head = nextHead(player.trail[0], direction)
  const moved: Player = { ...player, direction, trail: [head, ...player.trail].slice(0, player.trail.length + 1) }
  return { state: { ...state, players: state.players.map((p) => (p.id === player.id ? moved : p)) }, player: moved }
}

/** Score d'une direction : espace libre au bout de `depth` coups (le meilleur chemin), 0 si on meurt. */
export function evaluate(state: GameState, player: Player, direction: Direction, depth: number): number {
  const head = nextHead(player.trail[0], direction)
  if (!isFree(state, head)) return 0
  if (depth <= 1) return reachableArea(state, head)
  const next = advance(state, player, direction)
  return Math.max(...candidates(next.player).map((d) => evaluate(next.state, next.player, d, depth - 1)))
}

function distanceToNearestTarget(state: GameState, p: Point): number {
  if (state.targets.length === 0) return 0
  return Math.min(...state.targets.map((t) => Math.abs(t.x - p.x) + Math.abs(t.y - p.y)))
}

/** La direction choisie pour un joueur, ou `undefined` s'il est mort ou inconnu. */
export function chooseDirection(state: GameState, playerId: string, depth = 2): Direction | undefined {
  const player = state.players.find((p) => p.id === playerId)
  if (player === undefined || !player.alive) return undefined
  const scored = candidates(player).map((direction) => ({
    direction,
    space: evaluate(state, player, direction, depth),
    distance: distanceToNearestTarget(state, nextHead(player.trail[0], direction)),
  }))
  scored.sort((a, b) => b.space - a.space || a.distance - b.distance)
  const best = scored[0]
  // Une cible adjacente vaut toujours le coup si la case est sûre.
  const eating = scored.find((s) => s.space > 0 && state.targets.some((t) => samePoint(t, nextHead(player.trail[0], s.direction))))
  return (eating ?? best).direction
}

/** Les directions de tous les bots, en une passe. */
export function chooseAll(state: GameState, botIds: readonly string[], depth: number): Record<string, Direction> {
  const result: Record<string, Direction> = {}
  for (const id of botIds) {
    const direction = chooseDirection(state, id, depth)
    if (direction !== undefined) result[id] = direction
  }
  return result
}

// ----- Version grille (bonus S11) ------------------------------------------------------------
// Les mêmes décisions que ci-dessus, mais sur une grille d'octets plutôt que sur un GameState :
//   - isFree devient une lecture de tableau (O(1)) au lieu de parcourir murs et traces (O(n)) ;
//   - avancer d'une case = marquer une case, puis la démarquer au retour (aucune copie d'état) ;
//   - la grille est un Uint8Array : son ArrayBuffer se *transfère* à un worker au lieu d'être copié.

/** La grille des cases bloquées : 1 octet par case (index y * width + x), 1 = mur ou trace. */
export type Board = { readonly width: number; readonly height: number; readonly cells: Uint8Array }

/** Ce qu'un bot doit savoir de lui-même : sa tête et sa direction. */
export type BotView = { readonly id: string; readonly head: Point; readonly direction: Direction }

const DX: Readonly<Record<Direction, number>> = { up: 0, down: 0, left: -1, right: 1 }
const DY: Readonly<Record<Direction, number>> = { up: -1, down: 1, left: 0, right: 0 }

/** Construit la grille d'un état : murs et traces de tous les joueurs (vivants ou morts, comme isFree). */
export function toBoard(state: GameState): Board {
  const { width, height, walls } = state.level
  const cells = new Uint8Array(width * height)
  const mark = (p: Point): void => {
    if (p.x >= 0 && p.y >= 0 && p.x < width && p.y < height) cells[p.y * width + p.x] = 1
  }
  walls.forEach(mark)
  for (const player of state.players) player.trail.forEach(mark)
  return { width, height, cells }
}

/** Les bots vivants d'un état, sous la forme attendue par chooseAllOnBoard. */
export function botViews(state: GameState, botIds: readonly string[]): BotView[] {
  return state.players
    .filter((p) => p.alive && botIds.includes(p.id))
    .map((p) => ({ id: p.id, head: p.trail[0], direction: p.direction }))
}

function freeOnBoard(board: Board, x: number, y: number): boolean {
  return x >= 0 && y >= 0 && x < board.width && y < board.height && board.cells[y * board.width + x] === 0
}

/** reachableArea, sur la grille : même parcours en largeur, même ordre, même plafond. */
export function reachableAreaOnBoard(board: Board, x: number, y: number, limit = 400): number {
  if (!freeOnBoard(board, x, y)) return 0
  const { width } = board
  const seen = new Uint8Array(board.cells.length)
  const queue = new Int32Array(board.cells.length)
  let head = 0
  let tail = 0
  let count = 1
  seen[y * width + x] = 1
  queue[tail++] = y * width + x
  while (head < tail && count < limit) {
    const k = queue[head++]
    const px = k % width
    const py = (k - px) / width
    for (const d of DIRECTIONS) {
      const nx = px + DX[d]
      const ny = py + DY[d]
      if (!freeOnBoard(board, nx, ny)) continue
      const nk = ny * width + nx
      if (seen[nk] === 1) continue
      seen[nk] = 1
      count++
      queue[tail++] = nk
    }
  }
  return count
}

/** evaluate, sur la grille : on marque la case visitée, on explore, on la libère en remontant. */
export function evaluateOnBoard(board: Board, x: number, y: number, direction: Direction, depth: number): number {
  const nx = x + DX[direction]
  const ny = y + DY[direction]
  if (!freeOnBoard(board, nx, ny)) return 0
  if (depth <= 1) return reachableAreaOnBoard(board, nx, ny)
  const k = ny * board.width + nx
  board.cells[k] = 1
  let best = 0
  for (const d of DIRECTIONS) {
    if (d === opposite(direction)) continue
    best = Math.max(best, evaluateOnBoard(board, nx, ny, d, depth - 1))
  }
  board.cells[k] = 0
  return best
}

/** chooseDirection, sur la grille. La grille est modifiée pendant le calcul, puis rendue intacte. */
export function chooseOnBoard(board: Board, bot: BotView, targets: readonly Point[], depth = 2): Direction {
  const { x, y } = bot.head
  const scored = DIRECTIONS.filter((d) => d !== opposite(bot.direction)).map((direction) => {
    const next = { x: x + DX[direction], y: y + DY[direction] }
    return {
      direction,
      next,
      space: evaluateOnBoard(board, x, y, direction, depth),
      distance: targets.length === 0 ? 0 : Math.min(...targets.map((t) => Math.abs(t.x - next.x) + Math.abs(t.y - next.y))),
    }
  })
  scored.sort((a, b) => b.space - a.space || a.distance - b.distance)
  const eating = scored.find((s) => s.space > 0 && targets.some((t) => samePoint(t, s.next)))
  return (eating ?? scored[0]).direction
}

/** chooseAll, sur la grille. */
export function chooseAllOnBoard(board: Board, bots: readonly BotView[], targets: readonly Point[], depth: number): Record<string, Direction> {
  const result: Record<string, Direction> = {}
  for (const bot of bots) result[bot.id] = chooseOnBoard(board, bot, targets, depth)
  return result
}
