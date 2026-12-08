import { Alert, Button, Container, Typography } from "@mui/material";
import { Fragment, type ReactNode } from "react";
import { Navigate } from "react-router-dom";
import { useSession } from "../api/identity/identity.queries";
import type { User } from "../api/identity/IdentityApi";

export function AuthenticatedPage({
  children,
}: {
  children: (user: User) => ReactNode;
}) {
  const session = useSession();
  if (session.isPending)
    return (
      <Container sx={{ py: 5 }}>
        <Typography role="status">Opening your workspace…</Typography>
      </Container>
    );
  if (session.isError)
    return (
      <Container sx={{ py: 5 }}>
        <Alert
          severity="error"
          action={<Button onClick={() => void session.refetch()}>Retry</Button>}
        >
          Your session is unavailable. Try again.
        </Alert>
      </Container>
    );
  if (!session.data.user) return <Navigate to="/login" replace />;
  return (
    <Fragment key={session.data.user.id}>
      {children(session.data.user)}
    </Fragment>
  );
}
