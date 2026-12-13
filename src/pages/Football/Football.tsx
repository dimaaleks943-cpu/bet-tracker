import { KeyboardEvent, useCallback, useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useNavigate } from "react-router-dom";
import {
  Avatar,
  Box,
  Button,
  CircularProgress,
  Link,
  Paper,
  Tab,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  Tabs,
  Typography,
} from "@mui/material";
import {
  getCompetitionMatches,
  getCompetitionStandings,
  getCompetitions,
} from "../../api/football.api";
import { TabPanel } from "../../components/TabPanel/TabPanel";
import { FOOTBALL_DATA_API_KEY } from "../../constants/api.consts";
import { MESSAGES } from "../../constants/messages.consts";
import {
  buildFootballMatchRoute,
  buildFootballPlayedMatchRoute,
  buildFootballTeamRoute,
} from "../../constants/routes.consts";
import { getMatches } from "../../api/matches.api";
import { MatchDetailsStatus } from "../../interfaces/match.interface";
import {
  FootballMatchStatus,
  getCurrentSeason,
  IFootballCompetition,
  IFootballMatch,
  IFootballStandingRow,
} from "../../interfaces/football.interface";

enum FootballTab {
  Standings = 0,
  Calendar = 1,
}

/** Статусы, при которых матч ещё предстоит или идёт — по ним ищем текущий тур */
const UPCOMING_STATUSES: ReadonlySet<FootballMatchStatus> = new Set([
  FootballMatchStatus.Scheduled,
  FootballMatchStatus.Timed,
  FootballMatchStatus.InPlay,
  FootballMatchStatus.Paused,
]);

/** Ключ группы для матчей без номера тура (плей-офф и т.п.) */
const NO_MATCHDAY_KEY = -1;

interface IMatchRound {
  matchday: number;
  matches: IFootballMatch[];
}

interface ISplitRounds {
  pastRounds: IMatchRound[];
  upcomingRounds: IMatchRound[];
}

const groupMatchesByRound = (matches: IFootballMatch[]): IMatchRound[] => {
  const rounds = new Map<number, IFootballMatch[]>();
  matches.forEach((match) => {
    const key = match.matchday ?? NO_MATCHDAY_KEY;
    const list = rounds.get(key) ?? [];
    list.push(match);
    rounds.set(key, list);
  });

  return [...rounds.entries()]
    .map(([matchday, list]) => ({
      matchday,
      matches: list.sort(
        (a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime()
      ),
    }))
    .sort((a, b) => {
      if (a.matchday === NO_MATCHDAY_KEY) return 1;
      if (b.matchday === NO_MATCHDAY_KEY) return -1;
      return a.matchday - b.matchday;
    });
};

/** Текущий тур — первый, где есть несыгранный матч; если сезон окончен — последний */
const findCurrentRound = (rounds: IMatchRound[]): number | null => {
  if (rounds.length === 0) {
    return null;
  }
  const upcoming = rounds.find((round) =>
    round.matches.some((match) => UPCOMING_STATUSES.has(match.status))
  );
  return (upcoming ?? rounds[rounds.length - 1]).matchday;
};

/** Делит туры на прошедшие (до текущего) и текущий + будущие */
const splitRoundsByCurrent = (
  rounds: IMatchRound[],
  currentRound: number | null
): ISplitRounds => {
  const currentIndex = rounds.findIndex((round) => round.matchday === currentRound);
  if (currentIndex <= 0) {
    return { pastRounds: [], upcomingRounds: rounds };
  }
  return {
    pastRounds: rounds.slice(0, currentIndex),
    upcomingRounds: rounds.slice(currentIndex),
  };
};

const FOOTBALL_LABELS = {
  TITLE: "Футбольная статистика",
  SOURCE: "Данные: football-data.org",
  LEAGUES: "Лиги",
  SELECT_LEAGUE: "Выберите лигу для просмотра матчей и таблицы",
  CALENDAR: "Календарь",
  ROUND: "Тур",
  CURRENT_ROUND: "текущий",
  OTHER_MATCHES: "Прочие матчи",
  SHOW_PAST_ROUNDS: "Показать прошлые туры",
  HIDE_PAST_ROUNDS: "Скрыть прошлые туры",
  STANDINGS: "Таблица",
  COL_DATE: "Дата",
  COL_HOME: "Хозяева",
  COL_SCORE: "Счёт",
  COL_AWAY: "Гости",
  COL_STATUS: "Статус",
  COL_POS: "#",
  COL_TEAM: "Команда",
  COL_PLAYED: "И",
  COL_WDL: "В-Н-П",
  COL_GD: "РМ",
  COL_POINTS: "О",
  NO_MATCHES: "Матчи не найдены",
  NO_STANDINGS: "Таблица недоступна",
  LOADING: "Загрузка...",
} as const;

const formatMatchDate = (utcDate: string) => {
  try {
    return new Date(utcDate).toLocaleString("ru-RU", {
      day: "2-digit",
      month: "2-digit",
      hour: "2-digit",
      minute: "2-digit",
    });
  } catch {
    return utcDate;
  }
};

const formatScore = (match: IFootballMatch) => {
  const home = match.score.fullTime.home;
  const away = match.score.fullTime.away;
  if (home === null || away === null) {
    return "— : —";
  }
  return `${home} : ${away}`;
};

/** Ключ сопоставления матча календаря (football-data) с матчем нашей базы — пара id команд football-data */
const teamsKey = (homeExternalId: number | null, awayExternalId: number | null) =>
  `${homeExternalId}-${awayExternalId}`;

const handleCardKeyDown = (
  event: KeyboardEvent<HTMLDivElement>,
  code: string,
  onSelect: (code: string) => void
) => {
  if (event.key === "Enter" || event.key === " ") {
    event.preventDefault();
    onSelect(code);
  }
};

export const Football = () => {
  const [tab, setTab] = useState(FootballTab.Standings);
  const [competitions, setCompetitions] = useState<IFootballCompetition[]>([]);
  const [selectedCode, setSelectedCode] = useState("");
  const [matches, setMatches] = useState<IFootballMatch[]>([]);
  const [standings, setStandings] = useState<IFootballStandingRow[]>([]);
  const [isLoadingCompetitions, setIsLoadingCompetitions] = useState(false);
  const [isLoadingData, setIsLoadingData] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [showPastRounds, setShowPastRounds] = useState(false);

  const hasApiKey = Boolean(FOOTBALL_DATA_API_KEY);
  /** Сыгранные матчи лиги из нашей базы: ключ пары команд → matches.id */
  const [playedMatchIds, setPlayedMatchIds] = useState<Map<string, number>>(new Map());

  const navigate = useNavigate();
  // Сыгранный матч, который есть в нашей базе, — на страницу матча; остальные — на превью перед матчем
  const openMatch = (match: IFootballMatch) => {
    const playedId =
      match.status === FootballMatchStatus.Finished
        ? playedMatchIds.get(teamsKey(match.homeTeam.id, match.awayTeam.id))
        : undefined;
    navigate(
      playedId !== undefined
        ? buildFootballPlayedMatchRoute(playedId)
        : buildFootballMatchRoute(selectedCode, match.id)
    );
  };

  const fetchCompetitions = useCallback(async () => {
    if (!hasApiKey) {
      setError(MESSAGES.FOOTBALL_API_KEY_MISSING);
      return;
    }
    setIsLoadingCompetitions(true);
    setError(null);
    try {
      const data = await getCompetitions();
      const sorted = [...data.competitions].sort((a, b) => a.name.localeCompare(b.name));
      setCompetitions(sorted);
    } catch (err) {
      console.error(MESSAGES.FOOTBALL_FETCH_ERROR, err);
      setError(MESSAGES.FOOTBALL_FETCH_ERROR);
    } finally {
      setIsLoadingCompetitions(false);
    }
  }, [hasApiKey]);

  const fetchCompetitionData = useCallback(async (code: string) => {
    if (!code || !hasApiKey) {
      return;
    }
    setIsLoadingData(true);
    setError(null);
    try {
      const [matchesData, standingsData] = await Promise.all([
        getCompetitionMatches(code),
        getCompetitionStandings(code),
      ]);
      setMatches(matchesData.matches);
      const totalTable = standingsData.standings.find((s) => s.type === "TOTAL");
      setStandings(totalTable?.table ?? []);
    } catch (err) {
      console.error(MESSAGES.FOOTBALL_FETCH_ERROR, err);
      setError(MESSAGES.FOOTBALL_FETCH_ERROR);
    } finally {
      setIsLoadingData(false);
    }
  }, [hasApiKey]);

  const rounds = useMemo(() => groupMatchesByRound(matches), [matches]);
  const currentRound = useMemo(() => findCurrentRound(rounds), [rounds]);
  const { pastRounds, upcomingRounds } = useMemo(
    () => splitRoundsByCurrent(rounds, currentRound),
    [rounds, currentRound]
  );

  const renderRound = (round: IMatchRound) => {
    const isCurrent = round.matchday === currentRound;
    const title =
      round.matchday === NO_MATCHDAY_KEY
        ? FOOTBALL_LABELS.OTHER_MATCHES
        : `${FOOTBALL_LABELS.ROUND} ${round.matchday}`;

    return (
      <Box key={round.matchday}>
        <Typography
          variant="subtitle1"
          fontWeight={600}
          color={isCurrent ? "primary" : "text.primary"}
          sx={{ mb: 1 }}
        >
          {title}
          {isCurrent && ` · ${FOOTBALL_LABELS.CURRENT_ROUND}`}
        </Typography>
        <TableContainer
          component={Paper}
          sx={{
            border: isCurrent ? 2 : 1,
            borderColor: isCurrent ? "primary.main" : "custom.border",
          }}
        >
          <Table size="small">
            <TableHead>
              <TableRow>
                <TableCell>{FOOTBALL_LABELS.COL_DATE}</TableCell>
                <TableCell>{FOOTBALL_LABELS.COL_HOME}</TableCell>
                <TableCell align="center">{FOOTBALL_LABELS.COL_SCORE}</TableCell>
                <TableCell>{FOOTBALL_LABELS.COL_AWAY}</TableCell>
                <TableCell>{FOOTBALL_LABELS.COL_STATUS}</TableCell>
              </TableRow>
            </TableHead>
            <TableBody>
              {round.matches.map((match) => (
                <TableRow
                  key={match.id}
                  hover
                  tabIndex={0}
                  aria-label={`${match.homeTeam.shortName} — ${match.awayTeam.shortName}`}
                  onClick={() => openMatch(match)}
                  onKeyDown={(event) => {
                    if (event.key === "Enter") openMatch(match);
                  }}
                  sx={{ cursor: "pointer" }}
                >
                  <TableCell>{formatMatchDate(match.utcDate)}</TableCell>
                  <TableCell>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Avatar src={match.homeTeam.crest} sx={{ width: 24, height: 24 }} />
                      {match.homeTeam.shortName}
                    </Box>
                  </TableCell>
                  <TableCell align="center" sx={{ fontWeight: 700 }}>
                    {formatScore(match)}
                  </TableCell>
                  <TableCell>
                    <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                      <Avatar src={match.awayTeam.crest} sx={{ width: 24, height: 24 }} />
                      {match.awayTeam.shortName}
                    </Box>
                  </TableCell>
                  <TableCell>{match.status}</TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      </Box>
    );
  };

  useEffect(() => {
    fetchCompetitions();
  }, [fetchCompetitions]);

  useEffect(() => {
    setShowPastRounds(false);
    if (selectedCode) {
      fetchCompetitionData(selectedCode);
    }
  }, [selectedCode, fetchCompetitionData]);

  // Наша база не обязательна для календаря: если бэкенд недоступен, матчи просто ведут на превью
  useEffect(() => {
    setPlayedMatchIds(new Map());
    if (!selectedCode) return;
    let isCancelled = false;
    getMatches({ season: getCurrentSeason(), competitionCode: selectedCode })
      .then((list) => {
        if (isCancelled) return;
        setPlayedMatchIds(
          new Map(
            list
              .filter((item) => item.details_status === MatchDetailsStatus.Detailed)
              .map((item) => [
                teamsKey(item.home_team.external_id, item.away_team.external_id),
                item.id,
              ])
          )
        );
      })
      .catch((err) => console.error(MESSAGES.FOOTBALL_FETCH_ERROR, err));
    return () => {
      isCancelled = true;
    };
  }, [selectedCode]);

  return (
    <Box>
      <Typography variant="h5" fontWeight={600} gutterBottom>
        {FOOTBALL_LABELS.TITLE}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {FOOTBALL_LABELS.SOURCE}
      </Typography>

      {error && (
        <Paper sx={{ p: 2, mb: 3, border: 1, borderColor: "error.main" }}>
          <Typography color="error">{error}</Typography>
        </Paper>
      )}

      {hasApiKey && (
        <>
          <Typography variant="subtitle1" fontWeight={600} sx={{ mb: 2 }}>
            {FOOTBALL_LABELS.LEAGUES}
          </Typography>

          {isLoadingCompetitions ? (
            <Box sx={{ display: "flex", justifyContent: "center", py: 6 }}>
              <CircularProgress />
            </Box>
          ) : (
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "repeat(auto-fill, minmax(150px, 1fr))",
                gap: 2,
                mb: 4,
              }}
            >
              {competitions.map((comp) => {
                const isSelected = comp.code === selectedCode;

                return (
                  <Paper
                    key={comp.code}
                    role="button"
                    tabIndex={0}
                    aria-pressed={isSelected}
                    aria-label={comp.name}
                    onClick={() => setSelectedCode(comp.code)}
                    onKeyDown={(event) => handleCardKeyDown(event, comp.code, setSelectedCode)}
                    sx={{
                      p: 2,
                      display: "flex",
                      flexDirection: "column",
                      alignItems: "center",
                      gap: 1,
                      cursor: "pointer",
                      border: 2,
                      borderColor: isSelected ? "primary.main" : "custom.border",
                      bgcolor: isSelected ? "custom.primarySoft" : "background.paper",
                      transition: "border-color 0.2s, background-color 0.2s",
                      "&:hover": {
                        borderColor: "primary.main",
                      },
                      "&:focus-visible": {
                        outline: 2,
                        outlineColor: "primary.main",
                        outlineOffset: 2,
                      },
                    }}
                  >
                    <Avatar
                      src={comp.emblem}
                      alt={comp.name}
                      variant="rounded"
                      sx={{ width: 56, height: 56, bgcolor: "background.default" }}
                    />
                    <Typography
                      variant="body2"
                      fontWeight={600}
                      align="center"
                      sx={{ lineHeight: 1.3 }}
                    >
                      {comp.name}
                    </Typography>
                    {comp.area?.name && (
                      <Typography variant="caption" color="text.secondary" align="center">
                        {comp.area.name}
                      </Typography>
                    )}
                  </Paper>
                );
              })}
            </Box>
          )}

          {!selectedCode && !isLoadingCompetitions && competitions.length > 0 && (
            <Typography color="text.secondary" sx={{ mb: 3 }}>
              {FOOTBALL_LABELS.SELECT_LEAGUE}
            </Typography>
          )}

          {selectedCode && (
            <>
              <Tabs value={tab} onChange={(_, v) => setTab(v)} sx={{ mb: 2 }}>
                <Tab label={FOOTBALL_LABELS.STANDINGS} />
                <Tab label={FOOTBALL_LABELS.CALENDAR} />
              </Tabs>

              {isLoadingData ? (
                <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
                  <CircularProgress />
                </Box>
              ) : (
                <>
              <TabPanel value={tab} index={FootballTab.Standings}>
                {standings.length === 0 ? (
                  <Typography color="text.secondary">{FOOTBALL_LABELS.NO_STANDINGS}</Typography>
                ) : (
                  <TableContainer component={Paper} sx={{ border: 1, borderColor: "custom.border" }}>
                    <Table size="small">
                      <TableHead>
                        <TableRow>
                          <TableCell>{FOOTBALL_LABELS.COL_POS}</TableCell>
                          <TableCell>{FOOTBALL_LABELS.COL_TEAM}</TableCell>
                          <TableCell align="center">{FOOTBALL_LABELS.COL_PLAYED}</TableCell>
                          <TableCell align="center">{FOOTBALL_LABELS.COL_WDL}</TableCell>
                          <TableCell align="center">{FOOTBALL_LABELS.COL_GD}</TableCell>
                          <TableCell align="center">{FOOTBALL_LABELS.COL_POINTS}</TableCell>
                        </TableRow>
                      </TableHead>
                      <TableBody>
                        {standings.map((row) => (
                          <TableRow key={row.team.id} hover>
                            <TableCell>{row.position}</TableCell>
                            <TableCell>
                              <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                                <Avatar src={row.team.crest} sx={{ width: 24, height: 24 }} />
                                <Link
                                  component={RouterLink}
                                  to={buildFootballTeamRoute(row.team.id, {
                                    name: row.team.name,
                                    competition: selectedCode,
                                    crest: row.team.crest,
                                  })}
                                  underline="hover"
                                  color="inherit"
                                >
                                  {row.team.name}
                                </Link>
                              </Box>
                            </TableCell>
                            <TableCell align="center">{row.playedGames}</TableCell>
                            <TableCell align="center">
                              {row.won}-{row.draw}-{row.lost}
                            </TableCell>
                            <TableCell align="center">{row.goalDifference}</TableCell>
                            <TableCell align="center" sx={{ fontWeight: 700 }}>
                              {row.points}
                            </TableCell>
                          </TableRow>
                        ))}
                      </TableBody>
                    </Table>
                  </TableContainer>
                )}
                  </TabPanel>

                  <TabPanel value={tab} index={FootballTab.Calendar}>
                    {rounds.length === 0 ? (
                      <Typography color="text.secondary">{FOOTBALL_LABELS.NO_MATCHES}</Typography>
                    ) : (
                      <Box sx={{ display: "flex", flexDirection: "column", gap: 3 }}>
                        {showPastRounds && pastRounds.map(renderRound)}
                        {pastRounds.length > 0 && (
                          <Box sx={{ display: "flex", justifyContent: "center" }}>
                            <Button
                              variant="outlined"
                              size="small"
                              onClick={() => setShowPastRounds((prev) => !prev)}
                            >
                              {showPastRounds
                                ? FOOTBALL_LABELS.HIDE_PAST_ROUNDS
                                : `${FOOTBALL_LABELS.SHOW_PAST_ROUNDS} (${pastRounds.length})`}
                            </Button>
                          </Box>
                        )}
                        {upcomingRounds.map(renderRound)}
                      </Box>
                    )}
                  </TabPanel>
                </>
              )}
            </>
          )}
        </>
      )}
    </Box>
  );
};
