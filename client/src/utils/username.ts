export const USERNAME_MAX_LENGTH = 30;

export function validateUsername(username: string): string | null {
  const length = Array.from(username.trim()).length;

  if (length === 0) return "L’identifiant est obligatoire.";
  if (length > USERNAME_MAX_LENGTH) {
    return `L’identifiant ne doit pas dépasser ${USERNAME_MAX_LENGTH} caractères.`;
  }
  return null;
}
