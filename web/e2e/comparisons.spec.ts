import { expect, type Page } from "@playwright/test";
import { test, account, select, signIn } from "./fixtures";

async function compareAlex(page: Page) {
  await page.goto("/compare?candidate=alex-v1");
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(page).toHaveURL(/\/compare\/[a-f0-9-]{36}$/);
  await expect(
    page.getByRole("heading", { name: "Your comparison", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("core-rules-v1", { exact: false })).toBeVisible();
}
async function answerChildren(page: Page, own: string) {
  const group = page.getByRole("group", {
    name: "Plans about children",
    exact: true,
  });
  await group
    .getByRole("combobox", { name: "Your answer", exact: true })
    .click();
  await page.getByRole("option", { name: own, exact: true }).click();
  await group
    .getByRole("combobox", { name: "Partner preference", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Choose acceptable answers", exact: true })
    .click();
  await group
    .getByRole("checkbox", { name: "Does not want children", exact: true })
    .check();
  await group
    .getByRole("checkbox", {
      name: "This difference is a dealbreaker",
      exact: true,
    })
    .check();
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
}

test("empty profile leads to setup, sparse comparison and explicit obstacle evidence", async ({
  page,
}, info) => {
  const user = account();
  await signIn(page, user.email);
  await page.goto("/compare");
  await page
    .getByRole("link", { name: "Create my profile", exact: true })
    .click();
  await page
    .getByLabel("Display name", { exact: true })
    .fill("Synthetic comparison demo");
  await page
    .getByRole("button", { name: "Create my demo profile", exact: true })
    .click();
  await expect(page.getByText("Profile saved.", { exact: true })).toBeVisible();
  await page.goto("/compare");
  await page.getByRole("combobox", { name: "Synthetic candidate" }).click();
  await page.getByRole("option", { name: /^Alex ·/ }).click();
  await page
    .getByRole("button", { name: "Published synthetic answers" })
    .click();
  await expect(
    page.getByText("Their answer: Would like children", { exact: true }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(
    page.getByText(
      "Insufficient data for weighted alignment in this direction.",
      { exact: true },
    ),
  ).toHaveCount(2);
  await page
    .getByRole("link", { name: "Edit my answers", exact: true })
    .click();
  await answerChildren(page, "Would like children");
  await page
    .getByRole("link", { name: "Continue to comparison", exact: true })
    .click();
  await select(
    page,
    "Synthetic candidate",
    "Alex · Synthetic adult with explicit boundaries and everyday preferences.",
  );
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(
    page.getByText("An explicit boundary or dealbreaker is not met.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Your expectations → Alex",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "Alex's expectations → you",
      exact: true,
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Their answer: Would like children", { exact: true }),
  ).toBeVisible();
  expect(
    await page.evaluate(() => document.body.scrollWidth <= window.innerWidth),
  ).toBe(true);
  await page.screenshot({
    path: `test-results/comparison-${info.project.name}.png`,
    fullPage: true,
  });
  const url = page.url();
  await page.reload();
  await expect(
    page.getByText("An explicit boundary or dealbreaker is not met.", {
      exact: false,
    }),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "View my saved answer", exact: true })
    .first()
    .click();
  await expect(page).toHaveURL(/revision=1&question=children/);
  await expect(
    page.getByRole("group", { name: "Plans about children", exact: true }),
  ).toBeVisible();
  await page.goto(url);
  await expect(
    page.getByText("Their answer: Would like children", { exact: true }),
  ).toBeVisible();
});

test("editing saved answers marks the original result stale and a new run uses fresh revisions", async ({
  page,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await page.goto("/questionnaire?version=core-v1");
  await answerChildren(page, "Would like children");
  await compareAlex(page);
  const old = page.url();
  await page
    .getByRole("link", { name: "Edit my answers", exact: true })
    .click();
  const group = page.getByRole("group", {
    name: "Plans about children",
    exact: true,
  });
  await group
    .getByRole("combobox", { name: "Your answer", exact: true })
    .click();
  await page
    .getByRole("option", { name: "Does not want children", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Save progress", exact: true })
    .click();
  await expect(
    page.getByText("Progress saved.", { exact: true }),
  ).toBeVisible();
  await page.goto(old);
  await expect(
    page.getByText("Inputs have changed.", { exact: false }),
  ).toBeVisible();
  await expect(
    page.getByText(/Answers revision 1 · Candidate revision/),
  ).toBeVisible();
  await page
    .getByRole("link", { name: "Compare current inputs", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(page).not.toHaveURL(old);
  await expect(
    page.getByText(/Answers revision 2 · Candidate revision/),
  ).toBeVisible();
  await expect(
    page.getByText("Inputs have changed.", { exact: false }),
  ).toHaveCount(0);
});

test("saved results cannot be read after switching to another account", async ({
  page,
}) => {
  const first = account(true),
    second = account(true);
  await signIn(page, first.email);
  await compareAlex(page);
  const privateUrl = page.url();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Welcome to the lab", exact: true }),
  ).toBeVisible();
  await signIn(page, second.email);
  await page.goto(privateUrl);
  await expect(
    page.getByText("This comparison or candidate is not available.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "You & Alex", exact: true }),
  ).toHaveCount(0);
});

test("a lost response retries the same request instead of creating another result", async ({
  page,
}) => {
  const user = account(true);
  await signIn(page, user.email);
  await page.goto("/compare?candidate=alex-v1");
  let savedId = "";
  await page.route(/\/api\/v1\/comparisons$/, async (route) => {
    if (!savedId && route.request().method() === "POST") {
      const response = await route.fetch();
      expect(response.ok()).toBe(true);
      savedId = (await response.json()).id;
      await route.abort("failed");
    } else await route.continue();
  });
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(
    page.getByRole("alert").filter({ hasText: "Unable to reach the service." }),
  ).toContainText("Reload the inputs if they changed.");
  await page
    .getByRole("button", { name: "Compare saved profiles", exact: true })
    .click();
  await expect(page).toHaveURL(new RegExp(`/compare/${savedId}$`));
  await expect(
    page.getByRole("heading", { name: "You & Alex", exact: true }),
  ).toBeVisible();
});
