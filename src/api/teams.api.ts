import axios from "axios";
import { API_BASE_URL } from "../constants/api.consts";
import {
  IResolveTeamParams,
  ITeam,
  ITeamRef,
  ITeamSeasonMatch,
  ITeamSeasonStats,
  ITeamSeasonStatsBatchItem,
  StatsVenue,
} from "../interfaces/team.interface";
import { StatsPeriod } from "../interfaces/match.interface";

const API_ENDPOINTS = {
  TEAMS: "/teams/",
  RESOLVE: "/teams/resolve",
  SEASON_STATS: (id: number) => `/teams/${id}/season-stats`,
  SEASON_MATCHES: (id: number) => `/teams/${id}/season-matches`,
  SEASON_STATS_BATCH: "/teams/season-stats/batch",
} as const;

export const getTeams = async (): Promise<ITeam[]> => {
  const response = await axios.get<ITeam[]>(`${API_BASE_URL}${API_ENDPOINTS.TEAMS}`);
  return response.data;
};

/** Находит нашу команду по id football-data.org */
export const resolveTeam = async ({
  externalId,
  name,
  competitionCode,
  crestUrl,
}: IResolveTeamParams): Promise<ITeam> => {
  const response = await axios.get<ITeam>(`${API_BASE_URL}${API_ENDPOINTS.RESOLVE}`, {
    params: {
      external_id: externalId,
      name,
      competition_code: competitionCode,
      crest_url: crestUrl,
    },
  });
  return response.data;
};

export const getTeamSeasonStats = async (
  teamId: number,
  season: string,
  competitionCode?: string,
  period: StatsPeriod = StatsPeriod.All,
  venue: StatsVenue = StatsVenue.All,
  /** Только матчи с этими соперниками (id football-data); undefined — все соперники */
  opponentExternalIds?: number[]
): Promise<ITeamSeasonStats> => {
  const response = await axios.get<ITeamSeasonStats>(
    `${API_BASE_URL}${API_ENDPOINTS.SEASON_STATS(teamId)}`,
    {
      params: {
        season,
        competition_code: competitionCode,
        period,
        venue,
        opponent_external_ids: opponentExternalIds,
      },
      // Список — повторяющимся параметром (?opponent_external_ids=1&opponent_external_ids=2), как ждёт FastAPI
      paramsSerializer: { indexes: null },
    }
  );
  return response.data;
};

export const getTeamSeasonMatches = async (
  teamId: number,
  season: string,
  competitionCode?: string
): Promise<ITeamSeasonMatch[]> => {
  const response = await axios.get<ITeamSeasonMatch[]>(
    `${API_BASE_URL}${API_ENDPOINTS.SEASON_MATCHES(teamId)}`,
    { params: { season, competition_code: competitionCode } }
  );
  return response.data;
};

/** Сезонная статистика сразу для нескольких команд по id football-data.org */
export const getTeamsSeasonStatsBatch = async (
  teams: ITeamRef[],
  season: string,
  competitionCode?: string
): Promise<ITeamSeasonStatsBatchItem[]> => {
  const response = await axios.post<ITeamSeasonStatsBatchItem[]>(
    `${API_BASE_URL}${API_ENDPOINTS.SEASON_STATS_BATCH}`,
    { season, competition_code: competitionCode, teams }
  );
  return response.data;
};
