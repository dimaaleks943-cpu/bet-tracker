import { ITeamMatchEvent, ITeamSeasonMatch } from "../../interfaces/team.interface";

/** Откуда брать события команды и соперника и как проверить, что хронология матча полная */
export interface IMinuteEventSource {
  team: (match: ITeamSeasonMatch) => ITeamMatchEvent[];
  opponent: (match: ITeamSeasonMatch) => ITeamMatchEvent[];
  isComplete: (match: ITeamSeasonMatch) => boolean;
}

export interface IMinuteIntervalSide {
  /** Доля матчей (%), где в отрезке было хотя бы одно событие */
  share: number;
  /** Матчей, где в отрезке было событие */
  matches: number;
  /** Всего событий в отрезке за выборку */
  total: number;
}

export interface IMinuteIntervalRow {
  label: string;
  isAddedTime: boolean;
  team: IMinuteIntervalSide;
  opponent: IMinuteIntervalSide;
}

export interface IMinuteIntervals {
  /** Матчей с полной хронологией событий */
  sampleSize: number;
  /** Всего матчей команды в базе за сезон */
  totalMatches: number;
  rows: IMinuteIntervalRow[];
}
