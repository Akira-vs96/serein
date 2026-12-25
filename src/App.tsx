import { lazy, Suspense } from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { ErrorBoundary } from "./components/ErrorBoundary";
import { Layout } from "./components/Layout";
import { SereinProvider } from "./context/SereinContext";
import { DashboardPage } from "./pages/DashboardPage";

const JournalPage = lazy(() =>
  import("./pages/JournalPage").then((m) => ({ default: m.JournalPage })),
);
const AssociativeBridgesGame = lazy(() =>
  import("./games/AssociativeBridgesGame").then((m) => ({ default: m.AssociativeBridgesGame })),
);
const BiasHuntGame = lazy(() =>
  import("./games/BiasHuntGame").then((m) => ({ default: m.BiasHuntGame })),
);
const ButterflyEffectGame = lazy(() =>
  import("./games/ButterflyEffectGame").then((m) => ({ default: m.ButterflyEffectGame })),
);
const MentalMathGame = lazy(() =>
  import("./games/MentalMathGame").then((m) => ({ default: m.MentalMathGame })),
);
const MinimalMovesGame = lazy(() =>
  import("./games/MinimalMovesGame").then((m) => ({ default: m.MinimalMovesGame })),
);
const NBackGame = lazy(() =>
  import("./games/NBackGame").then((m) => ({ default: m.NBackGame })),
);
const ObserverGame = lazy(() =>
  import("./games/ObserverGame").then((m) => ({ default: m.ObserverGame })),
);
const ReframingGame = lazy(() =>
  import("./games/ReframingGame").then((m) => ({ default: m.ReframingGame })),
);
const SituationPuzzlesGame = lazy(() =>
  import("./games/SituationPuzzlesGame").then((m) => ({ default: m.SituationPuzzlesGame })),
);
const SixHatsGame = lazy(() =>
  import("./games/SixHatsGame").then((m) => ({ default: m.SixHatsGame })),
);
const StroopGame = lazy(() =>
  import("./games/StroopGame").then((m) => ({ default: m.StroopGame })),
);
const TimeSlowdownGame = lazy(() =>
  import("./games/TimeSlowdownGame").then((m) => ({ default: m.TimeSlowdownGame })),
);

function PageLoader() {
  return (
    <div className="page-container">
      <div
        className="surface-card stack-sm"
        role="status"
        aria-live="polite"
        style={{ maxWidth: 920, margin: "0 auto", color: "var(--text-secondary)" }}
      >
        Загрузка практики…
      </div>
    </div>
  );
}

export function App() {
  return (
    <SereinProvider>
      <BrowserRouter>
        <Layout>
          <ErrorBoundary>
            <Suspense fallback={<PageLoader />}>
              <Routes>
                <Route path="/" element={<DashboardPage />} />
                <Route path="/journal" element={<JournalPage />} />
                <Route path="/games/mental-math" element={<MentalMathGame />} />
                <Route path="/games/n-back" element={<NBackGame />} />
                <Route path="/games/stroop" element={<StroopGame />} />
                <Route path="/games/bias-hunt" element={<BiasHuntGame />} />
                <Route path="/games/associative-bridges" element={<AssociativeBridgesGame />} />
                <Route path="/games/situation-puzzles" element={<SituationPuzzlesGame />} />
                <Route path="/games/observer" element={<ObserverGame />} />
                <Route path="/games/time-slowdown" element={<TimeSlowdownGame />} />
                <Route path="/games/reframing" element={<ReframingGame />} />
                <Route path="/games/butterfly-effect" element={<ButterflyEffectGame />} />
                <Route path="/games/six-hats" element={<SixHatsGame />} />
                <Route path="/games/minimal-moves" element={<MinimalMovesGame />} />
                <Route path="*" element={<Navigate to="/" replace />} />
              </Routes>
            </Suspense>
          </ErrorBoundary>
        </Layout>
      </BrowserRouter>
    </SereinProvider>
  );
}

export default App;
