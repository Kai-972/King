import React from "react";
import { BrowserRouter, Navigate, Route, Routes } from "react-router-dom";
import { WalletProviders } from "./components/WalletProviders";
import { LiveKingProvider } from "./data/LiveKingContext";
import { Layout } from "./components/Layout";
import { PlayPage } from "./pages/PlayPage";
import { LearnPage } from "./pages/LearnPage";
import { MatchPage } from "./pages/MatchPage";
import { ResultPage } from "./pages/ResultPage";
import { ReplayPage } from "./pages/ReplayPage";
import { RewardsPage } from "./pages/RewardsPage";
import { HistoryPage } from "./pages/HistoryPage";
import { RoomsPage } from "./pages/RoomsPage";
import { CreatePage } from "./pages/CreatePage";
import { JoinPage } from "./pages/JoinPage";
import { LobbyPage } from "./pages/LobbyPage";
import { OpeningPage } from "./pages/OpeningPage";
import { WatchPage } from "./pages/WatchPage";
import { PracticePage } from "./pages/PracticePage";
import { ProfilePage } from "./pages/ProfilePage";

export function App() {
  return (
    <WalletProviders>
      <LiveKingProvider>
        <BrowserRouter>
          <Layout>
            <Routes>
              <Route path="/" element={<PlayPage />} />
              <Route path="/play" element={<PlayPage />} />
              <Route path="/learn" element={<LearnPage />} />
              <Route path="/match/:id" element={<MatchPage />} />
              <Route path="/match" element={<Navigate to="/match/fixture-a" replace />} />
              <Route path="/result/:id" element={<ResultPage />} />
              <Route path="/result" element={<Navigate to="/result/fixture-a" replace />} />
              <Route path="/replay/:id" element={<ReplayPage />} />
              <Route path="/replay" element={<Navigate to="/replay/fixture-a" replace />} />
              <Route path="/rewards" element={<RewardsPage />} />
              <Route path="/rewards/:id" element={<RewardsPage />} />
              <Route path="/history" element={<HistoryPage />} />
              <Route path="/rooms" element={<RoomsPage />} />
              <Route path="/create" element={<CreatePage />} />
              <Route path="/join/:code" element={<JoinPage />} />
              <Route path="/room/:id" element={<LobbyPage />} />
              <Route path="/room/:id/open" element={<OpeningPage />} />
              <Route path="/watch/:id" element={<WatchPage />} />
              <Route path="/practice" element={<PracticePage />} />
              <Route path="/profile" element={<ProfilePage />} />
              <Route path="*" element={<Navigate to="/" replace />} />
            </Routes>
          </Layout>
        </BrowserRouter>
      </LiveKingProvider>
    </WalletProviders>
  );
}
