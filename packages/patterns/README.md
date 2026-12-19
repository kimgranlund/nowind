# @nowind-ui/patterns

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://kimgranlund.github.io/nowind/)'s pattern, block and widget contracts: worked surfaces (sign in, a pricing section, an app shell, a weather card) as trees of the component contracts in `@nowind-ui/components`, with their schemas.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@0.50.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@0.50.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

```bash
npm install @nowind-ui/patterns
```

| Import | File |
|---|---|
| `@nowind-ui/patterns/patterns/<id>.json` | A pattern: a component tree and the data it opens with |
| `@nowind-ui/patterns/blocks/<id>.json` | A block, a whole section of a page, which may embed patterns |
| `@nowind-ui/patterns/widgets/<id>.json` | A widget: one tree per size, small, medium and large |
| `@nowind-ui/patterns/index.json` | Every pattern, block and widget id with its file |
| `@nowind-ui/patterns/schema/<kind>.schema.json` | The pattern, block and widget schemas, which `$ref` `@nowind-ui/components`' `common.schema.json` |

From the CDN, with no install: `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@0.50.0/patterns/sign-in.json`, and the list of every tree at `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@0.50.0/dist/index.json`. Draw one with `@nowind-ui/a2ui` or `renderTree` from `@nowind-ui/components/lib/render.mjs`.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/patterns/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
