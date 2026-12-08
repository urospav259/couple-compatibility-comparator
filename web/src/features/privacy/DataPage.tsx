import {
  Alert,
  Button,
  Checkbox,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  FormControlLabel,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { useQueryClient } from "@tanstack/react-query";
import { Link } from "react-router-dom";
import type { User } from "../../api/identity/IdentityApi";
import { useSessionMutations } from "../../api/identity/identity.queries";
import { isCurrentAccount } from "../../api/identity/session-cache";
import {
  useDataOverview,
  useExport,
  usePurge,
} from "../../api/privacy/privacy.queries";
import { AuthenticatedPage } from "../../app/AuthenticatedPage";
import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { downloadDataset } from "./download";

type PurgeAction = {
  profile: string;
  revision: number;
  version: string | null;
};
function Workspace({ user }: { user: User }) {
  const overview = useDataOverview(user.id),
    exportData = useExport(user.id),
    purge = usePurge(user.id);
  const client = useQueryClient();
  const { logout } = useSessionMutations();
  const [includeText, setIncludeText] = useState(false);
  const [action, setAction] = useState<PurgeAction | null>(null);
  const [downloaded, setDownloaded] = useState(false);
  const mounted = useRef(true);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  const busy = exportData.isPending || purge.isPending || logout.isPending;
  async function download() {
    const state = overview.data;
    if (!state?.profile_id || !state.data_revision) return;
    setDownloaded(false);
    try {
      const blob = await exportData.mutateAsync({
        profile_id: state.profile_id,
        expected_data_revision: state.data_revision,
        include_text: includeText,
      });
      if (mounted.current && isCurrentAccount(client, user.id)) {
        downloadDataset(blob);
        setDownloaded(true);
      }
    } catch {
      /* The normalized mutation error is rendered below. */
    }
  }
  async function confirmPurge() {
    if (!action) return;
    try {
      await purge.mutateAsync(action);
      if (mounted.current && isCurrentAccount(client, user.id)) setAction(null);
    } catch {
      /* Keep the original confirmation token; never silently approve newer data. */
    }
  }
  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <WorkspaceHeader
        user={user}
        busy={busy}
        onLogout={() => logout.mutate()}
      />
      <Stack spacing={3}>
        <Typography
          component="h1"
          variant="h2"
          sx={{ fontSize: { xs: "2rem", sm: "2.5rem" } }}
        >
          My data
        </Typography>
        <Typography color="text.secondary">
          Review your private synthetic workspace, download a versioned snapshot
          or remove saved data. No text has been sent to an AI provider.
        </Typography>
        {logout.isError && (
          <Alert severity="error">{logout.error.message}</Alert>
        )}
        {overview.isPending ? (
          <Typography role="status">Loading data overview…</Typography>
        ) : overview.isError ? (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void overview.refetch()}>Retry</Button>
            }
          >
            {overview.error.message}
          </Alert>
        ) : !overview.data.profile_id ? (
          <Alert severity="info">
            Your profile workspace is empty. Your demo login is still available.{" "}
            <Button component={Link} to="/profile">
              Create my profile
            </Button>
          </Alert>
        ) : (
          <>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Typography component="h2" variant="h5">
                  Saved in this profile
                </Typography>
                <Typography>
                  {overview.data.sources} sources ·{" "}
                  {overview.data.source_revisions} source revisions ·{" "}
                  {overview.data.comparisons} comparison runs
                </Typography>
                {overview.data.editions.map((edition) => (
                  <Typography key={edition.version} variant="body2">
                    {edition.version}: {edition.saved_revisions} answer
                    revisions · {edition.comparisons} comparison runs
                  </Typography>
                ))}
                <Button
                  sx={{ alignSelf: "flex-start" }}
                  disabled={busy || overview.isFetching}
                  onClick={() => void overview.refetch()}
                >
                  Reload data overview
                </Button>
              </Stack>
            </Paper>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Typography component="h2" variant="h5">
                  Download a JSONL snapshot
                </Typography>
                <Typography variant="body2">
                  The default export omits source text, titles, survey prompts,
                  free-text answers, notes, profile identity fields and internal
                  IDs. Choice answers, revisions, provenance and comparison
                  weight totals remain.
                </Typography>
                <FormControlLabel
                  label="Include fictional text and notes in this download"
                  control={
                    <Checkbox
                      checked={includeText}
                      disabled={busy}
                      onChange={(event) => setIncludeText(event.target.checked)}
                    />
                  }
                />
                {includeText && (
                  <Alert severity="warning">
                    Text will be included exactly as entered. This option does
                    not detect or redact personal information inside text. Use
                    synthetic content only.
                  </Alert>
                )}
                <Typography variant="caption" color="text.secondary">
                  Up to 2,000 records and 2 MiB. Exports are generated on
                  demand; the server does not keep export files. A downloaded
                  file on your device is not removed by deleting this workspace.
                </Typography>
                {exportData.isError && (
                  <Alert severity="error">{exportData.error.message}</Alert>
                )}
                {downloaded && (
                  <Alert severity="success">Snapshot downloaded.</Alert>
                )}
                <Button
                  variant="contained"
                  disabled={busy || overview.isFetching}
                  sx={{ alignSelf: "flex-start" }}
                  onClick={() => void download()}
                >
                  {exportData.isPending
                    ? "Preparing snapshot…"
                    : "Download JSONL"}
                </Button>
              </Stack>
            </Paper>
            <Paper variant="outlined" sx={{ p: 3 }}>
              <Stack spacing={2}>
                <Typography component="h2" variant="h5">
                  Remove saved data
                </Typography>
                <Typography variant="body2">
                  Deleting questionnaire data removes all its answer revisions
                  and comparison runs. Deleting the profile also removes every
                  source and source revision. Your demo account and the
                  published synthetic candidates stay available.
                </Typography>
                {purge.isError && !action && (
                  <Alert severity="error">{purge.error.message}</Alert>
                )}
                {overview.data.editions.map((edition) => (
                  <Button
                    key={edition.version}
                    color="error"
                    variant="outlined"
                    disabled={busy || overview.isFetching}
                    onClick={() => {
                      purge.reset();
                      setAction({
                        profile: overview.data.profile_id!,
                        revision: overview.data.data_revision!,
                        version: edition.version,
                      });
                    }}
                  >
                    Delete {edition.version} answers &amp; results
                  </Button>
                ))}
                <Button
                  color="error"
                  variant="outlined"
                  disabled={busy || overview.isFetching}
                  onClick={() => {
                    purge.reset();
                    setAction({
                      profile: overview.data.profile_id!,
                      revision: overview.data.data_revision!,
                      version: null,
                    });
                  }}
                >
                  Delete all profile data
                </Button>
                <Button component={Link} to="/sources">
                  Manage individual sources
                </Button>
              </Stack>
            </Paper>
          </>
        )}
      </Stack>
      <Dialog
        open={action !== null}
        onClose={() => !purge.isPending && setAction(null)}
        aria-labelledby="purge-title"
      >
        <DialogTitle id="purge-title">
          {action?.version
            ? `Delete ${action.version} answers and results?`
            : "Delete all profile data?"}
        </DialogTitle>
        <DialogContent>
          <Stack spacing={2}>
            <Typography>
              {action?.version
                ? "Every answer revision and comparison run for this edition will be permanently removed. Sources and your profile will stay."
                : "Your profile, every questionnaire answer, source, saved revision and comparison run will be permanently removed. Your demo login stays available."}
            </Typography>
            {purge.isError && (
              <Alert severity="error">
                {purge.error.message} Close this dialog and reload the overview
                before confirming again.
              </Alert>
            )}
          </Stack>
        </DialogContent>
        <DialogActions>
          <Button disabled={purge.isPending} onClick={() => setAction(null)}>
            Keep my data
          </Button>
          <Button
            color="error"
            disabled={purge.isPending || purge.isError}
            onClick={() => void confirmPurge()}
          >
            {purge.isPending ? "Deleting…" : "Permanently delete"}
          </Button>
        </DialogActions>
      </Dialog>
    </Container>
  );
}
export function DataPage() {
  return (
    <AuthenticatedPage>{(user) => <Workspace user={user} />}</AuthenticatedPage>
  );
}
