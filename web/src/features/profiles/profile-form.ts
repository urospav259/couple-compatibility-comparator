import { z } from "zod";
import {
  genders,
  intents,
  type ProfileData,
  type ProfileInput,
} from "../../api/profiles/ProfileApi";

export const disclosureOptions = [
  { value: "unknown", label: "Not answered yet" },
  { value: "withheld", label: "Prefer not to say" },
];
export const preferenceOptions = [
  { value: "unknown", label: "Not answered yet" },
  { value: "any", label: "No preference" },
  { value: "selected", label: "Choose specific options" },
];
export const genderLabels = {
  woman: "Woman",
  man: "Man",
  non_binary: "Non-binary",
  self_described: "Self-described",
} satisfies Record<(typeof genders)[number], string>;
export const intentLabels = {
  long_term: "Long-term relationship",
  short_term: "Short-term relationship",
  friendship: "Friendship",
  exploring: "Still exploring",
} satisfies Record<(typeof intents)[number], string>;
const age = z.string();
function isAdultAge(value: string): boolean {
  return /^\d+$/.test(value) && Number(value) >= 18 && Number(value) <= 120;
}
export const profileFormSchema = z
  .object({
    display_name: z.string().trim().min(1, "Enter a display name.").max(80),
    age,
    age_withheld: z.boolean(),
    gender: z.enum(["unknown", "withheld", ...genders]),
    gender_description: z.string().trim().max(80),
    orientation: z.string().trim().max(80),
    orientation_withheld: z.boolean(),
    relationship_intent: z.enum(["unknown", "withheld", ...intents]),
    gender_mode: z.enum(["unknown", "any", "selected"]),
    genders: z.array(z.enum(genders)),
    age_mode: z.enum(["unknown", "any", "range"]),
    age_min: age,
    age_max: age,
    intent_mode: z.enum(["unknown", "any", "selected"]),
    intents: z.array(z.enum(intents)),
  })
  .superRefine((value, ctx) => {
    if (!value.age_withheld && value.age !== "" && !isAdultAge(value.age))
      ctx.addIssue({
        code: "custom",
        path: ["age"],
        message: "Enter a whole age between 18 and 120.",
      });
    if (value.age_mode === "range") {
      for (const key of ["age_min", "age_max"] as const) {
        if (!isAdultAge(value[key]))
          ctx.addIssue({
            code: "custom",
            path: [key],
            message: "Enter a whole age between 18 and 120.",
          });
      }
    }

    if (value.gender_mode === "selected" && value.genders.length === 0)
      ctx.addIssue({
        code: "custom",
        path: ["genders"],
        message: "Choose at least one option.",
      });
    if (value.intent_mode === "selected" && value.intents.length === 0)
      ctx.addIssue({
        code: "custom",
        path: ["intents"],
        message: "Choose at least one option.",
      });
    if (
      value.age_mode === "range" &&
      (!value.age_min ||
        !value.age_max ||
        Number(value.age_min) > Number(value.age_max))
    )
      ctx.addIssue({
        code: "custom",
        path: ["age_max"],
        message:
          "Enter a complete adult age range, with minimum not above maximum.",
      });
  });
export type ProfileFields = z.infer<typeof profileFormSchema>;
export function toForm(profile: ProfileData | null): ProfileFields {
  const withheld = profile?.withheld_fields ?? [];
  return {
    display_name: profile?.display_name ?? "",
    age: profile?.age?.toString() ?? "",
    age_withheld: withheld.includes("age"),
    gender: withheld.includes("gender")
      ? "withheld"
      : (profile?.gender ?? "unknown"),
    gender_description: profile?.gender_description ?? "",
    orientation: profile?.orientation ?? "",
    orientation_withheld: withheld.includes("orientation"),
    relationship_intent: withheld.includes("relationship_intent")
      ? "withheld"
      : (profile?.relationship_intent ?? "unknown"),
    gender_mode: profile?.preferences?.gender_mode ?? "unknown",
    genders: profile?.preferences?.genders ?? [],
    age_mode: profile?.preferences?.age_mode ?? "unknown",
    age_min: profile?.preferences?.age_min?.toString() ?? "",
    age_max: profile?.preferences?.age_max?.toString() ?? "",
    intent_mode: profile?.preferences?.intent_mode ?? "unknown",
    intents: profile?.preferences?.intents ?? [],
  };
}
export function toInput(value: ProfileFields): ProfileInput {
  const withheld: NonNullable<ProfileInput["withheld_fields"]> = [];
  if (value.age_withheld) withheld.push("age");
  if (value.gender === "withheld") withheld.push("gender");
  if (value.orientation_withheld) withheld.push("orientation");
  if (value.relationship_intent === "withheld")
    withheld.push("relationship_intent");
  return {
    display_name: value.display_name.trim(),
    age: value.age_withheld || !value.age ? null : Number(value.age),
    gender:
      value.gender === "unknown" || value.gender === "withheld"
        ? null
        : value.gender,
    gender_description:
      value.gender === "self_described"
        ? value.gender_description.trim() || null
        : null,
    orientation: value.orientation_withheld
      ? null
      : value.orientation.trim() || null,
    relationship_intent:
      value.relationship_intent === "unknown" ||
      value.relationship_intent === "withheld"
        ? null
        : value.relationship_intent,
    withheld_fields: withheld,
    preferences: {
      gender_mode: value.gender_mode,
      genders: value.gender_mode === "selected" ? value.genders : [],
      age_mode: value.age_mode,
      age_min: value.age_mode === "range" ? Number(value.age_min) : null,
      age_max: value.age_mode === "range" ? Number(value.age_max) : null,
      intent_mode: value.intent_mode,
      intents: value.intent_mode === "selected" ? value.intents : [],
    },
  };
}
