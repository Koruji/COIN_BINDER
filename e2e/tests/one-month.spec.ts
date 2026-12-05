import { expect, test } from "@playwright/test";
import { createCategories, openExpenses, unique } from "./helpers";

test("shows a one-month category with its tag on the bar and in the expenses dialog", async ({
  page,
}) => {
  const name = unique("Cadeaux");
  await createCategories(page, [name], true);

  await expect(page.getByLabel(`${name}, catégorie ponctuelle`)).toBeVisible();

  await openExpenses(page, name);
  await expect(page.getByText("Ponctuelle", { exact: true })).toBeVisible();
});

test("does not tag a recurring category as one-month", async ({ page }) => {
  const name = unique("Loyer");
  await createCategories(page, [name]);

  await expect(page.getByLabel(`${name}, catégorie ponctuelle`)).toHaveCount(0);

  await openExpenses(page, name);
  await expect(page.getByText("Ponctuelle", { exact: true })).toHaveCount(0);
});
