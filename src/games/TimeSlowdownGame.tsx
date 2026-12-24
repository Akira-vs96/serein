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
        <div className="surface-card stack-lg">
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            Выберите интервал, закройте или расфокусируйте взгляд и нажмите «Остановить», когда
            почувствуете, что это время прошло. Секундомер будет скрыт.
          </p>

          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>Целевой интервал</span>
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
            <button type="button" className="btn btn-primary" onClick={startRun}>
              Запустить скрытый отсчёт
            </button>
          </div>
        </div>
      )}

      {phase === "running" && (
        <div className="surface-card stack-lg" style={{ textAlign: "center", padding: "2.5rem 1.5rem" }}>
          <div className="pause-circle-wrap">
            <div className="pause-circle" aria-hidden="true" />
            <span className="tabular" style={{ position: "relative", zIndex: 1, fontWeight: 600, color: "var(--accent)" }}>
              {targetSec} с
            </span>
          </div>
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            Отсчёт идёт в тишине. Нажмите кнопку, когда почувствуете, что прошло {targetSec} секунд.
          </p>
          <div>
            <button type="button" className="btn btn-primary" onClick={stopRun}>
              Остановить
            </button>
          </div>
        </div>
      )}

      {phase === "result" && (
        <div className="surface-card stack-lg" style={{ textAlign: "center" }}>
          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", color: "var(--text-muted)" }}>
              Ваше внутреннее время
            </span>
            <div className="tabular" data-testid="time-result" style={{ fontSize: "2.4rem", fontWeight: 600 }}>
              {actualSec.toFixed(1)} с
            </div>
            <p style={{ margin: 0, color: "var(--text-secondary)" }}>
              Погрешность:{" "}
              <strong className="tabular">
                {diff > 0 ? `+${absDiff.toFixed(1)}` : diff < 0 ? `−${absDiff.toFixed(1)}` : "0.0"} с
              </strong>{" "}
              ({diff > 0.5 ? "время шло чуть медленнее" : diff < -0.5 ? "время ускорилось" : "почти точное попадание"}).
            </p>
          </div>

          <div className="row-wrap" style={{ justifyContent: "center" }}>
            <button type="button" className="btn btn-primary" onClick={proceedToPause}>
              Завершить и сделать паузу
            </button>
            <button type="button" className="btn btn-secondary" onClick={startRun}>
              Попробовать ещё
            </button>
          </div>
        </div>
      )}
    </GameShell>
  );
}
