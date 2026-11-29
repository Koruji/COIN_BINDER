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
    await user.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(screen.getByText(message)).toBeOnTheScreen();
    expect(mockCreateCategory).not.toHaveBeenCalled();
  });

  test("clears the error when the name changes", async () => {
    const user = userEvent.setup();
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    await user.press(screen.getByRole("button", { name: "Ajouter" }));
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
      created_at: "2026-10-01T09:32:00Z",
    });
    await render(<AddCategoryForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "  Abonnements ");
    await user.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(mockCreateCategory).toHaveBeenCalledWith({ label: "Abonnements" });
    expect(onCreated).toHaveBeenCalledTimes(1);
  });

  test("shows the api error and does not call onCreated when the creation fails", async () => {
    const user = userEvent.setup();
    const onCreated = jest.fn();
    mockCreateCategory.mockRejectedValue(new ApiError(409, "Une catégorie porte déjà ce nom"));
    await render(<AddCategoryForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Loisirs");
    await user.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(screen.getByText("Une catégorie porte déjà ce nom")).toBeOnTheScreen();
    expect(onCreated).not.toHaveBeenCalled();
  });

  test("explains that the server cannot be reached", async () => {
    const user = userEvent.setup();
    mockCreateCategory.mockRejectedValue(new NetworkError());
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Loisirs");
    await user.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(screen.getByText("Impossible de joindre le serveur. Vérifie ta connexion puis réessaie.")).toBeOnTheScreen();
  });
});
