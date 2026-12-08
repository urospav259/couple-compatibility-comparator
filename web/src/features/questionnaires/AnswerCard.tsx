import {
  Box,
  Checkbox,
  Chip,
  Divider,
  FormControlLabel,
  MenuItem,
  Paper,
  Stack,
  TextField,
  Typography,
} from "@mui/material";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import type { Question } from "../../api/questionnaires/QuestionnaireApi";
import { ChoiceGroup } from "../../components/ui/ChoiceGroup";
import type { QuestionnaireFields } from "./answer-form";

function TextAnswer({
  index,
  name,
  label,
  rows = 3,
}: {
  index: number;
  name: "self_text" | "partner_text" | "note";
  label: string;
  rows?: number;
}) {
  const { control } = useFormContext<QuestionnaireFields>();
  return (
    <Controller
      name={`answers.${index}.${name}`}
      control={control}
      render={({ field: { ref, ...field }, fieldState }) => (
        <TextField
          {...field}
          value={field.value ?? ""}
          inputRef={ref}
          label={label}
          multiline
          minRows={rows}
          error={!!fieldState.error}
          helperText={
            fieldState.error?.message ??
            "Up to 1,000 characters. Saved as context, without AI interpretation."
          }
          slotProps={{ htmlInput: { maxLength: 1000 } }}
        />
      )}
    />
  );
}
export function AnswerCard({
  question,
  index,
}: {
  question: Question;
  index: number;
}) {
  const { control, setValue, formState } =
    useFormContext<QuestionnaireFields>();
  const [state, mode, importance] = useWatch({
    control,
    name: [
      `answers.${index}.self_state`,
      `answers.${index}.partner_mode`,
      `answers.${index}.importance`,
    ],
  });
  const criterion = mode === "selected" || mode === "text";
  return (
    <Paper
      variant="outlined"
      role="group"
      aria-labelledby={`question-${question.key}`}
      sx={{ p: { xs: 2.5, sm: 3 }, mb: 3 }}
    >
      <Stack direction="row" spacing={1} sx={{ alignItems: "center", mb: 1 }}>
        <Typography variant="overline" color="text.secondary">
          {index + 1}
        </Typography>
        <Typography component="h3" variant="h6" id={`question-${question.key}`}>
          {question.title}
        </Typography>
        {question.kind === "text" && <Chip size="small" label="Text" />}
      </Stack>
      <Typography variant="body2" color="text.secondary" sx={{ mb: 3 }}>
        {question.help_text}
      </Typography>
      <Box
        sx={{
          display: "grid",
          gridTemplateColumns: { xs: "1fr", sm: "1fr 1fr" },
          gap: 3,
        }}
      >
        <Stack spacing={2}>
          <Typography sx={{ fontWeight: 650 }}>About you</Typography>
          {question.kind === "choice" ? (
            <Controller
              name={`answers.${index}.self_choice`}
              control={control}
              render={({ field, fieldState }) => (
                <TextField
                  select
                  label="Your answer"
                  value={
                    state === "skipped"
                      ? "__skipped"
                      : state === "unanswered"
                        ? "__unanswered"
                        : (field.value ?? "__unanswered")
                  }
                  disabled={field.disabled}
                  inputRef={field.ref}
                  onChange={(event) => {
                    const value = event.target.value;
                    setValue(
                      `answers.${index}.self_state`,
                      value === "__skipped"
                        ? "skipped"
                        : value === "__unanswered"
                          ? "unanswered"
                          : "answered",
                      { shouldDirty: true },
                    );
                    field.onChange(value.startsWith("__") ? null : value);
                  }}
                  error={!!fieldState.error}
                  helperText={fieldState.error?.message}
                >
                  <MenuItem value="__unanswered">Not answered yet</MenuItem>
                  <MenuItem value="__skipped">Skip my answer</MenuItem>
                  {question.options?.map((option) => (
                    <MenuItem key={option.key} value={option.key}>
                      {option.label}
                    </MenuItem>
                  ))}
                </TextField>
              )}
            />
          ) : (
            <>
              <Controller
                name={`answers.${index}.self_state`}
                control={control}
                render={({ field: { ref, ...field } }) => (
                  <TextField
                    {...field}
                    inputRef={ref}
                    select
                    label="Your response status"
                    onChange={(event) => {
                      field.onChange(event);
                      if (event.target.value !== "answered")
                        setValue(`answers.${index}.self_text`, null, {
                          shouldDirty: true,
                        });
                    }}
                  >
                    <MenuItem value="unanswered">Not answered yet</MenuItem>
                    <MenuItem value="answered">Write an answer</MenuItem>
                    <MenuItem value="skipped">Skip my answer</MenuItem>
                  </TextField>
                )}
              />
              {state === "answered" && (
                <TextAnswer
                  index={index}
                  name="self_text"
                  label="Your response"
                />
              )}
            </>
          )}
        </Stack>
        <Stack spacing={2}>
          <Typography sx={{ fontWeight: 650 }}>
            What you accept in a partner
          </Typography>
          <Controller
            name={`answers.${index}.partner_mode`}
            control={control}
            render={({ field: { ref, ...field } }) => (
              <TextField
                {...field}
                inputRef={ref}
                select
                label="Partner preference"
                onChange={(event) => {
                  const value = event.target.value;
                  field.onChange(event);
                  if (value !== "selected")
                    setValue(`answers.${index}.partner_choices`, [], {
                      shouldDirty: true,
                    });
                  if (value !== "text")
                    setValue(`answers.${index}.partner_text`, null, {
                      shouldDirty: true,
                    });
                  setValue(
                    `answers.${index}.importance`,
                    value === "selected" || value === "text" ? 2 : 0,
                    { shouldDirty: true },
                  );
                  setValue(`answers.${index}.dealbreaker`, false, {
                    shouldDirty: true,
                  });
                }}
              >
                <MenuItem value="unanswered">Not answered yet</MenuItem>
                <MenuItem value="any">No preference</MenuItem>
                <MenuItem
                  value={question.kind === "choice" ? "selected" : "text"}
                >
                  {question.kind === "choice"
                    ? "Choose acceptable answers"
                    : "Write an expectation"}
                </MenuItem>
                <MenuItem value="skipped">Skip this preference</MenuItem>
              </TextField>
            )}
          />
          {mode === "selected" && (
            <Controller
              name={`answers.${index}.partner_choices`}
              control={control}
              render={({ field, fieldState }) => (
                <ChoiceGroup
                  label={`Acceptable answers for ${question.title}`}
                  choices={(question.options ?? []).map((o) => ({
                    value: o.key,
                    label: o.label,
                  }))}
                  selected={field.value}
                  onChange={field.onChange}
                  disabled={field.disabled}
                  inputRef={field.ref}
                  error={fieldState.error?.message}
                />
              )}
            />
          )}
          {mode === "text" && (
            <TextAnswer
              index={index}
              name="partner_text"
              label="Your partner expectation"
            />
          )}
          {criterion && (
            <>
              <Controller
                name={`answers.${index}.importance`}
                control={control}
                render={({ field: { ref, ...field }, fieldState }) => (
                  <TextField
                    {...field}
                    inputRef={ref}
                    select
                    label="Importance"
                    onChange={(event) => {
                      const value = Number(event.target.value);
                      field.onChange(value);
                      if (value === 0)
                        setValue(`answers.${index}.dealbreaker`, false, {
                          shouldDirty: true,
                        });
                    }}
                    error={!!fieldState.error}
                    helperText={
                      fieldState.error?.message ??
                      "Zero records a preference without giving it weight."
                    }
                  >
                    <MenuItem value={0}>Not important (0)</MenuItem>
                    <MenuItem value={1}>Slightly important (1)</MenuItem>
                    <MenuItem value={2}>Important (2)</MenuItem>
                    <MenuItem value={3}>Very important (3)</MenuItem>
                  </TextField>
                )}
              />
              {question.kind === "choice" ? (
                <Controller
                  name={`answers.${index}.dealbreaker`}
                  control={control}
                  render={({ field, fieldState }) => (
                    <Box>
                      <FormControlLabel
                        label="This difference is a dealbreaker"
                        control={
                          <Checkbox
                            disabled={formState.disabled || importance === 0}
                            checked={field.value}
                            onChange={field.onChange}
                            slotProps={{ input: { ref: field.ref } }}
                          />
                        }
                      />
                      {fieldState.error && (
                        <Typography color="error" variant="caption">
                          {fieldState.error.message}
                        </Typography>
                      )}
                    </Box>
                  )}
                />
              ) : (
                <Typography variant="caption" color="text.secondary">
                  Text is context only. It cannot be an automatic dealbreaker.
                </Typography>
              )}
            </>
          )}
        </Stack>
      </Box>
      <Divider sx={{ my: 2.5 }} />
      <TextAnswer
        index={index}
        name="note"
        label="Additional context (optional)"
        rows={2}
      />
    </Paper>
  );
}
