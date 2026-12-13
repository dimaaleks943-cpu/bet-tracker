import { useState } from "react";
import {
  Box,
  Table,
  TableBody,
  TableCell,
  TableContainer,
  TableHead,
  TableRow,
  ToggleButton,
  ToggleButtonGroup,
  Typography,
} from "@mui/material";
import { IFootballTeam } from "../../../../interfaces/football.interface";
import {
  IntervalMetric,
  IIntervalRow,
  IEventIntervalsLabels,
  IIntervalValues,
  ITeamEventIntervals,
} from "../../footballMatch.interface";

const LABELS = {
  HINT: "45+ и 90+ — добавленное время тайма, отрезки короче 15 минут",
  INTERVAL: "Минуты",
  EMPTY: "—",
} as const;

const METRIC_LABELS: Record<IntervalMetric, string> = {
  [IntervalMetric.Median]: "Медиана",
  [IntervalMetric.Average]: "Среднее",
  [IntervalMetric.Share]: "% матчей",
};

const DECIMALS = 1;

/** Компактные ячейки, чтобы таблица помещалась в боковую колонку */
const TABLE_SX = { "& .MuiTableCell-root": { px: 1 } } as const;

const formatValue = (values: IIntervalValues, metric: IntervalMetric) => {
  switch (metric) {
    case IntervalMetric.Median:
      return String(values.median);
    case IntervalMetric.Average:
      return values.average.toFixed(DECIMALS);
    case IntervalMetric.Share:
      return `${Math.round(values.share)}%`;
  }
};

const metricValue = (values: IIntervalValues, metric: IntervalMetric) => {
  switch (metric) {
    case IntervalMetric.Median:
      return values.median;
    case IntervalMetric.Average:
      return values.average;
    case IntervalMetric.Share:
      return values.share;
  }
};

type ColumnSelector = (row: IIntervalRow) => IIntervalValues;

interface IColumn {
  key: string;
  data: ITeamEventIntervals | null;
  select: ColumnSelector;
}

const selectFor: ColumnSelector = (row) => row.valuesFor;
const selectAgainst: ColumnSelector = (row) => row.valuesAgainst;

/** Максимум в колонке — чтобы подсветить отрезок с наибольшим числом событий */
const columnMax = (column: IColumn, metric: IntervalMetric) => {
  const rows = column.data?.rows ?? [];
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((row) => metricValue(column.select(row), metric)));
  return max > 0 ? max : null;
};

interface IEventIntervalsProps {
  labels: IEventIntervalsLabels;
  homeTeam: IFootballTeam;
  awayTeam: IFootballTeam;
  home: ITeamEventIntervals | null;
  away: ITeamEventIntervals | null;
}

/** Таблица событий (угловых, голов) по отрезкам для обеих команд матча */
export const EventIntervals = ({ labels, homeTeam, awayTeam, home, away }: IEventIntervalsProps) => {
  const [metric, setMetric] = useState(IntervalMetric.Average);

  const columns: IColumn[] = [
    { key: "home-for", data: home, select: selectFor },
    { key: "home-against", data: home, select: selectAgainst },
    { key: "away-for", data: away, select: selectFor },
    { key: "away-against", data: away, select: selectAgainst },
  ];
  const maxByColumn = columns.map((column) => columnMax(column, metric));
  const intervalLabels = (home?.rows.length ? home : away)?.rows.map((row) => row.label) ?? [];
  const hasData = intervalLabels.length > 0;

  const renderSample = (team: IFootballTeam, data: ITeamEventIntervals | null) => (
    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
      {team.shortName || team.name}: {labels.sample} — {data?.sampleSize ?? 0} из{" "}
      {data?.totalMatches ?? 0}
    </Typography>
  );

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={600}>
        {labels.title}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
        {LABELS.HINT}
      </Typography>
      <ToggleButtonGroup
        size="small"
        exclusive
        fullWidth
        value={metric}
        onChange={(_, value: IntervalMetric | null) => value && setMetric(value)}
        sx={{ mb: 2 }}
      >
        {Object.values(IntervalMetric).map((value) => (
          <ToggleButton key={value} value={value} sx={{ textTransform: "none" }}>
            {METRIC_LABELS[value]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      {!hasData ? (
        <Typography variant="body2" color="text.secondary">
          {labels.noData}
        </Typography>
      ) : (
        <TableContainer sx={{ border: 1, borderColor: "custom.border", borderRadius: 1, mb: 1 }}>
          <Table size="small" sx={TABLE_SX}>
            <TableHead>
              <TableRow>
                <TableCell rowSpan={2}>{LABELS.INTERVAL}</TableCell>
                <TableCell align="center" colSpan={2}>
                  {homeTeam.shortName || homeTeam.name}
                </TableCell>
                <TableCell align="center" colSpan={2}>
                  {awayTeam.shortName || awayTeam.name}
                </TableCell>
              </TableRow>
              <TableRow>
                {columns.map((column) => (
                  <TableCell key={column.key} align="center">
                    {column.select === selectFor ? labels.forLabel : labels.againstLabel}
                  </TableCell>
                ))}
              </TableRow>
            </TableHead>
            <TableBody>
              {intervalLabels.map((label, rowIndex) => (
                <TableRow key={label}>
                  <TableCell>{label}</TableCell>
                  {columns.map((column, columnIndex) => {
                    const row = column.data?.rows[rowIndex];
                    if (!row) {
                      return (
                        <TableCell key={column.key} align="center" sx={{ color: "text.secondary" }}>
                          {LABELS.EMPTY}
                        </TableCell>
                      );
                    }
                    const values = column.select(row);
                    const isPeak = metricValue(values, metric) === maxByColumn[columnIndex];
                    return (
                      <TableCell
                        key={column.key}
                        align="center"
                        sx={{
                          fontWeight: isPeak ? 700 : 400,
                          color: isPeak ? "primary.main" : "text.primary",
                        }}
                      >
                        {formatValue(values, metric)}
                      </TableCell>
                    );
                  })}
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </TableContainer>
      )}

      {metric === IntervalMetric.Share && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          {labels.shareHint}
        </Typography>
      )}
      {renderSample(homeTeam, home)}
      {renderSample(awayTeam, away)}
    </Box>
  );
};
