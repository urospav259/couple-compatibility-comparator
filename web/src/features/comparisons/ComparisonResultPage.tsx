import {
  Alert,
  Button,
  Container,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { Link, useParams } from "react-router-dom";
import type { User } from "../../api/identity/IdentityApi";
import { useSessionMutations } from "../../api/identity/identity.queries";
import { useComparison } from "../../api/comparisons/comparison.queries";
import { AuthenticatedPage } from "../../app/AuthenticatedPage";
import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { DirectionPanel } from "./DirectionPanel";

function Result({ user, id }: { user: User; id: string }) {
  const valid =
    /^[a-f0-9]{8}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{4}-[a-f0-9]{12}$/i.test(id);
  const run = useComparison(user.id, id, valid);
  const { logout } = useSessionMutations();
  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <WorkspaceHeader
        user={user}
        onLogout={() => logout.mutate()}
        busy={logout.isPending}
      />
      <Stack spacing={3}>
        <Typography
          component="h1"
          variant="h2"
          sx={{ fontSize: { xs: "2rem", sm: "2.5rem" } }}
        >
          Your comparison
        </Typography>
        {logout.isError && (
          <Alert severity="error">{logout.error.message}</Alert>
        )}
        {!valid ? (
          <Alert severity="error">
            This result link is invalid.{" "}
            <Button component={Link} to="/compare">
              Choose a candidate
            </Button>
          </Alert>
        ) : run.isPending || run.isFetching ? (
          <Typography role="status">Checking saved result access…</Typography>
        ) : run.isError ? (
          <Alert
            severity="error"
            action={<Button onClick={() => void run.refetch()}>Retry</Button>}
          >
            {run.error.message}{" "}
            <Button component={Link} to="/compare">
              Back to comparison
            </Button>
          </Alert>
        ) : (
          <>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Typography component="h2" variant="h5">
                  You &amp; {run.data.result.candidate_name}
                </Typography>
                <Alert
                  severity={
                    run.data.result.eligibility === "ineligible"
                      ? "warning"
                      : "info"
                  }
                >
                  {run.data.result.eligibility === "ineligible"
                    ? "An explicit boundary or dealbreaker is not met. Other matches do not remove this obstacle."
                    : run.data.result.eligibility === "unknown"
                      ? "Some boundaries remain unknown. This is not an automatic pass."
                      : "No explicit obstacle was found in the supplied boundaries."}
                </Alert>
                {run.data.stale && (
                  <Alert severity="warning">
                    Inputs have changed. This is the original saved result; run
                    a new comparison to use current answers.
                  </Alert>
                )}
                <Typography variant="body2">
                  {run.data.result.rule_version} ·{" "}
                  {run.data.result.questionnaire_version} · Profile revision{" "}
                  {run.data.result.profile_revision} · Answers revision{" "}
                  {run.data.result.answers_revision} · Candidate revision{" "}
                  {run.data.result.candidate_revision}
                </Typography>
                <Typography variant="caption" sx={{ overflowWrap: "anywhere" }}>
                  Questionnaire checksum:{" "}
                  {run.data.result.questionnaire_checksum}
                </Typography>
                <Typography variant="caption">
                  Saved {new Date(run.data.created_at).toLocaleString()}.
                  Findings describe explicit answers, not relationship success.
                  No AI or overall compatibility percentage.
                </Typography>
                <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                  <Button
                    component={Link}
                    to={`/compare?candidate=${encodeURIComponent(run.data.result.candidate_id)}`}
                    variant="contained"
                  >
                    Compare current inputs
                  </Button>
                  <Button
                    component={Link}
                    to={`/compare?candidate=${encodeURIComponent(run.data.result.candidate_id)}`}
                  >
                    Review candidate sources
                  </Button>
                  <Button component={Link} to="/questionnaire">
                    Edit my answers
                  </Button>
                </Stack>
              </Stack>
            </Paper>
            {run.data.result.directions.map((d) => (
              <DirectionPanel
                key={d.direction}
                data={d}
                result={run.data.result}
              />
            ))}
          </>
        )}
      </Stack>
    </Container>
  );
}
export function ComparisonResultPage() {
  const { runId = "" } = useParams();
  return (
    <AuthenticatedPage>
      {(user) => <Result key={runId} user={user} id={runId} />}
    </AuthenticatedPage>
  );
}
