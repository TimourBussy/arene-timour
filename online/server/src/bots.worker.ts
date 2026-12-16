// Le worker_threads des bots : reçoit une grille et des bots, renvoie leurs directions.
// Pendant ce calcul, le thread principal du serveur continue de servir les WebSocket.

import { parentPort } from "node:worker_threads";
import { chooseAllOnBoard } from "../../shared/src/engine/bots.ts";
import type { WorkerRequest, WorkerResponse } from "./bots.ts";

parentPort?.on("message", ({ id, board, bots, targets, depth }: WorkerRequest) => {
  const response: WorkerResponse = {
    id,
    directions: chooseAllOnBoard(board, bots, targets, depth),
  };
  parentPort?.postMessage(response);
});
