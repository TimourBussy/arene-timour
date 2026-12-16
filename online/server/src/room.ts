// Une salle : des membres, un chat, une présence, et une partie dont le serveur fait autorité.
// La partie est le moteur de la S1, exécuté ici à tick fixe : createState + step, rien d'autre.

import {
  createState,
  step,
  withTargets,
} from "../../shared/src/engine/rules.ts";
import type {
  Direction,
  GameState,
  PlayerSetup,
} from "../../shared/src/engine/types.ts";
import type {
  ClientMessage,
  GeoPosition,
  Presence,
  ServerMessage,
} from "../../shared/src/protocol.ts";
import { haversineKm, LOCAL_RADIUS_KM } from "../../shared/src/geo.ts";
import { botViews, toBoard } from "../../shared/src/engine/bots.ts";
import { inlineBrain, type BotBrain } from "./bots.ts";
import type { LevelStore } from "./levels.ts";

const BOT_COLORS = ["#9aa3b8", "#7c86a3", "#5f6a8a", "#8fa0c8", "#b3bdd6", "#6b7aa8"];

/** Ce qu'une salle a besoin de savoir d'une connexion : lui envoyer du texte. */
export type Outbox = { readonly send: (data: string) => void };

type Member = {
  readonly id: string;
  readonly name: string;
  readonly color: string;
  readonly outbox: Outbox;
  ready: boolean;
  cursor?: { readonly x: number; readonly y: number };
  position?: GeoPosition;
};

export type RoomOptions = {
  readonly tickMs?: number;
  readonly random?: () => number;
  readonly now?: () => number;
  /** Fabrique le cerveau des bots, à la première partie qui en a. Par défaut : dans ce thread. */
  readonly createBrain?: () => BotBrain;
};

let nextMemberId = 1;

export class Room {
  readonly code: string;
  private readonly levels: LevelStore;
  private readonly tickMs: number;
  private readonly random: () => number;
  private readonly now: () => number;
  private readonly members = new Map<string, Member>();
  private state: GameState | null = null;
  private inputs: Record<string, Direction> = {};
  private timer: ReturnType<typeof setInterval> | null = null;
  private readonly createBrain: () => BotBrain;
  private brain: BotBrain | null = null;
  private botIds: string[] = [];
  private botDepth = 2;
  /** Numéro de partie : une réponse de bots d'une partie précédente est ignorée. */
  private game = 0;
  /** Un calcul de bots est en cours : on n'en empile pas un second (sinon le retard grandit sans fin). */
  private thinking = false;

  constructor(code: string, levels: LevelStore, options: RoomOptions = {}) {
    this.code = code;
    this.levels = levels;
    this.tickMs = options.tickMs ?? 120;
    this.random = options.random ?? Math.random;
    this.now = options.now ?? Date.now;
    this.createBrain = options.createBrain ?? inlineBrain;
  }

  get size(): number {
    return this.members.size;
  }

  get snapshot(): GameState | null {
    return this.state;
  }

  /** Le premier membre entré est l'hôte : lui seul lance la partie. */
  get hostId(): string | undefined {
    return this.members.keys().next().value;
  }

  join(name: string, color: string, outbox: Outbox): string {
    const id = `m${nextMemberId++}`;
    this.members.set(id, { id, name, color, outbox, ready: false });
    this.sendTo(id, {
      type: "welcome",
      you: id,
      room: this.code,
      levels: this.levels.list(),
    });
    this.broadcastPresence();
    if (this.state !== null)
      this.sendTo(id, { type: "state", state: this.state });
    return id;
  }

  leave(id: string): void {
    if (!this.members.delete(id)) return;
    this.broadcastPresence();
    if (this.members.size === 0) {
      this.stopGame();
      this.brain?.terminate();
      this.brain = null;
    }
  }

  /** Point d'entrée de tout message client déjà validé par parseClientMessage. */
  handle(id: string, message: ClientMessage): void {
    const member = this.members.get(id);
    if (member === undefined) return;

    switch (message.type) {
      case "join":
        return; // déjà traité par le serveur avant d'arriver ici
      case "chat":
        return this.broadcast({
          type: "chat",
          line: {
            from: id,
            name: member.name,
            text: message.text,
            at: this.now(),
          },
        });
      case "ready":
        member.ready = message.ready;
        return this.broadcastPresence();
      case "cursor":
        member.cursor = { x: message.x, y: message.y };
        return this.broadcastPresence();
      case "start":
        if (id !== this.hostId)
          return this.sendTo(id, {
            type: "error",
            message: "Seul l'hôte peut lancer la partie",
          });
        if (![...this.members.values()].every((m) => m.ready)) {
          return this.sendTo(id, {
            type: "error",
            message: "Tout le monde doit être prêt",
          });
        }
        if (message.localOnly === true) {
          const far = this.farFromHost();
          if (far !== null)
            return this.sendTo(id, { type: "error", message: far });
        }
        return this.startGame(message.levelFile, message.bots?.count ?? 0, message.bots?.depth ?? 2);
      case "turn":
        this.inputs[id] = message.direction;
        return;
      case "position":
        member.position = message.position;
        return this.broadcastPresence();
    }
  }

  private farFromHost(): string | null {
    const host =
      this.hostId === undefined ? undefined : this.members.get(this.hostId);
    if (host?.position === undefined)
      return "Partie locale : l'hôte doit partager sa position";
    for (const member of this.members.values()) {
      if (member.position === undefined)
        return `Partie locale : ${member.name} n'a pas partagé sa position`;
      if (haversineKm(host.position, member.position) > LOCAL_RADIUS_KM) {
        return `Partie locale : ${member.name} est à plus de ${LOCAL_RADIUS_KM} km`;
      }
    }
    return null;
  }

  private startGame(levelFile: string, botCount: number, botDepth: number): void {
    const level = this.levels.get(levelFile);
    if (level === undefined)
      return this.broadcast({
        type: "error",
        message: `Niveau inconnu : ${levelFile}`,
      });
    this.stopGame();

    const bots: PlayerSetup[] = Array.from({ length: botCount }, (_, i) => ({
      id: `bot${i + 1}`,
      name: `Bot ${i + 1}`,
      color: BOT_COLORS[i % BOT_COLORS.length],
    }));
    const setups: PlayerSetup[] = [
      ...[...this.members.values()].map(({ id, name, color }) => ({ id, name, color })),
      ...bots,
    ];
    this.botIds = bots.map((b) => b.id);
    this.botDepth = botDepth;
    this.game += 1;
    this.thinking = false;
    this.state = withTargets(
      { ...createState(level, setups), status: "running" },
      this.random,
    );
    this.inputs = {};
    this.broadcast({ type: "state", state: this.state });
    this.askBots();
    this.timer = setInterval(() => this.tick(), this.tickMs);
  }

  /** Demande au cerveau les directions des bots pour le prochain tick, sans bloquer la salle. */
  private askBots(): void {
    const state = this.state;
    if (state === null || state.status !== "running" || this.botIds.length === 0 || this.thinking) return;
    this.brain ??= this.createBrain();
    const game = this.game;
    this.thinking = true;
    this.brain
      .choose({ board: toBoard(state), bots: botViews(state, this.botIds), targets: state.targets, depth: this.botDepth })
      .then((directions) => {
        if (game === this.game) Object.assign(this.inputs, directions);
      })
      .catch((error: unknown) => {
        console.error(`[${this.code}] bots :`, error);
        this.brain?.terminate();
        this.brain = null; // un nouveau cerveau sera créé au prochain tick
      })
      .finally(() => {
        if (game === this.game) this.thinking = false;
      });
  }

  /** Un tick serveur : mêmes règles que le client solo, mais c'est ici que l'état fait foi. */
  tick(): void {
    if (this.state === null || this.state.status !== "running") return;
    this.state = step(this.state, this.inputs, this.random);
    this.inputs = {};
    this.broadcast({ type: "state", state: this.state });
    this.askBots();
    if (this.state.status === "over") {
      this.broadcast({ type: "over", state: this.state });
      this.stopGame();
      for (const member of this.members.values()) member.ready = false;
      this.broadcastPresence();
    }
  }

  private stopGame(): void {
    if (this.timer !== null) clearInterval(this.timer);
    this.timer = null;
  }

  private presence(): Presence[] {
    return [...this.members.values()].map(
      ({ id, name, color, ready, cursor, position }) => ({
        id,
        name,
        color,
        ready,
        cursor,
        position,
      }),
    );
  }

  private broadcastPresence(): void {
    this.broadcast({ type: "presence", players: this.presence() });
  }

  private broadcast(message: ServerMessage): void {
    const data = JSON.stringify(message);
    for (const member of this.members.values()) member.outbox.send(data);
  }

  private sendTo(id: string, message: ServerMessage): void {
    this.members.get(id)?.outbox.send(JSON.stringify(message));
  }
}
