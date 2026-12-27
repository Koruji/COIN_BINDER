import { expect, test } from "@playwright/test";
import { closeDialog, openCategoryManager } from "./helpers";

test("shows the home screen with the categories card", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeVisible();
});

test("covers the navigation bar when a dialog is open", async ({ page }) => {
  await page.goto("/");
  const settings = page.getByRole("tab", { name: "Paramètres" });

  await openCategoryManager(page);
  await expect(page.getByRole("button", { name: "Fermer" })).toBeVisible();
  await expect(settings.click({ trial: true, timeout: 2000 })).rejects.toThrow(/intercepts pointer events/);

  await closeDialog(page);
  await settings.click();
  await expect(page).toHaveURL(/\/settings$/);
});
