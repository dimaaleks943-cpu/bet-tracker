import {
  FootballMatchStatus,
  FootballWinner,
  IFootballMatch,
} from "../../interfaces/football.interface";
import { MatchResult } from "../../interfaces/team.interface";
import { IRecentMatch } from "./footballMatch.interface";

const RECENT_MATCHES_LIMIT = 5;

const getResult = (winner: FootballWinner | null, isHome: boolean): MatchResult => {
  if (winner === FootballWinner.Draw || winner === null) return MatchResult.Draw;
  const homeWon = winner === FootballWinner.HomeTeam;
  return homeWon === isHome ? MatchResult.Win : MatchResult.Loss;
};

/**
 * Последние сыгранные матчи команды до указанной даты (новые сверху).
 * Источник — матчи лиги из football-data, поэтому кубки и еврокубки не попадают.
 */
export const getRecentMatches = (
  matches: IFootballMatch[],
  teamId: number,
  beforeUtcDate: string,
  limit = RECENT_MATCHES_LIMIT
): IRecentMatch[] => {
  const before = new Date(beforeUtcDate).getTime();

  return matches
    .filter(
      (match) =>
        match.status === FootballMatchStatus.Finished &&
        (match.homeTeam.id === teamId || match.awayTeam.id === teamId) &&
        new Date(match.utcDate).getTime() < before
    )
    .sort((a, b) => new Date(b.utcDate).getTime() - new Date(a.utcDate).getTime())
    .slice(0, limit)
    .map((match) => {
      const isHome = match.homeTeam.id === teamId;
      const { home, away } = match.score.fullTime;
      return {
        id: match.id,
        utcDate: match.utcDate,
        isHome,
        opponent: isHome ? match.awayTeam : match.homeTeam,
        goalsFor: (isHome ? home : away) ?? 0,
        goalsAgainst: (isHome ? away : home) ?? 0,
        result: getResult(match.score.winner, isHome),
      };
    });
};
