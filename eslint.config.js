import js from "@eslint/js";
import prettier from "eslint-config-prettier/flat";
import eslintPlugin from "eslint-plugin-eslint-plugin";
import { defineConfig, globalIgnores } from "eslint/config";
import globals from "globals";

export default defineConfig([
  globalIgnores(["coverage/"]),
  js.configs.recommended,
  {
    languageOptions: {
      globals: globals.node,
    },
  },
  {
    files: ["lib/rules/**/*.js"],
    extends: [eslintPlugin.configs["rules-recommended"]],
  },
  {
    files: ["test/**/*.js"],
    extends: [eslintPlugin.configs["tests-recommended"]],
  },
  prettier,
]);
