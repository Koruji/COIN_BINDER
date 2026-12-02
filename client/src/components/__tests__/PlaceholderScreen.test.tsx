import { render, screen } from "@testing-library/react-native";

import { PlaceholderScreen } from "../PlaceholderScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("@/hooks/useScale", () => ({
  useScale: () => 1,
  scaled: (value: number, scale: number) => Math.round(value * scale * 100) / 100,
}));

describe("PlaceholderScreen", () => {
  test("displays the logo", async () => {
    await render(<PlaceholderScreen />);

    expect(screen.getByLabelText("Coin Binder")).toBeOnTheScreen();
  });

  test("displays the maintenance message", async () => {
    await render(<PlaceholderScreen />);

    expect(screen.getByText("Page en maintenance ...")).toBeOnTheScreen();
    expect(
      screen.getByText(/De nouveaux classeurs\s*seront bientôt à votre portée !/),
    ).toBeOnTheScreen();
  });

  test("places the logo below the top safe area", async () => {
    await render(<PlaceholderScreen />);

    expect(screen.getByLabelText("Coin Binder")).toHaveStyle({ top: 59 });
  });
});
