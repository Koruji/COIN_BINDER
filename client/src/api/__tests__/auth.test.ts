import {
  deleteAccount,
  getMe,
  login,
  logout,
  updatePassword,
  updateUsername,
} from "@/api/auth";
import { request, setCsrfToken } from "@/api/request";

const mockFetch = jest.fn();
const user = { id: 1, email: "john@example.com", username: "John", created_at: "2026-10-01T00:00:00Z", password_changed_at: null };
const credentials = { email: user.email, password: "im-a-password" };

function respond(body?: unknown) {
  mockFetch.mockResolvedValueOnce({
    ok: true,
    status: 200,
    text: async () => (body === undefined ? "" : JSON.stringify(body)),
  });
}

function sentHeaders() {
  return mockFetch.mock.lastCall?.[1].headers;
}

describe("csrf token", () => {
  const originalFetch = globalThis.fetch;
  const originalUrl = process.env.EXPO_PUBLIC_API_URL;

  beforeEach(() => {
    mockFetch.mockReset();
    globalThis.fetch = mockFetch as unknown as typeof fetch;
    process.env.EXPO_PUBLIC_API_URL = "http://api.test";
    setCsrfToken(undefined);
  });

  afterEach(() => {
    globalThis.fetch = originalFetch;
    process.env.EXPO_PUBLIC_API_URL = originalUrl;
  });

  it.each([
    ["login", () => login(credentials)],
    ["me", () => getMe()],
  ])("keeps the token of %s out of the user and sends it on writes", async (_name, open) => {
    respond({ ...user, csrf_token: "abc" });
    await expect(open()).resolves.toEqual(user);

    for (const method of ["POST", "PUT", "DELETE"] as const) {
      respond();
      await request(method, "/categories/1");
      expect(sentHeaders()).toEqual({ "X-CSRF-Token": "abc" });
    }
  });

  it("does not send the token on reads", async () => {
    setCsrfToken("abc");
    respond([]);

    await request("GET", "/categories");

    expect(sentHeaders()).toEqual({});
  });

  it("sends the new username with the token", async () => {
    setCsrfToken("abc");
    respond(user);

    await expect(updateUsername("John")).resolves.toEqual(user);

    const [url, options] = mockFetch.mock.lastCall ?? [];
    expect(url).toBe("http://api.test/me");
    expect(options).toMatchObject({ method: "PUT", body: JSON.stringify({ username: "John" }) });
    expect(sentHeaders()).toMatchObject({ "X-CSRF-Token": "abc" });
  });

  it("sends the password change with the token", async () => {
    const change = {
      current_password: "im-a-password",
      new_password: "a-new-password",
      logout_others: true,
    };
    setCsrfToken("abc");
    respond(user);

    await expect(updatePassword(change)).resolves.toEqual(user);

    const [url, options] = mockFetch.mock.lastCall ?? [];
    expect(url).toBe("http://api.test/me/password");
    expect(options).toMatchObject({ method: "PUT", body: JSON.stringify(change) });
    expect(sentHeaders()).toMatchObject({ "X-CSRF-Token": "abc" });
  });

  it("sends the password in the body to delete the account, then forgets the token", async () => {
    setCsrfToken("abc");
    respond();

    await deleteAccount("im-a-password");

    const [url, options] = mockFetch.mock.lastCall ?? [];
    expect(url).toBe("http://api.test/me");
    expect(options).toMatchObject({
      method: "DELETE",
      body: JSON.stringify({ password: "im-a-password" }),
    });
    expect(sentHeaders()).toMatchObject({ "X-CSRF-Token": "abc" });

    respond();
    await request("POST", "/login", credentials);
    expect(sentHeaders()).toEqual({ "Content-Type": "application/json" });
  });

  it("sends the token on logout then forgets it", async () => {
    setCsrfToken("abc");
    respond();
    await logout();
    expect(sentHeaders()).toEqual({ "X-CSRF-Token": "abc" });

    respond();
    await request("POST", "/login", credentials);
    expect(sentHeaders()).toEqual({ "Content-Type": "application/json" });
  });
});
