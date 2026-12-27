import { defineConfig, devices } from "@playwright/test";
import { API_URL, CI, CLIENT_URL } from "./env";

const sessionFile = "test-results/session.json";

export default defineConfig({
  testDir: "./tests",
  fullyParallel: false,
  workers: 1,
  retries: CI ? 1 : 0,
  reporter: CI
    ? [["github"], ["html", { open: "never" }]]
    : [["list"], ["html", { open: "never" }]],
  use: {
    baseURL: CLIENT_URL,
    locale: "fr-FR",
    trace: "on-first-retry",
    screenshot: "only-on-failure",
  },
  projects: [
    { name: "setup", testMatch: "auth.setup.ts" },
    {
      name: "desktop",
      use: { ...devices["Desktop Chrome"], storageState: sessionFile },
      dependencies: ["setup"],
    },
    {
      name: "mobile",
      use: { ...devices["Pixel 7"], storageState: sessionFile },
      dependencies: ["setup"],
    },
  ],
  webServer: [
    {
      command: CI ? "cargo run" : "docker compose up api-e2e",
      cwd: CI ? "../api" : "..",
      url: `${API_URL}/health`,
      reuseExistingServer: !CI,
      timeout: 300_000,
      env: {
        DATABASE_URL: "postgres://coin_binder:coin_binder@localhost:5432/coin_binder_e2e",
        CLIENT_ORIGIN: CLIENT_URL,
        LOGIN_LIMIT_PER_IP: "1000",
        REGISTER_LIMIT_PER_IP: "1000",
      },
    },
    {
      command: "npm run client",
      url: CLIENT_URL,
      reuseExistingServer: false,
      timeout: 300_000,
      env: { EXPO_PUBLIC_API_URL: API_URL, API_URL, CI: "1" },
    },
  ],
});
