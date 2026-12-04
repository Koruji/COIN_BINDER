import { ExpenseRow } from "./expenses";

export type Category = {
  id: number,
  user_id: number,
  label: string,
  amount: number,
  month: string | null,
  created_at: string
}

export type MonthlyCategory = Category & {
  ratio: number
}

export type NewCategory = {
  label: string,
  month?: string
}

export type UpdateCategory = {
  label: string
}

export type CategoryRow = {
  id: number;
  name: string;
  amount: number;
  ratio: number;
  month: string | null;
  expenses: ExpenseRow[]
};