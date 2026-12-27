import { expect, test, type Page } from "@playwright/test";
import { signUp, unique } from "./helpers";

test.use({ storageState: { cookies: [], origins: [] } });

const openSettings = (page: Page) => page.getByRole("tab", { name: "Paramètres" }).click();
const field = (page: Page) => page.getByRole("textbox", { name: "Identifiant" });

async function rename(page: Page, username: string) {
  await page.getByRole("button", { name: "Modifier l’identifiant" }).click();
  await field(page).fill(username);
  await page.getByRole("button", { name: "Enregistrer" }).click();
}

test("shows the account and renames it everywhere", async ({ page }) => {
  const email = `${unique("settings")}@example.com`;
  await signUp(page, email, "e2e-password", "Avant");
  await openSettings(page);
  await expect(page.getByText(email)).toBeVisible();

  await rename(page, "Après");

  await expect(field(page)).toBeHidden();
  await expect(page.getByRole("heading", { name: /Après \?/ })).toBeVisible();
  await page.getByRole("tab", { name: "Menu" }).click();
  await expect(page.getByText("Bonjour, Après !")).toBeVisible();
  await page.reload();
  await expect(page.getByText("Bonjour, Après !")).toBeVisible();
});

test("keeps the username when the new one is empty", async ({ page }) => {
  await signUp(page, `${unique("settings")}@example.com`, "e2e-password", "Avant");
  await openSettings(page);

  await rename(page, " ");
  await expect(page.getByRole("alert")).toHaveText("L’identifiant est obligatoire.");
  await page.getByRole("button", { name: "Fermer" }).click();

  await expect(page.getByRole("heading", { name: /Avant \?/ })).toBeVisible();
});

test("offers to write to the contact address", async ({ page }) => {
  await signUp(page, `${unique("settings")}@example.com`, "e2e-password");
  await openSettings(page);

  await expect(page.getByRole("link", { name: /contact@coinbinder\.fr/ })).toHaveAttribute(
    "href",
    "mailto:contact@coinbinder.fr",
  );
});
