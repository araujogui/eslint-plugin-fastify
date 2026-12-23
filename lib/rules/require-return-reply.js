import { AST_NODE_TYPES, ESLintUtils } from "@typescript-eslint/utils";
import { createRule } from "../utils/create-rule.js";
import { isFastifyReplyMember, isFastifyReplyType } from "../utils/route.js";

/**
 * @typedef {import('@typescript-eslint/utils').TSESTree.Node} Node
 * @typedef {import('@typescript-eslint/utils').TSESTree.CallExpression} CallExpression
 * @typedef {import('@typescript-eslint/utils').TSESLint.CodePath} CodePath
 * @typedef {import('@typescript-eslint/utils').TSESLint.CodePathSegment} Segment
 *
 * @typedef {object} SegmentState
 * @property {CallExpression[]} pending Sends made in the segment that were
 *   not returned or awaited by the end of it.
 * @property {boolean} settled Whether the segment awaits or returns the
 *   reply, which settles every send made before it.
 *
 * @typedef {object} Frame
 * @property {boolean} checked Whether the code path belongs to an async
 *   function that receives a reply.
 * @property {Set<Segment>} current Reachable segments being traversed.
 * @property {Map<Segment, SegmentState>} states
 */

const SEND_METHODS = new Set(["send", "redirect"]);

export default createRule({
  name: "require-return-reply",
  meta: {
    type: "problem",
    docs: {
      description:
        "Require async functions that call `reply.send()` to return or await the reply",
      recommended: true,
      requiresTypeChecking: true,
    },
    messages: {
      missingReturnReply:
        "Return or await the reply after calling `reply.{{method}}()` in an async function. Otherwise Fastify may send the response twice.",
    },
    schema: [],
  },
  defaultOptions: [],
  create(context) {
    const services = ESLintUtils.getParserServices(context);

    /** @type {Frame[]} */
    const frames = [];

    /**
     * @param {Node} node
     */
    function isReply(node) {
      return isFastifyReplyType(services.getTypeAtLocation(node));
    }

    /**
     * Whether the node is an async function that receives a reply.
     * @param {Node} node
     */
    function isAsyncReplyReceiver(node) {
      return (
        (node.type === AST_NODE_TYPES.ArrowFunctionExpression ||
          node.type === AST_NODE_TYPES.FunctionExpression ||
          node.type === AST_NODE_TYPES.FunctionDeclaration) &&
        node.async &&
        !node.generator &&
        node.params.some(isReply)
      );
    }

    /**
     * Whether the reply produced by the send is returned or awaited right
     * away, as in `return reply.send(x)` or `await reply.code(201).send(x)`.
     * @param {CallExpression} node
     */
    function isReturnedOrAwaited(node) {
      /** @type {Node} */
      let current = node;
      for (;;) {
        const parent = /** @type {Node} */ (current.parent);
        switch (parent.type) {
          case AST_NODE_TYPES.AwaitExpression:
          case AST_NODE_TYPES.ReturnStatement:
            return isReply(current);
          case AST_NODE_TYPES.ArrowFunctionExpression:
            return parent.body === current && isReply(current);
          case AST_NODE_TYPES.MemberExpression:
            if (parent.object !== current) {
              return false;
            }
            break;
          case AST_NODE_TYPES.CallExpression:
            if (parent.callee !== current) {
              return false;
            }
            break;
          case AST_NODE_TYPES.ConditionalExpression:
            if (parent.test === current) {
              return false;
            }
            break;
          case AST_NODE_TYPES.LogicalExpression:
            if (parent.right !== current) {
              return false;
            }
            break;
          case AST_NODE_TYPES.SequenceExpression:
            if (parent.expressions.at(-1) !== current) {
              return false;
            }
            break;
          case AST_NODE_TYPES.ChainExpression:
          case AST_NODE_TYPES.TSNonNullExpression:
          case AST_NODE_TYPES.TSAsExpression:
          case AST_NODE_TYPES.TSSatisfiesExpression:
            break;
          default:
            return false;
        }
        current = parent;
      }
    }

    /**
     * Mark every send made so far on the current path as settled.
     * @param {Frame} frame
     */
    function settle(frame) {
      for (const segment of frame.current) {
        const state = /** @type {SegmentState} */ (frame.states.get(segment));
        state.pending = [];
        state.settled = true;
      }
    }

    /**
     * The sends that are still pending on some path that returns from the
     * function.
     * @param {Frame} frame
     * @param {CodePath} codePath
     */
    function findUnsettled(frame, codePath) {
      /** @type {Map<Segment, Set<CallExpression>>} */
      const out = new Map();
      for (const [segment, state] of frame.states) {
        out.set(segment, new Set(state.pending));
      }

      // Propagate pending sends along the segments until nothing changes, so
      // that loops are covered.
      let changed = true;
      while (changed) {
        changed = false;
        for (const [segment, state] of frame.states) {
          if (state.settled) {
            continue;
          }
          const pending = /** @type {Set<CallExpression>} */ (out.get(segment));
          for (const previous of segment.prevSegments) {
            for (const send of out.get(previous) ?? []) {
              if (!pending.has(send)) {
                pending.add(send);
                changed = true;
              }
            }
          }
        }
      }

      /** @type {Set<CallExpression>} */
      const unsettled = new Set();
      for (const segment of codePath.returnedSegments) {
        for (const send of out.get(segment) ?? []) {
          unsettled.add(send);
        }
      }
      return unsettled;
    }

    return {
      onCodePathStart(codePath, node) {
        frames.push({
          checked: isAsyncReplyReceiver(node),
          current: new Set(),
          states: new Map(),
        });
      },
      onCodePathEnd(codePath) {
        const frame = /** @type {Frame} */ (frames.pop());
        if (!frame.checked) {
          return;
        }
        const sends = [...findUnsettled(frame, codePath)].sort(
          (a, b) => a.range[0] - b.range[0],
        );
        for (const send of sends) {
          const { property } =
            /** @type {import('@typescript-eslint/utils').TSESTree.MemberExpressionNonComputedName} */ (
              send.callee
            );
          context.report({
            node: property,
            messageId: "missingReturnReply",
            data: { method: property.name },
          });
        }
      },
      onCodePathSegmentStart(segment) {
        const frame = /** @type {Frame} */ (frames.at(-1));
        frame.current.add(segment);
        frame.states.set(segment, { pending: [], settled: false });
      },
      onCodePathSegmentEnd(segment) {
        /** @type {Frame} */ (frames.at(-1)).current.delete(segment);
      },
      CallExpression(node) {
        const frame = frames.at(-1);
        const { callee } = node;
        if (
          !frame?.checked ||
          callee.type !== AST_NODE_TYPES.MemberExpression ||
          callee.computed ||
          callee.property.type !== AST_NODE_TYPES.Identifier ||
          !SEND_METHODS.has(callee.property.name) ||
          !isFastifyReplyMember(
            services.getSymbolAtLocation(callee.property),
          ) ||
          isReturnedOrAwaited(node)
        ) {
          return;
        }
        for (const segment of frame.current) {
          /** @type {SegmentState} */ (frame.states.get(segment)).pending.push(
            node,
          );
        }
      },
      "AwaitExpression:exit"(node) {
        const frame = frames.at(-1);
        if (frame?.checked && isReply(node.argument)) {
          settle(frame);
        }
      },
      ReturnStatement(node) {
        const frame = frames.at(-1);
        if (frame?.checked && node.argument && isReply(node.argument)) {
          settle(frame);
        }
      },
    };
  },
});
