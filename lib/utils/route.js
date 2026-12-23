import { AST_NODE_TYPES } from "@typescript-eslint/utils";
import ts from "typescript";

/**
 * @typedef {import('@typescript-eslint/utils').TSESTree.Node} Node
 * @typedef {{ state: 'present', type: ts.Type } | { state: 'missing' } | { state: 'unknown' }} Resolution
 */

const FASTIFY_PATH = /\/node_modules\/fastify\//;

const MISSING = /** @type {const} */ ({ state: "missing" });
const UNKNOWN = /** @type {const} */ ({ state: "unknown" });

/**
 * Whether the declaration is the interface called `name` that ships with
 * Fastify.
 * @param {ts.Node} declaration
 * @param {string} name
 */
function isFastifyInterface(declaration, name) {
  return (
    ts.isInterfaceDeclaration(declaration) &&
    declaration.name.text === name &&
    FASTIFY_PATH.test(declaration.getSourceFile().fileName)
  );
}

/**
 * Whether the symbol is a member of the interface called `name` that ships
 * with Fastify.
 * @param {ts.Symbol | undefined} symbol
 * @param {string} name
 */
function isFastifyInterfaceMember(symbol, name) {
  return (symbol?.declarations ?? []).some((declaration) =>
    isFastifyInterface(declaration.parent, name),
  );
}

/**
 * Whether the symbol is a member of the `FastifyInstance` interface that
 * ships with Fastify.
 * @param {ts.Symbol | undefined} symbol
 */
export function isFastifyInstanceMember(symbol) {
  return isFastifyInterfaceMember(symbol, "FastifyInstance");
}

/**
 * Whether the symbol is a member of the `FastifyReply` interface that ships
 * with Fastify.
 * @param {ts.Symbol | undefined} symbol
 */
export function isFastifyReplyMember(symbol) {
  return isFastifyInterfaceMember(symbol, "FastifyReply");
}

/**
 * Whether the type is the `FastifyReply` interface that ships with Fastify.
 * @param {ts.Type} type
 * @returns {boolean}
 */
export function isFastifyReplyType(type) {
  if (type.isUnionOrIntersection()) {
    return type.types.some(isFastifyReplyType);
  }
  return (type.getSymbol()?.declarations ?? []).some((declaration) =>
    isFastifyInterface(declaration, "FastifyReply"),
  );
}

/**
 * @param {ts.Type} type
 * @param {number} flags
 */
export function hasFlag(type, flags) {
  return type.isUnion()
    ? type.types.some((member) => hasFlag(member, flags))
    : (type.flags & flags) !== 0;
}

/**
 * Tell whether `type` is guaranteed to have, guaranteed to lack, or may have
 * a property called `name`.
 * @param {ts.TypeChecker} checker
 * @param {ts.Type} type
 * @param {string} name
 * @param {ts.Node} location
 * @returns {Resolution}
 */
export function resolveProperty(checker, type, name, location) {
  if (type.isUnion()) {
    const members = type.types.map((member) =>
      resolveProperty(checker, member, name, location),
    );
    const [first] = members;
    return members.every((member) => member.state === first.state)
      ? first
      : UNKNOWN;
  }

  if (
    type.flags &
    (ts.TypeFlags.Any | ts.TypeFlags.Unknown | ts.TypeFlags.TypeParameter)
  ) {
    return UNKNOWN;
  }

  const property = type.getProperty(name);
  if (!property) {
    // An index signature may still provide the property at runtime.
    return checker.getIndexInfosOfType(type).length > 0 ? UNKNOWN : MISSING;
  }
  if (property.flags & ts.SymbolFlags.Optional) {
    return UNKNOWN;
  }

  const propertyType = checker.getTypeOfSymbolAtLocation(property, location);
  if (
    hasFlag(
      propertyType,
      ts.TypeFlags.Undefined | ts.TypeFlags.Null | ts.TypeFlags.Void,
    )
  ) {
    return UNKNOWN;
  }

  return { state: "present", type: propertyType };
}

/**
 * Whether the type is the type of an empty object literal (`{}`).
 * @param {ts.TypeChecker} checker
 * @param {ts.Type} type
 */
export function isEmptyObjectLiteral(checker, type) {
  if (!(type.flags & ts.TypeFlags.Object)) {
    return false;
  }
  const { objectFlags } = /** @type {ts.ObjectType} */ (type);
  return (
    (objectFlags & ts.ObjectFlags.ObjectLiteral) !== 0 &&
    type.getProperties().length === 0 &&
    checker.getIndexInfosOfType(type).length === 0
  );
}

/**
 * The inline `schema: { ... }` object of an inline options object, if any.
 * @param {Node} options
 * @returns {Node | undefined}
 */
export function findInlineSchema(options) {
  if (options.type !== AST_NODE_TYPES.ObjectExpression) {
    return undefined;
  }
  for (const property of options.properties) {
    if (
      property.type === AST_NODE_TYPES.Property &&
      !property.computed &&
      ((property.key.type === AST_NODE_TYPES.Identifier &&
        property.key.name === "schema") ||
        (property.key.type === AST_NODE_TYPES.Literal &&
          property.key.value === "schema")) &&
      property.value.type === AST_NODE_TYPES.ObjectExpression
    ) {
      return property.value;
    }
  }
  return undefined;
}
