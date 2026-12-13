/** Сыгранные матчи из нашей базы (`/matches/`): enum + интерфейсы сущности */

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
