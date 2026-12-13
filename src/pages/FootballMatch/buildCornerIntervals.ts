import { ITeamMatchEvent, ITeamSeasonMatch, MatchPeriod } from "../../interfaces/team.interface";
import {
  ICornerInterval,
  ICornerIntervalValues,
  ITeamCornerIntervals,
} from "./footballMatch.interface";

const PERCENT = 100;

/** Добавленное время уходит в последний отрезок тайма (maxMinute = Infinity) */
const CORNER_INTERVALS: ICornerInterval[] = [
  { label: "0–15", period: MatchPeriod.FirstHalf, maxMinute: 15 },
  { label: "15–30", period: MatchPeriod.FirstHalf, maxMinute: 30 },
  { label: "30–45", period: MatchPeriod.FirstHalf, maxMinute: Infinity },
  { label: "45–60", period: MatchPeriod.SecondHalf, maxMinute: 60 },
  { label: "60–75", period: MatchPeriod.SecondHalf, maxMinute: 75 },
  { label: "75–90", period: MatchPeriod.SecondHalf, maxMinute: Infinity },
];

const findIntervalIndex = (corner: ITeamMatchEvent) =>
  CORNER_INTERVALS.findIndex(
    (interval) => interval.period === corner.period && corner.minute <= interval.maxMinute
  );

/** Число угловых в каждом отрезке одного матча; угловые в доп. таймах не учитываются */
const countByInterval = (corners: ITeamMatchEvent[]) => {
  const counts = CORNER_INTERVALS.map(() => 0);
  corners.forEach((corner) => {
    const index = findIntervalIndex(corner);
    if (index >= 0) counts[index] += 1;
  });
  return counts;
};

/**
 * Хронология собрана, если на каждый угловой из статистики есть событие.
 * Матчи, где угловые были, а событий нет, дали бы ложные нули — их исключаем.
 */
const hasCornerTimeline = (match: ITeamSeasonMatch) =>
  (match.corners.length > 0 || match.corners_for === 0) &&
  (match.opponent_corners.length > 0 || match.corners_against === 0);

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
};

const summarize = (values: number[]): ICornerIntervalValues => ({
  median: median(values),
  average: values.reduce((sum, value) => sum + value, 0) / values.length,
  share: (values.filter((value) => value > 0).length / values.length) * PERCENT,
});

export const buildCornerIntervals = (matches: ITeamSeasonMatch[]): ITeamCornerIntervals => {
  const sample = matches.filter(hasCornerTimeline);
  const forCounts = sample.map((match) => countByInterval(match.corners));
  const againstCounts = sample.map((match) => countByInterval(match.opponent_corners));

  return {
    sampleSize: sample.length,
    totalMatches: matches.length,
    rows:
      sample.length === 0
        ? []
        : CORNER_INTERVALS.map((interval, index) => ({
            label: interval.label,
            cornersFor: summarize(forCounts.map((counts) => counts[index])),
            cornersAgainst: summarize(againstCounts.map((counts) => counts[index])),
          })),
  };
};
