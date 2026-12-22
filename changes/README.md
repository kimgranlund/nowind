# changes: what the next release notes will say

One file per PR, so two PRs never edit the same line of `CHANGELOG.md`. Name it after the change (`find-command.md`) and write what people would notice, one bullet each, as the changelog has them:

```md
- **`nowind find` looks a name up.** It says what a recipe, class or token is, and what to write in place of a removed one.
```

Write a link as `CHANGELOG.md` would, from the repository's root. `tooling/release/release.mjs` puts every file's bullets under the new version in `CHANGELOG.md`, in file name order, and deletes the files. This README stays.
