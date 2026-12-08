import { defineConfig, devices } from "@playwright/test";
export default defineConfig({
  testDir: "./e2e",
  projects: [
    { name: "desktop", use: { viewport: { width: 1280, height: 960 } } },
    {
      name: "mobile",
      use: {
        viewport: { width: 390, height: 844 },
        isMobile: true,
        hasTouch: true,
      },
    },
  ],
  workers: 1,
  retries: 0,
  use: {
    baseURL: "http://127.0.0.1:5173",
    ...devices["Desktop Chrome"],
    screenshot: "only-on-failure",
  },
  webServer: [
    {
      command:
        "uv --directory ../api run --locked uvicorn compatibility_lab.main:create_app --factory --host 127.0.0.1 --port 8000",
      url: "http://127.0.0.1:8000/api/v1/health",
      reuseExistingServer: false,
      timeout: 30000,
    },
    {
      command: "pnpm dev",
      url: "http://127.0.0.1:5173",
      reuseExistingServer: false,
    },
  ],
});
