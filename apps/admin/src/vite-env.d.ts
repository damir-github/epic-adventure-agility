/// <reference types="vite/client" />

interface ImportMetaEnv {
  /** Origin of the API; empty means the page's own origin (the dev server proxies `/v1`). */
  readonly VITE_API_BASE_URL?: string;
  /** The app's App Store page, linked after setting a password; until set, the store's home page. */
  readonly VITE_APP_STORE_URL?: string;
  /** The app's Google Play page; until set, the store's home page. */
  readonly VITE_GOOGLE_PLAY_URL?: string;
}
