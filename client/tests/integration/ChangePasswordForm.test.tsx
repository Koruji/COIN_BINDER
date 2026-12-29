import { act, render, screen, userEvent } from "@testing-library/react-native";

import { ApiError, NetworkError, TimeoutError } from "@/api/errors";
import { ChangePasswordForm } from "@/components/ChangePasswordForm";
import { useAuth } from "@/contexts/AuthContext";

jest.mock("@/contexts/AuthContext");

const CURRENT = "im-a-password";
const NEW = "a-new-password";

const changePassword = jest.fn();
const onSaved = jest.fn();

beforeEach(() => {
  changePassword.mockReset();
  onSaved.mockReset();
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "anonymous" },
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    rename: jest.fn(),
    changePassword,
    removeAccount: jest.fn(),
    retry: jest.fn(),
  });
});

const currentInput = () => screen.getByLabelText("Mot de passe actuel");
const newInput = () => screen.getByLabelText("Nouveau mot de passe");
const confirmation = () => screen.queryByLabelText("Confirmer le nouveau mot de passe");
const checkbox = () =>
  screen.getByRole("checkbox", { name: "Déconnecter mes autres appareils" });
const submit = () =>
  userEvent.setup().press(screen.getByRole("button", { name: "Mettre à jour" }));

async function fill(current: string, password: string, confirmed?: string) {
  const user = userEvent.setup();
  await render(<ChangePasswordForm onSaved={onSaved} />);
  if (current) await user.type(currentInput(), current);
  if (password) await user.type(newInput(), password);
  if (confirmed) await user.type(screen.getByLabelText(/^Confirmer/), confirmed);
}

describe("[integration] ChangePasswordForm", () => {
  test("asks for the confirmation only once the new password is long enough", async () => {
    await fill(CURRENT, "too-short");
    expect(confirmation()).toBeNull();
    expect(screen.getByText("Trop court")).toBeOnTheScreen();
    expect(screen.getByText("9 sur 12 caractères")).toBeOnTheScreen();

    await userEvent.setup().type(newInput(), "-or-not");

    expect(confirmation()).toBeOnTheScreen();
    expect(screen.getByText("Solide")).toBeOnTheScreen();
    expect(screen.getByText("16 caractères")).toBeOnTheScreen();
  });

  test("changes the password and logs the other devices out by default", async () => {
    await fill(CURRENT, NEW, NEW);
    expect(checkbox()).toBeChecked();

    await submit();

    expect(changePassword).toHaveBeenCalledWith({
      current_password: CURRENT,
      new_password: NEW,
      logout_others: true,
    });
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test("keeps the other devices connected when the box is unchecked", async () => {
    await fill(CURRENT, NEW, NEW);

    await userEvent.setup().press(checkbox());
    expect(checkbox()).not.toBeChecked();
    await submit();

    expect(changePassword).toHaveBeenCalledWith(
      expect.objectContaining({ logout_others: false }),
    );
  });

  test.each([
    ["", NEW, NEW, /actuel est obligatoire/],
    [CURRENT, "too-short", undefined, /au moins 12 caractères/],
    [CURRENT, CURRENT, CURRENT, /différent de l’actuel/],
    [CURRENT, NEW, undefined, /ne correspondent pas/],
    [CURRENT, NEW, "another-password", /ne correspondent pas/],
  ])("refuses %p, %p, %p without calling the API", async (current, next, confirmed, message) => {
    await fill(current, next, confirmed);

    await submit();

    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(changePassword).not.toHaveBeenCalled();
    expect(onSaved).not.toHaveBeenCalled();
  });

  test.each([
    [new ApiError(400, "Le mot de passe actuel est incorrect"), /actuel est incorrect/],
    [new ApiError(429, "Trop de tentatives. Réessaie dans 15 minutes."), /15 minutes/],
    [new NetworkError(), /Impossible de joindre le serveur/],
    [new TimeoutError(), /non confirmée/],
  ])("keeps the text and allows a retry after a failure", async (failure, message) => {
    changePassword.mockRejectedValueOnce(failure);
    await fill(CURRENT, NEW, NEW);

    await submit();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(newInput()).toHaveDisplayValue(NEW);
    expect(onSaved).not.toHaveBeenCalled();

    await submit();
    expect(changePassword).toHaveBeenCalledTimes(2);
    expect(onSaved).toHaveBeenCalledTimes(1);
  });

  test("sends the change only once", async () => {
    let finish = () => {};
    changePassword.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await fill(CURRENT, NEW, NEW);

    await submit();
    await submit();

    expect(changePassword).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });
});
