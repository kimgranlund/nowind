# packages/tools: the purge, the lint, the lookup and the build plugins

`packages/tools/` is the npm package `@nowind-ui/tools`: the tools that ship to people, as their sources (`packages/tools/src/`), with no build step, and their fixtures. `nowind-ui` ships copies of them in `packages/nowind-ui/dist/js/` (`tooling/build/runtime.mjs`, [`packages/nowind-ui/CONTEXT.md`](../nowind-ui/CONTEXT.md)). The lint and the purge are each two modules: `lint.browser.mjs` and `purge.browser.mjs` hold the rules, import nothing and use nothing of Node's, so a page can load them (checked: `packages/tools/test/check.mjs`); `lint.mjs` and `purge.mjs` read files and are the commands. `find.mjs` looks a name up in the manifests, and `cli.mjs` is the `nowind` command over all three. They read core's data: beside a copy, then the repository's `packages/core/`, then an installed `@nowind-ui/core`. The checks that run them are in [`tooling/checks/CONTEXT.md`](../../tooling/checks/CONTEXT.md).

| Task | Read next | Load when |
|---|---|---|
| Change a tool | Its row in [Files](INDEX.md#files), then the header of its file | Before any edit here |
| Change what the page lint reads | [The page lint reads text too](#the-page-lint-reads-text-too) | Before changing `pageLint` or its false findings |
| Change what the package ships | [Files](INDEX.md#files), then [`tooling/release/CONTEXT.md`, Packaging](../../tooling/release/CONTEXT.md#packaging) | Before editing `packages/tools/package.json` |

## The page lint reads text too

`pageLint` finds `class="…"` and `style="…"` by their quotes in a page's whole body. So a sentence that shows markup is reported as if it were markup, and an attribute whose name ends in `-class` or `-style` is read as one. The six findings on `apps/docs/docs/changelog.html` that name its sample code come from this and are harmless. The owner's decision: it stays, since every try to leave the text out hid real findings, which is worse. Five versions failed review ([#78](https://github.com/kimgranlund/nowind/pull/78), [#79](https://github.com/kimgranlund/nowind/pull/79)):

- **A pattern for a tag, or for text between tags,** lost real tags near a `>` or `<` in a value, a script with `<` and an apostrophe, or a sample split by an element.
- **An HTML tokenizer that says what is text** ends a tag early at template code (`<?= $a->b ?>`, `href="<%= item["url"] %>"`), so the rest of the tag counted as text.
- **The same, only on pages whose tags are all plain HTML,** missed template code in the head or a tag's name, reported strings a script joins, no longer read Vue's `active-class`, and its pattern for a plain tag took seconds on a tag with 26 `:name` attributes.

Ask the owner before another try. One that only removes findings `main` gives can't add false ones; compare it with `main` on template pages, scripts that build markup and long tags, not only on the site's pages.
