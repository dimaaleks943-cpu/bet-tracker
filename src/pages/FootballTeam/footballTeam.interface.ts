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

export const FIRST_POSITION = 1;

/** Зоны таблицы лиги для фильтра соперников */
export enum OpponentZoneKey {
  All = "all",
  Top4 = "top4",
  Top7 = "top7",
  Middle = "middle",
  Bottom = "bottom",
}

/** Зона таблицы: места from–to; to = null — до последнего места */
export interface IOpponentZone {
  key: OpponentZoneKey;
  label: string;
  from: number;
  to: number | null;
}

export const OPPONENT_ZONES: IOpponentZone[] = [
  { key: OpponentZoneKey.All, label: "Все", from: FIRST_POSITION, to: null },
  { key: OpponentZoneKey.Top4, label: "Топ-4", from: FIRST_POSITION, to: 4 },
  { key: OpponentZoneKey.Top7, label: "Топ-7", from: FIRST_POSITION, to: 7 },
  { key: OpponentZoneKey.Middle, label: "Середина", from: 8, to: 14 },
  { key: OpponentZoneKey.Bottom, label: "Низ", from: 15, to: null },
];
