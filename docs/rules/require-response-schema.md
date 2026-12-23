# fastify/require-response-schema

Require routes to define a response schema so replies are serialized with fast-json-stringify.

✅ This rule is enabled in the `recommended` config (as a warning).

💭 This rule requires [type information](https://typescript-eslint.io/getting-started/typed-linting).

## Rule details

When a route declares `schema.response`, Fastify compiles it with [fast-json-stringify](https://github.com/fastify/fast-json-stringify) and uses the generated function to serialize the reply. Without it, Fastify falls back to `JSON.stringify`, which is noticeably slower. A response schema also strips fields that are not listed in it, which helps avoid leaking data by accident.

This rule reports route declarations on a Fastify instance (`get`, `head`, `post`, `put`, `delete`, `options`, `patch`, `all` and `route`) that do not define a non-empty `schema.response`.

Examples of **incorrect** code for this rule:

```ts
// No options at all, so there is no schema.
fastify.get("/users", async () => {
  return users;
});

// The schema validates the body but has no `response`.
fastify.post("/users", { schema: { body: userSchema } }, async (request) => {
  return createUser(request.body);
});

// `route()` options without a `schema`.
fastify.route({
  method: "GET",
  url: "/users/:id",
  handler: async (request) => findUser(request.params.id),
});

// `response` is empty, so nothing is compiled for serialization.
fastify.get("/health", { schema: { response: {} } }, async () => {
  return { ok: true };
});
```

Examples of **correct** code for this rule:

```ts
// Inline response schema for the 200 reply.
fastify.get(
  "/users",
  { schema: { response: { 200: { type: "array", items: userSchema } } } },
  async () => {
    return users;
  },
);

// `route()` with a response schema. Any status code key counts.
fastify.route({
  method: "GET",
  url: "/users/:id",
  schema: { response: { 200: userSchema, 404: errorSchema } },
  handler: async (request) => findUser(request.params.id),
});

// The schema lives in a variable. It is resolved through its type.
const schema = { response: { 200: userSchema } };
fastify.get("/me", { schema }, async (request) => request.user);
```

## How options are resolved

Options and schemas do not need to be written inline. The rule also follows variables, imports and spreads.

A route is only reported when the rule is sure the response schema is missing. Options typed loosely, for example as `RouteShorthandOptions` or `any`, are not reported. Use `satisfies RouteShorthandOptions` instead of a type annotation to keep them checked.

Any status code key counts. The rule does not require a `200` or `2xx` entry.

## When not to use it

Disable this rule for routes that do not reply with JSON, such as routes that redirect, stream, send files or return an empty body, since a response schema brings no serialization benefit there:

```ts
// eslint-disable-next-line fastify/require-response-schema
fastify.get("/download", (request, reply) => reply.send(stream));
```
