import { AuthenticatedPage } from "../../app/AuthenticatedPage";
import { Alert, Button, Container, Stack, Typography } from "@mui/material";
import { useSessionMutations } from "../../api/identity/identity.queries";
import { useMyProfile } from "../../api/profiles/profile.queries";
import type { User } from "../../api/identity/IdentityApi";
import { ProfileEditor } from "./ProfileEditor";

function Workspace({ user }: { user: User }) {
  const profile = useMyProfile(user.id);
  const { logout } = useSessionMutations();
  if (profile.isSuccess)
    return (
      <ProfileEditor
        user={user}
        profile={profile.data}
        onReload={async () => {
          const result = await profile.refetch();
          if (result.error) throw result.error;
          return result.data ?? null;
        }}
      />
    );
  return (
    <Container maxWidth="md" sx={{ py: 5 }}>
      <Stack spacing={3}>
        <Typography component="h1" variant="h2" sx={{ fontSize: "2rem" }}>
          My demo profile
        </Typography>
        {profile.isError ? (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void profile.refetch()}>Retry</Button>
            }
          >
            {profile.error.message}
          </Alert>
        ) : (
          <Typography role="status">Loading your profile…</Typography>
        )}
        <Button onClick={() => logout.mutate()} disabled={logout.isPending}>
          Sign out
        </Button>
      </Stack>
    </Container>
  );
}
export function ProfilePage() {
  return (
    <AuthenticatedPage>{(user) => <Workspace user={user} />}</AuthenticatedPage>
  );
}
