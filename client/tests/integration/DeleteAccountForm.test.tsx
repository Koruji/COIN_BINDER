import { act, render, screen, userEvent } from "@testing-library/react-native";

import { ApiError, NetworkError, TimeoutError } from "@/api/errors";
import { getDataExport } from "@/api/export";
import { DeleteAccountForm } from "@/components/DeleteAccountForm";
import { useAuth } from "@/contexts/AuthContext";
import type { DataExport } from "@/types/export";
import { saveJson } from "@/utils/saveJson";

jest.mock("@/contexts/AuthContext");
jest.mock("@/api/export");
jest.mock("@/utils/saveJson", () => ({ saveJson: jest.fn() }));

const PASSWORD = "im-a-password";

const removeAccount = jest.fn();

beforeEach(() => {
  removeAccount.mockReset();
  jest.mocked(getDataExport).mockReset().mockResolvedValue({} as DataExport);
  jest.mocked(saveJson).mockReset().mockResolvedValue(undefined);
  jest.mocked(useAuth).mockReturnValue({
    state: { status: "anonymous" },
    signIn: jest.fn(),
    signUp: jest.fn(),
    signOut: jest.fn(),
    rename: jest.fn(),
    changePassword: jest.fn(),
    removeAccount,
    retry: jest.fn(),
  });
});

const input = () => screen.getByLabelText("Mot de passe");
const press = (name: string) =>
  userEvent.setup().press(screen.getByRole("button", { name }));
const submit = () => press("Supprimer définitivement");

async function fill(password: string) {
  await render(<DeleteAccountForm />);
  await userEvent.setup().type(input(), password);
}

describe("[integration] DeleteAccountForm", () => {
  test("warns that it is permanent and that the backups keep a copy", async () => {
    await render(<DeleteAccountForm />);

    expect(screen.getByText(/C’est définitif/)).toBeOnTheScreen();
    expect(screen.getByText(/30 jours au plus dans les sauvegardes/)).toBeOnTheScreen();
  });

  test("sends the password", async () => {
    await fill(PASSWORD);

    await submit();

    expect(removeAccount).toHaveBeenCalledWith(PASSWORD);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("asks for the password without calling the API", async () => {
    await render(<DeleteAccountForm />);

    await submit();

    expect(screen.getByRole("alert")).toHaveTextContent(/obligatoire/);
    expect(removeAccount).not.toHaveBeenCalled();
  });

  test.each([
    [new ApiError(400, "Le mot de passe est incorrect"), /incorrect/],
    [new ApiError(429, "Trop de tentatives. Réessaie dans 15 minutes."), /15 minutes/],
    [new NetworkError(), /Impossible de joindre le serveur/],
    [new TimeoutError(), /non confirmée/],
  ])("keeps the password and allows a retry after a failure", async (failure, message) => {
    removeAccount.mockRejectedValueOnce(failure);
    await fill(PASSWORD);

    await submit();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(input()).toHaveDisplayValue(PASSWORD);

    await submit();
    expect(removeAccount).toHaveBeenCalledTimes(2);
  });

  test("sends the deletion only once", async () => {
    let finish = () => {};
    removeAccount.mockReturnValue(new Promise<void>((resolve) => (finish = resolve)));
    await fill(PASSWORD);

    await submit();
    await submit();

    expect(removeAccount).toHaveBeenCalledTimes(1);
    await act(async () => finish());
  });

  test("downloads the data without deleting the account", async () => {
    jest.mocked(getDataExport).mockRejectedValueOnce(new NetworkError());
    await fill(PASSWORD);

    await press("télécharger tes données");
    expect(screen.getByRole("alert")).toHaveTextContent(/Téléchargement impossible/);

    await press("télécharger tes données");
    expect(saveJson).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
    expect(input()).toHaveDisplayValue(PASSWORD);
    expect(removeAccount).not.toHaveBeenCalled();
  });
});
