import { isAvailableAsync, shareAsync } from "expo-sharing";

import { saveJson } from "@/utils/saveJson";

const mockWrite = jest.fn();

jest.mock("expo-sharing");
jest.mock("expo-file-system", () => ({
  Paths: { cache: "file:///cache" },
  File: class {
    uri: string;
    write = mockWrite;

    constructor(folder: string, name: string) {
      this.uri = `${folder}/${name}`;
    }
  },
}));

describe("saveJson on a phone", () => {
  beforeEach(() => {
    mockWrite.mockReset().mockResolvedValue(undefined);
    jest.mocked(shareAsync).mockReset().mockResolvedValue(undefined);
    jest.mocked(isAvailableAsync).mockReset().mockResolvedValue(true);
  });

  it("writes the file before opening the share sheet", async () => {
    await saveJson("data.json", "{}");

    expect(mockWrite).toHaveBeenCalledWith("{}");
    expect(shareAsync).toHaveBeenCalledWith(
      "file:///cache/data.json",
      expect.objectContaining({ mimeType: "application/json" }),
    );
    expect(mockWrite.mock.invocationCallOrder[0]).toBeLessThan(
      jest.mocked(shareAsync).mock.invocationCallOrder[0],
    );
  });

  it("does not share a file that could not be written", async () => {
    mockWrite.mockRejectedValue(new Error("No space left"));

    await expect(saveJson("data.json", "{}")).rejects.toThrow("No space left");
    expect(shareAsync).not.toHaveBeenCalled();
  });

  it("writes nothing when sharing is not available", async () => {
    jest.mocked(isAvailableAsync).mockResolvedValue(false);

    await expect(saveJson("data.json", "{}")).rejects.toThrow();
    expect(mockWrite).not.toHaveBeenCalled();
  });
});
