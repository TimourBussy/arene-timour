// ACTIVITÉ S5 (60 min) : le lobby.
//
// Contrat (ne pas le changer, LobbyScreen s'en sert) :
//   - `players`       la liste courante, en lecture seule
//   - `onAdd`         appelé avec (pseudo, couleur) quand le formulaire est soumis
//   - `onRemove`      appelé avec l'id du joueur à retirer
//   - `onToggleReady` appelé avec l'id du joueur qui change d'état
//
// L'état des joueurs ne vit PAS ici : il est dans la session (state/session.ts).
// Le lobby ne possède que l'état de son formulaire (pseudo et couleur en cours de saisie).
//
// À faire :
//   1. Afficher la liste des joueurs : une <ul>, un <li> par joueur avec sa couleur (span.swatch),
//      son nom, un bouton « Prêt ✓ » / « Pas prêt » qui appelle onToggleReady, un bouton « × »
//      (aria-label="Retirer <nom>") qui appelle onRemove. Ne pas oublier `key`.
//   2. Un formulaire contrôlé : un <input> pseudo (value + onChange sur un useState), un
//      <input type="color">, un bouton « Ajouter » de type submit. Sur onSubmit : preventDefault,
//      ignorer un pseudo vide (trim), appeler onAdd, vider le champ.
//   3. Quand la liste atteint MAX_PLAYERS : désactiver le champ et le bouton, afficher
//      « 2 joueurs maximum (flèches et ZQSD) ».
//
// Rappel : jamais players.push(...) : la liste est readonly, et de toute façon c'est le parent qui la modifie.

import { useState } from "react";
import type { PlayerDraft } from "../state/session.ts";

const MAX_PLAYERS = 2;

type Props = {
  readonly players: readonly PlayerDraft[];
  readonly onAdd: (name: string, color: string) => void;
  readonly onRename: (id: string, name: string) => void;
  readonly onRemove: (id: string) => void;
  readonly onToggleReady: (id: string) => void;
};

export function Lobby({
  players,
  onAdd,
  onRename,
  onRemove,
  onToggleReady,
}: Props) {
  const [name, setName] = useState("");
  const [color, setColor] = useState("#000000");
  const [editingPlayerId, setEditingPlayerId] = useState<string | null>(null);
  const [editingName, setEditingName] = useState("");

  const commitRename = (id: string) => {
    const trimmedName = editingName.trim();
    if (trimmedName) onRename(id, trimmedName);
    setEditingPlayerId(null);
  };

  return (
    <section className="panel">
      <h2>Joueurs</h2>
      <ul>
        {players.map((player) => (
          <li key={player.id}>
            <span
              className="swatch"
              style={{ backgroundColor: player.color }}
            />
            {editingPlayerId === player.id ? (
              <input
                type="text"
                aria-label={`Renommer ${player.name}`}
                value={editingName}
                autoFocus
                onChange={(e) => setEditingName(e.target.value)}
                onBlur={() => commitRename(player.id)}
                onKeyDown={(e) => {
                  if (e.key === "Enter") {
                    e.preventDefault();
                    e.currentTarget.blur();
                  } else if (e.key === "Escape") {
                    e.preventDefault();
                    setEditingPlayerId(null);
                  }
                }}
              />
            ) : (
              <span
                title="Double-cliquez pour renommer"
                onDoubleClick={() => {
                  setEditingPlayerId(player.id);
                  setEditingName(player.name);
                }}
              >
                {player.name}
              </span>
            )}
            <button onClick={() => onToggleReady(player.id)}>
              {player.ready ? "Prêt ✓" : "Pas prêt"}
            </button>
            <button
              aria-label={`Retirer ${player.name}`}
              onClick={() => onRemove(player.id)}
            >
              ×
            </button>
          </li>
        ))}
      </ul>

      <form
        onSubmit={(e) => {
          e.preventDefault();
          const trimmedName = name.trim();
          if (!trimmedName) return;
          onAdd(trimmedName, color);
          setName("");
        }}
      >
        <input
          type="text"
          value={name}
          id="name"
          autoComplete="on"
          onChange={(e) => setName(e.target.value)}
          disabled={players.length >= MAX_PLAYERS}
        />
        <input
          type="color"
          value={color}
          id="color"
          onChange={(e) => setColor(e.target.value)}
          onKeyDown={(e) => {
            if (e.key === "Enter") {
              e.preventDefault();
              e.currentTarget.form?.requestSubmit();
            }
          }}
          disabled={players.length >= MAX_PLAYERS}
        />
        <button type="submit" disabled={players.length >= MAX_PLAYERS}>
          Ajouter
        </button>
      </form>

      {players.length >= MAX_PLAYERS && (
        <p>{MAX_PLAYERS} joueurs maximum (flèches et ZQSD)</p>
      )}
    </section>
  );
}
