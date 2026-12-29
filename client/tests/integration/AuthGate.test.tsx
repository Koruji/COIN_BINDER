import { render, screen, userEvent } from "@testing-library/react-native";

import { AuthGate } from "@/components/AuthGate";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext");
jest.mock("@/components/AppTabs", () => {
  const { Text } = require("react-native");
  return { AppTabs: () => <Text>Application</Text> };
});
jest.mock("@/components/LoginScreen", () => {
  const { Text } = require("react-native");
  return { LoginScreen: () => <Text>Connexion</Text> };
});

const mockUseAuth = jest.mocked(useAuth);
const retry = jest.fn();
const user = { id: 1, email: "john@example.com", username: "John", created_at: "2026-10-01T00:00:00Z", password_changed_at: null };

function renderGate(state: ReturnType<typeof useAuth>["state"]) {
  mockUseAuth.mockReturnValue({
    state,
    retry,
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    rename: jest.fn(),
    changePassword: jest.fn(),
    removeAccount: jest.fn(),
  });

  return render(<AuthGate />);
}

describe("AuthGate", () => {
  test("shows the application to a logged-in user", async () => {
    await renderGate({ status: "authenticated", user });

    expect(screen.getByText("Application")).toBeOnTheScreen();
  });

  test("shows only the login screen without a session", async () => {
    await renderGate({ status: "anonymous" });

    expect(screen.getByText("Connexion")).toBeOnTheScreen();
    expect(screen.queryByText("Application")).not.toBeOnTheScreen();
  });

  test("shows no data while the session is being checked", async () => {
    await renderGate({ status: "loading" });

    expect(screen.queryByText("Application")).not.toBeOnTheScreen();
    expect(screen.queryByText("Connexion")).not.toBeOnTheScreen();
  });

  test("offers to retry when the API cannot be reached", async () => {
    await renderGate({
      status: "unavailable",
      error: { kind: "offline", text: "Hors ligne", advice: null },
    });

    await userEvent.setup().press(screen.getByRole("button"));

    expect(retry).toHaveBeenCalled();
  });
});
