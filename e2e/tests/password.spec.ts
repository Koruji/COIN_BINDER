import { expect, test, type Browser, type Page } from "@playwright/test";
import { signUp, unique } from "./helpers";

test.use({ storageState: { cookies: [], origins: [] } });

const PASSWORD = "e2e-password";
const NEW_PASSWORD = "a-new-e2e-password";

const field = (page: Page, name: string) => page.getByRole("textbox", { name, exact: true });
const currentField = (page: Page) => field(page, "Mot de passe actuel");
const changedAt = (page: Page) => page.getByText(/^Modifié le \d/);

async function openAccount(page: Page) {
  const email = `${unique("password")}@example.com`;
  await signUp(page, email, PASSWORD);

  return email;
}

async function logIn(page: Page, email: string, password: string) {
  await page.goto("/");
  await field(page, "Adresse e-mail").fill(email);
  await field(page, "Mot de passe").fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

async function openOtherDevice(browser: Browser, email: string) {
  const context = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const page = await context.newPage();
  await logIn(page, email, PASSWORD);
  await expectLoggedIn(page);

  return page;
}

async function openForm(page: Page) {
  await page.getByRole("tab", { name: "Paramètres" }).click();
  await page.getByRole("button", { name: "Modifier le mot de passe" }).click();
}

async function fillForm(page: Page, current: string) {
  await currentField(page).fill(current);
  await field(page, "Nouveau mot de passe").fill(NEW_PASSWORD);
  await field(page, "Confirmer le nouveau mot de passe").fill(NEW_PASSWORD);
}

const submit = (page: Page) => page.getByRole("button", { name: "Mettre à jour" }).click();

const expectLoggedIn = (page: Page) =>
  expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeVisible();

const expectLoggedOut = (page: Page) =>
  expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();

test("changes the password and logs the other device out", async ({ page, browser }) => {
  const email = await openAccount(page);
  const other = await openOtherDevice(browser, email);
  await openForm(page);
  await expect(changedAt(page)).toHaveCount(0);

  await fillForm(page, PASSWORD);
  await expect(page.getByRole("checkbox")).toBeChecked();
  await submit(page);

  await expect(currentField(page)).toBeHidden();
  await expect(changedAt(page)).toBeVisible();
  await page.goto("/");
  await expectLoggedIn(page);

  await other.reload();
  await expectLoggedOut(other);
  await logIn(other, email, PASSWORD);
  await expect(other.getByRole("alert")).toHaveText("Adresse e-mail ou mot de passe incorrect");
  await logIn(other, email, NEW_PASSWORD);
  await expectLoggedIn(other);
  await other.context().close();
});

test("keeps the other device connected when the box is unchecked", async ({ page, browser }) => {
  const email = await openAccount(page);
  const other = await openOtherDevice(browser, email);
  await openForm(page);

  await fillForm(page, PASSWORD);
  await page.getByRole("checkbox", { name: "Déconnecter mes autres appareils" }).click();
  await expect(page.getByRole("checkbox")).not.toBeChecked();
  await submit(page);
  await expect(changedAt(page)).toBeVisible();

  await other.reload();
  await expectLoggedIn(other);
  await other.context().close();
});

test("stays connected after wrong passwords, then blocks the attempts", async ({ page }) => {
  await openAccount(page);
  await openForm(page);
  await fillForm(page, "wrong-password");

  for (let attempt = 0; attempt < 5; attempt++) {
    const response = page.waitForResponse("**/me/password");
    await submit(page);
    expect((await response).status()).toBe(400);
    await expect(page.getByRole("alert")).toHaveText("Le mot de passe actuel est incorrect");
  }
  await expect(field(page, "Nouveau mot de passe")).toHaveValue(NEW_PASSWORD);

  await currentField(page).fill(PASSWORD);
  await submit(page);
  await expect(page.getByRole("alert")).toHaveText("Trop de tentatives. Réessaie dans 15 minutes.");

  await page.goto("/");
  await expectLoggedIn(page);
});

test("asks for the confirmation once the new password is long enough", async ({ page }) => {
  await openAccount(page);
  await openForm(page);
  const confirmation = field(page, "Confirmer le nouveau mot de passe");

  await field(page, "Nouveau mot de passe").fill("too-short");
  await expect(page.getByText("Trop court")).toBeVisible();
  await expect(confirmation).toHaveCount(0);

  await field(page, "Nouveau mot de passe").fill(NEW_PASSWORD);
  await expect(page.getByText("Solide")).toBeVisible();
  await confirmation.fill("something-else");
  await currentField(page).fill(PASSWORD);
  await submit(page);

  await expect(page.getByRole("alert")).toHaveText(/ne correspondent pas/);
});
