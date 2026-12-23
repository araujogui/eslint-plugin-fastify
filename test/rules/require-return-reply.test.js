import rule from "../../lib/rules/require-return-reply.js";
import { ruleTester } from "../rule-tester.js";

const setup = `
import fastify from "fastify";
const app = fastify();
`;

const error = { messageId: "missingReturnReply", data: { method: "send" } };

ruleTester.run("require-return-reply", rule, {
  valid: [
    {
      name: "returns the send call",
      code: `${setup}
app.get("/", async (request, reply) => {
  return reply.send({ hello: "world" });
});`,
    },
    {
      name: "returns a chained send call",
      code: `${setup}
app.post("/", async (request, reply) => {
  return reply.code(201).header("x-id", "1").send({ id: 1 });
});`,
    },
    {
      name: "returns the reply after sending",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
  return reply;
});`,
    },
    {
      name: "awaits the reply after sending",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
  await reply;
});`,
    },
    {
      name: "awaits the send call",
      code: `${setup}
app.get("/", async (request, reply) => {
  await reply.send({ hello: "world" });
});`,
    },
    {
      name: "arrow function with the send call as its body",
      code: `${setup}
app.get("/", async (request, reply) => reply.send({ hello: "world" }));`,
    },
    {
      name: "returns a send call from either side of a conditional",
      code: `${setup}
app.get("/", async (request, reply) => {
  return request.id ? reply.send({ ok: true }) : reply.code(404).send();
});`,
    },
    {
      name: "every branch returns the reply",
      code: `${setup}
app.get("/", async (request, reply) => {
  if (request.id) {
    reply.send({ ok: true });
    return reply;
  } else {
    return reply.code(404).send();
  }
});`,
    },
    {
      name: "send in branches with a shared return",
      code: `${setup}
app.get("/", async (request, reply) => {
  if (request.id) {
    reply.send({ ok: true });
  } else {
    reply.code(404).send();
  }
  return reply;
});`,
    },
    {
      name: "returns a variable holding the reply",
      code: `${setup}
app.get("/", async (request, reply) => {
  const sent = reply.send({ hello: "world" });
  return sent;
});`,
    },
    {
      name: "returns a value without sending",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.code(201);
  return { hello: "world" };
});`,
    },
    {
      name: "throws after sending",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
  throw new Error("boom");
});`,
    },
    {
      name: "send in a try block with the reply returned after it",
      code: `${setup}
app.get("/", async (request, reply) => {
  try {
    reply.send(await Promise.resolve(1));
  } catch (err) {
    reply.code(500).send(err);
  }
  return reply;
});`,
    },
    {
      name: "send in a loop with the reply awaited after it",
      code: `${setup}
app.get("/", async (request, reply) => {
  for (const item of [1, 2]) {
    if (item === 2) {
      reply.send(item);
      break;
    }
  }
  await reply;
});`,
    },
    {
      name: "sync handler",
      code: `${setup}
app.get("/", (request, reply) => {
  reply.send({ hello: "world" });
});`,
    },
    {
      name: "send inside a nested callback",
      code: `${setup}
app.get("/", async (request, reply) => {
  setTimeout(() => {
    reply.send({ hello: "world" });
  }, 10);
  return reply;
});`,
    },
    {
      name: "send on an object that is not a reply",
      code: `${setup}
declare const mailer: { send(message: string): void };
app.get("/", async (request, reply) => {
  mailer.send("hello");
  return { ok: true };
});`,
    },
    {
      name: "send on an unrelated object named reply",
      code: `
async function handler(request: unknown, reply: { send(payload: unknown): void }) {
  reply.send({ hello: "world" });
}`,
    },
    {
      name: "async hook that returns the reply",
      code: `${setup}
app.addHook("preHandler", async (request, reply) => {
  if (!request.headers.authorization) {
    return reply.code(401).send({ error: "unauthorized" });
  }
});`,
    },
    {
      name: "returns the redirect call",
      code: `${setup}
app.get("/", async (request, reply) => {
  return reply.redirect("/login");
});`,
    },
    {
      name: "handler declared elsewhere that returns the reply",
      code: `
import type { FastifyReply, FastifyRequest } from "fastify";
export async function handler(request: FastifyRequest, reply: FastifyReply) {
  reply.send({ hello: "world" });
  return reply;
}`,
    },
    {
      name: "route() handler that returns the reply",
      code: `${setup}
app.route({
  method: "GET",
  url: "/",
  handler: async (request, reply) => {
    return reply.send({ hello: "world" });
  },
});`,
    },
  ],
  invalid: [
    {
      name: "send as the last statement",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
});`,
      errors: [{ ...error, line: 6, column: 9, endColumn: 13 }],
    },
    {
      name: "chained send as the last statement",
      code: `${setup}
app.post("/", async (request, reply) => {
  reply.code(201).send({ id: 1 });
});`,
      errors: [{ ...error, line: 6, column: 19, endColumn: 23 }],
    },
    {
      name: "send followed by an empty return",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
  return;
});`,
      errors: [error],
    },
    {
      name: "send followed by returning a value",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
  return { hello: "world" };
});`,
      errors: [error],
    },
    {
      name: "early exit that does not return the reply",
      code: `${setup}
app.get("/", async (request, reply) => {
  if (!request.id) {
    reply.code(404).send();
    return;
  }
  return reply.send({ ok: true });
});`,
      errors: [{ ...error, line: 7 }],
    },
    {
      name: "only one branch returns the reply",
      code: `${setup}
app.get("/", async (request, reply) => {
  if (request.id) {
    return reply.send({ ok: true });
  } else {
    reply.code(404).send();
  }
});`,
      errors: [{ ...error, line: 9 }],
    },
    {
      name: "send in a try block without returning the reply",
      code: `${setup}
app.get("/", async (request, reply) => {
  try {
    reply.send(await Promise.resolve(1));
  } catch (err) {
    return reply.code(500).send(err);
  }
});`,
      errors: [{ ...error, line: 7 }],
    },
    {
      name: "send in a loop",
      code: `${setup}
app.get("/", async (request, reply) => {
  for (const item of [1, 2]) {
    if (item === 2) {
      reply.send(item);
      break;
    }
  }
});`,
      errors: [{ ...error, line: 8 }],
    },
    {
      name: "reply awaited on one path only",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.send({ hello: "world" });
  if (request.id) {
    await reply;
  }
});`,
      errors: [{ ...error, line: 6 }],
    },
    {
      name: "several sends that are not returned",
      code: `${setup}
app.get("/", async (request, reply) => {
  if (request.id) {
    reply.send({ ok: true });
  } else {
    reply.code(404).send();
  }
});`,
      errors: [
        { ...error, line: 7 },
        { ...error, line: 9 },
      ],
    },
    {
      name: "route() handler",
      code: `${setup}
app.route({
  method: "GET",
  url: "/",
  handler: async (request, reply) => {
    reply.send({ hello: "world" });
  },
});`,
      errors: [error],
    },
    {
      name: "handler method inside the shorthand options",
      code: `${setup}
app.get("/", {
  async handler(request, reply) {
    reply.send({ hello: "world" });
  },
});`,
      errors: [error],
    },
    {
      name: "async hook",
      code: `${setup}
app.addHook("preHandler", async (request, reply) => {
  if (!request.headers.authorization) {
    reply.code(401).send({ error: "unauthorized" });
  }
});`,
      errors: [error],
    },
    {
      name: "async error handler",
      code: `${setup}
app.setErrorHandler(async (err, request, reply) => {
  reply.code(500).send({ error: "internal" });
});`,
      errors: [error],
    },
    {
      name: "handler declared elsewhere",
      code: `
import type { FastifyReply, FastifyRequest } from "fastify";
export async function handler(request: FastifyRequest, reply: FastifyReply) {
  reply.send({ hello: "world" });
}`,
      errors: [error],
    },
    {
      name: "redirect as the last statement",
      code: `${setup}
app.get("/", async (request, reply) => {
  reply.redirect("/login");
});`,
      errors: [
        {
          messageId: "missingReturnReply",
          data: { method: "redirect" },
          line: 6,
          column: 9,
          endColumn: 17,
        },
      ],
    },
    {
      name: "send discarded with void",
      code: `${setup}
app.get("/", async (request, reply) => {
  void reply.send({ hello: "world" });
});`,
      errors: [error],
    },
    {
      name: "returns a property of the sent reply",
      code: `${setup}
app.get("/", async (request, reply) => {
  return reply.send({ hello: "world" }).statusCode;
});`,
      errors: [error],
    },
  ],
});
