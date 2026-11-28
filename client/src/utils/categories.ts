import { CategoryRow } from "@/types/categories";

export const MANDATORY_CATEGORY = "Obligatoire";
export const CATEGORY_LABEL_MAX_LENGTH = 30;

export function validateCategoryLabel(label: string): string | null {
  const length = [...label.trim()].length;

  if (length === 0) return "Le nom de la catégorie est obligatoire";
  if (length > CATEGORY_LABEL_MAX_LENGTH) {
    return `Le nom de la catégorie ne doit pas dépasser ${CATEGORY_LABEL_MAX_LENGTH} caractères`;
  }
  return null;
}

export function isMandatoryCategory(name: string): boolean {
  return name.trim().toLowerCase() === MANDATORY_CATEGORY.toLowerCase();
}

export function findMandatoryCategory(categories: CategoryRow[]): CategoryRow | undefined {
  return categories.find((category) => isMandatoryCategory(category.name));
}

export function formatExpenseCount(count: number): string {
  return `${count} ${count > 1 ? "dépenses" : "dépense"}`;
}
