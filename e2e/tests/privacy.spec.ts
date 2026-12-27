import { expect, test, type Page } from "@playwright/test";

const LINK = "Confidentialité et mentions légales";

const title = (page: Page) => page.getByRole("heading", { name: "Confidentialité", exact: true });
const goBack = (page: Page) => page.getByRole("button", { name: "← Retour" }).click();

test.describe("without an account", () => {
  test.use({ storageState: { cookies: [], origins: [] } });

  test("opens the privacy page directly and after a reload", async ({ page }) => {
    await page.goto("/privacy");
    await expect(title(page)).toBeVisible();

    await page.reload();
    await expect(title(page)).toBeVisible();

    await goBack(page);
    await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
  });

  test("opens the privacy page from the login form", async ({ page }) => {
    await page.goto("/");

    await page.getByRole("link", { name: LINK }).click();

    await expect(page).toHaveURL(/\/privacy$/);
    await expect(title(page)).toBeVisible();
  });

  test("keeps the sign-up form filled in after reading the privacy page", async ({ page }) => {
    await page.goto("/");
    await page.getByRole("button", { name: "Créer un compte" }).click();
    await page.getByLabel("Identifiant").fill("John");

    await page.getByRole("link", { name: LINK }).click();
    await expect(title(page)).toBeVisible();
    await goBack(page);

    await expect(page.getByLabel("Identifiant")).toHaveValue("John");
  });
});

test("opens the privacy page from the settings and goes back to them", async ({ page }) => {
  await page.goto("/settings");

  await page.getByRole("link", { name: LINK }).click();
  await expect(title(page)).toBeVisible();
  await goBack(page);

  await expect(page).toHaveURL(/\/settings$/);
  await expect(page.getByRole("button", { name: "Se déconnecter" })).toBeVisible();
});
