import { describe, expect, it } from "vitest";
import type { Level } from "../../shared/src/engine/types.ts";
import {
  parseServerMessage,
  type ServerMessage,
} from "../../shared/src/protocol.ts";
import { levelStoreFrom } from "./levels.ts";
import { Room } from "./room.ts";

const level: Level = {
  name: "Test",
  width: 8,
  height: 6,
  walls: [],
  spawns: [
    { x: 1, y: 1, direction: "right" },
    { x: 6, y: 4, direction: "left" },
  ],
};

/** Une boîte aux lettres factice : on garde tout ce que la salle envoie. */
function outbox() {
  const received: ServerMessage[] = [];
  return {
    received,
    send: (data: string) => {
      const message = parseServerMessage(data);
      if (message === null)
        throw new Error(`Message serveur invalide : ${data}`);
      received.push(message);
    },
    last: (type: ServerMessage["type"]) =>
      received.filter((m) => m.type === type).at(-1),
  };
}

function room() {
  return new Room("test", levelStoreFrom({ "test.json": level }), {
    random: () => 0.5,
    now: () => 42,
  });
}

describe("Room · présence", () => {
  it("welcomes, presents every one, and removes on departure", () => {
    const r = room();
    const a = outbox();
    const b = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    r.join("Bob", "#00ff00", b);
    expect(a.received[0]).toMatchObject({
      type: "welcome",
      you: idA,
      room: "test",
    });
    expect(b.last("presence")).toMatchObject({
      players: [{ name: "Ada" }, { name: "Bob" }],
    });
    r.leave(idA);
    expect(b.last("presence")).toMatchObject({ players: [{ name: "Bob" }] });
    expect(r.hostId).not.toBe(idA);
  });

  it("distributes chat messages with the author's name", () => {
    const r = room();
    const a = outbox();
    const b = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    r.join("Bob", "#00ff00", b);
    r.handle(idA, { type: "chat", text: "salut" });
    expect(b.last("chat")).toEqual({
      type: "chat",
      line: { from: idA, name: "Ada", text: "salut", at: 42 },
    });
  });

  it("updates ready and cursor in the presence", () => {
    const r = room();
    const a = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    r.handle(idA, { type: "ready", ready: true });
    r.handle(idA, { type: "cursor", x: 0.5, y: 0.5 });
    expect(a.last("presence")).toMatchObject({
      players: [{ ready: true, cursor: { x: 0.5, y: 0.5 } }],
    });
  });
});

describe("Room · partie", () => {
  it("do not start the game if the host is not the one who starts it or if someone is not ready", () => {
    const r = room();
    const a = outbox();
    const b = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    const idB = r.join("Bob", "#00ff00", b);
    r.handle(idB, { type: "start", levelFile: "test.json" });
    expect(b.last("error")).toMatchObject({
      message: expect.stringContaining("hôte"),
    });
    r.handle(idA, { type: "start", levelFile: "test.json" });
    expect(a.last("error")).toMatchObject({
      message: expect.stringContaining("prêt"),
    });
    expect(r.snapshot).toBeNull();
  });

  it("launches the game with the shared engine and distributes the state at each tick", () => {
    const r = room();
    const a = outbox();
    const b = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    const idB = r.join("Bob", "#00ff00", b);
    r.handle(idA, { type: "ready", ready: true });
    r.handle(idB, { type: "ready", ready: true });
    r.handle(idA, { type: "start", levelFile: "test.json" });

    const first = r.snapshot;
    expect(first).not.toBeNull();
    expect(first?.status).toBe("running");
    expect(first?.players.map((p) => p.id)).toEqual([idA, idB]);
    expect(b.last("state")?.type).toBe("state");

    r.handle(idA, { type: "turn", direction: "down" });
    r.tick();
    const next = r.snapshot;
    expect(next?.tick).toBe(1);
    expect(next?.players[0].trail[0]).toEqual({ x: 1, y: 2 }); // Ada a tourné vers le bas
    expect(next?.players[1].trail[0]).toEqual({ x: 5, y: 4 }); // Bob continue tout droit
    expect(a.last("state")).toMatchObject({ state: { tick: 1 } });
  });

  it('terminates the game when everyone is dead and resets "ready" to zero', () => {
    const r = room();
    const a = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    r.handle(idA, { type: "ready", ready: true });
    r.handle(idA, { type: "start", levelFile: "test.json" });
    for (let i = 0; i < 20; i++) r.tick();
    expect(a.last("over")?.type).toBe("over");
    expect(r.snapshot?.status).toBe("over");
    expect(a.last("presence")).toMatchObject({ players: [{ ready: false }] });
  });
});

describe("Room · partie locale", () => {
  const vichy = { lat: 46.1275, lon: 3.4258, accuracy: 500 };
  const vichyGare = { lat: 46.1236, lon: 3.4318, accuracy: 50 };
  const lyon = { lat: 45.764, lon: 4.8357, accuracy: 500 };

  function twoReady() {
    const r = room();
    const a = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    const idB = r.join("Bob", "#00ff00", outbox());
    r.handle(idA, { type: "ready", ready: true });
    r.handle(idB, { type: "ready", ready: true });
    return { r, a, idA, idB };
  }

  it("do not start the game if a player has not shared their position", () => {
    const { r, a, idA } = twoReady();
    r.handle(idA, { type: "position", position: vichy });
    r.handle(idA, { type: "start", levelFile: "test.json", localOnly: true });
    expect(a.last("error")).toMatchObject({
      message: expect.stringContaining("Bob"),
    });
    expect(r.snapshot).toBeNull();
  });

  it("do not start the game if a player is more than 10 km away from the host", () => {
    const { r, a, idA, idB } = twoReady();
    r.handle(idA, { type: "position", position: vichy });
    r.handle(idB, { type: "position", position: lyon });
    r.handle(idA, { type: "start", levelFile: "test.json", localOnly: true });
    expect(a.last("error")).toMatchObject({
      message: expect.stringContaining("10 km"),
    });
    expect(r.snapshot).toBeNull();
  });

  it("launches the game if everyone is close", () => {
    const { r, idA, idB } = twoReady();
    r.handle(idA, { type: "position", position: vichy });
    r.handle(idB, { type: "position", position: vichyGare });
    r.handle(idA, { type: "start", levelFile: "test.json", localOnly: true });
    expect(r.snapshot?.status).toBe("running");
  });
});

describe("Room · server bots", () => {
  const flush = () => new Promise((resolve) => setTimeout(resolve, 0));

  function soloWithBots(count: number) {
    const r = room();
    const a = outbox();
    const idA = r.join("Ada", "#ff0000", a);
    r.handle(idA, { type: "ready", ready: true });
    r.handle(idA, {
      type: "start",
      levelFile: "test.json",
      bots: { count, depth: 2 },
    });
    return { r, a };
  }

  it("adds the bots as players of the game", () => {
    const { r } = soloWithBots(1);
    expect(r.snapshot?.players.map((p) => p.id)).toEqual([
      expect.stringMatching(/^m/),
      "bot1",
    ]);
  });

  it("steers the bots: still alive after 12 ticks on an 8×6 grid, having turned", async () => {
    // Le bot part de (6,4) vers la gauche : sans virage, il heurterait le bord en 7 ticks.
    const { r } = soloWithBots(1);
    const directions = new Set<string>();
    for (let i = 0; i < 12; i++) {
      await flush(); // laisse le cerveau répondre avant le tick
      r.tick();
      const bot = r.snapshot?.players.find((p) => p.id === "bot1");
      if (bot !== undefined) directions.add(bot.direction);
    }
    const bot = r.snapshot?.players.find((p) => p.id === "bot1");
    expect(bot?.alive).toBe(true);
    expect(directions.size).toBeGreaterThan(1);
  });

  it("ignores the answer of a previous game", async () => {
    const slow: { resolve?: (d: Record<string, "up">) => void } = {};
    const r = new Room("test", levelStoreFrom({ "test.json": level }), {
      random: () => 0.5,
      createBrain: () => ({
        choose: () => new Promise((resolve) => (slow.resolve = resolve)),
        terminate: () => {},
      }),
    });
    const idA = r.join("Ada", "#ff0000", outbox());
    r.handle(idA, { type: "ready", ready: true });
    r.handle(idA, { type: "start", levelFile: "test.json", bots: { count: 1, depth: 1 } });
    const first = slow.resolve;
    r.handle(idA, { type: "start", levelFile: "test.json", bots: { count: 1, depth: 1 } });
    first?.({ bot1: "up" }); // réponse de la première partie, arrivée trop tard
    await flush();
    r.tick();
    expect(r.snapshot?.players.find((p) => p.id === "bot1")?.direction).toBe("left");
  });
});
