// Les bots côté serveur (voie A) : la salle demande des directions à un « cerveau ».
//   - inlineBrain : calcule dans le thread du serveur (tests, ou peu de bots) ;
//   - workerBrain : calcule dans un worker_threads, pour que la boucle d'événements du serveur
//     (WebSocket, ticks des autres salles) ne soit jamais bloquée par une recherche profonde.
// Le calcul est le même que dans le navigateur : chooseAllOnBoard, sur une grille transférée.

import { Worker } from "node:worker_threads";
import {
  chooseAllOnBoard,
  type Board,
  type BotView,
} from "../../shared/src/engine/bots.ts";
import type { Direction, Point } from "../../shared/src/engine/types.ts";

export type BotJob = {
  readonly board: Board;
  readonly bots: readonly BotView[];
  readonly targets: readonly Point[];
  readonly depth: number;
};

export type BotDirections = Readonly<Record<string, Direction>>;

export type BotBrain = {
  readonly choose: (job: BotJob) => Promise<BotDirections>;
  readonly terminate: () => void;
};

/** Le calcul dans le thread courant. */
export function inlineBrain(): BotBrain {
  return {
    choose: async ({ board, bots, targets, depth }) =>
      chooseAllOnBoard(board, bots, targets, depth),
    terminate: () => {},
  };
}

/** Les messages entre la salle et son worker. */
export type WorkerRequest = BotJob & { readonly id: number };
export type WorkerResponse = {
  readonly id: number;
  readonly directions: BotDirections;
};

/** Le calcul dans un worker_threads : un par salle qui a des bots. */
export function workerBrain(): BotBrain {
  const worker = new Worker(new URL("./bots.worker.ts", import.meta.url));
  const pending = new Map<
    number,
    { resolve: (d: BotDirections) => void; reject: (e: Error) => void }
  >();
  let nextId = 1;
  let failure: Error | null = null;

  const failAll = (error: Error): void => {
    failure = error;
    for (const { reject } of pending.values()) reject(error);
    pending.clear();
  };
  worker.on("message", ({ id, directions }: WorkerResponse) => {
    pending.get(id)?.resolve(directions);
    pending.delete(id);
  });
  worker.on("error", failAll);
  worker.on("exit", (code) => failAll(new Error(`worker des bots arrêté (${code})`)));

  return {
    choose: (job) => {
      if (failure !== null) return Promise.reject(failure);
      const id = nextId++;
      return new Promise((resolve, reject) => {
        pending.set(id, { resolve, reject });
        const request: WorkerRequest = { ...job, id };
        // La grille est neuve à chaque tick : on transfère son buffer au lieu de le copier.
        worker.postMessage(request, [job.board.cells.buffer as ArrayBuffer]);
      });
    },
    terminate: () => void worker.terminate(),
  };
}
