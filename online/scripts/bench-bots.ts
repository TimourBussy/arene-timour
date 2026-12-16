import { readFileSync } from "node:fs";
import {
  botViews,
  chooseAll,
  chooseAllOnBoard,
  toBoard,
} from "../shared/src/engine/bots.ts";
import { createState, step, withTargets } from "../shared/src/engine/rules.ts";
import type { GameState, Level } from "../shared/src/engine/types.ts";

const level: Level = JSON.parse(
  readFileSync(new URL("../shared/levels/arena.json", import.meta.url), "utf8"),
);

function lcg(seed: number): () => number {
  let s = seed;
  return () => (s = (s * 1664525 + 1013904223) % 2 ** 32) / 2 ** 32;
}

function midGameStates(count: number): GameState[] {
  const ids = Array.from({ length: count }, (_, i) => `bot${i + 1}`);
  const random = lcg(count);
  let state = withTargets(
    {
      ...createState(
        level,
        ids.map((id) => ({ id, name: id, color: "#888" })),
      ),
      status: "running",
    },
    random,
  );
  const states: GameState[] = [];
  for (let t = 0; t < 60 && state.status === "running"; t++) {
    if (t >= 20) states.push(state);
    state = step(
      state,
      chooseAllOnBoard(toBoard(state), botViews(state, ids), state.targets, 2),
      random,
    );
  }
  return states.slice(0, 7);
}

function median(run: () => void, samples: number): number {
  const times: number[] = [];
  for (let i = 0; i < samples; i++) {
    const t0 = performance.now();
    run();
    times.push(performance.now() - t0);
  }
  return times.sort((a, b) => a - b)[Math.floor(times.length / 2)];
}

const fmt = (ms: number | undefined): string =>
  ms === undefined ? "—" : ms < 10 ? ms.toFixed(2) : ms.toFixed(0);

console.log(
  `Node ${process.version} · ${level.name} ${level.width}×${level.height}\n`,
);
console.log(
  "| bots | profondeur | état (ms) | grille (ms) | clone état (ms) |",
);
console.log("|---:|---:|---:|---:|---:|");
for (const n of [1, 2, 4]) {
  const states = midGameStates(n);
  const ids = states[0].players.map((p) => p.id);
  let stateTooSlow = false;
  for (const depth of [1, 2, 3, 4, 5, 6, 7]) {
    let i = 0;
    const next = () => states[i++ % states.length];
    const byState = stateTooSlow
      ? undefined
      : median(() => chooseAll(next(), ids, depth), depth >= 5 ? 3 : 7);
    if (byState !== undefined && byState > 1500) stateTooSlow = true;
    const byBoard = median(() => {
      const s = next();
      chooseAllOnBoard(toBoard(s), botViews(s, ids), s.targets, depth);
    }, 7);
    const clone = median(() => structuredClone(next()), 50);
    console.log(
      `| ${n} | ${depth} | ${fmt(byState)} | ${fmt(byBoard)} | ${fmt(clone)} |`,
    );
  }
}
