import { zodResolver } from "@hookform/resolvers/zod";
import {
  Alert,
  Box,
  Button,
  Dialog,
  DialogActions,
  DialogContent,
  DialogTitle,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import { Controller, useForm, useWatch } from "react-hook-form";
import { Link } from "react-router-dom";
import { useQueryClient } from "@tanstack/react-query";
import { ApiError } from "../../api/client/ApiError";
import type { User } from "../../api/identity/IdentityApi";
import { isCurrentAccount } from "../../api/identity/session-cache";
import { useSessionMutations } from "../../api/identity/identity.queries";
import type { SourceData } from "../../api/sources/SourceApi";
import {
  useDeleteSource,
  useExamples,
  useSaveSource,
} from "../../api/sources/source.queries";
import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { UnsavedNavigationDialog } from "../../components/ui/UnsavedNavigationDialog";
import { useUnsavedChanges } from "../../hooks/useUnsavedChanges";
import {
  contentInput,
  sourceForm,
  sourceFormSchema,
  type SourceFields,
} from "./source-form";
import { SourceHistory } from "./SourceHistory";

export function SourceEditor({
  user,
  profile,
  source,
  onCreated,
  onDeleted,
  onReload,
}: {
  user: User;
  profile: string;
  source: SourceData | null;
  onCreated: (id: string) => void;
  onDeleted: () => void;
  onReload: () => Promise<SourceData>;
}) {
  const save = useSaveSource(user.id, profile),
    remove = useDeleteSource(user.id, profile);
  const { logout } = useSessionMutations();
  const examples = useExamples(user.id);
  const client = useQueryClient();
  const [action, setAction] = useState<"reload" | "delete" | "logout" | null>(
    null,
  );
  const [notice, setNotice] = useState<string | null>(null);
  const [reloading, setReloading] = useState(false);
  const form = useForm<SourceFields>({
    resolver: zodResolver(sourceFormSchema),
    defaultValues: sourceForm(source),
    disabled:
      save.isPending ||
      (!source && save.isSuccess) ||
      remove.isPending ||
      logout.isPending ||
      reloading,
  });
  const baseline = useRef(
    source ? { id: source.id, revision: source.revision } : null,
  );
  const dirty = form.formState.isDirty;
  const blocker = useUnsavedChanges(
    dirty && !logout.isSuccess && !remove.isSuccess,
  );
  const kind = useWatch({ control: form.control, name: "kind" });
  const mounted = useRef(true),
    navigated = useRef(false);
  useEffect(() => {
    mounted.current = true;
    return () => {
      mounted.current = false;
    };
  }, []);
  useEffect(() => {
    if (!dirty) {
      baseline.current = source
        ? { id: source.id, revision: source.revision }
        : null;
      form.reset(sourceForm(source));
    }
  }, [source, dirty, form]);
  useEffect(() => {
    if (!isCurrentAccount(client, user.id)) return;
    if (remove.isSuccess) onDeleted();
    else if (
      !source &&
      save.isSuccess &&
      save.data &&
      !dirty &&
      !navigated.current
    ) {
      navigated.current = true;
      onCreated(save.data.id);
    }
  }, [
    remove.isSuccess,
    save.isSuccess,
    save.data,
    dirty,
    source,
    client,
    user.id,
    onCreated,
    onDeleted,
  ]);
  async function submit(data: SourceFields) {
    setNotice(null);
    try {
      const current = baseline.current;
      const result = await save.mutateAsync(
        current
          ? {
              id: current.id,
              data: {
                ...contentInput(data),
                expected_revision: current.revision,
              },
            }
          : {
              id: null,
              data: {
                ...contentInput(data),
                kind: data.kind,
                profile_id: profile,
                example_id: data.example_id,
              },
            },
      );
      if (!mounted.current || !isCurrentAccount(client, user.id)) return;
      baseline.current = { id: result.id, revision: result.revision };
      form.reset(sourceForm(result));
      setNotice("Source saved. It remains unverified context.");
    } catch (error: unknown) {
      if (!mounted.current || !isCurrentAccount(client, user.id)) return;
      const fields = ["title", "body", "survey_question"] as const;
      if (error instanceof ApiError) {
        let first: (typeof fields)[number] | undefined;
        for (const field of fields)
          if (error.fields.some((item) => item.path.at(-1) === field)) {
            form.setError(field, { message: "Review this field." });
            first ??= field;
          }
        if (first) form.setFocus(first);
      }
      setNotice(
        error instanceof Error ? error.message : "Could not save this source.",
      );
    }
  }
  async function confirm() {
    if (action === "logout") logout.mutate();
    else if (action === "delete" && baseline.current)
      remove.mutate(baseline.current);
    else if (action === "reload") {
      setReloading(true);
      try {
        const latest = await onReload();
        if (mounted.current && isCurrentAccount(client, user.id)) {
          baseline.current = { id: latest.id, revision: latest.revision };
          form.reset(sourceForm(latest));
          setNotice(null);
        }
      } catch (error: unknown) {
        if (mounted.current)
          setNotice(
            error instanceof Error
              ? error.message
              : "Could not reload this source.",
          );
      } finally {
        if (mounted.current) setReloading(false);
      }
    }
    setAction(null);
  }
  return (
    <>
      <WorkspaceHeader
        user={user}
        busy={save.isPending || remove.isPending || logout.isPending}
        onLogout={() => (dirty ? setAction("logout") : logout.mutate())}
      />
      <Stack spacing={3}>
        <Button component={Link} to="/sources" sx={{ alignSelf: "flex-start" }}>
          ← Saved sources
        </Button>
        <Typography
          component="h1"
          variant="h3"
          sx={{ fontSize: { xs: "2rem", sm: "2.5rem" } }}
        >
          {source ? "Edit source" : "Add fictional context"}
        </Typography>
        <Alert severity="info">
          Use fictional adults and simulated content only. Sources do not change
          your profile or comparison scores. No AI analysis is connected yet.
        </Alert>
        {notice && (
          <Alert severity={save.isError ? "error" : "success"}>{notice}</Alert>
        )}
        {remove.isError && (
          <Alert severity="error">{remove.error.message}</Alert>
        )}
        {logout.isError && (
          <Alert severity="error">{logout.error.message}</Alert>
        )}
        {!source && (
          <TextField
            select
            label="Start with an example"
            value=""
            disabled={dirty || save.isPending}
            helperText={
              dirty
                ? "Start a new source to use another example."
                : "Optional synthetic examples; you can edit them before saving."
            }
            onChange={(event) => {
              const example = examples.data?.find(
                (item) => item.id === event.target.value,
              );
              if (example)
                form.reset(sourceForm(example), { keepDefaultValues: true });
            }}
          >
            <MenuItem value="">Write my own fictional text</MenuItem>
            {examples.data?.map((example) => (
              <MenuItem key={example.id} value={example.id}>
                {example.title}
              </MenuItem>
            ))}
          </TextField>
        )}
        {examples.isError && !source && (
          <Alert severity="info">
            Examples are unavailable. You can still write your own text.
          </Alert>
        )}
        <Paper variant="outlined" sx={{ p: { xs: 2.5, sm: 3 } }}>
          <Box
            component="form"
            noValidate
            onSubmit={(event) => {
              void form.handleSubmit(submit)(event);
            }}
          >
            <Stack spacing={3}>
              <Controller
                name="kind"
                control={form.control}
                render={({ field: { ref, ...field } }) => (
                  <TextField
                    {...field}
                    inputRef={ref}
                    select
                    label="Source kind"
                    disabled={!!source || field.disabled}
                    onChange={(event) => {
                      field.onChange(event);
                      form.setValue("survey_question", "", {
                        shouldDirty: true,
                      });
                      form.setValue("example_id", null, { shouldDirty: true });
                    }}
                  >
                    <MenuItem value="simulated_comment">
                      Simulated comment
                    </MenuItem>
                    <MenuItem value="survey">Survey response</MenuItem>
                  </TextField>
                )}
              />
              {(
                [
                  "title",
                  ...(kind === "survey" ? ["survey_question" as const] : []),
                  "body",
                ] as const
              ).map((name) => (
                <Controller
                  key={name}
                  name={name}
                  control={form.control}
                  render={({ field: { ref, ...field }, fieldState }) => (
                    <TextField
                      {...field}
                      inputRef={ref}
                      label={
                        name === "title"
                          ? "Source title"
                          : name === "survey_question"
                            ? "Survey question"
                            : "Fictional text"
                      }
                      multiline={name !== "title"}
                      minRows={name === "body" ? 6 : undefined}
                      error={!!fieldState.error}
                      helperText={
                        fieldState.error?.message ??
                        (name === "body"
                          ? "Up to 5,000 characters. Your original text and line breaks are preserved."
                          : undefined)
                      }
                      slotProps={{
                        htmlInput: {
                          maxLength:
                            name === "title"
                              ? 120
                              : name === "body"
                                ? 5000
                                : 300,
                        },
                      }}
                    />
                  )}
                />
              ))}
              <Typography variant="caption" color="text.secondary">
                {dirty
                  ? "Unsaved changes"
                  : source
                    ? `Saved revision ${source.revision} · ${source.provenance.method.replaceAll("_", " ")}`
                    : "No source saved yet"}
              </Typography>
              <Stack direction={{ xs: "column", sm: "row" }} spacing={1}>
                <Button
                  type="submit"
                  variant="contained"
                  disabled={
                    !dirty || save.isPending || remove.isPending || reloading
                  }
                >
                  {save.isPending ? "Saving…" : "Save source"}
                </Button>
                {source && (
                  <>
                    <Button
                      disabled={save.isPending || remove.isPending || reloading}
                      onClick={() => setAction("reload")}
                    >
                      Reload saved source
                    </Button>
                    <Button
                      color="error"
                      disabled={save.isPending || remove.isPending}
                      onClick={() => setAction("delete")}
                    >
                      Delete source
                    </Button>
                  </>
                )}
              </Stack>
            </Stack>
          </Box>
        </Paper>
        {source && <SourceHistory user={user.id} id={source.id} />}
        <Button component={Link} to="/compare" sx={{ alignSelf: "flex-start" }}>
          Compare saved answers
        </Button>
      </Stack>
      <UnsavedNavigationDialog blocker={blocker} />
      <Dialog
        open={action !== null}
        onClose={() =>
          !reloading &&
          !remove.isPending &&
          !logout.isPending &&
          setAction(null)
        }
        aria-labelledby="source-action-title"
      >
        <DialogTitle id="source-action-title">
          {action === "delete"
            ? "Delete this source and all revisions?"
            : action === "logout"
              ? "Discard changes and sign out?"
              : "Reload the saved source?"}
        </DialogTitle>
        <DialogContent>
          {action === "delete"
            ? "The original text and all saved revisions will be permanently deleted. Unsaved edits will also be discarded."
            : "Unsaved edits will be discarded."}
        </DialogContent>
        <DialogActions>
          <Button
            disabled={reloading || remove.isPending || logout.isPending}
            onClick={() => setAction(null)}
          >
            Keep editing
          </Button>
          <Button
            disabled={reloading || remove.isPending || logout.isPending}
            onClick={() => void confirm()}
          >
            {action === "delete"
              ? "Delete all source revisions"
              : action === "logout"
                ? "Discard and sign out"
                : "Reload source"}
          </Button>
        </DialogActions>
      </Dialog>
    </>
  );
}
