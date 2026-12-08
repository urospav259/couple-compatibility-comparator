import { expect, test } from "@playwright/test";

test("the foundation shows real readiness and links to the API documentation", async ({
  page,
}, testInfo) => {
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Better questions.A clearer picture.",
  );
  await expect(
    page.getByText("API & database connected", { exact: true }),
  ).toBeVisible();
  await expect(page.locator("body")).toHaveJSProperty(
    "scrollWidth",
    await page.locator("body").evaluate((el) => el.clientWidth),
  );
  await page.screenshot({
    path: `test-results/foundation-${testInfo.project.name}.png`,
    fullPage: true,
  });
  const response = await page.request.get("/api/openapi.json");
  expect(response.ok()).toBeTruthy();
  expect((await response.json()).info.title).toBe("Compatibility Lab API");
  await expect(
    page.getByRole("link", { name: "Explore the API" }),
  ).toHaveAttribute("href", "/api/docs");
});

test("a service error can be retried without a reload", async ({ page }) => {
  await page.route("**/api/v1/health/ready", (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          code: "service_unavailable",
          message: "Unavailable",
          request_id: "test",
          fields: [],
        },
      },
    }),
  );
  await page.goto("/");
  await expect(page.getByRole("alert")).toContainText("unavailable");
  await page.unroute("**/api/v1/health/ready");
  await page.getByRole("button", { name: "Retry" }).click();
  await expect(
    page.getByText("API & database connected", { exact: true }),
  ).toBeVisible();
});
