import { CategoryRow } from "@/types/categories";

export const MANDATORY_CATEGORY = "Obligatoire";

export function isMandatoryCategory(name: string): boolean {
  return name.trim().toLowerCase() === MANDATORY_CATEGORY.toLowerCase();
}

export function findMandatoryCategory(categories: CategoryRow[]): CategoryRow | undefined {
  return categories.find((category) => isMandatoryCategory(category.name));
}

export function formatExpenseCount(count: number): string {
  return `${count} ${count > 1 ? "dépenses" : "dépense"}`;
}
