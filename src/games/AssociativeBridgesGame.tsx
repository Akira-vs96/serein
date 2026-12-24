import { useRef, useState } from "react";
import { Plus, RefreshCw, Trash2 } from "lucide-react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { useSerein } from "../context/SereinContext";
import { getGameById } from "../data/catalog";
import { BRIDGE_CONCEPT_PAIRS } from "../data/prompts";
import { LIMITS, validateBridgeChain } from "../lib/validation";
import type { SessionCompletionPayload } from "../types/domain";

function randomPair(): [string, string] {
  const pair = BRIDGE_CONCEPT_PAIRS[Math.floor(Math.random() * BRIDGE_CONCEPT_PAIRS.length)];
  return pair ?? ["Компас", "Колыбельная"];
}

export function AssociativeBridgesGame() {
  const game = getGameById("associative-bridges")!;
  const { state, addBridge } = useSerein();

  const [pair, setPair] = useState<[string, string]>(() => randomPair());
  const [steps, setSteps] = useState<string[]>(["", "", ""]);
  const [error, setError] = useState<string | null>(null);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const submittingRef = useRef(false);

  function refreshPair() {
    setPair(randomPair());
    setSteps(["", "", ""]);
    setError(null);
  }

  function updateStep(index: number, value: string) {
    setSteps((prev) => prev.map((s, i) => (i === index ? value : s)));
    if (error) setError(null);
  }

  function addStepField() {
    if (steps.length >= LIMITS.MAX_BRIDGE_STEPS) return;
    setSteps((prev) => [...prev, ""]);
  }

  function removeStepField(index: number) {
    if (steps.length <= LIMITS.MIN_BRIDGE_STEPS) return;
    setSteps((prev) => prev.filter((_, i) => i !== index));
  }

  async function handleSubmit() {
    if (submittingRef.current) return;
    const check = validateBridgeChain(pair[0], pair[1], steps);
    if (!check.ok || !check.value) {
      setError(check.error ?? "Заполните минимум 3 шага-связки.");
      return;
    }
    setError(null);
    submittingRef.current = true;
    try {
      await addBridge(pair[0], pair[1], check.value);
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      setCompletion({
        gameId: game.id,
        score: check.value.length * 15,
        accuracy: null,
        durationSec,
        difficulty: "standard",
        summaryLine: `Построен мост «${pair[0]} → ${pair[1]}» из ${check.value.length} шагов.`,
      });
    } finally {
      submittingRef.current = false;
    }
  }

  function reset() {
    startedAtRef.current = Date.now();
    refreshPair();
    setCompletion(null);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Мост сохранён">
        <MindfulPause completion={completion} onPlayAgain={reset} />
      </GameShell>
    );
  }

  return (
    <GameShell game={game}>
      <div className="stack-lg">
        <div className="surface-card stack-lg">
          <div className="row-between">
            <div className="row-wrap" style={{ fontSize: "1.15rem", fontWeight: 600 }}>
              <span className="chip" style={{ fontSize: "1rem", padding: "0.35rem 0.85rem" }}>
                {pair[0]}
              </span>
              <span style={{ color: "var(--text-muted)" }}>→ … →</span>
              <span className="chip" style={{ fontSize: "1rem", padding: "0.35rem 0.85rem" }}>
                {pair[1]}
              </span>
            </div>
            <button type="button" className="btn btn-ghost btn-sm" onClick={refreshPair}>
              <RefreshCw size={15} />
              Другая пара
            </button>
          </div>

          <div className="stack-sm">
            {steps.map((value, idx) => (
              <div key={idx} className="row-wrap" style={{ flexWrap: "nowrap" }}>
                <input
                  type="text"
                  className="input"
                  placeholder={`Шаг ${idx + 1}: переход к следующему образу...`}
                  value={value}
                  onChange={(e) => updateStep(idx, e.target.value)}
                  maxLength={LIMITS.MAX_STEP_LEN + 10}
                  aria-label={`Шаг ${idx + 1}`}
                />
                {steps.length > LIMITS.MIN_BRIDGE_STEPS && (
                  <button
                    type="button"
                    className="icon-btn"
                    onClick={() => removeStepField(idx)}
                    aria-label={`Удалить шаг ${idx + 1}`}
                  >
                    <Trash2 size={15} />
                  </button>
                )}
              </div>
            ))}
          </div>

          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}

          <div className="row-wrap">
            <button type="button" className="btn btn-primary" onClick={() => void handleSubmit()}>
              Сохранить мост
            </button>
            {steps.length < LIMITS.MAX_BRIDGE_STEPS && (
              <button type="button" className="btn btn-secondary" onClick={addStepField}>
                <Plus size={16} />
                Добавить шаг
              </button>
            )}
          </div>
        </div>

        {state.bridges.length > 0 && (
          <div className="surface-card stack-md">
            <h2 style={{ margin: 0, fontSize: "1.05rem", fontWeight: 600 }}>Недавние цепочки</h2>
            <div className="stack-sm">
              {state.bridges.slice(0, 5).map((bridge) => (
                <div key={bridge.id} className="journal-entry stack-sm">
                  <div style={{ fontWeight: 600, fontSize: "0.92rem" }}>
                    {bridge.startConcept} → {bridge.endConcept}
                  </div>
                  <div className="row-wrap">
                    {bridge.steps.map((s, i) => (
                      <span key={`${bridge.id}-${i}`} className="chip yes">
                        {s}
                      </span>
                    ))}
                  </div>
                </div>
              ))}
            </div>
          </div>
        )}
      </div>
    </GameShell>
  );
}
