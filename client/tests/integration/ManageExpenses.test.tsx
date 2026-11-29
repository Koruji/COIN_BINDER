import { act, render, screen, userEvent } from "@testing-library/react-native";

import { ApiError, NetworkError } from "@/api/errors";
import { createExpense, deleteExpense } from "@/api/expenses";
import { ManageExpenses } from "@/components/ManageExpenses";
import { LOADER_DELAY } from "@/hooks/useDelayedFlag";
import { CategoryRow } from "@/types/categories";

jest.mock("@/api/expenses");

const mockCreateExpense = jest.mocked(createExpense);
const mockDeleteExpense = jest.mocked(deleteExpense);

const period = { month: 10, year: 2026 };

const category: CategoryRow = {
  id: 2,
  name: "CIVIC",
  amount: 15700,
  ratio: 1,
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
    await render(<ManageExpenses category={category} period={period} onChanged={jest.fn()} />);

    expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
    expect(screen.getByText("NOVEMBRE 2026")).toBeOnTheScreen();
    expect(screen.getByText("157,00")).toBeOnTheScreen();
    expect(screen.getByText("Essence")).toBeOnTheScreen();
    expect(screen.getByText("57,00")).toBeOnTheScreen();
    expect(screen.getByText("Garage")).toBeOnTheScreen();
    expect(screen.getByText("100,00")).toBeOnTheScreen();
  });

  test("shows the empty state without expenses", async () => {
    await render(
      <ManageExpenses
        category={{ ...category, amount: 0, expenses: [] }}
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
    await render(<ManageExpenses category={category} period={period} onChanged={jest.fn()} />);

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
    await render(<ManageExpenses category={category} period={period} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));
    await waitFor(LOADER_DELAY / 2);

    expect(screen.queryByText("Suppression…")).not.toBeOnTheScreen();
    expect(screen.queryByLabelText("Chargement")).not.toBeOnTheScreen();
  });

  test("asks for a confirmation and deletes nothing when cancelled", async () => {
    const user = userEvent.setup();
    await render(<ManageExpenses category={category} period={period} onChanged={jest.fn()} />);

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
    await render(<ManageExpenses category={category} period={period} onChanged={onChanged} />);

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
    await render(<ManageExpenses category={category} period={period} onChanged={onChanged} />);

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
    await render(<ManageExpenses category={category} period={period} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Essence" }));
    await user.press(screen.getByRole("button", { name: "Supprimer" }));
    await user.press(screen.getByRole("button", { name: "Actualiser" }));

    expect(mockDeleteExpense).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText(warning)).not.toBeOnTheScreen();
  });
});
