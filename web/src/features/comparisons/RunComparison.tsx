import { useRef } from "react";
import { Alert, Button, Paper, Stack, Typography } from "@mui/material";
import { Link, useNavigate } from "react-router-dom";
import type { User } from "../../api/identity/IdentityApi";
import type { ProfileData } from "../../api/profiles/ProfileApi";
import { useAnswers } from "../../api/questionnaires/questionnaire.queries";
import { useCreateComparison } from "../../api/comparisons/comparison.queries";
import type {
  Candidate,
  ComparisonInput,
} from "../../api/comparisons/ComparisonApi";
import { CandidatePreview } from "./CandidatePreview";

export function RunComparison({
  user,
  profile,
  data,
  onReload,
}: {
  user: User;
  profile: ProfileData;
  data: Candidate;
  onReload: () => Promise<unknown>;
}) {
  const answers = useAnswers(
    user.id,
    profile.id,
    data.candidate.questionnaire_version,
    null,
  );
  const navigate = useNavigate();
  const run = useCreateComparison(user.id, (value) =>
    navigate(`/compare/${value.id}`),
  );
  const attempt = useRef<{ signature: string; input: ComparisonInput } | null>(
    null,
  );
  if (answers.isPending)
    return <Typography role="status">Loading saved answers…</Typography>;
  if (answers.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void answers.refetch()}>Retry</Button>}
      >
        {answers.error.message}
      </Alert>
    );
  const compare = () => {
    const input = {
      profile_id: profile.id,
      candidate_id: data.candidate.id,
      questionnaire_version: data.candidate.questionnaire_version,
      expected_candidate_revision: data.candidate.revision,
      expected_profile_revision: profile.revision,
      expected_answers_revision: answers.data.revision,
    };
    const signature = JSON.stringify(input);
    if (attempt.current?.signature !== signature)
      attempt.current = {
        signature,
        input: { ...input, request_id: crypto.randomUUID() },
      };
    run.mutate(attempt.current.input);
  };
  return (
    <Stack spacing={3}>
      <Paper variant="outlined" sx={{ p: 3 }}>
        <Stack spacing={2}>
          <Typography component="h2" variant="h6">
            Compare saved inputs
          </Typography>
          <Typography variant="body2">
            Your profile revision {profile.revision} · Answers revision{" "}
            {answers.data.revision} · {data.candidate.questionnaire_version}
          </Typography>
          {!answers.data.revision && (
            <Alert severity="info">
              You have no saved answers for this edition. You can compare now to
              explore missing data, or answer the questionnaire first.
            </Alert>
          )}
          <Button
            component={Link}
            to={`/questionnaire?version=${encodeURIComponent(data.candidate.questionnaire_version)}`}
            sx={{ alignSelf: "flex-start" }}
          >
            Review my answers
          </Button>
          {run.isError && (
            <Alert severity="error">
              {run.error.message} Reload the inputs if they changed.
            </Alert>
          )}
          <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
            <Button
              variant="contained"
              onClick={compare}
              disabled={run.isPending || answers.isFetching}
            >
              {run.isPending ? "Comparing…" : "Compare saved profiles"}
            </Button>
            <Button
              onClick={() => {
                run.reset();
                void Promise.all([answers.refetch(), onReload()]);
              }}
              disabled={run.isPending}
            >
              Reload inputs
            </Button>
          </Stack>
        </Stack>
      </Paper>
      <CandidatePreview data={data} />
    </Stack>
  );
}
