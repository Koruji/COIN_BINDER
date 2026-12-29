import { request, setCsrfToken } from "@/api/request";
import type { Credentials, PasswordChange, Registration, SessionUser, User } from "@/types/user";

async function openSession(response: Promise<SessionUser>): Promise<User> {
  const { csrf_token, ...user } = await response;
  setCsrfToken(csrf_token);

  return user;
}

export function getMe(): Promise<User> {
  return openSession(request<SessionUser>("GET", "/me"));
}

export function updateUsername(username: string): Promise<User> {
  return request<User>("PUT", "/me", { username });
}

export function updatePassword(change: PasswordChange): Promise<User> {
  return request<User>("PUT", "/me/password", change);
}

export async function deleteAccount(password: string): Promise<void> {
  await request<void>("DELETE", "/me", { password });
  setCsrfToken(undefined);
}

export function register(registration: Registration): Promise<void> {
  return request<void>("POST", "/register", registration);
}

export function login(credentials: Credentials): Promise<User> {
  return openSession(request<SessionUser>("POST", "/login", credentials));
}

export async function logout(): Promise<void> {
  await request<void>("POST", "/logout");
  setCsrfToken(undefined);
}
