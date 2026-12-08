import {
  Checkbox,
  FormControlLabel,
  Paper,
  Stack,
  Typography,
} from "@mui/material";
import { Controller, useFormContext, useWatch } from "react-hook-form";
import { genders, intents } from "../../api/profiles/ProfileApi";
import { genderLabels, intentLabels, type ProfileFields } from "./profile-form";
import { ProfileSelect, ProfileTextField } from "./ProfileControls";
import { disclosureOptions } from "./profile-form";

export function AboutFields() {
  const { control, formState } = useFormContext<ProfileFields>();
  const [ageWithheld, orientationWithheld, gender] = useWatch({
    control,
    name: ["age_withheld", "orientation_withheld", "gender"],
  });
  return (
    <Paper variant="outlined" sx={{ p: 3 }}>
      <Stack spacing={2.5}>
        <Typography component="h2" variant="h6">
          About this person
        </Typography>
        <ProfileTextField
          label="Display name"
          name="display_name"
          slotProps={{ htmlInput: { maxLength: 80 } }}
        />
        <ProfileTextField
          label="Age"
          name="age"
          disabled={ageWithheld || formState.disabled}
          helperText={"Adults only (18–120). Leave blank if unanswered."}
          slotProps={{ htmlInput: { inputMode: "numeric" } }}
        />
        <Controller
          name="age_withheld"
          control={control}
          render={({ field }) => (
            <FormControlLabel
              control={
                <Checkbox
                  disabled={field.disabled}
                  checked={field.value}
                  onChange={field.onChange}
                />
              }
              label="Prefer not to share age"
            />
          )}
        />
        <ProfileSelect
          name="gender"
          label="Gender"
          options={[
            ...disclosureOptions,
            ...genders.map((value) => ({ value, label: genderLabels[value] })),
          ]}
        />
        {gender === "self_described" && (
          <ProfileTextField
            label="Gender description (optional)"
            name="gender_description"
          />
        )}
        <ProfileTextField
          label="Orientation (optional, self-described)"
          name="orientation"
          disabled={orientationWithheld || formState.disabled}
          helperText={
            "Never inferred from comments or used as a substitute for partner preferences."
          }
        />
        <Controller
          name="orientation_withheld"
          control={control}
          render={({ field }) => (
            <FormControlLabel
              control={
                <Checkbox
                  disabled={field.disabled}
                  checked={field.value}
                  onChange={field.onChange}
                />
              }
              label="Prefer not to share orientation"
            />
          )}
        />
        <ProfileSelect
          name="relationship_intent"
          label="Relationship intention"
          options={[
            ...disclosureOptions,
            ...intents.map((value) => ({ value, label: intentLabels[value] })),
          ]}
        />
      </Stack>
    </Paper>
  );
}
