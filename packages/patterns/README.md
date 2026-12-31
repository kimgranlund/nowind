# @nowind-ui/patterns

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

[Nowind](https://nowind.nonoun.io/)'s editable pattern, block and widget sources (sign in, a pricing section, an app shell, a weather card) as trees of the component contracts in `@nowind-ui/components`, with their schemas.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.12.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.12.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

```bash
npm install @nowind-ui/patterns
```

| Import | File |
|---|---|
| `@nowind-ui/patterns/patterns/<id>.json` | A pattern: a component tree and the data it opens with |
| `@nowind-ui/patterns/blocks/<id>.json` | A block, a whole section of a page, which may embed patterns |
| `@nowind-ui/patterns/widgets/<id>.json` | A widget: one tree per size, small, medium and large |
| `@nowind-ui/patterns/index.json` | Editable files, catalog pointers and component dependencies per surface or widget size, plus schema locations |
| `@nowind-ui/patterns/schema/<kind>.schema.json` | The pattern, block and widget schemas, which `$ref` `@nowind-ui/components`' `common.schema.json` |

## Load the patterns index

Load `@nowind-ui/patterns/index.json` with npm. For each path listed by `pathFields`, join the package name and the path with a slash. In a browser, open a tree’s versioned CDN `url` directly. To use the same host as the index, resolve `index.base` against the index response URL, then resolve each file or schema path against that base. For earlier indexes use `../` from `dist/index.json` and the same package name. Resolve each `surface` pointer against `index.catalog`.

The source schemas refer to `common.schema.json` by filename. Register it under that key using the matching version of `@nowind-ui/components`. The patterns package already installs it. Run this example as a Node ES module to validate Sign in.

```js
import { createRequire } from "node:module";
const require = createRequire(import.meta.url);
const index = require("@nowind-ui/patterns/index.json");
const { validate } = await import("@nowind-ui/components/lib/schema.mjs");
const shared = index.schemaDependencies?.["common.schema.json"];
const registry = {
  "common.schema.json": require(shared?.npm ?? "@nowind-ui/components/schema/common.schema.json")
};
const schema = require("@nowind-ui/patterns/schema/pattern.schema.json");
const entry = index.patterns.find(item => item.id === "sign-in");
const source = require("@nowind-ui/patterns/" + entry.file);
const errors = [];
validate(source, schema, entry.file, errors, "", schema, registry);
console.log(errors);
```

In a browser fetch the dependency’s `url` directly. For an older index, use the components package at `index.version` and load `schema/common.schema.json`.

From the CDN, with no install: `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.12.0/patterns/sign-in.json`, and the list of every tree at `https://cdn.jsdelivr.net/npm/@nowind-ui/patterns@1.12.0/dist/index.json`. Use these files to edit a design. A source node names a component contract such as `card`. A block can include a whole pattern. Rebuild the catalog after editing the source in a Nowind checkout.

To run Sign in, open the full catalog from the matching version of `@nowind-ui/catalogs`. Read `patterns["sign-in"].components` and `patterns["sign-in"].data`. The [catalog example](https://github.com/kimgranlund/nowind/tree/main/packages/catalogs) also shows how to choose a widget size. In this package’s index, `file` points to editable source and `surface` points into `catalog`. Read `dependencies` for the component IDs a pattern or block uses, or `sizes.medium.dependencies` for a medium widget.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/patterns/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
