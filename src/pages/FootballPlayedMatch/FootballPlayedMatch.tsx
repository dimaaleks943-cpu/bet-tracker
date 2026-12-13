import { useEffect, useState } from "react";
import { Link as RouterLink, useNavigate, useParams } from "react-router-dom";
import { Avatar, Box, CircularProgress, Link, Paper, Typography } from "@mui/material";
import { isAxiosError } from "axios";
import { getMatch } from "../../api/matches.api";
import { ROUTES } from "../../constants/routes.consts";
import { IMatchDetail, IMatchTeam } from "../../interfaces/match.interface";
import { MatchFlow } from "./components/MatchFlow/MatchFlow";
import { MatchStats } from "./components/MatchStats/MatchStats";

const LABELS = {
  BACK: "← Назад",
  TO_LEAGUES: "К лигам",
  ROUND: "Тур",
  SEASON: "Сезон",
  HALF_TIME: "Перерыв",
  NOT_FOUND: "Матч не найден в нашей базе",
  LOAD_ERROR: "Не удалось загрузить матч",
  EMPTY: "—",
} as const;

const HTTP_NOT_FOUND = 404;
const CREST_SIZE = 96;
/** Ширина колонки команды — чтобы счёт стоял ровно по центру при названиях разной длины */
const TEAM_COLUMN_WIDTH = 260;

const formatKickoff = (iso: string) =>
  new Date(`${iso}Z`).toLocaleString("ru-RU", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    year: "numeric",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatGoals = (value: number | null) => (value === null ? LABELS.EMPTY : String(value));

const TeamBlock = ({ team }: { team: IMatchTeam }) => (
  <Box
    sx={{
      width: TEAM_COLUMN_WIDTH,
      display: "flex",
      flexDirection: "column",
      alignItems: "center",
      gap: 1.5,
      textAlign: "center",
    }}
  >
    <Avatar
      src={team.crest_url ?? undefined}
      alt={team.name}
      variant="rounded"
      sx={{ width: CREST_SIZE, height: CREST_SIZE, bgcolor: "transparent" }}
    />
    <Typography variant="h6" fontWeight={600}>
      {team.name}
    </Typography>
  </Box>
);

/** Страница сыгранного матча из нашей базы: счёт, статистика, ход матча (давление, голы, угловые) */
export const FootballPlayedMatch = () => {
  const { matchId } = useParams();
  const navigate = useNavigate();
  const [match, setMatch] = useState<IMatchDetail | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [matchId]);

  useEffect(() => {
    const id = Number(matchId);
    if (!Number.isFinite(id)) {
      setError(LABELS.NOT_FOUND);
      setIsLoading(false);
      return;
    }

    let isCancelled = false;
    setIsLoading(true);
    setError(null);
    getMatch(id)
      .then((data) => {
        if (!isCancelled) setMatch(data);
      })
      .catch((err) => {
        if (isCancelled) return;
        const isNotFound = isAxiosError(err) && err.response?.status === HTTP_NOT_FOUND;
        setError(isNotFound ? LABELS.NOT_FOUND : LABELS.LOAD_ERROR);
        if (!isNotFound) console.error(LABELS.LOAD_ERROR, err);
      })
      .finally(() => {
        if (!isCancelled) setIsLoading(false);
      });
    return () => {
      isCancelled = true;
    };
  }, [matchId]);

  return (
    <Box>
      <Box sx={{ display: "flex", gap: 2, mb: 2 }}>
        {/* Сюда приходят и из календаря, и со страницы команды — возвращаемся туда, откуда пришли */}
        <Link component="button" underline="hover" onClick={() => navigate(-1)}>
          {LABELS.BACK}
        </Link>
        <Link component={RouterLink} to={ROUTES.FOOTBALL} underline="hover">
          {LABELS.TO_LEAGUES}
        </Link>
      </Box>

      {isLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {!isLoading && error && (
        <Paper sx={{ p: 2, border: 1, borderColor: "custom.border" }}>
          <Typography color="text.secondary">{error}</Typography>
        </Paper>
      )}

      {!isLoading && !error && match && (
        <Paper sx={{ p: { xs: 2, sm: 4 }, border: 1, borderColor: "custom.border" }}>
          <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center", mb: 3 }}>
            {match.matchday !== null && `${LABELS.ROUND} ${match.matchday} · `}
            {LABELS.SEASON} {match.season} · {formatKickoff(match.kickoff_at)}
          </Typography>

          <Box
            sx={{
              display: "flex",
              alignItems: "center",
              justifyContent: "center",
              gap: { xs: 2, sm: 6 },
              flexWrap: { xs: "wrap", sm: "nowrap" },
            }}
          >
            <TeamBlock team={match.home_team} />
            <Box sx={{ textAlign: "center" }}>
              <Typography variant="h2" fontWeight={700} sx={{ whiteSpace: "nowrap" }}>
                {formatGoals(match.home_score)} : {formatGoals(match.away_score)}
              </Typography>
              {match.home_score_ht !== null && match.away_score_ht !== null && (
                <Typography variant="body2" color="text.secondary">
                  {LABELS.HALF_TIME} {match.home_score_ht} : {match.away_score_ht}
                </Typography>
              )}
            </Box>
            <TeamBlock team={match.away_team} />
          </Box>
        </Paper>
      )}

      {!isLoading && !error && match && (
        <Box
          sx={{
            display: "grid",
            // «Ход матча» — главный блок, ему больше места
            gridTemplateColumns: { xs: "1fr", lg: "minmax(0, 5fr) minmax(0, 7fr)" },
            gap: 2,
            mt: 2,
            alignItems: "start",
          }}
        >
          <MatchStats
            home={match.team_stats.find((stats) => stats.is_home)}
            away={match.team_stats.find((stats) => !stats.is_home)}
          />
          <MatchFlow match={match} />
        </Box>
      )}
    </Box>
  );
};
