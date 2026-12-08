import {
  Accordion,
  AccordionDetails,
  AccordionSummary,
  Alert,
  Box,
  Button,
  Chip,
  Divider,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import ExpandMoreRounded from "@mui/icons-material/ExpandMoreRounded";
import { Link } from "react-router-dom";
import type {
  Comparison,
  Direction,
  Finding,
} from "../../api/comparisons/ComparisonApi";

const statusLabels: Record<Finding["status"], string> = {
  match: "Within expectation",
  difference: "Difference",
  dealbreaker: "Explicit obstacle",
  unknown: "Unknown",
  no_preference: "No preference",
  ignored: "Zero weight",
  context_only: "Text context only",
};
const areas: Record<string, string> = {
  profile: "Profile boundaries",
  life_plans: "Life plans",
  daily_life: "Everyday habits",
  communication: "Communication",
  leisure: "Free time",
  personal_space: "Personal space",
};
const readable = (value: string) => value.replaceAll("_", " ");
export function DirectionPanel({
  data,
  result,
}: {
  data: Direction;
  result: Comparison["result"];
}) {
  const forward = data.direction === "you_to_candidate";
  const title = forward
    ? `Your expectations → ${result.candidate_name}`
    : `${result.candidate_name}'s expectations → you`;
  return (
    <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3 } }}>
      <Stack spacing={2}>
        <Typography component="h2" variant="h5">
          {title}
        </Typography>
        <Typography>
          Boundaries:{" "}
          {data.eligibility === "eligible"
            ? "No explicit obstacle found"
            : data.eligibility === "ineligible"
              ? "Explicit obstacle found"
              : "Some boundaries cannot be checked"}
        </Typography>
        {data.status === "insufficient_data" ? (
          <Alert severity="info">
            Insufficient data for weighted alignment in this direction.
          </Alert>
        ) : (
          <Typography sx={{ fontWeight: 650 }}>
            Weighted alignment: {data.matched_weight} / {data.evaluated_weight}{" "}
            evaluated weight
          </Typography>
        )}
        <Typography variant="body2" color="text.secondary">
          {data.total_weight
            ? `Data coverage: ${data.evaluated_weight} / ${data.total_weight} requested weight can be evaluated.`
            : "Data coverage: no positive-weight choice criteria were supplied."}{" "}
          Unknown answers do not count as disagreement. Free text and zero
          weights are excluded.
        </Typography>
        {Object.entries(areas).map(([category, label]) => {
          const findings = data.findings.filter((f) => f.category === category);
          if (!findings.length) return null;
          const obstacles = findings.filter(
            (f) => f.status === "dealbreaker",
          ).length;
          const differences = findings.filter(
            (f) => f.status === "difference",
          ).length;
          const unknown = findings.filter((f) => f.status === "unknown").length;
          return (
            <Accordion
              key={category}
              variant="outlined"
              defaultExpanded={obstacles > 0}
            >
              <AccordionSummary expandIcon={<ExpandMoreRounded />}>
                <Box>
                  <Typography sx={{ fontWeight: 650 }}>{label}</Typography>
                  <Typography variant="caption" color="text.secondary">
                    {obstacles} obstacles · {differences} differences ·{" "}
                    {unknown} unknown
                  </Typography>
                </Box>
              </AccordionSummary>
              <AccordionDetails>
                <Stack spacing={2} divider={<Divider />}>
                  {findings.map((f) => (
                    <Stack key={f.key} spacing={1}>
                      <Typography component="h3" variant="subtitle1">
                        {f.title}
                      </Typography>
                      <Chip
                        size="small"
                        label={statusLabels[f.status]}
                        color={
                          f.status === "dealbreaker"
                            ? "warning"
                            : f.status === "match"
                              ? "success"
                              : "default"
                        }
                        sx={{ alignSelf: "flex-start" }}
                      />
                      <Typography variant="body2">{f.reason}</Typography>
                      <Typography variant="body2">
                        {forward ? "Your criterion" : "Their criterion"}:{" "}
                        {f.expected.length
                          ? f.expected.map(readable).join(" · ")
                          : "No comparable choice supplied"}
                      </Typography>
                      <Typography variant="body2">
                        {forward ? "Their answer" : "Your answer"}:{" "}
                        {f.observed === null
                          ? "Not available for comparison"
                          : readable(f.observed)}
                      </Typography>
                      {f.source === "questionnaire" && (
                        <Typography variant="caption">
                          Weight {f.importance} ·{" "}
                          {f.is_dealbreaker
                            ? "Explicit dealbreaker"
                            : "Not a dealbreaker"}{" "}
                          · {result.questionnaire_version}
                        </Typography>
                      )}
                      <Button
                        component={Link}
                        sx={{ alignSelf: "flex-start" }}
                        to={
                          f.source === "profile"
                            ? "/profile"
                            : `/questionnaire?version=${encodeURIComponent(result.questionnaire_version)}${result.answers_revision ? `&revision=${result.answers_revision}` : ""}&question=${encodeURIComponent(f.key)}`
                        }
                      >
                        {f.source === "profile"
                          ? "Edit my profile"
                          : result.answers_revision
                            ? "View my saved answer"
                            : "Add my answer"}
                      </Button>
                    </Stack>
                  ))}
                </Stack>
              </AccordionDetails>
            </Accordion>
          );
        })}
      </Stack>
    </Paper>
  );
}
