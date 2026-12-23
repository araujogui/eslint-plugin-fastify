import pkg from "../package.json" with { type: "json" };
import rules from "./rules/index.js";

/** @type {import('eslint').ESLint.Plugin} */
const plugin = {
  meta: {
    name: pkg.name,
    version: pkg.version,
    namespace: "fastify",
  },
  configs: {},
  rules,
};

Object.assign(plugin.configs, {
  /** @type {import('eslint').Linter.Config} */
  recommended: {
    name: "fastify/recommended",
    plugins: { fastify: plugin },
    rules: {
      "fastify/require-body-schema": "warn",
      "fastify/require-response-schema": "warn",
      "fastify/require-return-reply": "error",
    },
  },
});

export default plugin;
