import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { useUnsavedChanges } from "../../hooks/useUnsavedChanges";
import { UnsavedNavigationDialog } from "../../components/ui/UnsavedNavigationDialog";
import { AboutFields } from "./AboutFields";
import { PartnerFields } from "./PartnerFields";
import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Box,
  Button,
  Container,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { FormProvider, useForm } from "react-hook-form";
import { Link as RouterLink } from "react-router-dom";
import type { User } from "../../api/identity/IdentityApi";
import { useSessionMutations } from "../../api/identity/identity.queries";
import { ApiError } from "../../api/client/ApiError";
import { useSaveProfile } from "../../api/profiles/profile.queries";
import { type ProfileData } from "../../api/profiles/ProfileApi";
import {
  profileFormSchema,
  toForm,
  toInput,
  type ProfileFields,
} from "./profile-form";

interface Props {
  user: User;
  profile: ProfileData | null;
  onReload: () => Promise<ProfileData | null>;
}
export function ProfileEditor({ user, profile, onReload }: Props) {
  const save = useSaveProfile(user.id);
  const { logout } = useSessionMutations();
  const [reloading, setReloading] = useState(false);
  const form = useForm<ProfileFields>({
    disabled: save.isPending || logout.isPending || reloading,
    resolver: zodResolver(profileFormSchema),
    defaultValues: toForm(profile),
  });
  const baseline = useRef(profile);
  const [notice, setNotice] = useState<{
    message: string;
    severity: "success" | "error";
  } | null>(null);
  const [action, setAction] = useState<"reload" | "logout" | null>(null);
  const dirty = form.formState.isDirty;
  const blocker = useUnsavedChanges(dirty && !logout.isSuccess);
  useEffect(() => {
    if (!dirty) {
      baseline.current = profile;
      form.reset(toForm(profile));
    }
  }, [profile, dirty, form]);
  async function submit(data: ProfileFields) {
    setNotice(null);
    try {
      const result = await save.mutateAsync({
        profile: baseline.current,
        data: toInput(data),
      });
      baseline.current = result;
      form.reset(toForm(result));
      setNotice({ message: "Profile saved.", severity: "success" });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        const field = error.fields.find(
          (item) => item.path.length === 2 && item.path[0] === "body",
        )?.path[1];
        if (typeof field === "string" && field in form.getValues()) {
          form.setError(field as keyof ProfileFields, {
            type: "server",
            message: "Check this value.",
          });
        }
      }
    }
  }
  async function confirmAction() {
    if (action === "logout") {
      try {
        await logout.mutateAsync();
      } catch {
        /* Mutation exposes the error below. */
      }
    } else if (action === "reload") {
      setReloading(true);
      try {
        const latest = await onReload();
        baseline.current = latest;
        form.reset(toForm(latest));
        save.reset();
        setNotice(null);
      } catch (error: unknown) {
        setNotice({
          message:
            error instanceof Error
              ? error.message
              : "Reload failed. Try again.",
          severity: "error",
        });
      } finally {
        setReloading(false);
      }
    }
    setAction(null);
  }
  return (
    <FormProvider {...form}>
      <Container maxWidth="md" sx={{ py: { xs: 3, sm: 5 } }}>
        <WorkspaceHeader
          user={user}
          onLogout={() => (dirty ? setAction("logout") : void logout.mutate())}
          busy={logout.isPending || save.isPending}
        />
        <Typography
          component="h1"
          variant="h2"
          sx={{ fontSize: { xs: "2rem", sm: "2.5rem" }, mb: 1 }}
        >
          My demo profile
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          Describe a fictional adult, then set what they are looking for.
          Optional details can stay unanswered or private.
        </Typography>
        {!profile && (
          <Alert severity="info" sx={{ mb: 2 }}>
            Your profile is empty. Start with a display name; everything else is
            optional.
          </Alert>
        )}
        {notice && (
          <Alert severity={notice.severity} sx={{ mb: 2 }}>
            {notice.message}
          </Alert>
        )}
        {save.error && (
          <Alert
            severity="error"
            sx={{ mb: 2 }}
            action={
              save.error instanceof ApiError &&
              ["revision_conflict", "profile_exists"].includes(
                save.error.code,
              ) ? (
                <Button color="inherit" onClick={() => setAction("reload")}>
                  Reload latest
                </Button>
              ) : undefined
            }
          >
            {save.error.message}{" "}
            {save.error instanceof ApiError && save.error.status === 409
              ? "Your edits are still here."
              : ""}
          </Alert>
        )}
        {logout.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {logout.error.message}
          </Alert>
        )}
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            void form.handleSubmit(submit)(event);
          }}
        >
          <Box
            component="fieldset"
            disabled={save.isPending || logout.isPending || reloading}
            sx={{ border: 0, p: 0, m: 0, minWidth: 0 }}
          >
            <Box
              sx={{
                display: "grid",
                gridTemplateColumns: { xs: "1fr", md: "1fr 1fr" },
                gap: 3,
              }}
            >
              <AboutFields />
              <PartnerFields />
            </Box>
            <Paper variant="outlined" sx={{ p: 2, mt: 3 }}>
              <Stack
                direction={{ xs: "column", sm: "row" }}
                spacing={2}
                sx={{
                  justifyContent: "space-between",
                  alignItems: { sm: "center" },
                }}
              >
                <Typography variant="body2" color="text.secondary">
                  {dirty ? "Unsaved changes" : "No unsaved changes"} · Your
                  answers stay in this synthetic workspace.
                </Typography>
                <Button
                  variant="contained"
                  type="submit"
                  disabled={save.isPending || (!!profile && !dirty)}
                >
                  {save.isPending
                    ? "Saving…"
                    : profile
                      ? "Save profile"
                      : "Create my demo profile"}
                </Button>
              </Stack>
            </Paper>
          </Box>
        </Box>
        {profile && !dirty && (
          <Button component={RouterLink} to="/questionnaire" sx={{ mt: 2 }}>
            Continue to questionnaire →
          </Button>
        )}
        <Dialog
          open={action !== null}
          onClose={() => !logout.isPending && !reloading && setAction(null)}
          aria-labelledby="profile-action-title"
        >
          <DialogTitle id="profile-action-title">
            {action === "logout"
              ? "Discard changes and sign out?"
              : "Reload the latest profile?"}
          </DialogTitle>
          <DialogContent>Your unsaved changes will be discarded.</DialogContent>
          <DialogActions>
            <Button
              onClick={() => setAction(null)}
              disabled={logout.isPending || reloading}
            >
              Keep editing
            </Button>
            <Button
              onClick={() => void confirmAction()}
              disabled={logout.isPending || reloading}
            >
              {action === "logout" ? "Discard and sign out" : "Reload profile"}
            </Button>
          </DialogActions>
        </Dialog>
        <UnsavedNavigationDialog blocker={blocker} />
      </Container>
    </FormProvider>
  );
}
