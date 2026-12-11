import config from "@eaa/config/eslint";
import reactHooks from "eslint-plugin-react-hooks";

export default [
  { ignores: ["playwright-report/**", "test-results/**"] },
  ...config(import.meta.dirname),
  reactHooks.configs.flat.recommended,
];
