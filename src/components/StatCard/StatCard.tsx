import { ReactNode } from "react";
import { Paper, Typography } from "@mui/material";

export interface StatCardProps {
  label: string;
  /** Строка или разметка — например, несколько значений разного цвета */
  value: ReactNode;
  color?: "primary" | "success" | "error" | "text.primary";
}

export const StatCard = ({ label, value, color = "text.primary" }: StatCardProps) => (
  <Paper
    sx={{
      p: 2,
      border: 1,
      borderColor: "custom.border",
      bgcolor: "background.paper",
      flex: 1,
      minWidth: 140,
      // Подпись сверху, значение прижато к низу: в ряду карточек значения стоят на одной линии,
      // даже если подписи занимают разное число строк
      display: "flex",
      flexDirection: "column",
      justifyContent: "space-between",
    }}
  >
    <Typography variant="body2" color="text.secondary" gutterBottom>
      {label}
    </Typography>
    <Typography variant="h6" fontWeight={700} color={color}>
      {value}
    </Typography>
  </Paper>
);
