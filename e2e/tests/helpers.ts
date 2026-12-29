import { expect, type Locator, type Page } from "@playwright/test";

export const unique = (prefix: string) => `${prefix}${Date.now().toString(36)}`;

export async function signUp(page: Page, email: string, password: string, username = "E2E") {
  await page.goto("/");
  await page.getByRole("button", { name: "Créer un compte" }).click();
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByLabel("Identifiant").fill(username);
  await page.getByRole("textbox", { name: "Mot de passe", exact: true }).fill(password);
  await page.getByRole("textbox", { name: "Confirmer le mot de passe" }).fill(password);
  await page.getByRole("button", { name: "Créer mon compte" }).click();
  await expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeVisible();
}

export async function openCategoryManager(page: Page) {
  await page.getByRole("button", { name: "Gérer les catégories" }).click();
}

export async function addCategory(page: Page, name: string, oneMonth = false) {
  if (oneMonth) {
    await page.getByRole("radio", { name: "Ponctuelle" }).click();
  }
  await page.getByLabel("Nom de la catégorie").fill(name);
  await page.getByRole("button", { name: "Ajouter la catégorie" }).click();
  await expect(page.getByRole("button", { name: `Renommer ${name}` })).toBeVisible();
}

export async function closeDialog(page: Page) {
  await page.getByRole("button", { name: "Fermer" }).click();
}

export async function createCategories(page: Page, names: string[], oneMonth = false) {
  await page.goto("/");
  await openCategoryManager(page);
  for (const name of names) {
    await addCategory(page, name, oneMonth);
  }
  await closeDialog(page);
}

export function categoryBar(page: Page, name: string): Locator {
  return page
    .getByRole("button", { name: new RegExp(`(Afficher|Masquer) les dépenses de ${name}$`) })
    .locator("xpath=ancestor::*[.//*[normalize-space(text())='Gérer les dépenses']][1]");
}

export async function openExpenses(page: Page, name: string) {
  const bar = categoryBar(page, name);
  await page.getByRole("button", { name: `Afficher les dépenses de ${name}` }).click();
  await bar.getByRole("button", { name: "Gérer les dépenses" }).click();
}

export async function addExpense(page: Page, label: string, amount: string) {
  await page.getByLabel("Libellé de la dépense").fill(label);
  await page.getByLabel("Montant de la dépense").fill(amount);
  await page.getByRole("button", { name: "Ajouter la dépense" }).click();
  await expect(page.getByRole("button", { name: `Modifier ${label}` })).toBeVisible();
}
