import { render, screen, userEvent } from "@testing-library/react-native";

import { ApiError, NetworkError, TimeoutError } from "@/api/errors";
import { createExpense, updateExpense } from "@/api/expenses";
import { AddExpenseForm } from "@/components/AddExpenseForm";

jest.mock("@/api/expenses");

const mockCreateExpense = jest.mocked(createExpense);
const mockUpdateExpense = jest.mocked(updateExpense);

const editing = { id: 10, label: "Essence", amount: 5700, month: "2026-11" };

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
    mockCreateExpense.mockRejectedValue(new ApiError(400, "Catégorie inconnue"));
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={onCreated} />);

    await fill("Courses", "13,49");

    expect(screen.getByText("Catégorie inconnue")).toBeOnTheScreen();
    expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("Courses");
    expect(screen.getByLabelText("Montant de la dépense")).toHaveDisplayValue("13,49");
    expect(onCreated).not.toHaveBeenCalled();
  });

  test("turns the add button into a retry button when the server cannot be reached", async () => {
    const onCreated = jest.fn();
    mockCreateExpense.mockRejectedValueOnce(new NetworkError());
    mockCreateExpense.mockResolvedValue({} as never);
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={onCreated} />);
    const user = await fill("Courses", "13,49");

    expect(screen.getByText("Dépense non ajoutée. Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Réessayer l’ajout de la dépense" }));

    expect(mockCreateExpense).toHaveBeenCalledTimes(2);
    expect(onCreated).toHaveBeenCalledTimes(1);
    expect(screen.getByRole("button", { name: "Ajouter la dépense" })).toBeOnTheScreen();
  });

  test("reloads the data and asks to check the list after a timeout", async () => {
    const onCreated = jest.fn();
    mockCreateExpense.mockRejectedValue(new TimeoutError());
    await render(<AddExpenseForm categoryId={2} month="2026-11" onCreated={onCreated} />);

    await fill("Courses", "13,49");

    expect(screen.getByText(/^Ajout non confirmé.+Vérifie la liste avant de réessayer.$/)).toBeOnTheScreen();
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  describe("when editing an expense", () => {
    beforeEach(() => {
      mockUpdateExpense.mockReset();
    });

    test("fills the form with the expense and shows the edit button", async () => {
      await render(
        <AddExpenseForm categoryId={2} month="2026-11" onCreated={jest.fn()} editing={editing} />,
      );

      expect(screen.getByText("Modifier la dépense")).toBeOnTheScreen();
      expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("Essence");
      expect(screen.getByLabelText("Montant de la dépense")).toHaveDisplayValue("57,00");
      expect(screen.getByRole("button", { name: "Enregistrer la modification" })).toBeOnTheScreen();
    });

    test("updates the expense in cents without creating one, then ends the edit", async () => {
      const onCreated = jest.fn();
      const onEditEnd = jest.fn();
      mockUpdateExpense.mockResolvedValue({} as never);
      const user = userEvent.setup();
      await render(
        <AddExpenseForm
          categoryId={2}
          month="2026-11"
          onCreated={onCreated}
          editing={editing}
          onEditEnd={onEditEnd}
        />,
      );

      await user.clear(screen.getByLabelText("Montant de la dépense"));
      await user.type(screen.getByLabelText("Montant de la dépense"), "64,10");
      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      expect(mockUpdateExpense).toHaveBeenCalledWith(10, { label: "Essence", amount: 6410 });
      expect(mockCreateExpense).not.toHaveBeenCalled();
      expect(onCreated).toHaveBeenCalledTimes(1);
      expect(onEditEnd).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("");
    });

    test("applies the creation rules and updates nothing when the input is invalid", async () => {
      const user = userEvent.setup();
      await render(
        <AddExpenseForm categoryId={2} month="2026-11" onCreated={jest.fn()} editing={editing} />,
      );

      await user.clear(screen.getByLabelText("Libellé de la dépense"));
      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      expect(screen.getByText("Le libellé est obligatoire")).toBeOnTheScreen();
      expect(mockUpdateExpense).not.toHaveBeenCalled();
    });

    test("empties the form, reloads and shows the error when the expense no longer exists", async () => {
      const onCreated = jest.fn();
      const onEditEnd = jest.fn();
      mockUpdateExpense.mockRejectedValue(new ApiError(404, "ressource introuvable"));
      const user = userEvent.setup();
      await render(
        <AddExpenseForm
          categoryId={2}
          month="2026-11"
          onCreated={onCreated}
          editing={editing}
          onEditEnd={onEditEnd}
        />,
      );

      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      expect(
        screen.getByText(
          "Modification impossible. Cet élément n’existe plus. Actualise pour voir les données à jour.",
        ),
      ).toBeOnTheScreen();
      expect(onCreated).toHaveBeenCalledTimes(1);
      expect(onEditEnd).toHaveBeenCalledTimes(1);
      expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("");
    });

    test("turns the edit button into a retry button when the server cannot be reached", async () => {
      mockUpdateExpense.mockRejectedValueOnce(new NetworkError());
      mockUpdateExpense.mockResolvedValue({} as never);
      const user = userEvent.setup();
      await render(
        <AddExpenseForm categoryId={2} month="2026-11" onCreated={jest.fn()} editing={editing} />,
      );

      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      expect(
        screen.getByText("Modification impossible. Impossible de joindre le serveur. Vérifie ta connexion puis réessaie."),
      ).toBeOnTheScreen();

      await user.press(screen.getByRole("button", { name: "Réessayer la modification de la dépense" }));

      expect(mockUpdateExpense).toHaveBeenCalledTimes(2);
    });

    test("empties the form and ends the edit when cancelled", async () => {
      const onEditEnd = jest.fn();
      const user = userEvent.setup();
      await render(
        <AddExpenseForm
          categoryId={2}
          month="2026-11"
          onCreated={jest.fn()}
          editing={editing}
          onEditEnd={onEditEnd}
        />,
      );

      await user.press(screen.getByRole("button", { name: "Annuler la modification" }));

      expect(onEditEnd).toHaveBeenCalledTimes(1);
      expect(mockUpdateExpense).not.toHaveBeenCalled();
      expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("");
    });
  });
});
