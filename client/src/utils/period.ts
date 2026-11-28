import { CategoryRow } from "@/types/categories";

type Period = {
    year: number,
    month: number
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
