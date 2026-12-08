import { Box, Button, Chip, Link, Stack } from "@mui/material";
import { Link as RouterLink, useLocation } from "react-router-dom";
import type { User } from "../api/identity/IdentityApi";

export function WorkspaceHeader({
  user,
  onLogout,
  busy,
}: {
  user: User;
  onLogout: () => void;
  busy: boolean;
}) {
  const location = useLocation();
  return (
    <Box component="header" sx={{ mb: 3 }}>
      <Stack
        direction="row"
        sx={{
          justifyContent: "space-between",
          alignItems: "center",
          gap: 2,
          mb: 2,
        }}
      >
        <Link component={RouterLink} to="/" underline="hover">
          ← Compatibility Lab
        </Link>
        <Button onClick={onLogout} disabled={busy}>
          Sign out
        </Button>
      </Stack>
      <Chip
        label={`Private synthetic workspace · ${user.display_name}`}
        size="small"
        sx={{ mb: 2, maxWidth: "100%" }}
      />
      <Box
        component="nav"
        aria-label="Workspace"
        sx={{
          display: "flex",
          flexWrap: "wrap",
          gap: 1,
          borderBottom: 1,
          borderColor: "divider",
          pb: 1,
        }}
      >
        {[
          { to: "/profile", label: "My profile" },
          { to: "/questionnaire", label: "Questionnaire" },
          { to: "/compare", label: "Compare" },
          { to: "/sources", label: "Sources" },
          { to: "/data", label: "My data" },
        ].map((item) => (
          <Button
            key={item.to}
            component={RouterLink}
            sx={{
              px: { xs: 1, sm: 2 },
              whiteSpace: "nowrap",
              fontSize: { xs: ".8rem", sm: ".875rem" },
            }}
            to={item.to}
            aria-current={
              location.pathname === item.to ||
              (item.to === "/compare" &&
                location.pathname.startsWith("/compare/"))
                ? "page"
                : undefined
            }
            variant={
              location.pathname === item.to ||
              (item.to === "/compare" &&
                location.pathname.startsWith("/compare/"))
                ? "outlined"
                : "text"
            }
          >
            {item.label}
          </Button>
        ))}
      </Box>
    </Box>
  );
}
