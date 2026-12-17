// Rendu de l'état sur un canvas. Le renderer lit l'état, il ne le modifie jamais.

import {
  isGhostSegment,
  isSolidSegment,
  mirroredTrail,
} from "./engine/rules.ts";
import {
  FOOD_LIGHT,
  SNAKE_LIGHT,
  type GameState,
  type Point,
} from "./engine/types.ts";

export const DEFAULT_FOOD_COLOR = "#ffd166";

const GHOST_ALPHA = 0.35;

const FLAG_COLOR = "#e63946";

const COLORS = {
  background: "#141a2a",
  grid: "#1b2236",
  wall: "#3b4664",
  lockRing: "#262e44",
  crack: "#151b2b",
  key: "#ffd166",
  hole: "#222b42",
  holeBorder: "#3a4560",
};

type Palette = {
  readonly background: string;
  readonly grid: string;
  readonly wall: string;
};

/** Mode darkness : le sol, la grille et les murs, plongés dans le noir. */
const DARK_COLORS: Palette = {
  background: "#05070c",
  grid: "#080b12",
  wall: "#11141d",
};

export function grayscale(color: string): string {
  const match = /^#?([0-9a-f]{6})$/i.exec(color);
  if (!match) return "#888888";
  const n = parseInt(match[1], 16);
  const luminance = Math.round(
    0.299 * (n >> 16) + 0.587 * ((n >> 8) & 0xff) + 0.114 * (n & 0xff),
  );
  const hex = luminance.toString(16).padStart(2, "0");
  return `#${hex}${hex}${hex}`;
}

export function createRenderer(
  canvas: HTMLCanvasElement,
  state: GameState,
  getFoodColor: () => string = () => DEFAULT_FOOD_COLOR,
) {
  const context = canvas.getContext("2d");
  if (context === null) throw new Error("Canvas 2D indisponible");
  const cell = Math.floor(
    Math.min(
      canvas.width / state.level.width,
      canvas.height / state.level.height,
    ),
  );

  let camera = { x: 0, y: 0 };
  let tiled = false;
  let worldWidth = 0;
  let worldHeight = 0;

  const screenPositions = (p: Point): { x: number; y: number }[] => {
    const x0 = p.x * cell + camera.x;
    const y0 = p.y * cell + camera.y;
    if (!tiled) return [{ x: x0, y: y0 }];
    const first = (start: number, size: number) =>
      (((start + cell) % size) + size) % size - cell;
    const along = (start: number, size: number, max: number) => {
      const positions: number[] = [];
      for (let v = first(start, size); v < max; v += size) positions.push(v);
      return positions;
    };
    return along(x0, worldWidth, canvas.width).flatMap((x) =>
      along(y0, worldHeight, canvas.height).map((y) => ({ x, y })),
    );
  };

  const rect = (p: Point, color: string, inset = 1): void => {
    context.fillStyle = color;
    screenPositions(p).forEach(({ x, y }) =>
      context.fillRect(x + inset, y + inset, cell - 2 * inset, cell - 2 * inset),
    );
  };

  return function draw(state: GameState): void {
    const { level } = state;
    const focus = state.players[0]?.trail[0];
    tiled = state.mode === "scrolling" && focus !== undefined;
    worldWidth = level.width * cell;
    worldHeight = level.height * cell;
    camera =
      tiled && focus
        ? {
            x: Math.round(canvas.width / 2 - (focus.x + 0.5) * cell),
            y: Math.round(canvas.height / 2 - (focus.y + 0.5) * cell),
          }
        : { x: 0, y: 0 };

    const drawMap = (palette: Palette): void => {
      context.fillStyle = palette.background;
      context.fillRect(0, 0, canvas.width, canvas.height);

      context.strokeStyle = palette.grid;
      context.lineWidth = 1;
      const gridWidth = tiled ? canvas.width : worldWidth;
      const gridHeight = tiled ? canvas.height : worldHeight;
      const gridStart = (offset: number) =>
        tiled ? ((offset % cell) + cell) % cell : offset;
      for (let x = gridStart(camera.x); x <= gridWidth; x += cell) {
        context.beginPath();
        context.moveTo(x + 0.5, 0);
        context.lineTo(x + 0.5, gridHeight);
        context.stroke();
      }
      for (let y = gridStart(camera.y); y <= gridHeight; y += cell) {
        context.beginPath();
        context.moveTo(0, y + 0.5);
        context.lineTo(gridWidth, y + 0.5);
        context.stroke();
      }

      [...level.walls, ...state.bricks].forEach((w) => rect(w, palette.wall, 0));
    };

    const drawEntities = (): void => {

      const inStatue = (p: Point) =>
        state.statues.some((statue) =>
          statue.cells.some((c) => c.x === p.x && c.y === p.y),
        );
      state.statues.forEach((statue) => {
        statue.cells.forEach((c) => {
          rect(c, COLORS.wall, 0);
          if (statue.remaining !== 1) return;
          context.strokeStyle = COLORS.crack;
          context.lineWidth = Math.max(1.5, cell * 0.08);
          screenPositions(c).forEach(({ x, y }) => {
            context.beginPath();
            context.moveTo(x + cell * 0.2, y + cell * 0.1);
            context.lineTo(x + cell * 0.45, y + cell * 0.45);
            context.lineTo(x + cell * 0.3, y + cell * 0.65);
            context.lineTo(x + cell * 0.55, y + cell * 0.9);
            context.moveTo(x + cell * 0.45, y + cell * 0.45);
            context.lineTo(x + cell * 0.85, y + cell * 0.35);
            context.stroke();
          });
        });
      });

      const ring = (p: Point, color: string, radius: number): void => {
        context.strokeStyle = color;
        context.lineWidth = Math.max(2, cell * 0.12);
        screenPositions(p).forEach(({ x, y }) => {
          context.beginPath();
          context.arc(x + cell / 2, y + cell / 2, cell * radius, 0, Math.PI * 2);
          context.stroke();
        });
      };
      state.locks.forEach((lock) => {
        rect(lock, COLORS.wall, 0);
        ring(lock, COLORS.lockRing, 0.28);
      });
      state.keys.forEach((key) => ring(key, COLORS.key, 0.28));

      state.holes.forEach((hole) => {
        rect(hole, COLORS.hole, 0);
        context.strokeStyle = COLORS.holeBorder;
        context.lineWidth = Math.max(2, cell * 0.1);
        const inset = cell * 0.22;
        screenPositions(hole).forEach(({ x, y }) =>
          context.strokeRect(x + inset, y + inset, cell - 2 * inset, cell - 2 * inset),
        );
      });
      state.boxes.forEach((box) => rect(box, getFoodColor(), 1));

      state.flags.forEach((flag) => {
        screenPositions(flag).forEach(({ x, y }) => {
          const left = x - cell;
          const top = y - cell;
          if (flag.ticks !== undefined) {
            context.globalAlpha = 0.18;
            context.fillStyle = FLAG_COLOR;
            context.fillRect(left, top, cell * 3, cell * 3);
            context.globalAlpha = 1;
          }
          context.strokeStyle = FLAG_COLOR;
          context.lineWidth = 2;
          context.setLineDash([cell * 0.2, cell * 0.15]);
          context.strokeRect(left + 1, top + 1, cell * 3 - 2, cell * 3 - 2);
          context.setLineDash([]);

          const size = cell * 0.9;
          const scale = size / 256;
          context.save();
          context.translate(x + (cell - size) / 2, y + (cell - size) / 2);
          context.scale(scale, scale);
          context.fillStyle = FLAG_COLOR;
          // Tracé de l'icône PiFlagPennantFill (react-icons/pi), viewBox 0 0 256 256.
          context.fill(new Path2D(
            "M248,104a8,8,0,0,1-5.37,7.56L64,173.69V216a8,8,0,0,1-16,0V40a8,8,0,0,1,10.63-7.56l184,64A8,8,0,0,1,248,104Z",
          ));
          context.restore();
        });
      });

      const poisonColor = grayscale(getFoodColor());
      const food = (points: readonly Point[], color: string): void => {
        context.fillStyle = color;
        points.forEach((t) => {
          screenPositions(t).forEach(({ x, y }) => {
            context.beginPath();
            context.arc(x + cell / 2, y + cell / 2, cell * 0.3, 0, Math.PI * 2);
            context.fill();
          });
        });
      };
      if (state.mode === "ghost") {
        food(state.targets.slice(0, 1), getFoodColor());
        context.globalAlpha = GHOST_ALPHA;
        food(state.targets.slice(1), getFoodColor());
        context.globalAlpha = 1;
      } else {
        food(state.targets, getFoodColor());
      }
      food(state.poisons, poisonColor);

      state.players.forEach((player) => {
        const alpha = player.alive ? 1 : 0.35;
        const color = player.poisoned ? poisonColor : player.color;
        const portalTrail = player.portalTrail;
        if (portalTrail?.length) {
          portalTrail.forEach((p, index) => {
            context.globalAlpha = alpha;
            rect(p, color, index === 0 ? 1 : 3);
          });
        }
        context.globalAlpha = alpha;
        player.trail.forEach((p, i) => {
          if (!isSolidSegment(state.mode, player, i)) return;
          if (inStatue(p)) return;
          context.globalAlpha = isGhostSegment(player, i)
            ? alpha * GHOST_ALPHA
            : alpha;
          rect(p, color, i === 0 ? 1 : 3);
        });
        context.globalAlpha = alpha;
        mirroredTrail(state, player).forEach((p, i) =>
          rect(p, color, i === 0 ? 1 : 3),
        );
        context.globalAlpha = 1;
      });
    };

    if (state.mode !== "darkness") {
      drawMap(COLORS);
      drawEntities();
      return;
    }

    // Mode darkness : la map est dessinée dans le noir, puis la scène normale
    // n'est visible que dans les cercles de lumière (serpents et nourritures).
    drawMap(DARK_COLORS);
    context.save();
    context.beginPath();
    const light = (p: Point, radius: number): void => {
      if (radius <= 0) return;
      screenPositions(p).forEach(({ x, y }) => {
        const cx = x + cell / 2;
        const cy = y + cell / 2;
        context.moveTo(cx + radius * cell, cy);
        context.arc(cx, cy, radius * cell, 0, Math.PI * 2);
      });
    };
    state.players.forEach((player) => {
      if (player.trail[0]) light(player.trail[0], SNAKE_LIGHT + (player.light ?? 0));
    });
    state.targets.forEach((target, i) =>
      light(target, state.foodLights[i] ?? FOOD_LIGHT),
    );
    context.clip();
    drawMap(COLORS);
    drawEntities();
    context.restore();
  };
}
