import {
  Checkbox,
  FormControlLabel,
  FormHelperText,
  Stack,
} from "@mui/material";
import type { Ref } from "react";
export function ChoiceGroup<Value extends string>({
  label,
  choices,
  selected,
  onChange,
  error,
  disabled,
  inputRef,
}: {
  label: string;
  choices: readonly { value: Value; label: string }[];
  selected: readonly Value[];
  onChange: (values: Value[]) => void;
  error?: string;
  disabled?: boolean;
  inputRef?: Ref<HTMLInputElement>;
}) {
  return (
    <Stack role="group" aria-label={label} aria-invalid={!!error}>
      {choices.map((choice, index) => (
        <FormControlLabel
          key={choice.value}
          label={choice.label}
          control={
            <Checkbox
              slotProps={{ input: { ref: index === 0 ? inputRef : undefined } }}
              disabled={disabled}
              checked={selected.includes(choice.value)}
              onChange={(_, checked) =>
                onChange(
                  checked
                    ? [...selected, choice.value]
                    : selected.filter((value) => value !== choice.value),
                )
              }
            />
          }
        />
      ))}
      {error && <FormHelperText error>{error}</FormHelperText>}
    </Stack>
  );
}
