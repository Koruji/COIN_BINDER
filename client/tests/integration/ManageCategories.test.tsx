import { act, render, screen, userEvent } from "@testing-library/react-native";

import { createCategory, deleteCategory, updateCategory } from "@/api/categories";
import { ApiError, NetworkError } from "@/api/errors";
import { updateExpense } from "@/api/expenses";
import { ManageCategories } from "@/components/ManageCategories";
import { LOADER_DELAY } from "@/hooks/useDelayedFlag";
import { CategoryRow } from "@/types/categories";

jest.mock("@/api/categories");
jest.mock("@/api/expenses");

const mockCreateCategory = jest.mocked(createCategory);
const mockDeleteCategory = jest.mocked(deleteCategory);
const mockUpdateCategory = jest.mocked(updateCategory);
const mockUpdateExpense = jest.mocked(updateExpense);

const october = { month: 9, year: 2026 };
const november = { month: 10, year: 2026 };
const december = { month: 11, year: 2026 };

const oneOtherMonth = "1 dépense sur un autre mois sera aussi concernée par ce choix.";
const twoOtherMonths = "2 dépenses sur d'autres mois seront aussi concernées par ce choix.";

const categories: CategoryRow[] = [
  { id: 1, name: "Obligatoire", amount: 0, ratio: 0, month: null, expenses: [] },
  {
    id: 2,
    name: "Loisirs",
    amount: 1200,
    ratio: 1,
    month: null,
    expenses: [
      { id: 10, label: "Cinéma", amount: 1200, month: "2026-10" },
      { id: 11, label: "Concert", amount: 4000, month: "2026-11" },
    ],
  },
  { id: 3, name: "Vide", amount: 0, ratio: 0, month: null, expenses: [] },
];

function waitFor(duration: number) {
  return act(() => {
    jest.advanceTimersByTime(duration);
  });
}

describe("[integration] ManageCategories", () => {
  afterEach(() => {
    jest.useRealTimers();
  });

  beforeEach(() => {
    jest.resetAllMocks();
    mockDeleteCategory.mockResolvedValue(undefined);
  });

  test("lists the categories with their expense count, without the mandatory one", async () => {
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    expect(screen.getByText("Loisirs")).toBeOnTheScreen();
    expect(screen.getByText("2 dépenses")).toBeOnTheScreen();
    expect(screen.getByText("Vide")).toBeOnTheScreen();
    expect(screen.getByText("0 dépense")).toBeOnTheScreen();
    expect(screen.queryByText("Obligatoire")).not.toBeOnTheScreen();
  });

  test("shows the month of a one-month category only", async () => {
    await render(
      <ManageCategories
        period={december}
        categories={[...categories, { id: 4, name: "Cadeaux", amount: 0, ratio: 0, month: "2026-12", expenses: [] }]}
        onChanged={jest.fn()}
      />,
    );

    expect(screen.getByText("Cadeaux")).toBeOnTheScreen();
    expect(screen.getByText("Déc. 2026")).toBeOnTheScreen();
    expect(screen.getAllByText("Déc. 2026")).toHaveLength(1);
  });

  test("creates a one-month category on the displayed month", async () => {
    const user = userEvent.setup();
    mockCreateCategory.mockResolvedValue({ id: 5, user_id: 1, label: "Cadeaux", amount: 0, month: "2026-12", created_at: "2026-12-01T00:00:00Z" });
    await render(<ManageCategories period={december} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("radio", { name: "Ponctuelle" }));
    await user.type(screen.getByLabelText("Nom de la catégorie"), "Cadeaux");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Cadeaux", month: "2026-12" });
  });

  test("renames a category in place and refreshes the list", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockUpdateCategory.mockResolvedValue({ id: 2, user_id: 1, label: "Sorties", amount: 0, month: null, created_at: "" });
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Renommer Loisirs" }));

    expect(screen.getByText("En modification")).toBeOnTheScreen();
    expect(screen.getByLabelText("Nouveau nom de Loisirs")).toHaveDisplayValue("Loisirs");

    await user.clear(screen.getByLabelText("Nouveau nom de Loisirs"));
    await user.type(screen.getByLabelText("Nouveau nom de Loisirs"), "  Sorties ");
    await user.press(screen.getByRole("button", { name: "Valider le nouveau nom de Loisirs" }));

    expect(mockUpdateCategory).toHaveBeenCalledWith(2, { label: "Sorties" });
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("En modification")).not.toBeOnTheScreen();
  });

  test("cancels a rename without calling the API", async () => {
    const user = userEvent.setup();
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Renommer Loisirs" }));
    await user.type(screen.getByLabelText("Nouveau nom de Loisirs"), "x");
    await user.press(screen.getByRole("button", { name: "Annuler la modification de Loisirs" }));

    expect(mockUpdateCategory).not.toHaveBeenCalled();
    expect(screen.getByText("Loisirs")).toBeOnTheScreen();
    expect(screen.queryByLabelText("Nouveau nom de Loisirs")).not.toBeOnTheScreen();
  });

  test("closes the rename without calling the API when the name is unchanged", async () => {
    const user = userEvent.setup();
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Renommer Loisirs" }));
    await user.press(screen.getByRole("button", { name: "Valider le nouveau nom de Loisirs" }));

    expect(mockUpdateCategory).not.toHaveBeenCalled();
    expect(screen.queryByLabelText("Nouveau nom de Loisirs")).not.toBeOnTheScreen();
  });

  test("refuses a blank or reserved name without calling the API", async () => {
    const user = userEvent.setup();
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Renommer Loisirs" }));
    await user.clear(screen.getByLabelText("Nouveau nom de Loisirs"));
    await user.press(screen.getByRole("button", { name: "Valider le nouveau nom de Loisirs" }));

    expect(screen.getByText("Le nom de la catégorie est obligatoire")).toBeOnTheScreen();

    await user.type(screen.getByLabelText("Nouveau nom de Loisirs"), "obligatoire");
    await user.press(screen.getByRole("button", { name: "Valider le nouveau nom de Loisirs" }));

    expect(screen.getByText("Le nom « Obligatoire » est réservé")).toBeOnTheScreen();
    expect(mockUpdateCategory).not.toHaveBeenCalled();
  });

  test("keeps the rename open and shows the API message when the name is already used", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockUpdateCategory.mockRejectedValue(new ApiError(409, "Une catégorie porte déjà ce nom"));
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Renommer Loisirs" }));
    await user.clear(screen.getByLabelText("Nouveau nom de Loisirs"));
    await user.type(screen.getByLabelText("Nouveau nom de Loisirs"), "Vide");
    await user.press(screen.getByRole("button", { name: "Valider le nouveau nom de Loisirs" }));

    expect(screen.getByText("Une catégorie porte déjà ce nom")).toBeOnTheScreen();
    expect(screen.getByLabelText("Nouveau nom de Loisirs")).toBeOnTheScreen();
    expect(onChanged).not.toHaveBeenCalled();
  });

  test("deletes a category without expenses directly", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Vide" }));

    expect(mockDeleteCategory).toHaveBeenCalledWith(3);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test("asks what to do with the expenses before deleting a non empty category", async () => {
    const user = userEvent.setup();
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));

    expect(screen.getByText(/contient/)).toBeOnTheScreen();
    expect(screen.getByText(/2 dépenses/)).toBeOnTheScreen();
    expect(screen.queryByRole("button", { name: "Annuler" })).not.toBeOnTheScreen();
    expect(mockDeleteCategory).not.toHaveBeenCalled();
  });

  test.each([
    ["octobre", october, oneOtherMonth],
    ["novembre", november, oneOtherMonth],
    ["décembre", december, twoOtherMonths],
  ])("warns about the expenses of other months when displaying %s", async (_, period, warning) => {
    const user = userEvent.setup();
    await render(<ManageCategories period={period} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));

    expect(screen.getByRole("alert")).toHaveTextContent(warning);
    expect(mockDeleteCategory).not.toHaveBeenCalled();
  });

  test("shows no warning when every expense is in the displayed month", async () => {
    const user = userEvent.setup();
    const octoberOnly = categories.map((category) => ({
      ...category,
      expenses: category.expenses.filter((expense) => expense.month === "2026-10"),
    }));
    await render(<ManageCategories period={october} categories={octoberOnly} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));

    expect(screen.getByText(/contient/)).toBeOnTheScreen();
    expect(screen.queryByRole("alert")).not.toBeOnTheScreen();
  });

  test("moves the expenses to the mandatory category then deletes the category", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockUpdateExpense.mockResolvedValue({} as never);
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));
    await user.press(screen.getByRole("button", { name: "Déplacer vers Obligatoire" }));

    expect(mockCreateCategory).not.toHaveBeenCalled();
    expect(mockUpdateExpense).toHaveBeenCalledWith(10, { label: "Cinéma", amount: 1200, category_id: 1 });
    expect(mockUpdateExpense).toHaveBeenCalledWith(11, { label: "Concert", amount: 4000, category_id: 1 });
    expect(mockDeleteCategory).toHaveBeenCalledWith(2);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test("creates the mandatory category when it does not exist yet", async () => {
    const user = userEvent.setup();
    mockCreateCategory.mockResolvedValue({
      id: 99,
      user_id: 1,
      label: "Obligatoire",
      amount: 0,
      month: null,
      created_at: "2026-10-01T00:00:00Z",
    });
    mockUpdateExpense.mockResolvedValue({} as never);
    await render(<ManageCategories period={october} categories={categories.slice(1)} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));
    await user.press(screen.getByRole("button", { name: "Déplacer vers Obligatoire" }));

    expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Obligatoire" });
    expect(mockUpdateExpense).toHaveBeenCalledWith(10, expect.objectContaining({ category_id: 99 }));
  });

  test("keeps the category when moving an expense fails", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockUpdateExpense.mockRejectedValue(new NetworkError());
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));
    await user.press(screen.getByRole("button", { name: "Déplacer vers Obligatoire" }));

    expect(
      screen.getByText(
        "Déplacement non terminé : une partie des dépenses a pu être déplacée. Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.",
      ),
    ).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "↻ Réessayer le déplacement" })).toBeOnTheScreen();
    expect(screen.getByRole("button", { name: "Supprimer les dépenses" })).toBeOnTheScreen();
    expect(mockDeleteCategory).not.toHaveBeenCalled();
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test("retries an empty category deletion from its row", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockDeleteCategory.mockRejectedValueOnce(new NetworkError());
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Vide" }));

    expect(screen.getByText("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Échec · Réessayer : Vide" }));

    expect(mockDeleteCategory).toHaveBeenCalledTimes(2);
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).not.toBeOnTheScreen();
  });

  test("keeps only the message of the latest failed action", async () => {
    const user = userEvent.setup();
    mockCreateCategory.mockRejectedValue(new NetworkError());
    mockDeleteCategory.mockRejectedValue(new NetworkError());
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Abonnements");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));
    await user.press(screen.getByRole("button", { name: "Supprimer Vide" }));

    expect(screen.queryByText("Échec de l’ajout")).not.toBeOnTheScreen();
    expect(screen.getAllByText(/Impossible de joindre le serveur/)).toHaveLength(1);

    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(screen.queryByText("Échec · Réessayer")).not.toBeOnTheScreen();
    expect(screen.getAllByText(/Impossible de joindre le serveur/)).toHaveLength(1);
  });

  test("refreshes instead of retrying when the category no longer exists", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockDeleteCategory.mockRejectedValue(new ApiError(404, "ressource introuvable"));
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Vide" }));
    await user.press(screen.getByRole("button", { name: "Échec · Actualiser : Vide" }));

    expect(mockDeleteCategory).toHaveBeenCalledTimes(1);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test("shows a failed row that retries the category creation", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    mockCreateCategory.mockRejectedValueOnce(new NetworkError());
    mockCreateCategory.mockResolvedValue({} as never);
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Abonnements");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(screen.getByText("Échec de l’ajout")).toBeOnTheScreen();
    expect(screen.getByText("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();

    await user.press(screen.getByRole("button", { name: "Réessayer l’ajout de Abonnements" }));

    expect(mockCreateCategory).toHaveBeenCalledTimes(2);
    expect(onChanged).toHaveBeenCalledTimes(1);
    expect(screen.queryByText("Échec de l’ajout")).not.toBeOnTheScreen();
  });

  test("deletes the category with its expenses when asked", async () => {
    const user = userEvent.setup();
    const onChanged = jest.fn();
    await render(<ManageCategories period={october} categories={categories} onChanged={onChanged} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));
    await user.press(screen.getByRole("button", { name: "Supprimer les dépenses" }));

    expect(mockUpdateExpense).not.toHaveBeenCalled();
    expect(mockDeleteCategory).toHaveBeenCalledWith(2);
    expect(onChanged).toHaveBeenCalledTimes(1);
  });

  test("shows the pending category while it is being created", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup();
    mockCreateCategory.mockReturnValue(new Promise(() => {}));
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Abonnements");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    await waitFor(LOADER_DELAY);

    expect(screen.getByText("Abonnements")).toBeOnTheScreen();
    expect(screen.getByText("Ajout…")).toBeOnTheScreen();
  });

  test("shows the loader on the row of an empty category being deleted", async () => {
    jest.useFakeTimers();
    const user = userEvent.setup();
    mockDeleteCategory.mockReturnValue(new Promise(() => {}));
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Vide" }));

    await waitFor(LOADER_DELAY);

    expect(screen.getAllByText("Suppression…")).toHaveLength(1);
  });

  test.each([
    ["Déplacer vers Obligatoire", "Déplacement…", "Supprimer les dépenses"],
    ["Supprimer les dépenses", "Suppression…", "Déplacer vers Obligatoire"],
  ])("shows the loader in the chosen button after pressing %s", async (choice, busy, other) => {
    jest.useFakeTimers();
    const user = userEvent.setup();
    mockUpdateExpense.mockReturnValue(new Promise(() => {}));
    mockDeleteCategory.mockReturnValue(new Promise(() => {}));
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Supprimer Loisirs" }));
    await user.press(screen.getByRole("button", { name: choice }));

    await waitFor(LOADER_DELAY);

    expect(screen.getByText(busy)).toBeOnTheScreen();
    expect(screen.getByText(other)).toBeOnTheScreen();
    expect(screen.queryByText(choice)).not.toBeOnTheScreen();
  });

  test("refuses to create a category named like the mandatory one", async () => {
    const user = userEvent.setup();
    await render(<ManageCategories period={october} categories={categories} onChanged={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "obligatoire");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(screen.getByText("Le nom « Obligatoire » est réservé")).toBeOnTheScreen();
    expect(mockCreateCategory).not.toHaveBeenCalled();
  });
});
