import { act, render, screen, userEvent } from "@testing-library/react-native";

import { NetworkError, TimeoutError } from "@/api/errors";
import { getDataExport } from "@/api/export";
import { ExportDataLink } from "@/components/ExportDataLink";
import type { DataExport } from "@/types/export";
import { saveJson } from "@/utils/saveJson";

jest.mock("@/api/export");
jest.mock("@/utils/saveJson", () => ({ saveJson: jest.fn() }));

const data: DataExport = {
  exported_at: "2026-12-28T18:00:00Z",
  user: {
    id: 1,
    email: "john@example.com",
    username: "John",
    created_at: "2026-10-01T00:00:00Z",
    password_changed_at: null,
  },
  categories: [
    {
      label: "Courses",
      month: null,
      created_at: "2026-10-01T00:00:00Z",
      expenses: [
        {
          label: "Marché",
          month: "2026-12",
          amount_cents: 1250,
          created_at: "2026-12-05T00:00:00Z",
        },
      ],
    },
  ],
};

const button = () => screen.getByRole("button", { name: /Télécharger mes données/ });
const download = () => userEvent.setup().press(button());

beforeEach(() => {
  jest.mocked(getDataExport).mockReset().mockResolvedValue(data);
  jest.mocked(saveJson).mockReset().mockResolvedValue(undefined);
});

describe("[integration] ExportDataLink", () => {
  test("saves the data in a readable JSON file", async () => {
    await render(<ExportDataLink />);

    await download();

    expect(saveJson).toHaveBeenCalledTimes(1);
    const [name, content] = jest.mocked(saveJson).mock.calls[0];
    expect(name).toBe("coin-binder-donnees.json");
    expect(JSON.parse(content)).toEqual(data);
    expect(content).toContain('\n  "user": {');
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test.each([
    [new NetworkError(), /Téléchargement impossible\. Impossible de joindre le serveur/],
    [new TimeoutError(), /Téléchargement impossible\. Le serveur met trop de temps/],
  ])("says so when the data cannot be read, then allows a retry", async (failure, message) => {
    jest.mocked(getDataExport).mockRejectedValueOnce(failure);
    await render(<ExportDataLink />);

    await download();
    expect(screen.getByRole("alert")).toHaveTextContent(message);
    expect(saveJson).not.toHaveBeenCalled();

    await download();
    expect(saveJson).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole("alert")).toBeNull();
  });

  test("does not blame the server when the file cannot be saved", async () => {
    jest.mocked(saveJson).mockRejectedValueOnce(new Error("No space left"));
    await render(<ExportDataLink />);

    await download();

    expect(screen.getByRole("alert")).toHaveTextContent(/fichier n’a pas pu être enregistré/);
    expect(button()).toBeEnabled();
  });

  test("shows the progress and asks for the data only once", async () => {
    let finish = (_data: DataExport) => {};
    jest.mocked(getDataExport).mockReturnValue(new Promise((resolve) => (finish = resolve)));
    await render(<ExportDataLink />);

    await download();
    expect(screen.getByText("Préparation du fichier…")).toBeOnTheScreen();
    expect(button()).toBeDisabled();
    await download();

    expect(getDataExport).toHaveBeenCalledTimes(1);
    await act(async () => finish(data));
    expect(button()).toBeEnabled();
  });
});
