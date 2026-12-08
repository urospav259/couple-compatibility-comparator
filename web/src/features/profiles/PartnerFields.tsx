import { ChoiceGroup } from "../../components/ui/ChoiceGroup";
import { preferenceOptions } from "./profile-form";
import { Paper, Stack, Typography } from "@mui/material";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { genders, intents } from "../../api/profiles/ProfileApi";
import { genderLabels, intentLabels, type ProfileFields } from "./profile-form";
import { ProfileSelect, ProfileTextField } from "./ProfileControls";

export function PartnerFields() {
  const { control } = useFormContext<ProfileFields>();
  const [genderMode, ageMode, intentMode] = useWatch({
    control,
    name: ["gender_mode", "age_mode", "intent_mode"],
  });
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Typography component="h2" variant="h6">
          Looking for
        </Typography>
        <Typography variant="body2" color="text.secondary">
          These are expectations of a partner, separate from the person's own
          characteristics.
        </Typography>
        <ProfileSelect
          name="gender_mode"
          label="Partner gender preference"
          options={preferenceOptions}
        />
        {genderMode === "selected" && (
          <Controller
            name="genders"
            control={control}
            render={({ field, fieldState }) => (
              <ChoiceGroup
                label="Partner genders"
                choices={genders.map((value) => ({
                  value,
                  label: genderLabels[value],
                }))}
                inputRef={field.ref}
                selected={field.value}
                onChange={field.onChange}
                disabled={field.disabled}
                error={fieldState.error?.message}
              />
            )}
          />
        )}
        <ProfileSelect
          name="age_mode"
          label="Partner age preference"
          options={[
            { value: "unknown", label: "Not answered yet" },
            { value: "any", label: "No preference (adults only)" },
            { value: "range", label: "Choose an age range" },
          ]}
        />
        {ageMode === "range" && (
          <Stack direction="row" spacing={2}>
            <ProfileTextField
              label="Minimum age"
              name="age_min"
              slotProps={{ htmlInput: { inputMode: "numeric" } }}
            />
            <ProfileTextField
              label="Maximum age"
              name="age_max"
              slotProps={{ htmlInput: { inputMode: "numeric" } }}
            />
          </Stack>
        )}
        <ProfileSelect
          name="intent_mode"
          label="Partner relationship intention"
          options={preferenceOptions}
        />
        {intentMode === "selected" && (
          <Controller
            name="intents"
            control={control}
            render={({ field, fieldState }) => (
              <ChoiceGroup
                label="Partner intentions"
                choices={intents.map((value) => ({
                  value,
                  label: intentLabels[value],
                }))}
                inputRef={field.ref}
                selected={field.value}
                onChange={field.onChange}
                disabled={field.disabled}
                error={fieldState.error?.message}
              />
            )}
          />
        )}
      </Stack>
    </Paper>
  );
}
