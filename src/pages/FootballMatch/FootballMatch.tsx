import { useEffect, useState } from "react";
import { Link as RouterLink, useParams } from "react-router-dom";
import { Avatar, Box, CircularProgress, Link, Paper, Typography } from "@mui/material";
import { getCompetitionMatches } from "../../api/football.api";
import { getTeamSeasonMatches, getTeamsSeasonStatsBatch } from "../../api/teams.api";
import { buildFootballTeamRoute, ROUTES } from "../../constants/routes.consts";
import {
  getCurrentSeason,
  IFootballMatch,
  IFootballTeam,
} from "../../interfaces/football.interface";
import { ITeam, ITeamRef, ITeamSeasonStats } from "../../interfaces/team.interface";
import { buildCornerIntervals } from "./buildCornerIntervals";
import { CornerIntervals } from "./components/CornerIntervals/CornerIntervals";
import { RecentMatches } from "./components/RecentMatches/RecentMatches";
import { IRecentMatch, ITeamCornerIntervals } from "./footballMatch.interface";
import { getRecentMatches } from "./getRecentMatches";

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
  NOT_FOUND: "Матч не найден",
  LOAD_ERROR: "Не удалось загрузить данные матча",
  EMPTY: "—",
  VS: "—:—",
} as const;

const CREST_SIZE = 72;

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

/** Ширина центрального блока с двумя командами */
const MAIN_COLUMN_WIDTH = 400;

const PANEL_SX = { p: { xs: 2, sm: 3, lg: 2 }, border: 1, borderColor: "custom.border" } as const;

/**
 * Широкий экран: угловые слева, матч ровно по центру (боковые колонки равны), форма справа.
 * Средний: матч сверху по центру, под ним угловые и форма. Узкий: всё в столбик.
 */
const LAYOUT_SX = {
  display: "grid",
  gap: 2,
  alignItems: "start",
  gridTemplateColumns: {
    xs: "minmax(0, 1fr)",
    md: "repeat(2, minmax(0, 1fr))",
    lg: `minmax(0, 1fr) minmax(0, ${MAIN_COLUMN_WIDTH}px) minmax(0, 1fr)`,
  },
  gridTemplateAreas: {
    xs: `"main" "recent" "corners"`,
    md: `"main main" "corners recent"`,
    lg: `"corners main recent"`,
  },
} as const;

/** Разбивка угловых по отрезкам; null — команды нет в нашей базе */
const loadCornerIntervals = async (
  team: ITeam | null,
  season: string,
  competition: string
): Promise<ITeamCornerIntervals | null> => {
  if (!team) return null;
  const matches = await getTeamSeasonMatches(team.id, season, competition);
  return buildCornerIntervals(matches);
};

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
      flexDirection: "column",
      alignItems: side === "home" ? "flex-start" : "flex-end",
      gap: 1,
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
      variant="h6"
      sx={{ fontWeight: 600, textAlign: side === "home" ? "left" : "right" }}
    >
      {team.shortName || team.name}
    </Link>
  </Box>
);

export const FootballMatch = () => {
  const { competition = "", matchId = "" } = useParams();
  const season = getCurrentSeason();

  const [match, setMatch] = useState<IFootballMatch | null>(null);
  const [competitionName, setCompetitionName] = useState("");
  const [homeStats, setHomeStats] = useState<ITeamSeasonStats>();
  const [awayStats, setAwayStats] = useState<ITeamSeasonStats>();
  const [homeRecent, setHomeRecent] = useState<IRecentMatch[]>([]);
  const [awayRecent, setAwayRecent] = useState<IRecentMatch[]>([]);
  const [homeCorners, setHomeCorners] = useState<ITeamCornerIntervals | null>(null);
  const [awayCorners, setAwayCorners] = useState<ITeamCornerIntervals | null>(null);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    window.scrollTo(0, 0);
  }, [competition, matchId]);

  useEffect(() => {
    let isCancelled = false;

    const load = async () => {
      setIsLoading(true);
      setError(null);
      try {
        const data = await getCompetitionMatches(competition);
        const found = data.matches.find((item) => item.id === Number(matchId));
        if (!found) {
          if (!isCancelled) setError(LABELS.NOT_FOUND);
          return;
        }

        const [home, away] = await getTeamsSeasonStatsBatch(
          [toTeamRef(found.homeTeam), toTeamRef(found.awayTeam)],
          season,
          competition
        );
        const [homeIntervals, awayIntervals] = await Promise.all([
          loadCornerIntervals(home?.team ?? null, season, competition),
          loadCornerIntervals(away?.team ?? null, season, competition),
        ]);
        if (isCancelled) return;
        setCompetitionName(data.competition?.name ?? competition);
        setMatch(found);
        setHomeStats(home?.stats ?? undefined);
        setAwayStats(away?.stats ?? undefined);
        setHomeRecent(getRecentMatches(data.matches, found.homeTeam.id, found.utcDate));
        setAwayRecent(getRecentMatches(data.matches, found.awayTeam.id, found.utcDate));
        setHomeCorners(homeIntervals);
        setAwayCorners(awayIntervals);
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
  }, [competition, matchId, season]);

  const renderValue = (row: IStatRow, own?: ITeamSeasonStats, other?: ITeamSeasonStats) => {
    if (!hasStats(own)) {
      return <Typography color="text.secondary">{LABELS.EMPTY}</Typography>;
    }
    const better = isBetter(row, own, other);
    return (
      <Typography fontWeight={better ? 700 : 500} color={better ? "primary" : "text.primary"}>
        {row.value(own)}
      </Typography>
    );
  };

  const subtitle = match
    ? [
        competitionName,
        match.matchday ? `${LABELS.ROUND} ${match.matchday}` : null,
        `${LABELS.SEASON} ${season}`,
      ]
        .filter(Boolean)
        .join(" · ")
    : "";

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
        <Box sx={LAYOUT_SX}>
          <Paper
            sx={{
              ...PANEL_SX,
              gridArea: "main",
              width: "100%",
              maxWidth: { md: MAIN_COLUMN_WIDTH },
              justifySelf: "center",
            }}
          >
            <Typography variant="body2" color="text.secondary" align="center">
              {subtitle}
            </Typography>
            <Typography variant="caption" color="text.secondary" align="center" sx={{ display: "block", mb: 3 }}>
              {LABELS.HINT}
            </Typography>

            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: "1fr auto 1fr",
                alignItems: "center",
                columnGap: 2,
                rowGap: 1.5,
              }}
            >
              <TeamHeader team={match.homeTeam} side="home" competition={competition} />
              <Box sx={{ textAlign: "center" }}>
                <Typography variant="h4" fontWeight={700}>
                  {formatScore(match)}
                </Typography>
                <Typography variant="caption" color="text.secondary">
                  {formatKickoff(match.utcDate)}
                </Typography>
              </Box>
              <TeamHeader team={match.awayTeam} side="away" competition={competition} />

              <Box sx={{ gridColumn: "1 / -1", borderBottom: 1, borderColor: "custom.border", my: 1 }} />

              {STAT_ROWS.map((row) => (
                <Box key={row.label} sx={{ display: "contents" }}>
                  <Box sx={{ textAlign: "left" }}>{renderValue(row, homeStats, awayStats)}</Box>
                  <Typography variant="body2" color="text.secondary" align="center">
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
                  sx={{ gridColumn: "1 / -1", mt: 1 }}
                >
                  {LABELS.NO_STATS}
                </Typography>
              )}
            </Box>
          </Paper>

          <Paper sx={{ ...PANEL_SX, gridArea: "recent" }}>
            <RecentMatches
              homeTeam={match.homeTeam}
              awayTeam={match.awayTeam}
              homeMatches={homeRecent}
              awayMatches={awayRecent}
            />
          </Paper>

          <Paper sx={{ ...PANEL_SX, gridArea: "corners" }}>
            <CornerIntervals
              homeTeam={match.homeTeam}
              awayTeam={match.awayTeam}
              home={homeCorners}
              away={awayCorners}
            />
          </Paper>
        </Box>
      )}
    </Box>
  );
};
