import { useCallback, useEffect, useRef, useState } from "react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { getGameById } from "../data/catalog";
import {
  evaluateNBack,
  generateNBackSequence,
  type NBackTrial,
} from "../lib/games/nBack";
import type { SessionCompletionPayload } from "../types/domain";

const STEP_MS = 2200;
const BLANK_MS = 500;

export function NBackGame() {
  const game = getGameById("n-back")!;
  const [nLevel, setNLevel] = useState<1 | 2 | 3>(1);
  const [running, setRunning] = useState(false);
  const [trials, setTrials] = useState<NBackTrial[]>([]);
  const [currentIdx, setCurrentIdx] = useState(-1);
  const [isBlank, setIsBlank] = useState(false);
  const [pressedCurrent, setPressedCurrent] = useState(false);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);

  const responsesRef = useRef<Map<number, boolean>>(new Map());
  const startedAtRef = useRef<number>(Date.now());
  const currentIdxRef = useRef<number>(-1);
  const runningRef = useRef(false);

  const totalTrials = 10 + nLevel;

  const markMatch = useCallback(() => {
    if (!runningRef.current) return;
    const idx = currentIdxRef.current;
    if (idx < nLevel) return;
    if (responsesRef.current.get(idx)) return;
    responsesRef.current.set(idx, true);
    setPressedCurrent(true);
  }, [nLevel]);

  useEffect(() => {
    if (!running) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.code === "Space") {
        e.preventDefault();
        markMatch();
      }
    };
    window.addEventListener("keydown", onKeyDown);
    return () => window.removeEventListener("keydown", onKeyDown);
  }, [running, markMatch]);

  useEffect(() => {
    if (!running || trials.length === 0) return;
    let active = true;
    let stepTimer: number | undefined;
    let blankTimer: number | undefined;

    function runTrial(idx: number) {
      if (!active) return;
      if (idx >= trials.length) {
        runningRef.current = false;
        setRunning(false);
        const result = evaluateNBack(trials, responsesRef.current, nLevel);
        const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
        setCompletion({
          gameId: game.id,
          score: result.score,
          accuracy: result.accuracy,
          durationSec,
          difficulty: nLevel === 1 ? "gentle" : nLevel === 2 ? "standard" : "deep",
          summaryLine: `Уровень ${nLevel}-Back: точность ${result.accuracy}%, совпадений найдено ${result.hits}, ложных нажатий ${result.falseAlarms}.`,
        });
        return;
      }

      currentIdxRef.current = idx;
      setCurrentIdx(idx);
      setIsBlank(false);
      setPressedCurrent(false);

      blankTimer = window.setTimeout(() => {
        if (active) setIsBlank(true);
      }, STEP_MS - BLANK_MS);

      stepTimer = window.setTimeout(() => {
        runTrial(idx + 1);
      }, STEP_MS);
    }

    runTrial(0);

    return () => {
      active = false;
      runningRef.current = false;
      if (stepTimer !== undefined) window.clearTimeout(stepTimer);
      if (blankTimer !== undefined) window.clearTimeout(blankTimer);
    };
  }, [running, trials, nLevel, game.id]);

  function startSession() {
    responsesRef.current = new Map();
    startedAtRef.current = Date.now();
    currentIdxRef.current = -1;
    runningRef.current = true;
    setCompletion(null);
    setTrials(generateNBackSequence(nLevel, totalTrials));
    setCurrentIdx(-1);
    setPressedCurrent(false);
    setRunning(true);
  }

  function finishEarly() {
    if (trials.length === 0) return;
    runningRef.current = false;
    setRunning(false);
    const seenTrials = trials.slice(0, Math.max(nLevel + 1, currentIdx + 1));
    const result = evaluateNBack(seenTrials, responsesRef.current, nLevel);
    const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
    setCompletion({
      gameId: game.id,
      score: result.score,
      accuracy: result.accuracy,
      durationSec,
      difficulty: nLevel === 1 ? "gentle" : nLevel === 2 ? "standard" : "deep",
      summaryLine: `Досрочное завершение (${nLevel}-Back): точность ${result.accuracy}%, совпадений ${result.hits}.`,
    });
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Сессия завершена">
        <MindfulPause completion={completion} onPlayAgain={startSession} />
      </GameShell>
    );
  }

  const activeTrial = currentIdx >= 0 ? trials[currentIdx] : undefined;
  const activePos = !isBlank && activeTrial ? activeTrial.position : -1;

  return (
    <GameShell
      game={game}
      progress={running && trials.length > 0 ? ((currentIdx + 1) / trials.length) * 100 : undefined}
      progressLabel={running ? `Шаг ${Math.max(1, currentIdx + 1)} из ${trials.length}` : undefined}
    >
      {!running ? (
        <div className="surface-card stack-lg">
          <p style={{ margin: 0, color: "var(--text-secondary)" }}>
            На сетке 3×3 по очереди загораются клетки. Нажмите «Совпадение» или клавишу{" "}
            <kbd style={{ padding: "0.1rem 0.4rem", border: "1px solid var(--border-strong)", borderRadius: "6px" }}>
              Space
            </kbd>
            , когда текущая позиция совпадает с той, что была <strong>N шагов назад</strong>.
          </p>

          <div className="stack-sm">
            <span style={{ fontSize: "0.88rem", fontWeight: 500 }}>Глубина памяти</span>
            <div className="segmented" role="group" aria-label="Выбор уровня N-Back">
              {([1, 2, 3] as const).map((level) => (
                <button
                  key={level}
                  type="button"
                  className={`seg-btn${nLevel === level ? " active" : ""}`}
                  aria-pressed={nLevel === level}
                  onClick={() => setNLevel(level)}
                >
                  {level}-Back
                </button>
              ))}
            </div>
          </div>

          <div>
            <button type="button" className="btn btn-primary" onClick={startSession}>
              Начать {nLevel}-Back
            </button>
          </div>
        </div>
      ) : (
        <div className="surface-card stack-lg" style={{ textAlign: "center" }}>
          <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
            {currentIdx < nLevel
              ? `Запоминайте первые позиции (нужно ещё ${nLevel - currentIdx})`
              : `Совпадает ли с позицией ${nLevel} ${nLevel === 1 ? "шаг" : "шага"} назад?`}
          </div>

          <div className="nback-grid" role="img" aria-label="Сетка N-Back 3 на 3">
            {Array.from({ length: 9 }).map((_, cellIdx) => (
              <div
                key={cellIdx}
                className={`nback-cell${activePos === cellIdx ? " active" : ""}`}
              />
            ))}
          </div>

          <div className="row-wrap" style={{ justifyContent: "center" }}>
            <button
              type="button"
              className={`btn ${pressedCurrent ? "btn-soft" : "btn-primary"}`}
              disabled={currentIdx < nLevel || pressedCurrent}
              onClick={markMatch}
            >
              {pressedCurrent ? "Зафиксировано" : "Совпадение (Space)"}
            </button>
            <button type="button" className="btn btn-ghost" onClick={finishEarly}>
              Завершить сейчас
            </button>
          </div>
        </div>
      )}
    </GameShell>
  );
}
