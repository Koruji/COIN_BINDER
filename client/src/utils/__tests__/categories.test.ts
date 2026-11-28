import { CategoryRow } from "@/types/categories";
import { findMandatoryCategory, formatExpenseCount, isMandatoryCategory } from "../categories";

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
    { id: 1, name: "Loisirs", expenses: [] },
    { id: 2, name: "obligatoire", expenses: [] },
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
