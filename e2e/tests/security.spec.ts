import { expect, test, type Page } from "@playwright/test";
import { API_URL } from "../env";
import {
  addCategory,
  addExpense,
  closeDialog,
  createCategories,
  openCategoryManager,
  openExpenses,
  signUp,
  unique,
} from "./helpers";

const HTML = '<img src=x onerror="alert(1)">';
const SESSION_COOKIE = "session";

test.use({ storageState: { cookies: [], origins: [] } });

async function openAccount(page: Page) {
  await signUp(page, `${unique("security")}@example.com`, "e2e-password");
}

async function readData(page: Page) {
  const month = new Date().toISOString().slice(0, 7);
  const categories = await (await page.request.get(`${API_URL}/categories?month=${month}`)).json();
  const expenses = await Promise.all(
    categories.map(async ({ id }: { id: number }) =>
      (await page.request.get(`${API_URL}/categories/${id}/expenses`)).json(),
    ),
  );

  return { categories, expenses: expenses.flat() };
}

async function prepareWrites(page: Page) {
  await openAccount(page);
  await createCategories(page, ["Courses"]);
  await openExpenses(page, "Courses");
  await addExpense(page, "Pain", "2");

  const data = await readData(page);
  const category = data.categories[0];
  const expense = data.expenses[0];
  const newExpense = {
    category_id: category.id,
    month: expense.month,
    label: "Pirate",
    amount: 100,
  };

  return {
    data,
    writes: [
      { method: "POST", path: "/categories", data: { label: "Pirate" } },
      { method: "PUT", path: `/categories/${category.id}`, data: { label: "Pirate" } },
      { method: "DELETE", path: `/categories/${category.id}` },
      { method: "POST", path: "/categories/expenses", data: newExpense },
      {
        method: "PUT",
        path: `/categories/expenses/${expense.id}`,
        data: { label: "Pirate", amount: 100 },
      },
      { method: "DELETE", path: `/categories/expenses/${expense.id}` },
    ],
  };
}

async function csrfToken(page: Page): Promise<string> {
  return (await (await page.request.get(`${API_URL}/me`)).json()).csrf_token;
}

test("requires a session to read the profile", async ({ page }) => {
  expect((await page.request.get(`${API_URL}/me`)).status()).toBe(401);

  await openAccount(page);

  expect((await page.request.get(`${API_URL}/me`)).status()).toBe(200);
});

test("protects the session cookie", async ({ page }) => {
  await openAccount(page);

  const cookies = await page.context().cookies(API_URL);
  const session = cookies.find(({ name }) => name === SESSION_COOKIE);

  expect(session).toMatchObject({ httpOnly: true, secure: true, sameSite: "Lax" });
  expect(await page.evaluate(() => document.cookie)).not.toContain(SESSION_COOKIE);
});

test("shows typed html as text without running it", async ({ page }) => {
  let alerted = false;
  page.on("dialog", async (dialog) => {
    alerted = true;
    await dialog.dismiss();
  });
  await openAccount(page);
  await openCategoryManager(page);
  await addCategory(page, HTML);
  await addCategory(page, "Courses");
  await closeDialog(page);
  await openExpenses(page, "Courses");
  await addExpense(page, HTML, "2");

  await page.reload();
  await page.getByRole("button", { name: "Afficher les dépenses de Courses" }).click();

  await expect(page.getByText(HTML, { exact: true })).toHaveCount(2);
  await expect(page.locator('img[src="x"]')).toHaveCount(0);
  expect(alerted).toBe(false);
});

test("refuses every write without the csrf token", async ({ page }) => {
  const { data, writes } = await prepareWrites(page);

  for (const { method, path, data: body } of writes) {
    const response = await page.request.fetch(`${API_URL}${path}`, { method, data: body });

    expect(response.status(), `${method} ${path}`).toBe(403);
  }

  expect(await readData(page)).toEqual(data);
});

test("refuses every write from another origin", async ({ page }) => {
  const { data, writes } = await prepareWrites(page);
  const headers = { "X-CSRF-Token": await csrfToken(page), Origin: "https://evil.example" };

  for (const { method, path, data: body } of writes) {
    const response = await page.request.fetch(`${API_URL}${path}`, { method, data: body, headers });

    expect(response.status(), `${method} ${path}`).toBe(403);
  }

  expect(await readData(page)).toEqual(data);
});

test("accepts a write with the session and its csrf token", async ({ page }) => {
  await openAccount(page);

  const response = await page.request.post(`${API_URL}/categories`, {
    data: { label: "Courses" },
    headers: { "X-CSRF-Token": await csrfToken(page) },
  });

  expect(response.status()).toBe(201);
});
