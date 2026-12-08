import { createTheme } from "@mui/material/styles";

export const theme = createTheme({
  palette: {
    mode: "light",
    primary: { main: "#5145a6", light: "#efedf9" },
    secondary: { main: "#b85b35" },
    background: { default: "#f7f8fc", paper: "#ffffff" },
    text: { primary: "#20243c", secondary: "#62677f" },
    divider: "#e5e7f1",
  },
  typography: {
    fontFamily: '"Inter", ui-sans-serif, system-ui, -apple-system, sans-serif',
    h1: { fontWeight: 750, letterSpacing: "-0.045em", lineHeight: 1.1 },
    h2: { fontWeight: 700, letterSpacing: "-0.025em" },
    button: { textTransform: "none", fontWeight: 650 },
  },
  shape: { borderRadius: 16 },
  components: {
    MuiButton: {
      defaultProps: { disableElevation: true },
      styleOverrides: { root: { padding: "11px 20px", borderRadius: 10 } },
    },
    MuiPaper: {
      defaultProps: { elevation: 0 },
      styleOverrides: { outlined: { borderColor: "#e5e7f1" } },
    },
    MuiCssBaseline: {
      styleOverrides: {
        ":focus-visible": { outline: "3px solid #b85b35", outlineOffset: 3 },
        "::selection": { background: "#e6e0ff" },
      },
    },
  },
});
