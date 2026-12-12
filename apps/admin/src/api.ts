import { createApiClient, type ErrorBody } from "@eaa/api-contract";

/** Name of the cookie the API sets next to the HttpOnly session cookie (TS §6.4). */
const CSRF_COOKIE = "eaa_admin_csrf";

/**
 * The API client. In development the Vite server proxies `/v1` to the local API, so the default
 * is the page's own origin; set `VITE_API_BASE_URL` when the API runs elsewhere.
 */
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin,
});

/** Fired when an admin request finds no valid session (signed out elsewhere, idle timeout). */
export const sessionEvents = new EventTarget();
export const SESSION_EXPIRED = "expired";

api.use({
  // Double-submit CSRF protection: echo the CSRF cookie in a header on every request.
  onRequest({ request }) {
    const token = readCookie(CSRF_COOKIE);
    if (token) request.headers.set("X-CSRF-Token", token);
    return request;
  },
  onResponse({ request, response }) {
    const path = new URL(request.url).pathname;
    if (
      response.status === 401 &&
      path.startsWith("/v1/admin/") &&
      path !== "/v1/admin/auth/login"
    ) {
      sessionEvents.dispatchEvent(new Event(SESSION_EXPIRED));
    }
    return response;
  },
});

function readCookie(name: string): string | undefined {
  for (const pair of document.cookie.split(";")) {
    const [key, ...rest] = pair.trim().split("=");
    if (key === name) return decodeURIComponent(rest.join("="));
  }
  return undefined;
}

/** An error response of the API, with its stable code. */
export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly details?: Record<string, unknown>,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

/**
 * Unwraps an openapi-fetch result: returns the data or throws `ApiError`. A request that never
 * reached the API throws `ApiError` with status 0 and code `NETWORK_ERROR`.
 */
export async function call<T>(
  request: Promise<{ data?: T; error?: unknown; response: Response }>,
): Promise<T> {
  let result: Awaited<typeof request>;
  try {
    result = await request;
  } catch {
    throw new ApiError(0, "NETWORK_ERROR", "Could not reach the server.");
  }
  const { data, error, response } = result;
  if (response.ok) return data as T;
  const body = (error as Partial<ErrorBody> | undefined)?.error;
  throw new ApiError(
    response.status,
    body?.code ?? "HTTP_" + response.status,
    body?.message ?? response.statusText,
    body?.details,
  );
}
