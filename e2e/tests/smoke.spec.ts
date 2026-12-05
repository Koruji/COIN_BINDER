import { expect, test } from "@playwright/test";

test("shows the home screen with the categories card", async ({ page }) => {
  await page.goto("/");

  await expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeVisible();
});
