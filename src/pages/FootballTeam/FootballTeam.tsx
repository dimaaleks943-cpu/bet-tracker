import { Fragment, MouseEvent, useEffect, useMemo, useRef, useState } from "react";
import { Link as RouterLink, useNavigate, useParams, useSearchParams } from "react-router-dom";
import {
  Avatar,
  Box,
  Chip,
  CircularProgress,
  Link,
  Paper,
  Slider,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Tooltip,
  Typography,
  useTheme,
} from "@mui/material";
import { isAxiosError } from "axios";
import { getCompetitionStandings } from "../../api/football.api";
import { getTeamSeasonMatches, getTeamSeasonStats, resolveTeam } from "../../api/teams.api";
import { StatCard } from "../../components/StatCard/StatCard";
import { SEMANTIC_COLORS } from "../../constants/color/color.consts";
import {
  buildFootballPlayedMatchRoute,
  buildFootballTeamRoute,
  FOOTBALL_TEAM_QUERY,
  ROUTES,
} from "../../constants/routes.consts";
import {
  getCurrentSeason,
  IFootballStandingRow,
  IFootballTeam,
} from "../../interfaces/football.interface";
import { StatsPeriod } from "../../interfaces/match.interface";
import {
  IDistributionStat,
  ITeam,
  ITeamMatchEvent,
  ITeamSeasonMatch,
  ITeamSeasonStats,
  CORNER_EVENTS,
  GOAL_EVENTS,
  MatchPeriod,
  MatchResult,
  StatsVenue,
} from "../../interfaces/team.interface";
import { ThemeMode } from "../../interfaces/theme.interface";
import { buildMinuteIntervals } from "./buildMinuteIntervals";
import { FIRST_POSITION, OPPONENT_ZONES, OpponentZoneKey } from "./footballTeam.interface";
import { MatchTimeline } from "./components/MatchTimeline/MatchTimeline";
import { MinuteChart } from "./components/MinuteChart/MinuteChart";

const LABELS = {
  BACK: "← К лигам",
  SEASON: "Сезон",
  MATCHES: "Матчи (В-Н-П)",
  OPPONENTS: "Соперники",
  POSITION_RANGE: "Места",
  POSITION_HINT: "место в таблице на сегодня",
  ZONE_TITLE: "Места",
  GOALS_FOR: "Голы забито (всего / ср. / медиана)",
  GOALS_AGAINST: "Голы пропущено (всего / ср. / медиана)",
  CORNERS_FOR: "Угловые за (ср. / медиана)",
  CORNERS_AGAINST: "Угловые против (ср. / медиана)",
  POSSESSION: "Владение, ср.",
  SHOTS: "Удары / в створ, ср.",
  COMEBACKS: "Камбеки / проиграли, ведя в счёте",
  COMEBACKS_TITLE: "Камбеки",
  LOST_AFTER_LEADING_TITLE: "Проиграли, ведя в счёте",
  MATCH_LIST: "Матчи сезона (хозяева – гости)",
  MATCH_LIST_FULL_MATCH: "счёт и статистика — за весь матч",
  NO_FILTERED_MATCHES: "Нет матчей под выбранные фильтры",
  SECOND_HALF_SHORT: "2Т",
  SECOND_HALF_TITLE: "Дальше — угловые 2-го тайма",
  GOALS_BY_MINUTE: "Голы по отрезкам матча — % матчей",
  CORNERS_BY_MINUTE: "Угловые по отрезкам матча — % матчей",
  TEAM_GOALS: "Забивает",
  OPPONENT_GOALS: "Пропускает",
  TEAM_CORNERS: "Подаёт",
  OPPONENT_CORNERS: "Соперники подают",
  COL_ROUND: "Тур",
  COL_DATE: "Дата",
  COL_MATCH: "Матч",
  COL_SCORE: "Счёт",
  COL_CORNERS: "Угловые",
  COL_CORNER_TIMES: "Угловые: минута и счёт",
  COL_POSSESSION: "Влад.",
  COL_SHOTS: "Удары (в створ)",
  COL_XG: "xG",
  OPEN_MATCH: "Открыть страницу матча",
  TIMELINE_ICON: "i",
  TIMELINE_ARIA: "Хронология голов и угловых",
  COMEBACK_BADGE: "К",
  COMEBACK_TITLE: "Камбеки",
  LOST_LEAD_BADGE: "З",
  NOT_FOUND: "Команда не найдена в нашей базе",
  NO_DATA: "Подробная статистика по этой команде ещё не собрана",
  LOAD_ERROR: "Не удалось загрузить статистику команды",
  EMPTY: "—",
} as const;

/** Порядок кнопок: 1-й тайм / 2-й тайм / Общее */
const PERIOD_OPTIONS: StatsPeriod[] = [StatsPeriod.FirstHalf, StatsPeriod.SecondHalf, StatsPeriod.All];

const PERIOD_LABELS: Record<StatsPeriod, string> = {
  [StatsPeriod.FirstHalf]: "1-й тайм",
  [StatsPeriod.SecondHalf]: "2-й тайм",
  [StatsPeriod.All]: "Общее",
};

/** Порядок кнопок: Хозяева / Гости / Общее */
const VENUE_OPTIONS: StatsVenue[] = [StatsVenue.Home, StatsVenue.Away, StatsVenue.All];

const VENUE_LABELS: Record<StatsVenue, string> = {
  [StatsVenue.Home]: "Хозяева",
  [StatsVenue.Away]: "Гости",
  [StatsVenue.All]: "Общее",
};

const formatRange = (from: number, to: number) => (from === to ? `${from}` : `${from}–${to}`);
const ALL_OPPONENTS_KEY = "all";

/** Ключ кэша сезонных показателей: команда × тайм × матчи × соперники */
const toStatsKey = (
  teamId: number,
  period: StatsPeriod,
  venue: StatsVenue,
  opponentIds: number[] | undefined
) => [teamId, period, venue, opponentIds?.join(",") ?? ALL_OPPONENTS_KEY].join("|");

const RESULT_ROW_BG: Record<MatchResult, Record<ThemeMode, string>> = {
  [MatchResult.Win]: {
    [ThemeMode.Light]: SEMANTIC_COLORS.winSoftLight,
    [ThemeMode.Dark]: SEMANTIC_COLORS.winSoftDark,
  },
  [MatchResult.Draw]: {
    [ThemeMode.Light]: SEMANTIC_COLORS.drawSoftLight,
    [ThemeMode.Dark]: SEMANTIC_COLORS.drawSoftDark,
  },
  [MatchResult.Loss]: {
    [ThemeMode.Light]: SEMANTIC_COLORS.loseSoftLight,
    [ThemeMode.Dark]: SEMANTIC_COLORS.loseSoftDark,
  },
};

const HTTP_NOT_FOUND = 404;

const STANDINGS_TOTAL = "TOTAL";
const TLA_LENGTH = 3;

/** Трёхбуквенный код команды из football-data; если его нет — первые три буквы названия */
const toShortName = (name: string, footballTeam?: IFootballTeam) =>
  footballTeam?.tla || name.slice(0, TLA_LENGTH).toUpperCase();

const formatNumber = (value: number | null, suffix = "") =>
  value === null ? LABELS.EMPTY : `${value}${suffix}`;

const formatDistribution = (stat: IDistributionStat) =>
  `${stat.total} / ${formatNumber(stat.avg)} / ${formatNumber(stat.median)}`;

const formatDate = (iso: string) =>
  new Date(`${iso}Z`).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });

/** Пара значений «хозяева – гости»: value — показатель просматриваемой команды */
const toHomeAway = <T,>(isHome: boolean, value: T, opponentValue: T): [T, T] =>
  isHome ? [value, opponentValue] : [opponentValue, value];

const formatPair = (pair: [number | null, number | null], separator = "–", suffix = "") =>
  `${formatNumber(pair[0], suffix)}${separator}${formatNumber(pair[1], suffix)}`;

const POSSESSION_TOTAL = 100;
/** Колонок в таблице матчей: тур, дата, матч, счёт, угловые, минуты угловых, владение, удары, xG */
const TABLE_COLUMNS = 9;

const formatCornerMinute = (corner: ITeamMatchEvent) =>
  corner.added_minute ? `${corner.minute}+${corner.added_minute}'` : `${corner.minute}'`;

/** Заметная граница между угловыми 1-го и 2-го тайма в таблице матчей */
const HalfDivider = () => (
  <Box
    component="span"
    title={LABELS.SECOND_HALF_TITLE}
    sx={{
      display: "inline-flex",
      alignItems: "center",
      gap: 0.5,
      mx: 0.5,
      color: "primary.main",
      fontSize: 11,
      fontWeight: 700,
    }}
  >
    <Box component="span" sx={{ width: 3, height: 22, borderRadius: 1, bgcolor: "primary.main" }} />
    {LABELS.SECOND_HALF_SHORT}
  </Box>
);

export const FootballTeam = () => {
  const { externalId } = useParams();
  const [searchParams] = useSearchParams();
  const name = searchParams.get(FOOTBALL_TEAM_QUERY.NAME) ?? undefined;
  const competitionCode = searchParams.get(FOOTBALL_TEAM_QUERY.COMPETITION) ?? undefined;
  const crest = searchParams.get(FOOTBALL_TEAM_QUERY.CREST) ?? undefined;
  const season = getCurrentSeason();

  const [team, setTeam] = useState<ITeam | null>(null);
  // Показатели по всем матчам без фильтров — по ним решаем, собрано ли что-то вообще
  const [baseStats, setBaseStats] = useState<ITeamSeasonStats | null>(null);
  // Показатели под выбранные фильтры; при смене фильтров старые видны, пока грузятся новые
  const [stats, setStats] = useState<ITeamSeasonStats | null>(null);
  const [isStatsLoading, setIsStatsLoading] = useState(false);
  const statsCache = useRef(new Map<string, ITeamSeasonStats>());
  const [period, setPeriod] = useState(StatsPeriod.All);
  const [venue, setVenue] = useState(StatsVenue.All);
  // Диапазон мест соперника в текущей таблице; null в «по» — до последнего места
  const [positionFrom, setPositionFrom] = useState(FIRST_POSITION);
  const [positionTo, setPositionTo] = useState<number | null>(null);
  // Положение ползунков во время перетаскивания: запрос — только когда отпустили
  const [sliderDraft, setSliderDraft] = useState<number[] | null>(null);
  const [matches, setMatches] = useState<ITeamSeasonMatch[]>([]);
  const [standings, setStandings] = useState<IFootballStandingRow[]>([]);
  const [isLoading, setIsLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const themeMode = useTheme().palette.mode as ThemeMode;
  const navigate = useNavigate();


  // При переходе из таблицы лиги страница сохраняет прокрутку — начинаем сверху
  useEffect(() => {
    window.scrollTo(0, 0);
  }, [externalId]);

  const leagueTeams: IFootballTeam[] = useMemo(() => standings.map((row) => row.team), [standings]);
  const lastPosition = standings.length;
  const effectivePositionTo = positionTo ?? lastPosition;

  // Соперники из выбранного диапазона мест; undefined — фильтра нет (весь диапазон или нет таблицы)
  const opponentIds = useMemo(() => {
    const isFullRange = positionFrom === FIRST_POSITION && effectivePositionTo === lastPosition;
    if (lastPosition === 0 || isFullRange) return undefined;
    return standings
      .filter((row) => row.position >= positionFrom && row.position <= effectivePositionTo)
      .map((row) => row.team.id)
      .filter((id) => id !== Number(externalId))
      .sort((a, b) => a - b);
  }, [standings, positionFrom, effectivePositionTo, lastPosition, externalId]);

  // Матчи под фильтры «Хозяева/Гости» и «Соперники» — для графиков и таблицы матчей
  const filteredMatches = useMemo(
    () =>
      matches.filter(
        (match) =>
          (venue === StatsVenue.All || match.is_home === (venue === StatsVenue.Home)) &&
          (!opponentIds ||
            (match.opponent.external_id !== null && opponentIds.includes(match.opponent.external_id)))
      ),
    [matches, venue, opponentIds]
  );
  // Графики учитывают и тайм: показывают только его отрезки
  const goalIntervals = useMemo(
    () => buildMinuteIntervals(filteredMatches, GOAL_EVENTS, period),
    [filteredMatches, period]
  );
  const cornerIntervals = useMemo(
    () => buildMinuteIntervals(filteredMatches, CORNER_EVENTS, period),
    [filteredMatches, period]
  );
  // Таблица матчей: тайм на неё не влияет; последняя сыгранная игра — первой
  const sortedMatches = useMemo(
    () => [...filteredMatches].sort((a, b) => b.kickoff_at.localeCompare(a.kickoff_at)),
    [filteredMatches]
  );

  // Таблица лиги football-data: короткие названия, коды и текущие места (не критично, если не загрузится)
  useEffect(() => {
    if (!competitionCode) return;
    let isCancelled = false;
    getCompetitionStandings(competitionCode)
      .then((data) => {
        if (isCancelled) return;
        const table = data.standings.find((s) => s.type === STANDINGS_TOTAL)?.table ?? [];
        setStandings(table);
      })
      .catch((err) => console.error(LABELS.LOAD_ERROR, err));
    return () => {
      isCancelled = true;
    };
  }, [competitionCode]);

  const findLeagueTeam = (teamName: string, teamCrest?: string | null) =>
    leagueTeams.find((t) => (teamCrest && t.crest === teamCrest) || t.name === teamName);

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
        const [seasonMatches, seasonStats] = await Promise.all([
          getTeamSeasonMatches(resolved.id, season, competitionCode),
          getTeamSeasonStats(resolved.id, season, competitionCode),
        ]);
        if (isCancelled) return;
        statsCache.current.set(
          toStatsKey(resolved.id, StatsPeriod.All, StatsVenue.All, undefined),
          seasonStats
        );
        setTeam(resolved);
        setBaseStats(seasonStats);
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

  // Показатели под выбранные фильтры: из кэша или запросом
  useEffect(() => {
    if (!team) return;
    const key = toStatsKey(team.id, period, venue, opponentIds);
    const cached = statsCache.current.get(key);
    if (cached) {
      setStats(cached);
      setIsStatsLoading(false);
      return;
    }
    let isCancelled = false;
    setIsStatsLoading(true);
    getTeamSeasonStats(team.id, season, competitionCode, period, venue, opponentIds)
      .then((data) => {
        statsCache.current.set(key, data);
        if (!isCancelled) setStats(data);
      })
      .catch((err) => console.error(LABELS.LOAD_ERROR, err))
      .finally(() => {
        if (!isCancelled) setIsStatsLoading(false);
      });
    return () => {
      isCancelled = true;
    };
  }, [team, period, venue, opponentIds, season, competitionCode]);

  // to = null — «до последнего места», чтобы диапазон не зависел от размера лиги
  const applyPositionRange = (from: number, to: number | null) => {
    setPositionFrom(from);
    setPositionTo(to === lastPosition ? null : to);
  };

  // Зоны, которые помещаются в таблицу лиги
  const availableZones = OPPONENT_ZONES.filter(
    (zone) => zone.from <= lastPosition && (zone.to ?? lastPosition) <= lastPosition
  );
  // Кнопка зоны подсвечена, если ползунки стоят ровно на её границах
  const activeZone = availableZones.find(
    (zone) => zone.from === positionFrom && (zone.to ?? lastPosition) === effectivePositionTo
  );
  const sliderValue = sliderDraft ?? [positionFrom, effectivePositionTo];

  // Есть ли собранные матчи вообще — по всем матчам клуба
  const hasMatches = (baseStats?.matches ?? 0) > 0;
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

      {!isLoading && !error && baseStats && !hasMatches && (
        <Paper sx={{ p: 2, border: 1, borderColor: "custom.border" }}>
          <Typography color="text.secondary">{LABELS.NO_DATA}</Typography>
        </Paper>
      )}

      {!isLoading && !error && stats && hasMatches && (
        <>
          {/* Фильтры независимы: можно выбрать, например, «1-й тайм» + «Гости» + места 1–10 */}
          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 2, mb: 2 }}>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={period}
              onChange={(_, value: StatsPeriod | null) => value && setPeriod(value)}
            >
              {PERIOD_OPTIONS.map((p) => (
                <ToggleButton key={p} value={p} sx={{ textTransform: "none", px: 2 }}>
                  {PERIOD_LABELS[p]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            <ToggleButtonGroup
              size="small"
              exclusive
              value={venue}
              onChange={(_, value: StatsVenue | null) => value && setVenue(value)}
            >
              {VENUE_OPTIONS.map((v) => (
                <ToggleButton key={v} value={v} sx={{ textTransform: "none", px: 2 }}>
                  {VENUE_LABELS[v]}
                </ToggleButton>
              ))}
            </ToggleButtonGroup>
            {/* Соперники по текущему месту в таблице: кнопки зон + ползунки для точного диапазона.
                Без таблицы лиги фильтровать не по чему — блок не показываем */}
            {lastPosition > 0 && (
              <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", columnGap: 2, rowGap: 1 }}>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  title={LABELS.POSITION_HINT}
                  sx={{ cursor: "help", textDecoration: "underline dotted", textUnderlineOffset: 3 }}
                >
                  {LABELS.OPPONENTS}
                </Typography>
                <ToggleButtonGroup
                  size="small"
                  exclusive
                  value={activeZone?.key ?? null}
                  onChange={(_, key: OpponentZoneKey | null) => {
                    const zone = availableZones.find((z) => z.key === key);
                    if (zone) applyPositionRange(zone.from, zone.to);
                  }}
                >
                  {availableZones.map((zone) => (
                    <ToggleButton
                      key={zone.key}
                      value={zone.key}
                      title={`${LABELS.ZONE_TITLE} ${formatRange(zone.from, zone.to ?? lastPosition)}`}
                      sx={{ textTransform: "none", px: 2 }}
                    >
                      {zone.label}
                    </ToggleButton>
                  ))}
                </ToggleButtonGroup>
                <Box sx={{ display: "flex", alignItems: "center", gap: 2, minWidth: 280 }}>
                  <Typography variant="body2" sx={{ whiteSpace: "nowrap", minWidth: 80 }}>
                    {LABELS.POSITION_RANGE} {formatRange(sliderValue[0], sliderValue[1])}
                  </Typography>
                  <Slider
                    size="small"
                    min={FIRST_POSITION}
                    max={lastPosition}
                    step={1}
                    marks
                    disableSwap
                    valueLabelDisplay="auto"
                    value={sliderValue}
                    onChange={(_, value) => setSliderDraft(value as number[])}
                    onChangeCommitted={(_, value) => {
                      const [from, to] = value as number[];
                      setSliderDraft(null);
                      applyPositionRange(from, to);
                    }}
                    sx={{ width: 200 }}
                  />
                </Box>
              </Box>
            )}
            {isStatsLoading && <CircularProgress size={18} />}
          </Box>

          <Box
            sx={{
              display: "grid",
              // Все карточки в один ряд на всю ширину; на узких экранах — по 4 и по 2
              gridTemplateColumns: { xs: "repeat(2, 1fr)", sm: "repeat(4, 1fr)", lg: "repeat(8, 1fr)" },
              gap: 2,
              mb: 4,
            }}
          >
            <StatCard
              label={LABELS.MATCHES}
              value={`${stats.matches} (${stats.wins}-${stats.draws}-${stats.losses})`}
            />
            <StatCard label={LABELS.GOALS_FOR} value={formatDistribution(stats.goals_for_distribution)} />
            <StatCard
              label={LABELS.GOALS_AGAINST}
              value={formatDistribution(stats.goals_against_distribution)}
            />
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
            <StatCard
              label={LABELS.COMEBACKS}
              value={
                <>
                  <Box component="span" title={LABELS.COMEBACKS_TITLE} sx={{ color: "success.main" }}>
                    {stats.comebacks}
                  </Box>
                  {" / "}
                  <Box component="span" title={LABELS.LOST_AFTER_LEADING_TITLE} sx={{ color: "error.main" }}>
                    {stats.lost_after_leading}
                  </Box>
                </>
              }
            />
          </Box>

          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", lg: "1fr 1fr" },
              gap: 2,
              mb: 4,
            }}
          >
            <MinuteChart
              title={LABELS.GOALS_BY_MINUTE}
              teamLabel={LABELS.TEAM_GOALS}
              opponentLabel={LABELS.OPPONENT_GOALS}
              data={goalIntervals}
            />
            <MinuteChart
              title={LABELS.CORNERS_BY_MINUTE}
              teamLabel={LABELS.TEAM_CORNERS}
              opponentLabel={LABELS.OPPONENT_CORNERS}
              data={cornerIntervals}
            />
          </Box>

          <Box sx={{ display: "flex", alignItems: "baseline", flexWrap: "wrap", columnGap: 1.5, mb: 2 }}>
            <Typography variant="subtitle1" fontWeight={600}>
              {LABELS.MATCH_LIST}
            </Typography>
            {/* Фильтр тайма к таблице не применяется — напоминаем, когда он выбран */}
            {period !== StatsPeriod.All && (
              <Typography variant="body2" color="text.secondary">
                {LABELS.MATCH_LIST_FULL_MATCH}
              </Typography>
            )}
          </Box>
          <TableContainer component={Paper} sx={{ border: 1, borderColor: "custom.border" }}>
            <Table size="small">
              <TableHead>
                <TableRow>
                  <TableCell>{LABELS.COL_ROUND}</TableCell>
                  <TableCell>{LABELS.COL_DATE}</TableCell>
                  <TableCell>{LABELS.COL_MATCH}</TableCell>
                  <TableCell align="center">{LABELS.COL_SCORE}</TableCell>
                  <TableCell align="center">{LABELS.COL_CORNERS}</TableCell>
                  <TableCell>{LABELS.COL_CORNER_TIMES}</TableCell>
                  <TableCell align="center">{LABELS.COL_POSSESSION}</TableCell>
                  <TableCell align="center">{LABELS.COL_SHOTS}</TableCell>
                  <TableCell align="center">{LABELS.COL_XG}</TableCell>
                </TableRow>
              </TableHead>
              <TableBody>
                {sortedMatches.length === 0 && (
                  <TableRow>
                    <TableCell colSpan={TABLE_COLUMNS} align="center" sx={{ color: "text.secondary", py: 3 }}>
                      {LABELS.NO_FILTERED_MATCHES}
                    </TableCell>
                  </TableRow>
                )}
                {sortedMatches.map((match) => {
                  const pair = <T,>(value: T, opponentValue: T) =>
                    toHomeAway(match.is_home, value, opponentValue);
                  const opponentLeagueTeam = findLeagueTeam(
                    match.opponent.name,
                    match.opponent.crest_url
                  );
                  const ownTeam = {
                    route: undefined as string | undefined,
                    name: title,
                    shortName: toShortName(title, findLeagueTeam(title, crestUrl)),
                    crest: crestUrl,
                  };
                  const opponent = {
                    // Переход на страницу соперника — по id football-data из таблицы лиги
                    route:
                      opponentLeagueTeam && competitionCode
                        ? buildFootballTeamRoute(opponentLeagueTeam.id, {
                            name: opponentLeagueTeam.name,
                            competition: competitionCode,
                            crest: opponentLeagueTeam.crest,
                          })
                        : undefined,
                    name: match.opponent.name,
                    shortName: toShortName(match.opponent.name, opponentLeagueTeam),
                    crest: match.opponent.crest_url ?? undefined,
                  };
                  const [home, away] = pair(ownTeam, opponent);
                  const opponentPossession =
                    match.possession === null ? null : POSSESSION_TOTAL - match.possession;
                  const [homeGoals, awayGoals] = pair(match.goals_for, match.goals_against);
                  const secondHalfStart = match.corners.findIndex(
                    (corner) => corner.period !== MatchPeriod.FirstHalf
                  );
                  return (
                    <TableRow
                      key={match.match_id}
                      sx={{ bgcolor: RESULT_ROW_BG[match.result][themeMode] }}
                    >
                      <TableCell>{match.matchday ?? LABELS.EMPTY}</TableCell>
                      <TableCell>{formatDate(match.kickoff_at)}</TableCell>
                      {/* Клик по ячейке — страница матча; клик по сопернику — его страница (ссылка внутри) */}
                      <TableCell
                        title={LABELS.OPEN_MATCH}
                        onClick={() => navigate(buildFootballPlayedMatchRoute(match.match_id))}
                        sx={{
                          cursor: "pointer",
                          "&:hover .match-teams": { textDecoration: "underline" },
                        }}
                      >
                        <Box
                          className="match-teams"
                          sx={{ display: "flex", alignItems: "center", gap: 1, flexWrap: "wrap" }}
                        >
                          {[home, away].map((side, index) => (
                            <Box key={index} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
                              {index > 0 && <Typography color="text.secondary">–</Typography>}
                              <Box
                                {...(side.route
                                  ? {
                                      component: RouterLink,
                                      to: side.route,
                                      onClick: (event: MouseEvent) => event.stopPropagation(),
                                    }
                                  : {})}
                                title={side.name}
                                sx={{
                                  display: "flex",
                                  alignItems: "center",
                                  gap: 0.75,
                                  color: "text.primary",
                                  ...(side.route && {
                                    "&:hover": { color: "primary.main", textDecoration: "underline" },
                                  }),
                                }}
                              >
                                <Avatar src={side.crest} sx={{ width: 22, height: 22 }} />
                                <Typography variant="body2" fontWeight={side === ownTeam ? 700 : 400}>
                                  {side.shortName}
                                </Typography>
                              </Box>
                            </Box>
                          ))}
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        <Box sx={{ display: "flex", alignItems: "center", justifyContent: "center", gap: 1 }}>
                          <Typography fontWeight={700}>
                            {homeGoals}:{awayGoals}
                          </Typography>
                          {match.comebacks > 0 && (
                            <Chip
                              size="small"
                              variant="outlined"
                              color="success"
                              label={LABELS.COMEBACK_BADGE}
                              title={`${LABELS.COMEBACK_TITLE}: ${match.comebacks}`}
                            />
                          )}
                          {match.lost_after_leading && (
                            <Chip
                              size="small"
                              variant="outlined"
                              color="error"
                              label={LABELS.LOST_LEAD_BADGE}
                              title={LABELS.LOST_AFTER_LEADING_TITLE}
                            />
                          )}
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        {formatPair(pair(match.corners_for, match.corners_against))}
                      </TableCell>
                      <TableCell>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <Box sx={{ display: "flex", flexWrap: "wrap", alignItems: "center", gap: 0.5, flex: 1 }}>
                            {match.corners.map((corner, index) => {
                              const [homeBefore, awayBefore] = pair(
                                corner.goals_for_before,
                                corner.goals_against_before
                              );
                              return (
                                <Fragment key={index}>
                                  {/* Граница таймов — перед первым угловым 2-го тайма */}
                                  {index === secondHalfStart && <HalfDivider />}
                                  <Chip
                                    size="small"
                                    variant="outlined"
                                    label={`${formatCornerMinute(corner)} ${homeBefore}:${awayBefore}`}
                                  />
                                </Fragment>
                              );
                            })}
                            {/* Во 2-м тайме угловых не было — граница после всех угловых */}
                            {match.corners.length > 0 && secondHalfStart === -1 && <HalfDivider />}
                          </Box>
                          <Tooltip
                            placement="left"
                            slotProps={{
                              tooltip: {
                                sx: {
                                  maxWidth: "none",
                                  bgcolor: "custom.chartTooltip",
                                  color: "text.primary",
                                  border: 1,
                                  borderColor: "custom.border",
                                  p: 1.5,
                                },
                              },
                            }}
                            title={
                              <MatchTimeline
                                match={match}
                                home={{ name: home.name, crest: home.crest, isOwn: home === ownTeam }}
                                away={{ name: away.name, crest: away.crest, isOwn: away === ownTeam }}
                              />
                            }
                          >
                            <Box
                              component="span"
                              tabIndex={0}
                              aria-label={LABELS.TIMELINE_ARIA}
                              sx={{
                                flexShrink: 0,
                                width: 20,
                                height: 20,
                                borderRadius: "50%",
                                border: 1,
                                borderColor: "text.secondary",
                                color: "text.secondary",
                                display: "inline-flex",
                                alignItems: "center",
                                justifyContent: "center",
                                fontSize: 12,
                                fontWeight: 700,
                                fontStyle: "italic",
                                fontFamily: "Georgia, serif",
                                cursor: "help",
                                "&:hover": { color: "primary.main", borderColor: "primary.main" },
                              }}
                            >
                              {LABELS.TIMELINE_ICON}
                            </Box>
                          </Tooltip>
                        </Box>
                      </TableCell>
                      <TableCell align="center">
                        {formatPair(pair(match.possession, opponentPossession), "–", "%")}
                      </TableCell>
                      <TableCell align="center">
                        {formatPair(pair(match.shots, match.opponent_shots))} (
                        {formatPair(pair(match.shots_on_target, match.opponent_shots_on_target))})
                      </TableCell>
                      <TableCell align="center">
                        {formatPair(pair(match.xg, match.opponent_xg))}
                      </TableCell>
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
