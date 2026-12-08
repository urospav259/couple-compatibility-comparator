import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Box,
  Button,
  Chip,
  Container,
  Link,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useForm } from "react-hook-form";
import { Link as RouterLink, Navigate } from "react-router-dom";
import { z } from "zod";
import {
  useSession,
  useSessionMutations,
} from "../../api/identity/identity.queries";
import demoAccounts from "../../../../api/src/compatibility_lab/identity/demo_accounts.json";

const schema = z.object({
  email: z.email(),
  password: z.string().min(1, "Enter your password.").max(128),
});
type Fields = z.infer<typeof schema>;
export function LoginPage() {
  const session = useSession();
  const { login } = useSessionMutations();
  const form = useForm<Fields>({
    resolver: zodResolver(schema),
    defaultValues: { email: "", password: "" },
  });
  const { ref: emailRef, ...emailField } = form.register("email");
  const { ref: passwordRef, ...passwordField } = form.register("password");
  if (session.data?.user) return <Navigate to="/profile" replace />;
  return (
    <Container maxWidth="sm" sx={{ py: { xs: 4, sm: 8 } }}>
      <Link component={RouterLink} to="/" underline="hover">
        ← Back to the lab
      </Link>
      <Paper variant="outlined" sx={{ p: { xs: 3, sm: 5 }, mt: 3 }}>
        <Chip size="small" label="Local synthetic demo" sx={{ mb: 2 }} />
        <Typography
          component="h1"
          variant="h2"
          sx={{ fontSize: "2.2rem", mb: 1 }}
        >
          Welcome to the lab
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Use a demo account to explore your own private workspace. Please enter
          fictional details only.
        </Typography>
        {session.isError && (
          <Alert
            severity="error"
            action={
              <Button onClick={() => void session.refetch()}>Retry</Button>
            }
          >
            Cannot open a session. Check the API and database.
          </Alert>
        )}
        {login.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {login.error.message}
          </Alert>
        )}
        <Box
          component="form"
          noValidate
          onSubmit={form.handleSubmit((data) => login.mutate(data))}
        >
          <Stack spacing={2}>
            <TextField
              label="Email"
              type="email"
              autoComplete="username"
              {...emailField}
              inputRef={emailRef}
              disabled={login.isPending}
              error={!!form.formState.errors.email}
              helperText={form.formState.errors.email?.message}
            />
            <TextField
              label="Password"
              type="password"
              autoComplete="current-password"
              {...passwordField}
              inputRef={passwordRef}
              disabled={login.isPending}
              error={!!form.formState.errors.password}
              helperText={form.formState.errors.password?.message}
            />
            <Button
              type="submit"
              variant="contained"
              disabled={!session.data || login.isPending}
            >
              {login.isPending ? "Signing in…" : "Sign in"}
            </Button>
          </Stack>
        </Box>
        <Typography
          variant="body2"
          color="text.secondary"
          sx={{ mt: 3, mb: 1 }}
        >
          Choose a local fixture to fill the form:
        </Typography>
        <Stack direction="row" spacing={1} sx={{ flexWrap: "wrap", gap: 1 }}>
          {demoAccounts.map((account) => (
            <Button
              key={account.email}
              variant="outlined"
              size="small"
              disabled={login.isPending}
              onClick={() => {
                login.reset();
                form.reset({
                  email: account.email,
                  password: account.password,
                });
              }}
            >
              {account.display_name} demo
              {account.with_profile ? "" : " · empty profile"}
            </Button>
          ))}
        </Stack>
        <Typography
          variant="caption"
          color="text.secondary"
          sx={{ display: "block", mt: 2 }}
        >
          These credentials are public test fixtures, not real accounts. There
          is no public signup.
        </Typography>
      </Paper>
    </Container>
  );
}
