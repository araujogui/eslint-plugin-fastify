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
 * @typedef {import('typescript').Type} Type
 * @typedef {import('typescript').TypeChecker} TypeChecker
 */

const BODY_METHODS = new Set(["post", "put", "patch"]);

/**
 * Whether the type is the literal type of an HTTP method that carries a body.
 * @param {Type} type
 */
function isBodyMethodLiteral(type) {
  return type.isStringLiteral() && BODY_METHODS.has(type.value.toLowerCase());
}

/**
 * Whether the type of a `route()` `method` option proves that the route
 * handles POST, PUT or PATCH.
 * @param {TypeChecker} checker
 * @param {Type} type
 */
function acceptsBody(checker, type) {
  if (checker.isArrayType(type) || checker.isTupleType(type)) {
    return checker
      .getTypeArguments(type)
      .some((element) =>
        element.isUnion()
          ? element.types.some(isBodyMethodLiteral)
          : isBodyMethodLiteral(element),
      );
  }
  return isBodyMethodLiteral(type);
}

export default createRule({
  name: "require-body-schema",
  meta: {
    type: "suggestion",
    docs: {
      description:
        "Require POST, PUT and PATCH routes to define a body schema so the request body is validated",
      recommended: true,
      requiresTypeChecking: true,
    },
    messages: {
      missingBodySchema:
        "Route is missing `schema.body`. Define one so Fastify validates the request body.",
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
          node.arguments.some(
            (argument) => argument.type === AST_NODE_TYPES.SpreadElement,
          )
        ) {
          return;
        }

        const isRoute = callee.property.name === "route";
        if (!isRoute && !BODY_METHODS.has(callee.property.name)) {
          return;
        }

        const options = node.arguments[isRoute ? 0 : 1];
        if (
          !options ||
          !isFastifyInstanceMember(
            services.getSymbolAtLocation(callee.property),
          )
        ) {
          return;
        }

        // Shorthand declaration without options: `fastify.post(path, handler)`.
        if (!isRoute && isFunction(options)) {
          context.report({
            node: callee.property,
            messageId: "missingBodySchema",
          });
          return;
        }

        const location = services.esTreeNodeToTSNodeMap.get(options);
        const optionsType = services.getTypeAtLocation(options);

        if (isRoute) {
          const method = resolveProperty(
            checker,
            optionsType,
            "method",
            location,
          );
          if (
            method.state !== "present" ||
            !acceptsBody(checker, method.type)
          ) {
            return;
          }
        }

        const schema = resolveProperty(
          checker,
          optionsType,
          "schema",
          location,
        );
        if (schema.state === "unknown") {
          return;
        }
        if (schema.state === "present") {
          const body = resolveProperty(checker, schema.type, "body", location);
          if (
            body.state === "unknown" ||
            (body.state === "present" &&
              !isEmptyObjectLiteral(checker, body.type))
          ) {
            return;
          }
        }

        context.report({
          node: findInlineSchema(options) ?? options,
          messageId: "missingBodySchema",
        });
      },
    };
  },
});
