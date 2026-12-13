# contracts: what each component, pattern, block and widget accepts and renders

`contracts/` holds the contracts as data, their schemas and the A2UI catalog written from them. `tooling/checks/contracts.mjs` checks them; `scripts/render.mjs` draws them.

| Task | Read next | Load when |
|---|---|---|
| Change or add a contract | [`contracts/CONTRIBUTING.md`](CONTRIBUTING.md) | Before any edit here |
| Change a contract's classes | [`site/INSTRUCTIONS.md`](../site/INSTRUCTIONS.md) | Before the edit: the examples rules hold for a contract's classes |
| Find what a file here is | [Files](#files) | Before editing it; `contracts/a2ui.catalog.json` changes through `tooling/build/a2ui.mjs` |

## Files

| Path | What it is | Edit by hand? |
|---|---|---|
| `contracts/` | The contracts: what each component, pattern and block accepts and renders, as data. The single source the docs, the registry, the A2UI catalog and the recipes are moving to | yes |
| `contracts/components/*.json` | Component contracts, covering every component in A2UI's v1.0 basic catalog in Nowind's own shape (Text, Image, Icon, Video, AudioPlayer, Row, Column, List, Card, Tabs, Modal from dialog, Divider, Button, TextField, CheckBox, ChoicePicker from choice-group, Slider, DateTimeInput from date-time-field) plus Carousel, Select, Link, the forms batch (Textarea, Number field, File upload, Tag input, Date range, Combobox, Colour picker, One-time code, Calendar) the actions and feedback batch (Icon button, Text trigger, Segmented, Badge, Tag, Alert, Toast, Empty state, Loading, Banner, Callout) and the navigation, overlays and disclosure batch (Breadcrumbs, Pagination, Steps, Sidebar navigation, Navbar, Tree with its Tree folder, Accordion, Tooltip, Popover menu, Action menu, Popover card, Drawer, Command palette) and the data display and agent batch (Avatar, Progress bar, Table with sorting, Description list, Stat, Timeline, Code block, Chart, Keyboard key, Media card, Response actions, Trace, Composer, Chat list): props, the anatomy as parts with base classes and a class set per variant value, states, events, accessibility, examples, and the recipes the recipe makes. The machine-readable layer an A2UI catalog will be exported from | yes |
| `contracts/schema/common.schema.json` | Shared definitions every contract kind refers to (`common.schema.json#/$defs/…`): Prop, Part, Pseudo, State, A11y, Glyph, Example, Recipe, A2ui, Since, Id | yes |
| `contracts/schema/component.schema.json` | The component contract schema, built from the shared definitions | yes |
| `contracts/schema/pattern.schema.json` | The pattern contract schema: a pattern as a component tree (the flat node list A2UI uses) with the data it opens with | yes |
| `contracts/schema/block.schema.json` | The block contract schema: a block as a component tree whose nodes may embed a pattern (`{id, pattern, set, drop}`: its root takes the node's id, `set` changes a pattern node's props by id, `null` clearing one, `drop` leaves nodes out) | yes |
| `contracts/blocks/*.json` | Block contracts: every block (a whole section of a page) as a component tree, built from Section, the layout primitives and its components, embedding the patterns its docs entry names. `expandBlock` in `tooling/checks/contracts.mjs` expands each embedded pattern into the flat list (ids prefixed with the node's id, its data and bound paths moved under it); the expanded tree is checked like a pattern's, and the tree must embed exactly the patterns its docs entry names. All 9 are trees | yes |
| `contracts/patterns/*.json` | Pattern contracts: every pattern as a component tree, each node a component contract and its props, with `data` for every bound path. `tooling/checks/contracts.mjs` renders and lints each, runs the gateway's A2UI surface check on it, fails a node root can't reach, and matches the components it uses to its docs entry (`DRAWN_BY` maps form-controls, sortable-table and rich-text to the contracts that draw them; layout and text primitives need no naming). All 28 are trees | yes |
| `contracts/a2ui.catalog.json` | The A2UI catalog: each contract that names itself for A2UI (`a2ui.name`) as a JSON Schema (props as literals or `{path}` bindings, children as ids, an action when it has events), the message shapes, the contract file behind each component, the pattern trees as `patterns`, the block trees, expanded, as `blocks`, and the widget trees, one per size, as `widgets` | no, `node tooling/build/a2ui.mjs` |
| `contracts/widgets/*.json` | Widget contracts: one component tree per size (`sizes.small`, `.medium`, `.large`), each rooted in a Widget at that size, over one data model. `tooling/checks/contracts.mjs` checks each tree as it checks a pattern's and matches the components they use to the docs entry | yes |
| `contracts/schema/widget.schema.json` | The widget contract schema: `sizes` with a tree for each size, and the data they share | yes |
