import {
  Alert,
  Button,
  Chip,
  Container,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { Link, useSearchParams } from "react-router-dom";
import type { ReactNode } from "react";
import type { User } from "../../api/identity/IdentityApi";
import { useSessionMutations } from "../../api/identity/identity.queries";
import { useMyProfile } from "../../api/profiles/profile.queries";
import { useSource, useSources } from "../../api/sources/source.queries";
import { AuthenticatedPage } from "../../app/AuthenticatedPage";
import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { SourceEditor } from "./SourceEditor";
import { SourceHistory } from "./SourceHistory";

function SourceList({ user, profile }: { user: string; profile: string }) {
  const sources = useSources(user, profile);
  if (sources.isPending)
    return <Typography role="status">Loading saved sources…</Typography>;
  if (sources.isError)
    return (
      <Alert
        severity="error"
        action={<Button onClick={() => void sources.refetch()}>Retry</Button>}
      >
        {sources.error.message}
      </Alert>
    );
  const items = sources.data.pages.flatMap((page) => page.items);
  return (
    <Stack spacing={2}>
      {!items.length && (
        <Paper variant="outlined" sx={{ p: 3 }}>
          <Typography>
            No sources yet. Add a simulated comment or a short survey response
            to prepare context for later AI review.
          </Typography>
        </Paper>
      )}
      {items.map((source) => (
        <Paper key={source.id} variant="outlined" sx={{ p: 2.5 }}>
          <Stack spacing={1}>
            <Chip
              label={source.kind === "survey" ? "Survey" : "Simulated comment"}
              size="small"
              sx={{ alignSelf: "flex-start" }}
            />
            <Typography component="h2" variant="h6">
              {source.title}
            </Typography>
            <Typography variant="caption" color="text.secondary">
              Revision {source.revision} ·{" "}
              {new Date(source.saved_at).toLocaleString()}
            </Typography>
            <Button
              component={Link}
              to={`/sources?source=${source.id}`}
              sx={{ alignSelf: "flex-start" }}
            >
              Open source
            </Button>
          </Stack>
        </Paper>
      ))}
      {sources.hasNextPage && (
        <Button
          disabled={sources.isFetchingNextPage}
          onClick={() => void sources.fetchNextPage()}
        >
          Load more sources
        </Button>
      )}
    </Stack>
  );
}
function Workspace({ user }: { user: User }) {
  const profile = useMyProfile(user.id);
  const [params, setParams] = useSearchParams();
  const id = params.get("source"),
    revisionText = params.get("revision"),
    newSource = params.get("new") === "1";
  const valid =
    (!id || /^[a-f0-9-]{36}$/i.test(id)) &&
    (!revisionText ||
      (!!id &&
        /^[1-9][0-9]*$/.test(revisionText) &&
        Number.isSafeInteger(Number(revisionText)))) &&
    !(newSource && id);
  const source = useSource(
    user.id,
    valid ? id : null,
    revisionText ? Number(revisionText) : null,
  );
  const { logout } = useSessionMutations();
  const shell = (node: ReactNode) => (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <WorkspaceHeader
        user={user}
        busy={logout.isPending}
        onLogout={() => logout.mutate()}
      />
      <Stack spacing={3}>
        {logout.isError && (
          <Alert severity="error">{logout.error.message}</Alert>
        )}
        {node}
      </Stack>
    </Container>
  );
  if (!valid)
    return shell(
      <Alert severity="error">
        This source link is invalid.{" "}
        <Button component={Link} to="/sources">
          Saved sources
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
      <Alert severity="info">
        Create a fictional profile before saving sources.{" "}
        <Button component={Link} to="/profile">
          Create my profile
        </Button>
      </Alert>,
    );
  if (id && (source.isPending || (!!revisionText && source.isFetching)))
    return shell(<Typography role="status">Loading this source…</Typography>);
  if (id && source.isError)
    return shell(
      <Alert
        severity="error"
        action={<Button onClick={() => void source.refetch()}>Retry</Button>}
      >
        {source.error.message}{" "}
        <Button component={Link} to="/sources">
          Saved sources
        </Button>
      </Alert>,
    );
  if (id && revisionText && source.data)
    return shell(
      <>
        <Typography
          component="h1"
          variant="h3"
          sx={{ fontSize: { xs: "2rem", sm: "2.5rem" } }}
        >
          {source.data.title}
        </Typography>
        <Alert severity="info">
          Saved revision {source.data.revision} · Read-only, unverified context.
          No AI interpretation.
        </Alert>
        {source.data.survey_question && (
          <Typography sx={{ fontWeight: 650 }}>
            {source.data.survey_question}
          </Typography>
        )}
        <Paper
          variant="outlined"
          sx={{ p: 3, whiteSpace: "pre-wrap", overflowWrap: "anywhere" }}
        >
          {source.data.body}
        </Paper>
        <Typography variant="caption">
          {source.data.provenance.method.replaceAll("_", " ")} ·{" "}
          {source.data.provenance.example_version ?? "Manual content"}
        </Typography>
        <Button component={Link} to={`/sources?source=${id}`}>
          Back to current source
        </Button>
        <SourceHistory user={user.id} id={id} />
      </>,
    );
  if (newSource || (id && source.data))
    return (
      <Container maxWidth="md" sx={{ py: 5 }}>
        <SourceEditor
          key={id ?? "new"}
          user={user}
          profile={profile.data.id}
          source={id ? (source.data ?? null) : null}
          onCreated={(created) =>
            setParams({ source: created }, { replace: true })
          }
          onDeleted={() => setParams({}, { replace: true })}
          onReload={async () => {
            const latest = await source.refetch();
            if (latest.error || !latest.data)
              throw latest.error ?? new Error("Could not reload source.");
            return latest.data;
          }}
        />
      </Container>
    );
  return shell(
    <>
      <Typography
        component="h1"
        variant="h2"
        sx={{ fontSize: { xs: "2rem", sm: "2.5rem" } }}
      >
        Fictional sources
      </Typography>
      <Typography color="text.secondary">
        Keep original context separate from explicit answers. Comments and
        surveys stay unverified until a future review step; they do not change
        comparison scores.
      </Typography>
      <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
        <Button component={Link} to="/sources?new=1" variant="contained">
          Add source
        </Button>
        <Button component={Link} to="/data">
          My data &amp; export
        </Button>
      </Stack>
      <SourceList user={user.id} profile={profile.data.id} />
      <Typography variant="caption">
        Local demo limits: 50 sources per profile, 25 revisions per source.
      </Typography>
    </>,
  );
}
export function SourcesPage() {
  return (
    <AuthenticatedPage>{(user) => <Workspace user={user} />}</AuthenticatedPage>
  );
}
