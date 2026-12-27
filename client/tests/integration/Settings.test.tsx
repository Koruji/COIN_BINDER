import { render, screen, userEvent } from "@testing-library/react-native";

import Settings from "@/app/(tabs)/settings";
import { NetworkError } from "@/api/errors";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext");
jest.mock("react-native-safe-area-context", () =>
  require("react-native-safe-area-context/jest/mock").default,
);

const signOut = jest.fn();

beforeEach(() => {
  signOut.mockReset();
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "anonymous" },
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut,
    rename: jest.fn(),
    retry: jest.fn(),
  });
});

const pressLogOut = () =>
  userEvent.setup().press(screen.getByRole("button", { name: "Se déconnecter" }));

describe("Settings", () => {
  test("logs the user out", async () => {
    await render(<Settings />);

    await pressLogOut();

    expect(signOut).toHaveBeenCalled();
  });

  test("says so when the logout fails", async () => {
    signOut.mockRejectedValue(new NetworkError());
    await render(<Settings />);

    await pressLogOut();

    expect(screen.getByRole("alert")).toHaveTextContent(/Déconnexion impossible/);
  });
});
