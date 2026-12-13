import axios from "axios";
import { API_BASE_URL } from "../constants/api.consts";
import { IMatchDetail, IMatchListItem, IMatchListParams } from "../interfaces/match.interface";

const API_ENDPOINTS = {
  MATCHES: "/matches/",
  MATCH: (id: number) => `/matches/${id}`,
} as const;

export const getMatches = async ({
  season,
  competitionCode,
  matchday,
}: IMatchListParams): Promise<IMatchListItem[]> => {
  const response = await axios.get<IMatchListItem[]>(`${API_BASE_URL}${API_ENDPOINTS.MATCHES}`, {
    params: { season, competition_code: competitionCode, matchday },
  });
  return response.data;
};

export const getMatch = async (matchId: number): Promise<IMatchDetail> => {
  const response = await axios.get<IMatchDetail>(`${API_BASE_URL}${API_ENDPOINTS.MATCH(matchId)}`);
  return response.data;
};
