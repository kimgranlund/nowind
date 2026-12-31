# nowind

The `nowind` command by its short name. It runs the command of [`nowind-ui`](https://www.npmjs.com/package/nowind-ui) at the same version, and holds nothing else.

```sh
npx nowind find btn              # what a class, recipe or token is
npx nowind lint --page page.html # check a page
npx nowind --help                # the rest
```

**To use Nowind, install `nowind-ui`, not this package:** `npm install nowind-ui`. It has the stylesheets and the same `nowind` command. With both installed globally, npm refuses the second, since each brings that command.

[Documentation](https://nowind.nonoun.io/) · [Source](https://github.com/kimgranlund/nowind)
