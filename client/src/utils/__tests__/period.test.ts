import { CategoryRow } from "@/types/categories";
import { currentPeriod, filterByPeriod, formatMonthShort, formatPeriod, isInPeriod, toIsoMonth } from "../period";

describe("currentPeriod", () => {
    test.each([
        [new Date(2026, 0, 1), { month: 0, year: 2026 }],
        [new Date(2026, 10, 30, 23, 59), { month: 10, year: 2026 }],
        [new Date(2027, 11, 31), { month: 11, year: 2027 }],
    ])("%s -> %o", (now, expected) => {
        expect(currentPeriod(now)).toEqual(expected);
    });
});

describe("formatPeriod", () => {
    test.each([
        [{ month: 0, year: 2026 }, "JANVIER 2026"],
        [{ month: 10, year: 2026 }, "NOVEMBRE 2026"],
        [{ month: 11, year: 2027 }, "DÉCEMBRE 2027"],
    ])("%o -> %s", (period, expected) => {
        expect(formatPeriod(period)).toBe(expected);
    });
});

describe("formatMonthShort", () => {
    test.each([
        ["2026-01", "Janv. 2026"],
        ["2026-08", "Août 2026"],
        ["2027-12", "Déc. 2027"],
    ])("%s -> %s", (isoMonth, expected) => {
        expect(formatMonthShort(isoMonth)).toBe(expected);
    });
});

describe("toIsoMonth", () => {
    test.each([
        [{ month: 0, year: 2026 }, "2026-01"],
        [{ month: 9, year: 2026 }, "2026-10"],
        [{ month: 11, year: 2026 }, "2026-12"],
    ])("%o -> %s", (period, expected) => {
        expect(toIsoMonth(period)).toBe(expected);
    });
});

describe("isInPeriod", () => {
    test.each([
        ["2026-10", { month: 9, year: 2026 }, true],
        ["2026-10", { month: 10, year: 2026 }, false],
        ["2026-10", { month: 9, year: 2025 }, false],
        ["2026-01", { month: 0, year: 2026 }, true],
        ["2026-12", { month: 11, year: 2026 }, true],
        ["2026-10-01T00:00:00Z", { month: 9, year: 2026 }, false],
    ])("%s in %o -> %s", (isoMonth, period, expected) => {
        expect(isInPeriod(isoMonth, period)).toBe(expected);
    });
});

describe("filterByPeriod", () => {
    const rows: CategoryRow[] = [
        {
            id: 1,
            name: "Courses",
            amount: 0,
            ratio: 0,
            month: null,
            expenses: [
                { id: 1, label: "Carrefour", amount: 54.3, month: "2026-10" },
                { id: 2, label: "Lidl", amount: 32.6, month: "2026-11" },
            ],
        },
        {
            id: 2,
            name: "Abonnements",
            amount: 0,
            ratio: 0,
            month: null,
            expenses: [{ id: 3, label: "Netflix", amount: 13.49, month: "2026-11" }],
        },
    ];

    test("keeps only the expenses of the given month", () => {
        const result = filterByPeriod(rows, { month: 9, year: 2026 });

        expect(result[0].expenses).toEqual([rows[0].expenses[0]]);
    });

    test("keeps every category, even without expenses in the month", () => {
        const result = filterByPeriod(rows, { month: 9, year: 2026 });

        expect(result.map((row) => row.name)).toEqual(["Courses", "Abonnements"]);
        expect(result[1].expenses).toEqual([]);
    });

    test("returns empty categories for a month without any expense", () => {
        const result = filterByPeriod(rows, { month: 0, year: 2026 });

        expect(result.every((row) => row.expenses.length === 0)).toBe(true);
    });

    test("does not modify the input", () => {
        const copy = structuredClone(rows);

        filterByPeriod(rows, { month: 9, year: 2026 });

        expect(rows).toEqual(copy);
    });
});
