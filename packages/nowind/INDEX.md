# packages/nowind: index

What each file in `packages/nowind/` is, and whether it is edited by hand. The routes for working here are in [`packages/nowind/CONTEXT.md`](CONTEXT.md).

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `packages/nowind/package.json`, `packages/nowind/README.md`, `packages/nowind/LICENSE` | The package: `nowind`, at the shared version, with `repository.directory` `packages/nowind`, one command (`nowind`) and one dependency, `nowind-ui` at that version. It has no exports. The LICENSE is a copy of the root's | yes |
| `packages/nowind/bin/nowind.mjs` | The command: finds `nowind-ui`'s own (`packages/nowind-ui/dist/js/nowind.cli.mjs`) where npm installed it and runs it in the same process, so its output and exit codes are the same. `nowind-ui` and `@nowind-ui/tools` carry a command of the same name, and in a project or under `npx` npm links the tools' copy, which is the same code; this file runs after a global install | yes |
| `packages/nowind/test/check.mjs` | The package's own checks (`npm test -w nowind`): it depends on `nowind-ui` alone and ships no other command, and a lookup, a wrong name and no name give the output and the exit code of `nowind-ui`'s command, in a folder laid out as npm installs it; with the `BREAKS` that prove each fires (`tooling/checks/breaks.mjs`) | yes |
| `packages/nowind/llms.txt`, `packages/nowind/agents.json` | The shared agent entry files for this package, including component contract and class-to-token lookup | no, `tooling/build/agents.mjs` |
