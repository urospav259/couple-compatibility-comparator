import { readFile } from "node:fs/promises";
import { expect, type Page } from "@playwright/test";
import { test, account, signIn, select } from "./fixtures";

async function addComment(page: Page, title: string, body: string) {
  await page.goto("/sources?new=1");
  await page.getByLabel("Source title", { exact: true }).fill(title);
  await page.getByLabel("Fictional text", { exact: true }).fill(body);
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(page).toHaveURL(/\/sources\?source=[a-f0-9-]{36}$/);
  await expect(
    page.getByRole("heading", { name: "Edit source", exact: true }),
  ).toBeVisible();
  await expect(page.getByLabel("Fictional text", { exact: true })).toHaveValue(
    body,
  );
}

test("source setup, preserved text, provenance, revisions and dirty navigation", async ({
  page,
}, info) => {
  const user = account();
  await signIn(page, user.email);
  await page.goto("/sources");
  await page
    .getByRole("link", { name: "Create my profile", exact: true })
    .click();
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Synthetic context demo");
  await page
    .getByRole("button", { name: "Create my demo profile", exact: true })
    .click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.goto("/sources?new=1");
  await select(page, "Start with an example", "A quote is not my belief");
  await expect(
    page.getByLabel("Fictional text", { exact: true }),
  ).toContainText("I disagree");
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(page).toHaveURL(/\/sources\?source=[a-f0-9-]{36}$/);
  await expect(
    page.getByRole("heading", { name: "Edit source", exact: true }),
  ).toBeVisible();
  const original = await page
    .getByLabel("Fictional text", { exact: true })
    .inputValue();
  await page
    .getByLabel("Fictional text", { exact: true })
    .fill("  A fictional quote.\nIt is not my belief. 😀  ");
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "Compare", exact: true })
    .click();
  await expect(
    page.getByRole("dialog", { name: "Leave without saving?" }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep editing", exact: true }).click();
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(
    page.getByText("Source saved. It remains unverified context.", {
      exact: true,
    }),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByLabel("Fictional text", { exact: true })).toHaveValue(
    "  A fictional quote.\nIt is not my belief. 😀  ",
  );
  await page
    .getByRole("button", { name: "Source revisions", exact: true })
    .click();
  await page.getByRole("link", { name: /^Revision 1 ·/ }).click();
  await expect(
    page.getByText("Saved revision 1 · Read-only, unverified context.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByText(original, { exact: true })).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save source", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Back to current source", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Edit source", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Save source", exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/source-${info.project.name}.png`,
    fullPage: true,
  });
});

test("survey validation and duplicate content keep the draft and do not create extra sources", async ({
  page,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await page.goto("/sources?new=1");
  await select(page, "Source kind", "Survey response");
  await page.getByLabel("Source title", { exact: true }).fill("Survey demo");
  await page
    .getByLabel("Fictional text", { exact: true })
    .fill("I like calm conversations.");
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(
    page.getByText("Enter the survey question.", { exact: true }),
  ).toBeVisible();
  await page
    .getByLabel("Survey question", { exact: true })
    .fill("How do you handle disagreements?");
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(page).toHaveURL(/source=[a-f0-9-]{36}/);
  await page.goto("/sources?new=1");
  await select(page, "Source kind", "Survey response");
  await page.getByLabel("Source title", { exact: true }).fill("Another title");
  await page
    .getByLabel("Survey question", { exact: true })
    .fill("How do you handle disagreements?");
  await page
    .getByLabel("Fictional text", { exact: true })
    .fill("I like  calm conversations.");
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(
    page.getByText("This profile already has an identical source.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.getByLabel("Source title", { exact: true })).toHaveValue(
    "Another title",
  );
  await page
    .getByRole("link", { name: "← Saved sources", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Discard and leave", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Survey demo", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open source", exact: true }),
  ).toHaveCount(1);
});

test("concurrent source edits preserve the losing draft until a confirmed reload", async ({
  page,
  context,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await addComment(page, "Concurrent source", "First saved context.");
  const url = page.url(),
    other = await context.newPage();
  await other.goto(url);
  await expect(other.getByLabel("Fictional text", { exact: true })).toHaveValue(
    "First saved context.",
  );
  await page
    .getByLabel("Fictional text", { exact: true })
    .fill("Winner context.");
  await other
    .getByLabel("Fictional text", { exact: true })
    .fill("Keep my losing draft.");
  await page.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(
    page.getByText("Source saved. It remains unverified context.", {
      exact: true,
    }),
  ).toBeVisible();
  await other.getByRole("button", { name: "Save source", exact: true }).click();
  await expect(
    other.getByText("This source changed elsewhere.", { exact: false }),
  ).toBeVisible();
  await expect(other.getByLabel("Fictional text", { exact: true })).toHaveValue(
    "Keep my losing draft.",
  );
  await other
    .getByRole("button", { name: "Reload saved source", exact: true })
    .click();
  await other
    .getByRole("button", { name: "Reload source", exact: true })
    .click();
  await expect(other.getByLabel("Fictional text", { exact: true })).toHaveValue(
    "Winner context.",
  );
});

test("JSONL defaults to redacted text and requires an explicit text opt-in", async ({
  page,
}, info) => {
  const user = account(true),
    text = "PRIVATE-SYNTHETIC-CONTEXT-Ćao-😀";
  await signIn(page, user.email);
  await addComment(page, "Private synthetic title", text);
  await page.goto("/data");
  await expect(
    page.getByText("1 sources · 1 source revisions · 0 comparison runs", {
      exact: true,
    }),
  ).toBeVisible();
  let downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download JSONL", exact: true })
    .click();
  let file = await downloading;
  let path = await file.path();
  expect(path).not.toBeNull();
  let content = await readFile(path!, "utf8");
  expect(content).not.toContain(text);
  expect(content).not.toContain("Private synthetic title");
  expect(JSON.parse(content.split("\n")[0]).includes_text).toBe(false);
  await page
    .getByRole("checkbox", {
      name: "Include fictional text and notes in this download",
      exact: true,
    })
    .check();
  downloading = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Download JSONL", exact: true })
    .click();
  file = await downloading;
  path = await file.path();
  content = await readFile(path!, "utf8");
  expect(content).toContain(text);
  expect(JSON.parse(content.split("\n")[0]).includes_text).toBe(true);
  expect(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/data-${info.project.name}.png`,
    fullPage: true,
  });
});

test("questionnaire purge removes saved runs while source purge and profile purge clear their own data", async ({
  page,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await addComment(page, "To be deleted", "Synthetic deletion context.");
  const sourceUrl = page.url();
  await page.goto("/compare?candidate=alex-v1");
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(page).toHaveURL(/\/compare\/[a-f0-9-]{36}$/);
  const runUrl = page.url();
  await page.goto("/data");
  await page
    .getByRole("button", {
      name: "Delete core-v1 answers & results",
      exact: true,
    })
    .click();
  await page.getByRole("button", { name: "Keep my data", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Delete core-v1 answers & results",
      exact: true,
    })
    .click();
  await page
    .getByRole("button", { name: "Permanently delete", exact: true })
    .click();
  await expect(
    page.getByText("1 sources · 1 source revisions · 0 comparison runs", {
      exact: true,
    }),
  ).toBeVisible();
  await page.goto(runUrl);
  await expect(
    page.getByText("This comparison or candidate is not available.", {
      exact: false,
    }),
  ).toBeVisible();
  await page.goto(sourceUrl);
  await page
    .getByRole("button", { name: "Delete source", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Delete all source revisions", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Fictional sources", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Open source", exact: true }),
  ).toHaveCount(0);
  await page.goto("/data");
  await page
    .getByRole("button", { name: "Delete all profile data", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Permanently delete", exact: true })
    .click();
  await expect(
    page.getByText("Your profile workspace is empty.", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Create my profile", exact: true })
    .click();
  await expect(
    page.getByText("Your profile is empty.", { exact: false }),
  ).toBeVisible();
});

test("a confirmation opened before another tab saves must reload instead of deleting new data", async ({
  page,
  context,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await page.goto("/data");
  await page
    .getByRole("button", { name: "Delete all profile data", exact: true })
    .click();
  const other = await context.newPage();
  await addComment(
    other,
    "New data in another tab",
    "Must not be erased by the old confirmation.",
  );
  await page
    .getByRole("button", { name: "Permanently delete", exact: true })
    .click();
  await expect(
    page.getByText("Your saved data changed.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Keep my data", exact: true }).click();
  await page
    .getByRole("button", { name: "Reload data overview", exact: true })
    .click();
  await expect(
    page.getByText("1 sources · 1 source revisions · 0 comparison runs", {
      exact: true,
    }),
  ).toBeVisible();
});

test("a cached source revision cannot reappear after deletion in another tab", async ({
  page,
  context,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await addComment(page, "A source to erase", "ERASED-SYNTHETIC-TEXT");
  const sourceUrl = page.url();
  await page
    .getByRole("button", { name: "Source revisions", exact: true })
    .click();
  await page.getByRole("link", { name: /^Revision 1 ·/ }).click();
  await expect(
    page.getByText("ERASED-SYNTHETIC-TEXT", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "My data", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "My data", exact: true }),
  ).toBeVisible();
  const other = await context.newPage();
  await other.goto(sourceUrl);
  await other
    .getByRole("button", { name: "Delete source", exact: true })
    .click();
  await other
    .getByRole("button", { name: "Delete all source revisions", exact: true })
    .click();
  await expect(
    other.getByRole("heading", { name: "Fictional sources", exact: true }),
  ).toBeVisible();
  await page.goBack();
  await expect(page).toHaveURL(/revision=1/);
  await expect(
    page.getByText("This source is not available.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText("ERASED-SYNTHETIC-TEXT", { exact: true }),
  ).toHaveCount(0);
});

test("a cached questionnaire revision cannot reappear after another tab purges it", async ({
  page,
  context,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await page.goto("/questionnaire?version=core-v1");
  const group = page.getByRole("group", {
    name: "Plans about children",
    exact: true,
  });
  await group
    .getByRole("combobox", { name: "Your answer", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Would like children", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Saved revisions", exact: true })
    .click();
  await page.getByRole("link", { name: /^Revision 1 ·/ }).click();
  await expect(
    page.getByText("Saved revision 1 · Read-only snapshot", { exact: false }),
  ).toBeVisible();
  await page
    .getByRole("navigation", { name: "Workspace" })
    .getByRole("link", { name: "My data", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "My data", exact: true }),
  ).toBeVisible();
  const other = await context.newPage();
  await other.goto("/data");
  await other
    .getByRole("button", {
      name: "Delete core-v1 answers & results",
      exact: true,
    })
    .click();
  await other
    .getByRole("button", { name: "Permanently delete", exact: true })
    .click();
  await expect(
    other.getByRole("button", {
      name: "Delete core-v1 answers & results",
      exact: true,
    }),
  ).toHaveCount(0);
  await page.goBack();
  await expect(page).toHaveURL(/revision=1/);
  await expect(
    page.getByText("This saved revision is not available.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByRole("group", { name: "Plans about children", exact: true }),
  ).toHaveCount(0);
});
