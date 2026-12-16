// ACTIVITÉ S6 (45 min, partie 2) : le moteur dans React.
//
// Le canvas est un élément DOM que React ne redessine pas : c'est le renderer qui le fait à chaque tick.
// React se charge du HUD (les <score-board>) et du cycle de vie : créer la partie quand le composant
// est monté, l'arrêter quand il est démonté.
//
// À faire, dans un useEffect dépendant de [level, players] :
//   1. Récupérer le canvas via canvasRef.current (peut être null : sortir si c'est le cas).
//   2. Créer `new Game(level, players)`, un renderer avec createRenderer(canvas, game.snapshot),
//      dessiner une première fois.
//   3. S'abonner : 'tick' → draw ; 'score' → mettre à jour `scores` (setScores avec une copie :
//      { ...s, [playerId]: score }) ; 'over' → handleOver.
//   4. Brancher le clavier : ARROWS sur le premier joueur, WASD sur le second s'il existe
//      (bindKeyboard renvoie la fonction qui débranche).
//   5. game.start().
//   6. Renvoyer la fonction de nettoyage : game.stop() et TOUTES les fonctions de désabonnement.
//      (StrictMode monte, démonte et remonte le composant en développement : si le nettoyage est
//      incomplet, vous entendrez deux parties tourner en même temps.)
//
// Pourquoi handleOver et pas onOver directement dans l'effet ? Parce que onOver change à chaque
// rendu du parent : l'effet redémarrerait la partie. useEffectEvent donne une fonction stable qui
// voit toujours la dernière version de onOver.

import { useEffect, useEffectEvent, useRef, useState } from "react";
import type {
  GameMode,
  GameState,
  Level,
  PlayerSetup,
} from "../engine/types.ts";
import { Game } from "../engine/game.ts";
import { createRenderer, DEFAULT_FOOD_COLOR } from "../renderer.ts";
import { ARROWS, bindKeyboard, WASD } from "../input.ts";
import { FaGear, FaPause, FaPlay } from "react-icons/fa6";
import { SettingsModal } from "./SettingsModal.tsx";

const DEFAULT_GAME_MODE: GameMode = "default";

type Props = {
  readonly level: Level;
  readonly players: readonly PlayerSetup[];
  readonly initialMode: GameMode;
  readonly initialFoodColor: string;
  readonly onApplySettings: (settings: {
    readonly mode: GameMode;
    readonly foodColor: string;
  }) => void;
  readonly onOver: (final: GameState) => void;
};

export function GameScene({
  level,
  players,
  initialMode,
  initialFoodColor,
  onApplySettings,
  onOver,
}: Props) {
  const canvasRef = useRef<HTMLCanvasElement>(null);
  const gameRef = useRef<Game | null>(null);
  const drawRef = useRef<((state: GameState) => void) | null>(null);
  const foodColorRef = useRef(initialFoodColor);
  const modeRef = useRef<GameMode>(initialMode);
  const pausedRef = useRef(false);
  const [paused, setPaused] = useState(false);
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [foodColor, setFoodColor] = useState(initialFoodColor);
  const [mode, setMode] = useState<GameMode>(initialMode);
  const [draftFoodColor, setDraftFoodColor] = useState(initialFoodColor);
  const [draftMode, setDraftMode] = useState<GameMode>(initialMode);
  const [scores, setScores] = useState<Readonly<Record<string, number>>>({});
  const handleOver = useEffectEvent((final: GameState) => onOver(final));

  useEffect(() => {
    const canvas = canvasRef.current;
    if (!canvas) return;

    const game = new Game(level, players, { mode: modeRef.current });
    gameRef.current = game;
    pausedRef.current = false;
    setPaused(false);
    const draw = createRenderer(
      canvas,
      game.snapshot,
      () => foodColorRef.current,
    );
    drawRef.current = draw;
    setScores({});

    const unsubscribeTick = game.events.on("tick", draw);
    const unsubscribeScore = game.events.on("score", ({ playerId, score }) =>
      setScores((currentScores) => ({ ...currentScores, [playerId]: score })),
    );
    const unsubscribeOver = game.events.on("over", handleOver);
    const unbindKeyboard = [
      players[0] && bindKeyboard(game, players[0].id, ARROWS),
      players[1] && bindKeyboard(game, players[1].id, WASD),
    ].filter((unbind): unbind is () => void => unbind !== undefined);

    game.start();
    draw(game.snapshot);

    return () => {
      game.stop();
      if (gameRef.current === game) gameRef.current = null;
      if (drawRef.current === draw) drawRef.current = null;
      unsubscribeTick();
      unsubscribeScore();
      unsubscribeOver();
      unbindKeyboard.forEach((unbind) => unbind());
    };
  }, [level, players]);

  const togglePause = () => {
    const game = gameRef.current;
    if (!game) return;

    const nextPaused = !pausedRef.current;
    pausedRef.current = nextPaused;
    setPaused(nextPaused);
    if (nextPaused) game.pause();
    else game.resume();
  };

  const openSettings = () => {
    if (!pausedRef.current) togglePause();
    setDraftFoodColor(foodColor);
    setDraftMode(mode);
    setSettingsOpen(true);
  };

  const resumeFromSettings = () => {
    setSettingsOpen(false);
    if (pausedRef.current) togglePause();
  };

  const startNewGame = () => {
    const game = gameRef.current;
    if (!game) return;

    foodColorRef.current = draftFoodColor;
    modeRef.current = draftMode;
    setFoodColor(draftFoodColor);
    setMode(draftMode);
    onApplySettings({ mode: draftMode, foodColor: draftFoodColor });
    game.setMode(draftMode);
    game.start();
    pausedRef.current = false;
    setPaused(false);
    setSettingsOpen(false);
    setScores({});
    drawRef.current?.(game.snapshot);
  };

  const changeFoodColor = (color: string) => {
    setDraftFoodColor(color);
    foodColorRef.current = color;
    setFoodColor(color);
    onApplySettings({ mode, foodColor: color });
    const game = gameRef.current;
    if (game) drawRef.current?.(game.snapshot);
  };

  const randomizeSettings = () => {
    const color = `#${Math.floor(Math.random() * 0x1000000)
      .toString(16)
      .padStart(6, "0")}`;
    const modes: readonly GameMode[] = ["default", "bricks", "portals"];
    changeFoodColor(color);
    setDraftMode(modes[Math.floor(Math.random() * modes.length)]);
  };

  const resetSettings = () => {
    changeFoodColor(DEFAULT_FOOD_COLOR);
    setDraftMode(DEFAULT_GAME_MODE);
  };

  return (
    <section className="panel">
      <div className="row">
        {players.map((p) => (
          <score-board
            key={p.id}
            value={scores[p.id] ?? 0}
            label={p.name}
            style={{ color: p.color }}
          />
        ))}
        <button
          type="button"
          onClick={togglePause}
          aria-label={paused ? "Reprendre la partie" : "Mettre en pause"}
          aria-pressed={paused}
        >
          {paused ? (
            <FaPlay aria-hidden="true" />
          ) : (
            <FaPause aria-hidden="true" />
          )}
        </button>
        <button
          type="button"
          onClick={openSettings}
          aria-label="Paramètres de la partie"
          aria-haspopup="dialog"
          aria-expanded={settingsOpen}
        >
          <FaGear aria-hidden="true" />
        </button>
        <span className="muted" style={{ marginLeft: "auto" }}>
          Niveau « {level.name} », {players.length} joueur(s)
        </span>
      </div>
      <canvas ref={canvasRef} width={600} height={440} />
      {settingsOpen && (
        <SettingsModal
          foodColor={draftFoodColor}
          mode={draftMode}
          onFoodColorChange={changeFoodColor}
          onModeChange={setDraftMode}
          onRandomize={randomizeSettings}
          onReset={resetSettings}
          onResume={resumeFromSettings}
          onNewGame={startNewGame}
        />
      )}
    </section>
  );
}
