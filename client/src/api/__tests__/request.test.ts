import { ApiError, NetworkError, TimeoutError } from "@/api/errors";
import { request, REQUEST_TIMEOUT, setUnauthorizedHandler } from "@/api/request";

const mockFetch = jest.fn();

describe("request", () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
    process.env.EXPO_PUBLIC_API_URL = "http://api.test";
  });

  afterEach(() => {
    jest.useRealTimers();
    globalThis.fetch = originalFetch;
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
  });

  it("returns the body of a successful response", async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200, text: async () => '{"id":1}' });

    await expect(request("GET", "/categories")).resolves.toEqual({ id: 1 });
  });

  it("accepts a successful response without a body", async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 201, text: async () => "" });

    await expect(request("POST", "/register", {})).resolves.toBeUndefined();
  });

  it("throws the api message with its status", async () => {
    mockFetch.mockResolvedValue({
      ok: false,
      status: 404,
      json: async () => ({ message: "ressource introuvable" }),
    });

    const result = request("GET", "/categories/9");

    await expect(result).rejects.toBeInstanceOf(ApiError);
    await expect(result).rejects.toMatchObject({ status: 404, message: "ressource introuvable" });
  });

  it("sends the session cookie", async () => {
    mockFetch.mockResolvedValue({ ok: true, status: 200, text: async () => "{}" });

    await request("GET", "/me");

    expect(mockFetch).toHaveBeenCalledWith(
      "http://api.test/me",
      expect.objectContaining({ credentials: "include" }),
    );
  });

  it("reports a lost session on a 401 only", async () => {
    const onUnauthorized = jest.fn();
    setUnauthorizedHandler(onUnauthorized);

    mockFetch.mockResolvedValue({ ok: false, status: 404, json: async () => null });
    await expect(request("GET", "/categories/9")).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).not.toHaveBeenCalled();

    mockFetch.mockResolvedValue({ ok: false, status: 401, json: async () => null });
    await expect(request("GET", "/categories")).rejects.toBeInstanceOf(ApiError);
    expect(onUnauthorized).toHaveBeenCalledTimes(1);

    setUnauthorizedHandler(undefined);
  });

  it("throws a network error when the server cannot be reached", async () => {
    mockFetch.mockRejectedValue(new TypeError("Network request failed"));

    await expect(request("GET", "/categories")).rejects.toBeInstanceOf(NetworkError);
  });

  it("gives up when the server does not answer in time", async () => {
    jest.useFakeTimers();
    mockFetch.mockImplementation(
      (_url, { signal }: { signal: AbortSignal }) =>
        new Promise((_resolve, reject) => {
          signal.addEventListener("abort", () => reject(new Error("Aborted")));
        }),
    );

    const result = expect(request("GET", "/categories")).rejects.toBeInstanceOf(TimeoutError);
    jest.advanceTimersByTime(REQUEST_TIMEOUT);

    await result;
  });
});
