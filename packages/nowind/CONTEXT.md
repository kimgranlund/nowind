# packages/nowind: the command by its short name

`packages/nowind/` is the npm package `nowind`, so `npx nowind` works in an empty folder. It runs the `nowind` command of [`packages/nowind-ui/`](../nowind-ui/CONTEXT.md) at the same version and holds nothing else: no stylesheet and no export. People install `nowind-ui`.

| Task | Read next | Load when |
|---|---|---|
| Change what the command does | [`packages/tools/CONTEXT.md`](../tools/CONTEXT.md) | Always: its source is `packages/tools/src/cli.mjs`, not a file here |
| Change what the package ships | [Files](INDEX.md#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/nowind/package.json` |
