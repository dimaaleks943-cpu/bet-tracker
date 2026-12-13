import { useState } from "react";
import { Box, Paper, ToggleButton, ToggleButtonGroup, Typography, useTheme } from "@mui/material";
import { IMatchTeamStats, StatsPeriod } from "../../../../interfaces/match.interface";

const LABELS = {
  TITLE: "Статистика матча",
  NO_DATA: "Статистика матча не собрана",
} as const;

const PERIOD_LABELS: Record<StatsPeriod, string> = {
  [StatsPeriod.All]: "Матч",
  [StatsPeriod.FirstHalf]: "1-й тайм",
  [StatsPeriod.SecondHalf]: "2-й тайм",
};

enum StatFormat {
  Integer = "integer",
  Decimal = "decimal",
  Percent = "percent",
}

interface IStatRow {
  label: string;
  /** Ключ статистики SofaScore в `extra` */
  key: string;
  format?: StatFormat;
  /** Если в `extra` ключа нет (0 SofaScore не присылает) — значение из основных полей */
  fallback?: (stats: IMatchTeamStats) => number | null;
}

interface IStatGroup {
  title: string;
  rows: IStatRow[];
}

const STAT_GROUPS: IStatGroup[] = [
  {
    title: "Основное",
    rows: [
      { label: "Владение", key: "ballPossession", format: StatFormat.Percent, fallback: (s) => s.possession },
      { label: "Ожидаемые голы (xG)", key: "expectedGoals", format: StatFormat.Decimal, fallback: (s) => s.xg },
      { label: "Большие моменты", key: "bigChanceCreated" },
      { label: "Удары", key: "totalShotsOnGoal", fallback: (s) => s.shots },
      { label: "Удары в створ", key: "shotsOnGoal", fallback: (s) => s.shots_on_target },
      { label: "Угловые", key: "cornerKicks", fallback: (s) => s.corners },
      { label: "Фолы", key: "fouls", fallback: (s) => s.fouls },
      { label: "Офсайды", key: "offsides", fallback: (s) => s.offsides },
      { label: "Жёлтые карточки", key: "yellowCards", fallback: (s) => s.yellow_cards },
      { label: "Красные карточки", key: "redCards", fallback: (s) => s.red_cards },
    ],
  },
  {
    title: "Атака",
    rows: [
      { label: "Удары из штрафной", key: "totalShotsInsideBox" },
      { label: "Удары из-за штрафной", key: "totalShotsOutsideBox" },
      { label: "Заблокированные удары", key: "blockedScoringAttempt" },
      { label: "Попадания в каркас", key: "hitWoodwork" },
      { label: "Нереализованные большие моменты", key: "bigChanceMissed" },
      { label: "Касания в штрафной соперника", key: "touchesInOppBox" },
      { label: "Входы в финальную треть", key: "finalThirdEntries" },
    ],
  },
  {
    title: "Передачи",
    rows: [
      { label: "Передачи", key: "passes" },
      { label: "Точные передачи", key: "accuratePasses" },
      { label: "Точные длинные передачи", key: "accurateLongBalls" },
      { label: "Точные навесы", key: "accurateCross" },
    ],
  },
  {
    title: "Оборона",
    rows: [
      { label: "Отборы", key: "totalTackle" },
      { label: "Перехваты", key: "interceptionWon" },
      { label: "Подборы", key: "ballRecovery" },
      { label: "Выносы", key: "totalClearance" },
      { label: "Сейвы вратаря", key: "goalkeeperSaves" },
    ],
  },
];

const DECIMALS = 2;
const PERCENT = 100;
const BAR_HEIGHT = 6;

const formatValue = (value: number | null, format = StatFormat.Integer) => {
  if (value === null) return "—";
  if (format === StatFormat.Percent) return `${Math.round(value)}%`;
  if (format === StatFormat.Decimal) return value.toFixed(DECIMALS);
  return String(Math.round(value));
};

const rawValue = (stats: IMatchTeamStats | undefined, row: IStatRow, period: StatsPeriod) =>
  stats?.extra?.[period]?.[row.key] ?? null;

/** Основные поля есть только за весь матч, по таймам их нет */
const fallbackValue = (stats: IMatchTeamStats | undefined, row: IStatRow, period: StatsPeriod) =>
  period === StatsPeriod.All && stats && row.fallback ? row.fallback(stats) : null;

/**
 * Значения хозяев и гостей. SofaScore не присылает нулевые показатели: если ключ есть
 * только у одной команды, у другой это 0; если ни у кого — берём основные поля (за матч).
 */
const readPair = (
  home: IMatchTeamStats | undefined,
  away: IMatchTeamStats | undefined,
  row: IStatRow,
  period: StatsPeriod
): [number | null, number | null] => {
  const homeRaw = rawValue(home, row, period);
  const awayRaw = rawValue(away, row, period);
  if (homeRaw === null && awayRaw === null) {
    return [fallbackValue(home, row, period), fallbackValue(away, row, period)];
  }
  return [homeRaw ?? 0, awayRaw ?? 0];
};

interface IMatchStatsProps {
  home?: IMatchTeamStats;
  away?: IMatchTeamStats;
}

export const MatchStats = ({ home, away }: IMatchStatsProps) => {
  const theme = useTheme();
  const homeColor = theme.palette.custom.chartSeriesTeam;
  const awayColor = theme.palette.custom.chartSeriesOpponent;
  const [period, setPeriod] = useState(StatsPeriod.All);

  // Таймы показываем, только если по ним что-то собрано
  const availablePeriods = Object.values(StatsPeriod).filter(
    (p) => p === StatsPeriod.All || home?.extra?.[p] || away?.extra?.[p]
  );

  const groups = STAT_GROUPS.map((group) => ({
    ...group,
    rows: group.rows
      .map((row) => {
        const [homeValue, awayValue] = readPair(home, away, row, period);
        return { row, home: homeValue, away: awayValue };
      })
      .filter((item) => item.home !== null || item.away !== null),
  })).filter((group) => group.rows.length > 0);

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 }, border: 1, borderColor: "custom.border" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", alignItems: "center", gap: 2, mb: 2, flexWrap: "wrap" }}>
        <Typography variant="h6" fontWeight={600}>
          {LABELS.TITLE}
        </Typography>
        {availablePeriods.length > 1 && (
          <ToggleButtonGroup
            size="small"
            exclusive
            value={period}
            onChange={(_, value: StatsPeriod | null) => value && setPeriod(value)}
          >
            {availablePeriods.map((p) => (
              <ToggleButton key={p} value={p} sx={{ textTransform: "none", px: 1.5 }}>
                {PERIOD_LABELS[p]}
              </ToggleButton>
            ))}
          </ToggleButtonGroup>
        )}
      </Box>

      {groups.length === 0 ? (
        <Typography color="text.secondary">{LABELS.NO_DATA}</Typography>
      ) : (
        groups.map((group) => (
          <Box key={group.title} sx={{ mb: 2.5, "&:last-of-type": { mb: 0 } }}>
            <Typography
              variant="overline"
              color="text.secondary"
              sx={{ display: "block", textAlign: "center", mb: 0.5 }}
            >
              {group.title}
            </Typography>
            {group.rows.map(({ row, home: homeValue, away: awayValue }) => {
              const h = homeValue ?? 0;
              const a = awayValue ?? 0;
              const total = h + a;
              const homeShare = total > 0 ? (h / total) * PERCENT : 50;
              return (
                <Box key={row.key} sx={{ py: 0.75 }}>
                  <Box sx={{ display: "grid", gridTemplateColumns: "64px 1fr 64px", alignItems: "center" }}>
                    <Typography fontWeight={h > a ? 700 : 400} sx={{ textAlign: "left" }}>
                      {formatValue(homeValue, row.format)}
                    </Typography>
                    <Typography variant="body2" color="text.secondary" sx={{ textAlign: "center" }}>
                      {row.label}
                    </Typography>
                    <Typography fontWeight={a > h ? 700 : 400} sx={{ textAlign: "right" }}>
                      {formatValue(awayValue, row.format)}
                    </Typography>
                  </Box>
                  {/* Доли хозяев и гостей; 2px зазор между сегментами */}
                  <Box sx={{ display: "flex", gap: "2px", mt: 0.5, height: BAR_HEIGHT }}>
                    <Box
                      sx={{
                        width: `${homeShare}%`,
                        bgcolor: homeColor,
                        opacity: h >= a ? 1 : 0.45,
                        borderRadius: "4px 0 0 4px",
                      }}
                    />
                    <Box
                      sx={{
                        flex: 1,
                        bgcolor: awayColor,
                        opacity: a >= h ? 1 : 0.45,
                        borderRadius: "0 4px 4px 0",
                      }}
                    />
                  </Box>
                </Box>
              );
            })}
          </Box>
        ))
      )}
    </Paper>
  );
};
