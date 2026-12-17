import {
  BASE_LENGTH,
  FOOD_LIGHT,
  FOOD_LIGHT_DECAY,
  SNAKE_LIGHT_DECAY,
  SNAKE_LIGHT_GAIN,
  FLAG_TICKS,
  POISON_TICKS,
  STATUE_MAX_FRUITS,
  STATUE_MIN_FRUITS,
  REVERSE_PAUSE_TICKS,
  TARGET_COUNT,
  type Direction,
  type Flag,
  type GameMode,
  type GameState,
  type Inputs,
  type Level,
  type Player,
  type PlayerSetup,
  type Point,
  type Spawn,
  type Statue,
} from "./types.ts";

const DIRECTIONS: readonly Direction[] = ["up", "down", "left", "right"];

export function opposite(direction: Direction): Direction {
  switch (direction) {
    case "up":
      return "down";
    case "down":
      return "up";
    case "left":
      return "right";
    case "right":
      return "left";
  }
}

export function nextHead(head: Point, direction: Direction): Point {
  switch (direction) {
    case "up":
      return { x: head.x, y: head.y - 1 };
    case "down":
      return { x: head.x, y: head.y + 1 };
    case "left":
      return { x: head.x - 1, y: head.y };
    case "right":
      return { x: head.x + 1, y: head.y };
  }
}

export function directionBetween(from: Point, to: Point): Direction {
  if (to.x > from.x) return "right";
  if (to.x < from.x) return "left";
  return to.y > from.y ? "down" : "up";
}

/** Inverse le serpent : la queue devient la tête, et il repart dans le sens opposé. */
export function reversed(player: Player): Player {
  const trail = [...player.trail].reverse();
  const direction =
    trail.length >= 2
      ? directionBetween(trail[1], trail[0])
      : opposite(player.direction);
  return { ...player, trail, direction, frozen: REVERSE_PAUSE_TICKS };
}

export function wrap(level: Level, p: Point): Point {
  const mod = (n: number, size: number) => ((n % size) + size) % size;
  return { x: mod(p.x, level.width), y: mod(p.y, level.height) };
}

export function stepFrom(
  state: GameState,
  head: Point,
  direction: Direction,
): Point {
  const next = nextHead(head, direction);
  return state.mode === "scrolling" ? wrap(state.level, next) : next;
}

export function mirror(level: Level, p: Point): Point {
  return { x: level.width - 1 - p.x, y: level.height - 1 - p.y };
}

export function mirroredTrail(state: GameState, player: Player): Point[] {
  return state.mode === "yinyang"
    ? player.trail.map((p) => mirror(state.level, p))
    : [];
}

export function heads(state: GameState, player: Player): Point[] {
  return [player.trail[0], ...mirroredTrail(state, player).slice(0, 1)];
}

export function samePoint(a: Point, b: Point): boolean {
  return a.x === b.x && a.y === b.y;
}

export function targetCountForMode(mode: GameMode): number {
  return TARGET_COUNT * (mode === "portals" || mode === "ghost" ? 2 : 1);
}

export function inside(level: Level, p: Point): boolean {
  return p.x >= 0 && p.y >= 0 && p.x < level.width && p.y < level.height;
}

export function isSolidSegment(
  mode: GameMode,
  player: Player,
  index: number,
): boolean {
  return mode !== "dotted" || index === 0 || (player.moves - index) % 2 === 0;
}

export function isGhostSegment(player: Player, index: number): boolean {
  return player.ghost?.[index] === true;
}

export function nextGhost(
  player: Player,
  length: number,
  ate: boolean,
): boolean[] | undefined {
  const shifted = Array.from({ length }, (_, i) =>
    i === 0 ? false : isGhostSegment(player, i - 1),
  );
  if (ate) return shifted.map((ghost, i) => i > 0 && !ghost);
  const first = shifted.indexOf(true);
  if (first < 0) return undefined;
  const restored = shifted.map((ghost, i) => ghost && i !== first);
  return restored.includes(true) ? restored : undefined;
}

export function solidSegments(mode: GameMode, player: Player): Point[] {
  return [
    ...player.trail.filter(
      (_, index) =>
        isSolidSegment(mode, player, index) && !isGhostSegment(player, index),
    ),
    ...(player.portalTrail ?? []),
  ];
}

export function isFree(state: GameState, p: Point): boolean {
  if (!inside(state.level, p)) return false;
  if (state.level.walls.some((w) => samePoint(w, p))) return false;
  if (state.bricks.some((brick) => samePoint(brick, p))) return false;
  if (state.locks.some((lock) => samePoint(lock, p))) return false;
  if (state.boxes.some((box) => samePoint(box, p))) return false;
  if (state.flags.some((flag) => samePoint(flag, p))) return false;
  if (state.statues.some((statue) => statue.cells.some((c) => samePoint(c, p))))
    return false;
  return !state.players.some((player) =>
    [...solidSegments(state.mode, player), ...mirroredTrail(state, player)].some(
      (segment) => samePoint(segment, p),
    ),
  );
}

export function freeCells(state: GameState): Point[] {
  const { width, height } = state.level;
  return Array.from({ length: height }, (_, y) =>
    Array.from({ length: width }, (_, x) => ({ x, y })),
  )
    .flat()
    .filter((p) => isFree(state, p))
    .filter((p) => !state.targets.some((t) => samePoint(t, p)))
    .filter((p) => !state.keys.some((k) => samePoint(k, p)))
    .filter((p) => !state.holes.some((h) => samePoint(h, p)))
    .filter((p) => !state.poisons.some((poison) => samePoint(poison, p)))
    .filter(
      (p) =>
        !state.players.some((player) =>
          [
            ...player.trail,
            ...(player.portalTrail ?? []),
            ...mirroredTrail(state, player),
          ].some((segment) => samePoint(segment, p)),
        ),
    );
}

export function reachableCells(state: GameState): Point[] {
  const key = (p: Point) => `${p.x},${p.y}`;
  const seen = new Set<string>();
  const queue: Point[] = state.players
    .filter((player) => player.alive)
    .map((player) => player.trail[0]);
  queue.forEach((p) => seen.add(key(p)));
  const reached: Point[] = [];
  while (queue.length > 0) {
    const current = queue.shift()!;
    DIRECTIONS.forEach((d) => {
      const next = stepFrom(state, current, d);
      if (seen.has(key(next)) || !isFree(state, next)) return;
      seen.add(key(next));
      reached.push(next);
      queue.push(next);
    });
  }
  return reached;
}

export function openCells(state: GameState): Point[] {
  const free = freeCells(state);
  const reachable = new Set(reachableCells(state).map((p) => `${p.x},${p.y}`));
  const isReachable = (p: Point) => reachable.has(`${p.x},${p.y}`);
  const openness = (p: Point) =>
    DIRECTIONS.filter((d) => isFree(state, stepFrom(state, p, d))).length;
  const reachableFree = free.filter(isReachable);
  const candidates = [
    reachableFree.filter((p) => openness(p) >= 3),
    reachableFree.filter((p) => openness(p) >= 2),
    reachableFree,
    free,
  ];
  return candidates.find((cells) => cells.length > 0) ?? [];
}

export function spawnTarget(state: GameState, random: () => number): GameState {
  const cells = state.mode === "statue" ? openCells(state) : freeCells(state);
  if (cells.length === 0) return state;
  const cell = cells[Math.floor(random() * cells.length)];
  return { ...state, targets: [...state.targets, cell] };
}

export function spawnBrick(state: GameState, random: () => number): GameState {
  const cells = freeCells(state);
  if (cells.length === 0) return state;
  const cell = cells[Math.floor(random() * cells.length)];
  return { ...state, bricks: [...state.bricks, cell] };
}

export function addBricksForFood(
  state: GameState,
  foodCount: number,
  foodsConsumed: number,
  mode: GameMode,
  random: () => number,
): { readonly state: GameState; readonly foodsConsumed: number } {
  if (mode !== "bricks") return { state, foodsConsumed };

  let next = state;
  let totalFoods = foodsConsumed;
  for (let i = 0; i < foodCount; i++) {
    totalFoods++;
    if (totalFoods % 2 === 1) {
      next = spawnBrick(next, random);
    }
  }
  return { state: next, foodsConsumed: totalFoods };
}

export function resolvedDirection(
  player: Player,
  wanted: Direction | undefined,
): Direction {
  return wanted !== undefined && wanted !== opposite(player.direction)
    ? wanted
    : player.direction;
}

function without<T>(items: readonly T[], index: number): T[] {
  return items.filter((_, i) => i !== index);
}

export function pushBoxes(
  state: GameState,
  inputs: Inputs,
): {
  readonly state: GameState;
  readonly scorers: ReadonlySet<string>;
  readonly crushed: ReadonlySet<string>;
} {
  const scorers = new Set<string>();
  const crushed = new Set<string>();
  let current = state;
  state.players.forEach((player) => {
    if (!player.alive || player.frozen) return;
    const direction = resolvedDirection(player, inputs[player.id]);
    const entry = stepFrom(current, player.trail[0], direction);
    const index = current.boxes.findIndex((box) => samePoint(box, entry));
    if (index < 0) return;
    const destination = stepFrom(current, entry, direction);
    if (samePoint(destination, current.holes[index])) {
      scorers.add(player.id);
      current = {
        ...current,
        boxes: without(current.boxes, index),
        holes: without(current.holes, index),
      };
    } else if (isFree(current, destination)) {
      current = {
        ...current,
        boxes: current.boxes.map((box, i) => (i === index ? destination : box)),
      };
    } else {
      crushed.add(player.id);
    }
  });
  return { state: current, scorers, crushed };
}

export function spawnBoxAndHole(
  state: GameState,
  random: () => number,
): GameState {
  const free = freeCells(state);
  const isOpen = (p: Point) => free.some((cell) => samePoint(cell, p));
  const nearHead = (p: Point) =>
    state.players.some(
      (player) =>
        player.alive &&
        heads(state, player).some(
          (h) => Math.abs(h.x - p.x) + Math.abs(h.y - p.y) <= 2,
        ),
    );
  const pushable = free.filter(
    (p) =>
      !nearHead(p) && DIRECTIONS.every((d) => isOpen(stepFrom(state, p, d))),
  );
  const boxCells = pushable.length > 0 ? pushable : free;
  if (boxCells.length === 0) return state;
  const box = boxCells[Math.floor(random() * boxCells.length)];
  const withBox = { ...state, boxes: [...state.boxes, box] };
  const holeCells = freeCells(withBox);
  if (holeCells.length === 0) return state;
  const hole = holeCells[Math.floor(random() * holeCells.length)];
  return { ...withBox, holes: [...state.holes, hole] };
}

export function poisonedDirection(
  state: GameState,
  player: Player,
  random: () => number,
): Direction {
  const turns = DIRECTIONS.filter(
    (d) => d !== player.direction && d !== opposite(player.direction),
  );
  const chosen = turns[Math.floor(random() * turns.length)];
  const other = turns.find((d) => d !== chosen) ?? chosen;
  return (
    [chosen, player.direction, other].find((d) =>
      isFree(state, stepFrom(state, player.trail[0], d)),
    ) ?? chosen
  );
}

export function spawnPoison(state: GameState, random: () => number): GameState {
  const cells = freeCells(state);
  if (cells.length === 0) return state;
  const cell = cells[Math.floor(random() * cells.length)];
  return { ...state, poisons: [...state.poisons, cell] };
}

export function inFlagZone(flag: Point, p: Point): boolean {
  return Math.abs(flag.x - p.x) <= 1 && Math.abs(flag.y - p.y) <= 1;
}

export function spawnFlag(state: GameState, random: () => number): GameState {
  const chebyshev = (a: Point, b: Point) =>
    Math.max(Math.abs(a.x - b.x), Math.abs(a.y - b.y));
  const segments = state.players.flatMap((player) => [
    ...player.trail,
    ...mirroredTrail(state, player),
  ]);
  const cells = freeCells(state).filter(
    (c) =>
      !segments.some((s) => inFlagZone(c, s)) &&
      !state.level.spawns.some((s) => inFlagZone(c, s)) &&
      !state.flags.some((f) => chebyshev(f, c) < 3) &&
      !state.players.some(
        (player) => player.alive && chebyshev(player.trail[0], c) < 4,
      ),
  );
  if (cells.length === 0) return state;
  const cell = cells[Math.floor(random() * cells.length)];
  return { ...state, flags: [...state.flags, cell] };
}

export function tickFlags(state: GameState): GameState {
  const doomed = new Set<string>();
  const flags = state.flags.flatMap((flag): Flag[] => {
    const inside = state.players.filter(
      (player) => player.alive && inFlagZone(flag, player.trail[0]),
    );
    if (inside.length === 0) return flag.ticks === undefined ? [flag] : [];
    const ticks = (flag.ticks ?? 0) + 1;
    if (ticks >= FLAG_TICKS) inside.forEach((player) => doomed.add(player.id));
    return [{ ...flag, ticks }];
  });
  const players = state.players.map((player) =>
    doomed.has(player.id) ? { ...player, alive: false } : player,
  );
  return { ...state, flags, players };
}

export function updateStatues(
  state: GameState,
  before: GameState,
  random: () => number,
): GameState {
  const eaters = state.players.filter(
    (player, i) => player.alive && player.score > before.players[i].score,
  );
  const eaten = state.players.reduce(
    (total, p, i) => total + p.score - before.players[i].score,
    0,
  );
  if (eaten === 0) return state;
  const aged = state.statues
    .map((statue) => ({ ...statue, remaining: statue.remaining - eaten }))
    .filter((statue) => statue.remaining > 0);
  const created = eaters
    .map(
      (player): Statue => ({
        cells: player.trail.slice(1),
        remaining:
          STATUE_MIN_FRUITS +
          Math.floor(random() * (STATUE_MAX_FRUITS - STATUE_MIN_FRUITS + 1)),
      }),
    )
    .filter((statue) => statue.cells.length > 0);
  return { ...state, statues: [...aged, ...created] };
}

/**
 * Mode darkness : la lumière de chaque nourriture diminue à chaque tick jusqu'à
 * s'éteindre (une nouvelle nourriture repart à FOOD_LIGHT). Chaque fruit mangé
 * ajoute une case de lumière au serpent, qui la reperd progressivement.
 */
export function updateLights(state: GameState, before: GameState): GameState {
  const foodLights = state.targets.map((target) => {
    const index = before.targets.findIndex((t) => samePoint(t, target));
    if (index < 0) return FOOD_LIGHT;
    const light = before.foodLights[index] ?? FOOD_LIGHT;
    return Math.max(0, light - FOOD_LIGHT_DECAY);
  });
  const players = state.players.map((player, i) => {
    const ate = player.score - before.players[i].score;
    const light =
      Math.max(0, (player.light ?? 0) - SNAKE_LIGHT_DECAY) +
      ate * SNAKE_LIGHT_GAIN;
    return { ...player, light: light > 0 ? light : undefined };
  });
  return { ...state, foodLights, players };
}

export function movePlayer(
  state: GameState,
  player: Player,
  wanted: Direction | undefined,
  portalExit?: Point,
  scored = false,
): Player {
  if (!player.alive) return player;
  if (player.frozen) {
    return { ...player, frozen: player.frozen > 1 ? player.frozen - 1 : undefined };
  }
  const direction =
    wanted !== undefined && wanted !== opposite(player.direction)
      ? wanted
      : player.direction;
  const entry = stepFrom(state, player.trail[0], direction);
  const yinyang = state.mode === "yinyang";
  const enteredFood = scored || (state.mode === "ghost" ? state.targets.slice(0, 1) : state.targets).some(
    (target) =>
      samePoint(target, entry) ||
      (yinyang && samePoint(target, mirror(state.level, entry))),
  );
  const teleported = enteredFood && portalExit !== undefined;
  const head = teleported ? stepFrom(state, portalExit, direction) : entry;
  const mirrorHead = mirror(state.level, head);
  const mirrorDies =
    yinyang && (!isFree(state, mirrorHead) || samePoint(head, mirrorHead));
  if (!isFree(state, head) || mirrorDies)
    return { ...player, direction, alive: false };
  const atePoison =
    state.mode === "poison" &&
    state.poisons.some((poison) => samePoint(poison, head));
  const poisoned = atePoison
    ? POISON_TICKS
    : player.poisoned && player.poisoned > 1
      ? player.poisoned - 1
      : undefined;
  const score = enteredFood ? player.score + 1 : player.score;
  const trail = teleported
    ? [head]
    : [head, ...player.trail].slice(0, BASE_LENGTH + score);
  const portalTrail = teleported ? player.trail : player.portalTrail?.slice(1);
  const next: Player = {
    ...player,
    direction,
    trail,
    portalTrail: portalTrail?.length ? portalTrail : undefined,
    poisoned,
    ghost:
      state.mode === "ghost"
        ? nextGhost(player, trail.length, enteredFood)
        : player.ghost,
    score,
    moves: player.moves + 1,
  };
  return enteredFood && state.mode === "reverse" ? reversed(next) : next;
}

export function moveTargets(state: GameState, random: () => number): GameState {
  let targets = state.targets;
  targets.forEach((target, index) => {
    const others = { ...state, targets: targets.filter((_, i) => i !== index) };
    const free = freeCells(others);
    const options = DIRECTIONS.map((d) => stepFrom(state, target, d)).filter(
      (p) => free.some((cell) => samePoint(cell, p)),
    );
    if (options.length === 0) return;
    const destination = options[Math.floor(random() * options.length)];
    targets = targets.map((t, i) => (i === index ? destination : t));
  });
  return { ...state, targets };
}

export function foodMovesOnTick(tick: number): boolean {
  return tick % 2 !== 0;
}

export function spawnKeyAndLock(
  state: GameState,
  random: () => number,
): GameState {
  const keyCells = freeCells(state);
  if (keyCells.length === 0) return state;
  const key = keyCells[Math.floor(random() * keyCells.length)];
  const withKey = { ...state, keys: [...state.keys, key] };
  const near = (p: Point) =>
    state.players.some(
      (player) =>
        player.alive &&
        heads(state, player).some(
          (h) => Math.abs(h.x - p.x) + Math.abs(h.y - p.y) <= 2,
        ),
    );
  const lockCells = freeCells(withKey);
  const safeCells = lockCells.filter((p) => !near(p));
  const cells = safeCells.length > 0 ? safeCells : lockCells;
  if (cells.length === 0) return state;
  const lock = cells[Math.floor(random() * cells.length)];
  return { ...withKey, locks: [...state.locks, lock] };
}

export function collectKeys(state: GameState): GameState {
  const aliveHeads = state.players
    .filter((p) => p.alive)
    .flatMap((p) => heads(state, p));
  const collected = state.keys.map((k) =>
    aliveHeads.some((h) => samePoint(h, k)),
  );
  if (!collected.includes(true)) return state;
  return {
    ...state,
    keys: state.keys.filter((_, i) => !collected[i]),
    locks: state.locks.filter((_, i) => !collected[i]),
    targets: [...state.targets, ...state.locks.filter((_, i) => collected[i])],
  };
}

export function withTargets(
  state: GameState,
  random: () => number,
  count = TARGET_COUNT,
): GameState {
  let next = state;
  while (next.mode === "poison" && next.poisons.length < count) {
    const spawned = spawnPoison(next, random);
    if (spawned === next) break;
    next = spawned;
  }
  while (next.targets.length + next.keys.length + next.boxes.length < count) {
    const spawned =
      next.mode === "key"
        ? spawnKeyAndLock(next, random)
        : next.mode === "blocks"
          ? spawnBoxAndHole(next, random)
          : spawnTarget(next, random);
    if (spawned === next) break;
    next = spawned;
  }
  return next;
}

export function withoutBorderWalls(level: Level): Level {
  return {
    ...level,
    walls: level.walls.filter(
      (w) =>
        w.x > 0 && w.y > 0 && w.x < level.width - 1 && w.y < level.height - 1,
    ),
  };
}

export function centeredTrail(
  level: Level,
  blocked: readonly Point[] = [],
): Point[] | undefined {
  const center = {
    x: Math.floor(level.width / 2),
    y: Math.floor(level.height / 2),
  };
  const isOpen = (p: Point) =>
    !level.walls.some((w) => samePoint(w, p)) &&
    !blocked.some((b) => samePoint(b, p));
  const candidates = Array.from({ length: level.height }, (_, y) =>
    Array.from({ length: level.width }, (_, x) => ({ x, y })),
  )
    .flat()
    .sort(
      (a, b) =>
        Math.abs(a.x - center.x) +
        Math.abs(a.y - center.y) -
        (Math.abs(b.x - center.x) + Math.abs(b.y - center.y)),
    );

  for (const head of candidates) {
    const trail = Array.from({ length: BASE_LENGTH }, (_, i) =>
      wrap(level, { x: head.x - i, y: head.y }),
    );
    const ahead = Array.from({ length: 3 }, (_, i) =>
      wrap(level, { x: head.x + i + 1, y: head.y }),
    );
    if ([...trail, ...ahead].every(isOpen)) return trail;
  }
  return undefined;
}

export function yinyangSpawns(level: Level): readonly Spawn[] {
  const kept = level.spawns.reduce<Spawn[]>(
    (acc, spawn) =>
      acc.some((k) => samePoint(mirror(level, k), spawn)) ||
      samePoint(mirror(level, spawn), spawn)
        ? acc
        : [...acc, spawn],
    [],
  );
  return kept.length > 0 ? kept : level.spawns;
}

export function createState(
  baseLevel: Level,
  setups: readonly PlayerSetup[],
  mode: GameMode = "default",
): GameState {
  const level =
    mode === "scrolling" ? withoutBorderWalls(baseLevel) : baseLevel;
  const spawns = mode === "yinyang" ? yinyangSpawns(level) : level.spawns;
  const players = setups.map((setup, i): Player => {
    const spawn = spawns[i % spawns.length];
    const centered =
      mode === "scrolling" && i === 0
        ? centeredTrail(level, level.spawns.slice(1, setups.length))
        : undefined;
    return {
      ...setup,
      direction: centered ? "right" : spawn.direction,
      trail: centered ?? [{ x: spawn.x, y: spawn.y }],
      alive: true,
      score: 0,
      moves: 0,
    };
  });
  return {
    level,
    players,
    targets: [],
    bricks: [],
    keys: [],
    locks: [],
    boxes: [],
    holes: [],
    poisons: [],
    flags: [],
    statues: [],
    foodLights: [],
    mode,
    tick: 0,
    status: "idle",
  };
}

export function step(
  state: GameState,
  inputs: Inputs,
  random: () => number,
): GameState {
  if (state.status !== "running") return state;

  const pushed =
    state.mode === "blocks"
      ? pushBoxes(state, inputs)
      : { state, scorers: new Set<string>(), crushed: new Set<string>() };
  const consumedPortalPairs = new Set<number>();
  const moved = state.players.map((player) => {
    if (pushed.crushed.has(player.id)) return { ...player, alive: false };
    let portalExit: Point | undefined;
    if (state.mode === "portals") {
      const requestedDirection = inputs[player.id];
      const direction =
        requestedDirection !== undefined &&
        requestedDirection !== opposite(player.direction)
          ? requestedDirection
          : player.direction;
      const entry = stepFrom(state, player.trail[0], direction);
      const targetIndex = state.targets.findIndex((target) =>
        samePoint(target, entry),
      );
      if (targetIndex >= 0) {
        const pairedIndex =
          targetIndex % 2 === 0 ? targetIndex + 1 : targetIndex - 1;
        portalExit = state.targets[pairedIndex];
      }
    }

    const nextPlayer = movePlayer(
      pushed.state,
      player,
      player.poisoned
        ? poisonedDirection(pushed.state, player, random)
        : inputs[player.id],
      portalExit,
      pushed.scorers.has(player.id),
    );
    if (nextPlayer.score > player.score && portalExit) {
      const requestedDirection = inputs[player.id];
      const direction =
        requestedDirection !== undefined &&
        requestedDirection !== opposite(player.direction)
          ? requestedDirection
          : player.direction;
      const entry = stepFrom(state, player.trail[0], direction);
      const targetIndex = state.targets.findIndex((target) =>
        samePoint(target, entry),
      );
      if (targetIndex >= 0) {
        consumedPortalPairs.add(Math.floor(targetIndex / 2) * 2);
      }
    }
    return nextPlayer;
  });

  const players = moved.map((p) => {
    if (!p.alive) return p;
    const collision = moved.some(
      (o) =>
        o !== p &&
        o.alive &&
        heads(state, o).some((h) =>
          heads(state, p).some((ph) => samePoint(h, ph)),
        ),
    );
    return collision ? { ...p, alive: false } : p;
  });

  const aliveHeads = players
    .filter((p) => p.alive)
    .flatMap((p) => heads(state, p));
  const targets =
    state.mode === "portals"
      ? state.targets.filter(
          (_, index) => !consumedPortalPairs.has(Math.floor(index / 2) * 2),
        )
      : state.mode === "ghost"
        ? state.targets.filter(
            (t, index) =>
              index > 0 || !aliveHeads.some((h) => samePoint(h, t)),
          )
        : state.targets.filter((t) => !aliveHeads.some((h) => samePoint(h, t)));

  const poisons =
    state.mode !== "poison" || targets.length < state.targets.length
      ? []
      : state.poisons.filter((p) => !aliveHeads.some((h) => samePoint(h, p)));
  const afterPlayers: GameState = {
    ...pushed.state,
    players,
    targets,
    poisons,
    tick: state.tick + 1,
  };
  const afterMove =
    state.mode === "key"
      ? collectKeys(afterPlayers)
      : state.mode === "statue"
        ? updateStatues(afterPlayers, state, random)
        : afterPlayers;
  const withFood = withTargets(
    state.mode === "moving" && foodMovesOnTick(afterMove.tick)
      ? moveTargets(afterMove, random)
      : afterMove,
    random,
    targetCountForMode(state.mode),
  );

  let next = withFood;
  if (state.mode === "flags") {
    next = tickFlags(next);
    const eaten = players.reduce(
      (total, p, i) => total + p.score - state.players[i].score,
      0,
    );
    for (let i = 0; i < eaten; i++) next = spawnFlag(next, random);
  }

  if (state.mode === "darkness") next = updateLights(next, state);

  const status = next.players.some((p) => p.alive) ? "running" : "over";
  return { ...next, status };
}
