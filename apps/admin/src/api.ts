import { createApiClient } from "@eaa/api-contract";

/**
 * The API client. In development the Vite server proxies `/v1` to the local API, so the default
 * is the page's own origin; set `VITE_API_BASE_URL` when the API runs elsewhere.
 */
export const api = createApiClient({
  baseUrl: import.meta.env.VITE_API_BASE_URL || window.location.origin,
});
