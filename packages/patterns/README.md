# @nowind-ui/patterns

[Nowind](https://kimgranlund.github.io/nowind/)'s pattern, block and widget contracts: worked surfaces (sign in, a pricing section, an app shell, a weather card) as trees of the component contracts in `@nowind-ui/components`, with their schemas.

```bash
npm install @nowind-ui/patterns
```

| Import | File |
|---|---|
| `@nowind-ui/patterns/patterns/<id>.json` | A pattern: a component tree and the data it opens with |
| `@nowind-ui/patterns/blocks/<id>.json` | A block, a whole section of a page, which may embed patterns |
| `@nowind-ui/patterns/widgets/<id>.json` | A widget: one tree per size, small, medium and large |
| `@nowind-ui/patterns/schema/<kind>.schema.json` | The pattern, block and widget schemas, which `$ref` `@nowind-ui/components`' `common.schema.json` |

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/patterns/`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
