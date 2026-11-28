import { render, screen, userEvent } from "@testing-library/react-native";

import { createExpense } from "@/api/expenses";
import { AddExpenseForm } from "@/components/AddExpenseForm";

jest.mock("@/api/expenses");

const mockCreateExpense = jest.mocked(createExpense);

async function fill(label: string, amount: string) {
  const user = userEvent.setup();
  if (label) await user.type(screen.getByLabelText("Libellé de la dépense"), label);
  if (amount) await user.type(screen.getByLabelText("Montant de la dépense"), amount);
  await user.press(screen.getByRole("button", { name: "Ajouter la dépense" }));
  return user;
}

describe("[integration] AddExpenseForm", () => {
  beforeEach(() => {
    mockCreateExpense.mockReset();
  });

  test.each([
    ["", "89", "Le libellé est obligatoire"],
    ["   ", "89", "Le libellé est obligatoire"],
    ["Courses", "", "Le montant saisi doit être supérieur à 0."],
    ["Courses", "0", "Le montant saisi doit être supérieur à 0."],
    ["Courses", "-5", "Le montant saisi doit être supérieur à 0."],
    ["Courses", "89,999", "Le montant ne doit pas avoir plus de 2 chiffres après la virgule."],
    ["Courses", "abc", "Le montant saisi n'est pas valide."],
  ])("shows an error and creates nothing for %j and %j", async (label, amount, message) => {
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={jest.fn()} />);

    await fill(label, amount);

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(mockCreateExpense).not.toHaveBeenCalled();
  });

  test("clears the error when a field changes", async () => {
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={jest.fn()} />);
    const user = await fill("", "");

    await user.type(screen.getByLabelText("Montant de la dépense"), "1");

    expect(screen.queryByText("Le libellé est obligatoire")).not.toBeOnTheScreen();
  });

  test("creates the expense in cents for the category and month, then empties the fields", async () => {
    const onCreated = jest.fn();
    mockCreateExpense.mockResolvedValue({} as never);
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={onCreated} />);

    await fill("  Courses ", "89€");

    expect(mockCreateExpense).toHaveBeenCalledWith({
      category_id: 2,
      month: "2026-11",
      label: "Courses",
      amount: 8900,
    });
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("");
    expect(screen.getByLabelText("Montant de la dépense")).toHaveDisplayValue("");
  });

  test("shows the api error and keeps the input when the creation fails", async () => {
    const onCreated = jest.fn();
    mockCreateExpense.mockRejectedValue(new Error("Catégorie inconnue"));
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={onCreated} />);

    await fill("Courses", "13,49");

    expect(screen.getByText("Catégorie inconnue")).toBeOnTheScreen();
    expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("Courses");
    expect(screen.getByLabelText("Montant de la dépense")).toHaveDisplayValue("13,49");
    expect(onCreated).not.toHaveBeenCalled();
  });
});
