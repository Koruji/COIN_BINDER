import { ApiError, NetworkError, TimeoutError } from "@/api/errors";

export type ErrorKind = "offline" | "timeout" | "server" | "missing" | "input";

export type AppError = {
  kind: ErrorKind;
  text: string;
  advice: string | null;
};

const ERRORS: Record<Exclude<ErrorKind, "input">, AppError> = {
  offline: {
    kind: "offline",
    text: "Impossible de joindre le serveur.",
    advice: "Vérifie ta connexion puis réessaie.",
  },
  timeout: {
    kind: "timeout",
    text: "Le serveur met trop de temps à répondre.",
    advice: "Réessaie dans quelques instants.",
  },
  server: {
    kind: "server",
    text: "Le serveur a rencontré un problème.",
    advice: "Réessaie dans quelques instants.",
  },
  missing: {
    kind: "missing",
    text: "Cet élément n’existe plus.",
    advice: "Actualise pour voir les données à jour.",
  },
};

export function describeError(error: unknown): AppError {
  if (error instanceof NetworkError) return ERRORS.offline;
  if (error instanceof TimeoutError) return ERRORS.timeout;
  if (error instanceof ApiError) {
    if (error.status === 404) return ERRORS.missing;
    if (error.status < 500) return { kind: "input", text: error.message, advice: null };
  }
  return ERRORS.server;
}

export function errorMessage({ text, advice }: AppError) {
  return advice ? `${text} ${advice}` : text;
}

export function errorDetail(error: AppError) {
  return error.kind === "timeout"
    ? `${error.text} Vérifie la liste avant de réessayer.`
    : errorMessage(error);
}

export function actionErrorMessage(error: AppError, failed: string, unconfirmed: string) {
  if (error.kind === "input") return error.text;
  return `${error.kind === "timeout" ? unconfirmed : failed} ${errorDetail(error)}`;
}

export function inputError(text: string): AppError {
  return { kind: "input", text, advice: null };
}

export function retryLabel(error: AppError | null, label: string, retry = "Réessayer") {
  if (!error || error.kind === "input") return label;
  return error.kind === "missing" ? "Actualiser" : `↻ ${retry}`;
}
