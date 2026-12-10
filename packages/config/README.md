# @eaa/config

Shared settings for every TypeScript workspace in the monorepo.

| Export                            | Use                                                                |
| --------------------------------- | ------------------------------------------------------------------ |
| `@eaa/config/tsconfig.base.json`  | Node/TypeScript packages (`"extends"` in `tsconfig.json`)          |
| `@eaa/config/tsconfig.react.json` | The React admin app                                                |
| `@eaa/config/eslint`              | `export default config(import.meta.dirname)` in `eslint.config.js` |
| `@eaa/config/prettier`            | Used by the root `prettier.config.mjs`                             |
