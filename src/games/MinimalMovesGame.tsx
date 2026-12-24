import { useRef, useState } from "react";
import { RotateCcw } from "lucide-react";
import { GameShell } from "../components/GameShell";
import { MindfulPause } from "../components/MindfulPause";
import { getGameById } from "../data/catalog";
import {
  applyMove,
  createInitialTowers,
  isTowersSolved,
  optimalMoves,
  type PegState,
} from "../lib/games/hanoi";
import type { SessionCompletionPayload } from "../types/domain";

const PEG_LABELS = ["Стержень A", "Стержень B", "Стержень C"];

export function MinimalMovesGame() {
  const game = getGameById("minimal-moves")!;
  const [diskCount, setDiskCount] = useState<number>(3);
  const [towers, setTowers] = useState<PegState>(() => createInitialTowers(3));
  const [selectedPeg, setSelectedPeg] = useState<number | null>(null);
  const [moves, setMoves] = useState(0);
  const [firstClickMade, setFirstClickMade] = useState(false);
  const [hint, setHint] = useState<string | null>(null);
  const [completion, setCompletion] = useState<SessionCompletionPayload | null>(null);
  const startedAtRef = useRef<number>(Date.now());

  const bestMoves = optimalMoves(diskCount);

  function resetBoard(nextCount = diskCount) {
    startedAtRef.current = Date.now();
    setDiskCount(nextCount);
    setTowers(createInitialTowers(nextCount));
    setSelectedPeg(null);
    setMoves(0);
    setFirstClickMade(false);
    setHint(null);
    setCompletion(null);
  }

  function handlePegClick(pegIdx: number) {
    setFirstClickMade(true);
    setHint(null);

    if (selectedPeg === null) {
      if ((towers[pegIdx]?.length ?? 0) === 0) {
        setHint("Этот стержень пуст. Сначала выберите стержень с диском.");
        return;
      }
      setSelectedPeg(pegIdx);
      return;
    }

    if (selectedPeg === pegIdx) {
      setSelectedPeg(null);
      return;
    }

    const res = applyMove(towers, selectedPeg, pegIdx);
    if (!res.ok) {
      setHint(res.reason ?? "Этот ход недопустим.");
      setSelectedPeg(null);
      return;
    }

    const nextMoves = moves + 1;
    setTowers(res.state);
    setMoves(nextMoves);
    setSelectedPeg(null);

    if (isTowersSolved(res.state, diskCount)) {
      const durationSec = Math.max(1, Math.round((Date.now() - startedAtRef.current) / 1000));
      const accuracy = Math.min(100, Math.round((bestMoves / nextMoves) * 100));
      setCompletion({
        gameId: game.id,
        score: accuracy,
        accuracy,
        durationSec,
        difficulty: diskCount === 3 ? "gentle" : diskCount === 4 ? "standard" : "deep",
        summaryLine: `Башня собрана за ${nextMoves} ходов (минимум для ${diskCount} дисков: ${bestMoves}).`,
      });
    }
  }

  if (completion) {
    return (
      <GameShell game={game} progress={100} progressLabel="Маршрут завершён">
        <MindfulPause completion={completion} onPlayAgain={() => resetBoard(diskCount)} />
      </GameShell>
    );
  }

  return (
    <GameShell game={game}>
      <div className="surface-card stack-lg">
        <div className="row-between">
          <div className="segmented" role="group" aria-label="Количество дисков">
            {[3, 4, 5].map((count) => (
              <button
                key={count}
                type="button"
                className={`seg-btn tabular${diskCount === count ? " active" : ""}`}
                aria-pressed={diskCount === count}
                onClick={() => resetBoard(count)}
              >
                {count} {count === 5 ? "дисков" : "диска"}
              </button>
            ))}
          </div>

          <button type="button" className="btn btn-ghost btn-sm" onClick={() => resetBoard(diskCount)}>
            <RotateCcw size={15} />
            Сначала
          </button>
        </div>

        {!firstClickMade && (
          <div className="feedback-banner notice" data-testid="hanoi-think-banner">
            Продумай перед первым кликом: цель — перенести все диски на стержень C за{" "}
            <strong className="tabular">{bestMoves}</strong> ходов. Больший диск нельзя класть на
            меньший.
          </div>
        )}

        <div className="row-between tabular" style={{ fontSize: "1.04rem", fontWeight: 500, color: "var(--text-secondary)" }}>
          <span data-testid="hanoi-moves">Ходов: {moves}</span>
          <span>Минимум: {bestMoves}</span>
        </div>

        <div className="hanoi-board">
          {towers.map((peg, pegIdx) => {
            const isSelected = selectedPeg === pegIdx;
            const visualDisks = [...peg].reverse();
            return (
              <div key={pegIdx}>
                <button
                  type="button"
                  className={`peg-btn${isSelected ? " selected" : ""}`}
                  style={{ width: "100%" }}
                  data-testid={`hanoi-peg-${pegIdx}`}
                  aria-label={`${PEG_LABELS[pegIdx]}, дисков: ${peg.length}`}
                  aria-pressed={isSelected}
                  onClick={() => handlePegClick(pegIdx)}
                >
                  {visualDisks.map((diskSize, vIdx) => {
                    const widthPct = 32 + (diskSize / diskCount) * 62;
                    const isTop = vIdx === 0 && isSelected;
                    return (
                      <div
                        key={diskSize}
                        className={`hanoi-disk${isTop ? " top-selected" : ""}`}
                        style={{ width: `${widthPct}%` }}
                      >
                        {diskSize}
                      </div>
                    );
                  })}
                </button>
                <div className="peg-label">{PEG_LABELS[pegIdx]}</div>
              </div>
            );
          })}
        </div>

        {hint && (
          <div className="feedback-banner gentle-error" role="alert" data-testid="hanoi-error">
            {hint}
          </div>
        )}
      </div>
    </GameShell>
  );
}
