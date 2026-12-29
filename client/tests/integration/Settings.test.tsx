import { act, render, screen, userEvent } from "@testing-library/react-native";

import Settings from "@/app/(tabs)/settings";
import { ApiError, NetworkError } from "@/api/errors";
import { useAuth } from "@/contexts/AuthContext";
import type { User } from "@/types/user";

jest.mock("@/contexts/AuthContext");
jest.mock("expo-constants", () => ({
  __esModule: true,
  default: { expoConfig: { version: "1.2.3" } },
}));
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock").default,
);

const signOut = jest.fn();
const rename = jest.fn();
const changePassword = jest.fn();
const removeAccount = jest.fn();
const user = { id: 1, email: "john@example.com", username: "John", created_at: "2026-10-01T00:00:00Z", password_changed_at: null };

beforeEach(() => {
  signOut.mockReset();
  rename.mockReset();
  changePassword.mockReset();
  removeAccount.mockReset();
  logInAs(user);
});

function logInAs(account: User) {
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "authenticated", user: account },
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut,
    rename,
    changePassword,
    removeAccount,
    retry: jest.fn(),
  });
}

const press = (name: string) =>
  userEvent.setup().press(screen.getByRole("button", { name }));

const input = () => screen.getByLabelText("Identifiant");

async function openForm() {
  await render(<Settings />);
  await press("Modifier l’identifiant");
}

async function fill(username: string) {
  const typing = userEvent.setup();
  await typing.clear(input());
  if (username) await typing.type(input(), username);
}

describe("[integration] Settings", () => {
  test("shows the username and the email of the account", async () => {
    await render(<Settings />);

    expect(screen.getByText("John")).toBeOnTheScreen();
    expect(screen.getByText("john@example.com")).toBeOnTheScreen();
  });

  test("links to the privacy page and to the contact address", async () => {
    await render(<Settings />);

    expect(
      screen.getByRole("link", { name: /Confidentialité et mentions légales/ }),
    ).toBeOnTheScreen();
    expect(screen.getByRole("link", { name: /contact@coinbinder\.fr/ })).toBeOnTheScreen();
  });

  test("offers to download the data", async () => {
    await render(<Settings />);

    expect(screen.getByRole("button", { name: /Télécharger mes données/ })).toBeOnTheScreen();
  });

  test("renames the user and closes the dialog", async () => {
    await openForm();
    expect(input()).toHaveDisplayValue("John");

    await fill(" Koruji ");
    await press("Enregistrer");

    expect(rename).toHaveBeenCalledWith("Koruji");
    expect(screen.queryByLabelText("Identifiant")).not.toBeOnTheScreen();
  });

  test("does not call the API when the username is unchanged", async () => {
    await openForm();

    await press("Enregistrer");

    expect(rename).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Identifiant")).not.toBeOnTheScreen();
  });

  test.each([
    ["", /obligatoire/],
    ["a".repeat(31), /30 caractères/],
  ])("rejects the username %p without calling the API", async (username, message) => {
    await openForm();

    await fill(username);
    await press("Enregistrer");

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(rename).not.toHaveBeenCalled();
  });

  test.each([
    [new NetworkError(), /Impossible de joindre le serveur/],
    [new ApiError(400, "Refusé par le serveur"), /Refusé par le serveur/],
  ])("keeps the text and allows a retry after a failure", async (failure, message) => {
    rename.mockRejectedValueOnce(failure);
    await openForm();
    await fill("Koruji");

    await press("Enregistrer");
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(input()).toHaveDisplayValue("Koruji");

    await press("Enregistrer");
    expect(rename).toHaveBeenCalledTimes(2);
    expect(screen.queryByLabelText("Identifiant")).not.toBeOnTheScreen();
  });

  test("sends the new username only once", async () => {
    let finish = () => {};
    rename.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await openForm();
    await fill("Koruji");

    await press("Enregistrer");
    await press("Enregistrer");

    expect(rename).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  test("shows when the password was changed, only after a first change", async () => {
    await render(<Settings />);
    expect(screen.getByText("Mot de passe")).toBeOnTheScreen();
    expect(screen.queryByText(/Modifié le/)).toBeNull();

    logInAs({ ...user, password_changed_at: "2026-12-27T12:00:00Z" });
    await screen.rerender(<Settings />);

    expect(screen.getByText("Modifié le 27 décembre 2026")).toBeOnTheScreen();
  });

  test("changes the password and closes the dialog", async () => {
    const typing = userEvent.setup();
    await render(<Settings />);
    await press("Modifier le mot de passe");

    await typing.type(screen.getByLabelText("Mot de passe actuel"), "im-a-password");
    await typing.type(screen.getByLabelText("Nouveau mot de passe"), "a-new-password");
    await typing.type(
      screen.getByLabelText("Confirmer le nouveau mot de passe"),
      "a-new-password",
    );
    await press("Mettre à jour");

    expect(changePassword).toHaveBeenCalledTimes(1);
    expect(screen.queryByLabelText("Mot de passe actuel")).not.toBeOnTheScreen();
  });

  test("asks for the password before deleting the account", async () => {
    await render(<Settings />);
    expect(screen.queryByLabelText("Mot de passe")).toBeNull();

    await press("Supprimer mon compte Efface aussi tes catégories et tes dépenses");
    expect(removeAccount).not.toHaveBeenCalled();

    await userEvent.setup().type(screen.getByLabelText("Mot de passe"), "im-a-password");
    await press("Supprimer définitivement");

    expect(removeAccount).toHaveBeenCalledWith("im-a-password");
  });

  test("shows the version of the application", async () => {
    await render(<Settings />);

    expect(screen.getByText(/COIN BINDER/)).toHaveTextContent(/v1\.2\.3$/);
  });

  test("logs the user out", async () => {
    await render(<Settings />);

    await press("Se déconnecter");

    expect(signOut).toHaveBeenCalled();
  });

  test("says so when the logout fails", async () => {
    signOut.mockRejectedValue(new NetworkError());
    await render(<Settings />);

    await press("Se déconnecter");

    expect(screen.getByRole("alert")).toHaveTextContent(/Déconnexion impossible/);
  });
});
