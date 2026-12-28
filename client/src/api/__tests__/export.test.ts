import { getDataExport } from "@/api/export";
import { request } from "@/api/request";

jest.mock("@/api/request");

describe("getDataExport", () => {
  it("reads the export of the logged-in user", async () => {
    const data = { exported_at: "2026-12-28T18:00:00Z", user: {}, categories: [] };
    jest.mocked(request).mockResolvedValue(data);

    await expect(getDataExport()).resolves.toBe(data);
    expect(request).toHaveBeenCalledWith("GET", "/me/export");
  });
});
