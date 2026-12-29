import { readFile } from "node:fs/promises";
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

const exportButton = (page: Page) =>
  page.getByRole("button", { name: /^Télécharger mes données/ });

async function openAccount(page: Page, username: string, category: string, expense: string) {
  const email = `${unique(username.toLowerCase())}@example.com`;
  await signUp(page, email, PASSWORD, username);
  await createCategories(page, [category]);
  await openExpenses(page, category);
  await addExpense(page, expense, "12,50");
  await closeDialog(page);

  return email;
}

async function download(page: Page) {
  const [file] = await Promise.all([
    page.waitForEvent("download"),
    exportButton(page).click(),
  ]);

  return { name: file.suggestedFilename(), text: await readFile(await file.path(), "utf8") };
}

test("downloads the profile, the categories and the expenses", async ({ page }) => {
  const email = await openAccount(page, "Jean", "Courses", "Marché");
  await page.getByRole("tab", { name: "Paramètres" }).click();

  const { name, text } = await download(page);

  expect(name).toBe("coin-binder-donnees.json");
  expect(JSON.parse(text)).toMatchObject({
    user: { email, username: "Jean" },
    categories: [
      { label: "Courses", month: null, expenses: [{ label: "Marché", amount_cents: 1250 }] },
    ],
  });
  expect(text).not.toMatch(/hash|token/i);
});

test("never contains the data of another account", async ({ page, browser }) => {
  const other = await browser.newContext({ storageState: { cookies: [], origins: [] } });
  const otherEmail = await openAccount(await other.newPage(), "Alice", "Cadeaux", "Surprise");
  await other.close();
  await openAccount(page, "Jean", "Courses", "Marché");
  await page.getByRole("tab", { name: "Paramètres" }).click();

  const { text } = await download(page);

  expect(text).toContain("Marché");
  for (const secret of [otherEmail, "Alice", "Cadeaux", "Surprise"]) {
    expect(text).not.toContain(secret);
  }
});

test("says so when the download fails, then allows a retry", async ({ page }) => {
  await signUp(page, `${unique("export")}@example.com`, PASSWORD);
  await page.getByRole("tab", { name: "Paramètres" }).click();
  await page.route("**/me/export", (route) => route.abort());

  await exportButton(page).click();
  await expect(page.getByRole("alert")).toContainText("Téléchargement impossible.");

  await page.unroute("**/me/export");
  await download(page);
  await expect(page.getByRole("alert")).toBeHidden();
});
