/** Сыгранные матчи из нашей базы (`/matches/`): enum + интерфейсы сущности */

import { IMomentumPoint, MatchPeriod } from "./team.interface";

export enum MatchDetailsStatus {
  /** Только счёт — подробности (статистика, события) не собраны */
  None = "none",
  Detailed = "detailed",
}

export interface IMatchTeam {
  /** teams.id нашей базы */
  id: number;
  name: string;
  crest_url: string | null;
  /** id football-data.org; по нему сопоставляем матчи календаря с нашими */
  external_id: number | null;
}

export interface IMatchListItem {
  id: number;
  season: string;
  matchday: number | null;
  /** UTC без зоны */
  kickoff_at: string;
  status: string;
  home_team: IMatchTeam;
  away_team: IMatchTeam;
  home_score: number | null;
  away_score: number | null;
  home_score_ht: number | null;
  away_score_ht: number | null;
  details_status: MatchDetailsStatus;
}

export interface IMatchListParams {
  season: string;
  competitionCode?: string;
  matchday?: number;
}

export enum MatchEventType {
  Goal = "goal",
  OwnGoal = "own_goal",
  PenaltyGoal = "penalty_goal",
  Corner = "corner",
  YellowCard = "yellow_card",
  RedCard = "red_card",
}

export const GOAL_EVENT_TYPES: readonly MatchEventType[] = [
  MatchEventType.Goal,
  MatchEventType.OwnGoal,
  MatchEventType.PenaltyGoal,
];

/** Период статистики SofaScore в `extra` */
export enum StatsPeriod {
  All = "ALL",
  FirstHalf = "1ST",
  SecondHalf = "2ND",
}

export interface IMatchTeamStats {
  team_id: number;
  is_home: boolean;
  possession: number | null;
  shots: number | null;
  shots_on_target: number | null;
  corners: number | null;
  corners_1h: number | null;
  fouls: number | null;
  offsides: number | null;
  yellow_cards: number | null;
  red_cards: number | null;
  xg: number | null;
  /** Вся статистика источника: {период: {ключ SofaScore: значение}} */
  extra: Partial<Record<StatsPeriod, Record<string, number | null>>> | null;
}

export interface IMatchEvent {
  id: number;
  /** teams.id: для гола — кому засчитан (в т.ч. автогол), для углового — кто подаёт */
  team_id: number;
  type: MatchEventType;
  period: MatchPeriod;
  minute: number;
  added_minute: number | null;
  seq: number;
  home_score_before: number;
  away_score_before: number;
  player_name: string | null;
}

export interface IMatchDetail extends IMatchListItem {
  team_stats: IMatchTeamStats[];
  events: IMatchEvent[];
  momentum: IMomentumPoint[];
}
