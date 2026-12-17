import { describe, expect, it } from "vitest";
import {
  samePoint,
  wrap,
  addBricksForFood,
  createState,
  foodMovesOnTick,
  collectKeys,
  freeCells,
  updateLights,
  openCells,
  reachableCells,
  updateStatues,
  inFlagZone,
  spawnFlag,
  tickFlags,
  nextGhost,
  poisonedDirection,
  spawnBoxAndHole,
  spawnKeyAndLock,
  withTargets,
  mirror,
  yinyangSpawns,
  moveTargets,
  isFree,
  movePlayer,
  nextHead,
  opposite,
  spawnTarget,
  step,
  targetCountForMode,
} from "./rules.ts";
import {
  BASE_LENGTH,
  FOOD_LIGHT,
  FOOD_LIGHT_DECAY,
  SNAKE_LIGHT_DECAY,
  FLAG_TICKS,
  POISON_TICKS,
  REVERSE_PAUSE_TICKS,
  type GameState,
  type Level,
  type Direction,
  type Player,
  type Point,
} from "./types.ts";

const level: Level = {
  name: "test",
  width: 6,
  height: 5,
  walls: [{ x: 2, y: 2 }],
  spawns: [
    { x: 1, y: 1, direction: "right" },
    { x: 4, y: 3, direction: "left" },
  ],
};

const setups = [
  { id: "a", name: "A", color: "red" },
  { id: "b", name: "B", color: "blue" },
];

function running(): GameState {
  return { ...createState(level, setups), status: "running" };
}

describe("opposite", () => {
  it("renvoie la direction inverse", () => {
    expect(opposite("up")).toBe("down");
    expect(opposite("down")).toBe("up");
    expect(opposite("left")).toBe("right");
    expect(opposite("right")).toBe("left");
  });
});

describe("nextHead", () => {
  it("avance d'une case, y vers le bas", () => {
    expect(nextHead({ x: 3, y: 3 }, "up")).toEqual({ x: 3, y: 2 });
    expect(nextHead({ x: 3, y: 3 }, "down")).toEqual({ x: 3, y: 4 });
    expect(nextHead({ x: 3, y: 3 }, "left")).toEqual({ x: 2, y: 3 });
    expect(nextHead({ x: 3, y: 3 }, "right")).toEqual({ x: 4, y: 3 });
  });
  it("ne modifie pas le point reçu", () => {
    const head = { x: 3, y: 3 };
    nextHead(head, "up");
    expect(head).toEqual({ x: 3, y: 3 });
  });
});

describe("isFree", () => {
  const state = running();
  it("refuse les cases hors grille", () => {
    expect(isFree(state, { x: -1, y: 0 })).toBe(false);
    expect(isFree(state, { x: 6, y: 0 })).toBe(false);
    expect(isFree(state, { x: 0, y: 5 })).toBe(false);
  });
  it("refuse les murs", () => {
    expect(isFree(state, { x: 2, y: 2 })).toBe(false);
  });
  it("refuse les traces des joueurs", () => {
    expect(isFree(state, { x: 1, y: 1 })).toBe(false);
    expect(isFree(state, { x: 4, y: 3 })).toBe(false);
  });
  it("accepte une case vide", () => {
    expect(isFree(state, { x: 0, y: 0 })).toBe(true);
  });
});

describe("freeCells", () => {
  it("compte les cases libres et exclut les cibles", () => {
    const state: GameState = { ...running(), targets: [{ x: 0, y: 0 }] };
    expect(freeCells(state)).toHaveLength(26);
  });
});

describe("spawnTarget", () => {
  it("ajoute une cible sur une case libre choisie par random", () => {
    const state = running();
    const next = spawnTarget(state, () => 0);
    expect(next.targets).toHaveLength(1);
    expect(next.targets[0]).toEqual({ x: 0, y: 0 });
    expect(isFree(state, next.targets[0])).toBe(true);
  });
  it("ne modifie pas l'état reçu", () => {
    const state = running();
    spawnTarget(state, () => 0.5);
    expect(state.targets).toHaveLength(0);
  });
});

describe("addBricksForFood", () => {
  it("adds bricks on the first, third, and other odd-numbered foods in bricks mode", () => {
    const first = addBricksForFood(running(), 1, 0, "bricks", () => 0);
    expect(first.state.bricks).toHaveLength(1);
    expect(first.foodsConsumed).toBe(1);

    const second = addBricksForFood(
      first.state,
      1,
      first.foodsConsumed,
      "bricks",
      () => 0,
    );
    expect(second.state.bricks).toHaveLength(1);
    expect(second.foodsConsumed).toBe(2);

    const third = addBricksForFood(
      second.state,
      1,
      second.foodsConsumed,
      "bricks",
      () => 0,
    );
    expect(third.state.bricks).toHaveLength(2);
    expect(third.foodsConsumed).toBe(3);
    expect(isFree(third.state, third.state.bricks[0])).toBe(false);
  });

  it("does not add bricks in default mode", () => {
    const result = addBricksForFood(running(), 4, 0, "default", () => 0);
    expect(result.state.bricks).toHaveLength(0);
    expect(result.foodsConsumed).toBe(0);
  });

  it("skips brick placement when there is no free cell", () => {
    const fullLevel: Level = {
      name: "full",
      width: 1,
      height: 1,
      walls: [],
      spawns: [{ x: 0, y: 0, direction: "right" }],
    };
    const fullState: GameState = {
      ...createState(fullLevel, [setups[0]]),
      status: "running",
    };
    const result = addBricksForFood(fullState, 1, 0, "bricks", () => 0);
    expect(result.state.bricks).toHaveLength(0);
    expect(result.foodsConsumed).toBe(1);
  });
});

describe("movePlayer", () => {
  it("avance tout droit sans consigne", () => {
    const state = running();
    const moved = movePlayer(state, state.players[0], undefined);
    expect(moved.trail[0]).toEqual({ x: 2, y: 1 });
    expect(moved.alive).toBe(true);
  });
  it("prend la direction demandée", () => {
    const state = running();
    const moved = movePlayer(state, state.players[0], "down");
    expect(moved.direction).toBe("down");
    expect(moved.trail[0]).toEqual({ x: 1, y: 2 });
  });
  it("ignore le demi‑tour", () => {
    const state = running();
    const moved = movePlayer(state, state.players[0], "left");
    expect(moved.direction).toBe("right");
    expect(moved.trail[0]).toEqual({ x: 2, y: 1 });
  });
  it("meurt en touchant un mur", () => {
    const state = running();
    const first = movePlayer(state, state.players[0], "down");
    const withFirst: GameState = {
      ...state,
      players: [first, state.players[1]],
    };
    const second = movePlayer(withFirst, first, "right");
    expect(second.alive).toBe(false);
  });
  it("dies when moving into the fading portal trail", () => {
    const portalState = createState(level, [setups[0]], "portals");
    const player = {
      ...portalState.players[0],
      trail: [{ x: 2, y: 1 }],
      portalTrail: [{ x: 3, y: 1 }],
    };
    const state: GameState = {
      ...portalState,
      status: "running",
      players: [player],
    };

    expect(isFree(state, { x: 3, y: 1 })).toBe(false);
    expect(movePlayer(state, player, undefined).alive).toBe(false);
  });
  it("mange une cible : score + 1 et trace plus longue", () => {
    const state: GameState = { ...running(), targets: [{ x: 2, y: 1 }] };
    const moved = movePlayer(state, state.players[0], undefined);
    expect(moved.score).toBe(1);
  });
  it("limite la trace à BASE_LENGTH + score", () => {
    const open: Level = {
      name: "open",
      width: 20,
      height: 20,
      walls: [],
      spawns: [{ x: 1, y: 1, direction: "right" }],
    };
    let state: GameState = {
      ...createState(open, [setups[0]]),
      status: "running",
    };
    let player = state.players[0];
    for (let i = 0; i < 10; i++) {
      player = movePlayer(state, player, undefined);
      state = { ...state, players: [player] };
    }
    expect(player.alive).toBe(true);
    expect(player.trail).toHaveLength(BASE_LENGTH);
    expect(player.trail[0]).toEqual({ x: 11, y: 1 });
  });
});

describe("step", () => {
  it("doubles the configured food count in portals mode", () => {
    expect(targetCountForMode("default")).toBe(1);
    expect(targetCountForMode("bricks")).toBe(1);
    expect(targetCountForMode("portals")).toBe(2);
  });

  it("fait avancer tout le monde et ne maintient qu’une nourriture", () => {
    const next = step(running(), {}, () => 0.5);
    expect(next.tick).toBe(1);
    expect(next.targets).toHaveLength(1);
    expect(next.players[0].trail[0]).toEqual({ x: 2, y: 1 });
    expect(next.players[1].trail[0]).toEqual({ x: 3, y: 3 });
  });
  it("termine la partie quand plus personne n'est vivant", () => {
    let state = running();
    for (let i = 0; i < 10; i++) state = step(state, {}, () => 0.5);
    expect(state.status).toBe("over");
    expect(state.players.every((p) => !p.alive)).toBe(true);
  });
  it("ne fait rien si la partie n'est pas lancée", () => {
    const idle = createState(level, setups);
    expect(step(idle, {}, () => 0)).toBe(idle);
  });

  it("creates paired portal food and teleports through its pair for one point", () => {
    const openLevel: Level = {
      name: "portals",
      width: 8,
      height: 8,
      walls: [],
      spawns: [{ x: 1, y: 1, direction: "right" }],
    };
    const initialPortalState = createState(openLevel, [setups[0]], "portals");
    const portalState: GameState = {
      ...initialPortalState,
      status: "running",
      players: [
        {
          ...initialPortalState.players[0],
          trail: [
            { x: 1, y: 1 },
            { x: 1, y: 2 },
            { x: 1, y: 3 },
          ],
        },
      ],
      targets: [
        { x: 2, y: 1 },
        { x: 5, y: 4 },
      ],
    };

    const next = step(portalState, {}, () => 0);

    expect(next.players[0].trail[0]).toEqual({ x: 6, y: 4 });
    expect(next.players[0].trail).toHaveLength(1);
    expect(next.players[0].portalTrail).toEqual(portalState.players[0].trail);
    expect(next.players[0].direction).toBe("right");
    expect(next.players[0].score).toBe(1);
    expect(next.targets).toHaveLength(2);
    expect(next.targets).not.toContainEqual({ x: 2, y: 1 });
    expect(next.targets).not.toContainEqual({ x: 5, y: 4 });

    const followingTick = step(next, {}, () => 0);
    expect(followingTick.players[0].portalTrail).toEqual(
      portalState.players[0].trail.slice(1),
    );
  });
});

describe("mode pointillé", () => {
  const trail = [
    { x: 4, y: 1 },
    { x: 4, y: 2 },
    { x: 3, y: 2 },
    { x: 3, y: 1 },
  ];

  function dotted(moves: number): GameState {
    const base = {
      ...createState(level, setups, "dotted"),
      status: "running" as const,
    };
    return {
      ...base,
      players: [{ ...base.players[0], trail, direction: "up", moves }],
    };
  }

  it("la tête est toujours pleine, puis une case sur deux selon le moment où elle a été posée", () => {
    const even = dotted(4);
    expect(trail.map((p) => isFree(even, p))).toEqual([
      false,
      true,
      false,
      true,
    ]);
    const odd = dotted(3);
    expect(trail.map((p) => isFree(odd, p))).toEqual([
      false,
      false,
      true,
      false,
    ]);
  });

  it("le serpent peut se rentrer dedans quand la case visée est pleine", () => {
    const state = dotted(3);
    expect(movePlayer(state, state.players[0], "left").alive).toBe(false);
  });

  it("le serpent traverse sa trace quand la case visée est vide", () => {
    const state = dotted(4);
    expect(movePlayer(state, state.players[0], "left").alive).toBe(true);
  });

  it("une case garde son état quand le serpent avance", () => {
    const state = dotted(4);
    const moved = movePlayer(state, state.players[0], "right");
    const next = { ...state, players: [moved] };
    expect(isFree(next, { x: 4, y: 2 })).toBe(isFree(state, { x: 4, y: 2 }));
    expect(isFree(next, { x: 3, y: 2 })).toBe(isFree(state, { x: 3, y: 2 }));
  });

  it("ne fait pas apparaître de nourriture dans une case vide de la trace", () => {
    expect(freeCells(dotted(4))).not.toContainEqual(trail[1]);
  });
});

describe("mode défilement", () => {
  const bordered: Level = {
    name: "bordé",
    width: 10,
    height: 8,
    walls: [
      ...Array.from({ length: 10 }, (_, x) => [
        { x, y: 0 },
        { x, y: 7 },
      ]).flat(),
      ...Array.from({ length: 6 }, (_, i) => [
        { x: 0, y: i + 1 },
        { x: 9, y: i + 1 },
      ]).flat(),
      { x: 5, y: 4 },
    ],
    spawns: [{ x: 2, y: 2, direction: "right" }],
  };

  function scrolling(): GameState {
    return {
      ...createState(bordered, [setups[0]], "scrolling"),
      status: "running",
    };
  }

  it("retire les murs de bordure mais garde les murs intérieurs", () => {
    expect(scrolling().level.walls).toEqual([{ x: 5, y: 4 }]);
  });

  it("place la tête au plus près du centre, le corps à gauche, tournée vers la droite", () => {
    const player = scrolling().players[0];
    expect(player.direction).toBe("right");
    expect(player.trail).toHaveLength(BASE_LENGTH);
    const [head] = player.trail;
    player.trail.forEach((p, i) => expect(p).toEqual(wrap(bordered, { x: head.x - i, y: head.y })));
    expect(player.trail.some((p) => samePoint(p, { x: 5, y: 4 }))).toBe(false);
  });

  it("boucle : sortir par un bord fait revenir par le bord opposé, sans mourir", () => {
    const state = scrolling();
    const player = { ...state.players[0], trail: [{ x: 9, y: 2 }], direction: "right" as const };
    const moved = movePlayer({ ...state, players: [player] }, player, undefined);
    expect(moved.alive).toBe(true);
    expect(moved.trail[0]).toEqual({ x: 0, y: 2 });

    const up = { ...player, trail: [{ x: 3, y: 0 }], direction: "up" as const };
    expect(movePlayer({ ...state, players: [up] }, up, undefined).trail[0]).toEqual({ x: 3, y: 7 });
  });

  it("les bords restent mortels dans les autres modes", () => {
    const state = running();
    const player = { ...state.players[0], trail: [{ x: 5, y: 1 }], direction: "right" as const };
    expect(movePlayer(state, player, undefined).alive).toBe(false);
  });
});

describe("mode reverse", () => {
  function reverse(): GameState {
    return { ...createState(level, [setups[0]], "reverse"), status: "running" };
  }

  it("en mangeant, la queue devient la tête et le serpent repart dans l'autre sens", () => {
    const state = reverse();
    const player = {
      ...state.players[0],
      direction: "right" as const,
      trail: [
        { x: 3, y: 1 },
        { x: 2, y: 1 },
        { x: 1, y: 1 },
        { x: 1, y: 2 },
      ],
    };
    const moved = movePlayer(
      { ...state, players: [player], targets: [{ x: 4, y: 1 }] },
      player,
      undefined,
    );
    expect(moved.score).toBe(1);
    expect(moved.trail).toEqual([
      { x: 1, y: 2 },
      { x: 1, y: 1 },
      { x: 2, y: 1 },
      { x: 3, y: 1 },
      { x: 4, y: 1 },
    ]);
    expect(moved.direction).toBe("down");
    expect(moved.frozen).toBe(REVERSE_PAUSE_TICKS);
  });

  it("reste immobile pendant la petite pause, puis repart", () => {
    const state = reverse();
    let player: Player = {
      ...state.players[0],
      direction: "down" as const,
      trail: [{ x: 1, y: 1 }],
      frozen: 2,
    };
    player = movePlayer({ ...state, players: [player] }, player, "right");
    expect(player.trail[0]).toEqual({ x: 1, y: 1 });
    player = movePlayer({ ...state, players: [player] }, player, undefined);
    expect(player.trail[0]).toEqual({ x: 1, y: 1 });
    expect(player.frozen).toBeUndefined();
    player = movePlayer({ ...state, players: [player] }, player, undefined);
    expect(player.trail[0]).toEqual({ x: 1, y: 2 });
  });

  it("ne s'inverse pas dans les autres modes", () => {
    const state = running();
    const player = { ...state.players[0], trail: [{ x: 1, y: 1 }] };
    const moved = movePlayer(
      { ...state, targets: [{ x: 2, y: 1 }] },
      player,
      undefined,
    );
    expect(moved.trail[0]).toEqual({ x: 2, y: 1 });
    expect(moved.frozen).toBeUndefined();
  });
});

describe("mode moving", () => {
  function moving(): GameState {
    return { ...createState(level, [setups[0]], "moving"), status: "running" };
  }

  it("déplace chaque nourriture d'une case vers une case voisine libre", () => {
    const state = { ...moving(), targets: [{ x: 5, y: 3 }] };
    const [target] = moveTargets(state, () => 0).targets;
    expect(Math.abs(target.x - 5) + Math.abs(target.y - 3)).toBe(1);
    expect(freeCells(state).some((cell) => samePoint(cell, target))).toBe(true);
  });

  it("reste sur place si aucune case voisine n'est libre", () => {
    const state = moving();
    const player = {
      ...state.players[0],
      trail: [
        { x: 4, y: 0 },
        { x: 5, y: 1 },
        { x: 4, y: 2 },
        { x: 3, y: 1 },
      ],
    };
    const blocked = { ...state, players: [player], targets: [{ x: 4, y: 1 }] };
    expect(moveTargets(blocked, () => 0).targets).toEqual([{ x: 4, y: 1 }]);
  });

  it("fait bouger la nourriture à chaque tick, pas dans les autres modes", () => {
    const target = { x: 5, y: 3 };
    const movingNext = step({ ...moving(), targets: [target] }, {}, () => 0);
    expect(movingNext.targets[0]).not.toEqual(target);
    const defaultState = {
      ...createState(level, [setups[0]]),
      status: "running" as const,
      targets: [target],
    };
    expect(step(defaultState, {}, () => 0).targets[0]).toEqual(target);
  });

  it("bouge 1 tick sur 2 (1/2 de la vitesse du serpent)", () => {
    expect([1, 2, 3, 4, 5, 6].map(foodMovesOnTick)).toEqual([
      true, false, true, false, true, false,
    ]);
    const target = { x: 5, y: 3 };
    const paused = step({ ...moving(), tick: 1, targets: [target] }, {}, () => 0);
    expect(paused.targets[0]).toEqual(target);
  });
});

describe("mode yinyang", () => {
  const open: Level = {
    name: "ouvert",
    width: 8,
    height: 6,
    walls: [],
    spawns: [
      { x: 1, y: 1, direction: "right" },
      { x: 6, y: 4, direction: "left" },
      { x: 6, y: 1, direction: "down" },
    ],
  };

  function yinyang(trail: Point[], direction: Direction = "right"): GameState {
    const state = { ...createState(open, [setups[0]], "yinyang"), status: "running" as const };
    return { ...state, players: [{ ...state.players[0], trail, direction }] };
  }

  it("calcule le symétrique par rapport au centre", () => {
    expect(mirror(open, { x: 1, y: 1 })).toEqual({ x: 6, y: 4 });
    expect(mirror(open, { x: 0, y: 5 })).toEqual({ x: 7, y: 0 });
  });

  it("le reflet bloque les cases et part dans le sens opposé", () => {
    const state = yinyang([{ x: 1, y: 1 }]);
    expect(isFree(state, { x: 6, y: 4 })).toBe(false);
    const moved = movePlayer(state, state.players[0], undefined);
    expect(moved.trail[0]).toEqual({ x: 2, y: 1 });
    expect(mirror(open, moved.trail[0])).toEqual({ x: 5, y: 4 });
  });

  it("perd quand le serpent rentre dans son reflet", () => {
    const state = yinyang([{ x: 4, y: 2 }, { x: 4, y: 3 }], "up");
    expect(movePlayer(state, state.players[0], "left").alive).toBe(false);
    expect(movePlayer(state, state.players[0], "right").alive).toBe(true);
  });

  it("perd quand le reflet rentre dans un mur", () => {
    const walled = { ...open, walls: [{ x: 4, y: 4 }] };
    const state = {
      ...yinyang([{ x: 2, y: 1 }]),
      level: walled,
    };
    expect(movePlayer(state, state.players[0], undefined).alive).toBe(false);
  });

  it("le reflet peut manger la nourriture", () => {
    const state = { ...yinyang([{ x: 1, y: 1 }]), targets: [{ x: 5, y: 4 }] };
    const next = step(state, {}, () => 0.5);
    expect(next.players[0].score).toBe(1);
    expect(next.targets.some((t) => samePoint(t, { x: 5, y: 4 }))).toBe(false);
  });

  it("n'utilise pas un point d'apparition qui est le reflet d'un autre", () => {
    expect(yinyangSpawns(open)).toEqual([open.spawns[0], open.spawns[2]]);
    const state = createState(open, setups, "yinyang");
    expect(state.players[1].trail[0]).toEqual({ x: 6, y: 1 });
  });
});

describe("mode key", () => {
  function keyMode(): GameState {
    return { ...createState(level, [setups[0]], "key"), status: "running" };
  }

  it("fait apparaître une clé et une serrure à la place de la nourriture", () => {
    const state = withTargets(keyMode(), () => 0.5);
    expect(state.targets).toEqual([]);
    expect(state.keys).toHaveLength(1);
    expect(state.locks).toHaveLength(1);
    expect(samePoint(state.keys[0], state.locks[0])).toBe(false);
  });

  it("ne place pas la serrure juste devant la tête", () => {
    const state = spawnKeyAndLock(keyMode(), () => 0);
    const head = state.players[0].trail[0];
    const lock = state.locks[0];
    expect(Math.abs(head.x - lock.x) + Math.abs(head.y - lock.y)).toBeGreaterThan(2);
  });

  it("la serrure compte comme un mur", () => {
    const state = { ...keyMode(), keys: [{ x: 4, y: 4 }], locks: [{ x: 2, y: 1 }] };
    expect(isFree(state, { x: 2, y: 1 })).toBe(false);
    expect(movePlayer(state, state.players[0], undefined).alive).toBe(false);
  });

  it("ramasser la clé remplace la serrure par une nourriture, sans score", () => {
    const state = { ...keyMode(), keys: [{ x: 2, y: 1 }], locks: [{ x: 4, y: 3 }] };
    const next = step(state, {}, () => 0.5);
    expect(next.players[0].score).toBe(0);
    expect(next.keys).toEqual([]);
    expect(next.locks).toEqual([]);
    expect(next.targets).toEqual([{ x: 4, y: 3 }]);
  });

  it("manger la nourriture fait réapparaître une clé et une serrure", () => {
    const state = { ...keyMode(), targets: [{ x: 2, y: 1 }] };
    const next = step(state, {}, () => 0.5);
    expect(next.players[0].score).toBe(1);
    expect(next.targets).toEqual([]);
    expect(next.keys).toHaveLength(1);
    expect(next.locks).toHaveLength(1);
  });

  it("collectKeys ne fait rien si aucune tête n'est sur une clé", () => {
    const state = { ...keyMode(), keys: [{ x: 4, y: 4 }], locks: [{ x: 4, y: 3 }] };
    expect(collectKeys(state)).toBe(state);
  });
});

describe("mode blocks", () => {
  const open: Level = {
    name: "ouvert",
    width: 8,
    height: 6,
    walls: [],
    spawns: [{ x: 1, y: 1, direction: "right" }],
  };

  function blocks(boxes: Point[], holes: Point[]): GameState {
    const state = createState(open, [setups[0]], "blocks");
    return {
      ...state,
      status: "running",
      players: [{ ...state.players[0], trail: [{ x: 1, y: 1 }] }],
      boxes,
      holes,
    };
  }

  it("fait apparaître un bloc et un trou à la place de la nourriture", () => {
    const state = withTargets(blocks([], []), () => 0.5);
    expect(state.targets).toEqual([]);
    expect(state.boxes).toHaveLength(1);
    expect(state.holes).toHaveLength(1);
  });

  it("place le bloc loin de la tête, avec ses 4 voisins libres", () => {
    const state = spawnBoxAndHole(blocks([], []), () => 0);
    const [box] = state.boxes;
    expect(Math.abs(box.x - 1) + Math.abs(box.y - 1)).toBeGreaterThan(2);
    expect(box.x).toBeGreaterThan(0);
    expect(box.y).toBeGreaterThan(0);
    expect(box.x).toBeLessThan(open.width - 1);
    expect(box.y).toBeLessThan(open.height - 1);
  });

  it("pousse le bloc d'une case", () => {
    const next = step(blocks([{ x: 2, y: 1 }], [{ x: 6, y: 4 }]), {}, () => 0.5);
    expect(next.players[0].alive).toBe(true);
    expect(next.players[0].trail[0]).toEqual({ x: 2, y: 1 });
    expect(next.boxes).toEqual([{ x: 3, y: 1 }]);
  });

  it("on peut passer sur le trou", () => {
    const next = step(blocks([{ x: 5, y: 4 }], [{ x: 2, y: 1 }]), {}, () => 0.5);
    expect(next.players[0].alive).toBe(true);
    expect(next.players[0].trail[0]).toEqual({ x: 2, y: 1 });
  });

  it("pousser le bloc dans le trou marque 1 point et fait réapparaître un bloc et un trou", () => {
    const next = step(blocks([{ x: 2, y: 1 }], [{ x: 3, y: 1 }]), {}, () => 0.5);
    expect(next.players[0].score).toBe(1);
    expect(next.boxes).toHaveLength(1);
    expect(next.holes).toHaveLength(1);
    expect(next.boxes[0]).not.toEqual({ x: 3, y: 1 });
  });

  it("meurt si le bloc ne peut plus être poussé", () => {
    const state = blocks([{ x: 6, y: 1 }], [{ x: 3, y: 4 }]);
    const player = { ...state.players[0], trail: [{ x: 5, y: 1 }] };
    const againstWall = {
      ...state,
      level: { ...open, walls: [{ x: 7, y: 1 }] },
      players: [player],
    };
    const next = step(againstWall, {}, () => 0.5);
    expect(next.players[0].alive).toBe(false);
    expect(next.boxes).toEqual([{ x: 6, y: 1 }]);
  });

  it("meurt aussi en poussant le bloc hors de la map", () => {
    const state = blocks([{ x: 7, y: 1 }], [{ x: 3, y: 4 }]);
    const player = { ...state.players[0], trail: [{ x: 6, y: 1 }] };
    const next = step({ ...state, players: [player] }, {}, () => 0.5);
    expect(next.players[0].alive).toBe(false);
  });
});

describe("mode poison", () => {
  const open: Level = {
    name: "ouvert",
    width: 8,
    height: 6,
    walls: [],
    spawns: [{ x: 1, y: 1, direction: "right" }],
  };

  function poison(targets: Point[], poisons: Point[]): GameState {
    const state = createState(open, [setups[0]], "poison");
    return {
      ...state,
      status: "running",
      players: [{ ...state.players[0], trail: [{ x: 3, y: 3 }] }],
      targets,
      poisons,
    };
  }

  it("fait apparaître une nourriture normale et une grise", () => {
    const state = withTargets(createState(open, [setups[0]], "poison"), () => 0.5);
    expect(state.targets).toHaveLength(1);
    expect(state.poisons).toHaveLength(1);
    expect(samePoint(state.targets[0], state.poisons[0])).toBe(false);
  });

  it("manger la bonne nourriture : +1, la grise disparaît, 2 nouvelles apparaissent", () => {
    const next = step(poison([{ x: 4, y: 3 }], [{ x: 6, y: 1 }]), {}, () => 0.5);
    expect(next.players[0].score).toBe(1);
    expect(next.players[0].poisoned).toBeUndefined();
    expect(next.targets).toHaveLength(1);
    expect(next.poisons).toHaveLength(1);
    expect(next.targets[0]).not.toEqual({ x: 4, y: 3 });
    expect(next.poisons[0]).not.toEqual({ x: 6, y: 1 });
  });

  it("manger la grise : pas de point, le serpent est empoisonné", () => {
    const next = step(poison([{ x: 6, y: 1 }], [{ x: 4, y: 3 }]), {}, () => 0.5);
    expect(next.players[0].score).toBe(0);
    expect(next.players[0].poisoned).toBe(POISON_TICKS);
    expect(next.targets).toEqual([{ x: 6, y: 1 }]);
    expect(next.poisons).toHaveLength(1);
    expect(next.poisons[0]).not.toEqual({ x: 4, y: 3 });
  });

  it("empoisonné, il ignore les touches et tourne à chaque déplacement", () => {
    let state = poison([{ x: 0, y: 0 }], [{ x: 7, y: 0 }]);
    state = {
      ...state,
      players: [{ ...state.players[0], poisoned: 4 }],
    };
    let previous = state.players[0].direction;
    for (let i = 0; i < 4; i++) {
      state = step(state, { a: previous }, () => 0.3);
      const player = state.players[0];
      expect(player.alive).toBe(true);
      expect(player.direction).not.toBe(previous);
      expect(player.direction).not.toBe(opposite(previous));
      previous = player.direction;
    }
    expect(state.players[0].poisoned).toBeUndefined();
  });

  it("si la direction tirée est bloquée, il longe le mur en continuant tout droit", () => {
    const state = poison([], []);
    const player = { ...state.players[0], trail: [{ x: 3, y: 0 }], direction: "right" as const };
    const withPlayer = { ...state, players: [player] };
    expect(poisonedDirection(withPlayer, player, () => 0)).toBe("right");
  });

  it("dans un coin, il tourne de l'autre côté", () => {
    const state = poison([], []);
    const player = { ...state.players[0], trail: [{ x: 7, y: 0 }], direction: "right" as const };
    expect(poisonedDirection({ ...state, players: [player] }, player, () => 0)).toBe("down");
  });
});

describe("mode ghost", () => {
  const open: Level = {
    name: "ouvert",
    width: 10,
    height: 6,
    walls: [],
    spawns: [{ x: 1, y: 1, direction: "right" }],
  };
  const body = [
    { x: 4, y: 2 },
    { x: 3, y: 2 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
  ];

  function ghostMode(targets: Point[], ghost?: boolean[]): GameState {
    const state = createState(open, [setups[0]], "ghost");
    return {
      ...state,
      status: "running",
      players: [{ ...state.players[0], trail: body, direction: "right", ghost }],
      targets,
    };
  }

  it("fait apparaître 2 nourritures : n et n + 1", () => {
    const state = withTargets(createState(open, [setups[0]], "ghost"), () => 0.5, 2);
    expect(state.targets).toHaveLength(2);
  });

  it("la nourriture n + 1 ne peut pas encore être mangée", () => {
    const next = step(ghostMode([{ x: 8, y: 4 }, { x: 5, y: 2 }]), {}, () => 0.5);
    expect(next.players[0].score).toBe(0);
    expect(next.targets).toEqual([{ x: 8, y: 4 }, { x: 5, y: 2 }]);
  });

  it("manger n : n + 1 devient mangeable et tout le corps sauf la tête devient fantôme", () => {
    const next = step(ghostMode([{ x: 5, y: 2 }, { x: 8, y: 4 }]), {}, () => 0.5);
    const player = next.players[0];
    expect(player.score).toBe(1);
    expect(next.targets[0]).toEqual({ x: 8, y: 4 });
    expect(next.targets).toHaveLength(2);
    expect(player.ghost).toEqual([false, true, true, true, true]);
  });

  it("chaque tick, une case redevient pleine, de la tête vers la queue", () => {
    let state = ghostMode([{ x: 8, y: 4 }, { x: 9, y: 5 }], [false, true, true, true]);
    state = step(state, {}, () => 0.5);
    expect(state.players[0].ghost).toEqual([false, false, false, true]);
    state = step(state, {}, () => 0.5);
    expect(state.players[0].ghost).toBeUndefined();
  });

  it("manger à nouveau inverse chaque case du corps", () => {
    const player = { ...ghostMode([]).players[0], ghost: [false, false, true, true] };
    expect(nextGhost(player, 5, true)).toEqual([false, true, true, false, false]);
  });

  it("les cases fantômes peuvent être traversées, pas les pleines", () => {
    const ghostly = ghostMode([], [false, true, true, true]);
    expect(isFree(ghostly, { x: 3, y: 2 })).toBe(true);
    const solid = ghostMode([], [false, false, true, true]);
    expect(isFree(solid, { x: 3, y: 2 })).toBe(false);
    expect(isFree(solid, { x: 2, y: 2 })).toBe(true);
  });
});

describe("mode flags", () => {
  const open: Level = {
    name: "ouvert",
    width: 14,
    height: 10,
    walls: [],
    spawns: [{ x: 1, y: 1, direction: "right" }],
  };

  function flags(head: Point, list: GameState["flags"], direction: Direction = "right"): GameState {
    const state = createState(open, [setups[0]], "flags");
    return {
      ...state,
      status: "running",
      players: [{ ...state.players[0], trail: [head], direction }],
      targets: [{ x: 13, y: 9 }],
      flags: list,
    };
  }

  it("un nouveau drapeau apparaît après chaque fruit, loin du serpent et des points d'apparition", () => {
    const state = { ...flags({ x: 6, y: 5 }, []), targets: [{ x: 7, y: 5 }] };
    const next = step(state, {}, () => 0.5);
    expect(next.players[0].score).toBe(1);
    expect(next.flags).toHaveLength(1);
    const [flag] = next.flags;
    expect(inFlagZone(flag, next.players[0].trail[0])).toBe(false);
    expect(inFlagZone(flag, open.spawns[0])).toBe(false);
  });

  it("pas de drapeau sans fruit avalé", () => {
    expect(step(flags({ x: 6, y: 5 }, []), {}, () => 0.5).flags).toEqual([]);
  });

  it("le rayon d'un nouveau drapeau ne chevauche pas celui d'un autre", () => {
    let state = flags({ x: 1, y: 8 }, []);
    for (let i = 0; i < 5; i++) state = spawnFlag(state, Math.random);
    state.flags.forEach((a, i) =>
      state.flags.forEach((b, j) => {
        if (i !== j) expect(Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y))).toBeGreaterThanOrEqual(3);
      }),
    );
  });

  it("poser la tête sur le drapeau tue immédiatement", () => {
    const next = step(flags({ x: 5, y: 5 }, [{ x: 6, y: 5, ticks: 1 }]), {}, () => 0.5);
    expect(next.players[0].alive).toBe(false);
  });

  it("entrer dans le rayon déclenche le compte à rebours", () => {
    const next = step(flags({ x: 4, y: 4 }, [{ x: 6, y: 5 }]), {}, () => 0.5);
    expect(next.players[0].alive).toBe(true);
    expect(next.flags).toEqual([{ x: 6, y: 5, ticks: 1 }]);
  });

  it("encore dans le rayon au 4e tick : perdu", () => {
    let state = flags({ x: 4, y: 4 }, [{ x: 6, y: 5 }]);
    for (let i = 0; i < 3; i++) state = step(state, {}, () => 0.5);
    expect(state.players[0].alive).toBe(true);
    expect(state.flags[0].ticks).toBe(3);
    state = step(state, { a: "down" }, () => 0.5);
    expect(state.players[0].trail[0]).toEqual({ x: 7, y: 5 });
    expect(state.players[0].alive).toBe(false);
    expect(state.status).toBe("over");
  });

  it("sortir du rayon avant la fin fait disparaître le drapeau", () => {
    let state = flags({ x: 4, y: 4 }, [{ x: 6, y: 5 }]);
    state = step(state, {}, () => 0.5);
    state = step(state, { a: "up" }, () => 0.5);
    expect(state.players[0].trail[0]).toEqual({ x: 5, y: 3 });
    expect(state.players[0].alive).toBe(true);
    expect(state.flags).toEqual([]);
  });

  it("un drapeau non déclenché reste en place", () => {
    const state = flags({ x: 1, y: 1 }, [{ x: 6, y: 5 }]);
    expect(tickFlags(state).flags).toEqual([{ x: 6, y: 5 }]);
    expect(FLAG_TICKS).toBe(4);
  });
});

describe("mode statue", () => {
  const open: Level = {
    name: "ouvert",
    width: 10,
    height: 8,
    walls: [],
    spawns: [{ x: 1, y: 1, direction: "right" }],
  };
  const body = [
    { x: 4, y: 2 },
    { x: 3, y: 2 },
    { x: 2, y: 2 },
    { x: 1, y: 2 },
  ];

  function statue(extra: Partial<GameState> = {}): GameState {
    const state = createState(open, [setups[0]], "statue");
    return {
      ...state,
      status: "running",
      players: [{ ...state.players[0], trail: body, direction: "right" }],
      ...extra,
    };
  }

  it("manger un fruit fige le corps (hors tête) en statue", () => {
    const next = step(statue({ targets: [{ x: 5, y: 2 }] }), {}, () => 0);
    expect(next.players[0].score).toBe(1);
    expect(next.statues).toHaveLength(1);
    expect(next.statues[0].cells).toEqual(body);
    expect(next.statues[0].remaining).toBe(2);
  });

  it("le seuil de rupture est tiré entre 2 et 4 fruits", () => {
    const next = step(statue({ targets: [{ x: 5, y: 2 }] }), {}, () => 0.99);
    expect(next.statues[0].remaining).toBe(4);
  });

  it("le serpent peut quitter la statue, mais la percuter ensuite tue", () => {
    const state = statue({
      targets: [{ x: 9, y: 7 }],
      statues: [{ cells: body.slice(1), remaining: 3 }],
    });
    expect(step(state, {}, () => 0.5).players[0].alive).toBe(true);
    const blocked = { ...state, statues: [{ cells: [{ x: 5, y: 2 }], remaining: 3 }] };
    expect(step(blocked, {}, () => 0.5).players[0].alive).toBe(false);
  });

  it("chaque fruit rapproche les statues de la rupture, jusqu'à les casser", () => {
    const before = statue({
      statues: [
        { cells: [{ x: 8, y: 6 }], remaining: 2 },
        { cells: [{ x: 8, y: 0 }], remaining: 1 },
      ],
    });
    const after = {
      ...before,
      players: [{ ...before.players[0], trail: [{ x: 5, y: 2 }, ...body], score: 1 }],
    };
    const next = updateStatues(after, before, () => 0);
    expect(next.statues).toEqual([
      { cells: [{ x: 8, y: 6 }], remaining: 1 },
      { cells: body, remaining: 2 },
    ]);
  });

  it("les fruits évitent les impasses et préfèrent les zones ouvertes", () => {
    const state = statue({
      statues: [
        {
          cells: [{ x: 7, y: 0 }, { x: 8, y: 0 }, { x: 9, y: 0 }, { x: 7, y: 1 }, { x: 9, y: 1 }],
          remaining: 3,
        },
      ],
    });
    const cells = openCells(state);
    expect(cells.some((c) => samePoint(c, { x: 8, y: 1 }))).toBe(false);
    expect(cells.some((c) => samePoint(c, { x: 5, y: 5 }))).toBe(true);
  });

  it("les fruits n'apparaissent que dans les zones atteignables", () => {
    const pocket = [
      { x: 7, y: 6 }, { x: 9, y: 6 }, { x: 8, y: 5 }, { x: 8, y: 7 },
    ];
    const state = statue({ statues: [{ cells: pocket, remaining: 3 }] });
    expect(reachableCells(state).some((c) => samePoint(c, { x: 8, y: 6 }))).toBe(false);
    expect(openCells(state).some((c) => samePoint(c, { x: 8, y: 6 }))).toBe(false);
  });

  it("si aucune case ne remplit les conditions, on accepte toutes les cases libres", () => {
    const tiny: Level = { name: "mini", width: 3, height: 1, walls: [], spawns: [] };
    const state: GameState = {
      ...createState(tiny, [], "statue"),
      status: "running",
    };
    expect(openCells(state)).toHaveLength(3);
  });
});

describe("mode darkness", () => {
  const open: Level = {
    name: "ouvert",
    width: 10,
    height: 8,
    walls: [],
    spawns: [{ x: 1, y: 1, direction: "right" }],
  };

  function darkness(extra: Partial<GameState> = {}): GameState {
    const state = createState(open, [setups[0]], "darkness");
    return {
      ...state,
      status: "running",
      players: [{ ...state.players[0], trail: [{ x: 3, y: 3 }], direction: "right" }],
      ...extra,
    };
  }

  it("la lumière de la nourriture rétrécit à chaque tick", () => {
    let state = darkness({ targets: [{ x: 8, y: 6 }], foodLights: [FOOD_LIGHT] });
    state = step(state, {}, () => 0.5);
    expect(state.foodLights).toEqual([FOOD_LIGHT - FOOD_LIGHT_DECAY]);
  });

  it("jusqu'à disparaître complètement", () => {
    let state = darkness({ targets: [{ x: 8, y: 6 }], foodLights: [FOOD_LIGHT_DECAY / 2] });
    state = step(state, { a: "down" }, () => 0.5);
    expect(state.foodLights).toEqual([0]);
  });

  it("une nouvelle nourriture apparaît avec une lumière pleine", () => {
    const state = darkness({ targets: [{ x: 4, y: 3 }], foodLights: [0.2] });
    const next = step(state, {}, () => 0.5);
    expect(next.players[0].score).toBe(1);
    expect(next.targets).toHaveLength(1);
    expect(next.foodLights).toEqual([FOOD_LIGHT]);
  });

  it("manger agrandit la lumière du serpent d'une case, qui rétrécit ensuite", () => {
    let state = darkness({ targets: [{ x: 4, y: 3 }], foodLights: [FOOD_LIGHT] });
    state = step(state, {}, () => 0.5);
    expect(state.players[0].light).toBe(1);
    state = step({ ...state, targets: [{ x: 9, y: 7 }] }, {}, () => 0.5);
    expect(state.players[0].light).toBe(1 - SNAKE_LIGHT_DECAY);
  });

  it("revient à sa taille initiale", () => {
    const state = darkness();
    const player = { ...state.players[0], light: SNAKE_LIGHT_DECAY / 2 };
    const next = updateLights({ ...state, players: [player] }, { ...state, players: [player] });
    expect(next.players[0].light).toBeUndefined();
  });

  it("plusieurs fruits à la suite font grossir la lumière d'une case à chaque fois", () => {
    const state = darkness();
    const before = { ...state, players: [{ ...state.players[0], light: 0.5 }] };
    const after = { ...before, players: [{ ...before.players[0], score: 1 }] };
    expect(updateLights(after, before).players[0].light).toBe(0.5 - SNAKE_LIGHT_DECAY + 1);
  });
});
