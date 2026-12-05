import { act, render, screen, userEvent } from "@testing-library/react-native";

import { ApiError, NetworkError } from "@/api/errors";
import { createExpense, deleteExpense, updateExpense } from "@/api/expenses";
import { ManageExpenses } from "@/components/ManageExpenses";
import { LOADER_DELAY } from "@/hooks/useDelayedFlag";
import { CategoryRow } from "@/types/categories";

jest.mock("@/api/expenses");

const mockCreateExpense = jest.mocked(createExpense);
const mockDeleteExpense = jest.mocked(deleteExpense);
const mockUpdateExpense = jest.mocked(updateExpense);

const period = { month: 10, year: 2026 };

const category: CategoryRow = {
  id: 2,
  name: "CIVIC",
  amount: 15700,
  ratio: 1,
  month: null,
  expenses: [
    { id: 10, label: "Essence", amount: 5700, month: "2026-11" },
    { id: 11, label: "Garage", amount: 10000, month: "2026-11" },
  ],
};

const warning = "La dépense « Essence » de 57,00 sera définitivement supprimée.";

function waitFor(duration: number) {
  return act(() => {
    jest.advanceTimersByTime(duration);
  });
}

describe("[integration] ManageExpenses", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    mockDeleteExpense.mockReset();
  });

  test("shows the count, the month, the total and the expenses", async () => {
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

    expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
    expect(screen.getByText("NOVEMBRE 2026")).toBeOnTheScreen();
    expect(screen.getByText("157,00")).toBeOnTheScreen();
    expect(screen.getByText("Essence")).toBeOnTheScreen();
    expect(screen.getByText("57,00")).toBeOnTheScreen();
    expect(screen.getByText("Garage")).toBeOnTheScreen();
    expect(screen.getByText("100,00")).toBeOnTheScreen();
  });

  test("shows a Ponctuelle tag on the count line of a one-month category only", async () => {
    const { rerender } = await render(
      <ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />,
    );

    expect(screen.queryByText("Ponctuelle")).not.toBeOnTheScreen();

    const oneMonth = { ...category, month: "2026-11" };
    await rerender(
      <ManageExpenses category={oneMonth} categories={[oneMonth]} period={period} onChanged={jest.fn()} />,
    );

    expect(screen.getByText("Ponctuelle")).toBeOnTheScreen();
    expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
  });

  test("shows the empty state without expenses", async () => {
    await render(
      <ManageExpenses
        category={{ ...category, amount: 0, expenses: [] }}
        categories={[category]}
        period={period}
        onChanged={jest.fn()}
      />,
    );

    expect(screen.getByText("0 dépense")).toBeOnTheScreen();
    expect(screen.getByText("0,00")).toBeOnTheScreen();
    expect(screen.getByText("Aucune dépense de saisie")).toBeOnTheScreen();
  });

  test("shows the pending expense while it is being added, even in an empty category", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup();
    mockCreateExpense.mockReturnValue(new Promise(() => {}));
    await render(
      <ManageExpenses
        category={{ ...category, amount: 0, expenses: [] }}
        categories={[category]}
        period={period}
        onChanged={jest.fn()}
      />,
    );

    await user.type(screen.getByLabelText("Libellé de la dépense"), "Péage");
    await user.type(screen.getByLabelText("Montant de la dépense"), "12");
    await user.press(screen.getByRole("button", { name: "Ajouter la dépense" }));

    await waitFor(LOADER_DELAY);

    expect(screen.getByText("Péage")).toBeOnTheScreen();
    expect(screen.getByText("Ajout…")).toBeOnTheScreen();
    expect(screen.queryByText("Aucune dépense de saisie")).not.toBeOnTheScreen();
  });

  test("shows the loader in the confirmation while deleting", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup();
    mockDeleteExpense.mockReturnValue(new Promise(() => {}));
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));

    await waitFor(LOADER_DELAY);

    expect(screen.getByText("Suppression…")).toBeOnTheScreen();
    expect(screen.getByLabelText("Chargement")).toBeOnTheScreen();
  });

  test("shows no loader when the deletion takes less than the delay", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup();
    mockDeleteExpense.mockReturnValue(new Promise(() => {}));
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(LOADER_DELAY / 2);

    expect(screen.queryByText("Suppression…")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Chargement")).not.toBeOnTheScreen();
  });

  test("asks for a confirmation and deletes nothing when cancelled", async () => {
    const user = userEvent.setup();
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));

    expect(screen.getByText(warning)).toBeOnTheScreen();
    expect(mockDeleteExpense).not.toHaveBeenCalled();

    await user.press(screen.getByRole("button", { name: "Annuler" }));

    expect(screen.queryByText(warning)).not.toBeOnTheScreen();
    expect(mockDeleteExpense).not.toHaveBeenCalled();
  });

  test("deletes the expense once confirmed", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockDeleteExpense.mockResolvedValue(undefined);
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));

    expect(mockDeleteExpense).toHaveBeenCalledWith(10);
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(warning)).not.toBeOnTheScreen();
  });

  test("keeps the confirmation open with the error when the deletion fails", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockDeleteExpense.mockRejectedValue(new NetworkError());
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));

    expect(screen.getByText("Suppression impossible. Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "↻ Réessayer" })).toBeOnTheScreen();
    expect(screen.getByText(warning)).toBeOnTheScreen();
    expect(onChanged).not.toHaveBeenCalled();
  });

  test("closes the confirmation and refreshes when the expense no longer exists", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockDeleteExpense.mockRejectedValue(new ApiError(404, "ressource introuvable"));
    await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));
    await user.press(screen.getByRole("button", { name: "Actualiser" }));

    expect(mockDeleteExpense).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(warning)).not.toBeOnTheScreen();
  });

  describe("editing an expense", () => {
    beforeEach(() => {
      mockUpdateExpense.mockReset();
    });

    test("loads the expense in the form and marks its row as being edited", async () => {
      const user = userEvent.setup();
      await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

      await user.press(screen.getByRole("button", { name: "Modifier Essence" }));

      expect(screen.getByText("Modifier la dépense")).toBeOnTheScreen();
      expect(screen.getByLabelText("Libellé de la dépense")).toHaveDisplayValue("Essence");
      expect(screen.getByLabelText("Montant de la dépense")).toHaveDisplayValue("57,00");
      expect(screen.getByText("En modification")).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Supprimer Essence" })).not.toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Modifier Garage" })).toBeOnTheScreen();
    });

    test("restores the row when the edit is cancelled", async () => {
      const user = userEvent.setup();
      await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

      await user.press(screen.getByRole("button", { name: "Modifier Essence" }));
      await user.press(screen.getByRole("button", { name: "Annuler la modification" }));

      expect(screen.queryByText("En modification")).not.toBeOnTheScreen();
      expect(screen.getByText("Nouvelle dépense")).toBeOnTheScreen();
      expect(screen.getByRole("button", { name: "Supprimer Essence" })).toBeOnTheScreen();
    });

    test("saves the change, leaves the edit mode and reloads", async () => {
      const user = userEvent.setup();
      const onChanged = jest.fn();
      mockUpdateExpense.mockResolvedValue({} as never);
      await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={onChanged} />);

      await user.press(screen.getByRole("button", { name: "Modifier Essence" }));
      await user.clear(screen.getByLabelText("Libellé de la dépense"));
      await user.type(screen.getByLabelText("Libellé de la dépense"), "Plein");
      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      expect(mockUpdateExpense).toHaveBeenCalledWith(10, { label: "Plein", amount: 5700 });
      expect(onChanged).toHaveBeenCalledTimes(1);
      expect(screen.queryByText("En modification")).not.toBeOnTheScreen();
      expect(screen.getByText("Nouvelle dépense")).toBeOnTheScreen();
    });

    test("shows the edited row with the loader while the change is being saved", async () => {
      jest.useFakeTimers();
      const user = userEvent.setup();
      mockUpdateExpense.mockReturnValue(new Promise(() => {}));
      await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={jest.fn()} />);

      await user.press(screen.getByRole("button", { name: "Modifier Essence" }));
      await user.clear(screen.getByLabelText("Libellé de la dépense"));
      await user.type(screen.getByLabelText("Libellé de la dépense"), "Plein");
      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      await waitFor(LOADER_DELAY);

      expect(screen.getByText("Modification…")).toBeOnTheScreen();
      expect(screen.getByLabelText("Chargement")).toBeOnTheScreen();
      expect(screen.queryByText("Ajout…")).not.toBeOnTheScreen();
      expect(screen.getAllByText("Plein")).toHaveLength(1);
    });

    test("refreshes the list and shows the error when the expense no longer exists", async () => {
      const user = userEvent.setup();
      const onChanged = jest.fn();
      mockUpdateExpense.mockRejectedValue(new ApiError(404, "ressource introuvable"));
      await render(<ManageExpenses category={category} categories={[category]} period={period} onChanged={onChanged} />);

      await user.press(screen.getByRole("button", { name: "Modifier Essence" }));
      await user.press(screen.getByRole("button", { name: "Enregistrer la modification" }));

      expect(
        screen.getByText(
          "Modification impossible. Cet élément n’existe plus. Actualise pour voir les données à jour.",
        ),
      ).toBeOnTheScreen();
      expect(onChanged).toHaveBeenCalledTimes(1);
      expect(screen.queryByText("En modification")).not.toBeOnTheScreen();
      expect(screen.getByText("Nouvelle dépense")).toBeOnTheScreen();
    });
  });

  describe("changing the category of an expense", () => {
    const food: CategoryRow = {
      id: 3,
      name: "FOOD",
      amount: 0,
      ratio: 0,
      month: null,
      expenses: [],
    };
    const categories = [category, food];
    const changeButton = { name: "Changer la catégorie de Essence" };
    const moveToFood = { name: "Déplacer vers FOOD" };

    function renderManage(onChanged = jest.fn(), list = categories) {
      return render(
        <ManageExpenses
          category={category}
          categories={list}
          period={period}
          onChanged={onChanged}
        />,
      );
    }

    beforeEach(() => {
      mockUpdateExpense.mockReset();
    });

    test("lists the other categories and not the current one", async () => {
      const user = userEvent.setup();
      await renderManage();

      await user.press(screen.getByRole("button", changeButton));

      expect(screen.getByRole("button", moveToFood)).toBeOnTheScreen();
      expect(screen.queryByRole("button", { name: "Déplacer vers CIVIC" })).not.toBeOnTheScreen();
    });

    test("moves the expense with the same label and amount, then reloads", async () => {
      const user = userEvent.setup();
      const onChanged = jest.fn();
      mockUpdateExpense.mockResolvedValue({} as never);
      await renderManage(onChanged);

      await user.press(screen.getByRole("button", changeButton));
      await user.press(screen.getByRole("button", moveToFood));

      expect(mockUpdateExpense).toHaveBeenCalledWith(10, {
        label: "Essence",
        amount: 5700,
        category_id: 3,
      });
      expect(onChanged).toHaveBeenCalledTimes(1);
      expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
    });

    test("moves nothing when cancelled", async () => {
      const user = userEvent.setup();
      await renderManage();

      await user.press(screen.getByRole("button", changeButton));
      await user.press(screen.getByRole("button", { name: "Annuler le déplacement" }));

      expect(mockUpdateExpense).not.toHaveBeenCalled();
      expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
    });

    test("shows an error and keeps the expense when the target category no longer exists", async () => {
      const user = userEvent.setup();
      const onChanged = jest.fn();
      mockUpdateExpense.mockRejectedValue(new ApiError(404, "ressource introuvable"));
      await renderManage(onChanged);

      await user.press(screen.getByRole("button", changeButton));
      await user.press(screen.getByRole("button", moveToFood));

      expect(
        screen.getByText(
          "Déplacement impossible. Cet élément n’existe plus. Actualise pour voir les données à jour.",
        ),
      ).toBeOnTheScreen();
      expect(onChanged).toHaveBeenCalledTimes(1);
      expect(screen.getByText(/Essence/)).toBeOnTheScreen();
    });

    test("shows the network error without reloading", async () => {
      const user = userEvent.setup();
      const onChanged = jest.fn();
      mockUpdateExpense.mockRejectedValue(new NetworkError());
      await renderManage(onChanged);

      await user.press(screen.getByRole("button", changeButton));
      await user.press(screen.getByRole("button", moveToFood));

      expect(
        screen.getByText(
          "Déplacement impossible. Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.",
        ),
      ).toBeOnTheScreen();
      expect(onChanged).not.toHaveBeenCalled();
    });

    test("says so when there is no other category", async () => {
      const user = userEvent.setup();
      await renderManage(jest.fn(), [category]);

      await user.press(screen.getByRole("button", changeButton));

      expect(screen.getByText("Aucune autre catégorie disponible")).toBeOnTheScreen();
    });
  });
});
