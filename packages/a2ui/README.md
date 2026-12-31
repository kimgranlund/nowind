# @nowind-ui/a2ui

> **Experimental.** This package may break in a minor release; the [changelog](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) says what changed. Pin an exact version. The CSS it draws with, `nowind-ui`, is stable ([Stability](https://github.com/kimgranlund/nowind#stability)).

The A2UI runtime for [Nowind](https://nowind.nonoun.io/): a `Surface` takes A2UI messages, checks them against the catalog, draws each component from its Nowind contract, writes bound fields back to the data model and sends actions. It ships with its catalog and the components manifest, and installs `@nowind-ui/components` and `@nowind-ui/catalogs`, which they come from. It was `nowind-a2ui` until 0.47.0.

**Agents:** start at [`llms.txt`](https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.12.0/llms.txt) (and [`agents.json`](https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.12.0/agents.json), the same as data): what to load, every registry, whole example pages, the rules and the lint, with no install.

The runtime draws Nowind classes, so the page needs Nowind's CSS: install `nowind-ui` (or `@nowind-ui/core`, its optional peer) beside it, or link the stylesheet from the CDN.

```bash
npm install @nowind-ui/a2ui nowind-ui
```

```js
import "nowind-ui";
import { loadCatalog, Surface } from "@nowind-ui/a2ui";
const lib = await loadCatalog();
const surface = new Surface(document.querySelector("#app"), lib, { onAction: (a) => console.log(a) });
```

Or from the CDN, with no install:

```js
import { loadCatalog, Surface } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.12.0/dist/js/a2ui.bundle.js";
```

| Import | File |
|---|---|
| `@nowind-ui/a2ui` | The runtime in one file with no imports (`dist/js/a2ui.bundle.js`), with its types |
| `@nowind-ui/a2ui/modules` | The same runtime as separate modules (`dist/js/a2ui.js`), with its types |
| `@nowind-ui/a2ui/kernel` | The surface kernel (`dist/js/kernel.js`): `parse`, `print`, `run`, `diff`, `Session`, `transition`, `composition`, `escapeKey`, with its types; the `nowind-surface` command runs it |
| `@nowind-ui/a2ui/bridge` | The WebMCP bridge (`dist/js/bridge.js`), with its types |
| `@nowind-ui/a2ui/components.index.json`, `/chooser.json` | The components index and the chooser, for an agent picking a part |
| `@nowind-ui/a2ui/components.d.ts` | Each A2UI node and each contract's props, as TypeScript |
| `@nowind-ui/a2ui/catalog.json` | The full catalog, every contract embedded, with the pattern, block and widget surfaces and each contract's docs, for an agent writing surfaces |
| `@nowind-ui/a2ui/catalog.runtime.json` | Only what drawing reads; `loadCatalog()` loads it by default, from beside the runtime |
| `@nowind-ui/a2ui/components.manifest.json` | Every component, pattern and block: summary, use, avoid, docs page and the classes its examples use |

### Let a browser agent use the surface (WebMCP)

`bridge(surface)` registers the surface with the page's model context ([WebMCP](https://webmachinelearning.github.io/webmcp/), `navigator.modelContext`) as four tools: `nowind_snapshot` (the components and the data model), `nowind_query` (components by id or type, or the data at a path), `nowind_act` (A2UI messages, or a press of a component's action, each checked against the catalog, and a data update against the surface's own path and root rules, before it applies, so a refused one reports `applied: false`; `dryRun` only checks) and `nowind_subscribe` (data edits, actions and errors since a cursor). It is opt-in, and does nothing in a browser without a model context. `dispose()` unregisters the tools.

```js
import { bridge } from "https://cdn.jsdelivr.net/npm/@nowind-ui/a2ui@1.12.0/dist/js/bridge.js";
const tools = bridge(surface);  // or bridge(surface, { prefix: "orders_" })
```

### Edit a surface with commands

Every edit is one line: `add Button #send in #root at 0 label="Send"`, `set #send variant=primary`, `move #send in #footer`, `remove #send`, `data /contact/name="Ada"`, each with an optional `-- why` (one line). A data path's keys are JSON pointer segments (`~1` a slash, `~0` a tilde); quote a path that holds anything but ASCII letters, digits and `_~.-/:@$` (a space, an `=`, a quote, a bracket): `data "/a b"=1`. An empty top-level key has no path, so name the key. The kernel applies a list of them as one transaction, checks every changed component against the catalog and the whole surface at the end, and changes nothing when any line fails. A plan shows the diff and keeps nothing; an agent's edit that touches more than 12 components becomes a proposal a person accepts; each applied transaction keeps its undo. A proposal is for the surface it was made on: after any newer edit, undo or redo, `accept` refuses it with `stale: true`, and running its steps again makes a new one. An edit that changes nothing says `unchanged: true` and leaves the history and the redo alone. `--lint` (or `lint: true`) adds the studio's composition rules, such as a navbar with one labelled button and Sections that hold Containers, and refuses a change that adds a problem; `composition(surface)` lists them.

```bash
npx -p @nowind-ui/a2ui nowind-surface surface.json 'add Text #note in #root text="Saved"' 'set #save variant=primary' --plan
npx -p @nowind-ui/a2ui nowind-surface surface.json -f edits.txt --as agent --write
```

```js
import { Session } from "@nowind-ui/a2ui/kernel";
const s = new Session(surface, { catalog: lib.catalog });
s.run(['add Text #note in #root text="Saved" -- confirm the save']);
s.undo();
```

`nowind-surface surface.json --mcp --write` serves the surface to an MCP client over stdio instead: `surface_run`, `surface_plan`, `surface_undo`, `surface_redo`, `surface_script` and `surface_snapshot`, all through one session, with the statuses above. Add it to a client as the command `npx -p @nowind-ui/a2ui nowind-surface surface.json --mcp --write`.

`nowind-surface` exits 0 when it applied or planned, 1 when refused, 2 on bad usage and 3 when it made a proposal; `--json` prints the steps, their undo, the diff and the surface.

`loadCatalog()` finds its catalog one folder up from the runtime, so keep `dist/` as it is. Pass the full catalog's URL to `loadCatalog` when a page needs the patterns, blocks and widgets.

Its source is in the [Nowind repository](https://github.com/kimgranlund/nowind) (`packages/a2ui/src/a2ui.js`); [CHANGELOG.md](https://github.com/kimgranlund/nowind/blob/main/CHANGELOG.md) lists what changed. MIT.
