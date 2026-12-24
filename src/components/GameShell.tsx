import { ArrowLeft } from "lucide-react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { getCategoryBySlug } from "../data/catalog";
import type { GameDefinition } from "../types/domain";

interface GameShellProps {
  game: GameDefinition;
  progress?: number;
  progressLabel?: string;
  children: ReactNode;
}

export function GameShell({ game, progress, progressLabel, children }: GameShellProps) {
  const category = getCategoryBySlug(game.categorySlug);

  return (
    <div className="page-container">
      <section className="game-shell">
        <div className="game-shell-header">
          <div className="game-shell-top">
            <Link to="/" className="back-link">
              <ArrowLeft size={16} />
              К списку практик
            </Link>
            <span className="category-chip">{category?.title ?? game.categorySlug}</span>
          </div>

          <h1 className="game-shell-title">{game.title}</h1>
          <p className="game-shell-subtitle">{game.summary}</p>

          {typeof progress === "number" && (
            <div className="stack-sm">
              {progressLabel && (
                <span style={{ fontSize: "0.92rem", color: "var(--text-muted)" }} className="tabular">
                  {progressLabel}
                </span>
              )}
              <div
                className="progress-track"
                role="progressbar"
                aria-valuenow={Math.round(progress)}
                aria-valuemin={0}
                aria-valuemax={100}
              >
                <div
                  className="progress-fill"
                  style={{ width: `${Math.max(0, Math.min(100, progress))}%` }}
                />
              </div>
            </div>
          )}
        </div>

        {children}
      </section>
    </div>
  );
}
