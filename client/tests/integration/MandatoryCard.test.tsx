import { render, screen, userEvent } from "@testing-library/react-native";

import { MandatoryCard } from "@/components/MandatoryCard";
import { ExpenseRow } from "@/types/expenses";

const expenses: ExpenseRow[] = [
  { id: 1, label: "Loyer", amount: 369, month: "2026-10-01T00:00:00Z" },
  { id: 2, label: "Assurance voiture", amount: 88.94, month: "2026-10-01T00:00:00Z" },
];

describe("[integration] MandatoryCard", () => {
  test("shows the title, the expenses and their total", async () => {
    await render(<MandatoryCard expenses={expenses} />);

    expect(screen.getByText("Obligatoire")).toBeOnTheScreen();
    expect(screen.getByText("Total dépenses")).toBeOnTheScreen();
    expect(screen.getByText("457,94")).toBeOnTheScreen();
    expect(screen.getByText("Loyer")).toBeOnTheScreen();
    expect(screen.getByText("369,00")).toBeOnTheScreen();
    expect(screen.getByText("Assurance voiture")).toBeOnTheScreen();
  });

  test("shows a zero total without expenses", async () => {
    await render(<MandatoryCard expenses={[]} />);

    expect(screen.getByText("0,00")).toBeOnTheScreen();
  });

  test("calls onAddExpense from the footer button", async () => {
    const user = userEvent.setup();
    const onAddExpense = jest.fn();
    await render(<MandatoryCard expenses={expenses} onAddExpense={onAddExpense} />);

    await user.press(screen.getByText("+ Ajouter une dépense obligatoire"));

    expect(onAddExpense).toHaveBeenCalledTimes(1);
  });

  test("calls onDeleteExpense with the expense to remove", async () => {
    const user = userEvent.setup();
    const onDeleteExpense = jest.fn();
    await render(<MandatoryCard expenses={expenses} onDeleteExpense={onDeleteExpense} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loyer" }));

    expect(onDeleteExpense).toHaveBeenCalledWith(expenses[0]);
  });
});
