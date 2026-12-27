import { userEvent } from "@testing-library/react-native";
import { renderRouter, screen } from "expo-router/testing-library";

import History from "@/app/(tabs)/history";
import Index from "@/app/(tabs)/index";
import Settings from "@/app/(tabs)/settings";
import { AppTabs } from "@/components/AppTabs";
import { useCategories } from "@/hooks/useCategories";

jest.mock("expo-router/build/testing-library/mocks", () => ({}));
jest.mock("@/hooks/useCategories");
jest.mock("@/hooks/useSideNav", () => ({ useSideNav: () => false }));
jest.mock("@/contexts/AuthContext", () => ({
  useAuth: () => ({ state: { status: "anonymous" }, signOut: jest.fn() }),
}));

const mockUseCategories = jest.mocked(useCategories);

function renderApp(today: Date) {
  jest.useFakeTimers();
  jest.setSystemTime(today);
  return renderRouter({
    _layout: () => <AppTabs />,
    index: Index,
    history: History,
    settings: Settings,
  });
}

function tab(name: string) {
  return screen.getByRole("tab", { name });
}

function lastRequestedPeriod() {
  return mockUseCategories.mock.lastCall?.[0];
}

function expectShownMonth(month: string, year: string) {
  expect(screen.getByLabelText(month)).toBeOnTheScreen();
  expect(screen.getByLabelText(year)).toBeOnTheScreen();
}

beforeEach(() => {
  mockUseCategories.mockReturnValue({
    categories: [],
    summary: { month: "2026-11", expenses: 0, categories_expenses: 0 },
    loading: false,
    error: null,
    reload: jest.fn(),
  });
});

afterEach(() => {
  jest.useRealTimers();
});

describe("month shown by the menu", () => {
  test.each([
    [new Date(2026, 10, 30), "NOV", "2026", { month: 10, year: 2026 }],
    [new Date(2027, 0, 1), "JAN", "2027", { month: 0, year: 2027 }],
  ])("opens on the month of %s", async (today, month, year, period) => {
    await renderApp(today);

    expectShownMonth(month, year);
    expect(lastRequestedPeriod()).toEqual(period);
  });

  test("goes back to the current month when the menu tab is pressed from another page", async () => {
    await renderApp(new Date(2026, 10, 30));
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    await user.press(screen.getByRole("button", { name: "Previous month" }));

    expectShownMonth("OCT", "2026");

    await user.press(tab("Historique"));
    await user.press(tab("Menu"));

    expectShownMonth("NOV", "2026");
    expect(lastRequestedPeriod()).toEqual({ month: 10, year: 2026 });
  });

  test("goes back to the current month when the menu tab is pressed on the menu", async () => {
    await renderApp(new Date(2026, 10, 30));
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    await user.press(screen.getByRole("button", { name: "Next month" }));

    expectShownMonth("DEC", "2026");

    await user.press(tab("Menu"));

    expectShownMonth("NOV", "2026");
  });

  test("keeps the chosen month when another tab is pressed", async () => {
    await renderApp(new Date(2026, 10, 30));
    const user = userEvent.setup({ advanceTimers: jest.advanceTimersByTime });

    await user.press(screen.getByRole("button", { name: "Previous month" }));
    await user.press(tab("Historique"));
    await user.press(tab("Paramètres"));

    expect(lastRequestedPeriod()).toEqual({ month: 9, year: 2026 });
  });
});
