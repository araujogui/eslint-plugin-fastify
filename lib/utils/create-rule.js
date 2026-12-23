import { ESLintUtils } from "@typescript-eslint/utils";

/**
 * @typedef {object} PluginDocs
 * @property {string} description
 * @property {boolean} [recommended]
 * @property {boolean} [requiresTypeChecking]
 */

/** @type {ReturnType<typeof ESLintUtils.RuleCreator<PluginDocs>>} */
export const createRule = ESLintUtils.RuleCreator(
  (name) =>
    `https://github.com/araujogui/eslint-plugin-fastify/blob/main/docs/rules/${name}.md`,
);
