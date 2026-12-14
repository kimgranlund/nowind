# @nowind-ui/tools

[Nowind](https://kimgranlund.github.io/nowind/)'s tools: the purge, which cuts Nowind's stylesheet to the classes a site uses, the lint for HTML, JSX and TSX, and the Vite and PostCSS plugins that purge the stylesheet in a build. They read `@nowind-ui/core`'s data, which installs with them.

```bash
npm install -D @nowind-ui/tools
npx nowind-purge node_modules/@nowind-ui/core/dist/nowind.min.css src --out public/nowind.css
npx nowind-lint src
```

| Import | What it is |
|---|---|
| `@nowind-ui/tools/purge` | The purge as a module |
| `@nowind-ui/tools/lint` | The lint as a module |
| `@nowind-ui/tools/vite`, `@nowind-ui/tools/postcss` | The build plugins, with types |

`nowind-ui` ships the same tools as `nowind-ui/purge`, `nowind-ui/lint`, `nowind-ui/vite` and `nowind-ui/postcss`.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/tools/`); the [README](https://github.com/kimgranlund/nowind#readme) is the full guide and [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
