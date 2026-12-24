import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Shuffle } from "lucide-react";
import { CATEGORIES, GAMES, getCategoryBySlug } from "../data/catalog";
import { GameIcon } from "../components/GameIcon";
import { useSerein } from "../context/SereinContext";
import { calculateStreakDays } from "../lib/validation";
import type { CategorySlug } from "../types/domain";

export function DashboardPage() {
  const { state } = useSerein();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<"all" | CategorySlug>("all");

  const filteredGames = useMemo(() => {
    if (selectedCategory === "all") return GAMES;
    return GAMES.filter((g) => g.categorySlug === selectedCategory);
  }, [selectedCategory]);

  const todayIso = new Date().toISOString().slice(0, 10);
  const todayCount = useMemo(
    () => state.sessions.filter((s) => s.completedAt.startsWith(todayIso)).length,
    [state.sessions, todayIso],
  );
  const streak = useMemo(() => calculateStreakDays(state.sessions), [state.sessions]);

  function openRandomPractice() {
    const pool = filteredGames.length > 0 ? filteredGames : GAMES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) navigate(`/games/${pick.slug}`);
  }

  return (
    <div>
      <section className="hero-band">
        <div>
          <h1 className="hero-title">Пространство тихой ясности и практики</h1>
          <p className="hero-desc">
            Двенадцать коротких упражнений для внимания, памяти, логики и мягкой рефлексии. Без
            спешки, давящих таймеров и ярких вспышек ошибок.
          </p>
          <div className="hero-actions">
            <button type="button" className="btn btn-primary" onClick={openRandomPractice}>
              <Shuffle size={16} />
              Случайная практика
            </button>
            <Link to="/journal" className="btn btn-secondary">
              Открыть журнал
            </Link>
          </div>
        </div>

        <div className="hero-visual">
          <div className="hero-stat-panel">
            <div className="breath-orb-wrap">
              <div className="mini-orb" aria-hidden="true" />
              <div>
                <div style={{ fontWeight: 600, fontSize: "0.96rem" }}>Ритм дня</div>
                <div style={{ fontSize: "0.84rem", color: "var(--text-secondary)" }}>
                  Вдох 4 с, мягкий выдох 4 с
                </div>
              </div>
            </div>

            <div className="hero-metrics">
              <div>
                <div className="metric-value tabular">{todayCount}</div>
                <div className="metric-label">Сегодня</div>
              </div>
              <div>
                <div className="metric-value tabular">{streak} дн.</div>
                <div className="metric-label">Серия</div>
              </div>
            </div>
          </div>
        </div>
      </section>

      <div className="filter-strip" role="group" aria-label="Фильтр по категориям практик">
        <button
          type="button"
          className={`filter-pill${selectedCategory === "all" ? " active" : ""}`}
          aria-pressed={selectedCategory === "all"}
          onClick={() => setSelectedCategory("all")}
        >
          Все ({GAMES.length})
        </button>
        {CATEGORIES.map((category) => (
          <button
            key={category.id}
            type="button"
            className={`filter-pill${selectedCategory === category.slug ? " active" : ""}`}
            aria-pressed={selectedCategory === category.slug}
            onClick={() => setSelectedCategory(category.slug)}
          >
            {category.title}
          </button>
        ))}
      </div>

      <section className="games-grid" aria-label="Список практик">
        {filteredGames.map((game) => {
          const category = getCategoryBySlug(game.categorySlug);
          const count = state.sessions.filter((s) => s.gameId === game.id).length;
          return (
            <Link key={game.id} to={`/games/${game.slug}`} className="game-card" data-testid={`game-card-${game.slug}`}>
              <div className="stack-sm">
                <div className="game-card-top">
                  <span className="game-icon" aria-hidden="true">
                    <GameIcon name={game.iconName} />
                  </span>
                  <span className="category-chip">{category?.title ?? game.categorySlug}</span>
                </div>
                <div>
                  <h2 className="game-title">{game.title}</h2>
                  <p className="game-summary">{game.summary}</p>
                </div>
              </div>

              <div className="game-meta">
                <span>Около {game.estimatedMinutes} мин</span>
                <span className="tabular">{count > 0 ? `Пройдено: ${count}` : "Начать"}</span>
              </div>
            </Link>
          );
        })}
      </section>
    </div>
  );
}
