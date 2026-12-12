import { useEffect, useMemo, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Avatar, Box, CircularProgress, Link, Paper, Typography } from "@mui/material";
import { getCompetitionMatches } from "../../api/football.api";
import { getTeamsSeasonStatsBatch } from "../../api/teams.api";
import { buildFootballTeamRoute, ROUTES } from "../../constants/routes.consts";
import {
  getCurrentSeason,
  IFootballMatch,
  IFootballTeam,
} from "../../interfaces/football.interface";
import { ITeamRef, ITeamSeasonStats } from "../../interfaces/team.interface";

const LABELS = {
  BACK: "← К лигам",
  ROUND: "Тур",
  SEASON: "Сезон",
  HINT: "Средние показатели команд в текущем сезоне по собранным матчам",
  MATCHES: "Матчей в выборке",
  WDL: "В-Н-П",
  POSSESSION: "Владение, ср.",
  CORNERS_FOR: "Угловые за (ср. / мед.)",
  CORNERS_AGAINST: "Угловые против, ср.",
  NO_STATS: "Нет собранных матчей",
  NO_MATCHES: "Матчи тура не найдены",
  LOAD_ERROR: "Не удалось загрузить данные тура",
  EMPTY: "—",
  VS: "—:—",
} as const;

const CREST_SIZE = 48;

type Side = "home" | "away";

interface IStatRow {
  label: string;
  value: (stats: ITeamSeasonStats) => string;
  /** Числовое значение для подсветки лучшего; не задано — не сравниваем */
  compare?: (stats: ITeamSeasonStats) => number | null;
}

const formatNumber = (value: number | null, suffix = "") =>
  value === null ? LABELS.EMPTY : `${value}${suffix}`;

const STAT_ROWS: IStatRow[] = [
  { label: LABELS.MATCHES, value: (s) => String(s.matches) },
  { label: LABELS.WDL, value: (s) => `${s.wins}-${s.draws}-${s.losses}` },
  {
    label: LABELS.POSSESSION,
    value: (s) => formatNumber(s.avg_possession, "%"),
    compare: (s) => s.avg_possession,
  },
  {
    label: LABELS.CORNERS_FOR,
    value: (s) => `${formatNumber(s.corners_for.avg)} / ${formatNumber(s.corners_for.median)}`,
    compare: (s) => s.corners_for.avg,
  },
  {
    label: LABELS.CORNERS_AGAINST,
    value: (s) => formatNumber(s.corners_against.avg),
  },
];

const formatKickoff = (utcDate: string) =>
  new Date(utcDate).toLocaleString("ru-RU", {
    weekday: "short",
    day: "2-digit",
    month: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
  });

const formatScore = (match: IFootballMatch) => {
  const { home, away } = match.score.fullTime;
  return home === null || away === null ? LABELS.VS : `${home}:${away}`;
};

const toTeamRef = (team: IFootballTeam): ITeamRef => ({
  external_id: team.id,
  name: team.name,
  crest_url: team.crest,
});

const hasStats = (stats: ITeamSeasonStats | undefined): stats is ITeamSeasonStats =>
  Boolean(stats && stats.matches > 0);

const isBetter = (row: IStatRow, own?: ITeamSeasonStats, other?: ITeamSeasonStats) => {
  if (!row.compare || !hasStats(own) || !hasStats(other)) return false;
  const a = row.compare(own);
  const b = row.compare(other);
  return a !== null && b !== null && a > b;
};

interface ITeamHeaderProps {
  team: IFootballTeam;
  side: Side;
  competition: string;
}

const TeamHeader = ({ team, side, competition }: ITeamHeaderProps) => (
  <Box
    sx={{
      display: "flex",
      flexDirection: side === "home" ? "row" : "row-reverse",
      alignItems: "center",
      gap: 1.5,
      minWidth: 0,
    }}
  >
    <Avatar
      src={team.crest}
      alt={team.name}
      variant="rounded"
      sx={{ width: CREST_SIZE, height: CREST_SIZE, bgcolor: "transparent" }}
    />
    <Link
      component={RouterLink}
      to={buildFootballTeamRoute(team.id, { name: team.name, competition, crest: team.crest })}
      underline="hover"
      color="inherit"
      sx={{ fontWeight: 600, textAlign: side === "home" ? "left" : "right" }}
    >
      {team.shortName || team.name}
    </Link>
  </Box>
);

interface IMatchCardProps {
  match: IFootballMatch;
  competition: string;
  homeStats?: ITeamSeasonStats;
  awayStats?: ITeamSeasonStats;
}

const MatchCard = ({ match, competition, homeStats, awayStats }: IMatchCardProps) => {
  const renderValue = (row: IStatRow, own?: ITeamSeasonStats, other?: ITeamSeasonStats) =>
    hasStats(own) ? (
      <Typography
        variant="body2"
        fontWeight={isBetter(row, own, other) ? 700 : 400}
        color={isBetter(row, own, other) ? "primary" : "text.primary"}
      >
        {row.value(own)}
      </Typography>
    ) : (
      <Typography variant="body2" color="text.secondary">
        {LABELS.EMPTY}
      </Typography>
    );

  return (
    <Paper sx={{ p: 2, border: 1, borderColor: "custom.border" }}>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: "1fr auto 1fr",
          alignItems: "center",
          columnGap: 2,
          rowGap: 1,
        }}
      >
        <TeamHeader team={match.homeTeam} side="home" competition={competition} />
        <Box sx={{ textAlign: "center" }}>
          <Typography variant="h6" fontWeight={700}>
            {formatScore(match)}
          </Typography>
          <Typography variant="caption" color="text.secondary">
            {formatKickoff(match.utcDate)}
          </Typography>
        </Box>
        <TeamHeader team={match.awayTeam} side="away" competition={competition} />

        {STAT_ROWS.map((row) => (
          <Box key={row.label} sx={{ display: "contents" }}>
            <Box sx={{ textAlign: "left" }}>{renderValue(row, homeStats, awayStats)}</Box>
            <Typography variant="caption" color="text.secondary" align="center">
              {row.label}
            </Typography>
            <Box sx={{ textAlign: "right" }}>{renderValue(row, awayStats, homeStats)}</Box>
          </Box>
        ))}

        {(!hasStats(homeStats) || !hasStats(awayStats)) && (
          <Typography
            variant="caption"
            color="text.secondary"
            align="center"
            sx={{ gridColumn: "1 / -1" }}
          >
            {LABELS.NO_STATS}
          </Typography>
        )}
      </Box>
    </Paper>
  );
};

export const FootballRound = () => {
  const { competition = "", matchday = "" } = useParams();
  const round = Number(matchday);
  const season = getCurrentSeason();

  const [matches, setMatches] = useState<IFootballMatch[]>([]);
  const [competitionName, setCompetitionName] = useState("");
  const [statsByExternalId, setStatsByExternalId] = useState<Map<number, ITeamSeasonStats>>(
    new Map()
  );
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [competition, matchday]);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getCompetitionMatches(competition);
        const roundMatches = data.matches
          .filter((match) => match.matchday === round)
          .sort((a, b) => new Date(a.utcDate).getTime() - new Date(b.utcDate).getTime());

        const teams = roundMatches.flatMap((match) => [match.homeTeam, match.awayTeam]);
        const batch = teams.length
          ? await getTeamsSeasonStatsBatch(teams.map(toTeamRef), season, competition)
          : [];

        if (isCancelled) return;
        setCompetitionName(data.competition?.name ?? competition);
        setMatches(roundMatches);
        setStatsByExternalId(
          new Map(
            batch
              .filter((item) => item.stats !== null)
              .map((item) => [item.external_id, item.stats as ITeamSeasonStats])
          )
        );
      } catch (err) {
        if (isCancelled) return;
        console.error(LABELS.LOAD_ERROR, err);
        setError(LABELS.LOAD_ERROR);
      } finally {
        if (!isCancelled) setIsLoading(false);
      }
    };

    load();
    return () => {
      isCancelled = true;
    };
  }, [competition, round, season]);

  const subtitle = useMemo(
    () => [competitionName, `${LABELS.SEASON} ${season}`].filter(Boolean).join(" · "),
    [competitionName, season]
  );

  return (
    <Box>
      <Link
        component={RouterLink}
        to={ROUTES.FOOTBALL}
        underline="hover"
        sx={{ display: "block", width: "fit-content", mb: 2 }}
      >
        {LABELS.BACK}
      </Link>

      <Typography variant="h5" fontWeight={600}>
        {LABELS.ROUND} {matchday}
      </Typography>
      <Typography variant="body2" color="text.secondary">
        {subtitle}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 3 }}>
        {LABELS.HINT}
      </Typography>

      {isLoading && (
        <Box sx={{ display: "flex", justifyContent: "center", py: 8 }}>
          <CircularProgress />
        </Box>
      )}

      {!isLoading && error && (
        <Paper sx={{ p: 2, border: 1, borderColor: "error.main" }}>
          <Typography color="error">{error}</Typography>
        </Paper>
      )}

      {!isLoading && !error && matches.length === 0 && (
        <Typography color="text.secondary">{LABELS.NO_MATCHES}</Typography>
      )}

      {!isLoading && !error && matches.length > 0 && (
        <Box
          sx={{
            display: "grid",
            gridTemplateColumns: { xs: "1fr", lg: "repeat(2, 1fr)" },
            gap: 2,
          }}
        >
          {matches.map((match) => (
            <MatchCard
              key={match.id}
              match={match}
              competition={competition}
              homeStats={statsByExternalId.get(match.homeTeam.id)}
              awayStats={statsByExternalId.get(match.awayTeam.id)}
            />
          ))}
        </Box>
      )}
    </Box>
  );
};
