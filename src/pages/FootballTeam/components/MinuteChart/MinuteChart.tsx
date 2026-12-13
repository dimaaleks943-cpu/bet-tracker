import { Box, Paper, Typography, useTheme } from "@mui/material";
import {
  Bar,
  BarChart,
  CartesianGrid,
  Cell,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis,
} from "recharts";
import { IMinuteIntervalRow, IMinuteIntervals } from "../../footballTeam.interface";

const LABELS = {
  SAMPLE: "Матчей в выборке",
  OF: "из",
  NO_DATA: "Нет матчей с собранной хронологией",
  ADDED_TIME_NOTE: "45+ и 90+ — добавленное время, отрезки короче 15 минут",
  MATCHES_SHORT: "матчей",
  TOTAL: "всего",
} as const;

const CHART_CONFIG = {
  HEIGHT: 260,
  MAX_PERCENT: 100,
  PERCENT_TICKS: [0, 25, 50, 75, 100],
  GRID_DASH: "3 3",
  BAR_RADIUS: [4, 4, 0, 0] as [number, number, number, number],
  BAR_GAP: 2,
  ADDED_TIME_OPACITY: 0.55,
  CURSOR_OPACITY: 0.08,
} as const;

const DATA_KEYS = {
  LABEL: "label",
  TEAM_SHARE: "team.share",
  OPPONENT_SHARE: "opponent.share",
} as const;

interface IMinuteChartProps {
  title: string;
  teamLabel: string;
  opponentLabel: string;
  data: IMinuteIntervals;
}

const formatPercent = (value: number) => `${value}%`;

const LegendItem = ({ color, label }: { color: string; label: string }) => (
  <Box sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
    <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color }} />
    <Typography variant="caption" color="text.secondary">
      {label}
    </Typography>
  </Box>
);

export const MinuteChart = ({ title, teamLabel, opponentLabel, data }: IMinuteChartProps) => {
  const theme = useTheme();
  const teamColor = theme.palette.custom.chartSeriesTeam;
  const opponentColor = theme.palette.custom.chartSeriesOpponent;
  const sideLabel = (side: IMinuteIntervalRow["team"]) =>
    `${formatPercent(side.share)} (${side.matches} ${LABELS.OF} ${data.sampleSize} ${LABELS.MATCHES_SHORT}, ${LABELS.TOTAL} ${side.total})`;

  return (
    <Paper sx={{ p: 2, border: 1, borderColor: "custom.border" }}>
      <Box sx={{ display: "flex", justifyContent: "space-between", flexWrap: "wrap", gap: 1, mb: 1 }}>
        <Typography variant="subtitle1" fontWeight={600}>
          {title}
        </Typography>
        <Typography variant="body2" color="text.secondary">
          {LABELS.SAMPLE}: {data.sampleSize} {LABELS.OF} {data.totalMatches}
        </Typography>
      </Box>

      {data.rows.length === 0 ? (
        <Typography color="text.secondary" sx={{ py: 4, textAlign: "center" }}>
          {LABELS.NO_DATA}
        </Typography>
      ) : (
        <>
          <Box sx={{ display: "flex", gap: 2, mb: 1 }}>
            <LegendItem color={teamColor} label={teamLabel} />
            <LegendItem color={opponentColor} label={opponentLabel} />
          </Box>
          <Box sx={{ width: "100%", height: CHART_CONFIG.HEIGHT }}>
            <ResponsiveContainer width="100%" height="100%">
              <BarChart data={data.rows} barGap={CHART_CONFIG.BAR_GAP}>
                <CartesianGrid
                  vertical={false}
                  strokeDasharray={CHART_CONFIG.GRID_DASH}
                  stroke={theme.palette.custom.chartGrid}
                />
                <XAxis
                  dataKey={DATA_KEYS.LABEL}
                  stroke={theme.palette.text.secondary}
                  tickLine={false}
                  interval={0}
                />
                <YAxis
                  domain={[0, CHART_CONFIG.MAX_PERCENT]}
                  ticks={[...CHART_CONFIG.PERCENT_TICKS]}
                  tickFormatter={formatPercent}
                  stroke={theme.palette.text.secondary}
                  tickLine={false}
                  axisLine={false}
                  width={44}
                />
                <Tooltip
                  cursor={{ fill: theme.palette.text.primary, fillOpacity: CHART_CONFIG.CURSOR_OPACITY }}
                  content={({ active, payload }) => {
                    if (!active || !payload?.length) return null;
                    const row = payload[0].payload as IMinuteIntervalRow;
                    return (
                      <Box
                        sx={{
                          bgcolor: "custom.chartTooltip",
                          border: 1,
                          borderColor: "custom.border",
                          p: 1.5,
                          borderRadius: 2,
                        }}
                      >
                        <Typography variant="body2" fontWeight={700}>
                          {row.label}
                        </Typography>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <LegendItem color={teamColor} label={teamLabel} />
                          <Typography variant="body2">{sideLabel(row.team)}</Typography>
                        </Box>
                        <Box sx={{ display: "flex", alignItems: "center", gap: 1 }}>
                          <LegendItem color={opponentColor} label={opponentLabel} />
                          <Typography variant="body2">{sideLabel(row.opponent)}</Typography>
                        </Box>
                      </Box>
                    );
                  }}
                />
                <Bar dataKey={DATA_KEYS.TEAM_SHARE} fill={teamColor} radius={CHART_CONFIG.BAR_RADIUS}>
                  {data.rows.map((row) => (
                    <Cell
                      key={row.label}
                      fillOpacity={row.isAddedTime ? CHART_CONFIG.ADDED_TIME_OPACITY : 1}
                    />
                  ))}
                </Bar>
                <Bar
                  dataKey={DATA_KEYS.OPPONENT_SHARE}
                  fill={opponentColor}
                  radius={CHART_CONFIG.BAR_RADIUS}
                >
                  {data.rows.map((row) => (
                    <Cell
                      key={row.label}
                      fillOpacity={row.isAddedTime ? CHART_CONFIG.ADDED_TIME_OPACITY : 1}
                    />
                  ))}
                </Bar>
              </BarChart>
            </ResponsiveContainer>
          </Box>
          <Typography variant="caption" color="text.secondary">
            {LABELS.ADDED_TIME_NOTE}
          </Typography>
        </>
      )}
    </Paper>
  );
};
