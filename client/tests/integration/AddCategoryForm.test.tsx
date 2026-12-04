import { render, screen, userEvent } from "@testing-library/react-native";

import { createCategory } from "@/api/categories";
import { ApiError, NetworkError } from "@/api/errors";
import { AddCategoryForm } from "@/components/AddCategoryForm";

jest.mock("@/api/categories");

const mockCreateCategory = jest.mocked(createCategory);

describe("[integration] AddCategoryForm", () => {
  beforeEach(() => {
    mockCreateCategory.mockReset();
  });

  test.each([
    ["   ", "Le nom de la catégorie est obligatoire"],
    ["a".repeat(31), "Le nom de la catégorie ne doit pas dépasser 30 caractères"],
  ])("shows an error and creates nothing for %j", async (label, message) => {
    const user = userEvent.setup();
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), label);
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(mockCreateCategory).not.toHaveBeenCalled();
  });

  test("clears the error when the name changes", async () => {
    const user = userEvent.setup();
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));
    await user.type(screen.getByLabelText("Nom de la catégorie"), "L");

    expect(screen.queryByText("Le nom de la catégorie est obligatoire")).not.toBeOnTheScreen();
  });

  test("creates the category with the trimmed label then calls onCreated", async () => {
    const user = userEvent.setup();
    const onCreated = jest.fn();
    mockCreateCategory.mockResolvedValue({
      id: 3,
      user_id: 1,
      label: "Abonnements",
      amount: 0,
      month: null,
      created_at: "2026-10-01T09:32:00Z",
    });
    await render(<AddCategoryForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "  Abonnements ");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Abonnements" });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  test("shows the api error and does not call onCreated when the creation fails", async () => {
    const user = userEvent.setup();
    const onCreated = jest.fn();
    mockCreateCategory.mockRejectedValue(new ApiError(409, "Une catégorie porte déjà ce nom"));
    await render(<AddCategoryForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Loisirs");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(screen.getByText("Une catégorie porte déjà ce nom")).toBeOnTheScreen();
    expect(onCreated).not.toHaveBeenCalled();
  });

  test("explains that the server cannot be reached", async () => {
    const user = userEvent.setup();
    mockCreateCategory.mockRejectedValue(new NetworkError());
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Loisirs");
    await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

    expect(screen.getByText("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();
  });

  describe("with a month", () => {
    const created = { id: 4, user_id: 1, label: "Cadeaux", amount: 0, month: "2026-12", created_at: "2026-12-01T00:00:00Z" };

    test("offers a recurring and a one-month choice, recurring by default", async () => {
      await render(<AddCategoryForm onCreated={jest.fn()} month="2026-12" />);

      expect(screen.getByRole("radio", { name: "Récurrente" })).toBeChecked();
      expect(screen.getByRole("radio", { name: "Ponctuelle" })).not.toBeChecked();
      expect(screen.getByText("Ponctuelle · déc. 2026")).toBeOnTheScreen();
    });

    test("creates a recurring category without month by default", async () => {
      const user = userEvent.setup();
      mockCreateCategory.mockResolvedValue({ ...created, month: null });
      await render(<AddCategoryForm onCreated={jest.fn()} month="2026-12" />);

      await user.type(screen.getByLabelText("Nom de la catégorie"), "Cadeaux");
      await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

      expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Cadeaux" });
    });

    test("creates a one-month category on the given month", async () => {
      const user = userEvent.setup();
      mockCreateCategory.mockResolvedValue(created);
      await render(<AddCategoryForm onCreated={jest.fn()} month="2026-12" />);

      await user.press(screen.getByRole("radio", { name: "Ponctuelle" }));
      await user.type(screen.getByLabelText("Nom de la catégorie"), "Cadeaux");
      await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

      expect(screen.getByRole("radio", { name: "Ponctuelle" })).toBeChecked();
      expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Cadeaux", month: "2026-12" });
    });

    test("sends no month again after switching back to recurring", async () => {
      const user = userEvent.setup();
      mockCreateCategory.mockResolvedValue({ ...created, month: null });
      await render(<AddCategoryForm onCreated={jest.fn()} month="2026-12" />);

      await user.press(screen.getByRole("radio", { name: "Ponctuelle" }));
      await user.press(screen.getByRole("radio", { name: "Récurrente" }));
      await user.type(screen.getByLabelText("Nom de la catégorie"), "Cadeaux");
      await user.press(screen.getByRole("button", { name: "Ajouter la catégorie" }));

      expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Cadeaux" });
    });
  });

  test("hides the choice when no month is given", async () => {
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    expect(screen.queryByRole("radiogroup")).not.toBeOnTheScreen();
  });
});
