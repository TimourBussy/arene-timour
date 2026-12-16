import { describe, expect, it } from 'vitest'
import { botViews, chooseAll, chooseAllOnBoard, chooseDirection, reachableArea, reachableAreaOnBoard, toBoard } from './bots.ts'
import { createState, step, withTargets } from './rules.ts'
import type { GameState, Level } from './types.ts'

const level: Level = {
  name: 'bots',
  width: 8,
  height: 6,
  walls: [
    { x: 4, y: 0 }, { x: 4, y: 1 }, { x: 4, y: 2 }, { x: 4, y: 3 }, { x: 4, y: 4 }, // un mur vertical presque complet
  ],
  spawns: [{ x: 3, y: 2, direction: 'right' }],
}

function running(): GameState {
  return { ...createState(level, [{ id: 'bot', name: 'Bot', color: '#888' }]), status: 'running' }
}

describe('reachableArea', () => {
  it('compte les cases libres accessibles', () => {
    const state = running()
    // 48 cases - 5 murs - 1 tête = 42 libres, toutes reliées par la ligne y=5
    expect(reachableArea(state, { x: 0, y: 0 })).toBe(42)
  })
  it('renvoie 0 depuis un mur', () => {
    expect(reachableArea(running(), { x: 4, y: 0 })).toBe(0)
  })
})

describe('chooseDirection', () => {
  it('ne fonce jamais dans un mur quand une autre issue existe', () => {
    const state = running() // tête en (3,2), mur juste à droite en (4,2)
    expect(chooseDirection(state, 'bot', 1)).not.toBe('right')
  })
  it('choisit une cible adjacente sûre', () => {
    const state: GameState = { ...running(), targets: [{ x: 3, y: 1 }] }
    expect(chooseDirection(state, 'bot', 2)).toBe('up')
  })
  it('renvoie undefined pour un joueur mort ou inconnu', () => {
    const state = running()
    const dead: GameState = { ...state, players: [{ ...state.players[0], alive: false }] }
    expect(chooseDirection(dead, 'bot')).toBeUndefined()
    expect(chooseDirection(state, 'nobody')).toBeUndefined()
  })
  it('regarde plus loin avec une profondeur plus grande', () => {
    // Un couloir sans issue à gauche de longueur 2 : en profondeur 1 il paraît aussi bon que le reste, pas en profondeur 3.
    const trap: Level = {
      name: 'trap',
      width: 10,
      height: 5,
      walls: [
        { x: 0, y: 1 }, { x: 1, y: 1 }, { x: 2, y: 1 }, { x: 3, y: 1 },
        { x: 0, y: 3 }, { x: 1, y: 3 }, { x: 2, y: 3 }, { x: 3, y: 3 },
      ],
      spawns: [{ x: 4, y: 2, direction: 'down' }],
    }
    const state: GameState = { ...createState(trap, [{ id: 'bot', name: 'Bot', color: '#888' }]), status: 'running' }
    expect(chooseDirection(state, 'bot', 3)).not.toBe('left')
  })
})

describe('version grille', () => {
  // Un générateur pseudo-aléatoire reproductible, pour des parties de test identiques à chaque run.
  function lcg(seed: number): () => number {
    let s = seed
    return () => ((s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32)
  }

  const arena: Level = {
    name: 'arena',
    width: 16,
    height: 12,
    walls: [
      ...Array.from({ length: 16 }, (_, x) => [{ x, y: 0 }, { x, y: 11 }]).flat(),
      ...Array.from({ length: 10 }, (_, i) => [{ x: 0, y: i + 1 }, { x: 15, y: i + 1 }]).flat(),
      { x: 7, y: 4 }, { x: 7, y: 5 }, { x: 7, y: 6 }, { x: 8, y: 6 },
    ],
    spawns: [
      { x: 2, y: 2, direction: 'right' },
      { x: 13, y: 9, direction: 'left' },
      { x: 2, y: 9, direction: 'up' },
    ],
  }

  it('toBoard marque murs et traces', () => {
    const state = running()
    const board = toBoard(state)
    expect(board.cells[0 * 8 + 4]).toBe(1) // mur (4,0)
    expect(board.cells[2 * 8 + 3]).toBe(1) // tête du bot (3,2)
    expect(board.cells[0]).toBe(0)
  })

  it('reachableAreaOnBoard donne le même nombre que reachableArea', () => {
    const state = running()
    expect(reachableAreaOnBoard(toBoard(state), 0, 0)).toBe(reachableArea(state, { x: 0, y: 0 }))
    expect(reachableAreaOnBoard(toBoard(state), 4, 0)).toBe(0)
  })

  it('prend exactement les mêmes décisions que la version GameState, tick après tick', () => {
    const ids = ['a', 'b', 'c']
    const setups = ids.map((id) => ({ id, name: id, color: '#888' }))
    for (const depth of [1, 2, 3, 4]) {
      const random = lcg(depth)
      let state: GameState = withTargets({ ...createState(arena, setups), status: 'running' }, random)
      for (let t = 0; t < 60 && state.status === 'running'; t++) {
        const reference = chooseAll(state, ids, depth)
        const board = toBoard(state)
        const before = board.cells.slice()
        expect(chooseAllOnBoard(board, botViews(state, ids), state.targets, depth)).toEqual(reference)
        expect(board.cells).toEqual(before) // la grille est rendue intacte
        state = step(state, reference, random)
      }
    }
  })
})
