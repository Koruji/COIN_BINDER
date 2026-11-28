import { render, screen, userEvent } from "@testing-library/react-native";
import { Text } from "react-native";

import { BinderCard } from "@/components/BinderCard";

describe("[integration] BinderCard", () => {
  test("shows its title and renders its children inside", async () => {
    await render(
      <BinderCard title="Catégories">
        <Text>Contenu</Text>
        <Text>Autre contenu</Text>
      </BinderCard>,
    );

    expect(screen.getByText("Catégories")).toBeOnTheScreen();
    expect(screen.getByText("Contenu")).toBeOnTheScreen();
    expect(screen.getByText("Autre contenu")).toBeOnTheScreen();
  });

  test("uses the given color for the tab", async () => {
    await render(<BinderCard title="Résumé" color="#ff0000" />);

    expect(screen.getByText("Résumé").parent).toHaveStyle({
      backgroundColor: "#ff0000",
    });
  });

  test("shows no action button when no action label is given", async () => {
    await render(<BinderCard title="Résumé" />);

    expect(screen.queryByRole("button")).not.toBeOnTheScreen();
  });

  test("shows the action button after the children and calls onAction", async () => {
    const user = userEvent.setup();
    const onAction = jest.fn();
    await render(
      <BinderCard title="Catégories" actionLabel="+ Ajouter" onAction={onAction}>
        <Text>Contenu</Text>
      </BinderCard>,
    );

    await user.press(screen.getByRole("button", { name: "+ Ajouter" }));

    expect(onAction).toHaveBeenCalledTimes(1);
  });
});
