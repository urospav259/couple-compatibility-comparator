import { MenuItem, TextField, type TextFieldProps } from "@mui/material";
import { Controller, useFormContext } from "react-hook-form";
import type { ProfileFields } from "./profile-form";

interface SelectProps {
  name:
    | "gender"
    | "relationship_intent"
    | "gender_mode"
    | "age_mode"
    | "intent_mode";
  label: string;
  options: readonly { value: string; label: string }[];
}
export function ProfileSelect({ name, label, options }: SelectProps) {
  const { control } = useFormContext<ProfileFields>();
  return (
    <Controller
      name={name}
      control={control}
      render={({ field: { ref, ...field }, fieldState }) => (
        <TextField
          {...field}
          inputRef={ref}
          select
          label={label}
          error={!!fieldState.error}
          helperText={fieldState.error?.message}
        >
          {options.map((option) => (
            <MenuItem key={option.value} value={option.value}>
              {option.label}
            </MenuItem>
          ))}
        </TextField>
      )}
    />
  );
}

type TextName =
  | "display_name"
  | "age"
  | "gender_description"
  | "orientation"
  | "age_min"
  | "age_max";
export function ProfileTextField({
  name,
  ...props
}: { name: TextName } & Pick<
  TextFieldProps,
  "label" | "disabled" | "helperText" | "slotProps"
>) {
  const {
    register,
    formState: { errors },
  } = useFormContext<ProfileFields>();
  const { ref, ...field } = register(name);
  return (
    <TextField
      {...props}
      {...field}
      disabled={props.disabled || field.disabled}
      inputRef={ref}
      error={!!errors[name]}
      helperText={errors[name]?.message ?? props.helperText}
    />
  );
}
