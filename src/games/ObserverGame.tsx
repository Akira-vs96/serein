import { useCallback, useEffect, useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { getGameById } from "../data/catalog";
import { OBSERVER_THOUGHT_WORDS } from "../data/prompts";
import type { SessionCompletionPayload } from "../types/domain";

interface FloatingThought {
  id: number;
  text: string;
  topPercent: number;
}

const SESSION_DURATION_OPTIONS = [60, 120, 180] as const;

export function ObserverGame() {
  const game = getGameById("observer")!;
  const [targetSec, setTargetSec] = useState<number>(60);
  const [running, setRunning] = useState(false);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [distractions, setDistractions] = useState(0);
  const [thoughts, setThoughts] = useState<FloatingThought[]>([]);
  const [phaseLabel, setPhaseLabel] = useState<"Вдох" | "Выдох">("Вдох");
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);

  const startedAtRef = useRef<number>(Date.now());
  const thoughtIdRef = useRef(0);
  const lastDistractionRef = useRef(0);

  const logDistraction = useCallback(() => {
    const now = Date.now();
    if (now - lastDistractionRef.current < 250) return;
    lastDistractionRef.current = now;
    setDistractions((d) => d + 1);
  }, []);

  const finishSession = useCallback(
    (actualElapsed: number, count: number) => {
      setRunning(false);
      setThoughts([]);
      const stability = Math.max(0, Math.min(100, Math.round(100 - (count / Math.max(1, actualElapsed / 20)) * 12)));
      setCompletion({
        gameId: game.id,
        score: stability,
        accuracy: stability,
        durationSec: Math.max(1, actualElapsed),
        difficulty: "gentle",
        summaryLine: `Вы заметили и отпустили ${count} отвлечений за ${actualElapsed} с. Мягкая устойчивость: ${stability}%.`,
      });
    },
    [game.id],
  );

  useEffect(() => {
    if (!running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        logDistraction();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running, logDistraction]);

  useEffect(() => {
    if (!running) return;

    const tickTimer = window.setInterval(() => {
      const elapsed = Math.round((Date.now() - startedAtRef.current) / 1000);
      setElapsedSec(elapsed);
      setPhaseLabel(elapsed % 8 < 4 ? "Вдох" : "Выдох");
      if (elapsed >= targetSec) {
        finishSession(targetSec, distractions);
      }
    }, 500);

    const spawnThought = () => {
      const id = ++thoughtIdRef.current;
      const word =
        OBSERVER_THOUGHT_WORDS[Math.floor(Math.random() * OBSERVER_THOUGHT_WORDS.length)] ??
        "Мысль";
      const topPercent = 12 + Math.floor(Math.random() * 72);
      setThoughts((prev) => [...prev.slice(-4), { id, text: word, topPercent }]);
    };

    spawnThought();
    const thoughtTimer = window.setInterval(spawnThought, 3600);

    return () => {
      window.clearInterval(tickTimer);
      window.clearInterval(thoughtTimer);
    };
  }, [running, targetSec, distractions, finishSession]);

  function startSession() {
    startedAtRef.current = Date.now();
    lastDistractionRef.current = 0;
    setElapsedSec(0);
    setDistractions(0);
    setThoughts([]);
    setCompletion(null);
    setPhaseLabel("Вдох");
    setRunning(true);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Сессия завершена">
        <MindfulPause completion={completion} onPlayAgain={startSession} />
      </GameShell>
    );
  }

  const remaining = Math.max(0, targetSec - elapsedSec);

  return (
    <GameShell
      game={game}
      progress={running ? (elapsedSec / targetSec) * 100 : undefined}
      progressLabel={running ? `Осталось примерно ${remaining} с` : undefined}
    >
      {!running ? (
        <div className="surface-card stack-lg">
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            Следите за спокойным дыханием круга. Мимо будут проплывать слова-мысли — не оценивайте
            их. Когда заметите, что внимание увлеклось мыслью, мягко нажмите{" "}
            <kbd style={{ padding: "0.1rem 0.4rem", border: "1px solid var(--border-strong)", borderRadius: "6px" }}>
              Space
            </kbd>{" "}
            или кнопку ниже.
          </p>

          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>Длительность</span>
            <div className="segmented" role="group" aria-label="Длительность практики Наблюдатель">
              {SESSION_DURATION_OPTIONS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`seg-btn tabular${targetSec === sec ? " active" : ""}`}
                  aria-pressed={targetSec === sec}
                  onClick={() => setTargetSec(sec)}
                >
                  {sec / 60} мин
                </button>
              ))}
            </div>
          </div>

          <div>
            <button type="button" className="btn btn-primary" onClick={startSession}>
              Начать наблюдение
            </button>
          </div>
        </div>
      ) : (
        <div className="surface-card stack-lg">
          <div className="observer-stage" aria-live="off">
            {thoughts.map((t) => (
              <span
                key={t.id}
                className="thought-word"
                style={{ top: `${t.topPercent}%`, left: 0 }}
              >
                {t.text}
              </span>
            ))}
            <div className="observer-orb">{phaseLabel}</div>
          </div>

          <div className="row-between">
            <span className="tabular" style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }} data-testid="observer-count">
              Замечено отвлечений: {distractions}
            </span>
            <div className="row-wrap">
              <button type="button" className="btn btn-primary" onClick={logDistraction}>
                Заметил мысль (Space)
              </button>
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => finishSession(Math.max(1, elapsedSec), distractions)}
              >
                Завершить
              </button>
            </div>
          </div>
        </div>
      )}
    </GameShell>
  );
}
