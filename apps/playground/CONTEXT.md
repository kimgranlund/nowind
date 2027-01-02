# apps/playground: the playground, the dev server and its gateway

`apps/playground/` holds the playground, served at /site/playground/ (the mount table, [`apps/CONTEXT.md`](../CONTEXT.md)): demos that do something, one project per folder, and the dev server with the gateway it mounts, which no URL serves (`UNSERVED` in `apps/mounts.mjs`). The examples rules in [`apps/docs/INSTRUCTIONS.md`](../docs/INSTRUCTIONS.md) hold for every page here; how to add a project is in [`apps/docs/CONTRIBUTING.md`](../docs/CONTRIBUTING.md#adding-a-playground-project).

| Task | Read next | Load when |
|---|---|---|
| Change a demo, the server or the gateway | Its row in [Files](INDEX.md#files) | Before any edit here |
| Write or change a demo page | [`apps/docs/INSTRUCTIONS.md`](../docs/INSTRUCTIONS.md) | Before the edit: the examples rules hold here |

The class projection in `playground-agent.mjs` uses core by default and keeps explicit pack names on role classes and optional classes. The staged tests in `tooling/build/surfaces.test.mjs` check both projects against their prompt limits.

## Local preview

After `npm run build`, run `npm run dev` and open `http://localhost:8765/`. The server uses the same [Pages stage](../../tooling/build/pages.mjs) as production, including the product, guides, Night Shift and sitemap. The legacy /site/ URL forwards to the root. The gateway still handles local API requests first.

Closing the terminal or stopping the server removes its own private preview. After a hard kill the next start checks the marker in each preview directory. It reclaims a stage only when its path and host match, its process is gone and it contains only known preview entries. On POSIX the marker must belong to the current user. Keep unmarked folders, including previews from older versions. Give containers sharing a checkout distinct hostnames when they have separate process IDs. Otherwise one server can mistake another’s live preview for an abandoned one.

The server refreshes its private copy under review/ on the next request after a source edit. It watches the root directory for editors that replace files on save. On systems without recursive watches it checks directory identities and modification times on cache hits in case a removal went unreported. It refreshes watches before restaging to include new and replaced folders. Rebuild generated assets after editing their inputs. Restart the server after changing an imported server or generator module. Only requesting the share PNG needs a browser.

## The public server

The published studio (GitHub Pages) can hold no key, so its chat asks `connection.server` in `apps/playground/studio/session.json`: the Worker in `apps/playground/server/`. On this machine the page finds the gateway first and never asks it.

- **It costs the owner money, and has no daily limit.** The owner's decisions: anyone may use it, as often as they like, on Sonnet 5.6 with the full context. `DOLLARS_PER_DAY` (all visitors together) and `ANSWERS_PER_VISITOR` in `wrangler.toml` are `none`; a whole number there sets a limit again, counted at a call's worst cost before it is made, and a missing or misspelt one refuses every answer. What is left holds one answer, not a day: its size, length and history (`LIMITS`), and two of the canvas's own repairs for each answer. (checked) Check: `tooling/checks/studio-server.test.mjs`.
- **The owner's own link lifts a daily limit, when there is one.** The owner's decision: `https://nowind.nonoun.io/site/playground/studio/#pass=…` with the secret `STUDIO_OWNER_PASS` (32 characters or more, in the environment `cloudflare`; a deploy hands it to the Worker) has no daily limit and counts toward nobody's, so only the key's own limit at Anthropic holds it. The page keeps the pass in the browser and takes it out of the address; `#pass=` forgets it. A new secret and a deploy end an old link. (checked) Check: `tooling/checks/studio-server.test.mjs`.
- **A page chooses only its words.** The model, thinking, length and first instruction are the server's (`LIMITS`). A new model needs its price in `PRICES`, or the bundle fails.
- **It keeps no address and logs no words.** A visitor is a keyed hash, cleared when the day is over. Judgement.
- **It goes live only by hand.** The owner starts `.github/workflows/studio-server.yml` on `main`; a merge deploys nothing. Deploy again after a change here, in `playground-agent.mjs`, the context files or the A2UI catalog, or the published page asks an older agent. (checked) Check: `tooling/checks/apps.mjs` 10d.
- **Its key is its own**, in the environment `cloudflare` (`ANTHROPIC_API_KEY`, handed to the Worker as `NOWIND_ANTHROPIC_API_KEY`), made by the owner for this server alone, with a spend limit of its own at Anthropic, the only thing that bounds the cost while there is no daily limit. Judgement.
