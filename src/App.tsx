import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { Layout } from "./components/Layout";
import { SereinProvider } from "./context/SereinContext";
import { AssociativeBridgesGame } from "./games/AssociativeBridgesGame";
import { BiasHuntGame } from "./games/BiasHuntGame";
import { ButterflyEffectGame } from "./games/ButterflyEffectGame";
import { MentalMathGame } from "./games/MentalMathGame";
import { MinimalMovesGame } from "./games/MinimalMovesGame";
import { NBackGame } from "./games/NBackGame";
import { ObserverGame } from "./games/ObserverGame";
import { ReframingGame } from "./games/ReframingGame";
import { SituationPuzzlesGame } from "./games/SituationPuzzlesGame";
import { SixHatsGame } from "./games/SixHatsGame";
import { StroopGame } from "./games/StroopGame";
import { TimeSlowdownGame } from "./games/TimeSlowdownGame";
import { DashboardPage } from "./pages/DashboardPage";
import { JournalPage } from "./pages/JournalPage";

export function App() {
  return (
    <SereinProvider>
      <BrowserRouter>
        <Layout>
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
        </Layout>
      </BrowserRouter>
    </SereinProvider>
  );
}

export default App;
