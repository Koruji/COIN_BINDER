import { expect, test } from "@playwright/test";
import { addCategory, categoryBar, createCategories, openCategoryManager, unique } from "./helpers";

async function openManager(page: import("@playwright/test").Page) {
  await page.goto("/");
  await openCategoryManager(page);
}

test("adds a recurring category", async ({ page }) => {
  const name = unique("Loisirs");
  await openManager(page);

  await addCategory(page, name);

  await expect(page.getByRole("button", { name: `Supprimer ${name}` })).toBeVisible();
});

test("adds a one-month category", async ({ page }) => {
  const name = unique("Cadeaux");
  await openManager(page);

  await addCategory(page, name, true);

  await expect(page.getByRole("button", { name: `Renommer ${name}` })).toBeVisible();
});

test("renames a category in place", async ({ page }) => {
  const name = unique("Sorties");
  const renamed = `${name}X`;
  await openManager(page);
  await addCategory(page, name);

  await page.getByRole("button", { name: `Renommer ${name}` }).click();
  await page.getByRole("textbox", { name: `Nouveau nom de ${name}` }).fill(renamed);
  await page.getByRole("button", { name: `Valider le nouveau nom de ${name}` }).click();

  await expect(page.getByRole("button", { name: `Renommer ${renamed}` })).toBeVisible();
  await expect(page.getByRole("button", { name: `Renommer ${name}`, exact: true })).toHaveCount(0);
});

test("cancels a rename", async ({ page }) => {
  const name = unique("Sport");
  await openManager(page);
  await addCategory(page, name);

  await page.getByRole("button", { name: `Renommer ${name}` }).click();
  await page.getByRole("textbox", { name: `Nouveau nom de ${name}` }).fill("Autre");
  await page.getByRole("button", { name: `Annuler la modification de ${name}` }).click();

  await expect(page.getByRole("button", { name: `Renommer ${name}` })).toBeVisible();
});

test("opens a category from its whole bar", async ({ page }) => {
  const name = unique("Barre");
  await createCategories(page, [name]);
  const bar = categoryBar(page, name);
  const show = page.getByRole("button", { name: `Afficher les dépenses de ${name}` });
  const hide = page.getByRole("button", { name: `Masquer les dépenses de ${name}` });

  await bar.getByText("0,00").click();
  await expect(hide).toBeVisible();

  await hide.click();
  await expect(show).toBeVisible();
});
