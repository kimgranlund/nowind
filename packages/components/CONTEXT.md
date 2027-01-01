# packages/components: the component contracts and the modules that draw them

`packages/components/` is the npm package `@nowind-ui/components`: what each component accepts and renders, as data (`packages/components/components/`), the schemas (`packages/components/schema/`), and the modules that draw a contract (`packages/components/lib/`). `tooling/checks/contracts.mjs` checks them; `packages/components/lib/render.mjs` draws them. The pattern, block and widget trees built from them are in [`packages/patterns/CONTEXT.md`](../patterns/CONTEXT.md), and the A2UI catalog written from both in [`packages/catalogs/CONTEXT.md`](../catalogs/CONTEXT.md).

| Task | Read next | Load when |
|---|---|---|
| Change or add a contract | [`packages/components/CONTRIBUTING.md`](CONTRIBUTING.md) | Before any edit here or in `packages/patterns/` |
| Change a contract's classes | [`apps/docs/INSTRUCTIONS.md`](../../apps/docs/INSTRUCTIONS.md) | Before the edit: the examples rules hold for a contract's classes |
| Find what a file here is | [Files](INDEX.md#files) | Before editing it |

The `data-nw-*` attributes mark the parts whose classic utility stack yields to linked geometry inside `data-spacing="linked"`. Keep them in the runtime catalog. The Textarea wrapper uses data-nw-field so its label gap and multiline insets follow the local theme. A field's actions go in its own slot beside the input, in reading order. Keep the accessible label outside the box.
