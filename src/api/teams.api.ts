import axios from "axios";
import { API_BASE_URL } from "../constants/api.consts";
import {
  IResolveTeamParams,
  ITeam,
  ITeamSeasonMatch,
  ITeamSeasonStats,
} from "../interfaces/team.interface";

const API_ENDPOINTS = {
  TEAMS: "/teams/",
  RESOLVE: "/teams/resolve",
  SEASON_STATS: (id: number) => `/teams/${id}/season-stats`,
  SEASON_MATCHES: (id: number) => `/teams/${id}/season-matches`,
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
  competitionCode?: string
): Promise<ITeamSeasonStats> => {
  const response = await axios.get<ITeamSeasonStats>(
    `${API_BASE_URL}${API_ENDPOINTS.SEASON_STATS(teamId)}`,
    { params: { season, competition_code: competitionCode } }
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
