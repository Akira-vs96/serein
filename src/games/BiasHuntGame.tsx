import { useMemo, useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { BIAS_SCENARIOS, COGNITIVE_BIASES } from "../data/biases";
import { getGameById } from "../data/catalog";
import type { SessionCompletionPayload } from "../types/domain";

const ROUND_SIZE = 5;

function pickRoundScenarios() {
  return [...BIAS_SCENARIOS].sort(() => Math.random() - 0.5).slice(0, ROUND_SIZE);
}

export function BiasHuntGame() {
  const game = getGameById("bias-hunt")!;
  const [scenarios, setScenarios] = useState(() => pickRoundScenarios());
  const [idx, setIdx] = useState(0);
  const [selectedId, setSelectedId] = useState<string | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const current = scenarios[idx];

  const options = useMemo(() => {
    if (!current) return [];
    const correct = COGNITIVE_BIASES.find((b) => b.id === current.correctBiasId);
    const distractors = COGNITIVE_BIASES.filter((b) => b.id !== current.correctBiasId)
      .sort((a, b) => (a.id + current.id).localeCompare(b.id + current.id))
      .slice(0, 3);
    const list = correct ? [correct, ...distractors] : distractors;
    return list.sort((a, b) => a.name.localeCompare(b.name));
  }, [current]);

  function handleSelect(biasId: string) {
    if (!current || selectedId) return;
    setSelectedId(biasId);
    if (biasId === current.correctBiasId) {
      setCorrectCount((c) => c + 1);
    }
  }

  function handleNext() {
    if (idx + 1 >= scenarios.length) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const accuracy = Math.round((correctCount / scenarios.length) * 100);
      setCompletion({
        gameId: game.id,
        score: correctCount * 20,
        accuracy,
        durationSec,
        difficulty: "standard",
        summaryLine: `Распознано искажений: ${correctCount} из ${scenarios.length} (${accuracy}%).`,
      });
      return;
    }
    setIdx((i) => i + 1);
    setSelectedId(null);
  }

  function restart() {
    startedAtRef.current = Date.now();
    setScenarios(pickRoundScenarios());
    setIdx(0);
    setSelectedId(null);
    setCorrectCount(0);
    setCompletion(null);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Сессия завершена">
        <MindfulPause completion={completion} onPlayAgain={restart} />
      </GameShell>
    );
  }

  if (!current) return null;
  const isCorrect = selectedId === current.correctBiasId;
  const correctBias = COGNITIVE_BIASES.find((b) => b.id === current.correctBiasId);

  return (
    <GameShell
      game={game}
      progress={((idx + (selectedId ? 1 : 0)) / scenarios.length) * 100}
      progressLabel={`Ситуация ${idx + 1} из ${scenarios.length}`}
    >
      <div className="surface-card stack-lg">
        <div className="stack-sm">
          <span className="category-chip" style={{ alignSelf: "flex-start" }}>
            {current.contextTitle}
          </span>
          <p className="game-prompt-serif">
            {current.scenarioText}
          </p>
        </div>

        <div className="stack-sm" style={{ gap: "0.85rem" }} role="group" aria-label="Варианты когнитивного искажения">
          {options.map((opt) => {
            let cls = "option-btn";
            if (selectedId) {
              if (opt.id === current.correctBiasId) cls += " selected-correct";
              else if (opt.id === selectedId) cls += " selected-wrong";
            }
            return (
              <button
                key={opt.id}
                type="button"
                className={cls}
                disabled={Boolean(selectedId)}
                onClick={() => handleSelect(opt.id)}
              >
                <div style={{ fontWeight: 600, fontSize: "1.08rem" }}>{opt.name}</div>
                <div style={{ fontSize: "0.95rem", lineHeight: 1.5, color: "var(--text-secondary)", marginTop: "0.25rem" }}>
                  {opt.description}
                </div>
              </button>
            );
          })}
        </div>

        {selectedId && (
          <div className={`feedback-banner ${isCorrect ? "accent" : "notice"} stack-sm`} role="status">
            <strong>
              {isCorrect ? "Точно распознано." : `Здесь проявляется: ${correctBias?.name ?? "искажение"}.`}
            </strong>
            <div>{current.explanation}</div>
            <div>
              <strong>Здоровая альтернатива:</strong> {current.healthyReframe}
            </div>
            <div style={{ marginTop: "0.25rem" }}>
              <button type="button" className="btn btn-primary" onClick={handleNext}>
                {idx + 1 >= scenarios.length ? "Завершить сессию" : "Следующая ситуация"}
              </button>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
}
