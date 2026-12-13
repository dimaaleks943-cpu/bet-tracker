import axios from "axios";
import { API_BASE_URL } from "../constants/api.consts";
import {
  IFootballCompetitionsResponse,
  IFootballMatchesResponse,
  IFootballStandingsResponse,
} from "../interfaces/football.interface";

/**
 * Данные football-data.org — через наш бэкенд: он хранит ключ и кэширует ответы
 * (лиги — сутки, календарь и таблица — 15 минут). JSON тот же, что у football-data /v4.
 */
const API_ENDPOINTS = {
  COMPETITIONS: "/football/competitions",
  COMPETITION_MATCHES: (code: string) => `/football/competitions/${code}/matches`,
  COMPETITION_STANDINGS: (code: string) => `/football/competitions/${code}/standings`,
} as const;

export const getCompetitions = async (): Promise<IFootballCompetitionsResponse> => {
  const response = await axios.get<IFootballCompetitionsResponse>(
    `${API_BASE_URL}${API_ENDPOINTS.COMPETITIONS}`
  );
  return response.data;
};

export const getCompetitionMatches = async (
  code: string
): Promise<IFootballMatchesResponse> => {
  const response = await axios.get<IFootballMatchesResponse>(
    `${API_BASE_URL}${API_ENDPOINTS.COMPETITION_MATCHES(code)}`
  );
  return response.data;
};

export const getCompetitionStandings = async (
  code: string
): Promise<IFootballStandingsResponse> => {
  const response = await axios.get<IFootballStandingsResponse>(
    `${API_BASE_URL}${API_ENDPOINTS.COMPETITION_STANDINGS(code)}`
  );
  return response.data;
};
