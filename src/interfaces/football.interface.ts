export enum FootballMatchStatus {
  Scheduled = "SCHEDULED",
  Timed = "TIMED",
  InPlay = "IN_PLAY",
  Paused = "PAUSED",
  Finished = "FINISHED",
  Suspended = "SUSPENDED",
  Postponed = "POSTPONED",
  Cancelled = "CANCELLED",
  Awarded = "AWARDED",
}

export interface IFootballTeam {
  id: number;
  name: string;
  shortName: string;
  tla: string;
  crest: string;
}

export enum FootballWinner {
  HomeTeam = "HOME_TEAM",
  AwayTeam = "AWAY_TEAM",
  Draw = "DRAW",
}

export interface IFootballScore {
  winner: FootballWinner | null;
  fullTime: { home: number | null; away: number | null };
}

export interface IFootballMatch {
  id: number;
  utcDate: string;
  status: FootballMatchStatus;
  matchday: number | null;
  stage?: string;
  homeTeam: IFootballTeam;
  awayTeam: IFootballTeam;
  score: IFootballScore;
  competition?: { name: string; code: string };
}

export interface IFootballStandingRow {
  position: number;
  team: IFootballTeam;
  playedGames: number;
  won: number;
  draw: number;
  lost: number;
  points: number;
  goalsFor: number;
  goalsAgainst: number;
  goalDifference: number;
}

export interface IFootballCompetition {
  id: number;
  name: string;
  code: string;
  emblem: string;
  area?: { name: string };
}

export interface IFootballMatchesResponse {
  matches: IFootballMatch[];
  competition?: IFootballCompetition;
}

export interface IFootballStandingsResponse {
  standings: Array<{
    type: string;
    table: IFootballStandingRow[];
  }>;
  competition?: IFootballCompetition;
}

export interface IFootballCompetitionsResponse {
  competitions: IFootballCompetition[];
}

/** Месяц (0-based), с которого начинается новый футбольный сезон */
const SEASON_START_MONTH = 6;

/** Текущий сезон в формате нашей базы, например "2026/27" */
export const getCurrentSeason = (date = new Date()): string => {
  const startYear =
    date.getMonth() >= SEASON_START_MONTH ? date.getFullYear() : date.getFullYear() - 1;
  return `${startYear}/${String((startYear + 1) % 100).padStart(2, "0")}`;
};
