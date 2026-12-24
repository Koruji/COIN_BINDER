import { request } from "@/api/request";
import type { Credentials, User } from "@/types/user";

export function getMe(): Promise<User> {
  return request<User>("GET", "/me");
}

export function register(credentials: Credentials): Promise<void> {
  return request<void>("POST", "/register", credentials);
}

export function login(credentials: Credentials): Promise<User> {
  return request<User>("POST", "/login", credentials);
}

export function logout(): Promise<void> {
  return request<void>("POST", "/logout");
}
