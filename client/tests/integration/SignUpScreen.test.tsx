import { act, render, screen, userEvent } from "@testing-library/react-native";

import { ApiError } from "@/api/errors";
import { AuthScreens } from "@/components/AuthScreens";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext");
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock").default,
);

const PASSWORD = "im-a-password";
const HINT = "12 caractères minimum";

const signUp = jest.fn();

beforeEach(() => {
  jest.useFakeTimers();
  signUp.mockReset();
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "anonymous" },
    signIn: jest.fn(),
    signUp,
    signOut: jest.fn(),
    rename: jest.fn(),
    changePassword: jest.fn(),
    removeAccount: jest.fn(),
    retry: jest.fn(),
  });
});

afterEach(() => {
  jest.useRealTimers();
});

async function openSignUp() {
  const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });
  await render(<AuthScreens />);
  await user.press(screen.getByRole("button", { name: "Créer un compte" }));

  return user;
}

const pause = () => act(async () => jest.advanceTimersByTime(1000));
const confirmation = () => screen.queryByLabelText("Confirmer le mot de passe");

describe("SignUpScreen", () => {
  test("shows the length rule only while the password is too short", async () => {
    const user = await openSignUp();
    expect(screen.queryByText(HINT)).toBeNull();

    await user.type(screen.getByLabelText("Mot de passe"), "short");
    expect(screen.getByText(HINT)).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Mot de passe"), "but-longer");
    await pause();
    expect(screen.queryByText(HINT)).toBeNull();
  });

  test("asks for the confirmation once the typing stops on a valid password", async () => {
    const user = await openSignUp();

    await user.type(screen.getByLabelText("Mot de passe"), "short");
    await pause();
    expect(confirmation()).toBeNull();

    await user.type(screen.getByLabelText("Mot de passe"), "but-longer");
    expect(confirmation()).toBeNull();
    await pause();
    expect(confirmation()).toBeOnTheScreen();

    await user.clear(screen.getByLabelText("Mot de passe"));
    await pause();
    expect(confirmation()).toBeNull();
  });

  test("signs up with two identical passwords only", async () => {
    const user = await openSignUp();
    await user.type(screen.getByLabelText("Adresse e-mail"), " john@example.com ");
    await user.type(screen.getByLabelText("Identifiant"), " John ");
    await user.type(screen.getByLabelText("Mot de passe"), PASSWORD);
    await pause();

    await user.type(confirmation()!, "im-a-pass");
    await user.press(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(screen.getByRole("alert")).toHaveTextContent(/ne correspondent pas/);
    expect(signUp).not.toHaveBeenCalled();

    await user.type(confirmation()!, "word");
    await user.press(screen.getByRole("button", { name: "Créer mon compte" }));
    expect(signUp).toHaveBeenCalledWith({
      email: "john@example.com",
      username: "John",
      password: PASSWORD,
    });
  });

  test.each([
    ["   ", /obligatoires/],
    ["a".repeat(31), /30 caractères/],
  ])("refuses the username %j before calling the API", async (username, message) => {
    const user = await openSignUp();
    await user.type(screen.getByLabelText("Adresse e-mail"), "john@example.com");
    await user.type(screen.getByLabelText("Identifiant"), username);
    await user.type(screen.getByLabelText("Mot de passe"), PASSWORD);

    await user.press(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(signUp).not.toHaveBeenCalled();
  });

  test.each([
    [409, "Un compte existe déjà avec cette adresse e-mail"],
    [429, "Trop de tentatives. Réessaie dans 60 minutes."],
  ])("shows the API message of a %i", async (status, message) => {
    signUp.mockRejectedValue(new ApiError(status, message));
    const user = await openSignUp();
    await user.type(screen.getByLabelText("Adresse e-mail"), "john@example.com");
    await user.type(screen.getByLabelText("Identifiant"), "John");
    await user.type(screen.getByLabelText("Mot de passe"), PASSWORD);
    await pause();
    await user.type(confirmation()!, PASSWORD);

    await user.press(screen.getByRole("button", { name: "Créer mon compte" }));

    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });

  test("goes back to the login screen", async () => {
    const user = await openSignUp();

    await user.press(screen.getByRole("button", { name: "Se connecter" }));

    expect(screen.getByRole("header")).toHaveTextContent("Connexion");
  });
});
