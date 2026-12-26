import { test as setup } from "@playwright/test";
import { signUp, unique } from "./helpers";

setup("creates the test account", async ({ page }) => {
  await signUp(page, `${unique("e2e")}@example.com`, "e2e-password");

  await page.context().storageState({ path: "test-results/session.json" });
});
