import { IFootballTeam } from "../../interfaces/football.interface";
import { MatchResult } from "../../interfaces/team.interface";

/** Что показываем в таблице угловых по отрезкам */
export enum CornerMetric {
  Median = "median",
  Average = "average",
  Share = "share",
}

/** Сыгранный матч команды с её точки зрения */
export interface IRecentMatch {
  id: number;
  utcDate: string;
  isHome: boolean;
  opponent: IFootballTeam;
  goalsFor: number;
  goalsAgainst: number;
  result: MatchResult;
}

export interface ICornerIntervalValues {
  median: number;
  average: number;
  /** Доля матчей (%), где в отрезке был хотя бы один угловой */
  share: number;
}

export interface ICornerIntervalRow {
  label: string;
  cornersFor: ICornerIntervalValues;
  cornersAgainst: ICornerIntervalValues;
}

export interface ITeamCornerIntervals {
  /** Матчей с собранной хронологией угловых */
  sampleSize: number;
  /** Всего матчей команды в базе за сезон */
  totalMatches: number;
  rows: ICornerIntervalRow[];
}
