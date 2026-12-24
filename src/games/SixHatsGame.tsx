import { useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { useSerein } from "../context/SereinContext";
import { getGameById } from "../data/catalog";
import { SIX_HATS_SAMPLE_DILEMMAS, SIX_HATS_SPECS } from "../data/prompts";
import { LIMITS, validateTextEntry } from "../lib/validation";
import type { SessionCompletionPayload } from "../types/domain";

export function SixHatsGame() {
  const game = getGameById("six-hats")!;
  const { addArtifact } = useSerein();

  const [topic, setTopic] = useState("");
  const [stepIdx, setStepIdx] = useState(-1); // -1 = topic entry, 0..5 = hats
  const [notes, setNotes] = useState<Record<string, string>>({});
  const [error, setError] = useState<string | null>(null);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const submittingRef = useRef(false);

  const currentHat = stepIdx >= 0 ? SIX_HATS_SPECS[stepIdx] : undefined;

  function startWizard() {
    const check = validateTextEntry(topic, 5, LIMITS.MAX_ARTIFACT_TITLE, "Задача для разбора");
    if (!check.ok || !check.value) {
      setError(check.error ?? "Опишите задачу или вопрос.");
      return;
    }
    setError(null);
    setStepIdx(0);
  }

  async function nextStep() {
    if (!currentHat) return;
    const raw = notes[currentHat.key] ?? "";
    const check = validateTextEntry(raw, 4, LIMITS.MAX_ARTIFACT_ITEM, currentHat.title);
    if (!check.ok) {
      setError(check.error ?? "Добавьте хотя бы короткую мысль для этой роли.");
      return;
    }
    setError(null);

    if (stepIdx + 1 < SIX_HATS_SPECS.length) {
      setStepIdx((i) => i + 1);
      return;
    }

    if (submittingRef.current) return;
    submittingRef.current = true;
    try {
      const blueSummary = (notes.blue ?? "").trim();
      await addArtifact({
        gameId: game.id,
        title: `Шесть шляп: ${topic.trim()}`,
        summary: blueSummary,
        items: SIX_HATS_SPECS.map((h) => ({
          key: h.title,
          order: 1,
          content: (notes[h.key] ?? "").trim(),
        })),
      });
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      setCompletion({
        gameId: game.id,
        score: 60,
        accuracy: null,
        durationSec,
        difficulty: "deep",
        summaryLine: `Завершён полный разбор задачи по 6 шляпам. Вывод сохранён в журнале.`,
      });
    } finally {
      submittingRef.current = false;
    }
  }

  function restart() {
    startedAtRef.current = Date.now();
    setTopic("");
    setNotes({});
    setStepIdx(-1);
    setError(null);
    setCompletion(null);
  }

  function exportMarkdown() {
    const lines = [
      `# Разбор по методу «Шесть шляп»`,
      ``,
      `**Задача:** ${topic.trim()}`,
      ``,
      ...SIX_HATS_SPECS.map(
        (h) => `## ${h.title} (${h.role})\n${(notes[h.key] ?? "").trim() || "—"}`,
      ),
      ``,
    ];
    const blob = new Blob([lines.join("\n")], { type: "text/markdown;charset=utf-8" });
    const url = URL.createObjectURL(blob);
    const link = document.createElement("a");
    link.href = url;
    link.download = "serein-six-hats.md";
    document.body.appendChild(link);
    link.click();
    link.remove();
    URL.revokeObjectURL(url);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Разбор завершён">
        <MindfulPause completion={completion} onPlayAgain={restart} />
      </GameShell>
    );
  }

  return (
    <GameShell
      game={game}
      progress={stepIdx >= 0 ? ((stepIdx + 1) / SIX_HATS_SPECS.length) * 100 : undefined}
      progressLabel={
        stepIdx >= 0 ? `Шляпа ${stepIdx + 1} из ${SIX_HATS_SPECS.length}` : undefined
      }
    >
      {stepIdx === -1 ? (
        <div className="surface-card stack-lg">
          <div className="stack-sm">
            <label htmlFor="hats-topic" className="game-field-label" style={{ fontSize: "1.08rem" }}>
              Какую личную задачу или решение вы хотите разобрать?
            </label>
            <textarea
              id="hats-topic"
              className="textarea"
              style={{ minHeight: "130px" }}
              value={topic}
              onChange={(e) => {
                setTopic(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Например: стоит ли брать дополнительный проект на осень?"
              maxLength={LIMITS.MAX_ARTIFACT_TITLE + 20}
            />
            {error && (
              <div className="field-error" role="alert">
                {error}
              </div>
            )}
          </div>

          <div className="stack-sm">
            <span style={{ fontSize: "0.9rem", color: "var(--text-muted)" }}>
              Или выберите готовый пример:
            </span>
            <div className="row-wrap">
              {SIX_HATS_SAMPLE_DILEMMAS.map((sample) => (
                <button
                  key={sample}
                  type="button"
                  className="btn btn-secondary btn-sm dilemma-btn"
                  onClick={() => {
                    setTopic(sample);
                    setError(null);
                  }}
                >
                  {sample.slice(0, 38)}…
                </button>
              ))}
            </div>
          </div>

          <div>
            <button type="button" className="btn btn-primary btn-lg" onClick={startWizard}>
              Перейти к белой шляпе
            </button>
          </div>
        </div>
      ) : currentHat ? (
        <div className="surface-card stack-lg">
          <div className="hats-step-pills" aria-label="Этапы метода шесть шляп">
            {SIX_HATS_SPECS.map((h, i) => (
              <span
                key={h.key}
                className={`hats-step-pill${i === stepIdx ? " active" : ""}`}
              >
                <span
                  style={{
                    width: "10px",
                    height: "10px",
                    borderRadius: "50%",
                    background: h.swatch,
                    border: "1px solid var(--border-strong)",
                    display: "inline-block",
                    flexShrink: 0,
                  }}
                  aria-hidden="true"
                />
                {h.title}
              </span>
            ))}
          </div>

          <div className="row-wrap" style={{ gap: "0.85rem" }}>
            <span
              style={{
                width: "24px",
                height: "24px",
                borderRadius: "50%",
                background: currentHat.swatch,
                border: "1px solid var(--border-strong)",
                display: "inline-block",
                flexShrink: 0,
              }}
              aria-hidden="true"
            />
            <h2 className="game-section-heading">
              {currentHat.title} — {currentHat.role}
            </h2>
          </div>

          <p className="game-prompt-serif" style={{ color: "var(--text-secondary)", fontSize: "1.16rem" }}>
            {currentHat.prompt}
          </p>

          <div className="stack-sm">
            <label htmlFor="hat-note" className="sr-only">
              Ваши мысли для роли {currentHat.title}
            </label>
            <textarea
              id="hat-note"
              className="textarea"
              style={{ minHeight: "150px" }}
              value={notes[currentHat.key] ?? ""}
              onChange={(e) => {
                setNotes((prev) => ({ ...prev, [currentHat.key]: e.target.value }));
                if (error) setError(null);
              }}
              placeholder="Запишите спокойно всё, что приходит в этой роли..."
              maxLength={LIMITS.MAX_ARTIFACT_ITEM + 20}
            />
            {error && (
              <div className="field-error" role="alert">
                {error}
              </div>
            )}
          </div>

          <div className="row-between">
            <button
              type="button"
              className="btn btn-ghost"
              onClick={() => {
                setError(null);
                setStepIdx((i) => Math.max(-1, i - 1));
              }}
            >
              Назад
            </button>
            <div className="row-wrap">
              {stepIdx + 1 === SIX_HATS_SPECS.length && (
                <button
                  type="button"
                  className="btn btn-secondary"
                  onClick={exportMarkdown}
                >
                  Скачать Markdown
                </button>
              )}
              <button type="button" className="btn btn-primary" onClick={() => void nextStep()}>
                {stepIdx + 1 < SIX_HATS_SPECS.length
                  ? "Следующая шляпа"
                  : "Сохранить вывод и завершить"}
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </GameShell>
  );
}
