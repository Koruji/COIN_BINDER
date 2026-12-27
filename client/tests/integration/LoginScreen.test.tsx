import { render, screen, userEvent } from "@testing-library/react-native";

import { ApiError } from "@/api/errors";
import { LoginScreen } from "@/components/LoginScreen";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext");
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock").default,
);

const signIn = jest.fn();

beforeEach(() => {
  signIn.mockReset();
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "anonymous" },
    signIn,
    signUp: jest.fn(),
    signOut: jest.fn(),
    rename: jest.fn(),
    changePassword: jest.fn(),
    retry: jest.fn(),
  });
});

async function fillAndSubmit(email: string, password: string) {
  const user = userEvent.setup();
  await user.type(screen.getByLabelText("Adresse e-mail"), email);
  await user.type(screen.getByLabelText("Mot de passe"), password);
  await user.press(screen.getByRole("button", { name: "Se connecter" }));
}

describe("LoginScreen", () => {
  test("signs in with the typed credentials", async () => {
    await render(<LoginScreen onSignUp={jest.fn()} />);

    await fillAndSubmit("john@example.com", "im-a-password");

    expect(signIn).toHaveBeenCalledWith({
      email: "john@example.com",
      password: "im-a-password",
    });
  });

  test.each([
    [401, "Adresse e-mail ou mot de passe incorrect"],
    [429, "Trop de tentatives. Réessaie dans 15 minutes."],
  ])("shows the API message of a %i", async (status, message) => {
    signIn.mockRejectedValue(new ApiError(status, message));
    await render(<LoginScreen onSignUp={jest.fn()} />);

    await fillAndSubmit("john@example.com", "wrong");

    expect(screen.getByRole("alert")).toHaveTextContent(message);
  });

  test("asks for both fields before calling the API", async () => {
    await render(<LoginScreen onSignUp={jest.fn()} />);

    await userEvent.setup().press(screen.getByRole("button", { name: "Se connecter" }));

    expect(screen.getByRole("alert")).toHaveTextContent(/obligatoires/);
    expect(signIn).not.toHaveBeenCalled();
  });

  test("hides the password until asked to show it", async () => {
    await render(<LoginScreen onSignUp={jest.fn()} />);

    expect(screen.getByLabelText("Mot de passe").props.secureTextEntry).toBe(true);

    await userEvent
      .setup()
      .press(screen.getByRole("button", { name: "Afficher le mot de passe" }));

    expect(screen.getByLabelText("Mot de passe").props.secureTextEntry).toBe(false);
  });
});
