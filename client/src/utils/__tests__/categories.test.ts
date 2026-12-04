import { CategoryRow } from "@/types/categories";
import {
  findMandatoryCategory,
  formatExpenseCount,
  isMandatoryCategory,
  validateCategoryLabel,
} from "../categories";

describe("validateCategoryLabel", () => {
  test.each([
    ["", "Le nom de la catégorie est obligatoire"],
    ["   ", "Le nom de la catégorie est obligatoire"],
    ["a".repeat(31), "Le nom de la catégorie ne doit pas dépasser 30 caractères"],
    ["é".repeat(30), null],
    [`  ${"a".repeat(30)}  `, null],
  ])("%j -> %s", (label, expected) => {
    expect(validateCategoryLabel(label)).toBe(expected);
  });
});

describe("isMandatoryCategory", () => {
  test.each([
    ["Obligatoire", true],
    ["  obligatoire ", true],
    ["OBLIGATOIRE", true],
    ["Loisirs", false],
    ["", false],
  ])("%j -> %s", (name, expected) => {
    expect(isMandatoryCategory(name)).toBe(expected);
  });
});

describe("findMandatoryCategory", () => {
  const rows: CategoryRow[] = [
    { id: 1, name: "Loisirs", amount: 0, ratio: 0, month: null, expenses: [] },
    { id: 2, name: "obligatoire", amount: 0, ratio: 0, month: null, expenses: [] },
  ];

  test("returns the mandatory category when present", () => {
    expect(findMandatoryCategory(rows)?.id).toBe(2);
  });

  test("returns undefined when absent", () => {
    expect(findMandatoryCategory([rows[0]])).toBeUndefined();
  });
});

describe("formatExpenseCount", () => {
  test.each([
    [0, "0 dépense"],
    [1, "1 dépense"],
    [2, "2 dépenses"],
  ])("%d -> %s", (count, expected) => {
    expect(formatExpenseCount(count)).toBe(expected);
  });
});
