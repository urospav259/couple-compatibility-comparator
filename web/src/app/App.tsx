import { QueryClientProvider } from "@tanstack/react-query";
import {
  Button,
  Container,
  CssBaseline,
  Stack,
  ThemeProvider,
  Typography,
} from "@mui/material";
import { createBrowserRouter, Link, RouterProvider } from "react-router-dom";
import { OverviewPage } from "../features/overview/OverviewPage";
import { LoginPage } from "../features/identity/LoginPage";
import { QuestionnairePage } from "../features/questionnaires/QuestionnairePage";
import { ProfilePage } from "../features/profiles/ProfilePage";
import { ComparePage } from "../features/comparisons/ComparePage";
import { ComparisonResultPage } from "../features/comparisons/ComparisonResultPage";
import { SourcesPage } from "../features/sources/SourcesPage";
import { DataPage } from "../features/privacy/DataPage";
import { theme } from "./theme";
import { queryClient } from "./queryClient";
function RouteFallback() {
  return (
    <Container maxWidth="sm" sx={{ py: 8 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h2" sx={{ fontSize: "2rem" }}>
          This page is unavailable
        </Typography>
        <Typography color="text.secondary">
          Return to the lab to continue. No profile changes were saved by this
          page.
        </Typography>
        <Button component={Link} to="/" variant="contained">
          Back to the lab
        </Button>
      </Stack>
    </Container>
  );
}
const router = createBrowserRouter([
  { path: "/", element: <OverviewPage /> },
  { path: "/login", element: <LoginPage /> },
  {
    path: "/profile",
    element: <ProfilePage />,
    errorElement: <RouteFallback />,
  },
  {
    path: "/questionnaire",
    element: <QuestionnairePage />,
    errorElement: <RouteFallback />,
  },
  {
    path: "/compare",
    element: <ComparePage />,
    errorElement: <RouteFallback />,
  },
  {
    path: "/compare/:runId",
    element: <ComparisonResultPage />,
    errorElement: <RouteFallback />,
  },
  {
    path: "/sources",
    element: <SourcesPage />,
    errorElement: <RouteFallback />,
  },
  { path: "/data", element: <DataPage />, errorElement: <RouteFallback /> },
  { path: "*", element: <RouteFallback /> },
]);
export function App() {
  return (
    <QueryClientProvider client={queryClient}>
      <ThemeProvider theme={theme}>
        <CssBaseline />
        <RouterProvider router={router} />
      </ThemeProvider>
    </QueryClientProvider>
  );
}
