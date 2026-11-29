import { render, screen, userEvent } from "@testing-library/react-native";

import { MandatoryCard } from "@/components/MandatoryCard";
import { ExpenseRow } from "@/types/expenses";

const expenses: ExpenseRow[] = [
  { id: 1, label: "Loyer", amount: 36900, month: "2026-10" },
  { id: 2, label: "Assurance voiture", amount: 8894, month: "2026-10" },
];

describe("[integration] MandatoryCard", () => {
  test("shows the title, the expenses and the total it receives", async () => {
    await render(<MandatoryCard expenses={expenses} total={99999} />);

    expect(screen.getByText("Obligatoire")).toBeOnTheScreen();
    expect(screen.getByText("Total dépenses")).toBeOnTheScreen();
    expect(screen.getByText("999,99")).toBeOnTheScreen();
    expect(screen.getByText("Loyer")).toBeOnTheScreen();
    expect(screen.getByText("369,00")).toBeOnTheScreen();
    expect(screen.getByText("Assurance voiture")).toBeOnTheScreen();
  });

  test("shows a zero total without expenses", async () => {
    await render(<MandatoryCard expenses={[]} total={0} />);

    expect(screen.getByText("0,00")).toBeOnTheScreen();
  });

  test("calls onAddExpense from the footer button", async () => {
    const user = userEvent.setup();
    const onAddExpense = jest.fn();
    await render(<MandatoryCard expenses={expenses} total={45794} onAddExpense={onAddExpense} />);

    await user.press(screen.getByText("+ Ajouter une dépense obligatoire"));

    expect(onAddExpense).toHaveBeenCalledTimes(1);
  });

  test("calls onDeleteExpense with the expense to remove", async () => {
    const user = userEvent.setup();
    const onDeleteExpense = jest.fn();
    await render(<MandatoryCard expenses={expenses} total={45794} onDeleteExpense={onDeleteExpense} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loyer" }));

    expect(onDeleteExpense).toHaveBeenCalledWith(expenses[0]);
  });
});
