import { render, screen } from "@testing-library/react-native";

import { PlaceholderScreen } from "../PlaceholderScreen";

jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 47, bottom: 0, left: 0, right: 0 }),
}));

describe("PlaceholderScreen", () => {
  test.each(["Historique", "Gestionnaire du foyer", "Paramètres"])(
    "displays the %s page title",
    async (title) => {
      await render(<PlaceholderScreen title={title} />);

      expect(screen.getByText(title)).toBeOnTheScreen();
    },
  );

  test("displays the maintenance message", async () => {
    await render(<PlaceholderScreen title="Historique" />);

    expect(screen.getByText("Page en maintenance...")).toBeOnTheScreen();
    expect(
      screen.getByText("De nouveaux classeurs seront bientôt à votre portée."),
    ).toBeOnTheScreen();
  });

  test("places the title below the top safe area", async () => {
    await render(<PlaceholderScreen title="Historique" />);

    expect(screen.getByText("Historique")).toHaveStyle({ top: 71 });
  });
});
