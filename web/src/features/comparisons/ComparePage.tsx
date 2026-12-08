import {
  Alert,
  Button,
  Container,
  MenuItem,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useIsMutating } from "@tanstack/react-query";
import { Link, useSearchParams } from "react-router-dom";
import type { User } from "../../api/identity/IdentityApi";
import { useSessionMutations } from "../../api/identity/identity.queries";
import { useMyProfile } from "../../api/profiles/profile.queries";
import {
  useCandidate,
  useCandidates,
} from "../../api/comparisons/comparison.queries";
import { AuthenticatedPage } from "../../app/AuthenticatedPage";
import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { RunComparison } from "./RunComparison";

function Selection({ user }: { user: User }) {
  const profile = useMyProfile(user.id);
  const candidates = useCandidates(user.id);
  const [params, setParams] = useSearchParams();
  const selected = params.get("candidate") ?? "";
  const candidate = useCandidate(user.id, selected);
  const pending =
    useIsMutating({ mutationKey: ["private", user.id, "create-comparison"] }) >
    0;
  if (profile.isPending || candidates.isPending)
    return <Typography role="status">Loading comparison inputs…</Typography>;
  if (profile.isError || candidates.isError)
    return (
      <Alert
        severity="error"
        action={
          <Button
            onClick={() => {
              void profile.refetch();
              void candidates.refetch();
            }}
          >
            Retry
          </Button>
        }
      >
        Comparison inputs are unavailable.
      </Alert>
    );
  if (!profile.data)
    return (
      <Alert severity="info">
        Create your synthetic profile first.{" "}
        <Button component={Link} to="/profile">
          Create my profile
        </Button>
      </Alert>
    );
  const options = candidates.data.pages.flatMap((page) => page.items);
  return (
    <Stack spacing={3}>
      <TextField
        select
        label="Synthetic candidate"
        value={selected}
        disabled={pending}
        onChange={(event) =>
          setParams(event.target.value ? { candidate: event.target.value } : {})
        }
      >
        <MenuItem value="">Choose a candidate</MenuItem>
        {selected && !options.some((option) => option.id === selected) && (
          <MenuItem value={selected}>{selected}</MenuItem>
        )}
        {options.map((option) => (
          <MenuItem key={option.id} value={option.id}>
            {option.display_name} · {option.description}
          </MenuItem>
        ))}
      </TextField>
      {candidates.hasNextPage && (
        <Button
          onClick={() => void candidates.fetchNextPage()}
          disabled={candidates.isFetchingNextPage}
        >
          Load more candidates
        </Button>
      )}
      {!options.length && (
        <Alert severity="info">No published candidates are available.</Alert>
      )}
      {!!selected &&
        (candidate.isPending ? (
          <Typography role="status">Loading candidate…</Typography>
        ) : candidate.isError ? (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void candidate.refetch()}>Retry</Button>
            }
          >
            {candidate.error.message}
          </Alert>
        ) : (
          <RunComparison
            key={selected}
            user={user}
            profile={profile.data}
            data={candidate.data}
            onReload={() =>
              Promise.all([profile.refetch(), candidate.refetch()])
            }
          />
        ))}
    </Stack>
  );
}
function Workspace({ user }: { user: User }) {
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
          Compare explicit answers
        </Typography>
        <Typography color="text.secondary">
          Choose a published fictional adult. We compare expectations in both
          directions, not the chance of a successful relationship.
        </Typography>
        {logout.isError && (
          <Alert severity="error">{logout.error.message}</Alert>
        )}
        <Selection user={user} />
      </Stack>
    </Container>
  );
}
export function ComparePage() {
  return (
    <AuthenticatedPage>{(user) => <Workspace user={user} />}</AuthenticatedPage>
  );
}
