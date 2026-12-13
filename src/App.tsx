import "./App.css";
import { Box } from "@mui/material";
import { Header } from "./components/Header/Header";
import { Routes, Route, useMatch } from "react-router-dom";
import { Statistics } from "./pages/Statistics/Statistics";
import { Bets } from "./pages/Bets/Bets";
import { Budget } from "./pages/Budget/Budget";
import { Football } from "./pages/Football/Football";
import { FootballTeam } from "./pages/FootballTeam/FootballTeam";
import { FootballMatch } from "./pages/FootballMatch/FootballMatch";
import { FootballPlayedMatch } from "./pages/FootballPlayedMatch/FootballPlayedMatch";
import { ROUTES } from "./constants/routes.consts";

const HEADER_OFFSET_PT = "110px";
const CONTENT_MAX_WIDTH = 1280;
/** Отступ контента под шапкой */
const CONTENT_TOP_GAP = "32px";

function App() {
  // Страницам матча и команды (широкие таблицы) нужна вся ширина экрана
  const isMatchPage = Boolean(useMatch(ROUTES.FOOTBALL_MATCH));
  const isTeamPage = Boolean(useMatch(ROUTES.FOOTBALL_TEAM));
  const isPlayedMatchPage = Boolean(useMatch(ROUTES.FOOTBALL_PLAYED_MATCH));
  const isFullWidth = isMatchPage || isTeamPage || isPlayedMatchPage;

  return (
    <Box sx={{ minHeight: "100vh", bgcolor: "background.default" }}>
      <Header />
      <Box component="main" sx={{
          pt: `calc(${HEADER_OFFSET_PT} + ${CONTENT_TOP_GAP})`,
          px: 2,
          pb: 4,
          maxWidth: isFullWidth ? "none" : CONTENT_MAX_WIDTH,
          mx: "auto",
        }}>
        <Routes>
          <Route path={ROUTES.BETS} element={<Bets />} />
          <Route path={ROUTES.STATISTICS} element={<Statistics />} />
          <Route path={ROUTES.BUDGET} element={<Budget />} />
          <Route path={ROUTES.FOOTBALL} element={<Football />} />
          <Route path={ROUTES.FOOTBALL_TEAM} element={<FootballTeam />} />
          <Route path={ROUTES.FOOTBALL_MATCH} element={<FootballMatch />} />
          <Route path={ROUTES.FOOTBALL_PLAYED_MATCH} element={<FootballPlayedMatch />} />
        </Routes>
      </Box>
    </Box>
  );
}

export default App;
