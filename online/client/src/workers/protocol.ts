import type { BotView } from "../../../shared/src/engine/bots.ts";
import type {
  Direction,
  GameState,
  Point,
} from "../../../shared/src/engine/types.ts";

export type BotRequest =
  | {
      readonly type: "choose";
      readonly state: GameState;
      readonly botIds: readonly string[];
      readonly depth: number;
      readonly tick: number;
    }
  | {
      readonly type: "chooseOnBoard";
      readonly width: number;
      readonly height: number;
      readonly cells: Uint8Array;
      readonly bots: readonly BotView[];
      readonly targets: readonly Point[];
      readonly depth: number;
      readonly tick: number;
    };

export type BotResponse = {
  readonly type: "chosen";
  readonly directions: Readonly<Record<string, Direction>>;
  readonly tick: number;
  readonly elapsedMs: number;
};
