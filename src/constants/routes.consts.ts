export const ROUTES = {
  BETS: "/",
  STATISTICS: "/statistics",
  BUDGET: "/budget",
  FOOTBALL: "/football",
  FOOTBALL_TEAM: "/football/team/:externalId",
  FOOTBALL_ROUND: "/football/:competition/round/:matchday",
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

export const buildFootballRoundRoute = (competition: string, matchday: number): string =>
  ROUTES.FOOTBALL_ROUND.replace(":competition", competition).replace(
    ":matchday",
    String(matchday)
  );
