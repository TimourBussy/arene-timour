export type Direction = "up" | "down" | "left" | "right";

export type Point = { readonly x: number; readonly y: number };

export type Spawn = Point & { readonly direction: Direction };

export type Level = {
  readonly name: string;
  readonly width: number;
  readonly height: number;
  readonly walls: readonly Point[];
  readonly spawns: readonly Spawn[];
};

export type PlayerSetup = {
  readonly id: string;
  readonly name: string;
  readonly color: string;
};

export type Player = PlayerSetup & {
  readonly direction: Direction;
  readonly trail: readonly Point[];
  readonly portalTrail?: readonly Point[];
  readonly alive: boolean;
  readonly score: number;
  readonly moves: number;
  readonly frozen?: number;
  readonly poisoned?: number;
  readonly ghost?: readonly boolean[];
  /** Mode darkness : cases de lumière gagnées en mangeant, en plus de la lumière de base. */
  readonly light?: number;
};

export type Status = "idle" | "running" | "over";

export type GameMode =
  | "default"
  | "bricks"
  | "portals"
  | "dotted"
  | "scrolling"
  | "reverse"
  | "moving"
  | "yinyang"
  | "key"
  | "blocks"
  | "poison"
  | "ghost"
  | "flags"
  | "statue"
  | "darkness";

export type Flag = Point & { readonly ticks?: number };

export type Statue = {
  readonly cells: readonly Point[];
  readonly remaining: number;
};

export type GameState = {
  readonly level: Level;
  readonly players: readonly Player[];
  readonly targets: readonly Point[];
  readonly bricks: readonly Point[];
  readonly keys: readonly Point[];
  readonly locks: readonly Point[];
  readonly boxes: readonly Point[];
  readonly holes: readonly Point[];
  readonly poisons: readonly Point[];
  readonly flags: readonly Flag[];
  readonly statues: readonly Statue[];
  /** Mode darkness : le rayon de lumière (en cases) de chaque nourriture, même indice que targets. */
  readonly foodLights: readonly number[];
  readonly mode: GameMode;
  readonly tick: number;
  readonly status: Status;
};

export type Inputs = Readonly<Record<string, Direction | undefined>>;

export const BASE_LENGTH = 4;

export const TARGET_COUNT = 1;

export const REVERSE_PAUSE_TICKS = 0.1;

export const POISON_TICKS = 8;

export const FLAG_TICKS = 4;

export const STATUE_MIN_FRUITS = 2;
export const STATUE_MAX_FRUITS = 4;

/** Mode darkness : lumière du serpent, un cercle qui passe par les coins du carré 3x3 autour de la tête. */
export const SNAKE_LIGHT = 1.5 * Math.SQRT2;
/** Mode darkness : lumière gagnée par fruit (une case de chaque côté), perdue en 16 ticks. */
export const SNAKE_LIGHT_GAIN = 1;
export const SNAKE_LIGHT_DECAY = SNAKE_LIGHT_GAIN / 16;
/** Mode darkness : lumière d'une nouvelle nourriture, un cercle qui touche le milieu des bords du carré 3x3, éteinte en 40 ticks. */
export const FOOD_LIGHT = 1.5;
export const FOOD_LIGHT_DECAY = FOOD_LIGHT / 40;
