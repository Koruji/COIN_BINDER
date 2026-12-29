import { createContext, ReactNode, useCallback, useContext, useEffect, useState } from "react";

import {
  deleteAccount,
  getMe,
  login,
  logout,
  register,
  updatePassword,
  updateUsername,
} from "@/api/auth";
import { ApiError } from "@/api/errors";
import { setUnauthorizedHandler } from "@/api/request";
import type { Credentials, PasswordChange, Registration, User } from "@/types/user";
import { AppError, describeError } from "@/utils/errors";

type AuthState =
  | { status: "loading" }
  | { status: "anonymous"; accountDeleted?: boolean }
  | { status: "authenticated"; user: User }
  | { status: "unavailable"; error: AppError };

type Auth = {
  state: AuthState;
  signIn: (credentials: Credentials) => Promise<void>;
  signUp: (registration: Registration) => Promise<void>;
  signOut: () => Promise<void>;
  rename: (username: string) => Promise<void>;
  changePassword: (change: PasswordChange) => Promise<void>;
  removeAccount: (password: string) => Promise<void>;
  retry: () => void;
};

const AuthContext = createContext<Auth | null>(null);

export function AuthProvider({ children }: { children: ReactNode }) {
  const [state, setState] = useState<AuthState>({ status: "loading" });
  const [attempt, setAttempt] = useState(0);

  useEffect(() => {
    setUnauthorizedHandler(() => setState({ status: "anonymous" }));

    return () => setUnauthorizedHandler(undefined);
  }, []);

  useEffect(() => {
    let cancelled = false;

    async function load() {
      try {
        const user = await getMe();

        if (!cancelled) {
          setState({ status: "authenticated", user });
        }
      } catch (e) {
        if (cancelled) {
          return;
        }

        if (e instanceof ApiError && e.status === 401) {
          setState({ status: "anonymous" });
        } else {
          setState({ status: "unavailable", error: describeError(e) });
        }
      }
    }

    load();

    return () => {
      cancelled = true;
    };
  }, [attempt]);

  const signIn = useCallback(async (credentials: Credentials) => {
    const user = await login(credentials);
    setState({ status: "authenticated", user });
  }, []);

  const signUp = useCallback(
    async (registration: Registration) => {
      await register(registration);
      await signIn({ email: registration.email, password: registration.password });
    },
    [signIn],
  );

  const signOut = useCallback(async () => {
    await logout();
    setState({ status: "anonymous" });
  }, []);

  const refreshUser = useCallback((user: User) => {
    setState((current) =>
      current.status === "authenticated" ? { status: "authenticated", user } : current,
    );
  }, []);

  const rename = useCallback(
    async (username: string) => refreshUser(await updateUsername(username)),
    [refreshUser],
  );

  const changePassword = useCallback(
    async (change: PasswordChange) => refreshUser(await updatePassword(change)),
    [refreshUser],
  );

  const removeAccount = useCallback(async (password: string) => {
    await deleteAccount(password);
    setState({ status: "anonymous", accountDeleted: true });
  }, []);

  const retry = useCallback(() => {
    setState({ status: "loading" });
    setAttempt((count) => count + 1);
  }, []);

  return (
    <AuthContext.Provider
      value={{
        state,
        signIn,
        signUp,
        signOut,
        rename,
        changePassword,
        removeAccount,
        retry,
      }}
    >
      {children}
    </AuthContext.Provider>
  );
}

export function useAuth(): Auth {
  const auth = useContext(AuthContext);

  if (!auth) {
    throw new Error("useAuth must be used inside AuthProvider");
  }

  return auth;
}
