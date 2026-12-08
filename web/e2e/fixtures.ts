import { execFileSync } from "node:child_process";
import { randomUUID } from "node:crypto";
import { expect, test as base, type Page } from "@playwright/test";
export function account(withProfile = false) {
  const email = `${randomUUID()}@example.com`;
  const name = `${withProfile ? "Synthetic Maya" : "Synthetic Noah"} ${email.slice(0, 4)}`;
  execFileSync(
    "uv",
    [
      "--directory",
      "../api",
      "run",
      "--locked",
      "python",
      "tests/support/browser_database.py",
      "account",
      "--email",
      email,
      "--name",
      name,
      ...(withProfile ? ["--with-profile"] : []),
    ],
    { stdio: "pipe" },
  );
  return { email, name };
}
export async function signIn(page: Page, email: string) {
  await page.goto("/profile");
  await expect(
    page.getByRole("heading", { name: "Welcome to the lab" }),
  ).toBeVisible();
  await page.getByLabel("Email", { exact: true }).fill(email);
  await page.getByLabel("Password", { exact: true }).fill("DemoOnly!2026");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "My demo profile", exact: true }),
  ).toBeVisible();
}
export async function select(page: Page, label: string, value: string) {
  await page.getByRole("combobox", { name: label, exact: true }).click();
  await page.getByRole("option", { name: value, exact: true }).click();
}

export const test = base.extend<{ isolatedLoginLimits: void }>({
  isolatedLoginLimits: [
    async ({ page }, use) => {
      // All scenarios use the same loopback IP. Reset only the current disposable
      // schema's counters; production policy and dedicated throttle tests stay intact.
      void page;
      execFileSync(
        "uv",
        [
          "--directory",
          "../api",
          "run",
          "--locked",
          "python",
          "tests/support/browser_database.py",
          "reset-login-limits",
        ],
        { stdio: "pipe" },
      );
      await use();
    },
    { auto: true },
  ],
});
