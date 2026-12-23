import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { createRule } from "../utils/create-rule.js";
import {
  findInlineSchema,
  isEmptyObjectLiteral,
  isFastifyInstanceMember,
  resolveProperty,
} from "../utils/route.js";

/**
 * @typedef {import('@typescript-eslint/utils').TSESTree.Node} Node
 */

const ROUTE_METHODS = new Set([
  "get",
  "head",
  "post",
  "put",
  "delete",
  "options",
  "patch",
  "all",
  "route",
]);

export default createRule({
  name: "require-response-schema",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require routes to define a response schema so replies are serialized with fast-json-stringify",
      recommended: true,
      requiresTypeChecking: true,
    },
    messages: {
      missingResponseSchema:
        "Route is missing `schema.response`. Define one so Fastify can serialize the reply with fast-json-stringify.",
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const services = ESLintUtils.getParserServices(context);
    const checker = services.program.getTypeChecker();

    /**
     * @param {Node} node
     */
    function isFunction(node) {
      return (
        node.type === AST_NODE_TYPES.ArrowFunctionExpression ||
        node.type === AST_NODE_TYPES.FunctionExpression ||
        services.getTypeAtLocation(node).getCallSignatures().length > 0
      );
    }

    return {
      CallExpression(node) {
        const { callee } = node;
        if (
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed ||
          callee.property.type !== AST_NODE_TYPES.Identifier ||
          !ROUTE_METHODS.has(callee.property.name) ||
          node.arguments.some(
            (argument) => argument.type === AST_NODE_TYPES.SpreadElement,
          )
        ) {
          return;
        }

        const isRoute = callee.property.name === "route";
        const options = node.arguments[isRoute ? 0 : 1];
        if (
          !options ||
          !isFastifyInstanceMember(
            services.getSymbolAtLocation(callee.property),
          )
        ) {
          return;
        }

        // Shorthand declaration without options: `fastify.get(path, handler)`.
        if (!isRoute && isFunction(options)) {
          context.report({
            node: callee.property,
            messageId: "missingResponseSchema",
          });
          return;
        }

        const location = services.esTreeNodeToTSNodeMap.get(options);
        const schema = resolveProperty(
          checker,
          services.getTypeAtLocation(options),
          "schema",
          location,
        );
        if (schema.state === "unknown") {
          return;
        }
        if (schema.state === "present") {
          const response = resolveProperty(
            checker,
            schema.type,
            "response",
            location,
          );
          if (
            response.state === "unknown" ||
            (response.state === "present" &&
              !isEmptyObjectLiteral(checker, response.type))
          ) {
            return;
          }
        }

        context.report({
          node: findInlineSchema(options) ?? options,
          messageId: "missingResponseSchema",
        });
      },
    };
  },
});
