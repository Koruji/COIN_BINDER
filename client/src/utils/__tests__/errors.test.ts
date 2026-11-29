import { ApiError, NetworkError, TimeoutError } from "@/api/errors";
import { actionErrorMessage, describeError, retryLabel } from "../errors";

describe("describeError", () => {
  it.each([
    [new NetworkError(), "offline"],
    [new TimeoutError(), "timeout"],
    [new ApiError(404, "ressource introuvable"), "missing"],
    [new ApiError(409, "Une catégorie porte déjà ce nom"), "input"],
    [new ApiError(500, "Une erreur interne est survenue"), "server"],
    [new Error("boom"), "server"],
    ["nope", "server"],
  ])("classifies %p as %s", (error, kind) => {
    expect(describeError(error).kind).toBe(kind);
  });
});

describe("actionErrorMessage", () => {
  it("says what failed, why and what to do", () => {
    expect(actionErrorMessage(describeError(new NetworkError()), "Échec.", "Non confirmé.")).toBe(
      "Échec. Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.",
    );
  });

  it("does not claim the action failed after a timeout", () => {
    expect(actionErrorMessage(describeError(new TimeoutError()), "Échec.", "Non confirmé.")).toBe(
      "Non confirmé. Le serveur met trop de temps à répondre. Vérifie la liste avant de réessayer.",
    );
  });

  it("keeps the api message for an invalid input", () => {
    const error = describeError(new ApiError(400, "Catégorie inconnue"));

    expect(actionErrorMessage(error, "Échec.", "Non confirmé.")).toBe("Catégorie inconnue");
  });
});

describe("retryLabel", () => {
  it.each([
    [null, "Supprimer"],
    [describeError(new ApiError(400, "invalide")), "Supprimer"],
    [describeError(new ApiError(404, "ressource introuvable")), "Actualiser"],
    [describeError(new NetworkError()), "↻ Réessayer"],
  ])("returns the label matching %p", (error, label) => {
    expect(retryLabel(error, "Supprimer")).toBe(label);
  });
});
