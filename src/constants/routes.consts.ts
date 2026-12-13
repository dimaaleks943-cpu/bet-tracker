export const ROUTES = {
  BETS: "/",
  STATISTICS: "/statistics",
  BUDGET: "/budget",
  FOOTBALL: "/football",
  FOOTBALL_TEAM: "/football/team/:externalId",
  /** Превью предстоящего матча: статистика команд (id матча — football-data.org) */
  FOOTBALL_MATCH: "/football/:competition/match/:matchId",
  /** Сыгранный матч из нашей базы (id — matches.id бэкенда) */
  FOOTBALL_PLAYED_MATCH: "/football/result/:matchId",
} as const;

export const ROUTE_LABELS = {
  [ROUTES.BETS]: "Ставки",
  [ROUTES.STATISTICS]: "Статистика",
  [ROUTES.BUDGET]: "Бюджет",
  [ROUTES.FOOTBALL]: "Футбол",
} as const;

/** Параметры страницы команды: id football-data.org в пути, остальное в query */
export const FOOTBALL_TEAM_QUERY = {
  NAME: "name",
  COMPETITION: "competition",
  CREST: "crest",
} as const;

export const buildFootballTeamRoute = (
  externalId: number,
  params: { name: string; competition: string; crest?: string }
): string => {
  const query = new URLSearchParams({
    [FOOTBALL_TEAM_QUERY.NAME]: params.name,
    [FOOTBALL_TEAM_QUERY.COMPETITION]: params.competition,
  });
  if (params.crest) {
    query.set(FOOTBALL_TEAM_QUERY.CREST, params.crest);
  }
  return `${ROUTES.FOOTBALL_TEAM.replace(":externalId", String(externalId))}?${query}`;
};

export const buildFootballMatchRoute = (competition: string, matchId: number): string =>
  ROUTES.FOOTBALL_MATCH.replace(":competition", competition).replace(":matchId", String(matchId));

export const buildFootballPlayedMatchRoute = (matchId: number): string =>
  ROUTES.FOOTBALL_PLAYED_MATCH.replace(":matchId", String(matchId));
