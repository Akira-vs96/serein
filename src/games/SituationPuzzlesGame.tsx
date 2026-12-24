import { useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { getGameById } from "../data/catalog";
import { SITUATION_PUZZLES } from "../data/puzzles";
import type { SessionCompletionPayload } from "../types/domain";

const ANSWER_LABELS = {
  yes: "Да",
  no: "Нет",
  irrelevant: "Неважно",
} as const;

export function SituationPuzzlesGame() {
  const game = getGameById("situation-puzzles")!;
  const [puzzleIdx, setPuzzleIdx] = useState(0);
  const [askedIds, setAskedIds] = useState<string[]>([]);
  const [revealed, setRevealed] = useState(false);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const puzzle = SITUATION_PUZZLES[puzzleIdx] ?? SITUATION_PUZZLES[0]!;

  function choosePuzzle(index: number) {
    startedAtRef.current = Date.now();
    setPuzzleIdx(index);
    setAskedIds([]);
    setRevealed(false);
  }

  function askQuestion(questionId: string) {
    setAskedIds((prev) => (prev.includes(questionId) ? prev : [...prev, questionId]));
  }

  function completePuzzle() {
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    setCompletion({
      gameId: game.id,
      score: Math.max(10, 60 - askedIds.length * 5),
      accuracy: null,
      durationSec,
      difficulty: puzzle.difficulty,
      summaryLine: `Разобрана загадка «${puzzle.title}» (задано вопросов: ${askedIds.length}).`,
    });
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Загадка завершена">
        <MindfulPause
          completion={completion}
          onPlayAgain={() => {
            setCompletion(null);
            choosePuzzle((puzzleIdx + 1) % SITUATION_PUZZLES.length);
          }}
        />
      </GameShell>
    );
  }

  return (
    <GameShell game={game}>
      <div className="stack-lg">
        <div className="filter-strip" role="group" aria-label="Выбор загадки">
          {SITUATION_PUZZLES.map((item, idx) => (
            <button
              key={item.id}
              type="button"
              className={`filter-pill${idx === puzzleIdx ? " active" : ""}`}
              onClick={() => choosePuzzle(idx)}
            >
              {idx + 1}. {item.title}
            </button>
          ))}
        </div>

        <div className="surface-card stack-lg">
          <div className="stack-sm">
            <h2 style={{ margin: 0, fontSize: "1.25rem", fontWeight: 600 }}>{puzzle.title}</h2>
            <p className="serif" style={{ margin: 0, fontSize: "1.1rem", lineHeight: 1.6 }}>
              {puzzle.premise}
            </p>
          </div>

          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", color: "var(--text-secondary)", fontWeight: 500 }}>
              Дерево наводящих вопросов ({askedIds.length} из {puzzle.questions.length} открыто)
            </span>
            {puzzle.questions.map((q) => {
              const asked = askedIds.includes(q.id);
              const parentMissing = q.parentQuestionId !== null && !askedIds.includes(q.parentQuestionId);
              return (
                <div
                  key={q.id}
                  style={{
                    marginLeft: q.parentQuestionId ? "1.1rem" : 0,
                  }}
                >
                  <button
                    type="button"
                    className="option-btn"
                    onClick={() => askQuestion(q.id)}
                    style={{ opacity: parentMissing && !asked ? 0.78 : 1 }}
                  >
                    <div className="row-between">
                      <span>{q.questionText}</span>
                      {asked && (
                        <span className={`chip ${q.answerType}`}>
                          {ANSWER_LABELS[q.answerType]}
                        </span>
                      )}
                    </div>
                    {asked && (
                      <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)", marginTop: "0.3rem" }}>
                        {q.hintText}
                      </div>
                    )}
                  </button>
                </div>
              );
            })}
          </div>

          {!revealed ? (
            <div className="row-wrap">
              <button type="button" className="btn btn-secondary" onClick={() => setRevealed(true)}>
                Открыть разгадку
              </button>
            </div>
          ) : (
            <div className="feedback-banner accent stack-sm">
              <strong>Разгадка:</strong>
              <p className="serif" style={{ margin: 0, fontSize: "1.02rem" }}>
                {puzzle.solution}
              </p>
              <div style={{ marginTop: "0.25rem" }}>
                <button type="button" className="btn btn-primary" onClick={completePuzzle}>
                  Завершить и сделать паузу
                </button>
              </div>
            </div>
          )}
        </div>
      </div>
    </GameShell>
  );
}
