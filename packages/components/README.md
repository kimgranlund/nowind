# @nowind-ui/components

[Nowind](https://kimgranlund.github.io/nowind/)'s component contracts as data: what each component accepts (its props) and renders (its parts, with a class set per variant), with the JSON Schemas they pass and the modules that draw them. No dependencies.

```bash
npm install @nowind-ui/components
```

| Import | File |
|---|---|
| `@nowind-ui/components/components/<id>.json` | One contract per component |
| `@nowind-ui/components/schema/<kind>.schema.json` | The component schema and the definitions every kind shares |
| `@nowind-ui/components/lib/render.mjs` | `render(contract, props)`: a contract drawn as an HTML string, no DOM |
| `@nowind-ui/components/lib/chart-geometry.mjs` | The chart and table geometry a contract's `derive` reads |
| `@nowind-ui/components/lib/schema.mjs` | The small JSON Schema validator the contracts and the A2UI runtime share |

The markup uses Nowind's classes, so a page needs Nowind's CSS (`nowind-ui`).

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/components/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
