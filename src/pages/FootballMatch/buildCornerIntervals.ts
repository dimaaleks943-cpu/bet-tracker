import {
  findMinuteIntervalIndex,
  ITeamMatchEvent,
  ITeamSeasonMatch,
  MINUTE_INTERVALS,
} from "../../interfaces/team.interface";
import {
  ICornerIntervalValues,
  ITeamCornerIntervals,
} from "./footballMatch.interface";

const PERCENT = 100;

const countByInterval = (corners: ITeamMatchEvent[]) => {
  const counts = MINUTE_INTERVALS.map(() => 0);
  corners.forEach((corner) => {
    const index = findMinuteIntervalIndex(corner);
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
        : MINUTE_INTERVALS.map((interval, index) => ({
            label: interval.label,
            cornersFor: summarize(forCounts.map((counts) => counts[index])),
            cornersAgainst: summarize(againstCounts.map((counts) => counts[index])),
          })),
  };
};
