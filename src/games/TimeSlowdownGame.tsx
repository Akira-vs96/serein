import { useEffect, useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { getGameById } from "../data/catalog";
import type { SessionCompletionPayload } from "../types/domain";

const INTERVALS = [15, 30, 60] as const;

export function TimeSlowdownGame() {
  const game = getGameById("time-slowdown")!;
  const [targetSec, setTargetSec] = useState<number>(15);
  const [phase, setPhase] = useState<"setup" | "running" | "result">("setup");
  const [actualSec, setActualSec] = useState(0);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);

  const startedAtRef = useRef<number>(0);
  const activeRef = useRef(false);

  useEffect(() => {
    return () => {
      activeRef.current = false;
    };
  }, []);

  function startRun() {
    startedAtRef.current = performance.now();
    activeRef.current = true;
    setCompletion(null);
    setActualSec(0);
    setPhase("running");
  }

  function stopRun() {
    if (!activeRef.current) return;
    activeRef.current = false;
    const elapsed = (performance.now() - startedAtRef.current) / 1000;
    const rounded = Math.round(elapsed * 10) / 10;
    setActualSec(rounded);
    setPhase("result");
  }

  function proceedToPause() {
    const diff = Math.abs(actualSec - targetSec);
    const accuracy = Math.max(0, Math.round(100 - (diff / targetSec) * 100));
    setCompletion({
      gameId: game.id,
      score: accuracy,
      accuracy,
      durationSec: Math.max(1, Math.round(actualSec)),
      difficulty: targetSec === 15 ? "gentle" : targetSec === 30 ? "standard" : "deep",
      summaryLine: `Цель: ${targetSec} с. Ваше ощущение: ${actualSec.toFixed(1)} с (точность ${accuracy}%).`,
    });
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Сессия завершена">
        <MindfulPause completion={completion} onPlayAgain={startRun} />
      </GameShell>
    );
  }

  const diff = actualSec - targetSec;
  const absDiff = Math.abs(diff);

  return (
    <GameShell game={game}>
      {phase === "setup" && (
        <div className="surface-card game-stage-center stack-lg">
          <p className="game-lead">
            Выберите интервал, закройте или расфокусируйте взгляд и нажмите «Остановить», когда
            почувствуете, что это время прошло. Секундомер будет скрыт.
          </p>

          <div className="stack-sm">
            <span className="game-field-label">Целевой интервал</span>
            <div className="segmented" role="group" aria-label="Выбор интервала времени">
              {INTERVALS.map((sec) => (
                <button
                  key={sec}
                  type="button"
                  className={`seg-btn tabular${targetSec === sec ? " active" : ""}`}
                  aria-pressed={targetSec === sec}
                  onClick={() => setTargetSec(sec)}
                >
                  {sec} сек
                </button>
              ))}
            </div>
          </div>

          <div>
            <button type="button" className="btn btn-primary btn-lg" onClick={startRun}>
              Запустить скрытый отсчёт
            </button>
          </div>
        </div>
      )}

      {phase === "running" && (
        <div className="surface-card game-stage-center stack-lg" style={{ textAlign: "center" }}>
          <div className="time-orb-wrap">
            <div className="time-orb" aria-hidden="true" />
            <span className="tabular time-orb-label">
              {targetSec} с
            </span>
          </div>
          <p className="game-lead">
            Отсчёт идёт в тишине. Нажмите кнопку, когда почувствуете, что прошло {targetSec} секунд.
          </p>
          <div>
            <button type="button" className="btn btn-primary btn-lg" style={{ minWidth: "220px" }} onClick={stopRun}>
              Остановить
            </button>
          </div>
        </div>
      )}

      {phase === "result" && (
        <div className="surface-card game-stage-center stack-lg" style={{ textAlign: "center" }}>
          <div className="stack-sm">
            <span style={{ fontSize: "1rem", color: "var(--text-muted)" }}>
              Ваше внутреннее время
            </span>
            <div className="tabular time-result-value" data-testid="time-result">
              {actualSec.toFixed(1)} с
            </div>
            <p className="feedback-banner notice" style={{ margin: "0.5rem auto 0", maxWidth: "520px", fontSize: "1.12rem" }}>
              Погрешность:{" "}
              <strong className="tabular">
                {diff > 0 ? `+${absDiff.toFixed(1)}` : diff < 0 ? `−${absDiff.toFixed(1)}` : "0.0"} с
              </strong>{" "}
              ({diff > 0.5 ? "время шло чуть медленнее" : diff < -0.5 ? "время ускорилось" : "почти точное попадание"}).
            </p>
          </div>

          <div className="row-wrap" style={{ justifyContent: "center" }}>
            <button type="button" className="btn btn-primary btn-lg" onClick={proceedToPause}>
              Завершить и сделать паузу
            </button>
            <button type="button" className="btn btn-secondary btn-lg" onClick={startRun}>
              Попробовать ещё
            </button>
          </div>
        </div>
      )}
    </GameShell>
  );
}
