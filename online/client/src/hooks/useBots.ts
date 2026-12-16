import { useEffect, useState } from "react";
import {
  botViews,
  chooseAll,
  toBoard,
} from "../../../shared/src/engine/bots.ts";
import type { Game } from "../../../shared/src/engine/game.ts";
import type { GameState } from "../../../shared/src/engine/types.ts";
import type { BotRequest, BotResponse } from "../workers/protocol.ts";

export type { BotRequest, BotResponse };

export type BotMode = "main" | "worker" | "worker-grid" | "worker-per-bot";

export const BOT_MODES: Readonly<Record<BotMode, string>> = {
  main: "thread principal",
  worker: "Web Worker (état copié)",
  "worker-grid": "Web Worker (grille transférée)",
  "worker-per-bot": "un worker par bot",
};

export function isBotMode(value: unknown): value is BotMode {
  return typeof value === "string" && value in BOT_MODES;
}

export type BotSettings = {
  readonly count: number;
  readonly depth: number;
  readonly mode: BotMode;
};

function createWorker(): Worker {
  return new Worker(new URL("../workers/bots.worker.ts", import.meta.url), {
    type: "module",
  });
}

function boardRequest(
  state: GameState,
  botIds: readonly string[],
  depth: number,
): { request: BotRequest; transfer: Transferable[] } {
  const { width, height, cells } = toBoard(state);
  const request: BotRequest = {
    type: "chooseOnBoard",
    width,
    height,
    cells,
    bots: botViews(state, botIds),
    targets: state.targets,
    depth,
    tick: state.tick,
  };
  return { request, transfer: [cells.buffer] };
}

export function useBots(
  game: Game | null,
  botIds: readonly string[],
  settings: BotSettings,
): number {
  const [elapsed, setElapsed] = useState(0);
  const { mode, depth } = settings;

  useEffect(() => {
    if (game === null || botIds.length === 0) return;

    if (mode === "main") {
      return game.events.on("tick", (state) => {
        if (state.status !== "running") return;
        const started = performance.now();
        const directions = chooseAll(state, botIds, depth);
        for (const [id, direction] of Object.entries(directions))
          game.turn(id, direction);
        setElapsed(performance.now() - started);
      });
    }

    const groups =
      mode === "worker-per-bot" ? botIds.map((id) => [id]) : [botIds];
    const workers = groups.map(createWorker);

    let pending = { tick: -1, remaining: 0, slowest: 0 };
    for (const worker of workers) {
      worker.onmessage = (event: MessageEvent<BotResponse>) => {
        const { directions, tick, elapsedMs } = event.data;
        for (const [id, direction] of Object.entries(directions))
          game.turn(id, direction);
        if (tick !== pending.tick) return; // réponse d'un tick déjà dépassé : on applique, sans mesurer
        pending = {
          tick,
          remaining: pending.remaining - 1,
          slowest: Math.max(pending.slowest, elapsedMs),
        };
        if (pending.remaining === 0) setElapsed(pending.slowest);
      };
    }

    const unsubscribe = game.events.on("tick", (state) => {
      if (state.status !== "running") return;
      pending = { tick: state.tick, remaining: workers.length, slowest: 0 };
      workers.forEach((worker, i) => {
        const ids = groups[i];
        if (mode === "worker") {
          worker.postMessage({
            type: "choose",
            state,
            botIds: ids,
            depth,
            tick: state.tick,
          } satisfies BotRequest);
        } else {
          const { request, transfer } = boardRequest(state, ids, depth);
          worker.postMessage(request, transfer);
        }
      });
    });

    return () => {
      unsubscribe();
      workers.forEach((worker) => worker.terminate());
    };
  }, [game, botIds, mode, depth]);

  return elapsed;
}
