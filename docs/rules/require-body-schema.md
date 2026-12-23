# fastify/require-body-schema

Require POST, PUT and PATCH routes to define a body schema so the request body is validated.

✅ This rule is enabled in the `recommended` config (as a warning).

💭 This rule requires [type information](https://typescript-eslint.io/getting-started/typed-linting).

## Rule details

Fastify only validates `request.body` when the route declares `schema.body`. Without it, the handler receives whatever the client sent, so malformed or malicious payloads reach your application code unchecked.

This rule reports routes that accept a body (`post`, `put` and `patch`, plus `route` when its `method` is `POST`, `PUT` or `PATCH`) and do not define a non-empty `schema.body`.

Examples of **incorrect** code for this rule:

```ts
// No options at all, so there is no schema.
fastify.post("/users", async (request) => {
  return createUser(request.body);
});

// The schema describes the response but has no `body`.
fastify.put(
  "/users/:id",
  { schema: { response: { 200: userSchema } } },
  async (request) => updateUser(request.params.id, request.body),
);

// `route()` for a method that carries a body, without a body schema.
fastify.route({
  method: "PATCH",
  url: "/users/:id",
  handler: async (request) => patchUser(request.params.id, request.body),
});

// `body` is empty, so any payload is accepted.
fastify.post("/events", { schema: { body: {} } }, async (request) => {
  return track(request.body);
});
```

Examples of **correct** code for this rule:

```ts
// Inline body schema.
fastify.post("/users", { schema: { body: userSchema } }, async (request) => {
  return createUser(request.body);
});

// `route()` with a body schema.
fastify.route({
  method: ["PUT", "PATCH"],
  url: "/users/:id",
  schema: { body: userSchema },
  handler: async (request) => updateUser(request.params.id, request.body),
});

// The schema lives in a variable. It is resolved through its type.
const schema = { body: userSchema };
fastify.post("/users", { schema }, async (request) => createUser(request.body));

// Methods without a body are not checked.
fastify.get("/users", async () => users);
```

## How options are resolved

Options and schemas do not need to be written inline. The rule also follows variables, imports and spreads.

A route is only reported when the rule is sure the body schema is missing. Options typed loosely, for example as `RouteShorthandOptions` or `any`, are not reported. Use `satisfies RouteShorthandOptions` instead of a type annotation to keep them checked.

For `route()`, the route is checked when its `method` is `POST`, `PUT` or `PATCH`, or a list that includes one of them. Routes whose method is only known at runtime are not reported.

`fastify.all()` is not checked, since it is mostly used for catch-all routes.

## When not to use it

Disable this rule for routes that do not take a JSON body or that validate it some other way, such as multipart uploads, raw streams or webhooks that verify a signature over the raw payload:

```ts
// eslint-disable-next-line fastify/require-body-schema
fastify.post("/upload", async (request) => saveFile(await request.file()));
```
