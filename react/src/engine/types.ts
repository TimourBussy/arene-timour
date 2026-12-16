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
  | "statue";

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
