# packages/patterns: the pattern, block and widget trees

`packages/patterns/` is the npm package `@nowind-ui/patterns`: every pattern, block and widget as a tree of component contracts, with their schemas. Its trees name the contracts in [`packages/components/CONTEXT.md`](../components/CONTEXT.md), and their schemas `$ref` its `common.schema.json` by file name (`tooling/checks/contracts.mjs` builds one registry from both schema folders). How to write one: [`packages/components/CONTRIBUTING.md`](../components/CONTRIBUTING.md).

| Task | Read next | Load when |
|---|---|---|
| Change or add a pattern, block or widget | [`packages/components/CONTRIBUTING.md`](../components/CONTRIBUTING.md) | Before any edit here |
| Find what a file here is | [Files](INDEX.md#files) | Before editing it |
