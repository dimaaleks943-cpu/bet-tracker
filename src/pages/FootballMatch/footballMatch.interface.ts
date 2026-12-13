import { IFootballTeam } from "../../interfaces/football.interface";
import { MatchResult } from "../../interfaces/team.interface";

/** Что показываем в таблице событий (угловых, голов) по отрезкам */
export enum IntervalMetric {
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

export interface IIntervalValues {
  median: number;
  average: number;
  /** Доля матчей (%), где в отрезке было хотя бы одно событие */
  share: number;
}

export interface IIntervalRow {
  label: string;
  /** События команды (подала / забила) */
  valuesFor: IIntervalValues;
  /** События соперника (подал / забил в ворота команды) */
  valuesAgainst: IIntervalValues;
}

export interface ITeamEventIntervals {
  /** Матчей с полной хронологией событий */
  sampleSize: number;
  /** Всего матчей команды в базе за сезон */
  totalMatches: number;
  rows: IIntervalRow[];
}

/** Подписи блока событий по отрезкам (угловые, голы) */
export interface IEventIntervalsLabels {
  title: string;
  shareHint: string;
  /** Подзаголовки колонок команды: её события / события соперника */
  forLabel: string;
  againstLabel: string;
  sample: string;
  noData: string;
}
