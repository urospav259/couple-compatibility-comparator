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
  LinearProgress,
  Paper,
  Stack,
  Tab,
  Tabs,
  Typography,
} from "@mui/material";
import { useEffect, useRef, useState } from "react";
import {
  FormProvider,
  useForm,
  useWatch,
  type FieldErrors,
  type FieldPath,
} from "react-hook-form";
import { Link, useSearchParams } from "react-router-dom";
import { ApiError } from "../../api/client/ApiError";
import type { User } from "../../api/identity/IdentityApi";
import { useSessionMutations } from "../../api/identity/identity.queries";
import type {
  AnswersData,
  QuestionnaireData,
} from "../../api/questionnaires/QuestionnaireApi";
import { useSaveAnswers } from "../../api/questionnaires/questionnaire.queries";
import { WorkspaceHeader } from "../../app/WorkspaceHeader";
import { useUnsavedChanges } from "../../hooks/useUnsavedChanges";
import { UnsavedNavigationDialog } from "../../components/ui/UnsavedNavigationDialog";
import { AnswerCard } from "./AnswerCard";
import { AnswerHistory } from "./AnswerHistory";
import { VersionChooser } from "./VersionChooser";
import {
  localProgress,
  questionnaireSchema,
  toAnswers,
  toForm,
  type AnswerFieldName,
  type QuestionnaireFields,
} from "./answer-form";

const editableFields: AnswerFieldName[] = [
  "self_state",
  "self_choice",
  "self_text",
  "partner_mode",
  "partner_choices",
  "partner_text",
  "importance",
  "dealbreaker",
  "note",
];
interface Props {
  user: User;
  catalogue: QuestionnaireData;
  saved: AnswersData;
  historical: boolean;
  onReload: () => Promise<AnswersData>;
}
export function QuestionnaireEditor({
  user,
  catalogue,
  saved,
  historical,
  onReload,
}: Props) {
  const definition = catalogue.definition;
  const save = useSaveAnswers(user.id, saved.profile_id, definition.version);
  const { logout } = useSessionMutations();
  const [reloading, setReloading] = useState(false);
  const form = useForm<QuestionnaireFields>({
    resolver: zodResolver(questionnaireSchema(definition)),
    defaultValues: toForm(definition, saved),
    disabled: historical || save.isPending || logout.isPending || reloading,
  });
  const baseline = useRef(saved.revision);
  const [params] = useSearchParams();
  const destinationQuestion = params.get("question");
  const [section, setSection] = useState(() => {
    const question = definition.questions.find(
      (q) => q.key === destinationQuestion,
    );
    return Math.max(
      0,
      definition.sections.findIndex((s) => s.key === question?.category),
    );
  });
  useEffect(() => {
    if (!destinationQuestion) return;
    const frame = window.requestAnimationFrame(() =>
      document
        .getElementById(`question-${destinationQuestion}`)
        ?.scrollIntoView({ block: "center" }),
    );
    return () => window.cancelAnimationFrame(frame);
  }, [destinationQuestion]);
  const [notice, setNotice] = useState<{
    severity: "success" | "error";
    message: string;
  } | null>(null);
  const [action, setAction] = useState<"reload" | "logout" | null>(null);
  const [focus, setFocus] = useState<{
    path: FieldPath<QuestionnaireFields>;
  } | null>(null);
  const dirty = !historical && form.formState.isDirty;
  const blocker = useUnsavedChanges(dirty && !logout.isSuccess);
  const values = useWatch({ control: form.control, name: "answers" });
  const progress = localProgress(values, definition.questions);
  useEffect(() => {
    if (!dirty) {
      baseline.current = saved.revision;
      form.reset(toForm(definition, saved));
    }
  }, [saved, definition, dirty, form]);
  useEffect(() => {
    if (focus && !save.isPending) {
      const frame = window.requestAnimationFrame(() =>
        form.setFocus(focus.path),
      );
      return () => window.cancelAnimationFrame(frame);
    }
  }, [focus, section, save.isPending, form]);
  function focusQuestion(index: number, field: AnswerFieldName) {
    const category = definition.questions[index]?.category;
    const target = definition.sections.findIndex(
      (item) => item.key === category,
    );
    if (target >= 0) setSection(target);
    setFocus({ path: `answers.${index}.${field}` });
  }
  function invalid(errors: FieldErrors<QuestionnaireFields>) {
    const index = definition.questions.findIndex(
      (_, i) => !!errors.answers?.[i],
    );
    if (index >= 0) {
      const error = errors.answers?.[index];
      const field = editableFields.find((name) => error?.[name]);
      if (field) focusQuestion(index, field);
    }
  }
  async function submit(data: QuestionnaireFields) {
    setFocus(null);
    setNotice(null);
    try {
      const latest = await save.mutateAsync({
        expected_revision: baseline.current,
        answers: toAnswers(data, definition),
      });
      baseline.current = latest.revision;
      form.reset(toForm(definition, latest));
      setNotice({ severity: "success", message: "Progress saved." });
    } catch (error: unknown) {
      if (error instanceof ApiError) {
        const path = error.fields[0]?.path;
        const index = path?.[2],
          field = path?.[3];
        if (
          typeof index === "number" &&
          index >= 0 &&
          index < definition.questions.length &&
          editableFields.some((name) => name === field)
        ) {
          const name = field as AnswerFieldName;
          form.setError(`answers.${index}.${name}`, {
            type: "server",
            message: "Review this answer.",
          });
          focusQuestion(index, name);
        }
      }
    }
  }
  async function confirmAction() {
    if (action === "logout") {
      try {
        await logout.mutateAsync();
      } catch {
        /* The mutation error is rendered below. */
      }
    } else if (action === "reload") {
      setReloading(true);
      try {
        const latest = await onReload();
        baseline.current = latest.revision;
        form.reset(toForm(definition, latest));
        save.reset();
        setNotice(null);
      } catch (error: unknown) {
        setNotice({
          severity: "error",
          message:
            error instanceof Error
              ? error.message
              : "Could not reload answers.",
        });
      } finally {
        setReloading(false);
      }
    }
    setAction(null);
  }
  const category = definition.sections[section];
  return (
    <FormProvider {...form}>
      <Container maxWidth="md" sx={{ py: { xs: 3, sm: 5 } }}>
        <WorkspaceHeader
          user={user}
          onLogout={() => (dirty ? setAction("logout") : void logout.mutate())}
          busy={save.isPending || logout.isPending}
        />
        <Typography
          component="h1"
          variant="h2"
          sx={{ fontSize: { xs: "2rem", sm: "2.5rem" }, mb: 1 }}
        >
          Your questionnaire
        </Typography>
        <Typography color="text.secondary" sx={{ mb: 3 }}>
          {definition.introduction}
        </Typography>
        <VersionChooser userId={user.id} catalogue={catalogue} />
        {!catalogue.is_current && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              <Button component={Link} to="/questionnaire">
                Open current version
              </Button>
            }
          >
            This is not the current questionnaire version. Its answers are kept
            separately.
          </Alert>
        )}
        {historical && (
          <Alert
            severity="info"
            sx={{ mb: 2 }}
            action={
              <Button
                component={Link}
                to={`/questionnaire?version=${definition.version}`}
              >
                Back to latest answers
              </Button>
            }
          >
            Saved revision {saved.revision} · Read-only snapshot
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
              save.error.code === "revision_conflict" ? (
                <Button onClick={() => setAction("reload")}>
                  Reload latest
                </Button>
              ) : undefined
            }
          >
            {save.error.message} Your draft has been kept.
          </Alert>
        )}
        {logout.error && (
          <Alert severity="error" sx={{ mb: 2 }}>
            {logout.error.message}
          </Alert>
        )}
        <Paper variant="outlined" sx={{ p: 2.5, mb: 3 }}>
          <Typography sx={{ mb: 1 }}>
            Your answers: {progress.answered} of {definition.questions.length} ·
            Skipped: {progress.skipped}
          </Typography>
          <LinearProgress
            variant="determinate"
            value={(100 * progress.answered) / definition.questions.length}
            aria-label="Your answer progress"
          />
          <Typography variant="body2" color="text.secondary" sx={{ mt: 1 }}>
            Partner preferences answered: {progress.partner} of{" "}
            {definition.questions.length}. Completion is not a compatibility
            score.
          </Typography>
        </Paper>
        <Tabs
          value={section}
          onChange={(_, value: number) => setSection(value)}
          variant="scrollable"
          scrollButtons="auto"
          allowScrollButtonsMobile
          aria-label="Questionnaire sections"
          sx={{ mb: 2 }}
        >
          {definition.sections.map((item, index) => (
            <Tab
              key={item.key}
              label={item.title}
              id={`section-tab-${index}`}
              aria-controls={`section-panel-${index}`}
            />
          ))}
        </Tabs>
        <Box
          component="form"
          noValidate
          onSubmit={(event) => {
            void form.handleSubmit(submit, invalid)(event);
          }}
        >
          {!!Object.keys(form.formState.errors).length && (
            <Alert severity="error" sx={{ mb: 2 }}>
              Review the highlighted answers before saving.
            </Alert>
          )}
          <Box
            role="tabpanel"
            id={`section-panel-${section}`}
            aria-labelledby={`section-tab-${section}`}
          >
            <Typography component="h2" variant="h5" sx={{ mb: 1 }}>
              {category.title}
            </Typography>
            <Typography color="text.secondary" sx={{ mb: 3 }}>
              {category.description}
            </Typography>
            {definition.questions.map((q, index) =>
              q.category === category.key ? (
                <AnswerCard key={q.key} question={q} index={index} />
              ) : null,
            )}
          </Box>
          <Paper
            variant="outlined"
            sx={{ p: 2, position: "sticky", bottom: 8, zIndex: 1 }}
          >
            <Stack
              direction={{ xs: "column", sm: "row" }}
              spacing={1.5}
              sx={{
                justifyContent: "space-between",
                alignItems: { sm: "center" },
              }}
            >
              <Typography variant="body2" color="text.secondary">
                {historical
                  ? `Saved revision ${saved.revision}`
                  : dirty
                    ? "Unsaved progress"
                    : saved.revision
                      ? `Saved revision ${saved.revision}`
                      : "No saved answers yet"}
              </Typography>
              <Stack direction="row" spacing={1}>
                <Button
                  disabled={section === 0}
                  onClick={() => setSection((s) => s - 1)}
                >
                  Previous
                </Button>
                <Button
                  disabled={section === definition.sections.length - 1}
                  onClick={() => setSection((s) => s + 1)}
                >
                  Next section
                </Button>
                {!historical && (
                  <Button
                    variant="contained"
                    type="submit"
                    disabled={!dirty || save.isPending || reloading}
                  >
                    {save.isPending ? "Saving…" : "Save progress"}
                  </Button>
                )}
              </Stack>
            </Stack>
          </Paper>
        </Box>
        {!historical && (
          <Button component={Link} to="/compare" sx={{ mt: 3 }}>
            Continue to comparison
          </Button>
        )}
        <AnswerHistory
          userId={user.id}
          profileId={saved.profile_id}
          version={definition.version}
        />
        <Dialog
          open={action !== null}
          onClose={() => !logout.isPending && !reloading && setAction(null)}
          aria-labelledby="questionnaire-action-title"
        >
          <DialogTitle id="questionnaire-action-title">
            {action === "logout"
              ? "Discard changes and sign out?"
              : "Reload the latest answers?"}
          </DialogTitle>
          <DialogContent>Your unsaved answers will be discarded.</DialogContent>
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
              {action === "logout" ? "Discard and sign out" : "Reload answers"}
            </Button>
          </DialogActions>
        </Dialog>
        <UnsavedNavigationDialog blocker={blocker} />
      </Container>
    </FormProvider>
  );
}
