import { execFileSync } from "node:child_process";
import { expect, type Locator, type Page } from "@playwright/test";
import { test, account, signIn } from "./fixtures";

async function choose(
  scope: Locator,
  label: string,
  value: string,
  page: Page,
) {
  await scope.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}
async function openQuestionnaire(page: Page) {
  await page
    .getByRole("navigation", { name: "Workspace", exact: true })
    .getByRole("link", { name: "Questionnaire", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Your questionnaire", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveURL(/version=core-v1/);
}

test("profile setup leads to the questionnaire and partial progress survives reload", async ({
  page,
}, info) => {
  const user = account();
  await signIn(page, user.email);
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "Questionnaire", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Start with your profile" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Create my profile" }).click();
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Questionnaire demo");
  await page.getByRole("button", { name: "Create my demo profile" }).click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.getByRole("link", { name: "Continue to questionnaire →" }).click();
  await expect(
    page.getByRole("heading", { name: "Your questionnaire" }),
  ).toBeVisible();
  const children = page.getByRole("group", {
    name: "Plans about children",
    exact: true,
  });
  await choose(children, "Your answer", "Would like children", page);
  await choose(
    children,
    "Partner preference",
    "Choose acceptable answers",
    page,
  );
  await children
    .getByRole("checkbox", { name: "Would like children", exact: true })
    .check();
  await choose(children, "Importance", "Very important (3)", page);
  await children
    .getByRole("checkbox", { name: "This difference is a dealbreaker" })
    .check();
  await choose(children, "Importance", "Not important (0)", page);
  await expect(
    children.getByRole("checkbox", {
      name: "This difference is a dealbreaker",
    }),
  ).not.toBeChecked();
  await expect(
    children.getByRole("checkbox", {
      name: "This difference is a dealbreaker",
    }),
  ).toBeDisabled();
  await page.getByRole("tab", { name: "Communication", exact: true }).click();
  const text = page.getByRole("group", {
    name: "What does a healthy relationship look like?",
    exact: true,
  });
  await choose(text, "Your response status", "Write an answer", page);
  await text
    .getByLabel("Your response", { exact: true })
    .fill("I disagree with a quote; context matters.\nKeep my exact words.");
  await choose(text, "Partner preference", "Write an expectation", page);
  await text
    .getByLabel("Your partner expectation", { exact: true })
    .fill("Respect personal boundaries.");
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Your answers: 2 of 18 · Skipped: 0", { exact: true }),
  ).toBeVisible();
  await expect(
    children.getByRole("combobox", { name: "Your answer", exact: true }),
  ).toHaveText("Would like children");
  await expect(
    children.getByRole("combobox", { name: "Importance", exact: true }),
  ).toHaveText("Not important (0)");
  await page.getByRole("tab", { name: "Communication", exact: true }).click();
  await expect(text.getByLabel("Your response", { exact: true })).toHaveValue(
    "I disagree with a quote; context matters.\nKeep my exact words.",
  );
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.locator("body").evaluate((el) => el.clientWidth),
  );
  await page.screenshot({
    path: `test-results/questionnaire-${info.project.name}.png`,
    fullPage: true,
  });
});

test("invalid hidden-section text is focused, and skip is distinct from unanswered", async ({
  page,
}) => {
  await signIn(page, account(true).email);
  await openQuestionnaire(page);
  await page.getByRole("tab", { name: "Communication", exact: true }).click();
  const text = page.getByRole("group", {
    name: "What does a healthy relationship look like?",
    exact: true,
  });
  await choose(text, "Your response status", "Write an answer", page);
  await page.getByRole("tab", { name: "Life plans", exact: true }).click();
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByRole("tab", { name: "Communication", exact: true }),
  ).toHaveAttribute("aria-selected", "true");
  await expect(text.getByLabel("Your response", { exact: true })).toBeFocused();
  await expect(text.getByText("Write your answer or skip it.")).toBeVisible();
  await choose(text, "Your response status", "Skip my answer", page);
  await choose(text, "Partner preference", "No preference", page);
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await page.reload();
  await expect(
    page.getByText("Your answers: 0 of 18 · Skipped: 1", { exact: true }),
  ).toBeVisible();
});

test("saved answer revisions are read-only and keep their original values", async ({
  page,
}) => {
  await signIn(page, account(true).email);
  await openQuestionnaire(page);
  const children = page.getByRole("group", {
    name: "Plans about children",
    exact: true,
  });
  await choose(children, "Your answer", "Would like children", page);
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await choose(children, "Your answer", "Does not want children", page);
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Saved revision 2", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Saved revisions", exact: true })
    .click();
  await page.getByRole("link", { name: /^Revision 1 ·/ }).click();
  await expect(page).toHaveURL(/revision=1/);
  await expect(
    page.getByText("Saved revision 1 · Read-only snapshot", { exact: true }),
  ).toBeVisible();
  await expect(
    children.getByRole("combobox", { name: "Your answer", exact: true }),
  ).toHaveText("Would like children");
  await expect(
    children.getByRole("combobox", { name: "Your answer", exact: true }),
  ).toBeDisabled();
  await expect(
    page.getByRole("button", { name: "Save progress", exact: true }),
  ).toHaveCount(0);
  await page.getByRole("link", { name: "Back to latest answers" }).click();
  await expect(
    children.getByRole("combobox", { name: "Your answer", exact: true }),
  ).toHaveText("Does not want children");
});

test("a concurrent save preserves the draft until an explicit reload", async ({
  page,
  context,
}) => {
  await signIn(page, account(true).email);
  await openQuestionnaire(page);
  const other = await context.newPage();
  await other.goto(page.url());
  const draft = other
    .getByRole("group", { name: "Plans about children", exact: true })
    .getByLabel("Additional context (optional)", { exact: true });
  await draft.fill("A draft that must not be lost.");
  await choose(
    page.getByRole("group", { name: "Plans about children", exact: true }),
    "Your answer",
    "Would like children",
    page,
  );
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await other
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(other.getByRole("alert")).toContainText("changed elsewhere");
  await expect(draft).toHaveValue("A draft that must not be lost.");
  await other.getByRole("button", { name: "Reload latest" }).click();
  await other
    .getByRole("dialog")
    .getByRole("button", { name: "Keep editing" })
    .click();
  await expect(other.getByRole("dialog")).toHaveCount(0);
  await expect(draft).toHaveValue("A draft that must not be lost.");
  await other.getByRole("button", { name: "Reload latest" }).click();
  await other
    .getByRole("dialog")
    .getByRole("button", { name: "Reload answers" })
    .click();
  await expect(other.getByRole("dialog")).toHaveCount(0);
  await expect(draft).toHaveValue("");
  await expect(
    other
      .getByRole("group", { name: "Plans about children", exact: true })
      .getByRole("combobox", { name: "Your answer" }),
  ).toHaveText("Would like children");
});

test("switching questionnaire versions confirms dirty changes and keeps each edition separate", async ({
  page,
}) => {
  execFileSync(
    "uv",
    [
      "--directory",
      "../api",
      "run",
      "--locked",
      "python",
      "tests/support/browser_database.py",
      "version",
      "--version",
      "core-v2",
    ],
    { stdio: "pipe" },
  );
  await signIn(page, account(true).email);
  await openQuestionnaire(page);
  const children = page.getByRole("group", {
    name: "Plans about children",
    exact: true,
  });
  await choose(children, "Your answer", "Would like children", page);
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await children
    .getByLabel("Additional context (optional)", { exact: true })
    .fill("Unsaved note");
  await page
    .getByRole("combobox", { name: "Questionnaire version", exact: true })
    .click();
  await page
    .getByRole("option", {
      name: "Alternative synthetic questionnaire · core-v2",
      exact: true,
    })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Leave without saving?" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Discard and leave", exact: true })
    .click();
  await expect(page).toHaveURL(/version=core-v2/);
  await expect(
    page.getByText("Your answers: 0 of 18 · Skipped: 0", { exact: true }),
  ).toBeVisible();
  await expect(
    page
      .getByRole("group", { name: "Plans about children", exact: true })
      .getByRole("combobox", { name: "Your answer", exact: true }),
  ).toHaveText("Not answered yet");
  await page
    .getByRole("combobox", { name: "Questionnaire version", exact: true })
    .click();
  await page
    .getByRole("option", {
      name: "Values & everyday life · core-v1 (current)",
      exact: true,
    })
    .click();
  await expect(
    children.getByRole("combobox", { name: "Your answer", exact: true }),
  ).toHaveText("Would like children");
  await expect(
    children.getByLabel("Additional context (optional)", { exact: true }),
  ).toHaveValue("");
});
