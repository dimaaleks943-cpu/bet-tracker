import { Avatar, Box, Chip, Typography } from "@mui/material";
import { IFootballTeam } from "../../../../interfaces/football.interface";
import { MatchResult } from "../../../../interfaces/team.interface";
import { IRecentMatch } from "../../footballMatch.interface";

const LABELS = {
  TITLE: "Последние 5 матчей",
  HINT: "Только матчи лиги",
  HOME: "д",
  AWAY: "г",
  EMPTY: "Сыгранных матчей пока нет",
} as const;

const RESULT_CHIP: Record<MatchResult, { label: string; color: "success" | "default" | "error" }> = {
  [MatchResult.Win]: { label: "В", color: "success" },
  [MatchResult.Draw]: { label: "Н", color: "default" },
  [MatchResult.Loss]: { label: "П", color: "error" },
};

const CREST_SIZE = 20;
const RESULT_CHIP_WIDTH = 32;

const formatDate = (utcDate: string) =>
  new Date(utcDate).toLocaleDateString("ru-RU", { day: "2-digit", month: "2-digit" });

interface ITeamRecentProps {
  team: IFootballTeam;
  matches: IRecentMatch[];
}

const TeamRecent = ({ team, matches }: ITeamRecentProps) => (
  <Box sx={{ minWidth: 0 }}>
    <Box sx={{ display: "flex", alignItems: "center", gap: 1, mb: 1 }}>
      <Typography variant="subtitle2" fontWeight={600} noWrap>
        {team.shortName || team.name}
      </Typography>
      <Box sx={{ display: "flex", gap: 0.5, ml: "auto" }}>
        {matches.map((match) => (
          <Chip
            key={match.id}
            size="small"
            label={RESULT_CHIP[match.result].label}
            color={RESULT_CHIP[match.result].color}
            sx={{ width: RESULT_CHIP_WIDTH }}
          />
        ))}
      </Box>
    </Box>

    {matches.length === 0 ? (
      <Typography variant="body2" color="text.secondary">
        {LABELS.EMPTY}
      </Typography>
    ) : (
      <Box sx={{ display: "flex", flexDirection: "column", gap: 0.75 }}>
        {matches.map((match) => (
          <Box key={match.id} sx={{ display: "flex", alignItems: "center", gap: 1, minWidth: 0 }}>
            <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
              {formatDate(match.utcDate)}
            </Typography>
            <Chip
              size="small"
              label={RESULT_CHIP[match.result].label}
              color={RESULT_CHIP[match.result].color}
              sx={{ width: RESULT_CHIP_WIDTH, flexShrink: 0 }}
            />
            <Typography variant="body2" fontWeight={700} sx={{ flexShrink: 0 }}>
              {match.goalsFor}:{match.goalsAgainst}
            </Typography>
            <Typography variant="caption" color="text.secondary" sx={{ flexShrink: 0 }}>
              {match.isHome ? LABELS.HOME : LABELS.AWAY}
            </Typography>
            <Avatar
              src={match.opponent.crest}
              alt={match.opponent.name}
              variant="rounded"
              sx={{ width: CREST_SIZE, height: CREST_SIZE, bgcolor: "transparent", flexShrink: 0 }}
            />
            <Typography variant="body2" noWrap>
              {match.opponent.shortName || match.opponent.name}
            </Typography>
          </Box>
        ))}
      </Box>
    )}
  </Box>
);

interface IRecentMatchesProps {
  homeTeam: IFootballTeam;
  awayTeam: IFootballTeam;
  homeMatches: IRecentMatch[];
  awayMatches: IRecentMatch[];
}

export const RecentMatches = ({
  homeTeam,
  awayTeam,
  homeMatches,
  awayMatches,
}: IRecentMatchesProps) => (
  <Box>
    <Typography variant="subtitle1" fontWeight={600}>
      {LABELS.TITLE}
    </Typography>
    <Typography variant="caption" color="text.secondary" sx={{ display: "block", mb: 2 }}>
      {LABELS.HINT}
    </Typography>
    <Box
      sx={{
        display: "grid",
        gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
        gap: 3,
      }}
    >
      <TeamRecent team={homeTeam} matches={homeMatches} />
      <TeamRecent team={awayTeam} matches={awayMatches} />
    </Box>
  </Box>
);
