import { useId } from "react";
import { Box, Paper, Typography, useTheme } from "@mui/material";
import {
  GOAL_EVENT_TYPES,
  IMatchDetail,
  IMatchEvent,
  MatchEventType,
} from "../../../../interfaces/match.interface";
import { MatchPeriod } from "../../../../interfaces/team.interface";
import { SEMANTIC_COLORS } from "../../../../constants/color/color.consts";

const LABELS = {
  TITLE: "Ход матча",
  SUBTITLE: "Давление (Match Momentum), голы, угловые и карточки по минутам",
  YELLOW_CARD: "Жёлтая карточка",
  RED_CARD: "Красная карточка",
  LEGEND_CARD: "карточка",
  HALF_TIME: "Перерыв",
  FULL_TIME: "Конец матча",
  GOAL: "Гол",
  CORNER: "Угловой",
  OWN_GOAL: "автогол",
  PENALTY: "пен.",
  SCORE_BEFORE: "счёт до",
  LEGEND_GOAL: "гол",
  LEGEND_CORNER: "угловой",
  LEGEND_MOMENTUM: "заливка — давление",
  NO_DATA: "Хронология матча не собрана",
} as const;

/**
 * Геометрия (viewBox): время идёт сверху вниз, хозяева — слева от центральной оси, гости — справа.
 * Слева направо: минуты | подписи хозяев | мячи | карточки | полоса давления | карточки | мячи | подписи гостей.
 * Полоса давления занимает больше половины ширины — это главный элемент графика.
 */
const LAYOUT = {
  WIDTH: 1040,
  HEADER: 72,
  CREST: 48,
  TICK_X: 34,
  HOME_BALL_X: 206,
  HOME_CARD_X: 232,
  AREA_LEFT: 250,
  AREA_RIGHT: 790,
  AWAY_CARD_X: 808,
  AWAY_BALL_X: 834,
  LABEL_GAP: 18,
  PX_PER_MINUTE: 10,
  HALF_GAP: 44,
  FOOTER: 36,
  CORNER_LENGTH: 84,
  CARD_WIDTH: 10,
  CARD_HEIGHT: 14,
  FLAG_WIDTH: 10,
  FLAG_HEIGHT: 13,
  GOAL_RADIUS: 11,
  BAND_OPACITY: 0.06,
  MOMENTUM_OPACITY: 0.45,
  LABEL_FONT: 13,
  TICK_FONT: 12,
} as const;

const HALF_MINUTES = 45;
const TICK_STEP = 15;
/** Ширина добавленного времени, если его длина неизвестна (событий в нём нет, а точка графика есть) */
const DEFAULT_ADDED_SPAN = 3;
const MOMENTUM_MAX = 100;
const GOAL_ICON = "⚽";

const HALVES = [
  { period: MatchPeriod.FirstHalf, start: 0 },
  { period: MatchPeriod.SecondHalf, start: HALF_MINUTES },
] as const;

const formatMinute = (event: IMatchEvent) =>
  event.added_minute ? `${event.minute}+${event.added_minute}'` : `${event.minute}'`;

const isGoal = (event: IMatchEvent) => GOAL_EVENT_TYPES.includes(event.type);

const CARD_TYPES: readonly MatchEventType[] = [MatchEventType.YellowCard, MatchEventType.RedCard];

const CARD_STYLE: Record<string, { color: string; label: string }> = {
  [MatchEventType.YellowCard]: { color: SEMANTIC_COLORS.yellowCard, label: LABELS.YELLOW_CARD },
  [MatchEventType.RedCard]: { color: SEMANTIC_COLORS.redCard, label: LABELS.RED_CARD },
};

const shortName = (fullName: string | null) => (fullName ? fullName.split(" ").slice(-1)[0] : "");

export const MatchFlow = ({ match }: { match: IMatchDetail }) => {
  const theme = useTheme();
  const clipId = useId();
  const homeColor = theme.palette.custom.chartSeriesTeam;
  const awayColor = theme.palette.custom.chartSeriesOpponent;
  const textColor = theme.palette.text.secondary;
  const textStrong = theme.palette.text.primary;
  const surfaceColor = theme.palette.background.paper;
  const gridColor = theme.palette.custom.chartGrid;

  const homeId = match.home_team.id;
  const events = match.events.filter(
    (event) =>
      (isGoal(event) || CARD_TYPES.includes(event.type) || event.type === MatchEventType.Corner) &&
      HALVES.some((half) => half.period === event.period)
  );
  const momentum = match.momentum;

  if (events.length === 0 && momentum.length === 0) {
    return (
      <Paper sx={{ p: 3, border: 1, borderColor: "custom.border" }}>
        <Typography variant="h6" fontWeight={600} gutterBottom>
          {LABELS.TITLE}
        </Typography>
        <Typography color="text.secondary">{LABELS.NO_DATA}</Typography>
      </Paper>
    );
  }

  const centerX = (LAYOUT.AREA_LEFT + LAYOUT.AREA_RIGHT) / 2;
  const amplitude = (LAYOUT.AREA_RIGHT - LAYOUT.AREA_LEFT) / 2;

  // Вертикальная раскладка таймов: высота тайма = 45 минут + его добавленное время
  let cursorY = LAYOUT.HEADER;
  const halves = HALVES.map((half, index) => {
    const end = half.start + HALF_MINUTES;
    const maxAdded = Math.max(
      0,
      ...events.filter((e) => e.period === half.period).map((e) => e.added_minute ?? 0)
    );
    const points = momentum.filter((point) =>
      index === 0 ? point.minute <= end + 0.5 : point.minute > half.start + 0.5
    );
    const hasAddedPoint = points.some((point) => point.minute > end);
    const addedSpan = maxAdded || (hasAddedPoint ? DEFAULT_ADDED_SPAN : 0);
    const y0 = cursorY;
    const height = (HALF_MINUTES + addedSpan) * LAYOUT.PX_PER_MINUTE;
    cursorY += height + LAYOUT.HALF_GAP;
    const toY = (minute: number) => y0 + (minute - half.start) * LAYOUT.PX_PER_MINUTE;
    return { ...half, end, maxAdded, addedSpan, points, y0, height, toY };
  });
  const svgHeight = cursorY - LAYOUT.HALF_GAP + LAYOUT.FOOTER;

  const eventY = (event: IMatchEvent) => {
    const half = halves.find((h) => h.period === event.period)!;
    return half.toY(event.minute + (event.added_minute ?? 0));
  };

  // Плюс — давление хозяев (влево), минус — гостей (вправо); |value| > 100 обрезаем
  const momentumX = (value: number) =>
    centerX - (Math.max(-MOMENTUM_MAX, Math.min(MOMENTUM_MAX, value)) / MOMENTUM_MAX) * amplitude;

  const momentumPath = (half: (typeof halves)[number]) => {
    if (half.points.length === 0) return null;
    const coords: [number, number][] = [[centerX, half.y0]];
    half.points.forEach((point) => {
      const x = momentumX(point.value);
      if (point.minute > half.end) {
        coords.push([x, half.toY(half.end)], [x, half.y0 + half.height]);
      } else {
        coords.push([x, half.toY(point.minute)]);
      }
    });
    coords.push([centerX, coords[coords.length - 1][1]]);
    return `M ${coords.map(([x, y]) => `${x.toFixed(1)} ${y.toFixed(1)}`).join(" L ")} Z`;
  };

  const scoreLine = (home: number, away: number) => `${home}:${away}`;
  const goalLabel = (event: IMatchEvent, isHome: boolean) => {
    const home = event.home_score_before + (isHome ? 1 : 0);
    const away = event.away_score_before + (isHome ? 0 : 1);
    const note =
      event.type === MatchEventType.OwnGoal
        ? ` (${LABELS.OWN_GOAL})`
        : event.type === MatchEventType.PenaltyGoal
          ? ` (${LABELS.PENALTY})`
          : "";
    return { minute: formatMinute(event), name: `${shortName(event.player_name)}${note}`, score: scoreLine(home, away) };
  };

  const halfTimeScore =
    match.home_score_ht !== null && match.away_score_ht !== null
      ? ` · ${scoreLine(match.home_score_ht, match.away_score_ht)}`
      : "";
  const fullTimeScore =
    match.home_score !== null && match.away_score !== null
      ? ` · ${scoreLine(match.home_score, match.away_score)}`
      : "";

  return (
    <Paper sx={{ p: { xs: 2, sm: 3 }, border: 1, borderColor: "custom.border", textAlign: "left" }}>
      <Typography variant="h6" fontWeight={600}>
        {LABELS.TITLE}
      </Typography>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 2 }}>
        {LABELS.SUBTITLE}
      </Typography>

      <Box sx={{ width: "100%" }}>
        <svg
          width="100%"
          viewBox={`0 0 ${LAYOUT.WIDTH} ${svgHeight}`}
          role="img"
          aria-label={`${match.home_team.name} – ${match.away_team.name}`}
          style={{ display: "block" }}
        >
          <defs>
            <clipPath id={`${clipId}-home`}>
              <rect x={0} y={0} width={centerX} height={svgHeight} />
            </clipPath>
            <clipPath id={`${clipId}-away`}>
              <rect x={centerX} y={0} width={LAYOUT.WIDTH - centerX} height={svgHeight} />
            </clipPath>
          </defs>

          {/* Шапка: эмблемы над своими сторонами */}
          {[
            { team: match.home_team, x: (LAYOUT.AREA_LEFT + centerX) / 2 },
            { team: match.away_team, x: (centerX + LAYOUT.AREA_RIGHT) / 2 },
          ].map(({ team, x }) =>
            team.crest_url ? (
              <image
                key={team.id}
                href={team.crest_url}
                x={x - LAYOUT.CREST / 2}
                y={(LAYOUT.HEADER - LAYOUT.CREST) / 2 - 6}
                width={LAYOUT.CREST}
                height={LAYOUT.CREST}
              >
                <title>{team.name}</title>
              </image>
            ) : null
          )}

          {halves.map((half, index) => {
            const path = momentumPath(half);
            return (
              <g key={half.period}>
                <rect
                  x={LAYOUT.AREA_LEFT}
                  y={half.y0}
                  width={centerX - LAYOUT.AREA_LEFT}
                  height={half.height}
                  fill={homeColor}
                  fillOpacity={LAYOUT.BAND_OPACITY}
                />
                <rect
                  x={centerX}
                  y={half.y0}
                  width={LAYOUT.AREA_RIGHT - centerX}
                  height={half.height}
                  fill={awayColor}
                  fillOpacity={LAYOUT.BAND_OPACITY}
                />
                {/* Сетка и подписи минут каждые 15 минут */}
                {Array.from({ length: HALF_MINUTES / TICK_STEP + 1 }, (_, i) => half.start + i * TICK_STEP)
                  .filter((minute) => index === 0 || minute !== half.start)
                  .map((minute) => (
                    <g key={minute}>
                      <line
                        x1={LAYOUT.AREA_LEFT}
                        x2={LAYOUT.AREA_RIGHT}
                        y1={half.toY(minute)}
                        y2={half.toY(minute)}
                        stroke={gridColor}
                        strokeDasharray="3 4"
                      />
                      <text
                        x={LAYOUT.TICK_X}
                        y={half.toY(minute) + 4}
                        fill={textColor}
                        fontSize={LAYOUT.TICK_FONT}
                        textAnchor="end"
                      >
                        {minute}'
                      </text>
                    </g>
                  ))}
                {path && (
                  <>
                    <path d={path} fill={homeColor} fillOpacity={LAYOUT.MOMENTUM_OPACITY} clipPath={`url(#${clipId}-home)`} />
                    <path d={path} fill={awayColor} fillOpacity={LAYOUT.MOMENTUM_OPACITY} clipPath={`url(#${clipId}-away)`} />
                  </>
                )}
                {/* Добавленное время */}
                {half.addedSpan > 0 && (
                  <>
                    <line
                      x1={LAYOUT.AREA_LEFT}
                      x2={LAYOUT.AREA_RIGHT}
                      y1={half.toY(half.end)}
                      y2={half.toY(half.end)}
                      stroke={textColor}
                      strokeDasharray="2 3"
                      strokeOpacity={0.7}
                    />
                    {half.maxAdded > 0 && (
                      <text
                        x={LAYOUT.TICK_X}
                        y={half.y0 + half.height}
                        fill={textColor}
                        fontSize={LAYOUT.TICK_FONT}
                        textAnchor="end"
                      >
                        +{half.maxAdded}
                      </text>
                    )}
                  </>
                )}
                <line
                  x1={centerX}
                  x2={centerX}
                  y1={half.y0}
                  y2={half.y0 + half.height}
                  stroke={gridColor}
                  strokeWidth={1.5}
                />
                {/* Перерыв / конец матча — подпись со счётом под таймом */}
                <text
                  x={centerX}
                  y={half.y0 + half.height + (index === 0 ? LAYOUT.HALF_GAP / 2 + 5 : 24)}
                  fill={textStrong}
                  fontSize={LAYOUT.LABEL_FONT}
                  fontWeight={600}
                  textAnchor="middle"
                >
                  {index === 0 ? `${LABELS.HALF_TIME}${halfTimeScore}` : `${LABELS.FULL_TIME}${fullTimeScore}`}
                </text>
              </g>
            );
          })}

          {/* Угловые — горизонтальные флажки от оси в сторону подающей команды */}
          {events
            .filter((event) => event.type === MatchEventType.Corner)
            .map((event) => {
              const isHome = event.team_id === homeId;
              const y = eventY(event);
              const direction = isHome ? -1 : 1;
              const tipX = centerX + direction * LAYOUT.CORNER_LENGTH;
              const color = isHome ? homeColor : awayColor;
              return (
                <g key={event.id}>
                  <title>
                    {`${LABELS.CORNER} ${formatMinute(event)} — ${isHome ? match.home_team.name : match.away_team.name}, ${LABELS.SCORE_BEFORE} ${scoreLine(event.home_score_before, event.away_score_before)}`}
                  </title>
                  <line x1={centerX} x2={tipX} y1={y} y2={y} stroke={surfaceColor} strokeWidth={4} />
                  <line x1={centerX} x2={tipX} y1={y} y2={y} stroke={color} strokeWidth={2} />
                  <path
                    d={`M ${tipX} ${y} L ${tipX - (direction * LAYOUT.FLAG_HEIGHT) / 2} ${y + LAYOUT.FLAG_WIDTH} L ${tipX - direction * LAYOUT.FLAG_HEIGHT} ${y} Z`}
                    fill={color}
                    stroke={surfaceColor}
                    strokeWidth={1}
                  />
                  <rect
                    x={Math.min(centerX, tipX) - 4}
                    y={y - 6}
                    width={LAYOUT.CORNER_LENGTH + 8}
                    height={LAYOUT.FLAG_WIDTH + 12}
                    fill="transparent"
                  />
                </g>
              );
            })}

          {/* Голы — мячи по краям полосы с подписью: минута, автор, счёт после гола */}
          {events.filter(isGoal).map((event) => {
            const isHome = event.team_id === homeId;
            const y = eventY(event);
            const ballX = isHome ? LAYOUT.HOME_BALL_X : LAYOUT.AWAY_BALL_X;
            const edgeX = isHome ? LAYOUT.AREA_LEFT : LAYOUT.AREA_RIGHT;
            const color = isHome ? homeColor : awayColor;
            const label = goalLabel(event, isHome);
            const labelX = isHome
              ? LAYOUT.HOME_BALL_X - LAYOUT.LABEL_GAP
              : LAYOUT.AWAY_BALL_X + LAYOUT.LABEL_GAP;
            return (
              <g key={event.id}>
                <title>{`${LABELS.GOAL} ${label.minute} — ${label.name}, ${label.score}`}</title>
                <line
                  x1={edgeX}
                  x2={centerX}
                  y1={y}
                  y2={y}
                  stroke={color}
                  strokeOpacity={0.6}
                  strokeDasharray="4 3"
                />
                <circle cx={ballX} cy={y} r={LAYOUT.GOAL_RADIUS + 2} fill={color} />
                <text x={ballX} y={y + 5} fontSize={14} textAnchor="middle">
                  {GOAL_ICON}
                </text>
                <text
                  x={labelX}
                  y={y + 4}
                  fontSize={LAYOUT.LABEL_FONT}
                  textAnchor={isHome ? "end" : "start"}
                  fill={textStrong}
                >
                  <tspan fontWeight={700}>{label.minute}</tspan>
                  <tspan fill={textColor}>{` ${label.name} `}</tspan>
                  <tspan fontWeight={700}>{label.score}</tspan>
                </text>
              </g>
            );
          })}

          {/* Карточки — у края полосы своей команды, подпись: минута и фамилия */}
          {events
            .filter((event) => CARD_TYPES.includes(event.type))
            .map((event) => {
              const isHome = event.team_id === homeId;
              const y = eventY(event);
              const cardX = isHome ? LAYOUT.HOME_CARD_X : LAYOUT.AWAY_CARD_X;
              const style = CARD_STYLE[event.type];
              const labelX = isHome
                ? LAYOUT.HOME_BALL_X - LAYOUT.LABEL_GAP
                : LAYOUT.AWAY_BALL_X + LAYOUT.LABEL_GAP;
              const name = shortName(event.player_name);
              return (
                <g key={event.id}>
                  <title>
                    {`${style.label} ${formatMinute(event)} — ${name || (isHome ? match.home_team.name : match.away_team.name)}`}
                  </title>
                  <rect
                    x={cardX - LAYOUT.CARD_WIDTH / 2}
                    y={y - LAYOUT.CARD_HEIGHT / 2}
                    width={LAYOUT.CARD_WIDTH}
                    height={LAYOUT.CARD_HEIGHT}
                    rx={2}
                    fill={style.color}
                    stroke={surfaceColor}
                    strokeWidth={1}
                  />
                  <text
                    x={labelX}
                    y={y + 4}
                    fontSize={LAYOUT.TICK_FONT}
                    textAnchor={isHome ? "end" : "start"}
                    fill={textColor}
                  >
                    {`${formatMinute(event)} ${name}`}
                  </text>
                </g>
              );
            })}
        </svg>
      </Box>

      <Box sx={{ display: "flex", gap: 2, mt: 1.5, flexWrap: "wrap", justifyContent: "center" }}>
        {[
          { color: homeColor, label: match.home_team.name },
          { color: awayColor, label: match.away_team.name },
        ].map(({ color, label }) => (
          <Box key={label} sx={{ display: "flex", alignItems: "center", gap: 0.75 }}>
            <Box sx={{ width: 10, height: 10, borderRadius: 0.5, bgcolor: color }} />
            <Typography variant="caption" color="text.secondary">
              {label}
            </Typography>
          </Box>
        ))}
        <Typography variant="caption" color="text.secondary">
          {GOAL_ICON} {LABELS.LEGEND_GOAL} · ▸ {LABELS.LEGEND_CORNER} · ▮ {LABELS.LEGEND_CARD}
          {momentum.length > 0 && ` · ${LABELS.LEGEND_MOMENTUM}`}
        </Typography>
      </Box>
    </Paper>
  );
};
