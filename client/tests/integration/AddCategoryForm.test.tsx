import { render, screen, userEvent } from "@testing-library/react-native";

import { createCategory } from "@/api/categories";
import { AddCategoryForm } from "@/components/AddCategoryForm";

jest.mock("@/api/categories");

const mockCreateCategory = jest.mocked(createCategory);

describe("[integration] AddCategoryForm", () => {
  beforeEach(() => {
    mockCreateCategory.mockReset();
  });

  test("disables the submit button while the name is blank", async () => {
    const user = userEvent.setup();
    await render(<AddCategoryForm onCreated={jest.fn()} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "   ");
    await user.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(mockCreateCategory).not.toHaveBeenCalled();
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
    mockCreateCategory.mockRejectedValue(new Error("Failed to fetch"));
    await render(<AddCategoryForm onCreated={onCreated} />);

    await user.type(screen.getByLabelText("Nom de la catégorie"), "Loisirs");
    await user.press(screen.getByRole("button", { name: "Ajouter" }));

    expect(screen.getByText("Failed to fetch")).toBeOnTheScreen();
    expect(onCreated).not.toHaveBeenCalled();
  });
});
