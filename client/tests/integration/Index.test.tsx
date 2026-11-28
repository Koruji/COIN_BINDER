import { render, screen, userEvent } from "@testing-library/react-native";

import Index from "@/app/index";
import { useCategories } from "@/hooks/useCategories";
import { CategoryRow } from "@/types/categories";

jest.mock("@/hooks/useCategories");
jest.mock("react-native-safe-area-context", () => ({
  useSafeAreaInsets: () => ({ top: 0, bottom: 0, left: 0, right: 0 }),
}));

const mockUseCategories = jest.mocked(useCategories);

const categories: CategoryRow[] = [
  {
    id: 1,
    name: "Courses",
    expenses: [
      { id: 1, label: "Carrefour", amount: 5430, month: "2026-10" },
      { id: 2, label: "Lidl", amount: 3260, month: "2026-10" },
    ],
  },
  { id: 2, name: "Abonnements", expenses: [{ id: 3, label: "Netflix", amount: 1349, month: "2026-10" }] },
];

describe("[integration] Index screen + useCategories", () => {
  test("shows a loader while the categories are loading", async () => {
    mockUseCategories.mockReturnValue({
      categories: [],
      loading: true,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.queryByText("Catégories")).not.toBeOnTheScreen();
  });

  test("shows the categories and the computed total of the expenses", async () => {
    mockUseCategories.mockReturnValue({
      categories,
      loading: false,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.getByText("2 catégories")).toBeOnTheScreen();
    expect(screen.getByText("Courses")).toBeOnTheScreen();
    expect(screen.getByText("Abonnements")).toBeOnTheScreen();
    expect(screen.getAllByText("100,39").length).toBeGreaterThan(0);
  });

  test("keeps showing the categories while reloading", async () => {
    mockUseCategories.mockReturnValue({
      categories,
      loading: true,
      error: null,
      reload: jest.fn(),
    });

    await render(<Index />);

    expect(screen.getByText("Courses")).toBeOnTheScreen();
  });

  test("shows the error and retries when pressing the button", async () => {
    const user = userEvent.setup();
    const reload = jest.fn();
    mockUseCategories.mockReturnValue({
      categories: [],
      loading: false,
      error: "ressource introuvable",
      reload,
    });

    await render(<Index />);

    expect(screen.getByText("ressource introuvable")).toBeOnTheScreen();
    expect(screen.queryByText("Catégories")).not.toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Réessayer" }));

    expect(reload).toHaveBeenCalledTimes(1);
  });

  test("only counts the expenses of the displayed month and follows the month switcher", async () => {
    const user = userEvent.setup();
    mockUseCategories.mockReturnValue({
      categories: [
        {
          id: 1,
          name: "Courses",
          expenses: [
            { id: 1, label: "Carrefour", amount: 5000, month: "2026-10" },
            { id: 2, label: "Lidl", amount: 3000, month: "2026-11" },
          ],
        },
      ],
      loading: false,
      error: null,
      reload: jest.fn(),
    });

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

  test("shows the mandatory category in its own card, apart from the categories", async () => {
    mockUseCategories.mockReturnValue({
      categories: [
        {
          id: 1,
          name: "Obligatoire",
          expenses: [{ id: 1, label: "Loyer", amount: 36900, month: "2026-10" }],
        },
        ...categories,
      ],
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
