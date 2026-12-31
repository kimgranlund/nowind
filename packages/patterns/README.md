# @nowind-ui/patterns

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://nowind.nonoun.io/)'s editable pattern, block and widget sources (sign in, a pricing section, an app shell, a weather card) as trees of the component contracts in `@nowind-ui/components`, with their schemas.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.11.1/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.11.1/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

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

From the CDN, with no install: `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.11.1/patterns/sign-in.json`, and the list of every tree at `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.11.1/dist/index.json`. Use these files to edit a design. A source node names a component contract such as `card`. A block can include a whole pattern. Rebuild the catalog after editing the source in a Nowind checkout.

To run Sign in, open the full catalog from the matching version of `@nowind-ui/catalogs`. Read `patterns["sign-in"].components` and `patterns["sign-in"].data`. The [catalog example](https://github.com/kimgranlund/nowind/tree/main/packages/catalogs) also shows how to choose a widget size. In this package’s index, `file` points to editable source and `surface` points into `catalog`. Read `dependencies` for the component IDs a pattern or block uses, or `sizes.medium.dependencies` for a medium widget.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/patterns/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
