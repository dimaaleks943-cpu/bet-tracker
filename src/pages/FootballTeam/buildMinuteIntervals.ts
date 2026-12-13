import { StatsPeriod } from "../../interfaces/match.interface";
import {
  findMinuteIntervalIndex,
  IMinuteEventSource,
  ITeamMatchEvent,
  ITeamSeasonMatch,
  MatchPeriod,
  MINUTE_INTERVALS,
} from "../../interfaces/team.interface";
import {
  IMinuteIntervalSide,
  IMinuteIntervals,
} from "./footballTeam.interface";

const PERCENT = 100;

/** Тайм фильтра → тайм событий; для «Общее» показываем все отрезки */
const HALF_BY_STATS_PERIOD: Partial<Record<StatsPeriod, MatchPeriod>> = {
  [StatsPeriod.FirstHalf]: MatchPeriod.FirstHalf,
  [StatsPeriod.SecondHalf]: MatchPeriod.SecondHalf,
};

const countByInterval = (events: ITeamMatchEvent[]) => {
  const counts = MINUTE_INTERVALS.map(() => 0);
  events.forEach((event) => {
    const index = findMinuteIntervalIndex(event);
    if (index >= 0) counts[index] += 1;
  });
  return counts;
};

const summarize = (values: number[]): IMinuteIntervalSide => {
  const matches = values.filter((value) => value > 0).length;
  return {
    share: Math.round((matches / values.length) * PERCENT),
    matches,
    total: values.reduce((sum, value) => sum + value, 0),
  };
};

/** matches — уже отфильтрованная выборка (дома/в гостях, соперники); period — какие отрезки показывать */
export const buildMinuteIntervals = (
  matches: ITeamSeasonMatch[],
  source: IMinuteEventSource,
  period: StatsPeriod = StatsPeriod.All
): IMinuteIntervals => {
  const half = HALF_BY_STATS_PERIOD[period];
  const sample = matches.filter(source.isComplete);
  const teamCounts = sample.map((match) => countByInterval(source.team(match)));
  const opponentCounts = sample.map((match) => countByInterval(source.opponent(match)));

  return {
    sampleSize: sample.length,
    totalMatches: matches.length,
    rows:
      sample.length === 0
        ? []
        : MINUTE_INTERVALS.flatMap((interval, index) =>
            // Выбран тайм — отрезки только этого тайма
            half && interval.period !== half
              ? []
              : [
                  {
                    label: interval.label,
                    isAddedTime: interval.isAddedTime,
                    team: summarize(teamCounts.map((counts) => counts[index])),
                    opponent: summarize(opponentCounts.map((counts) => counts[index])),
                  },
                ]
          ),
  };
};
