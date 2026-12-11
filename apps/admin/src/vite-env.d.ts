/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the API; empty means the page's own origin (the dev server proxies `/v1`). */
  readonly VITE_API_BASE_URL?: string;
}
