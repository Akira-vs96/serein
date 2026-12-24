import { useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { useSerein } from "../context/SereinContext";
import { getGameById } from "../data/catalog";
import { BUTTERFLY_STARTERS } from "../data/prompts";
import { LIMITS, validateTextEntry } from "../lib/validation";
import type { SessionCompletionPayload } from "../types/domain";

export function ButterflyEffectGame() {
  const game = getGameById("butterfly-effect")!;
  const { addArtifact } = useSerein();

  const [starterIdx, setStarterIdx] = useState(0);
  const [level1, setLevel1] = useState("");
  const [level2, setLevel2] = useState("");
  const [level3, setLevel3] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());
  const submittingRef = useRef(false);

  const starter = BUTTERFLY_STARTERS[starterIdx] ?? BUTTERFLY_STARTERS[0]!;

  async function handleSave() {
    if (submittingRef.current) return;
    const c1 = validateTextEntry(level1, 4, LIMITS.MAX_ARTIFACT_ITEM, "Последствия 1-го порядка");
    if (!c1.ok || !c1.value) return setError(c1.error ?? null);
    const c2 = validateTextEntry(level2, 4, LIMITS.MAX_ARTIFACT_ITEM, "Последствия 2-го порядка");
    if (!c2.ok || !c2.value) return setError(c2.error ?? null);
    const c3 = validateTextEntry(level3, 4, LIMITS.MAX_ARTIFACT_ITEM, "Последствия 3-го порядка");
    if (!c3.ok || !c3.value) return setError(c3.error ?? null);

    setError(null);
    submittingRef.current = true;
    try {
      await addArtifact({
        gameId: game.id,
        title: `Эффект бабочки: ${starter.title}`,
        summary: c3.value,
        items: [
          { key: "1-й порядок", order: 1, content: c1.value },
          { key: "2-й порядок", order: 1, content: c2.value },
          { key: "3-й порядок", order: 1, content: c3.value },
        ],
      });
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      setCompletion({
        gameId: game.id,
        score: 50,
        accuracy: null,
        durationSec,
        difficulty: "standard",
        summaryLine: `Построено дерево последствий для события «${starter.title}».`,
      });
    } finally {
      submittingRef.current = false;
    }
  }

  function reset() {
    startedAtRef.current = Date.now();
    setLevel1("");
    setLevel2("");
    setLevel3("");
    setError(null);
    setCompletion(null);
    setStarterIdx((i) => (i + 1) % BUTTERFLY_STARTERS.length);
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Дерево сохранено">
        <MindfulPause completion={completion} onPlayAgain={reset} />
      </GameShell>
    );
  }

  return (
    <GameShell game={game}>
      <div className="stack-lg">
        <div className="filter-strip" role="group" aria-label="Выбор стартового события">
          {BUTTERFLY_STARTERS.map((s, idx) => (
            <button
              key={s.id}
              type="button"
              className={`filter-pill${idx === starterIdx ? " active" : ""}`}
              onClick={() => {
                setStarterIdx(idx);
                setError(null);
              }}
            >
              {s.title}
            </button>
          ))}
        </div>

        <div className="surface-card stack-lg">
          <div className="stack-sm">
            <h2 className="game-section-heading">{starter.title}</h2>
            <p className="game-lead">{starter.description}</p>
          </div>

          <div className="stack-sm">
            <label htmlFor="bf-l1" className="game-field-label">
              1-й порядок — что изменится сразу (сегодня / на этой неделе)?
            </label>
            <textarea
              id="bf-l1"
              className="textarea"
              style={{ minHeight: "110px" }}
              value={level1}
              onChange={(e) => {
                setLevel1(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Появится 30 свободных минут тишины..."
              maxLength={LIMITS.MAX_ARTIFACT_ITEM + 20}
            />
          </div>

          <div className="stack-sm butterfly-level-2">
            <label htmlFor="bf-l2" className="game-field-label">
              2-й порядок — к чему это приведёт через месяц?
            </label>
            <textarea
              id="bf-l2"
              className="textarea"
              style={{ minHeight: "110px" }}
              value={level2}
              onChange={(e) => {
                setLevel2(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Меньше усталости от переключений, глубже фокус..."
              maxLength={LIMITS.MAX_ARTIFACT_ITEM + 20}
            />
          </div>

          <div className="stack-sm butterfly-level-3">
            <label htmlFor="bf-l3" className="game-field-label">
              3-й порядок — каким станет эффект через полгода?
            </label>
            <textarea
              id="bf-l3"
              className="textarea"
              style={{ minHeight: "110px" }}
              value={level3}
              onChange={(e) => {
                setLevel3(e.target.value);
                if (error) setError(null);
              }}
              placeholder="Сформируется устойчивая культура спокойного планирования..."
              maxLength={LIMITS.MAX_ARTIFACT_ITEM + 20}
            />
          </div>

          {error && (
            <div className="field-error" role="alert">
              {error}
            </div>
          )}

          <div>
            <button type="button" className="btn btn-primary" onClick={() => void handleSave()}>
              Сохранить дерево последствий
            </button>
          </div>
        </div>
      </div>
    </GameShell>
  );
}
