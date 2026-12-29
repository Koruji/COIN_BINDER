import { act, render, screen, userEvent, within } from "@testing-library/react-native";

import Index from "@/app/(tabs)/index";
import { NetworkError } from "@/api/errors";
import { useAuth } from "@/contexts/AuthContext";
import { useCategories } from "@/hooks/useCategories";
import { LOADER_DELAY, LOADER_MIN_DURATION } from "@/hooks/useDelayedFlag";
import { CategoryRow } from "@/types/categories";
import { describeError } from "@/utils/errors";

jest.mock("@/contexts/AuthContext");
jest.mock("@/hooks/useCategories");
jest.mock("expo-router", () => {
  const navigation = { addListener: () => () => {} };
  return { useNavigation: () => navigation };
});
jest.mock("@/utils/period", () => ({
  ...jest.requireActual("@/utils/period"),
  currentPeriod: () => ({ month: 9, year: 2026 }),
}));
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

jest.mock("react-native/Libraries/Utilities/useWindowDimensions", () => ({
  __esModule: true,
  default: jest.fn(),
}));

const mockDimensions = jest.requireMock<{ default: jest.Mock }>(
  "react-native/Libraries/Utilities/useWindowDimensions",
).default;
const setWidth = (width: number, height = 757) =>
  mockDimensions.mockReturnValue({ width, height, scale: 1, fontScale: 1 });

const mockUseCategories = jest.mocked(useCategories);

const categories: CategoryRow[] = [
  {
    id: 1,
    name: "Courses",
    amount: 8690,
    ratio: 0.87,
    month: null,
    expenses: [
      { id: 1, label: "Carrefour", amount: 5430, month: "2026-10" },
      { id: 2, label: "Lidl", amount: 3260, month: "2026-10" },
    ],
  },
  {
    id: 2,
    name: "Abonnements",
    amount: 1349,
    ratio: 0.13,
    month: null,
    expenses: [{ id: 3, label: "Netflix", amount: 1349, month: "2026-10" }],
  },
];

const summary = { month: "2026-10", expenses: 99999, categories_expenses: 12345 };

function waitFor(duration: number) {
  return act(() => {
    jest.advanceTimersByTime(duration);
  });
}

describe("[integration] Index screen + useCategories", () => {
  beforeEach(() => {
    setWidth(390);
    jest.mocked(useAuth).mockReturnValue({
      state: {
        status: "authenticated",
        user: {
          id: 1,
          email: "john@example.com",
          username: "John",
          created_at: "2026-10-01T00:00:00Z",
          password_changed_at: null,
        },
      },
      signIn: jest.fn(),
      signUp: jest.fn(),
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

  test("greets the logged-in user", async () => {
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.getByText("John !")).toBeOnTheScreen();
    expect(screen.getByLabelText("Avatar de John")).toBeOnTheScreen();
  });

  test("puts the cards side by side when the phone is unfolded, without closing anything", async () => {
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });
    const user = userEvent.setup();
    setWidth(340);
    await render(<Index />);
    expect(screen.getByTestId("card-columns")).not.toHaveStyle({ flexDirection: "row" });
    await user.press(screen.getByRole("button", { name: "Next month" }));
    await user.press(
      screen.getByRole("button", { name: "Afficher les dépenses de Courses" }),
    );

    setWidth(700);
    await screen.rerender(<Index />);

    const columns = screen.getByTestId("card-columns");
    expect(columns).toHaveStyle({ flexDirection: "row" });
    for (const column of columns.children) {
      expect(column).toHaveStyle({ width: "50%", flexShrink: 1 });
      expect(column).not.toHaveStyle({ flex: 1 });
    }
    expect(screen.getByLabelText("NOV")).toBeOnTheScreen();
    expect(
      screen.getByRole("button", { name: "Masquer les dépenses de Courses" }),
    ).toBeOnTheScreen();
  });

  test("keeps the summary and the month out of the scrolling area, except on a short screen", async () => {
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });
    await render(<Index />);
    const scroll = () => within(screen.getByTestId("home-scroll"));

    expect(screen.getByText("Résumé du mois")).toBeOnTheScreen();
    expect(scroll().queryByText("Résumé du mois")).not.toBeOnTheScreen();
    expect(scroll().queryByLabelText("OCT")).not.toBeOnTheScreen();
    expect(scroll().getByText("Obligatoire")).toBeOnTheScreen();

    setWidth(915, 412);
    await screen.rerender(<Index />);

    expect(scroll().getByText("Résumé du mois")).toBeOnTheScreen();
    expect(scroll().getByLabelText("OCT")).toBeOnTheScreen();
  });

  test("shows the skeleton and the loading pill while the month is loading", async () => {
    jest.useFakeTimers();
    mockUseCategories.mockReturnValue({
      categories: [],
      summary: null,
      loading: true,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    await waitFor(LOADER_DELAY);

    expect(screen.getByText("Chargement…")).toBeOnTheScreen();
    expect(screen.getByLabelText("Chargement")).toBeOnTheScreen();
    expect(screen.queryByText("Gérer les catégories")).not.toBeOnTheScreen();
    expect(screen.queryByText("…")).not.toBeOnTheScreen();
  });

  test("keeps the previous month on screen when the next one loads quickly", async () => {
    jest.useFakeTimers();
    const loaded = { categories, summary, loading: false, error: null, reload: jest.fn() };
    mockUseCategories.mockReturnValue(loaded);
    const { rerender } = await render(<Index />);

    mockUseCategories.mockReturnValue({ ...loaded, categories: [], summary: null, loading: true });
    await rerender(<Index />);
    await waitFor(LOADER_DELAY / 2);

    expect(screen.getByText("Courses")).toBeOnTheScreen();
    expect(screen.getByText("999,99")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Chargement")).not.toBeOnTheScreen();

    await waitFor(LOADER_DELAY / 2);

    expect(screen.getByText("Chargement…")).toBeOnTheScreen();
    expect(screen.queryByText("Courses")).not.toBeOnTheScreen();
  });

  test("keeps the loaders long enough to avoid a flash", async () => {
    jest.useFakeTimers();
    const loading = { categories: [], summary: null, loading: true, error: null, reload: jest.fn() };
    mockUseCategories.mockReturnValue(loading);
    const { rerender } = await render(<Index />);
    await waitFor(LOADER_DELAY);

    mockUseCategories.mockReturnValue({ ...loading, categories, summary, loading: false });
    await rerender(<Index />);

    expect(screen.getByText("Chargement…")).toBeOnTheScreen();
    expect(screen.queryByText("Courses")).not.toBeOnTheScreen();

    await waitFor(LOADER_MIN_DURATION);

    expect(screen.queryByText("Chargement…")).not.toBeOnTheScreen();
    expect(screen.getByText("Courses")).toBeOnTheScreen();
  });

  test("shows the totals returned by the api", async () => {
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.getByText("2 catégories")).toBeOnTheScreen();
    expect(screen.getByText("Courses")).toBeOnTheScreen();
    expect(screen.getByText("Abonnements")).toBeOnTheScreen();
    expect(screen.getByText("999,99")).toBeOnTheScreen();
    expect(screen.getByText("123,45")).toBeOnTheScreen();
  });

  test("keeps showing the categories while reloading", async () => {
    jest.useFakeTimers();
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: true,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    await waitFor(LOADER_DELAY);

    expect(screen.getByText("Courses")).toBeOnTheScreen();
    expect(screen.getByText("Mise à jour…")).toBeOnTheScreen();
  });

  test("keeps the cards and offers a retry when a refresh fails", async () => {
    const user = userEvent.setup();
    const reload = jest.fn();
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: describeError(new NetworkError()),
      reload,
    });

    await render(<Index />);

    expect(screen.getByText("Courses")).toBeOnTheScreen();
    expect(screen.getByText("999,99")).toBeOnTheScreen();
    expect(screen.queryByText("Données indisponibles")).not.toBeOnTheScreen();

    await user.press(screen.getByText("Mise à jour impossible"));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("shows the error and retries when pressing the button", async () => {
    const user = userEvent.setup();
    const reload = jest.fn();
    mockUseCategories.mockReturnValue({
      categories: [],
      summary: null,
      loading: false,
      error: describeError(new NetworkError()),
      reload,
    });

    await render(<Index />);

    expect(screen.getByText("Données indisponibles")).toBeOnTheScreen();
    expect(screen.getByText("Impossible de joindre le serveur.")).toBeOnTheScreen();
    expect(screen.getByText("Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();
    expect(screen.queryByText("Catégories")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "↻ Réessayer" }));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("displays the data of the selected month and follows the month switcher", async () => {
    const user = userEvent.setup();
    const monthData = (month: string, amount: number) => ({
      categories: [
        {
          id: 1,
          name: "Courses",
          amount,
          ratio: 1,
          month: null,
          expenses: [{ id: 1, label: "Carrefour", amount, month }],
        },
      ],
      summary: { month, expenses: amount, categories_expenses: amount },
      loading: false,
      error: null,
      reload: jest.fn(),
    });
    const octoberData = monthData("2026-10", 5000);
    const novemberData = monthData("2026-11", 3000);
    mockUseCategories.mockImplementation((period) =>
      period.month === 9 ? octoberData : novemberData,
    );

    await render(<Index />);

    expect(screen.getAllByText("50,00").length).toBeGreaterThan(0);
    expect(screen.queryByText("30,00")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Next month" }));

    expect(screen.getAllByText("30,00").length).toBeGreaterThan(0);
    expect(screen.queryByText("50,00")).not.toBeOnTheScreen();
  });

  test("opens the expenses of the pressed category in the dialog", async () => {
    const user = userEvent.setup();
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    await user.press(screen.getByRole("button", { name: "Afficher les dépenses de Courses" }));
    await user.press(screen.getAllByText("Gérer les dépenses")[0]);

    expect(screen.getByText("OCTOBRE 2026")).toBeOnTheScreen();
    expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Supprimer Carrefour" })).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Supprimer Netflix" })).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Fermer" }));

    expect(screen.queryByText("OCTOBRE 2026")).not.toBeOnTheScreen();
  });

  test("opens and closes the manage categories dialog from the manage button", async () => {
    const user = userEvent.setup();
    mockUseCategories.mockReturnValue({
      categories: [],
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.getAllByText("Gérer les catégories")).toHaveLength(1);

    await user.press(screen.getByText("Gérer les catégories"));

    expect(screen.getAllByText("Gérer les catégories")).toHaveLength(2);

    await user.press(screen.getByRole("button", { name: "Fermer" }));

    expect(screen.getAllByText("Gérer les catégories")).toHaveLength(1);
  });

  test("cancels a category deletion when the dialog is closed", async () => {
    const user = userEvent.setup();
    mockUseCategories.mockReturnValue({
      categories,
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    await user.press(screen.getByText("Gérer les catégories"));
    await user.press(screen.getByRole("button", { name: "Supprimer Courses" }));

    expect(screen.getByText(/contient/)).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Fermer" }));
    await user.press(screen.getByText("Gérer les catégories"));

    expect(screen.queryByText(/contient/)).not.toBeOnTheScreen();
    expect(screen.getByText("Catégories existantes")).toBeOnTheScreen();
  });

  test("shows the mandatory category in its own card, apart from the categories", async () => {
    mockUseCategories.mockReturnValue({
      categories: [
        {
          id: 1,
          name: "Obligatoire",
          amount: 36900,
          ratio: 0,
          month: null,
          expenses: [{ id: 1, label: "Loyer", amount: 36900, month: "2026-10" }],
        },
        ...categories,
      ],
      summary,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.getByText("Total dépenses")).toBeOnTheScreen();
    expect(screen.getByText("Loyer")).toBeOnTheScreen();
    expect(screen.getByText("2 catégories")).toBeOnTheScreen();
  });
});
