import {
  chooseAll,
  chooseAllOnBoard,
} from "../../../shared/src/engine/bots.ts";
import type { BotRequest, BotResponse } from "./protocol.ts";

self.onmessage = (event: MessageEvent<BotRequest>) => {
  const request = event.data;
  const started = performance.now();
  const directions =
    request.type === "choose"
      ? chooseAll(request.state, request.botIds, request.depth)
      : chooseAllOnBoard(
          {
            width: request.width,
            height: request.height,
            cells: request.cells,
          },
          request.bots,
          request.targets,
          request.depth,
        );
  self.postMessage({
    type: "chosen",
    directions,
    tick: request.tick,
    elapsedMs: performance.now() - started,
  } as BotResponse);
};
