import type { Direction, GameState } from "./engine/types.ts";
import {
  isDirection,
  isLevelEntry,
  isRecord,
  type LevelEntry,
} from "./levels.ts";

export type Presence = {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly ready: boolean;
  readonly cursor?: { readonly x: number; readonly y: number };
  readonly position?: GeoPosition;
};

export type GeoPosition = {
  readonly lat: number;
  readonly lon: number;
  readonly accuracy: number;
};

export type ClientMessage =
  | {
      readonly type: "join";
      readonly room: string;
      readonly name: string;
      readonly color: string;
    }
  | { readonly type: "chat"; readonly text: string }
  | { readonly type: "ready"; readonly ready: boolean }
  | { readonly type: "cursor"; readonly x: number; readonly y: number }
  | {
      readonly type: "start";
      readonly levelFile: string;
      readonly localOnly?: boolean;
      readonly bots?: ServerBots;
    }
  | { readonly type: "turn"; readonly direction: Direction }
  | { readonly type: "position"; readonly position: GeoPosition };

/** Les bots qu'une salle ajoute à la partie, calculés par le serveur. */
export type ServerBots = { readonly count: number; readonly depth: number };
export const MAX_SERVER_BOTS = 6;
export const MAX_SERVER_BOT_DEPTH = 6;

function isServerBots(value: unknown): value is ServerBots {
  return (
    isRecord(value) &&
    typeof value.count === "number" &&
    Number.isInteger(value.count) &&
    value.count >= 0 &&
    value.count <= MAX_SERVER_BOTS &&
    typeof value.depth === "number" &&
    Number.isInteger(value.depth) &&
    value.depth >= 1 &&
    value.depth <= MAX_SERVER_BOT_DEPTH
  );
}

/** Valide strictement : c'est l'entrée du serveur, on ne fait confiance à rien. */
export function parseClientMessage(raw: string): ClientMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || typeof data.type !== "string") return null;

  switch (data.type) {
    case "join":
      return typeof data.room === "string" &&
        /^[a-z0-9-]{1,16}$/.test(data.room) &&
        typeof data.name === "string" &&
        data.name.trim().length > 0 &&
        data.name.length <= 16 &&
        typeof data.color === "string" &&
        /^#[0-9a-f]{6}$/i.test(data.color)
        ? {
            type: "join",
            room: data.room,
            name: data.name.trim(),
            color: data.color,
          }
        : null;
    case "chat":
      return typeof data.text === "string" &&
        data.text.trim().length > 0 &&
        data.text.length <= 200
        ? { type: "chat", text: data.text.trim() }
        : null;
    case "ready":
      return typeof data.ready === "boolean"
        ? { type: "ready", ready: data.ready }
        : null;
    case "cursor":
      return typeof data.x === "number" &&
        typeof data.y === "number" &&
        data.x >= 0 &&
        data.x <= 1 &&
        data.y >= 0 &&
        data.y <= 1
        ? { type: "cursor", x: data.x, y: data.y }
        : null;
    case "start": {
      if (typeof data.levelFile !== "string") return null;
      if (data.localOnly !== undefined && typeof data.localOnly !== "boolean")
        return null;
      if (data.bots !== undefined && !isServerBots(data.bots)) return null;
      return {
        type: "start",
        levelFile: data.levelFile,
        ...(data.localOnly !== undefined && { localOnly: data.localOnly }),
        ...(data.bots !== undefined && {
          bots: { count: data.bots.count, depth: data.bots.depth },
        }),
      };
    }
    case "turn":
      return isDirection(data.direction)
        ? { type: "turn", direction: data.direction }
        : null;
    case "position":
      return isGeoPosition(data.position)
        ? { type: "position", position: data.position }
        : null;
    default:
      return null;
  }
}

export function isGeoPosition(value: unknown): value is GeoPosition {
  return (
    isRecord(value) &&
    typeof value.lat === "number" &&
    value.lat >= -90 &&
    value.lat <= 90 &&
    typeof value.lon === "number" &&
    value.lon >= -180 &&
    value.lon <= 180 &&
    typeof value.accuracy === "number" &&
    value.accuracy >= 0
  );
}

export type ChatLine = {
  readonly from: string;
  readonly name: string;
  readonly text: string;
  readonly at: number;
};

export type ServerMessage =
  | {
      readonly type: "welcome";
      readonly you: string;
      readonly room: string;
      readonly levels: readonly LevelEntry[];
    }
  | { readonly type: "presence"; readonly players: readonly Presence[] }
  | { readonly type: "chat"; readonly line: ChatLine }
  | { readonly type: "state"; readonly state: GameState }
  | { readonly type: "over"; readonly state: GameState }
  | { readonly type: "error"; readonly message: string };

function isPresence(value: unknown): value is Presence {
  return (
    isRecord(value) &&
    typeof value.id === "string" &&
    typeof value.name === "string" &&
    typeof value.color === "string" &&
    typeof value.ready === "boolean"
  );
}

export function parseServerMessage(raw: string): ServerMessage | null {
  let data: unknown;
  try {
    data = JSON.parse(raw);
  } catch {
    return null;
  }
  if (!isRecord(data) || typeof data.type !== "string") return null;

  switch (data.type) {
    case "welcome":
      return typeof data.you === "string" &&
        typeof data.room === "string" &&
        Array.isArray(data.levels) &&
        data.levels.every(isLevelEntry)
        ? {
            type: "welcome",
            you: data.you,
            room: data.room,
            levels: data.levels,
          }
        : null;
    case "presence":
      return Array.isArray(data.players) && data.players.every(isPresence)
        ? { type: "presence", players: data.players }
        : null;
    case "chat": {
      const line = data.line;
      return isRecord(line) &&
        typeof line.from === "string" &&
        typeof line.name === "string" &&
        typeof line.text === "string" &&
        typeof line.at === "number"
        ? {
            type: "chat",
            line: {
              from: line.from,
              name: line.name,
              text: line.text,
              at: line.at,
            },
          }
        : null;
    }
    case "state":
    case "over":
      return isRecord(data.state) &&
        Array.isArray(data.state.players) &&
        isRecord(data.state.level)
        ? { type: data.type, state: data.state as unknown as GameState }
        : null;
    case "error":
      return typeof data.message === "string"
        ? { type: "error", message: data.message }
        : null;
    default:
      return null;
  }
}
