import { useEffect, useMemo, useRef, useState } from "react";
import { useNavigate } from "react-router-dom";
import { getGameById } from "../data/catalog";
import { REFLECTION_PROMPTS_BY_CATEGORY } from "../data/prompts";
import { useSerein } from "../context/SereinContext";
import { LIMITS, validateOptionalTextEntry } from "../lib/validation";
import type { SessionCompletionPayload } from "../types/domain";

interface MindfulPauseProps {
  completion: SessionCompletionPayload;
  onPlayAgain: () => void;
}

export function MindfulPause({ completion, onPlayAgain }: MindfulPauseProps) {
  const navigate = useNavigate();
  const { recordSession } = useSerein();
  const [secondsLeft, setSecondsLeft] = useState(5);
  const [responseText, setResponseText] = useState("");
  const [moodRating, setMoodRating] = useState<number | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [saved, setSaved] = useState(false);
  const submittingRef = useRef(false);

  const game = getGameById(completion.gameId);
  const promptText = useMemo(() => {
    const category = game?.categorySlug ?? "mindfulness";
    const pool = REFLECTION_PROMPTS_BY_CATEGORY[category];
    const index = Math.floor(Math.abs(completion.score + completion.durationSec) % pool.length);
    return pool[index] ?? "Что вы заметили в своём внимании за эту практику?";
  }, [completion.durationSec, completion.score, game?.categorySlug]);

  useEffect(() => {
    if (secondsLeft <= 0) return;
    const timer = window.setInterval(() => {
      setSecondsLeft((prev) => (prev <= 1 ? 0 : prev - 1));
    }, 1000);
    return () => window.clearInterval(timer);
  }, [secondsLeft]);

  async function handleSave(skipPause = false) {
    if (submittingRef.current || saved) return;
    const check = validateOptionalTextEntry(
      responseText,
      LIMITS.MAX_REFLECTION_LEN,
      "Заметка рефлексии",
    );
    if (!check.ok) {
      setError(check.error ?? "Проверьте текст заметки.");
      return;
    }
    setError(null);
    submittingRef.current = true;
    try {
      await recordSession(
        {
          gameId: completion.gameId,
          score: completion.score,
          accuracy: completion.accuracy,
          durationSec: completion.durationSec,
          difficulty: completion.difficulty,
        },
        check.value && check.value.length > 0
          ? { promptText, responseText: check.value, moodRating }
          : null,
      );
      setSaved(true);
      if (skipPause) {
        setSecondsLeft(0);
      }
    } finally {
      submittingRef.current = false;
    }
  }

  const ringRadius = 56;
  const ringCircumference = 2 * Math.PI * ringRadius;
  const progress = (5 - secondsLeft) / 5;
  const strokeDashoffset = ringCircumference * (1 - progress);

  return (
    <div className="surface-card pause-card stack-md" data-testid="mindful-pause">
      <div className="pause-circle-wrap" aria-live="polite">
        <div className="pause-circle" aria-hidden="true" />
        <svg className="pause-ring-svg" viewBox="0 0 128 128" aria-hidden="true" style={{ position: "absolute", inset: 0 }}>
          <circle
            cx="64"
            cy="64"
            r={ringRadius}
            fill="none"
            stroke="var(--border)"
            strokeWidth="3"
          />
          <circle
            cx="64"
            cy="64"
            r={ringRadius}
            fill="none"
            stroke="var(--accent)"
            strokeWidth="3"
            strokeLinecap="round"
            strokeDasharray={ringCircumference}
            strokeDashoffset={strokeDashoffset}
            transform="rotate(-90 64 64)"
            style={{ transition: "stroke-dashoffset 850ms linear" }}
          />
        </svg>
        <span className="pause-count tabular">{secondsLeft > 0 ? secondsLeft : "✓"}</span>
      </div>

      <div className="stack-sm">
        <h2
          className="serif"
          style={{ margin: 0, fontSize: "1.55rem", fontWeight: 600, letterSpacing: "-0.01em" }}
        >
          {secondsLeft > 0 ? "Осознанная пауза" : "Пауза завершена"}
        </h2>
        <p style={{ margin: 0, color: "var(--text-secondary)", fontSize: "0.94rem" }}>
          {completion.summaryLine}
        </p>
      </div>

      <p
        className="serif"
        style={{
          margin: "0.2rem auto 0",
          maxWidth: "42ch",
          fontSize: "1.12rem",
          color: "var(--text-primary)",
          lineHeight: 1.5,
        }}
      >
        {promptText}
      </p>

      {!saved ? (
        <div className="stack-md" style={{ textAlign: "left" }}>
          <div className="stack-sm">
            <label htmlFor="reflection-input" style={{ fontSize: "0.86rem", color: "var(--text-secondary)" }}>
              Короткая заметка в журнал (по желанию)
            </label>
            <textarea
              id="reflection-input"
              className="textarea"
              placeholder="Два слова о том, как прошла практика..."
              value={responseText}
              onChange={(e) => {
                setResponseText(e.target.value);
                if (error) setError(null);
              }}
              maxLength={LIMITS.MAX_REFLECTION_LEN + 20}
            />
            <div className="row-between" style={{ fontSize: "0.78rem", color: "var(--text-muted)" }}>
              <span>{error ? <span className="field-error">{error}</span> : "Можно оставить пустым"}</span>
              <span className="tabular">{responseText.length} / {LIMITS.MAX_REFLECTION_LEN}</span>
            </div>
          </div>

          <div className="stack-sm" style={{ alignItems: "center" }}>
            <span style={{ fontSize: "0.84rem", color: "var(--text-secondary)" }}>
              Ощущение спокойствия
            </span>
            <div className="mood-row" role="group" aria-label="Ощущение спокойствия от 1 до 5">
              {[1, 2, 3, 4, 5].map((value) => (
                <button
                  key={value}
                  type="button"
                  className={`mood-btn tabular${moodRating === value ? " active" : ""}`}
                  aria-pressed={moodRating === value}
                  onClick={() => setMoodRating(moodRating === value ? null : value)}
                >
                  {value}
                </button>
              ))}
            </div>
          </div>

          <div className="row-wrap" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className="btn btn-primary"
              disabled={secondsLeft > 0}
              onClick={() => void handleSave(false)}
            >
              {secondsLeft > 0 ? `Сохранить (${secondsLeft} с)` : "Сохранить и завершить"}
            </button>
            {secondsLeft > 0 && (
              <button
                type="button"
                className="btn btn-ghost"
                onClick={() => void handleSave(true)}
              >
                Пропустить паузу
              </button>
            )}
          </div>
        </div>
      ) : (
        <div className="stack-md">
          <div className="feedback-banner accent">
            Сессия сохранена в журнале. Можно сделать вдох и выбрать следующий шаг.
          </div>
          <div className="row-wrap" style={{ justifyContent: "center" }}>
            <button type="button" className="btn btn-primary" onClick={() => navigate("/journal")}>
              Открыть журнал
            </button>
            <button type="button" className="btn btn-secondary" onClick={onPlayAgain}>
              Сыграть ещё
            </button>
            <button type="button" className="btn btn-ghost" onClick={() => navigate("/")}>
              К практикам
            </button>
          </div>
        </div>
      )}
    </div>
  );
}
