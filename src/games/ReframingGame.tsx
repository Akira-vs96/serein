import { useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { useSerein } from "../context/SereinContext";
import { getGameById } from "../data/catalog";
import { REFRAMING_PROMPTS } from "../data/prompts";
import { LIMITS, validateTextEntry } from "../lib/validation";
import type { SessionCompletionPayload } from "../types/domain";

export function ReframingGame() {
  const game = getGameById("reframing")!;
  const { addArtifact } = useSerein();

  const [idx, setIdx] = useState(0);
  const [text, setText] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [compared, setCompared] = useState(false);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const submittingRef = useRef(false);

  const current = REFRAMING_PROMPTS[idx] ?? REFRAMING_PROMPTS[0]!;

  async function handleCompare() {
    if (submittingRef.current) return;
    const check = validateTextEntry(text, 8, LIMITS.MAX_ARTIFACT_ITEM, "Ваша формулировка");
    if (!check.ok || !check.value) {
      setError(check.error ?? "Напишите спокойный вариант в формате «Я-сообщения».");
      return;
    }
    setError(null);
    submittingRef.current = true;
    try {
      await addArtifact({
        gameId: game.id,
        title: `Рефрейминг: ${current.category}`,
        summary: check.value,
        items: [
          { key: "Исходная фраза", order: 1, content: current.harshPhrase },
          { key: "Ваш вариант", order: 1, content: check.value },
        ],
      });
      setCompared(true);
    } finally {
      submittingRef.current = false;
    }
  }

  function finishSession() {
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    setCompletion({
      gameId: game.id,
      score: 40,
      accuracy: null,
      durationSec,
      difficulty: "gentle",
      summaryLine: `Фраза из темы «${current.category}» переписана в спокойном тоне и сохранена в журнале.`,
    });
  }

  function nextPhrase() {
    setIdx((i) => (i + 1) % REFRAMING_PROMPTS.length);
    setText("");
    setError(null);
    setCompared(false);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Переформулировка сохранена">
        <MindfulPause
          completion={completion}
          onPlayAgain={() => {
            startedAtRef.current = Date.now();
            setCompletion(null);
            nextPhrase();
          }}
        />
      </GameShell>
    );
  }

  return (
    <GameShell game={game}>
      <div className="surface-card stack-lg">
        <div className="row-between">
          <span className="category-chip">{current.category}</span>
          <button type="button" className="btn btn-ghost btn-sm" onClick={nextPhrase}>
            Другая фраза
          </button>
        </div>

        <div className="feedback-banner gentle-error">
          <div style={{ fontSize: "0.88rem", color: "var(--text-muted)", marginBottom: "0.3rem" }}>
            Резкая формулировка
          </div>
          <p className="game-prompt-serif">
            «{current.harshPhrase}»
          </p>
        </div>

        <div className="stack-sm">
          <label htmlFor="reframe-input" className="game-field-label">
            Переформулируйте через «Я-сообщение»
          </label>
          <textarea
            id="reframe-input"
            className="textarea"
            style={{ minHeight: "140px" }}
            placeholder="Например: Мне важно..., я чувствую..., предлагаю..."
            value={text}
            disabled={compared}
            onChange={(e) => {
              setText(e.target.value);
              if (error) setError(null);
            }}
            maxLength={LIMITS.MAX_ARTIFACT_ITEM + 20}
          />
          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}
        </div>

        {!compared ? (
          <div>
            <button type="button" className="btn btn-primary" onClick={() => void handleCompare()}>
              Сохранить и сравнить с примером
            </button>
          </div>
        ) : (
          <div className="feedback-banner accent stack-sm">
            <strong>Эталонные варианты для вдохновения:</strong>
            <ul style={{ margin: 0, paddingLeft: "1.3rem", display: "flex", flexDirection: "column", gap: "0.55rem", fontSize: "1.08rem", lineHeight: 1.6 }}>
              {current.examples.map((ex, i) => (
                <li key={i} className="serif">
                  {ex}
                </li>
              ))}
            </ul>
            <div className="row-wrap" style={{ marginTop: "0.35rem" }}>
              <button type="button" className="btn btn-primary" onClick={finishSession}>
                Завершить и сделать паузу
              </button>
              <button type="button" className="btn btn-secondary" onClick={nextPhrase}>
                Разобрать ещё фразу
              </button>
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
}
