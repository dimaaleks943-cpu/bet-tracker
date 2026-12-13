import {
  findMinuteIntervalIndex,
  IMinuteEventSource,
  ITeamMatchEvent,
  ITeamSeasonMatch,
  MINUTE_INTERVALS,
} from "../../interfaces/team.interface";
import {
  IIntervalValues,
  ITeamEventIntervals,
} from "./footballMatch.interface";

const PERCENT = 100;

const countByInterval = (events: ITeamMatchEvent[]) => {
  const counts = MINUTE_INTERVALS.map(() => 0);
  events.forEach((event) => {
    const index = findMinuteIntervalIndex(event);
    if (index >= 0) counts[index] += 1;
  });
  return counts;
};

const median = (values: number[]) => {
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 === 0 ? (sorted[middle - 1] + sorted[middle]) / 2 : sorted[middle];
};

const summarize = (values: number[]): IIntervalValues => ({
  median: median(values),
  average: values.reduce((sum, value) => sum + value, 0) / values.length,
  share: (values.filter((value) => value > 0).length / values.length) * PERCENT,
});

/** События команды и соперника (угловые, голы) по отрезкам: медиана, среднее, % матчей */
export const buildEventIntervals = (
  matches: ITeamSeasonMatch[],
  source: IMinuteEventSource
): ITeamEventIntervals => {
  const sample = matches.filter(source.isComplete);
  const forCounts = sample.map((match) => countByInterval(source.team(match)));
  const againstCounts = sample.map((match) => countByInterval(source.opponent(match)));

  return {
    sampleSize: sample.length,
    totalMatches: matches.length,
    rows:
      sample.length === 0
        ? []
        : MINUTE_INTERVALS.map((interval, index) => ({
            label: interval.label,
            valuesFor: summarize(forCounts.map((counts) => counts[index])),
            valuesAgainst: summarize(againstCounts.map((counts) => counts[index])),
          })),
  };
};
