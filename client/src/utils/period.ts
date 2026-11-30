import { CategoryRow } from "@/types/categories";

export type Period = {
    year: number,
    month: number
}

const MONTH_NAMES = [
    "JANVIER", "FÉVRIER", "MARS", "AVRIL", "MAI", "JUIN",
    "JUILLET", "AOÛT", "SEPTEMBRE", "OCTOBRE", "NOVEMBRE", "DÉCEMBRE",
];

export function currentPeriod(now: Date = new Date()): Period {
    return { month: now.getMonth(), year: now.getFullYear() };
}

export function formatPeriod(period: Period): string {
    return `${MONTH_NAMES[period.month]} ${period.year}`;
}

export function toIsoMonth(period: Period): string {
    return `${period.year}-${String(period.month + 1).padStart(2, "0")}`;
}

export function isInPeriod(isoMonth: string, period: Period): boolean {
    return isoMonth === toIsoMonth(period);
}

export function filterByPeriod(rows: CategoryRow[], period: Period): CategoryRow[] {
    return rows.map((row) => ({
        ...row,
        expenses: row.expenses.filter((expense) => isInPeriod(expense.month, period)),
    }));
}
