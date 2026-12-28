import { saveJson } from "@/utils/saveJson.web";

const link = { href: "", download: "", click: jest.fn() };
const createObjectURL = jest.fn((_blob: Blob) => "blob:data");
const revokeObjectURL = jest.fn();

describe("saveJson on the web", () => {
  const original = {
    document: globalThis.document,
    createObjectURL: URL.createObjectURL,
    revokeObjectURL: URL.revokeObjectURL,
  };

  beforeEach(() => {
    jest.useFakeTimers();
    globalThis.document = { createElement: () => link } as unknown as Document;
    Object.assign(URL, { createObjectURL, revokeObjectURL });
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.document = original.document;
    URL.createObjectURL = original.createObjectURL;
    URL.revokeObjectURL = original.revokeObjectURL;
  });

  it("downloads the file under its name then frees the memory", async () => {
    await saveJson("data.json", "{}");

    expect(createObjectURL.mock.calls[0][0]).toMatchObject({ type: "application/json", size: 2 });
    expect(link).toMatchObject({ href: "blob:data", download: "data.json" });
    expect(link.click).toHaveBeenCalledTimes(1);
    expect(revokeObjectURL).not.toHaveBeenCalled();

    jest.runAllTimers();
    expect(revokeObjectURL).toHaveBeenCalledWith("blob:data");
  });
});
