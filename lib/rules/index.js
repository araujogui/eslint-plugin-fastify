import requireBodySchema from "./require-body-schema.js";
import requireResponseSchema from "./require-response-schema.js";

/** @type {Record<string, import('@typescript-eslint/utils').TSESLint.RuleModule<string, readonly unknown[]>>} */
export default {
  "require-body-schema": requireBodySchema,
  "require-response-schema": requireResponseSchema,
};
