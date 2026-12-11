import { ApiError, NetworkError, TimeoutError } from "@/api/errors";

type Method = "GET" | "POST" | "PUT" | "DELETE";

export const REQUEST_TIMEOUT = 10000;

let onUnauthorized: (() => void) | undefined;

// Appelé dès que l'API répond 401 : la session est absente ou a expiré.
export function setUnauthorizedHandler(handler: (() => void) | undefined) {
  onUnauthorized = handler;
}

export async function request<T>(
  method: Method,
  path: string,
  body?: unknown,
): Promise<T> {
  const baseUrl = process.env.EXPO_PUBLIC_API_URL;

  if (!baseUrl) {
    throw new Error("API base URL is not defined (EXPO_PUBLIC_API_URL)");
  }

  const hasBody = body !== undefined;
  const controller = new AbortController();
  const timer = setTimeout(() => controller.abort(), REQUEST_TIMEOUT);

  try {
    const response = await fetch(`${baseUrl}${path}`, {
      method,
      credentials: "include",
      headers: hasBody ? { "Content-Type": "application/json" } : undefined,
      body: hasBody ? JSON.stringify(body) : undefined,
      signal: controller.signal,
    }).catch(() => {
      throw new NetworkError();
    });

    if (!response.ok) {
      if (response.status === 401) {
        onUnauthorized?.();
      }

      const error = await response.json().catch(() => null);
      const message = error?.message ?? `${method} ${path} failed`;
      throw new ApiError(response.status, message);
    }

    if (response.status === 204) {
      return undefined as T;
    }

    return await response.json();
  } catch (e) {
    throw controller.signal.aborted ? new TimeoutError() : e;
  } finally {
    clearTimeout(timer);
  }
}
