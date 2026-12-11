import { act, renderHook, waitFor } from "@testing-library/react-native";

import { getMe, login, logout } from "@/api/auth";
import { ApiError, NetworkError } from "@/api/errors";
import { setUnauthorizedHandler } from "@/api/request";
import { AuthProvider, useAuth } from "../AuthContext";

jest.mock("@/api/auth");
jest.mock("@/api/request");

const mockGetMe = jest.mocked(getMe);
const mockLogin = jest.mocked(login);
const mockLogout = jest.mocked(logout);
const mockSetHandler = jest.mocked(setUnauthorizedHandler);

const user = { id: 1, email: "john@example.com", created_at: "2026-10-01T00:00:00Z" };

const renderAuth = () => renderHook(() => useAuth(), { wrapper: AuthProvider });

describe("AuthContext", () => {
  beforeEach(() => {
    jest.resetAllMocks();
  });

  it("recognizes a logged-in user at startup", async () => {
    mockGetMe.mockResolvedValue(user);

    const { result } = await renderAuth();

    await waitFor(() =>
      expect(result.current.state).toEqual({ status: "authenticated", user }),
    );
  });

  it("is anonymous without a session", async () => {
    mockGetMe.mockRejectedValue(new ApiError(401, "non autorisé"));

    const { result } = await renderAuth();

    await waitFor(() => expect(result.current.state.status).toBe("anonymous"));
  });

  it("does not log out on a network error, and can retry", async () => {
    mockGetMe.mockRejectedValueOnce(new NetworkError());
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.state.status).toBe("unavailable"));

    mockGetMe.mockResolvedValue(user);
    await act(async () => {
      result.current.retry();
    });

    expect(result.current.state.status).toBe("authenticated");
  });

  it("signs in then signs out", async () => {
    mockGetMe.mockRejectedValue(new ApiError(401, "non autorisé"));
    mockLogin.mockResolvedValue(user);
    mockLogout.mockResolvedValue();
    const { result } = await renderAuth();

    await act(async () => {
      await result.current.signIn({ email: user.email, password: "im-a-password" });
    });
    expect(result.current.state.status).toBe("authenticated");

    await act(async () => {
      await result.current.signOut();
    });
    expect(result.current.state.status).toBe("anonymous");
  });

  it("becomes anonymous when the session expires", async () => {
    mockGetMe.mockResolvedValue(user);
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.state.status).toBe("authenticated"));

    await act(async () => {
      mockSetHandler.mock.calls[0][0]?.();
    });

    expect(result.current.state.status).toBe("anonymous");
  });
});
