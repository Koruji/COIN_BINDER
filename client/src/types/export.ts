import type { User } from "@/types/user";

export type ExportedExpense = {
  label: string;
  month: string;
  amount_cents: number;
  created_at: string;
};

export type ExportedCategory = {
  label: string;
  month: string | null;
  created_at: string;
  expenses: ExportedExpense[];
};

export type DataExport = {
  exported_at: string;
  user: User;
  categories: ExportedCategory[];
};
