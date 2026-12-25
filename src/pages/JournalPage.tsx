import { useMemo } from "react";
import { Link } from "react-router-dom";
import { CATEGORIES, GAMES, getGameById } from "../data/catalog";
import { useSerein } from "../context/SereinContext";
import { calculateStreakDays } from "../lib/validation";

export function JournalPage() {
  const { state } = useSerein();

  const totalSessions = state.sessions.length;
  const streak = useMemo(() => calculateStreakDays(state.sessions), [state.sessions]);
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

  const categoryCounts = useMemo(() => {
    const counts = new Map<string, number>();
    for (const s of state.sessions) {
      const g = getGameById(s.gameId);
      if (!g) continue;
      counts.set(g.categorySlug, (counts.get(g.categorySlug) ?? 0) + 1);
    }
    return counts;
  }, [state.sessions]);

  const maxCatCount = Math.max(1, ...Array.from(categoryCounts.values()));

  function formatDate(iso: string): string {
    try {
      return new Intl.DateTimeFormat("ru-RU", {
        day: "numeric",
        month: "short",
        hour: "2-digit",
        minute: "2-digit",
      }).format(new Date(iso));
    } catch {
      return iso.slice(0, 10);
    }
  }

  return (
    <div className="page-container">
    <div className="stack-lg">
      <div className="row-between">
        <div>
          <h1 className="game-shell-title">Журнал практики и рефлексии</h1>
          <p className="game-shell-subtitle">
            Спокойная летопись сессий, заметок, ассоциативных мостов и разборов.
          </p>
        </div>
        <Link to="/" className="btn btn-secondary">
          К практикам
        </Link>
      </div>

      <section className="stats-grid" aria-label="Сводная статистика">
        <div className="stat-tile">
          <div className="metric-value tabular">{totalSessions}</div>
          <div className="metric-label">Завершённых сессий</div>
        </div>
        <div className="stat-tile">
          <div className="metric-value tabular">{streak} дн.</div>
          <div className="metric-label">Текущая серия</div>
        </div>
        <div className="stat-tile">
          <div className="metric-value tabular">{avgAccuracy !== null ? `${avgAccuracy}%` : "—"}</div>
          <div className="metric-label">Средняя точность</div>
        </div>
        <div className="stat-tile">
          <div className="metric-value tabular">{totalMinutes} мин</div>
          <div className="metric-label">Времени в практике</div>
        </div>
      </section>

      <section className="surface-card stack-md">
        <h2 style={{ margin: 0, fontSize: "1.12rem", fontWeight: 600 }}>Баланс по направлениям</h2>
        <div className="stack-sm">
          {CATEGORIES.map((category) => {
            const count = categoryCounts.get(category.slug) ?? 0;
            const pct = (count / maxCatCount) * 100;
            return (
              <div key={category.id} className="balance-row">
                <span>{category.title}</span>
                <div className="progress-track">
                  <div className="progress-fill" style={{ width: `${pct}%` }} />
                </div>
                <span className="tabular" style={{ textAlign: "right", color: "var(--text-muted)" }}>
                  {count}
                </span>
              </div>
            );
          })}
        </div>
      </section>

      <section className="stack-md">
        <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 600 }}>Заметки после пауз</h2>
        {state.reflections.length === 0 ? (
          <div className="journal-entry stack-sm" style={{ color: "var(--text-secondary)" }}>
            <p style={{ margin: 0 }}>
              Пока здесь пусто. После любой практики можно оставить пару слов на экране осознанной паузы.
            </p>
            <div>
              <Link to="/" className="btn btn-secondary btn-sm">
                Перейти к практикам
              </Link>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            {state.reflections.map((entry) => (
              <article key={entry.id} className="journal-entry stack-sm">
                <div className="row-between" style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  <span>{formatDate(entry.createdAt)}</span>
                  {entry.moodRating !== null && (
                    <span className="chip tabular">Спокойствие: {entry.moodRating}/5</span>
                  )}
                </div>
                <div style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>{entry.promptText}</div>
                <p className="serif" style={{ margin: 0, fontSize: "1.02rem" }}>
                  {entry.responseText}
                </p>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="stack-md">
        <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 600 }}>Ассоциативные мосты</h2>
        {state.bridges.length === 0 ? (
          <div className="journal-entry stack-sm" style={{ color: "var(--text-secondary)" }}>
            <p style={{ margin: 0 }}>
              Сохранённых цепочек пока нет. Попробуйте соединить два понятия в практике «Ассоциативные мосты».
            </p>
            <div>
              <Link to="/games/associative-bridges" className="btn btn-secondary btn-sm">
                Открыть «Ассоциативные мосты»
              </Link>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            {state.bridges.map((bridge) => (
              <article key={bridge.id} className="journal-entry stack-sm">
                <div className="row-between" style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                  <strong>{bridge.startConcept} → {bridge.endConcept}</strong>
                  <span>{formatDate(bridge.createdAt)}</span>
                </div>
                <div className="row-wrap">
                  <span className="chip">{bridge.startConcept}</span>
                  {bridge.steps.map((step, i) => (
                    <span key={`${bridge.id}-${i}`} className="chip yes">{step}</span>
                  ))}
                  <span className="chip">{bridge.endConcept}</span>
                </div>
              </article>
            ))}
          </div>
        )}
      </section>

      <section className="stack-md">
        <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 600 }}>Разборы и переформулировки</h2>
        {state.artifacts.length === 0 ? (
          <div className="journal-entry stack-sm" style={{ color: "var(--text-secondary)" }}>
            <p style={{ margin: 0 }}>
              Здесь появятся ваши записи из «Рефрейминга», «Эффекта бабочки» и «Шести шляп».
            </p>
            <div>
              <Link to="/games/reframing" className="btn btn-secondary btn-sm">
                Начать «Рефрейминг»
              </Link>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            {state.artifacts.map((art) => {
              const game = GAMES.find((g) => g.id === art.gameId);
              return (
                <article key={art.id} className="journal-entry stack-sm">
                  <div className="row-between" style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                    <span className="category-chip">{game?.title ?? art.gameId}</span>
                    <span>{formatDate(art.createdAt)}</span>
                  </div>
                  <div style={{ fontWeight: 600 }}>{art.title}</div>
                  {art.summary && (
                    <p style={{ margin: 0, fontSize: "0.92rem", color: "var(--text-secondary)" }}>
                      {art.summary}
                    </p>
                  )}
                  <div className="stack-sm">
                    {art.items.map((item, idx) => (
                      <div key={`${art.id}-${idx}`} style={{ fontSize: "0.9rem", color: "var(--text-secondary)" }}>
                        <strong style={{ color: "var(--text-primary)" }}>{item.key}:</strong> {item.content}
                      </div>
                    ))}
                  </div>
                </article>
              );
            })}
          </div>
        )}
      </section>

      <section className="stack-md">
        <h2 style={{ margin: 0, fontSize: "1.15rem", fontWeight: 600 }}>Последние сессии</h2>
        {state.sessions.length === 0 ? (
          <div className="journal-entry stack-sm" style={{ color: "var(--text-secondary)" }}>
            <p style={{ margin: 0 }}>
              История сессий появится после первого завершения любой практики.
            </p>
            <div>
              <Link to="/" className="btn btn-secondary btn-sm">
                Выбрать практику
              </Link>
            </div>
          </div>
        ) : (
          <div className="stack-sm">
            {state.sessions.slice(0, 20).map((s) => {
              const game = getGameById(s.gameId);
              return (
                <div key={s.id} className="journal-entry row-between">
                  <div>
                    <div style={{ fontWeight: 600 }}>{game?.title ?? s.gameId}</div>
                    <div style={{ fontSize: "0.82rem", color: "var(--text-muted)" }}>
                      {formatDate(s.completedAt)}
                    </div>
                  </div>
                  <div className="row-wrap tabular" style={{ fontSize: "0.88rem", color: "var(--text-secondary)" }}>
                    {s.accuracy !== null && <span className="chip">{Math.round(s.accuracy)}%</span>}
                    <span className="chip">{s.durationSec} с</span>
                  </div>
                </div>
              );
            })}
          </div>
        )}
      </section>
    </div>
    </div>
  );
}
