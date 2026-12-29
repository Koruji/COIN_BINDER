import { userEvent } from "@testing-library/react-native";
import { fireEvent, renderRouter, screen } from "expo-router/testing-library";
import { useState } from "react";
import { Pressable, Text } from "react-native";
import { SafeAreaInsetsContext } from "react-native-safe-area-context";

import History from "@/app/(tabs)/history";
import Household from "@/app/(tabs)/household";
import Settings from "@/app/(tabs)/settings";
import { AppTabs } from "@/components/AppTabs";
import { lightColors as colors } from "@/constants/theme";
import { useSideNav } from "@/hooks/useSideNav";

jest.mock("expo-router/build/testing-library/mocks", () => ({}));
jest.mock("@/hooks/useSideNav");
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({
    state: { status: "authenticated", user: { username: "John", email: "john@example.com" } },
    signOut: jest.fn(),
  }),
}));

const mockUseSideNav = jest.mocked(useSideNav);

function Menu() {
  const [count, setCount] = useState(0);

  return (
    <Pressable accessibilityRole="button" onPress={() => setCount(count + 1)}>
      <Text>Compteur {count}</Text>
    </Pressable>
  );
}

function renderTabs({ hasHousehold, bottom = 0 }: { hasHousehold?: boolean; bottom?: number } = {}) {
  return renderRouter({
    _layout: () => (
      <SafeAreaInsetsContext.Provider value={{ top: 0, right: 0, bottom, left: 0 }}>
        <AppTabs hasHousehold={hasHousehold} />
      </SafeAreaInsetsContext.Provider>
    ),
    index: Menu,
    history: History,
    household: Household,
    settings: Settings,
  });
}

function tab(name: string) {
  return screen.getByRole("tab", { name });
}

function tabNames() {
  return screen.getAllByRole("tab").map((item) => item.props.accessibilityLabel);
}

function tabShape(name: string) {
  return tab(name).children[0];
}

function strip() {
  return screen.getByTestId("nav-strip");
}

beforeEach(() => {
  mockUseSideNav.mockReturnValue(false);
});

describe("AppTabs", () => {
  test("hides the household tab by default", async () => {
    await renderTabs();

    expect(tabNames()).toEqual(["Menu", "Historique", "Paramètres"]);
  });

  test("shows the household tab in third position for an associated user", async () => {
    await renderTabs({ hasHousehold: true });

    expect(tabNames()).toEqual(["Menu", "Historique", "Gestionnaire du foyer", "Paramètres"]);
  });

  test("opens on the menu", async () => {
    const router = await renderTabs();

    expect(router.getPathname()).toBe("/");
    expect(tab("Menu")).toBeSelected();
    expect(tab("Historique")).not.toBeSelected();
  });

  test.each([
    ["Historique", "/history", "Page en maintenance ..."],
    ["Gestionnaire du foyer", "/household", "Page en maintenance ..."],
    ["Paramètres", "/settings", "Fiche perso"],
  ])("opens the %s page", async (name, path, text) => {
    const user = userEvent.setup();
    const router = await renderTabs({ hasHousehold: true });

    await user.press(tab(name));

    expect(router.getPathname()).toBe(path);
    expect(screen.getByText(text)).toBeOnTheScreen();
    expect(tab(name)).toBeSelected();
    expect(tab("Menu")).not.toBeSelected();
  });

  test("keeps the menu state when coming back to it", async () => {
    const user = userEvent.setup();
    const router = await renderTabs();

    await user.press(screen.getByText("Compteur 0"));
    await user.press(tab("Historique"));
    await user.press(tab("Menu"));

    expect(router.getPathname()).toBe("/");
    expect(screen.getByText("Compteur 1")).toBeOnTheScreen();
  });

  test("raises the selected tab in the bottom bar", async () => {
    await renderTabs();

    expect(tabShape("Menu")).toHaveStyle({ height: 54, backgroundColor: colors.text });
    expect(tabShape("Historique")).toHaveStyle({ height: 44, backgroundColor: colors.tab });
  });

  test.each([
    [0, 24],
    [16, 24],
    [34, 34],
    [48, 48],
    [390, 24],
  ])("fits the strip to a safe area of %i", async (bottom, height) => {
    await renderTabs({ bottom });

    expect(strip()).toHaveStyle({ height });
  });

  test("widens the selected tab in the side bar", async () => {
    mockUseSideNav.mockReturnValue(true);

    await renderTabs();

    expect(tabShape("Menu")).toHaveStyle({ width: 74, height: 84, backgroundColor: colors.text });
    expect(tabShape("Historique")).toHaveStyle({ width: 60, height: 84, backgroundColor: colors.tab });
  });

  test("shows the tab name in the side bar while the tab is focused", async () => {
    mockUseSideNav.mockReturnValue(true);
    await renderTabs();

    expect(screen.queryByText("Historique")).not.toBeOnTheScreen();

    await fireEvent(tab("Historique"), "focus");

    expect(screen.getByText("Historique")).toBeOnTheScreen();

    await fireEvent(tab("Historique"), "blur");

    expect(screen.queryByText("Historique")).not.toBeOnTheScreen();
  });

  test("never shows the tab name in the bottom bar", async () => {
    await renderTabs();

    await fireEvent(tab("Historique"), "focus");

    expect(screen.queryByText("Historique")).not.toBeOnTheScreen();
  });
});
