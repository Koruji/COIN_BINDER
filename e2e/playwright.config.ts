import { defineConfig, devices } from "@playwright/test";

const CI = Boolean(process.env.CI);
const apiPort = CI ? 3000 : 3100;
const clientPort = 8082;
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
    baseURL: `http://localhost:${clientPort}`,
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
      url: `http://localhost:${apiPort}/health`,
      reuseExistingServer: !CI,
      timeout: 300_000,
      env: { DATABASE_URL: "sqlite://e2e.db", CLIENT_ORIGIN: `http://localhost:${clientPort}` },
    },
    {
      command: `npx expo start --web --port ${clientPort}`,
      cwd: "../client",
      url: `http://localhost:${clientPort}`,
      reuseExistingServer: !CI,
      timeout: 180_000,
      env: { EXPO_PUBLIC_API_URL: `http://localhost:${apiPort}`, CI: "1" },
    },
  ],
});
