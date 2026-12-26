import { expect, test, type Page } from "@playwright/test";
import { signUp, unique } from "./helpers";

const PASSWORD = "e2e-password";

test.use({ storageState: { cookies: [], origins: [] } });

async function logIn(page: Page, email: string, password: string) {
  await page.getByLabel("Identifiant").fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("signs up, stays logged in, logs out then logs in again", async ({ page }) => {
  const email = `${unique("auth")}@example.com`;
  const home = page.getByRole("button", { name: "Gérer les catégories" });
  await signUp(page, email, PASSWORD);

  await page.reload();
  await expect(home).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();

  await page.goto("/");
  await logIn(page, email, PASSWORD);
  await expect(home).toBeVisible();
});

test("refuses a wrong password", async ({ page }) => {
  await page.goto("/");

  await logIn(page, "nobody@example.com", "wrong-password");

  await expect(page.getByText("Identifiant ou mot de passe incorrect")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gérer les catégories" })).toHaveCount(0);
});
