import { CategoryRow } from "@/types/categories";
export type ParsedAmount = { amount: number; error: null } | { amount: null; error: string };

const NOT_POSITIVE = "Le montant saisi doit être supérieur à 0.";
const TOO_MANY_DECIMALS = "Le montant ne doit pas avoir plus de 2 chiffres après la virgule.";
const INVALID = "Le montant saisi n'est pas valide.";

export function formatAmount(amount: number): string {
  const absolute = Math.abs(amount);
  const euros = Math.floor(absolute / 100);
  const rest = String(absolute % 100).padStart(2, "0");

  return `${amount < 0 ? "-" : ""}${euros},${rest}`;
}

export function parseAmount(input: string): ParsedAmount {
  const text = input.trim().replace(/\s*€$/, "");

  if (text === "" || text.startsWith("-")) return { amount: null, error: NOT_POSITIVE };
  if (/^\d+[.,]\d{3,}$/.test(text)) return { amount: null, error: TOO_MANY_DECIMALS };

  const match = /^(\d+)(?:[.,](\d{1,2}))?$/.exec(text);
  if (!match) return { amount: null, error: INVALID };

  const [, euros, decimals = ""] = match;
  const amount = Number(euros) * 100 + Number(decimals.padEnd(2, "0"));

  if (!Number.isSafeInteger(amount)) return { amount: null, error: INVALID };
  if (amount === 0) return { amount: null, error: NOT_POSITIVE };

  return { amount, error: null };
}

export function categoryAmount(row: CategoryRow): number {
    return row.expenses.reduce((sum, expense) => sum + expense.amount, 0);
}

export function totalAmount(rows: CategoryRow[]): number {
    return rows.reduce((sum, row) => sum + categoryAmount(row), 0);
}

export function categoryRatio(row: CategoryRow, total: number): number{
    return total > 0 ? categoryAmount(row) / total : 0;
}

export function clamp(value: number, min: number, max: number): number {
    return Math.min(Math.max(value, min), max);
}