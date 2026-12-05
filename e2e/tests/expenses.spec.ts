import { expect, test } from "@playwright/test";
import {
  addExpense,
  categoryBar,
  closeDialog,
  createCategories,
  openExpenses,
  unique,
} from "./helpers";

test("adds an expense to a category", async ({ page }) => {
  const category = unique("Courses");
  await createCategories(page, [category]);

  await openExpenses(page, category);
  await addExpense(page, "Marché", "12,50");

  await expect(page.getByText("12,50").first()).toBeVisible();
  await expect(page.getByText("1 dépense")).toBeVisible();
});

test("edits an expense", async ({ page }) => {
  const category = unique("Resto");
  await createCategories(page, [category]);
  await openExpenses(page, category);
  await addExpense(page, "Pizza", "10");

  await page.getByRole("button", { name: "Modifier Pizza" }).click();
  await page.getByLabel("Libellé de la dépense").fill("Burger");
  await page.getByLabel("Montant de la dépense").fill("15,20");
  await page.getByRole("button", { name: "Enregistrer la modification" }).click();

  await expect(page.getByRole("button", { name: "Modifier Burger" })).toBeVisible();
  await expect(page.getByRole("button", { name: "Modifier Pizza" })).toHaveCount(0);
  await expect(page.getByText("15,20").first()).toBeVisible();
});

test("deletes an expense after confirmation", async ({ page }) => {
  const category = unique("Transport");
  await createCategories(page, [category]);
  await openExpenses(page, category);
  await addExpense(page, "Ticket", "2,10");

  await page.getByRole("button", { name: "Supprimer Ticket" }).click();
  await page.getByRole("button", { name: "Supprimer", exact: true }).click();

  await expect(page.getByRole("button", { name: "Modifier Ticket" })).toHaveCount(0);
  await expect(page.getByText("Aucune dépense de saisie")).toBeVisible();
});

test("moves an expense to another category", async ({ page }) => {
  const source = unique("Source");
  const target = unique("Cible");
  await createCategories(page, [source, target]);
  await openExpenses(page, source);
  await addExpense(page, "Livre", "8");

  await page.getByRole("button", { name: "Changer la catégorie de Livre" }).click();
  await page.getByRole("button", { name: `Déplacer vers ${target}` }).click();

  await expect(page.getByRole("button", { name: "Modifier Livre" })).toHaveCount(0);
  await closeDialog(page);
  await page.getByRole("button", { name: `Afficher les dépenses de ${target}` }).click();
  await expect(categoryBar(page, target).getByText("Livre")).toBeVisible();
});
