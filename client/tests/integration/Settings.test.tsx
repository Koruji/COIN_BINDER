import { act, render, screen, userEvent } from "@testing-library/react-native";

import Settings from "@/app/(tabs)/settings";
import { ApiError, NetworkError } from "@/api/errors";
import { useAuth } from "@/contexts/AuthContext";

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
const user = { id: 1, email: "john@example.com", username: "John", created_at: "2026-10-01T00:00:00Z", password_changed_at: null };

beforeEach(() => {
  signOut.mockReset();
  rename.mockReset();
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "authenticated", user },
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut,
    rename,
    changePassword: jest.fn(),
    retry: jest.fn(),
  });
});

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
