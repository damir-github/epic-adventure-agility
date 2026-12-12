import config from "@eaa/config/eslint";

export default [{ ignores: ["src/generated/**"] }, ...config(import.meta.dirname)];
