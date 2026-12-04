import { CategoryRow, MonthlyCategory } from "@/types/categories";
import { Expense } from "@/types/expenses";
import { toExpenseRow } from "./expenses";

export function toCategoryRow(category: MonthlyCategory, expenses: Expense[] = []): CategoryRow {
    return {
        id: category.id,
        name: category.label,
        amount: category.amount,
        ratio: category.ratio,
        month: category.month,
        expenses: expenses.map(toExpenseRow),
    };
}