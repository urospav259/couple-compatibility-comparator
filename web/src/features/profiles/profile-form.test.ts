import { describe, expect, it } from "vitest";
import { profileFormSchema, toForm, toInput } from "./profile-form";

describe("profile input semantics", () => {
  it("keeps unanswered, withheld and no-preference states distinct", () => {
    const fields = toForm(null);
    const unknown = toInput(fields);
    expect(unknown.age).toBeNull();
    expect(unknown.withheld_fields).toEqual([]);
    expect(unknown.preferences?.age_mode).toBe("unknown");
    fields.age_withheld = true;
    fields.age_mode = "any";
    const withheld = toInput(fields);
    expect(withheld.withheld_fields).toEqual(["age"]);
    expect(withheld.preferences?.age_mode).toBe("any");
  });
  it("does not send hidden stale preference values", () => {
    const fields = {
      ...toForm(null),
      display_name: "Synthetic",
      age_mode: "any" as const,
      age_min: "invalid",
      age_max: "old",
      genders: ["woman" as const],
    };
    expect(profileFormSchema.safeParse(fields).success).toBe(true);
    expect(toInput(fields).preferences).toMatchObject({
      age_min: null,
      age_max: null,
      genders: [],
    });
  });
  it("rejects non-integer and minor ages and requires choices for a selected preference", () => {
    expect(
      profileFormSchema.safeParse({
        ...toForm(null),
        display_name: "Synthetic",
        age: "17",
      }).success,
    ).toBe(false);
    expect(
      profileFormSchema.safeParse({
        ...toForm(null),
        display_name: "Synthetic",
        age: "22.5",
      }).success,
    ).toBe(false);
    expect(
      profileFormSchema.safeParse({
        ...toForm(null),
        display_name: "Synthetic",
        gender_mode: "selected",
      }).success,
    ).toBe(false);
  });
});
