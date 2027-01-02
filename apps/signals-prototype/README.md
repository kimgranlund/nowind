# Nowind Signals

The approved ticket queue and roadmap, kept as the regression fixture for [#165](https://github.com/kimgranlund/nowind/issues/165). It runs on the shipped `@nowind-ui/core/signals`, and later phases replace more of what is inside and replay the same journey. It is outside the Pages mounts and the published packages, and its names are not public API.

It came from commit `5ce21e3f` on `claude/docs-pilot`, taken onto `main` for [#166](https://github.com/kimgranlund/nowind/issues/166). The gateway is a script on your own machine: no model, key or outside service.

## Run it

From a clean checkout, with Node 24 or later:

```sh
npm ci && npm run build
cd apps/signals-prototype && node server.mjs
```

Visit [the specification](http://127.0.0.1:5253/) or [the ticket list](http://127.0.0.1:5253/tickets.html). Set `PORT` for another port. The tickets live in the page, so Reset sample or a reload brings the first queue back.

## Try it

- Run the move and leave it alone. Read the receipt for the input, focus, selection, popover and method. Undo. Repeat while replacing the selected word. Press Enter after it moves and undo twice to undo the title and move separately.
- Save during the stream. The saved change invalidates the plan. Test Stop and the broken stream under Try another command. Expand JSON stream to inspect parsed frames. A truncated final frame is rejected before display. Manual actions require Apply.
- Open [forced fallback](http://127.0.0.1:5253/tickets.html?fallback=1) at desktop width. Start the guided move, immediately Shift+Tab three times. Check for a paused move before revision advances. Press Escape to release the popover.

## Test it

```sh
python3 -m pip install playwright && python3 -m playwright install chromium webkit firefox
python3 tests/run.py
```

`run.py` starts a server of its own on a free port, so a preview you have open is never what gets tested. It runs:

| File | What it holds |
|---|---|
| `tests/stream.test.mjs` | The server's scope and the stream's bounds. Needs only Node, and `tooling/checks/apps.mjs` runs it on every PR |
| `tests/app.py` | Layout from 320 to 1380 pixels and each command |
| `tests/review.py` | The phone and paused-move findings from the prototype's review |
| `tests/journey.py` | #165's journey: the input, focus, text range, details and DOM moves as the order changes, stale and broken proposals, rows that would cross, every Tab stop on a phone, names, and the page without scripts |
| `tests/parts.py`, `tests/parts.mjs` | Button, Split button, Button group, Icon button, Segmented control and Action menu in the rows of a store's list, drawn from their contracts: pointer, touch and keyboard, menus open through a new order, deletion, right to left, a token of one row, measuring, stopping, and the page without scripts |

All but the first run in Chromium, WebKit and Firefox, each as it comes and with the fallback forced. WebKit has no `moveBefore`, so both of its runs use the fallback. They need a browser, so they aren't in GitHub's checks. `SIGNALS_ENGINES=firefox` runs the journey in one browser. To save captures in the ignored `review` folder, run `tests/screens.py` with `SIGNALS_SCREENSHOTS=1` and the server running.

## Not covered

For one frame after a `moveBefore`, Firefox 159 can send a key press to the page, not to the element with the focus. A plain `moveBefore` without Signals does the same, and the fallback, which leaves the row in use where it is, doesn't. `parts.py` waits a frame before it presses one. Whether Signals should use the fallback in Firefox is open.

One flat list, explicit disposal, three actions and two ways to reorder. Screen readers, phone keyboards, input method editors, performance budgets and live provider adapters have not been tested.
