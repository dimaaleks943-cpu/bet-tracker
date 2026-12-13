import {
  findMinuteIntervalIndex,
  ITeamMatchEvent,
  ITeamSeasonMatch,
  MINUTE_INTERVALS,
} from "../../interfaces/team.interface";
import {
  IMinuteEventSource,
  IMinuteIntervalSide,
  IMinuteIntervals,
} from "./footballTeam.interface";

const PERCENT = 100;

/** Голы: событий столько же, сколько в счёте */
export const GOAL_EVENTS: IMinuteEventSource = {
  team: (match) => match.goals,
  opponent: (match) => match.opponent_goals,
  isComplete: (match) =>
    match.goals.length === match.goals_for && match.opponent_goals.length === match.goals_against,
};

/** Угловые: событий столько же, сколько в итоговой статистике матча */
export const CORNER_EVENTS: IMinuteEventSource = {
  team: (match) => match.corners,
  opponent: (match) => match.opponent_corners,
  isComplete: (match) =>
    match.corners.length === match.corners_for &&
    match.opponent_corners.length === match.corners_against,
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

export const buildMinuteIntervals = (
  matches: ITeamSeasonMatch[],
  source: IMinuteEventSource
): IMinuteIntervals => {
  const sample = matches.filter(source.isComplete);
  const teamCounts = sample.map((match) => countByInterval(source.team(match)));
  const opponentCounts = sample.map((match) => countByInterval(source.opponent(match)));

  return {
    sampleSize: sample.length,
    totalMatches: matches.length,
    rows:
      sample.length === 0
        ? []
        : MINUTE_INTERVALS.map((interval, index) => ({
            label: interval.label,
            isAddedTime: interval.isAddedTime,
            team: summarize(teamCounts.map((counts) => counts[index])),
            opponent: summarize(opponentCounts.map((counts) => counts[index])),
          })),
  };
};
