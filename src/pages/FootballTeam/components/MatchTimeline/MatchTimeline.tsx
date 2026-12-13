import { useId } from "react";
import { Box, Typography, useTheme } from "@mui/material";
import {
  IMomentumPoint,
  ITeamMatchEvent,
  ITeamSeasonMatch,
  MatchPeriod,
} from "../../../../interfaces/team.interface";

const LABELS = {
  GOAL: "Гол",
  CORNER: "Угловой",
  LEGEND_GOAL: "гол",
  LEGEND_CORNER: "угловой",
  SCORE_BEFORE: "счёт до",
  SCORE_AFTER: "счёт",
  NO_TIMELINE: "Хронология матча не собрана",
  ADDED_TIME: "доб. время",
  LEGEND_MOMENTUM: "заливка — давление (Match Momentum)",
} as const;

/** Геометрия SVG: два тайма бок о бок, хозяева над осью, гости под ней */
const LAYOUT = {
  WIDTH: 560,
  HEIGHT: 230,
  GUTTER: 44,
  HALF_GAP: 14,
  /** Запас справа, чтобы мяч/флажок на последней минуте не обрезался */
  RIGHT_PAD: 14,
  PANEL_TOP: 46,
  PANEL_BOTTOM: 176,
  HOME_GOAL_Y: 26,
  AWAY_GOAL_Y: 196,
  TICK_Y: 224,
  CREST_SIZE: 24,
  CORNER_HEIGHT: 44,
  FLAG_WIDTH: 8,
  FLAG_HEIGHT: 6,
  GOAL_RADIUS: 9,
  PANEL_RADIUS: 4,
  BAND_OPACITY: 0.06,
  MOMENTUM_OPACITY: 0.45,
} as const;

const HALF_MINUTES = 45;
/** Ширина отрезка добавленного времени, если его длина неизвестна (событий в нём нет, а точка графика есть) */
const DEFAULT_ADDED_SPAN = 3;
const MOMENTUM_MAX = 100;
const TICK_STEP = 15;
const GOAL_ICON = "⚽";

const HALVES = [
  { period: MatchPeriod.FirstHalf, start: 0 },
  { period: MatchPeriod.SecondHalf, start: HALF_MINUTES },
] as const;

interface IMatchTimelineProps {
  match: ITeamSeasonMatch;
  /** Подписи и эмблемы в порядке «хозяева – гости» */
  home: { name: string; crest?: string; isOwn: boolean };
  away: { name: string; crest?: string; isOwn: boolean };
}

interface ITimelineEvent {
  event: ITeamMatchEvent;
  isHome: boolean;
  isGoal: boolean;
}

const formatMinute = (event: ITeamMatchEvent) =>
  event.added_minute ? `${event.minute}+${event.added_minute}'` : `${event.minute}'`;

export const MatchTimeline = ({ match, home, away }: IMatchTimelineProps) => {
  const theme = useTheme();
  const teamColor = theme.palette.custom.chartSeriesTeam;
  const opponentColor = theme.palette.custom.chartSeriesOpponent;
  const homeColor = home.isOwn ? teamColor : opponentColor;
  const awayColor = away.isOwn ? teamColor : opponentColor;
  const textColor = theme.palette.text.secondary;
  const surfaceColor = theme.palette.custom.chartTooltip;

  // События команды/соперника → хозяева/гости
  const tag = (events: ITeamMatchEvent[], isOwn: boolean, isGoal: boolean): ITimelineEvent[] =>
    events.map((event) => ({ event, isGoal, isHome: isOwn === match.is_home }));
  const events = [
    ...tag(match.corners, true, false),
    ...tag(match.opponent_corners, false, false),
    ...tag(match.goals, true, true),
    ...tag(match.opponent_goals, false, true),
  ].filter(({ event }) => HALVES.some((half) => half.period === event.period));

  const momentum = match.momentum;
  const clipId = useId();

  if (events.length === 0 && momentum.length === 0) {
    return (
      <Typography variant="body2" color="text.secondary">
        {LABELS.NO_TIMELINE}
      </Typography>
    );
  }

  const panelWidth =
    (LAYOUT.WIDTH - LAYOUT.GUTTER - LAYOUT.HALF_GAP - LAYOUT.RIGHT_PAD) / HALVES.length;
  const middleY = (LAYOUT.PANEL_TOP + LAYOUT.PANEL_BOTTOM) / 2;

  const halves = HALVES.map((half, index) => {
    const end = half.start + HALF_MINUTES;
    // Известная длина добавленного времени — по последнему событию в нём
    const maxAdded = Math.max(
      0,
      ...events
        .filter(({ event }) => event.period === half.period)
        .map(({ event }) => event.added_minute ?? 0)
    );
    // Точки графика тайма; добавленное время в графике — одна дробная точка (45.5 / 90.5)
    const points = momentum.filter((point) =>
      index === 0 ? point.minute <= end + 0.5 : point.minute > half.start + 0.5
    );
    const hasAddedPoint = points.some((point) => point.minute > end);
    const addedSpan = maxAdded || (hasAddedPoint ? DEFAULT_ADDED_SPAN : 0);
    const length = HALF_MINUTES + addedSpan;
    const x0 = LAYOUT.GUTTER + index * (panelWidth + LAYOUT.HALF_GAP);
    const toX = (minute: number) => x0 + ((minute - half.start) / length) * panelWidth;
    return { ...half, maxAdded, addedSpan, points, x0, toX, end };
  });

  // SofaScore изредка отдаёт |value| > 100 — обрезаем, чтобы не вылезать за полосу
  const momentumY = (value: number) =>
    middleY -
    (Math.max(-MOMENTUM_MAX, Math.min(MOMENTUM_MAX, value)) / MOMENTUM_MAX) *
      (middleY - LAYOUT.PANEL_TOP);

  /** Замкнутый на среднюю линию контур графика тайма; точка добавленного времени — плато до конца тайма */
  const momentumPath = (half: (typeof halves)[number]) => {
    if (half.points.length === 0) return null;
    const coords: [number, number][] = [[half.x0, middleY]];
    half.points.forEach((point: IMomentumPoint) => {
      const y = momentumY(point.value);
      if (point.minute > half.end) {
        coords.push([half.toX(half.end), y], [half.x0 + panelWidth, y]);
      } else {
        coords.push([half.toX(point.minute), y]);
      }
    });
    coords.push([coords[coords.length - 1][0], middleY]);
    return `M ${coords.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z`;
  };

  const eventX = ({ event }: ITimelineEvent) => {
    const half = halves.find((h) => h.period === event.period)!;
    // В добавленное время minute = 45/90, сдвигаем на added_minute
    return half.toX(event.minute + (event.added_minute ?? 0));
  };

  const scoreLabel = ({ event, isHome, isGoal }: ITimelineEvent) => {
    const [homeBefore, awayBefore] = match.is_home
      ? [event.goals_for_before, event.goals_against_before]
      : [event.goals_against_before, event.goals_for_before];
    if (!isGoal) return `${LABELS.SCORE_BEFORE} ${homeBefore}:${awayBefore}`;
    return `${LABELS.SCORE_AFTER} ${homeBefore + (isHome ? 1 : 0)}:${awayBefore + (isHome ? 0 : 1)}`;
  };

  const eventTitle = (item: ITimelineEvent) =>
    `${item.isGoal ? LABELS.GOAL : LABELS.CORNER} ${formatMinute(item.event)} — ${
      item.isHome ? home.name : away.name
    }, ${scoreLabel(item)}`;

  const corners = events.filter((item) => !item.isGoal);
  const goals = events.filter((item) => item.isGoal);

  return (
    <Box>
      <svg
        width={LAYOUT.WIDTH}
        height={LAYOUT.HEIGHT}
        viewBox={`0 0 ${LAYOUT.WIDTH} ${LAYOUT.HEIGHT}`}
        role="img"
        aria-label={`${home.name} – ${away.name}`}
      >
        {/* Эмблемы: хозяева сверху, гости снизу */}
        {[
          { side: home, y: (LAYOUT.PANEL_TOP + middleY) / 2 },
          { side: away, y: (middleY + LAYOUT.PANEL_BOTTOM) / 2 },
        ].map(({ side, y }) =>
          side.crest ? (
            <image
              key={side.name}
              href={side.crest}
              x={(LAYOUT.GUTTER - LAYOUT.CREST_SIZE) / 2 - 4}
              y={y - LAYOUT.CREST_SIZE / 2}
              width={LAYOUT.CREST_SIZE}
              height={LAYOUT.CREST_SIZE}
            >
              <title>{side.name}</title>
            </image>
          ) : null
        )}

        <defs>
          <clipPath id={`${clipId}-home`}>
            <rect x={0} y={0} width={LAYOUT.WIDTH} height={middleY} />
          </clipPath>
          <clipPath id={`${clipId}-away`}>
            <rect x={0} y={middleY} width={LAYOUT.WIDTH} height={LAYOUT.HEIGHT - middleY} />
          </clipPath>
        </defs>

        {halves.map((half) => (
          <g key={half.period}>
            <rect
              x={half.x0}
              y={LAYOUT.PANEL_TOP}
              width={panelWidth}
              height={middleY - LAYOUT.PANEL_TOP}
              fill={homeColor}
              fillOpacity={LAYOUT.BAND_OPACITY}
              rx={LAYOUT.PANEL_RADIUS}
            />
            <rect
              x={half.x0}
              y={middleY}
              width={panelWidth}
              height={LAYOUT.PANEL_BOTTOM - middleY}
              fill={awayColor}
              fillOpacity={LAYOUT.BAND_OPACITY}
              rx={LAYOUT.PANEL_RADIUS}
            />
            {/* Match Momentum: выше линии — давление хозяев, ниже — гостей */}
            {momentumPath(half) && (
              <>
                <path
                  d={momentumPath(half)!}
                  fill={homeColor}
                  fillOpacity={LAYOUT.MOMENTUM_OPACITY}
                  clipPath={`url(#${clipId}-home)`}
                />
                <path
                  d={momentumPath(half)!}
                  fill={awayColor}
                  fillOpacity={LAYOUT.MOMENTUM_OPACITY}
                  clipPath={`url(#${clipId}-away)`}
                />
              </>
            )}
            <line
              x1={half.x0}
              x2={half.x0 + panelWidth}
              y1={middleY}
              y2={middleY}
              stroke={theme.palette.custom.chartGrid}
            />
            {/* Граница основного и добавленного времени */}
            {half.addedSpan > 0 && (
              <line
                x1={half.toX(half.end)}
                x2={half.toX(half.end)}
                y1={LAYOUT.PANEL_TOP}
                y2={LAYOUT.PANEL_BOTTOM}
                stroke={textColor}
                strokeDasharray="2 3"
                strokeOpacity={0.6}
              >
                <title>{LABELS.ADDED_TIME}</title>
              </line>
            )}
            {/* Подписи минут: 0' только у первого тайма, чтобы у перерыва не было «45' 45'» */}
            {Array.from({ length: HALF_MINUTES / TICK_STEP + 1 }, (_, i) => half.start + i * TICK_STEP)
              .filter((minute) => minute > 0 && minute !== half.start)
              .concat(half.start === 0 ? [0] : [])
              .map((minute) => (
                <text
                  key={minute}
                  x={half.toX(minute)}
                  y={LAYOUT.TICK_Y}
                  fill={textColor}
                  fontSize={10}
                  textAnchor={minute === 0 ? "start" : "middle"}
                >
                  {minute}'
                </text>
              ))}
            {/* Добавленное время — подпись внутри полосы, по центру отрезка */}
            {half.maxAdded > 0 && (
              <text
                x={(half.toX(half.end) + half.x0 + panelWidth) / 2}
                y={LAYOUT.PANEL_BOTTOM - 5}
                fill={textColor}
                fontSize={9}
                textAnchor="middle"
              >
                +{half.maxAdded}
              </text>
            )}
          </g>
        ))}

        {/* Угловые — флажки от оси: хозяева вверх, гости вниз */}
        {corners.map((item, index) => {
          const x = eventX(item);
          const direction = item.isHome ? -1 : 1;
          const tipY = middleY + direction * LAYOUT.CORNER_HEIGHT;
          const color = item.isHome ? homeColor : awayColor;
          return (
            <g key={`corner-${index}`}>
              <title>{eventTitle(item)}</title>
              {/* Обводка цветом фона — чтобы флажок не сливался с заливкой давления того же цвета */}
              <line x1={x} x2={x} y1={middleY} y2={tipY} stroke={surfaceColor} strokeWidth={4} />
              <line x1={x} x2={x} y1={middleY} y2={tipY} stroke={color} strokeWidth={2} />
              <path
                d={`M ${x} ${tipY} L ${x + LAYOUT.FLAG_WIDTH} ${tipY - (direction * LAYOUT.FLAG_HEIGHT) / 2} L ${x} ${tipY - direction * LAYOUT.FLAG_HEIGHT} Z`}
                fill={color}
                stroke={surfaceColor}
                strokeWidth={1}
              />
              {/* Широкая невидимая зона наведения */}
              <rect
                x={x - 5}
                y={Math.min(middleY, tipY) - LAYOUT.FLAG_HEIGHT}
                width={LAYOUT.FLAG_WIDTH + 8}
                height={LAYOUT.CORNER_HEIGHT + LAYOUT.FLAG_HEIGHT * 2}
                fill="transparent"
              />
            </g>
          );
        })}

        {/* Голы — мячи над (хозяева) и под (гости) полосой */}
        {goals.map((item, index) => {
          const x = eventX(item);
          const y = item.isHome ? LAYOUT.HOME_GOAL_Y : LAYOUT.AWAY_GOAL_Y;
          const edgeY = item.isHome ? LAYOUT.PANEL_TOP : LAYOUT.PANEL_BOTTOM;
          const color = item.isHome ? homeColor : awayColor;
          return (
            <g key={`goal-${index}`}>
              <title>{eventTitle(item)}</title>
              <line
                x1={x}
                x2={x}
                y1={edgeY}
                y2={middleY}
                stroke={color}
                strokeOpacity={0.5}
                strokeDasharray="3 2"
              />
              <circle cx={x} cy={y} r={LAYOUT.GOAL_RADIUS + 2} fill={color} />
              <text x={x} y={y + 4} fontSize={13} textAnchor="middle">
                {GOAL_ICON}
              </text>
            </g>
          );
        })}
      </svg>

      <Box sx={{ display: "flex", gap: 2, mt: 0.5, flexWrap: "wrap" }}>
        {[
          { color: homeColor, label: home.name },
          { color: awayColor, label: away.name },
        ].map(({ color, label }) => (
          <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color }} />
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
          </Box>
        ))}
        <Typography variant="caption" color="text.secondary">
          {GOAL_ICON} {LABELS.LEGEND_GOAL} · ▸ {LABELS.LEGEND_CORNER}
          {momentum.length > 0 && ` · ${LABELS.LEGEND_MOMENTUM}`}
        </Typography>
      </Box>
    </Box>
  );
};
