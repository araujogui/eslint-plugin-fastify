# fastify/require-return-reply

Require async functions that call `reply.send()` to return or await the reply.

✅ This rule is enabled in the `recommended` config (as an error).

💭 This rule requires [type information](https://typescript-eslint.io/getting-started/typed-linting).

## Rule details

When a handler is `async`, Fastify sends whatever its promise resolves to. If the handler also calls `reply.send()` and then finishes without returning or awaiting the reply, Fastify may start a second send while the first one is still in progress. Depending on the hooks involved, the result is a crash, an empty response or hooks that run twice. See [fastify/fastify#7042](https://github.com/fastify/fastify/pull/7042) and the [Routes reference](https://fastify.dev/docs/latest/Reference/Routes/#async-await).

To tell Fastify that the reply is already handled, do one of the following on every path that sends:

- `return reply.send(payload)`
- `return reply`
- `await reply`

This rule reports calls to `reply.send()` and `reply.redirect()` in an async function when some path through the function finishes without doing so.

Examples of **incorrect** code for this rule:

```ts
// The reply is sent but never returned.
fastify.get("/users", async (request, reply) => {
  reply.send(await listUsers());
});

// The early exit sends, then returns nothing.
fastify.get("/users/:id", async (request, reply) => {
  const user = await findUser(request.params.id);
  if (!user) {
    reply.code(404).send({ error: "not found" });
    return;
  }
  return reply.send(user);
});

// Returning a payload after sending makes Fastify send twice.
fastify.post("/users", async (request, reply) => {
  const user = await createUser(request.body);
  reply.code(201).send(user);
  return user;
});

// Hooks follow the same rule.
fastify.addHook("preHandler", async (request, reply) => {
  if (!request.headers.authorization) {
    reply.code(401).send({ error: "unauthorized" });
  }
});
```

Examples of **correct** code for this rule:

```ts
// Return the send call.
fastify.get("/users", async (request, reply) => {
  return reply.send(await listUsers());
});

// Chains work the same way.
fastify.post("/users", async (request, reply) => {
  const user = await createUser(request.body);
  return reply.code(201).send(user);
});

// Send first, then return the reply.
fastify.get("/users/:id", async (request, reply) => {
  const user = await findUser(request.params.id);
  if (!user) {
    reply.code(404).send({ error: "not found" });
  } else {
    reply.send(user);
  }
  return reply;
});

// Or await the reply.
fastify.get("/report", async (request, reply) => {
  reply.send(await buildReport());
  await reply;
});

// Returning a payload without calling `send()` is fine.
fastify.get("/health", async () => ({ status: "ok" }));
```

## What is checked

The rule checks every async function that receives a Fastify reply as a parameter. That covers route handlers, hooks and error handlers, whether they are written inline or declared elsewhere.

Each path through the function is checked on its own, so a function that returns the reply in one branch and forgets it in another is still reported. A path that ends by throwing is not reported.

The following are not checked:

- Functions that are not `async`, including those that return a promise by hand.
- Calls to `send()` made inside a nested callback, such as a timer or an event listener. Remember to `return reply` or `await reply` in the outer function in that case.

## When not to use it

This rule describes how Fastify expects async functions to reply, so there is rarely a reason to turn it off. If you never call `reply.send()` in async functions and always return the payload instead, the rule has nothing to report.
