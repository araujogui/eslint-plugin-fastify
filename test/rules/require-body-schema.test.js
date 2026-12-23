import rule from "../../lib/rules/require-body-schema.js";
import { ruleTester } from "../rule-tester.js";

const setup = `
import fastify from "fastify";
const app = fastify();
`;

const error = { messageId: "missingBodySchema" };

ruleTester.run("require-body-schema", rule, {
  valid: [
    {
      name: "post with an inline body schema",
      code: `${setup}
app.post("/", { schema: { body: { type: "object" } } }, async () => ({}));`,
    },
    {
      name: "put with an inline body schema",
      code: `${setup}
app.put("/", { schema: { body: { type: "object" } } }, async () => ({}));`,
    },
    {
      name: "patch with an inline body schema",
      code: `${setup}
app.patch("/", { schema: { body: { type: "object" } } }, async () => ({}));`,
    },
    {
      name: "shorthand with the handler inside the options",
      code: `${setup}
app.post("/", {
  schema: { body: { type: "object" } },
  handler: async () => ({}),
});`,
    },
    {
      name: "route() with a body schema",
      code: `${setup}
app.route({
  method: "POST",
  url: "/",
  schema: { body: { type: "object" } },
  handler: async () => ({}),
});`,
    },
    {
      name: "route() with several methods and a body schema",
      code: `${setup}
app.route({
  method: ["GET", "POST"],
  url: "/",
  schema: { body: { type: "object" } },
  handler: async () => ({}),
});`,
    },
    {
      name: "options declared in a variable",
      code: `${setup}
const opts = { schema: { body: { type: "object" } } };
app.post("/", opts, async () => ({}));`,
    },
    {
      name: "schema declared in a variable",
      code: `${setup}
const schema = { body: { type: "object" } };
app.post("/", { schema }, async () => ({}));`,
    },
    {
      name: "body schema declared in a variable",
      code: `${setup}
const body = { type: "object" };
app.post("/", { schema: { body } }, async () => ({}));`,
    },
    {
      name: "schema spread from an object that has a body",
      code: `${setup}
const base = { body: { type: "object" } };
app.post(
  "/",
  { schema: { ...base, querystring: { type: "object" } } },
  async () => ({}),
);`,
    },
    {
      name: "options spread from an object that has a body schema",
      code: `${setup}
const base = { schema: { body: { type: "object" } } };
app.post("/", { ...base, logLevel: "warn" }, async () => ({}));`,
    },
    {
      name: "methods without a body are not checked",
      code: `${setup}
app.get("/", async () => ({}));
app.head("/", async () => ({}));
app.delete("/", async () => ({}));
app.options("/", async () => ({}));`,
    },
    {
      name: "all() is not checked",
      code: `${setup}
app.all("/", async () => ({}));`,
    },
    {
      name: "route() with a method that has no body",
      code: `${setup}
app.route({ method: "GET", url: "/", handler: async () => ({}) });`,
    },
    {
      name: "route() with several methods that have no body",
      code: `${setup}
app.route({ method: ["GET", "HEAD"], url: "/", handler: async () => ({}) });`,
    },
    {
      name: "route() with a method typed as string",
      code: `${setup}
declare const method: string;
app.route({ method, url: "/", handler: async () => ({}) });`,
    },
    {
      name: "route() with a method that may or may not have a body",
      code: `${setup}
declare const method: "GET" | "POST";
app.route({ method, url: "/", handler: async () => ({}) });`,
    },
    {
      name: "loosely typed options cannot be proven either way",
      code: `
import fastify, { type RouteShorthandOptions } from "fastify";
const app = fastify();
declare const opts: RouteShorthandOptions;
app.post("/", opts, async () => ({}));`,
    },
    {
      name: "loosely typed route options cannot be proven either way",
      code: `
import fastify, { type RouteOptions } from "fastify";
const app = fastify();
declare const opts: RouteOptions;
app.route(opts);`,
    },
    {
      name: "loosely typed schema cannot be proven either way",
      code: `
import fastify, { type FastifySchema } from "fastify";
const app = fastify();
declare const schema: FastifySchema;
app.post("/", { schema }, async () => ({}));`,
    },
    {
      name: "options typed as any",
      code: `${setup}
declare const opts: any;
app.post("/", opts, async () => ({}));`,
    },
    {
      name: "body schema inside a plugin",
      code: `
import type { FastifyInstance } from "fastify";
export default async function plugin(app: FastifyInstance) {
  app.post("/", { schema: { body: { type: "object" } } }, async () => ({}));
}`,
    },
    {
      name: "unrelated object with route-like methods",
      code: `
const router = {
  post(path: string, handler: () => void) {},
  route(options: { method: string; url: string }) {},
};
router.post("/", () => {});
router.route({ method: "POST", url: "/" });`,
    },
  ],
  invalid: [
    {
      name: "post without options",
      code: `${setup}
app.post("/", async () => ({}));`,
      errors: [{ ...error, line: 5, column: 5, endColumn: 9 }],
    },
    {
      name: "put without options",
      code: `${setup}
app.put("/", async () => ({}));`,
      errors: [error],
    },
    {
      name: "patch without options",
      code: `${setup}
app.patch("/", async () => ({}));`,
      errors: [error],
    },
    {
      name: "shorthand with a handler declared elsewhere",
      code: `${setup}
async function handler() {
  return {};
}
app.post("/", handler);`,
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
      name: "schema without a body",
      code: `${setup}
app.post(
  "/",
  { schema: { response: { 200: { type: "object" } } } },
  async () => ({}),
);`,
      errors: [{ ...error, line: 7, column: 13, endColumn: 54 }],
    },
    {
      name: "empty body schema",
      code: `${setup}
app.post("/", { schema: { body: {} } }, async () => ({}));`,
      errors: [error],
    },
    {
      name: "shorthand with the handler inside the options",
      code: `${setup}
app.patch("/", { handler: async () => ({}) });`,
      errors: [error],
    },
    {
      name: "route() without a schema",
      code: `${setup}
app.route({ method: "POST", url: "/", handler: async () => ({}) });`,
      errors: [{ ...error, line: 5, column: 11, endColumn: 66 }],
    },
    {
      name: "route() with a lowercase method",
      code: `${setup}
app.route({ method: "patch", url: "/", handler: async () => ({}) });`,
      errors: [error],
    },
    {
      name: "route() with several methods, one of which has a body",
      code: `${setup}
app.route({ method: ["GET", "PUT"], url: "/", handler: async () => ({}) });`,
      errors: [error],
    },
    {
      name: "route() with a schema that has no body",
      code: `${setup}
app.route({
  method: "PUT",
  url: "/",
  schema: { params: { type: "object" } },
  handler: async () => ({}),
});`,
      errors: [{ ...error, line: 8, column: 11, endColumn: 41 }],
    },
    {
      name: "options declared in a variable without a body schema",
      code: `${setup}
const opts = { schema: { querystring: { type: "object" } } };
app.post("/", opts, async () => ({}));`,
      errors: [{ ...error, line: 6, column: 15, endColumn: 19 }],
    },
    {
      name: "route inside a plugin",
      code: `
import type { FastifyInstance } from "fastify";
export default async function plugin(app: FastifyInstance) {
  app.post("/", async () => ({}));
}`,
      errors: [error],
    },
    {
      name: "decorated instance",
      code: `
import type { FastifyInstance } from "fastify";
declare const app: FastifyInstance & { db: unknown };
app.post("/", async () => ({}));`,
      errors: [error],
    },
    {
      name: "chained declarations",
      code: `${setup}
app
  .post("/a", async () => ({}))
  .get("/b", async () => ({}))
  .put("/c", async () => ({}));`,
      errors: [error, error],
    },
  ],
});
