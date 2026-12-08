import { Link as RouterLink } from "react-router-dom";
import ArrowForwardRounded from "@mui/icons-material/ArrowForwardRounded";
import FormatQuoteRounded from "@mui/icons-material/FormatQuoteRounded";
import TuneRounded from "@mui/icons-material/TuneRounded";
import CompareArrowsRounded from "@mui/icons-material/CompareArrowsRounded";
import {
  Box,
  Button,
  Chip,
  Container,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { ServiceStatus } from "./ServiceStatus";

const steps = [
  {
    number: "01",
    icon: <TuneRounded />,
    title: "Start with what matters",
    detail: "Separate your own preferences from what you value in a partner.",
  },
  {
    number: "02",
    icon: <FormatQuoteRounded />,
    title: "Give answers context",
    detail:
      "Explore values, everyday habits and the space you need to be yourself.",
  },
  {
    number: "03",
    icon: <CompareArrowsRounded />,
    title: "Understand the differences",
    detail:
      "See the reasons behind alignment, open questions and clear boundaries.",
  },
];
export function OverviewPage() {
  return (
    <>
      <Box
        component="a"
        href="#main"
        sx={{
          position: "absolute",
          left: 12,
          top: -80,
          zIndex: 10,
          bgcolor: "background.paper",
          p: 2,
          "&:focus": { top: 8 },
        }}
      >
        Skip to content
      </Box>
      <Container maxWidth="md">
        <Stack
          component="header"
          direction="row"
          sx={{
            py: 3,
            gap: 2,
            alignItems: "center",
            justifyContent: "space-between",
          }}
        >
          <Stack direction="row" spacing={1.25} sx={{ alignItems: "center" }}>
            <Box
              sx={{
                bgcolor: "primary.main",
                color: "white",
                width: 36,
                height: 36,
                borderRadius: 2,
                display: "grid",
                placeItems: "center",
                fontWeight: 800,
              }}
            >
              c.
            </Box>
            <Typography sx={{ fontWeight: 750 }}>compatibility lab</Typography>
          </Stack>
          <Chip size="small" label="A work in progress" variant="outlined" />
        </Stack>
        <Box component="main" id="main" sx={{ pb: 7 }}>
          <Paper
            variant="outlined"
            sx={{
              position: "relative",
              overflow: "hidden",
              p: { xs: 3, sm: 6 },
              mt: 2,
              bgcolor: "primary.light",
            }}
          >
            <Box
              aria-hidden
              sx={{
                position: "absolute",
                width: 260,
                height: 260,
                border: "42px solid",
                borderColor: "divider",
                borderRadius: "50%",
                right: -160,
                top: -110,
              }}
            />
            <Stack spacing={3} sx={{ position: "relative", maxWidth: 580 }}>
              <Typography
                variant="overline"
                color="primary"
                sx={{ fontWeight: 750 }}
              >
                People are more than a percentage.
              </Typography>
              <Typography
                component="h1"
                variant="h1"
                sx={{ fontSize: { xs: "2.65rem", sm: "3.7rem" } }}
              >
                Better questions.
                <br />A clearer picture.
              </Typography>
              <Typography
                color="text.secondary"
                sx={{ fontSize: "1.1rem", maxWidth: 490 }}
              >
                Explore how values and preferences align, with transparent
                reasons and room for uncertainty.
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1.5}>
                <Button
                  variant="contained"
                  component={RouterLink}
                  to="/profile"
                  endIcon={<ArrowForwardRounded />}
                >
                  Open the demo
                </Button>
                <Button
                  variant="outlined"
                  href="/api/docs"
                  target="_blank"
                  rel="noreferrer"
                >
                  Explore the API
                </Button>
              </Stack>
            </Stack>
          </Paper>
          <Stack spacing={1.5} sx={{ mt: 3, mb: 5 }}>
            <ServiceStatus />
            <Typography variant="body2" color="text.secondary">
              Private demo workspaces · Synthetic adults only · No AI calls
            </Typography>
          </Stack>
          <Typography
            id="how-it-works"
            component="h2"
            variant="h2"
            sx={{ fontSize: "1.65rem", mb: 1 }}
          >
            A thoughtful starting point
          </Typography>
          <Typography color="text.secondary" sx={{ mb: 3 }}>
            Start with a profile and partner preferences, then complete the
            questionnaire at your own pace.
          </Typography>
          <Box
            sx={{
              display: "grid",
              gridTemplateColumns: { xs: "1fr", sm: "repeat(3, 1fr)" },
              gap: 2,
            }}
          >
            {steps.map((step) => (
              <Paper key={step.number} variant="outlined" sx={{ p: 3 }}>
                <Stack
                  direction="row"
                  sx={{
                    mb: 3,
                    justifyContent: "space-between",
                    alignItems: "center",
                  }}
                >
                  <Box
                    sx={{
                      color: "primary.main",
                      bgcolor: "primary.light",
                      p: 1.25,
                      borderRadius: 2,
                      display: "flex",
                    }}
                  >
                    {step.icon}
                  </Box>
                  <Typography color="text.secondary" variant="caption">
                    {step.number}
                  </Typography>
                </Stack>
                <Typography component="h3" sx={{ mb: 1, fontWeight: 700 }}>
                  {step.title}
                </Typography>
                <Typography
                  variant="body2"
                  color="text.secondary"
                  sx={{ lineHeight: 1.7 }}
                >
                  {step.detail}
                </Typography>
              </Paper>
            ))}
          </Box>
          <Divider sx={{ mt: 5, mb: 3 }} />
          <Typography variant="body2" color="text.secondary">
            This lab explores alignment in supplied answers. It does not predict
            relationship success.
          </Typography>
        </Box>
      </Container>
    </>
  );
}
