import { describe, expect, it } from "vitest";
import { Game } from "./game.ts";
import type { Level, PlayerSetup } from "./types.ts";

const level: Level = {
  name: "test",
  width: 20,
  height: 20,
  walls: [],
  spawns: [{ x: 2, y: 2, direction: "right" }],
};

const players: readonly PlayerSetup[] = [
  { id: "p1", name: "Player 1", color: "red" },
];

describe("Game pause and resume", () => {
  it("starts portals mode with two food endpoints for each configured food", () => {
    const game = new Game(level, players, {
      mode: "portals",
      random: () => 0,
      schedule: () => 1,
      cancel: () => {},
    });

    game.start();

    expect(game.snapshot.mode).toBe("portals");
    expect(game.snapshot.targets).toHaveLength(2);
    game.stop();
  });

  it("pauses ticks and resumes without catching up elapsed pause time", () => {
    const callbacks = new Map<number, (now: number) => void>();
    let nextHandle = 0;
    const game = new Game(level, players, {
      tickMs: 100,
      random: () => 0,
      schedule: (callback) => {
        const handle = ++nextHandle;
        callbacks.set(handle, callback);
        return handle;
      },
      cancel: (handle) => {
        callbacks.delete(handle);
      },
    });

    const runNextFrame = (now: number) => {
      const next = callbacks.entries().next().value;
      if (!next) throw new Error("No frame scheduled");
      const [handle, callback] = next;
      callbacks.delete(handle);
      callback(now);
    };

    game.start();
    runNextFrame(100);
    runNextFrame(200);
    expect(game.snapshot.tick).toBe(1);

    game.pause();
    expect(callbacks.size).toBe(0);
    game.turn("p1", "down");
    game.resume();
    runNextFrame(10_000);
    expect(game.snapshot.tick).toBe(1);
    runNextFrame(10_100);
    expect(game.snapshot.tick).toBe(2);

    game.stop();
  });
});
