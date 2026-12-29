# apps/playground: the playground, the dev server and its gateway

`apps/playground/` holds the playground, served at /site/playground/ (the mount table, [`apps/CONTEXT.md`](../CONTEXT.md)): demos that do something, one project per folder, and the dev server with the gateway it mounts, which no URL serves (`UNSERVED` in `apps/mounts.mjs`). The examples rules in [`apps/docs/INSTRUCTIONS.md`](../docs/INSTRUCTIONS.md) hold for every page here; how to add a project is in [`apps/docs/CONTRIBUTING.md`](../docs/CONTRIBUTING.md#adding-a-playground-project).

| Task | Read next | Load when |
|---|---|---|
| Change a demo, the server or the gateway | Its row in [Files](INDEX.md#files) | Before any edit here |
| Write or change a demo page | [`apps/docs/INSTRUCTIONS.md`](../docs/INSTRUCTIONS.md) | Before the edit: the examples rules hold here |

## The public server

The published studio (GitHub Pages) can hold no key, so its chat asks `connection.server` in `apps/playground/studio/session.json`: the Worker in `apps/playground/server/`. On this machine the page finds the gateway first and never asks it.

- **It costs the owner money, so each limit refuses when in doubt.** The owner's decisions: anyone may use it, `DOLLARS_PER_DAY` for all visitors together and `ANSWERS_PER_VISITOR`, both in `wrangler.toml`, and Sonnet 5.6 with the full context. A call's worst cost is counted before it is made. (checked) Check: `tooling/checks/studio-server.test.mjs`.
- **The owner's own link lifts both.** The owner's decision: `https://nowind.nonoun.io/site/playground/studio/#pass=…` with the secret `STUDIO_OWNER_PASS` (32 characters or more, in the environment `cloudflare`; a deploy hands it to the Worker) has no daily limit and counts toward nobody's, so only the key's own limit at Anthropic holds it. The page keeps the pass in the browser and takes it out of the address; `#pass=` forgets it. A new secret and a deploy end an old link. (checked) Check: `tooling/checks/studio-server.test.mjs`.
- **A page chooses only its words.** The model, thinking, length and first instruction are the server's (`LIMITS`). A new model needs its price in `PRICES`, or the bundle fails.
- **It keeps no address and logs no words.** A visitor is a keyed hash, cleared when the day is over. Judgement.
- **It goes live only by hand.** The owner starts `.github/workflows/studio-server.yml` on `main`; a merge deploys nothing. Deploy again after a change here, in `playground-agent.mjs`, the context files or the A2UI catalog, or the published page asks an older agent. (checked) Check: `tooling/checks/apps.mjs` 10d.
- **Its key is its own**, in the environment `cloudflare` (`ANTHROPIC_API_KEY`, handed to the Worker as `NOWIND_ANTHROPIC_API_KEY`), made by the owner for this server alone, with a spend limit of its own at Anthropic, which holds if a count here ever fails. Judgement.
