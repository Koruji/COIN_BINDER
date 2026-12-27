export const PASSWORD_MIN_LENGTH = 12;
export const PASSWORD_MAX_LENGTH = 128;

const SOLID_LENGTH = 16;
const VERY_SOLID_LENGTH = 20;
const MIN_DISTINCT_CHARACTERS = 5;

export type PasswordStrength = {
  level: 0 | 1 | 2 | 3 | 4;
  label: string;
};

export function passwordLength(password: string) {
  return Array.from(password).length;
}

export function isLongEnough(password: string) {
  return passwordLength(password) >= PASSWORD_MIN_LENGTH;
}

export function passwordStrength(password: string): PasswordStrength {
  const length = passwordLength(password);

  if (length === 0) return { level: 0, label: "" };
  if (length < PASSWORD_MIN_LENGTH) return { level: 1, label: "Trop court" };
  if (length > PASSWORD_MAX_LENGTH) return { level: 1, label: "Trop long" };
  if (new Set(password).size < MIN_DISTINCT_CHARACTERS) {
    return { level: 1, label: "Trop répétitif" };
  }
  if (length < SOLID_LENGTH) return { level: 2, label: "Correct" };
  if (length < VERY_SOLID_LENGTH) return { level: 3, label: "Solide" };
  return { level: 4, label: "Très solide" };
}

export function validateNewPassword(password: string, current: string): string | null {
  const length = passwordLength(password);

  if (length < PASSWORD_MIN_LENGTH) {
    return `Le nouveau mot de passe doit faire au moins ${PASSWORD_MIN_LENGTH} caractères.`;
  }
  if (length > PASSWORD_MAX_LENGTH) {
    return `Le nouveau mot de passe ne doit pas dépasser ${PASSWORD_MAX_LENGTH} caractères.`;
  }
  if (password === current) return "Le nouveau mot de passe doit être différent de l’actuel.";
  return null;
}
