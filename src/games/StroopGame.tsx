import { useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { useSerein } from "../context/SereinContext";
import { getGameById } from "../data/catalog";
import {
  generateStroopTrials,
  getColorLabel,
  STROOP_COLORS,
  type StroopColorId,
  type StroopTrial,
} from "../lib/games/stroop";
import type { SessionCompletionPayload } from "../types/domain";

const TOTAL_TRIALS = 10;

export function StroopGame() {
  const game = getGameById("stroop")!;
  const { state } = useSerein();
  const [trials, setTrials] = useState<StroopTrial[]>([]);
  const [idx, setIdx] = useState(0);
  const [correct, setCorrect] = useState(0);
  const [lastHint, setLastHint] = useState<string | null>(null);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const actionLockRef = useRef(false);

  function startSession() {
    startedAtRef.current = Date.now();
    actionLockRef.current = false;
    setTrials(generateStroopTrials(TOTAL_TRIALS, 4));
    setIdx(0);
    setCorrect(0);
    setLastHint(null);
    setCompletion(null);
  }

  function handleAnswer(chosenId: StroopColorId) {
    if (actionLockRef.current || trials.length === 0) return;
    const trial = trials[idx];
    if (!trial) return;

    actionLockRef.current = true;
    const isHit = chosenId === trial.correctColorId;
    const nextCorrect = isHit ? correct + 1 : correct;
    if (isHit) setCorrect(nextCorrect);

    setLastHint(
      isHit
        ? "Точно."
        : `В этом шаге нужно было выбрать «${getColorLabel(trial.correctColorId)}».`,
    );

    if (idx + 1 >= trials.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const accuracy = Math.round((nextCorrect / trials.length) * 100);
      setCompletion({
        gameId: game.id,
        score: nextCorrect * 10,
        accuracy,
        durationSec,
        difficulty: "standard",
        summaryLine: `Тормозной контроль: ${nextCorrect} из ${trials.length} точных ответов (${accuracy}%).`,
      });
      return;
    }

    setIdx((prev) => prev + 1);
    window.setTimeout(() => {
      actionLockRef.current = false;
    }, 180);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Сессия завершена">
        <MindfulPause completion={completion} onPlayAgain={startSession} />
      </GameShell>
    );
  }

  const currentTrial = trials[idx];
  const inkColorDef = STROOP_COLORS.find((c) => c.id === currentTrial?.inkColorId);
  const inkHex = state.theme === "dark" ? inkColorDef?.hexDark : inkColorDef?.hexLight;

  return (
    <GameShell
      game={game}
      progress={currentTrial ? (idx / trials.length) * 100 : undefined}
      progressLabel={currentTrial ? `Шаг ${idx + 1} из ${trials.length}` : undefined}
    >
      {!currentTrial ? (
        <div className="surface-card game-stage-center stack-lg">
          <p className="game-lead">
            Слово и цвет шрифта будут не совпадать, а правило мягко переключится каждые 4 шага:
            выбирайте либо <strong>цвет шрифта</strong>, либо <strong>смысл слова</strong>.
          </p>
          <div className="row-wrap">
            <span className="chip yes">Правило 1: цвет шрифта</span>
            <span className="chip">Правило 2: смысл слова</span>
          </div>
          <div>
            <button type="button" className="btn btn-primary btn-lg" onClick={startSession}>
              Начать дзен-режим
            </button>
          </div>
        </div>
      ) : (
        <div className="surface-card game-stage-center stack-lg">
          <div className="row-between">
            <span
              className="chip yes"
              data-testid="stroop-rule"
              style={{ fontSize: "1rem", padding: "0.42rem 0.95rem", fontWeight: 600 }}
            >
              {currentTrial.rule === "color" ? "Правило: цвет шрифта" : "Правило: текст слова"}
            </span>
            <span style={{ fontSize: "0.96rem", color: "var(--text-muted)" }} className="tabular">
              Верно: {correct}
            </span>
          </div>

          <div
            className="stroop-word"
            data-testid="stroop-word"
            style={{ color: inkHex }}
          >
            {getColorLabel(currentTrial.wordColorId)}
          </div>

          <div className="stroop-options">
            {STROOP_COLORS.map((color) => (
              <button
                key={color.id}
                type="button"
                className="stroop-btn"
                onClick={() => handleAnswer(color.id)}
              >
                <span
                  className="color-swatch"
                  style={{ background: state.theme === "dark" ? color.hexDark : color.hexLight }}
                  aria-hidden="true"
                />
                {color.label}
              </button>
            ))}
          </div>

          {lastHint && (
            <div style={{ textAlign: "center", fontSize: "0.98rem", color: "var(--text-secondary)" }} role="status">
              {lastHint}
            </div>
          )}
        </div>
      )}
    </GameShell>
  );
}
