import { expect, test, type Page } from "@playwright/test";
import { signUp, unique } from "./helpers";

const PASSWORD = "e2e-password";

test.use({ storageState: { cookies: [], origins: [] } });

async function logIn(page: Page, email: string, password: string) {
  await page.getByLabel("Adresse e-mail").fill(email);
  await page.getByRole("textbox", { name: "Mot de passe" }).fill(password);
  await page.getByRole("button", { name: "Se connecter" }).click();
}

test("signs up, stays logged in, logs out then logs in again", async ({ page }) => {
  const email = `${unique("auth")}@example.com`;
  const home = page.getByRole("button", { name: "Gérer les catégories" });
  await signUp(page, email, PASSWORD, "<b>John</b>");

  await page.reload();
  await expect(home).toBeVisible();
  await expect(page.getByText("<b>John</b> !")).toBeVisible();

  await page.goto("/settings");
  await page.getByRole("button", { name: "Se déconnecter" }).click();
  await expect(page.getByRole("button", { name: "Se connecter" })).toBeVisible();

  await page.goto("/");
  await logIn(page, email, PASSWORD);
  await expect(home).toBeVisible();
});

test("keeps a long username away from the avatar", async ({ page }) => {
  await signUp(page, `${unique("long")}@example.com`, PASSWORD, "W".repeat(30));

  const greeting = page.getByText("Bonjour,");
  const text = await greeting.boundingBox();
  const avatar = await greeting.locator("xpath=following-sibling::*[1]").boundingBox();

  expect(avatar!.width).toBeGreaterThan(0);
  expect(text!.x + text!.width).toBeLessThanOrEqual(avatar!.x);
});

test("opens the login form without a JavaScript error", async ({ page }) => {
  const errors: string[] = [];
  page.on("pageerror", (error) => errors.push(error.message));

  await page.goto("/");
  await page.getByLabel("Adresse e-mail").focus();

  expect(errors).toEqual([]);
});

test("refuses a wrong password", async ({ page }) => {
  await page.goto("/");

  await logIn(page, "nobody@example.com", "wrong-password");

  await expect(page.getByText("Adresse e-mail ou mot de passe incorrect")).toBeVisible();
  await expect(page.getByRole("button", { name: "Gérer les catégories" })).toHaveCount(0);
});

test("blocks an account after 5 wrong passwords, even with the right one", async ({
  page,
  browser,
}) => {
  const email = `${unique("limit")}@example.com`;
  await signUp(page, email, PASSWORD);
  const visitor = await (await browser.newContext()).newPage();
  await visitor.goto("/");

  for (let attempt = 0; attempt < 5; attempt++) {
    const response = visitor.waitForResponse("**/login");
    await logIn(visitor, email, "wrong-password");
    expect((await response).status()).toBe(401);
  }
  await logIn(visitor, email, PASSWORD);

  await expect(
    visitor.getByText("Trop de tentatives. Réessaie dans 15 minutes."),
  ).toBeVisible();
  await page.reload();
  await expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeVisible();
});
