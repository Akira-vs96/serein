import { Link, useLocation } from "react-router-dom";
import { Moon, Sun } from "lucide-react";
import type { ReactNode } from "react";
import { useSerein } from "../context/SereinContext";

export function Layout({ children }: { children: ReactNode }) {
  const { state, syncMode, toggleTheme } = useSerein();
  const location = useLocation();
  const isJournal = location.pathname.startsWith("/journal");

  return (
    <div className="app-shell">
      <header className="top-bar">
        <div className="top-bar-inner">
          <Link to="/" className="brand" aria-label="Serein — на главную">
            <span className="brand-mark" aria-hidden="true">
              <svg width="16" height="16" viewBox="0 0 24 24" fill="none">
                <circle cx="12" cy="12" r="8.5" stroke="currentColor" strokeWidth="1.8" strokeOpacity="0.45" />
                <circle cx="12" cy="12" r="4.5" stroke="currentColor" strokeWidth="2" />
                <circle cx="12" cy="12" r="1.5" fill="currentColor" />
              </svg>
            </span>
            <span>Serein</span>
          </Link>

          <nav className="nav-group" aria-label="Основная навигация">
            <Link to="/" className={`nav-link${!isJournal ? " active" : ""}`}>
              Практики
            </Link>
            <Link to="/journal" className={`nav-link${isJournal ? " active" : ""}`}>
              Журнал
            </Link>
          </nav>

          <div className="top-actions">
            <span
              className="sync-badge"
              title={
                syncMode === "cloud"
                  ? "Синхронизация с Cloudflare D1 активна"
                  : "Локальное хранилище активно"
              }
            >
              <span className="sync-dot" aria-hidden="true" />
              {syncMode === "cloud" ? "Облако D1" : "Локально"}
            </span>
            <button
              type="button"
              className="icon-btn"
              onClick={toggleTheme}
              aria-label={
                state.theme === "light" ? "Переключить на тёмную тему" : "Переключить на светлую тему"
              }
            >
              {state.theme === "light" ? <Moon size={17} /> : <Sun size={17} />}
            </button>
          </div>
        </div>
      </header>

      <main className="main-container">{children}</main>

      <footer className="app-footer">
        Serein — спокойное пространство для внимания, памяти и ясности мысли.
      </footer>
    </div>
  );
}
