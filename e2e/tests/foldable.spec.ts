import { expect, test, type Page } from "@playwright/test";
import {
  addExpense,
  categoryBar,
  closeDialog,
  createCategories,
  openCategoryManager,
  openExpenses,
  unique,
} from "./helpers";

const FOLDED = { width: 340, height: 757 };
const UNFOLDED = { width: 700, height: 752 };
const LANDSCAPE = { width: 915, height: 412 };

type Size = typeof FOLDED;

const columns = (page: Page) =>
  page.getByTestId("card-columns").evaluate((row) =>
    [...row.children].map((column) => {
      const { x, y, width, bottom } = column.getBoundingClientRect();
      return { x, y, width, bottom };
    }),
  );

async function cardsLayout(page: Page) {
  const [first, second] = await columns(page);
  if (second.y >= first.bottom) return "stacked";
  return second.y === first.y && second.x >= first.x + first.width ? "side by side" : "overlapping";
}

async function resize(page: Page, size: Size) {
  await page.setViewportSize(size);
  await expect
    .poll(() => cardsLayout(page))
    .toBe(size.width === FOLDED.width ? "stacked" : "side by side");
}

const shownMonth = (page: Page) =>
  page
    .getByRole("button", { name: "Previous month" })
    .locator("xpath=following-sibling::*[1]")
    .getAttribute("aria-label");

const scrollCards = (page: Page, position: "start" | "end") =>
  page.getByTestId("home-scroll").evaluate((area, target) => {
    area.scrollTop = target === "end" ? area.scrollHeight : 0;
    return area.scrollTop;
  }, position);

test.beforeEach(async ({ page }) => {
  await page.setViewportSize(FOLDED);
});

test("stacks the cards when folded and shows two equal columns when unfolded", async ({ page }) => {
  await createCategories(page, [unique("Pliant")]);

  await resize(page, FOLDED);
  await resize(page, UNFOLDED);
  const [left, right] = await columns(page);
  expect(right.width).toBeCloseTo(left.width, 0);
  expect(right.x + right.width).toBeLessThanOrEqual(UNFOLDED.width);

  await resize(page, FOLDED);
});

test("keeps the month and the open category when unfolding", async ({ page }) => {
  const name = unique("Ouverte");
  await createCategories(page, [name]);
  const initialMonth = await shownMonth(page);

  await page.getByRole("button", { name: "Next month" }).click();
  await expect.poll(() => shownMonth(page)).not.toBe(initialMonth);
  const chosenMonth = await shownMonth(page);
  await page.getByRole("button", { name: `Afficher les dépenses de ${name}` }).click();

  for (const size of [UNFOLDED, FOLDED]) {
    await resize(page, size);
    await expect(
      page.getByRole("button", { name: `Masquer les dépenses de ${name}` }),
    ).toBeVisible();
    expect(await shownMonth(page)).toBe(chosenMonth);
  }
});

test("keeps the text being typed in a dialog when unfolding", async ({ page }) => {
  await page.goto("/");
  await openCategoryManager(page);
  const field = page.getByLabel("Nom de la catégorie");
  await field.fill("Saisie en cours");

  for (const size of [UNFOLDED, FOLDED]) {
    await resize(page, size);
    await expect(field).toBeVisible();
    await expect(field).toHaveValue("Saisie en cours");
  }
});

test("keeps the summary and the month in place while scrolling, except in landscape", async ({
  page,
}) => {
  const names = Array.from({ length: 10 }, (_, index) => unique(`Ligne${index}`));
  await createCategories(page, names);
  const summary = page.getByText("Résumé du mois");
  const month = page.getByRole("button", { name: "Next month" });

  for (const size of [FOLDED, UNFOLDED]) {
    await resize(page, size);
    await scrollCards(page, "start");
    const before = [await summary.boundingBox(), await month.boundingBox()];

    expect(await scrollCards(page, "end")).toBeGreaterThan(0);
    await expect(page.getByRole("button", { name: "Gérer les catégories" })).toBeInViewport();
    expect([await summary.boundingBox(), await month.boundingBox()]).toEqual(before);
  }

  await resize(page, LANDSCAPE);
  await expect(async () => {
    expect(await scrollCards(page, "end")).toBeGreaterThan(0);
    await expect(summary).not.toBeInViewport({ timeout: 500 });
    await expect(month).not.toBeInViewport({ timeout: 500 });
  }).toPass({ timeout: 5000 });
});

test("shows a five-digit amount in full", async ({ page }) => {
  const name = unique("Travaux");
  await createCategories(page, [name]);
  await openExpenses(page, name);
  await addExpense(page, "Toiture", "12345,67");
  await closeDialog(page);

  const amount = categoryBar(page, name).getByText("12345,67").first();
  for (const size of [FOLDED, UNFOLDED]) {
    await resize(page, size);
    await expect(amount).toBeVisible();
    expect(await amount.evaluate((text) => text.scrollWidth <= text.clientWidth)).toBe(true);
  }
});
