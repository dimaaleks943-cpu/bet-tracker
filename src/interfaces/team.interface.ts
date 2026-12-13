import type { StatsPeriod } from "./match.interface";

export interface ITeam {
  id: number;
  name: string;
  crest_url: string | null;
}

/** Соперник в матче сезона: external_id — id football-data (null, если команда ещё не связана) */
export interface ITeamSeasonMatchOpponent extends ITeam {
  external_id: number | null;
}

export enum MatchResult {
  Win = "W",
  Draw = "D",
  Loss = "L",
}

export interface IDistributionStat {
  total: number;
  avg: number | null;
  median: number | null;
}

/** Какие матчи клуба брать в сезонную статистику */
export enum StatsVenue {
  All = "ALL",
  Home = "HOME",
  Away = "AWAY",
}

export interface ITeamSeasonStats {
  team_id: number;
  team_name: string;
  season: string;
  competition_code: string | null;
  /** ALL — весь матч; 1ST / 2ND — тайм как отдельный матч (результат, голы, камбеки — внутри тайма) */
  period: StatsPeriod;
  /** ALL — все матчи; HOME / AWAY — только домашние / гостевые */
  venue: StatsVenue;
  matches: number;
  wins: number;
  draws: number;
  losses: number;
  goals_for: number;
  goals_against: number;
  /** Голы за матч: всего / среднее / медиана */
  goals_for_distribution: IDistributionStat;
  goals_against_distribution: IDistributionStat;
  corners_for: IDistributionStat;
  corners_against: IDistributionStat;
  avg_possession: number | null;
  avg_shots: number | null;
  avg_shots_on_target: number | null;
  comebacks: number;
  lost_after_leading: number;
}

export enum MatchPeriod {
  FirstHalf = "1H",
  SecondHalf = "2H",
  ExtraTimeFirst = "ET1",
  ExtraTimeSecond = "ET2",
}

export interface ITeamMatchEvent {
  period: MatchPeriod;
  minute: number;
  added_minute: number | null;
  goals_for_before: number;
  goals_against_before: number;
}

/** Точка Match Momentum: value > 0 — давление хозяев, < 0 — гостей (обычно от -100 до 100, изредка больше) */
export interface IMomentumPoint {
  /** Добавленное время тайма — одна точка: 45.5 / 90.5 */
  minute: number;
  value: number;
}

export interface ITeamSeasonMatch {
  match_id: number;
  matchday: number | null;
  kickoff_at: string;
  is_home: boolean;
  opponent: ITeamSeasonMatchOpponent;
  goals_for: number;
  goals_against: number;
  result: MatchResult;
  corners_for: number | null;
  corners_against: number | null;
  possession: number | null;
  shots: number | null;
  shots_on_target: number | null;
  xg: number | null;
  opponent_shots: number | null;
  opponent_shots_on_target: number | null;
  opponent_xg: number | null;
  comebacks: number;
  lost_after_leading: boolean;
  /** Угловые команды и соперника по минутам (пусто, если хронология матча не собрана) */
  corners: ITeamMatchEvent[];
  opponent_corners: ITeamMatchEvent[];
  /** Голы команды и соперника по минутам (пенальти и автоголы — на команду, которой засчитан) */
  goals: ITeamMatchEvent[];
  opponent_goals: ITeamMatchEvent[];
  /** Match Momentum в порядке минут; пусто, если график не собран */
  momentum: IMomentumPoint[];
}

export interface IResolveTeamParams {
  externalId: number;
  name?: string;
  competitionCode?: string;
  crestUrl?: string;
}

export interface ITeamRef {
  external_id: number;
  name?: string;
  crest_url?: string;
}

export interface ITeamSeasonStatsBatchItem {
  external_id: number;
  team: ITeam | null;
  stats: ITeamSeasonStats | null;
}

/** Отрезок шкалы матча; isAddedTime — добавленное время тайма (45+ / 90+) */
export interface IMinuteInterval {
  label: string;
  period: MatchPeriod;
  isAddedTime: boolean;
  /** Для обычных отрезков: событие попадает в первый отрезок тайма, где minute <= maxMinute */
  maxMinute: number;
}

/** Шкала матча: по 15 минут + отдельно добавленное время каждого тайма */
export const MINUTE_INTERVALS: IMinuteInterval[] = [
  { label: "0–15", period: MatchPeriod.FirstHalf, isAddedTime: false, maxMinute: 15 },
  { label: "15–30", period: MatchPeriod.FirstHalf, isAddedTime: false, maxMinute: 30 },
  { label: "30–45", period: MatchPeriod.FirstHalf, isAddedTime: false, maxMinute: Infinity },
  { label: "45+", period: MatchPeriod.FirstHalf, isAddedTime: true, maxMinute: Infinity },
  { label: "45–60", period: MatchPeriod.SecondHalf, isAddedTime: false, maxMinute: 60 },
  { label: "60–75", period: MatchPeriod.SecondHalf, isAddedTime: false, maxMinute: 75 },
  { label: "75–90", period: MatchPeriod.SecondHalf, isAddedTime: false, maxMinute: Infinity },
  { label: "90+", period: MatchPeriod.SecondHalf, isAddedTime: true, maxMinute: Infinity },
];

/** Индекс отрезка события в MINUTE_INTERVALS; -1 — дополнительные таймы (не учитываем) */
export const findMinuteIntervalIndex = (event: ITeamMatchEvent) => {
  const isAddedTime = event.added_minute !== null;
  return MINUTE_INTERVALS.findIndex(
    (interval) =>
      interval.period === event.period &&
      interval.isAddedTime === isAddedTime &&
      event.minute <= interval.maxMinute
  );
};

/** Откуда брать события команды и соперника и как проверить, что хронология матча полная */
export interface IMinuteEventSource {
  team: (match: ITeamSeasonMatch) => ITeamMatchEvent[];
  opponent: (match: ITeamSeasonMatch) => ITeamMatchEvent[];
  isComplete: (match: ITeamSeasonMatch) => boolean;
}

/** Голы: событий столько же, сколько в счёте */
export const GOAL_EVENTS: IMinuteEventSource = {
  team: (match) => match.goals,
  opponent: (match) => match.opponent_goals,
  isComplete: (match) =>
    match.goals.length === match.goals_for && match.opponent_goals.length === match.goals_against,
};

/**
 * Угловые: событий столько же, сколько в итоговой статистике матча.
 * Матчи без полной хронологии дали бы ложные нули — их исключаем из выборки.
 */
export const CORNER_EVENTS: IMinuteEventSource = {
  team: (match) => match.corners,
  opponent: (match) => match.opponent_corners,
  isComplete: (match) =>
    match.corners.length === match.corners_for &&
    match.opponent_corners.length === match.corners_against,
};
