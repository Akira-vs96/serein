import { useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { Shuffle } from "lucide-react";
import { CATEGORIES, GAMES, getCategoryBySlug } from "../data/catalog";
import { GameIcon } from "../components/GameIcon";
import { useSerein } from "../context/SereinContext";
import { calculateStreakDays, toLocalDateKey } from "../lib/validation";
import type { CategorySlug } from "../types/domain";

const DAY_LABELS = ["Пн", "Вт", "Ср", "Чт", "Пт", "Сб", "Вс"] as const;

export function DashboardPage() {
  const { state } = useSerein();
  const navigate = useNavigate();
  const [selectedCategory, setSelectedCategory] = useState<"all" | CategorySlug>("all");

  const filteredGames = useMemo(() => {
    if (selectedCategory === "all") return GAMES;
    return GAMES.filter((g) => g.categorySlug === selectedCategory);
  }, [selectedCategory]);

  const todayKey = toLocalDateKey(new Date());
  const todayCount = useMemo(
    () => state.sessions.filter((s) => toLocalDateKey(s.completedAt) === todayKey).length,
    [state.sessions, todayKey],
  );
  const streak = useMemo(() => calculateStreakDays(state.sessions), [state.sessions]);
  const totalSessions = state.sessions.length;
  const totalMinutes = useMemo(
    () => Math.round(state.sessions.reduce((acc, s) => acc + s.durationSec, 0) / 60),
    [state.sessions],
  );
  const avgAccuracy = useMemo(() => {
    const withAcc = state.sessions.filter((s) => typeof s.accuracy === "number");
    if (withAcc.length === 0) return null;
    const sum = withAcc.reduce((acc, s) => acc + (s.accuracy ?? 0), 0);
    return Math.round(sum / withAcc.length);
  }, [state.sessions]);

  const exploredGamesCount = useMemo(() => {
    const unique = new Set(state.sessions.map((s) => s.gameId));
    return unique.size;
  }, [state.sessions]);

  const weeklyActivity = useMemo(() => {
    const result: { label: string; iso: string; count: number }[] = [];
    const now = new Date();
    const todayStart = new Date(now.getFullYear(), now.getMonth(), now.getDate());
    const countsByDay = new Map<string, number>();
    for (const s of state.sessions) {
      const key = toLocalDateKey(s.completedAt);
      countsByDay.set(key, (countsByDay.get(key) ?? 0) + 1);
    }
    for (let offset = 6; offset >= 0; offset -= 1) {
      const d = new Date(todayStart);
      d.setDate(todayStart.getDate() - offset);
      const iso = toLocalDateKey(d);
      const dayIdx = (d.getDay() + 6) % 7;
      result.push({ label: DAY_LABELS[dayIdx] ?? "", iso, count: countsByDay.get(iso) ?? 0 });
    }
    return result;
  }, [state.sessions]);

  const maxWeekCount = Math.max(1, ...weeklyActivity.map((d) => d.count));

  const rings = [
    {
      id: "today",
      label: "Сегодня",
      value: `${todayCount} / 3`,
      pct: Math.min(100, Math.round((todayCount / 3) * 100)),
    },
    {
      id: "accuracy",
      label: "Точность",
      value: avgAccuracy !== null ? `${avgAccuracy}%` : "—",
      pct: avgAccuracy ?? 0,
    },
    {
      id: "explored",
      label: "Игр освоено",
      value: `${exploredGamesCount} / ${GAMES.length}`,
      pct: Math.round((exploredGamesCount / GAMES.length) * 100),
    },
  ];

  function openRandomPractice() {
    const pool = filteredGames.length > 0 ? filteredGames : GAMES;
    const pick = pool[Math.floor(Math.random() * pool.length)];
    if (pick) navigate(`/games/${pick.slug}`);
  }

  function formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "short",
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  }

  return (
    <div>
      {/* Deep Forest Top Band — Botanical Studio (#11) */}
      <section className="hero-forest-band" aria-label="Вступительный блок">
        <div className="hero-forest-inner">
          <div>
            <div className="hero-eyebrow">Ботаническая студия тихого внимания</div>
            <h1 className="hero-title">Пространство тихой ясности и практики</h1>
            <p className="hero-desc">
              Двенадцать коротких упражнений для внимания, памяти, логики и мягкой рефлексии. Без
              спешки, давящих таймеров и визуального шума.
            </p>
            <div className="hero-actions">
              <button
                type="button"
                className="btn btn-forest-primary"
                onClick={openRandomPractice}
              >
                <Shuffle size={16} />
                Случайная практика
              </button>
              <Link to="/journal" className="btn btn-forest-outline">
                Открыть журнал
              </Link>
            </div>

            <div className="hero-meta-strip" aria-label="Краткий статус">
              <div>
                <div className="hero-meta-value tabular">{todayCount}</div>
                <div className="hero-meta-label">Сегодня</div>
              </div>
              <div>
                <div className="hero-meta-value tabular">{streak} дн.</div>
                <div className="hero-meta-label">Серия</div>
              </div>
              <div>
                <div className="hero-meta-value tabular">{totalSessions}</div>
                <div className="hero-meta-label">Всего сессий</div>
              </div>
            </div>
          </div>

          <div className="hero-botanical-wrap" aria-hidden="true">
            <svg className="hero-botanical-svg" viewBox="0 0 220 220" fill="none">
              <circle cx="110" cy="110" r="96" stroke="currentColor" strokeOpacity="0.34" strokeWidth="1" />
              <circle cx="110" cy="110" r="70" stroke="currentColor" strokeOpacity="0.22" strokeWidth="1" strokeDasharray="3 6" />
              <path
                d="M110 174V46M110 140C82 135 66 117 66 90C90 95 106 111 110 140ZM110 112C138 107 154 89 154 62C130 67 114 83 110 112ZM110 82C94 79 84 68 84 52C98 55 108 65 110 82Z"
                stroke="currentColor"
                strokeWidth="1.5"
                strokeLinecap="round"
                strokeLinejoin="round"
              />
            </svg>
            <span className="hero-breath-caption">Ритм дня: вдох 4 с · выдох 4 с</span>
          </div>
        </div>
      </section>

      {/* Clean Monochrome Lower Workspace — Monochrome Focus (#9) */}
      <div className="page-container">
        <div className="catalog-header">
          <div>
            <h2 className="section-title">Каталог практик</h2>
            <p className="section-subtitle">
              12 спокойных дисциплин по пяти направлениям мышления и осознанности
            </p>
          </div>
        </div>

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
            const progressPct = Math.min(100, count * 20);
            return (
              <Link
                key={game.id}
                to={`/games/${game.slug}`}
                className="game-card"
                data-testid={`game-card-${game.slug}`}
              >
                <div className="stack-sm">
                  <div className="game-card-top">
                    <span className="game-icon" aria-hidden="true">
                      <GameIcon name={game.iconName} />
                    </span>
                    <span className="category-chip">{category?.title ?? game.categorySlug}</span>
                  </div>
                  <div>
                    <h3 className="game-title">{game.title}</h3>
                    <p className="game-summary">{game.summary}</p>
                  </div>
                </div>

                <div className="stack-sm" style={{ gap: "0.5rem" }}>
                  <div className="game-mini-bar" aria-hidden="true">
                    <div className="game-mini-fill" style={{ width: `${progressPct}%` }} />
                  </div>
                  <div className="game-meta">
                    <span className="tabular">{game.estimatedMinutes} мин</span>
                    <span className="tabular">{count > 0 ? `Пройдено: ${count}` : "Начать"}</span>
                  </div>
                </div>
              </Link>
            );
          })}
        </section>

        {/* Stats & Reflections Overview */}
        <section className="dashboard-insights" data-testid="dashboard-stats" aria-label="Статистика и журнал рефлексии">
          <div className="row-between">
            <div>
              <h2 className="section-title">Статистика и журнал рефлексии</h2>
              <p className="section-subtitle">
                Спокойный ритм практики за последние 7 дней и недавние заметки после пауз
              </p>
            </div>
            <Link to="/journal" className="btn btn-secondary btn-sm">
              Весь журнал
            </Link>
          </div>

          <div className="insights-grid">
            <div className="surface-card stack-md">
              <div className="rings-row">
                {rings.map((ring) => {
                  const r = 24;
                  const circ = 2 * Math.PI * r;
                  const offset = circ * (1 - ring.pct / 100);
                  return (
                    <div key={ring.id} className="ring-tile">
                      <div className="ring-svg-wrap">
                        <svg width="58" height="58" viewBox="0 0 58 58" aria-hidden="true">
                          <circle cx="29" cy="29" r={r} fill="none" stroke="var(--border)" strokeWidth="4" />
                          <circle
                            cx="29"
                            cy="29"
                            r={r}
                            fill="none"
                            stroke="var(--accent)"
                            strokeWidth="4"
                            strokeLinecap="round"
                            strokeDasharray={circ}
                            strokeDashoffset={offset}
                            transform="rotate(-90 29 29)"
                          />
                        </svg>
                        <span className="ring-center-label tabular">{ring.pct}%</span>
                      </div>
                      <div className="tabular" style={{ fontSize: "0.88rem", fontWeight: 600 }}>
                        {ring.value}
                      </div>
                      <div style={{ fontSize: "0.75rem", color: "var(--text-muted)" }}>
                        {ring.label}
                      </div>
                    </div>
                  );
                })}
              </div>

              <div className="row-between" style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                <span>Активность за 7 дней</span>
                <span className="tabular">{totalMinutes} мин всего</span>
              </div>

              <div className="week-chart" aria-label="График сессий за 7 дней">
                {weeklyActivity.map((day) => {
                  const heightPct = day.count > 0 ? Math.max(14, Math.round((day.count / maxWeekCount) * 100)) : 4;
                  return (
                    <div key={day.iso} className="week-bar-col">
                      <span className="week-bar-val tabular">{day.count}</span>
                      <div className="week-bar-track">
                        <div
                          className={`week-bar-fill${day.count > 0 ? " active" : ""}`}
                          style={{ height: `${heightPct}%` }}
                        />
                      </div>
                      <span className="week-bar-day">{day.label}</span>
                    </div>
                  );
                })}
              </div>
            </div>

            <div className="surface-card stack-md">
              <div className="row-between">
                <h3 style={{ margin: 0, fontSize: "1.02rem", fontWeight: 600 }}>
                  Последние заметки
                </h3>
                <span className="tabular" style={{ fontSize: "0.8rem", color: "var(--text-muted)" }}>
                  {state.reflections.length} всего
                </span>
              </div>

              {state.reflections.length === 0 ? (
                <div className="reflection-preview" style={{ color: "var(--text-secondary)", fontSize: "0.9rem" }}>
                  После любой игровой сессии откроется экран осознанной паузы на 5 секунд. Там можно
                  оставить короткую заметку — она сохранится здесь и в журнале.
                </div>
              ) : (
                <div className="stack-sm">
                  {state.reflections.slice(0, 3).map((entry) => (
                    <article key={entry.id} className="reflection-preview stack-sm" style={{ gap: "0.35rem" }}>
                      <div className="row-between" style={{ fontSize: "0.76rem", color: "var(--text-muted)" }}>
                        <span className="tabular">{formatDate(entry.createdAt)}</span>
                        {entry.moodRating !== null && (
                          <span className="tabular">Спокойствие: {entry.moodRating}/5</span>
                        )}
                      </div>
                      <div style={{ fontSize: "0.82rem", color: "var(--text-secondary)" }}>
                        {entry.promptText}
                      </div>
                      <p className="serif" style={{ margin: 0, fontSize: "0.98rem", color: "var(--text-primary)" }}>
                        {entry.responseText}
                      </p>
                    </article>
                  ))}
                </div>
              )}
            </div>
          </div>
        </section>
      </div>
    </div>
  );
}
