import { Alert, Button, Container, Stack, Typography } from "@mui/material";
import { Link, Navigate, useSearchParams } from "react-router-dom";
import type { User } from "../../api/identity/IdentityApi";
import { useMyProfile } from "../../api/profiles/profile.queries";
import {
  useAnswers,
  useCurrentQuestionnaire,
  useQuestionnaire,
} from "../../api/questionnaires/questionnaire.queries";
import type { QuestionnaireData } from "../../api/questionnaires/QuestionnaireApi";
import { AuthenticatedPage } from "../../app/AuthenticatedPage";
import { QuestionnaireEditor } from "./QuestionnaireEditor";

function Answers({
  user,
  profileId,
  catalogue,
  revision,
}: {
  user: User;
  profileId: string;
  catalogue: QuestionnaireData;
  revision: number | null;
}) {
  const [params] = useSearchParams();
  const answers = useAnswers(
    user.id,
    profileId,
    catalogue.definition.version,
    revision,
  );
  if (answers.isPending || (revision !== null && answers.isFetching))
    return <Typography role="status">Loading your answers…</Typography>;
  if (answers.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void answers.refetch()}>Retry</Button>}
      >
        {answers.error.message}{" "}
        <Button
          component={Link}
          to={`/questionnaire?version=${catalogue.definition.version}`}
        >
          Latest answers
        </Button>
      </Alert>
    );
  return (
    <QuestionnaireEditor
      key={`${catalogue.definition.version}:${revision ?? "latest"}:${params.get("question") ?? ""}`}
      user={user}
      catalogue={catalogue}
      saved={answers.data}
      historical={revision !== null}
      onReload={async () => {
        const latest = await answers.refetch();
        if (latest.error || !latest.data)
          throw latest.error ?? new Error("Could not reload answers.");
        return latest.data;
      }}
    />
  );
}
function Workspace({ user }: { user: User }) {
  const profile = useMyProfile(user.id);
  const [params] = useSearchParams();
  const version = params.get("version"),
    revisionText = params.get("revision");
  const valid =
    (version === null || /^[a-z][a-z0-9-]{0,63}$/.test(version)) &&
    (revisionText === null ||
      (!!version &&
        /^[1-9][0-9]*$/.test(revisionText) &&
        Number.isSafeInteger(Number(revisionText))));
  const current = useCurrentQuestionnaire(user.id, valid && !version);
  const chosen = useQuestionnaire(user.id, valid ? version : null);
  const shell = (content: React.ReactNode) => (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Button component={Link} to="/profile" sx={{ alignSelf: "flex-start" }}>
          My profile
        </Button>
        {content}
      </Stack>
    </Container>
  );
  if (!valid)
    return shell(
      <Alert severity="error">
        This questionnaire link is invalid.{" "}
        <Button component={Link} to="/questionnaire">
          Open current questionnaire
        </Button>
      </Alert>,
    );
  if (profile.isPending)
    return shell(<Typography role="status">Loading your profile…</Typography>);
  if (profile.isError)
    return shell(
      <Alert
        severity="error"
        action={<Button onClick={() => void profile.refetch()}>Retry</Button>}
      >
        {profile.error.message}
      </Alert>,
    );
  if (!profile.data)
    return shell(
      <>
        <Typography component="h1" variant="h2" sx={{ fontSize: "2rem" }}>
          Start with your profile
        </Typography>
        <Typography>
          Create a demo profile before answering the questionnaire.
        </Typography>
        <Button component={Link} to="/profile" variant="contained">
          Create my profile
        </Button>
      </>,
    );
  if (!version) {
    if (current.isPending || current.isFetching)
      return shell(
        <Typography role="status">Loading the questionnaire…</Typography>,
      );
    if (current.isError)
      return shell(
        <Alert
          severity="error"
          action={<Button onClick={() => void current.refetch()}>Retry</Button>}
        >
          {current.error.message}
        </Alert>,
      );
    return (
      <Navigate
        to={`/questionnaire?version=${encodeURIComponent(current.data.definition.version)}${revisionText ? `&revision=${revisionText}` : ""}`}
        replace
      />
    );
  }
  if (chosen.isPending)
    return shell(
      <Typography role="status">
        Loading this questionnaire version…
      </Typography>,
    );
  if (chosen.isError)
    return shell(
      <Alert
        severity="error"
        action={<Button onClick={() => void chosen.refetch()}>Retry</Button>}
      >
        {chosen.error.message}{" "}
        <Button component={Link} to="/questionnaire">
          Current questionnaire
        </Button>
      </Alert>,
    );
  return (
    <Answers
      user={user}
      profileId={profile.data.id}
      catalogue={chosen.data}
      revision={revisionText ? Number(revisionText) : null}
    />
  );
}
export function QuestionnairePage() {
  return (
    <AuthenticatedPage>{(user) => <Workspace user={user} />}</AuthenticatedPage>
  );
}
