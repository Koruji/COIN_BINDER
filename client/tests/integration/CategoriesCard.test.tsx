import { render, screen, userEvent } from "@testing-library/react-native";

import { CategoriesCard } from "@/components/CategoriesCard";
import { CategoryRow } from "@/types/categories";

const categories: CategoryRow[] = [
  {
    id: 1,
    name: "CIVIC",
    amount: 24682,
    ratio: 0.45,
    month: null,
    expenses: [
      { id: 1, label: "Assurance voiture", amount: 6894, month: "2026-10" },
      { id: 2, label: "Assurance voiture", amount: 8894, month: "2026-10" },
      { id: 3, label: "Assurance voiture", amount: 8894, month: "2026-10" },
    ],
  },
  {
    id: 2,
    name: "Sorties, events",
    amount: 20000,
    ratio: 0.37,
    month: null,
    expenses: [{ id: 1, label: "Concert", amount: 20000, month: "2026-10" }],
  },
  {
    id: 3,
    name: "Vêtements",
    amount: 10000,
    ratio: 0.18,
    month: null,
    expenses: [{ id: 1, label: "Veste", amount: 10000, month: "2026-10" }],
  },
];

describe("[integration] CategoriesCard + CategoryBar", () => {
  test("shows the number of categories and the total it receives", async () => {
    await render(<CategoriesCard categories={categories} total={99999} />);

    expect(screen.getByText("Catégories")).toBeOnTheScreen();
    expect(screen.getByText("3 catégories")).toBeOnTheScreen();
    expect(screen.getByText("999,99")).toBeOnTheScreen();
  });

  test("shows one bar per category with its own amount", async () => {
    await render(<CategoriesCard categories={categories} total={54682} />);

    expect(screen.getByText("CIVIC")).toBeOnTheScreen();
    expect(screen.getByText("246,82")).toBeOnTheScreen();
    expect(screen.getByText("Sorties, events")).toBeOnTheScreen();
    expect(screen.getByText("Vêtements")).toBeOnTheScreen();
  });

  test("expands a category from its arrow", async () => {
    const user = userEvent.setup();
    await render(<CategoriesCard categories={categories} total={54682} />);

    await user.press(
      screen.getByRole("button", { name: "Afficher les dépenses de Vêtements" }),
    );

    expect(
      screen.getByRole("button", { name: "Masquer les dépenses de Vêtements" }),
    ).toBeExpanded();
  });

  test("calls onManageExpenses with the id and name of the pressed category", async () => {
    const user = userEvent.setup();
    const onManageExpenses = jest.fn();
    await render(<CategoriesCard categories={categories} total={54682} onManageExpenses={onManageExpenses} />);

    await user.press(
      screen.getByRole("button", { name: "Afficher les dépenses de Sorties, events" }),
    );
    await user.press(screen.getAllByText("Gérer les dépenses")[1]);

    expect(onManageExpenses).toHaveBeenCalledWith({ id: 2, name: "Sorties, events" });
  });

  test("shows a singular label and a zero total when there are no expenses", async () => {
    await render(<CategoriesCard categories={[{ id: 1, name: "Vide", amount: 0, ratio: 0, month: null, expenses: [] }]} total={0} />);

    expect(screen.getByText("1 catégorie")).toBeOnTheScreen();
    expect(screen.getAllByText("0,00")).toHaveLength(2);
  });

  test("announces a one-month category as such, and only that one", async () => {
    const withOneMonth: CategoryRow[] = [
      ...categories,
      { id: 4, name: "Cadeaux", amount: 5000, ratio: 0.1, month: "2026-12", expenses: [] },
    ];
    await render(<CategoriesCard categories={withOneMonth} total={59682} />);

    expect(screen.getByLabelText("Cadeaux, catégorie ponctuelle")).toBeOnTheScreen();
    expect(screen.queryByLabelText("CIVIC, catégorie ponctuelle")).not.toBeOnTheScreen();
  });

  test("shows the month tag next to the name of a one-month category only", async () => {
    const withOneMonth: CategoryRow[] = [
      ...categories,
      { id: 4, name: "Cadeaux", amount: 5000, ratio: 0.1, month: "2026-12", expenses: [] },
    ];
    await render(<CategoriesCard categories={withOneMonth} total={59682} />);

    expect(screen.getAllByText("Déc. 2026")).toHaveLength(1);
  });

  test("shows the empty state with a manage button when there is no category", async () => {
    const onManageCategories = jest.fn();
    const user = userEvent.setup();
    await render(<CategoriesCard categories={[]} total={0} onManageCategories={onManageCategories} />);

    expect(screen.getByText("Aucune catégorie de saisie")).toBeOnTheScreen();
    expect(screen.queryByText("0 catégorie")).not.toBeOnTheScreen();

    await user.press(screen.getByText("Gérer les catégories"));

    expect(onManageCategories).toHaveBeenCalledTimes(1);
  });
});
