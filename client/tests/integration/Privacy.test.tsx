import { userEvent } from "@testing-library/react-native";
import { Stack } from "expo-router";
import { renderRouter, screen } from "expo-router/testing-library";
import { Text } from "react-native";

import Privacy from "@/app/privacy";

jest.mock("expo-router/build/testing-library/mocks", () => ({}));

function open(initialUrl: string) {
  return renderRouter(
    {
      _layout: () => <Stack screenOptions={{ headerShown: false }} />,
      index: () => <Text>Accueil</Text>,
      privacy: Privacy,
    },
    { initialUrl },
  );
}

describe("[integration] Privacy page", () => {
  test("gives the information required by the CNIL", async () => {
    await open("/privacy");

    expect(screen.getByRole("header", { name: "Confidentialité" })).toBeOnTheScreen();
    for (const text of [
      /Responsable : COTTIN Jade/,
      /Base légale : le contrat/,
      /Base légale : l’intérêt légitime/,
      /sont obligatoires/,
      /date de son dernier changement/,
      /Seuls COTTIN Jade.*et Railway/,
      /7 jours/,
      /30 jours : des données supprimées/,
      /États-Unis est possible/,
      /consulter, corriger, récupérer ou supprimer/,
      /télécharger toi-même ton profil, tes catégories et tes dépenses/,
      /supprimer ton compte : Paramètres.*30 jours au plus dans les sauvegardes/,
      /Pour toute autre demande, écris à contact@coinbinder\.fr/,
      /réclamation à la/,
      /Railway Corporation/,
    ]) {
      expect(screen.getByText(text)).toBeOnTheScreen();
    }
  });

  test("goes back to the home page when it was opened directly", async () => {
    await open("/privacy");

    await userEvent.setup().press(screen.getByRole("button", { name: "← Retour" }));

    expect(screen.getByText("Accueil")).toBeOnTheScreen();
    expect(screen).toHavePathname("/");
  });
});
