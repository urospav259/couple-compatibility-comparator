import { expect } from "@playwright/test";
import { test, account, signIn, select } from "./fixtures";

test("empty account creates a profile, saves preferences and keeps data after reload", async ({
  page,
}, info) => {
  const user = account();
  await signIn(page, user.email);
  await expect(
    page.getByText("Your profile is empty.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Create my demo profile" }).click();
  await expect(
    page.getByText("Enter a display name.", { exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Display name", { exact: true })).toBeFocused();
  await page.getByLabel("Display name", { exact: true }).fill("Robin Demo");
  await page.getByLabel("Age", { exact: true }).fill("27");
  await page
    .getByRole("checkbox", { name: "Prefer not to share orientation" })
    .check();
  await expect(
    page.getByLabel("Orientation (optional, self-described)", { exact: true }),
  ).toBeDisabled();
  await select(page, "Partner gender preference", "No preference");
  await select(page, "Partner age preference", "Choose an age range");
  await page.getByLabel("Minimum age", { exact: true }).fill("40");
  await page.getByLabel("Maximum age", { exact: true }).fill("22");
  await page.getByRole("button", { name: "Create my demo profile" }).click();
  await expect(
    page.getByText(
      "Enter a complete adult age range, with minimum not above maximum.",
    ),
  ).toBeVisible();
  await page.getByLabel("Minimum age", { exact: true }).fill("22");
  await page.getByLabel("Maximum age", { exact: true }).fill("40");
  await select(
    page,
    "Partner relationship intention",
    "Choose specific options",
  );
  await page
    .getByRole("group", { name: "Partner intentions" })
    .getByRole("checkbox", { name: "Long-term relationship" })
    .check();
  await page.getByRole("button", { name: "Create my demo profile" }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "Robin Demo",
  );
  await expect(
    page.getByRole("checkbox", { name: "Prefer not to share orientation" }),
  ).toBeChecked();
  await expect(
    page.getByRole("combobox", {
      name: "Partner gender preference",
      exact: true,
    }),
  ).toHaveText("No preference");
  await expect(page.getByLabel("Minimum age", { exact: true })).toHaveValue(
    "22",
  );
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.locator("body").evaluate((el) => el.clientWidth),
  );
  await page.screenshot({
    path: `test-results/profile-${info.project.name}.png`,
    fullPage: true,
  });
});

test("sign out warns about drafts and switching accounts does not reuse private data", async ({
  page,
}) => {
  const first = account(true),
    second = account();
  await signIn(page, first.email);
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Unsaved secret draft");
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  const dialog = page.getByRole("dialog", {
    name: "Discard changes and sign out?",
  });
  await expect(dialog).toBeVisible();
  await dialog.getByRole("button", { name: "Keep editing" }).click();
  await expect(page.getByRole("dialog")).toHaveCount(0);
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "Unsaved secret draft",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await page
    .getByRole("button", { name: "Discard and sign out", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Welcome to the lab" }),
  ).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(second.email);
  await page.getByLabel("Password", { exact: true }).fill("wrong");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText(
    "The email or password is incorrect.",
  );
  await page.getByLabel("Password", { exact: true }).fill("DemoOnly!2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Your profile is empty.", { exact: false }),
  ).toBeVisible();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "",
  );
  await expect(
    page.getByText("Unsaved secret draft", { exact: true }),
  ).toHaveCount(0);
});

test("a stale editor keeps its draft and reloads only after confirmation", async ({
  page,
  context,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  const other = await context.newPage();
  await other.goto("/profile");
  await other
    .getByLabel("Display name", { exact: true })
    .fill("My unsaved edit");
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Saved elsewhere");
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await other
    .getByRole("button", { name: "Save profile", exact: true })
    .click();
  await expect(other.getByRole("alert")).toContainText("changed elsewhere");
  await expect(other.getByLabel("Display name", { exact: true })).toHaveValue(
    "My unsaved edit",
  );
  await other.getByRole("button", { name: "Reload latest" }).click();
  await other
    .getByRole("dialog")
    .getByRole("button", { name: "Reload profile", exact: true })
    .click();
  await expect(other.getByRole("dialog")).toHaveCount(0);
  await expect(other.getByLabel("Display name", { exact: true })).toHaveValue(
    "Saved elsewhere",
  );
  await other
    .getByLabel("Display name", { exact: true })
    .fill("Navigation draft");
  await other.getByRole("link", { name: "← Compatibility Lab" }).click();
  await expect(
    other.getByRole("dialog", { name: "Leave without saving?" }),
  ).toBeVisible();
  await other
    .getByRole("button", { name: "Keep editing", exact: true })
    .click();
  await expect(other).toHaveURL(/\/profile$/);
  await other.getByRole("link", { name: "← Compatibility Lab" }).click();
  await other
    .getByRole("button", { name: "Discard and leave", exact: true })
    .click();
  await expect(other).toHaveURL(/\/$/);
});

test("an old tab cannot save into the account selected in another tab", async ({
  page,
  context,
}) => {
  const first = account(true),
    second = account(true);
  await signIn(page, first.email);
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Wrong account write");
  const other = await context.newPage();
  await other.goto("/profile");
  await other.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    other.getByRole("heading", { name: "Welcome to the lab" }),
  ).toBeVisible();
  await other.getByLabel("Email", { exact: true }).fill(second.email);
  await other.getByLabel("Password", { exact: true }).fill("DemoOnly!2026");
  await other.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(other.getByLabel("Display name", { exact: true })).toHaveValue(
    second.name,
  );
  await page.getByRole("button", { name: "Save profile", exact: true }).click();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    second.name,
  );
  await other.reload();
  await expect(other.getByLabel("Display name", { exact: true })).toHaveValue(
    second.name,
  );
});

test("documented demo account buttons sign into the seeded workspaces", async ({
  page,
}) => {
  await page.goto("/login");
  await page.getByRole("button", { name: "Maya demo", exact: true }).click();
  await expect(page.getByLabel("Email", { exact: true })).toHaveValue(
    "maya@example.com",
  );
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(page.getByLabel("Display name", { exact: true })).toHaveValue(
    "Maya",
  );
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome to the lab" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Noah demo · empty profile", exact: true })
    .click();
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByText("Your profile is empty.", { exact: false }),
  ).toBeVisible();
});
