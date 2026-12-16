import { useState } from "react";
import type { LevelEntry } from "../../../../shared/src/levels.ts";
import {
  formatDistance,
  haversineKm,
  LOCAL_RADIUS_KM,
} from "../../../../shared/src/geo.ts";
import {
  MAX_SERVER_BOT_DEPTH,
  MAX_SERVER_BOTS,
  type Presence,
  type ServerBots,
} from "../../../../shared/src/protocol.ts";

type Props = {
  readonly you: string | null;
  readonly room: string | null;
  readonly players: readonly Presence[];
  readonly levels: readonly LevelEntry[];
  readonly onReady: (ready: boolean) => void;
  readonly onStart: (
    levelFile: string,
    localOnly: boolean,
    bots: ServerBots,
  ) => void;
};

export function OnlineLobby({
  you,
  room,
  players,
  levels,
  onReady,
  onStart,
}: Props) {
  const [levelFile, setLevelFile] = useState("");
  const [localOnly, setLocalOnly] = useState(false);
  const [bots, setBots] = useState<ServerBots>({ count: 0, depth: 2 });
  const me = players.find((p) => p.id === you);
  const host = players[0];
  const iAmHost = host !== undefined && host.id === you;
  const everyoneReady = players.length > 0 && players.every((p) => p.ready);
  const chosen = levelFile !== "" ? levelFile : (levels[0]?.file ?? "");
  const center = host?.position;
  const everyoneNear =
    center !== undefined &&
    players.every(
      (p) =>
        p.position !== undefined &&
        haversineKm(center, p.position) <= LOCAL_RADIUS_KM,
    );

  return (
    <>
      <h2>
        Salle <strong>{room}</strong> · {players.length} joueur(s)
      </h2>
      <ul>
        {players.map((p) => (
          <li key={p.id}>
            <span className="swatch" style={{ background: p.color }} />
            <span>
              {p.name}
              {p.id === host?.id && <span className="muted"> (hôte)</span>}
              {p.id === you && <span className="muted"> (vous)</span>}
              {p.id !== you &&
                me?.position !== undefined &&
                p.position !== undefined && (
                  <span className="muted">
                    {" "}
                    · à {formatDistance(haversineKm(me.position, p.position))}
                  </span>
                )}
            </span>
            {p.id === you ? (
              <button
                type="button"
                onClick={() => onReady(!p.ready)}
                className={p.ready ? "ready" : ""}
              >
                {p.ready ? "Prêt ✓" : "Pas prêt"}
              </button>
            ) : (
              <span className={p.ready ? "ready" : "muted"}>
                {p.ready ? "prêt" : "pas prêt"}
              </span>
            )}
          </li>
        ))}
      </ul>
      <div className="row">
        <label className="row">
          <span className="muted">Niveau</span>
          <select
            value={chosen}
            onChange={(e) => setLevelFile(e.target.value)}
            disabled={!iAmHost}
          >
            {levels.map((entry) => (
              <option key={entry.file} value={entry.file}>
                {entry.name}
              </option>
            ))}
          </select>
        </label>
        <label className="row">
          <input
            type="checkbox"
            checked={localOnly}
            onChange={(e) => setLocalOnly(e.target.checked)}
            disabled={!iAmHost}
          />
          <span className="muted">
            Joueurs à moins de {LOCAL_RADIUS_KM} km de l'hôte
          </span>
        </label>
        <label className="row">
          <span className="muted">Bots serveur</span>
          <select
            value={bots.count}
            onChange={(e) => setBots({ ...bots, count: Number(e.target.value) })}
            disabled={!iAmHost}
          >
            {Array.from({ length: MAX_SERVER_BOTS + 1 }, (_, n) => (
              <option key={n} value={n}>
                {n}
              </option>
            ))}
          </select>
        </label>
        {bots.count > 0 && (
          <label className="row">
            <span className="muted">Profondeur</span>
            <input
              type="range"
              min={1}
              max={MAX_SERVER_BOT_DEPTH}
              value={bots.depth}
              onChange={(e) => setBots({ ...bots, depth: Number(e.target.value) })}
              disabled={!iAmHost}
            />
            <span>{bots.depth}</span>
          </label>
        )}
        {iAmHost ? (
          <button
            className="primary"
            onClick={() => onStart(chosen, localOnly, bots)}
            disabled={
              !everyoneReady || chosen === "" || (localOnly && !everyoneNear)
            }
          >
            Lancer la partie
          </button>
        ) : (
          <span className="muted">
            {host?.name ?? "L'hôte"} lancera la partie
          </span>
        )}
        {!everyoneReady && me !== undefined && (
          <span className="muted">Tout le monde doit être prêt</span>
        )}
        {localOnly && !everyoneNear && (
          <span className="muted">
            Tout le monde doit partager sa position, à moins de{" "}
            {LOCAL_RADIUS_KM} km de l'hôte
          </span>
        )}
      </div>
    </>
  );
}
