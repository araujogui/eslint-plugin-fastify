# eslint-plugin-fastify

ESLint rules for [Fastify](https://fastify.dev) applications.

The rules are opinionated and follow Fastify's recommendations, such as JSON Schema for validation and serialization.

## Installation

```sh
npm install --save-dev eslint typescript typescript-eslint eslint-plugin-fastify
```

Requires ESLint `>=10.0.0`, TypeScript `>=4.8.4 <6.1.0`, and Node.js `^22.13.0 || >=24`. This package is ESM-only.

## Usage

This plugin requires [typed linting](https://typescript-eslint.io/getting-started/typed-linting): its rules, including those in the `recommended` config, use type information and throw an error if it is unavailable. Every file you lint with it must be parsed by typescript-eslint and covered by a `tsconfig.json`.

Use the recommended config:

```js
// eslint.config.js
import { defineConfig } from "eslint/config";
import fastify from "eslint-plugin-fastify";
import tseslint from "typescript-eslint";

export default defineConfig([
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.base, fastify.configs.recommended],
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
  },
]);
```

Or enable rules individually:

```js
// eslint.config.js
import { defineConfig } from "eslint/config";
import fastify from "eslint-plugin-fastify";
import tseslint from "typescript-eslint";

export default defineConfig([
  {
    files: ["**/*.ts"],
    extends: [tseslint.configs.base],
    plugins: { fastify },
    languageOptions: {
      parserOptions: {
        projectService: true,
      },
    },
    rules: {
      // 'fastify/<rule-name>': 'error',
    },
  },
]);
```

## Rules

✅ Enabled in the `recommended` config.

| Rule                                                                       | Description                                                                                   | ✅  |
| :------------------------------------------------------------------------- | :-------------------------------------------------------------------------------------------- | :-: |
| [fastify/require-body-schema](./docs/rules/require-body-schema.md)         | Require POST, PUT and PATCH routes to define a body schema so the request body is validated   | ✅  |
| [fastify/require-response-schema](./docs/rules/require-response-schema.md) | Require routes to define a response schema so replies are serialized with fast-json-stringify | ✅  |
| [fastify/require-return-reply](./docs/rules/require-return-reply.md)       | Require async functions that call `reply.send()` to return or await the reply                 | ✅  |

## Development

```sh
npm install
npm test         # run tests (node:test)
npm run lint     # lint with ESLint
npm run format   # format with Prettier
```

To add a rule:

1. Create `lib/rules/<rule-name>.js` using `createRule` from `lib/utils/create-rule.js`, with `requiresTypeChecking: true` in `meta.docs`. Get type information from `ESLintUtils.getParserServices(context)`. Register the rule in `lib/rules/index.js`.
2. Add tests in `test/rules/<rule-name>.test.js` using the `ruleTester` from `test/rule-tester.js`, which runs with type information.
3. Document it in `docs/rules/<rule-name>.md` and in the [Rules](#rules) table above as `fastify/<rule-name>`.

### Releasing

Releases are automated with [semantic-release](https://github.com/semantic-release/semantic-release). Every push to `main` is analyzed, and the commit messages, which must follow [Conventional Commits](https://www.conventionalcommits.org), determine the next version:

| Commit                                            | Release |
| :------------------------------------------------ | :------ |
| `fix: ...`, `perf: ...`                           | Patch   |
| `feat: ...`                                       | Minor   |
| Any type with a `BREAKING CHANGE: ...` footer     | Major   |
| `docs: ...`, `chore: ...`, `test: ...` and others | None    |

The version is taken from git tags; the `version` in `package.json` is only updated in the published package.

## License

[MIT](./LICENSE)
