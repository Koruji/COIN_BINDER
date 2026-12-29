import { act, renderHook, waitFor } from "@testing-library/react-native";

import {
  deleteAccount,
  getMe,
  login,
  logout,
  register,
  updatePassword,
  updateUsername,
} from "@/api/auth";
import { ApiError, NetworkError } from "@/api/errors";
import { setUnauthorizedHandler } from "@/api/request";
import { AuthProvider, useAuth } from "../AuthContext";

jest.mock("@/api/auth");
jest.mock("@/api/request");

const mockDeleteAccount = jest.mocked(deleteAccount);
const mockGetMe = jest.mocked(getMe);
const mockLogin = jest.mocked(login);
const mockRegister = jest.mocked(register);
const mockLogout = jest.mocked(logout);
const mockUpdatePassword = jest.mocked(updatePassword);
const mockUpdateUsername = jest.mocked(updateUsername);
const mockSetHandler = jest.mocked(setUnauthorizedHandler);

const user = { id: 1, email: "john@example.com", username: "John", created_at: "2026-10-01T00:00:00Z", password_changed_at: null };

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
    expect(result.current.state).toEqual({ status: "anonymous" });
  });

  it("signs up then signs in with the same credentials", async () => {
    const credentials = { email: user.email, password: "im-a-password" };
    const registration = { ...credentials, username: user.username };
    mockGetMe.mockRejectedValue(new ApiError(401, "non autorisé"));
    mockRegister.mockResolvedValue();
    mockLogin.mockResolvedValue(user);
    const { result } = await renderAuth();

    await act(async () => {
      await result.current.signUp(registration);
    });

    expect(mockRegister).toHaveBeenCalledWith(registration);
    expect(mockLogin).toHaveBeenCalledWith(credentials);
    expect(result.current.state.status).toBe("authenticated");
  });

  it("does not sign in when the sign-up is refused", async () => {
    mockGetMe.mockRejectedValue(new ApiError(401, "non autorisé"));
    mockRegister.mockRejectedValue(new ApiError(409, "Un compte existe déjà"));
    const { result } = await renderAuth();

    await act(async () => {
      await expect(
        result.current.signUp({
          email: user.email,
          username: user.username,
          password: "im-a-password",
        }),
      ).rejects.toBeInstanceOf(ApiError);
    });

    expect(mockLogin).not.toHaveBeenCalled();
    expect(result.current.state.status).toBe("anonymous");
  });

  it("updates the user after a rename, not after a failed one", async () => {
    mockGetMe.mockResolvedValue(user);
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.state.status).toBe("authenticated"));

    mockUpdateUsername.mockRejectedValueOnce(new NetworkError());
    await act(async () => {
      await expect(result.current.rename("Koruji")).rejects.toBeInstanceOf(NetworkError);
    });
    expect(result.current.state).toEqual({ status: "authenticated", user });

    const renamed = { ...user, username: "Koruji" };
    mockUpdateUsername.mockResolvedValue(renamed);
    await act(async () => {
      await result.current.rename("Koruji");
    });
    expect(mockUpdateUsername).toHaveBeenLastCalledWith("Koruji");
    expect(result.current.state).toEqual({ status: "authenticated", user: renamed });
  });

  it("updates the user after a password change, not after a refused one", async () => {
    const change = {
      current_password: "im-a-password",
      new_password: "a-new-password",
      logout_others: true,
    };
    mockGetMe.mockResolvedValue(user);
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.state.status).toBe("authenticated"));

    mockUpdatePassword.mockRejectedValueOnce(new ApiError(400, "incorrect"));
    await act(async () => {
      await expect(result.current.changePassword(change)).rejects.toBeInstanceOf(ApiError);
    });
    expect(result.current.state).toEqual({ status: "authenticated", user });

    const changed = { ...user, password_changed_at: "2026-12-27T18:45:00Z" };
    mockUpdatePassword.mockResolvedValue(changed);
    await act(async () => {
      await result.current.changePassword(change);
    });
    expect(mockUpdatePassword).toHaveBeenLastCalledWith(change);
    expect(result.current.state).toEqual({ status: "authenticated", user: changed });
  });

  it("becomes anonymous once the account is deleted, not after a refusal", async () => {
    mockGetMe.mockResolvedValue(user);
    const { result } = await renderAuth();
    await waitFor(() => expect(result.current.state.status).toBe("authenticated"));

    mockDeleteAccount.mockRejectedValueOnce(new ApiError(400, "incorrect"));
    await act(async () => {
      await expect(result.current.removeAccount("wrong")).rejects.toBeInstanceOf(ApiError);
    });
    expect(result.current.state).toEqual({ status: "authenticated", user });

    mockDeleteAccount.mockResolvedValue();
    await act(async () => {
      await result.current.removeAccount("im-a-password");
    });
    expect(mockDeleteAccount).toHaveBeenLastCalledWith("im-a-password");
    expect(result.current.state).toEqual({ status: "anonymous", accountDeleted: true });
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
