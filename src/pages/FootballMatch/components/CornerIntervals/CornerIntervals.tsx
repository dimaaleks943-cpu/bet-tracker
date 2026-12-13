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
  CornerMetric,
  ICornerIntervalRow,
  ICornerIntervalValues,
  ITeamCornerIntervals,
} from "../../footballMatch.interface";

const LABELS = {
  TITLE: "Угловые по отрезкам",
  HINT: "45+ и 90+ — добавленное время тайма, отрезки короче 15 минут",
  SHARE_HINT: "% матчей — доля матчей, где в отрезке был хотя бы один угловой",
  INTERVAL: "Минуты",
  FOR: "За",
  AGAINST: "Против",
  SAMPLE: "Матчей с хронологией угловых",
  NO_DATA: "Нет матчей с собранной хронологией угловых",
  EMPTY: "—",
} as const;

const METRIC_LABELS: Record<CornerMetric, string> = {
  [CornerMetric.Median]: "Медиана",
  [CornerMetric.Average]: "Среднее",
  [CornerMetric.Share]: "% матчей",
};

const DECIMALS = 1;

/** Компактные ячейки, чтобы таблица помещалась в боковую колонку */
const TABLE_SX = { "& .MuiTableCell-root": { px: 1 } } as const;

const formatValue = (values: ICornerIntervalValues, metric: CornerMetric) => {
  switch (metric) {
    case CornerMetric.Median:
      return String(values.median);
    case CornerMetric.Average:
      return values.average.toFixed(DECIMALS);
    case CornerMetric.Share:
      return `${Math.round(values.share)}%`;
  }
};

const metricValue = (values: ICornerIntervalValues, metric: CornerMetric) => {
  switch (metric) {
    case CornerMetric.Median:
      return values.median;
    case CornerMetric.Average:
      return values.average;
    case CornerMetric.Share:
      return values.share;
  }
};

type ColumnSelector = (row: ICornerIntervalRow) => ICornerIntervalValues;

interface IColumn {
  key: string;
  data: ITeamCornerIntervals | null;
  select: ColumnSelector;
}

const selectFor: ColumnSelector = (row) => row.cornersFor;
const selectAgainst: ColumnSelector = (row) => row.cornersAgainst;

/** Максимум в колонке — чтобы подсветить самый «угловой» отрезок */
const columnMax = (column: IColumn, metric: CornerMetric) => {
  const rows = column.data?.rows ?? [];
  if (rows.length === 0) return null;
  const max = Math.max(...rows.map((row) => metricValue(column.select(row), metric)));
  return max > 0 ? max : null;
};

interface ICornerIntervalsProps {
  homeTeam: IFootballTeam;
  awayTeam: IFootballTeam;
  home: ITeamCornerIntervals | null;
  away: ITeamCornerIntervals | null;
}

export const CornerIntervals = ({ homeTeam, awayTeam, home, away }: ICornerIntervalsProps) => {
  const [metric, setMetric] = useState(CornerMetric.Average);

  const columns: IColumn[] = [
    { key: "home-for", data: home, select: selectFor },
    { key: "home-against", data: home, select: selectAgainst },
    { key: "away-for", data: away, select: selectFor },
    { key: "away-against", data: away, select: selectAgainst },
  ];
  const maxByColumn = columns.map((column) => columnMax(column, metric));
  const intervalLabels = (home?.rows.length ? home : away)?.rows.map((row) => row.label) ?? [];
  const hasData = intervalLabels.length > 0;

  const renderSample = (team: IFootballTeam, data: ITeamCornerIntervals | null) => (
    <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
      {team.shortName || team.name}: {LABELS.SAMPLE} — {data?.sampleSize ?? 0} из{" "}
      {data?.totalMatches ?? 0}
    </Typography>
  );

  return (
    <Box>
      <Typography variant="subtitle1" fontWeight={600}>
        {LABELS.TITLE}
      </Typography>
      <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
        {LABELS.HINT}
      </Typography>
      <ToggleButtonGroup
        size="small"
        exclusive
        fullWidth
        value={metric}
        onChange={(_, value: CornerMetric | null) => value && setMetric(value)}
        sx={{ mb: 2 }}
      >
        {Object.values(CornerMetric).map((value) => (
          <ToggleButton key={value} value={value} sx={{ textTransform: "none" }}>
            {METRIC_LABELS[value]}
          </ToggleButton>
        ))}
      </ToggleButtonGroup>

      {!hasData ? (
        <Typography variant="body2" color="text.secondary">
          {LABELS.NO_DATA}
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
                    {column.select === selectFor ? LABELS.FOR : LABELS.AGAINST}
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

      {metric === CornerMetric.Share && (
        <Typography variant="caption" color="text.secondary" sx={{ display: "block" }}>
          {LABELS.SHARE_HINT}
        </Typography>
      )}
      {renderSample(homeTeam, home)}
      {renderSample(awayTeam, away)}
    </Box>
  );
};
