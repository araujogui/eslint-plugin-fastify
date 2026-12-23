import rule from "../../lib/rules/require-response-schema.js";
import { ruleTester } from "../rule-tester.js";

const setup = `
import fastify from "fastify";
const app = fastify();
`;

const error = { messageId: "missingResponseSchema" };

ruleTester.run("require-response-schema", rule, {
  valid: [
    {
      name: "shorthand with an inline response schema",
      code: `${setup}
app.get(
  "/",
  { schema: { response: { 200: { type: "object" } } } },
  async () => ({}),
);`,
    },
    {
      name: "route() with an inline response schema",
      code: `${setup}
app.route({
  method: "GET",
  url: "/",
  schema: { response: { "2xx": { type: "object" } } },
  handler: async () => ({}),
});`,
    },
    {
      name: "shorthand with the handler inside the options",
      code: `${setup}
app.post("/", {
  schema: { response: { 201: { type: "object" } } },
  handler: async () => ({}),
});`,
    },
    {
      name: "options declared in a variable",
      code: `${setup}
const opts = { schema: { response: { 200: { type: "object" } } } };
app.get("/", opts, async () => ({}));`,
    },
    {
      name: "schema declared in a variable",
      code: `${setup}
const schema = { response: { 200: { type: "object" } } };
app.get("/", { schema }, async () => ({}));`,
    },
    {
      name: "schema spread from an object that has a response",
      code: `${setup}
const base = { response: { 200: { type: "object" } } };
app.get(
  "/",
  { schema: { ...base, querystring: { type: "object" } } },
  async () => ({}),
);`,
    },
    {
      name: "options spread from an object that has a response schema",
      code: `${setup}
const base = { schema: { response: { 200: { type: "object" } } } };
app.get("/", { ...base, logLevel: "warn" }, async () => ({}));`,
    },
    {
      name: "response schema declared in a variable",
      code: `${setup}
const response = { 200: { type: "object" } };
app.get("/", { schema: { response } }, async () => ({}));`,
    },
    {
      name: "loosely typed options cannot be proven either way",
      code: `
import fastify, { type RouteShorthandOptions } from "fastify";
const app = fastify();
declare const opts: RouteShorthandOptions;
app.get("/", opts, async () => ({}));`,
    },
    {
      name: "loosely typed schema cannot be proven either way",
      code: `
import fastify, { type FastifySchema } from "fastify";
const app = fastify();
declare const schema: FastifySchema;
app.get("/", { schema }, async () => ({}));`,
    },
    {
      name: "options typed as any",
      code: `${setup}
declare const opts: any;
app.get("/", opts, async () => ({}));`,
    },
    {
      name: "response schema inside a plugin",
      code: `
import type { FastifyInstance } from "fastify";
export default async function plugin(app: FastifyInstance) {
  app.get(
    "/",
    { schema: { response: { 200: { type: "object" } } } },
    async () => ({}),
  );
}`,
    },
    {
      name: "Map#get is not a route",
      code: `new Map<string, () => void>().get("/");`,
    },
    {
      name: "unrelated object with route-like methods",
      code: `
const router = {
  get(path: string, handler: () => void) {},
  route(options: { url: string }) {},
};
router.get("/", () => {});
router.route({ url: "/" });`,
    },
    {
      name: "other Fastify instance methods",
      code: `${setup}
app.addHook("onRequest", async () => {});
app.register(async () => {});`,
    },
  ],
  invalid: [
    {
      name: "shorthand without options",
      code: `${setup}
app.get("/", async () => ({}));`,
      errors: [{ ...error, line: 5, column: 5, endColumn: 8 }],
    },
    {
      name: "shorthand with a handler declared elsewhere",
      code: `${setup}
async function handler() {
  return {};
}
app.delete("/", handler);`,
      errors: [error],
    },
    {
      name: "empty options",
      code: `${setup}
app.post("/", {}, async () => ({}));`,
      errors: [{ ...error, line: 5, column: 15, endColumn: 17 }],
    },
    {
      name: "options without a schema",
      code: `${setup}
app.put("/", { logLevel: "warn" }, async () => ({}));`,
      errors: [error],
    },
    {
      name: "schema without a response",
      code: `${setup}
app.patch("/", { schema: { body: { type: "object" } } }, async () => ({}));`,
      errors: [{ ...error, line: 5, column: 26, endColumn: 54 }],
    },
    {
      name: "empty response schema",
      code: `${setup}
app.get("/", { schema: { response: {} } }, async () => ({}));`,
      errors: [error],
    },
    {
      name: "route() without a schema",
      code: `${setup}
app.route({ method: "GET", url: "/", handler: async () => ({}) });`,
      errors: [error],
    },
    {
      name: "shorthand with the handler inside the options",
      code: `${setup}
app.head("/", { handler: async () => ({}) });`,
      errors: [error],
    },
    {
      name: "options declared in a variable without a response schema",
      code: `${setup}
const opts = { schema: { querystring: { type: "object" } } };
app.options("/", opts, async () => ({}));`,
      errors: [{ ...error, line: 6, column: 18, endColumn: 22 }],
    },
    {
      name: "every route method is checked",
      code: `${setup}
app.all("/", async () => ({}));`,
      errors: [error],
    },
    {
      name: "route inside a plugin",
      code: `
import type { FastifyInstance } from "fastify";
export default async function plugin(app: FastifyInstance) {
  app.get("/", async () => ({}));
}`,
      errors: [error],
    },
    {
      name: "decorated instance",
      code: `
import type { FastifyInstance } from "fastify";
declare const app: FastifyInstance & { db: unknown };
app.get("/", async () => ({}));`,
      errors: [error],
    },
    {
      name: "chained declarations",
      code: `${setup}
app
  .get("/a", async () => ({}))
  .get("/b", async () => ({}));`,
      errors: [error, error],
    },
  ],
});
