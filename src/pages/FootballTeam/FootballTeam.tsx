import { useEffect, useState } from "react";
import { Link as RouterLink, useParams, useSearchParams } from "react-router-dom";
import {
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Link,
  Paper,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Typography,
} from "@mui/material";
import { isAxiosError } from "axios";
import { getTeamSeasonMatches, getTeamSeasonStats, resolveTeam } from "../../api/teams.api";
import { StatCard } from "../../components/StatCard/StatCard";
import { FOOTBALL_TEAM_QUERY, ROUTES } from "../../constants/routes.consts";
import {
  ITeam,
  ITeamCorner,
  ITeamSeasonMatch,
  ITeamSeasonStats,
  MatchResult,
} from "../../interfaces/team.interface";

const LABELS = {
  BACK: "← К лигам",
  SEASON: "Сезон",
  MATCHES: "Матчи (В-Н-П)",
  GOALS: "Голы (забито:пропущено)",
  CORNERS_FOR: "Угловые за (ср. / медиана)",
  CORNERS_AGAINST: "Угловые против (ср. / медиана)",
  POSSESSION: "Владение, ср.",
  SHOTS: "Удары / в створ, ср.",
  COMEBACKS: "Камбеки",
  LOST_AFTER_LEADING: "Проиграли, ведя в счёте",
  MATCH_LIST: "Матчи сезона",
  COL_ROUND: "Тур",
  COL_DATE: "Дата",
  COL_OPPONENT: "Соперник",
  COL_SCORE: "Счёт",
  COL_CORNERS: "Угловые",
  COL_CORNER_TIMES: "Угловые: минута и счёт",
  COL_POSSESSION: "Влад.",
  COL_SHOTS: "Удары",
  COL_XG: "xG",
  HOME: "Д",
  AWAY: "Г",
  COMEBACK_BADGE: "камбек",
  LOST_LEAD_BADGE: "упустили",
  NOT_FOUND: "Команда не найдена в нашей базе",
  NO_DATA: "Подробная статистика по этой команде ещё не собрана",
  LOAD_ERROR: "Не удалось загрузить статистику команды",
  EMPTY: "—",
} as const;

const RESULT_CHIP: Record<MatchResult, { label: string; color: "success" | "default" | "error" }> = {
  [MatchResult.Win]: { label: "В", color: "success" },
  [MatchResult.Draw]: { label: "Н", color: "default" },
  [MatchResult.Loss]: { label: "П", color: "error" },
};

/** Месяц (0-based), с которого начинается новый футбольный сезон */
const SEASON_START_MONTH = 6;
const HTTP_NOT_FOUND = 404;

const getCurrentSeason = (date = new Date()): string => {
  const startYear = date.getMonth() >= SEASON_START_MONTH ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
};

const formatNumber = (value: number | null, suffix = "") =>
  value === null ? LABELS.EMPTY : `${value}${suffix}`;

const formatDate = (iso: string) =>
  new Date(`${iso}Z`).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });

const formatCornerMinute = (corner: ITeamCorner) =>
  corner.added_minute ? `${corner.minute}+${corner.added_minute}'` : `${corner.minute}'`;

export const FootballTeam = () => {
  const { externalId } = useParams();
  const [searchParams] = useSearchParams();
  const name = searchParams.get(FOOTBALL_TEAM_QUERY.NAME) ?? undefined;
  const competitionCode = searchParams.get(FOOTBALL_TEAM_QUERY.COMPETITION) ?? undefined;
  const crest = searchParams.get(FOOTBALL_TEAM_QUERY.CREST) ?? undefined;
  const season = getCurrentSeason();

  const [team, setTeam] = useState<ITeam | null>(null);
  const [stats, setStats] = useState<ITeamSeasonStats | null>(null);
  const [matches, setMatches] = useState<ITeamSeasonMatch[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // При переходе из таблицы лиги страница сохраняет прокрутку — начинаем сверху
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [externalId]);

  useEffect(() => {
    const id = Number(externalId);
    if (!Number.isFinite(id)) {
      setError(LABELS.NOT_FOUND);
      setIsLoading(false);
      return;
    }

    let isCancelled = false;
    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const resolved = await resolveTeam({
          externalId: id,
          name,
          competitionCode,
          crestUrl: crest,
        });
        const [seasonStats, seasonMatches] = await Promise.all([
          getTeamSeasonStats(resolved.id, season, competitionCode),
          getTeamSeasonMatches(resolved.id, season, competitionCode),
        ]);
        if (isCancelled) return;
        setTeam(resolved);
        setStats(seasonStats);
        setMatches(seasonMatches);
      } catch (err) {
        if (isCancelled) return;
        const isNotFound = isAxiosError(err) && err.response?.status === HTTP_NOT_FOUND;
        setError(isNotFound ? LABELS.NOT_FOUND : LABELS.LOAD_ERROR);
        if (!isNotFound) console.error(LABELS.LOAD_ERROR, err);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    load();
    return () => {
      isCancelled = true;
    };
  }, [externalId, name, competitionCode, crest, season]);

  const title = team?.name ?? name ?? "";
  const crestUrl = team?.crest_url ?? crest;

  return (
    <Box>
      <Link component={RouterLink} to={ROUTES.FOOTBALL} underline="hover" sx={{ display: "block", width: "fit-content", mb: 2 }}>
        {LABELS.BACK}
      </Link>

      <Box sx={{ display: "flex", alignItems: "center", gap: 2, mb: 3 }}>
        <Avatar src={crestUrl} alt={title} variant="rounded" sx={{ width: 56, height: 56, bgcolor: "background.paper" }} />
        <Box>
          <Typography variant="h5" fontWeight={600}>
            {title}
          </Typography>
          <Typography variant="body2" color="text.secondary">
            {LABELS.SEASON} {season}
          </Typography>
        </Box>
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

      {!isLoading && !error && stats && stats.matches === 0 && (
        <Paper sx={{ p: 2, border: 1, borderColor: "custom.border" }}>
          <Typography color="text.secondary">{LABELS.NO_DATA}</Typography>
        </Paper>
      )}

      {!isLoading && !error && stats && stats.matches > 0 && (
        <>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: "repeat(auto-fill, minmax(200px, 1fr))",
              gap: 2,
              mb: 4,
            }}
          >
            <StatCard
              label={LABELS.MATCHES}
              value={`${stats.matches} (${stats.wins}-${stats.draws}-${stats.losses})`}
            />
            <StatCard label={LABELS.GOALS} value={`${stats.goals_for}:${stats.goals_against}`} />
            <StatCard
              label={LABELS.CORNERS_FOR}
              value={`${formatNumber(stats.corners_for.avg)} / ${formatNumber(stats.corners_for.median)}`}
              color="primary"
            />
            <StatCard
              label={LABELS.CORNERS_AGAINST}
              value={`${formatNumber(stats.corners_against.avg)} / ${formatNumber(stats.corners_against.median)}`}
            />
            <StatCard label={LABELS.POSSESSION} value={formatNumber(stats.avg_possession, "%")} />
            <StatCard
              label={LABELS.SHOTS}
              value={`${formatNumber(stats.avg_shots)} / ${formatNumber(stats.avg_shots_on_target)}`}
            />
            <StatCard label={LABELS.COMEBACKS} value={String(stats.comebacks)} color="success" />
            <StatCard
              label={LABELS.LOST_AFTER_LEADING}
              value={String(stats.lost_after_leading)}
              color="error"
            />
          </Box>

          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
            {LABELS.MATCH_LIST}
          </Typography>
          <TableContainer component={Paper} sx={{ border: 1, borderColor: "custom.border" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{LABELS.COL_ROUND}</TableCell>
                  <TableCell>{LABELS.COL_DATE}</TableCell>
                  <TableCell>{LABELS.COL_OPPONENT}</TableCell>
                  <TableCell align="center">{LABELS.COL_SCORE}</TableCell>
                  <TableCell align="center">{LABELS.COL_CORNERS}</TableCell>
                  <TableCell>{LABELS.COL_CORNER_TIMES}</TableCell>
                  <TableCell align="center">{LABELS.COL_POSSESSION}</TableCell>
                  <TableCell align="center">{LABELS.COL_SHOTS}</TableCell>
                  <TableCell align="center">{LABELS.COL_XG}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {matches.map((match) => {
                  const resultChip = RESULT_CHIP[match.result];
                  return (
                    <TableRow key={match.match_id} hover>
                      <TableCell>{match.matchday ?? LABELS.EMPTY}</TableCell>
                      <TableCell>{formatDate(match.kickoff_at)}</TableCell>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Typography variant="caption" color="text.secondary">
                            {match.is_home ? LABELS.HOME : LABELS.AWAY}
                          </Typography>
                          <Avatar src={match.opponent.crest_url ?? undefined} sx={{ width: 24, height: 24 }} />
                          {match.opponent.name}
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1 }}>
                          <Typography fontWeight={700}>
                            {match.goals_for}:{match.goals_against}
                          </Typography>
                          <Chip size="small" label={resultChip.label} color={resultChip.color} />
                          {match.comebacks > 0 && (
                            <Chip
                              size="small"
                              variant="outlined"
                              color="success"
                              label={`${LABELS.COMEBACK_BADGE}${match.comebacks > 1 ? ` ×${match.comebacks}` : ""}`}
                            />
                          )}
                          {match.lost_after_leading && (
                            <Chip size="small" variant="outlined" color="error" label={LABELS.LOST_LEAD_BADGE} />
                          )}
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        {formatNumber(match.corners_for)}–{formatNumber(match.corners_against)}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: "flex", flexWrap: "wrap", gap: 0.5 }}>
                          {match.corners.map((corner, index) => (
                            <Chip
                              key={index}
                              size="small"
                              variant="outlined"
                              label={`${formatCornerMinute(corner)} ${corner.goals_for_before}:${corner.goals_against_before}`}
                            />
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell align="center">{formatNumber(match.possession, "%")}</TableCell>
                      <TableCell align="center">
                        {formatNumber(match.shots)} / {formatNumber(match.shots_on_target)}
                      </TableCell>
                      <TableCell align="center">{formatNumber(match.xg)}</TableCell>
                    </TableRow>
                  );
                })}
              </TableBody>
            </Table>
          </TableContainer>
        </>
      )}
    </Box>
  );
};
