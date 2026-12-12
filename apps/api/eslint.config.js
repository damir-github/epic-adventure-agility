import config from "@eaa/config/eslint";

export default [
  ...config(import.meta.dirname),
  {
    rules: {
      // Nest resolves constructor dependencies from decorator metadata, which needs value
      // imports of the injected classes; `import type` would silently break injection.
      "@typescript-eslint/consistent-type-imports": "off",
      // Nest modules and DTOs are classes without members by design.
      "@typescript-eslint/no-extraneous-class": "off",
    },
  },
];
