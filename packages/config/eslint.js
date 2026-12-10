// Shared ESLint flat config for all TypeScript workspaces.
// Usage in a workspace `eslint.config.js`:
//   import config from "@eaa/config/eslint";
//   export default config(import.meta.dirname);
import js from "@eslint/js";
import prettier from "eslint-config-prettier";
import tseslint from "typescript-eslint";

/**
 * @param {string} tsconfigRootDir Directory of the workspace (pass `import.meta.dirname`).
 */
export default function config(tsconfigRootDir) {
  return tseslint.config(
    { ignores: ["dist/**", "build/**", "coverage/**", "generated/**"] },
    js.configs.recommended,
    ...tseslint.configs.recommendedTypeChecked,
    {
      languageOptions: {
        parserOptions: {
          projectService: true,
          tsconfigRootDir,
        },
      },
      rules: {
        "@typescript-eslint/consistent-type-imports": "error",
        "@typescript-eslint/no-unused-vars": [
          "error",
          { argsIgnorePattern: "^_", varsIgnorePattern: "^_" },
        ],
      },
    },
    {
      files: ["**/*.js", "**/*.mjs", "**/*.cjs"],
      ...tseslint.configs.disableTypeChecked,
    },
    prettier,
  );
}
