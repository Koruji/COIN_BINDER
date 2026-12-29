import { expect, test, type Page } from "@playwright/test";
import {
  addExpense,
  closeDialog,
  createCategories,
  openExpenses,
  signUp,
  unique,
} from "./helpers";

test.use({ storageState: { cookies: [], origins: [] } });

const PASSWORD = "e2e-password";
const DELETED = "Ton compte a bien été supprimé.";

const passwordField = (page: Page) =>
  page.getByRole("textbox", { name: "Mot de passe", exact: true });

async function logIn(page: Page, email: string) {
  await page.goto("/");
  await page.getByLabel("Adresse e-mail").fill(email);
  await passwordField(page).fill(PASSWORD);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

async function openForm(page: Page) {
  await page.getByRole("tab", { name: "Paramètres" }).click();
  await page.getByRole("button", { name: /^Supprimer mon compte/ }).click();
}

async function submit(page: Page, password: string) {
  await passwordField(page).fill(password);
  const response = page.waitForResponse(
    (candidate) => candidate.url().endsWith("/me") && candidate.request().method() === "DELETE",
  );
  await page.getByRole("button", { name: "Supprimer définitivement" }).click();

  return (await response).status();
}

const expectLoggedIn = (page: Page) =>
  expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeVisible();

test("deletes the account, closes its sessions and frees the email", async ({ page, browser }) => {
  const email = `${unique("delete")}@example.com`;
  await signUp(page, email, PASSWORD);
  await createCategories(page, ["Courses"]);
  await openExpenses(page, "Courses");
  await addExpense(page, "Marché", "12,50");
  await closeDialog(page);
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const other = await context.newPage();
  await logIn(other, email);
  await expectLoggedIn(other);

  await openForm(page);
  expect(await submit(page, PASSWORD)).toBe(204);

  await expect(page.getByRole("alert")).toHaveText(DELETED);
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();
  expect(await page.context().cookies()).toEqual([]);
  await other.reload();
  await expect(other.getByRole("button", { name: "Se connecter" })).toBeVisible();
  await context.close();

  await logIn(page, email);
  await expect(page.getByRole("alert")).toHaveText("Adresse e-mail ou mot de passe incorrect");
  await signUp(page, email, PASSWORD);
  await expect(page.getByText("Courses")).toHaveCount(0);
});

test("deletes nothing with a wrong password, then blocks the attempts", async ({ page }) => {
  await signUp(page, `${unique("delete")}@example.com`, PASSWORD);
  await openForm(page);

  for (let attempt = 0; attempt < 5; attempt++) {
    expect(await submit(page, "wrong-password")).toBe(400);
    await expect(page.getByRole("alert")).toHaveText("Le mot de passe est incorrect");
  }
  expect(await submit(page, PASSWORD)).toBe(429);
  await expect(page.getByRole("alert")).toHaveText("Trop de tentatives. Réessaie dans 15 minutes.");

  await page.goto("/");
  await expectLoggedIn(page);
});
