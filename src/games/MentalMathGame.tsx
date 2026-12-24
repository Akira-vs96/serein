import { useEffect, useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { getGameById } from "../data/catalog";
import {
  decomposeMathProblem,
  generateMathProblem,
  type MathMode,
  type MathProblem,
} from "../lib/games/mentalMath";
import { validateIntegerAnswer } from "../lib/validation";
import type { DifficultyLevel, SessionCompletionPayload } from "../types/domain";

const TOTAL_PROBLEMS = 5;

export function MentalMathGame() {
  const game = getGameById("mental-math")!;
  const [difficulty, setDifficulty] = useState<DifficultyLevel>("standard");
  const [mode, setMode] = useState<MathMode>("mixed");
  const [timerEnabled, setTimerEnabled] = useState(false);

  const [started, setStarted] = useState(false);
  const [index, setIndex] = useState(0);
  const [problem, setProblem] = useState<MathProblem>(() => generateMathProblem("standard", "mixed"));
  const [input, setInput] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [showMethod, setShowMethod] = useState(false);
  const [feedback, setFeedback] = useState<{ correct: boolean; text: string } | null>(null);
  const [correctCount, setCorrectCount] = useState(0);
  const [elapsedSec, setElapsedSec] = useState(0);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const lockedRef = useRef(false);

  useEffect(() => {
    if (!started || completion || !timerEnabled) return;
    const id = window.setInterval(() => {
      setElapsedSec(Math.round((Date.now() - startedAtRef.current) / 1000));
    }, 1000);
    return () => window.clearInterval(id);
  }, [started, completion, timerEnabled]);

  function startSession() {
    startedAtRef.current = Date.now();
    lockedRef.current = false;
    setStarted(true);
    setIndex(0);
    setCorrectCount(0);
    setElapsedSec(0);
    setFeedback(null);
    setShowMethod(false);
    setError(null);
    setInput("");
    setCompletion(null);
    setProblem(generateMathProblem(difficulty, mode));
  }

  function handleCheck() {
    if (lockedRef.current || feedback) return;
    const check = validateIntegerAnswer(input);
    if (!check.ok || check.value === undefined) {
      setError(check.error ?? "Введите корректное целое число.");
      return;
    }
    setError(null);
    const isCorrect = check.value === problem.answer;
    if (isCorrect) setCorrectCount((c) => c + 1);
    setFeedback({
      correct: isCorrect,
      text: isCorrect
        ? `Верно: ${problem.expression} = ${problem.answer}.`
        : `Не совсем. Точный ответ: ${problem.expression} = ${problem.answer}. Посмотрите способ разложения ниже.`,
    });
    if (!isCorrect) setShowMethod(true);
  }

  function handleNext() {
    if (lockedRef.current) return;
    if (index + 1 >= TOTAL_PROBLEMS) {
      lockedRef.current = true;
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const accuracy = Math.round((correctCount / TOTAL_PROBLEMS) * 100);
      setCompletion({
        gameId: game.id,
        score: correctCount * 20,
        accuracy,
        durationSec,
        difficulty,
        summaryLine: `Решено верно: ${correctCount} из ${TOTAL_PROBLEMS} (${accuracy}%).`,
      });
      return;
    }
    setIndex((i) => i + 1);
    setProblem(generateMathProblem(difficulty, mode));
    setInput("");
    setError(null);
    setFeedback(null);
    setShowMethod(false);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Сессия завершена">
        <MindfulPause completion={completion} onPlayAgain={startSession} />
      </GameShell>
    );
  }

  const steps = decomposeMathProblem(problem);

  return (
    <GameShell
      game={game}
      progress={started ? ((index + (feedback ? 1 : 0)) / TOTAL_PROBLEMS) * 100 : undefined}
      progressLabel={
        started
          ? `Пример ${index + 1} из ${TOTAL_PROBLEMS}${timerEnabled ? ` — прошло ${elapsedSec} с` : ""}`
          : undefined
      }
    >
      {!started ? (
        <div className="surface-card stack-lg">
          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>Сложность</span>
            <div className="segmented" role="group" aria-label="Выбор сложности">
              {(
                [
                  ["gentle", "Мягкая"],
                  ["standard", "Базовая"],
                  ["deep", "Глубокая"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`seg-btn${difficulty === key ? " active" : ""}`}
                  aria-pressed={difficulty === key}
                  onClick={() => setDifficulty(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>Операции</span>
            <div className="segmented" role="group" aria-label="Выбор операций">
              {(
                [
                  ["mixed", "Смешанно"],
                  ["+", "Сложение"],
                  ["-", "Вычитание"],
                  ["×", "Умножение"],
                ] as const
              ).map(([key, label]) => (
                <button
                  key={key}
                  type="button"
                  className={`seg-btn${mode === key ? " active" : ""}`}
                  aria-pressed={mode === key}
                  onClick={() => setMode(key)}
                >
                  {label}
                </button>
              ))}
            </div>
          </div>

          <label className="row-wrap" style={{ cursor: "pointer", fontSize: "0.92rem" }}>
            <input
              type="checkbox"
              checked={timerEnabled}
              onChange={(e) => setTimerEnabled(e.target.checked)}
            />
            <span>Показать мягкий счётчик времени (без давления и обратного отсчёта)</span>
          </label>

          <div>
            <button type="button" className="btn btn-primary" onClick={startSession}>
              Начать практику
            </button>
          </div>
        </div>
      ) : (
        <div className="surface-card stack-lg">
          <div
            className="tabular"
            data-testid="math-expression"
            style={{
              fontSize: "clamp(2.1rem, 5vw, 3.1rem)",
              fontWeight: 600,
              textAlign: "center",
              padding: "0.75rem 0",
              letterSpacing: "-0.02em",
            }}
          >
            {problem.expression}
          </div>

          <form
            className="stack-sm"
            onSubmit={(e) => {
              e.preventDefault();
              if (feedback) handleNext();
              else handleCheck();
            }}
          >
            <label htmlFor="math-answer" className="sr-only">
              Ваш ответ
            </label>
            <input
              id="math-answer"
              type="text"
              inputMode="numeric"
              className="input tabular"
              placeholder="Введите ответ..."
              value={input}
              disabled={Boolean(feedback)}
              onChange={(e) => {
                setInput(e.target.value);
                if (error) setError(null);
              }}
              style={{ fontSize: "1.15rem", textAlign: "center", maxWidth: "260px", margin: "0 auto" }}
              autoComplete="off"
            />
            {error && (
              <div className="field-error" role="alert" style={{ textAlign: "center" }}>
                {error}
              </div>
            )}

            <div className="row-wrap" style={{ justifyContent: "center", marginTop: "0.5rem" }}>
              {!feedback ? (
                <>
                  <button type="submit" className="btn btn-primary">
                    Проверить
                  </button>
                  <button
                    type="button"
                    className="btn btn-secondary"
                    onClick={() => setShowMethod((s) => !s)}
                  >
                    {showMethod ? "Скрыть способ" : "Показать способ"}
                  </button>
                </>
              ) : (
                <button type="submit" className="btn btn-primary">
                  {index + 1 >= TOTAL_PROBLEMS ? "Завершить сессию" : "Следующий пример"}
                </button>
              )}
            </div>
          </form>

          {feedback && (
            <div className={`feedback-banner ${feedback.correct ? "accent" : "notice"}`} role="status">
              {feedback.text}
            </div>
          )}

          {showMethod && (
            <div className="feedback-banner notice stack-sm" data-testid="math-method">
              <strong>Пошаговое разложение:</strong>
              <ol style={{ margin: 0, paddingLeft: "1.25rem", display: "flex", flexDirection: "column", gap: "0.25rem" }}>
                {steps.map((step, i) => (
                  <li key={i} className="tabular">{step}</li>
                ))}
              </ol>
            </div>
          )}
        </div>
      )}
    </GameShell>
  );
}
