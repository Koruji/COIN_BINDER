import { CategoryRow } from "@/types/categories";
import { categoryAmount, categoryRatio, clamp, formatAmount, parseAmount, totalAmount } from "../amount";

describe("Amount", () => {
    test.each([
        [104061, "1040,61"],
        [10000, "100,00"],
        [25480, "254,80"],
        [5, "0,05"],
        [0, "0,00"],
        [-550, "-5,50"]
    ])
    ("convert %i to %s", (input, expected) => {
        const result = formatAmount(input);
        expect(result).toEqual(expected);
    });
});

const makeRow = (...amounts: number[]): CategoryRow => ({
    id: 1,
    name: "Test",
    expenses: amounts.map((amount, i) => ({ id: i, label: "Dépense", amount, month: "2026-10-01T00:00:00Z" })),
});

describe("categoryAmount", () => {
    test("returns 0 for a category without expenses", () => {
        expect(categoryAmount(makeRow())).toBe(0);
    });

    test("returns the amount of a single expense", () => {
        expect(categoryAmount(makeRow(100))).toBe(100);
    });

    test("sums several expenses", () => {
        expect(categoryAmount(makeRow(10, 20, 30))).toBe(60);
    });

    test("sums amounts in amount exactly", () => {
        expect(categoryAmount(makeRow(6894, 8894, 8894))).toBe(24682);
    });
});

describe("parseAmount", () => {
    test.each([
        ["89", 8900],
        ["89€", 8900],
        ["89,5", 8950],
        ["89.05", 8905],
        ["1,15", 115],
        [" 13,49 € ", 1349],
    ])("reads %j as %i amount", (input, amount) => {
        expect(parseAmount(input)).toEqual({ amount, error: null });
    });

    test.each([
        ["", "Le montant saisi doit être supérieur à 0."],
        ["0,00", "Le montant saisi doit être supérieur à 0."],
        ["-5", "Le montant saisi doit être supérieur à 0."],
        ["89,999", "Le montant ne doit pas avoir plus de 2 chiffres après la virgule."],
        ["abc", "Le montant saisi n'est pas valide."],
    ])("rejects %j", (input, error) => {
        expect(parseAmount(input)).toEqual({ amount: null, error });
    });
});

describe("totalAmount", () => {
    test("returns 0 when there are no categories", () => {
        expect(totalAmount([])).toBe(0);
    });

    test("sums the expenses of every category", () => {
        expect(totalAmount([makeRow(10, 20), makeRow(5), makeRow(100)])).toBe(135);
    });

    test("ignores empty categories", () => {
        expect(totalAmount([makeRow(), makeRow(50)])).toBe(50);
    });
});

describe("categoryRatio", () => {
    test("returns the share of the category in the total", () => {
        expect(categoryRatio(makeRow(25), 100)).toBe(0.25);
    });

    test("returns 1 when the category is the whole total", () => {
        expect(categoryRatio(makeRow(40, 60), 100)).toBe(1);
    });

    test("returns 0 for an empty category", () => {
        expect(categoryRatio(makeRow(), 100)).toBe(0);
    });

    test("returns 0 instead of dividing by zero when total is 0", () => {
        expect(categoryRatio(makeRow(10), 0)).toBe(0);
    });
});

describe("clamp", () => {
    test.each([
        [0.5, 0, 1, 0.5],
        [-0.2, 0, 1, 0],
        [1.7, 0, 1, 1],
        [0, 0, 1, 0],
        [1, 0, 1, 1],
        [0.5, 0.85, 1.4, 0.85],
        [2, 0.85, 1.4, 1.4],
    ])("clamp(%d, %d, %d) gives %d", (value, min, max, expected) => {
        expect(clamp(value, min, max)).toBe(expected);
    });
});
