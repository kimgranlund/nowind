# Nowind Signals

Local implementation reference for the approved ticket-list prototype and roadmap, tracked in [#165](https://github.com/kimgranlund/nowind/issues/165). It is outside the Pages mounts and published packages. It uses the built core CSS and local fonts. The gateway is a scripted loopback fixture. Reload to reset all data.

After running the repository build, run `node server.mjs` from this directory and visit [the specification](http://127.0.0.1:5253/) or [the ticket list](http://127.0.0.1:5253/tickets.html). Choose a free port with PORT if needed. Use the same value for browser tests.

## Review

- Run the move and leave it alone. Read the receipt for the input, focus, selection, popover and method. Undo. Repeat while replacing the selected word. Press Enter after it moves and undo twice to undo the title and move separately.
- Save during the stream. The saved change invalidates the plan. Test Stop and the broken stream under Try another command. Expand JSON stream to inspect parsed frames. A truncated final frame is rejected before display. Manual actions require Apply.
- Open [forced fallback](http://127.0.0.1:5253/tickets.html?fallback=1) at desktop width. Start the guided move, immediately Shift+Tab three times. Check for a paused move before revision advances. Press Escape to release the popover.

## Tests

Run from this directory with Node 26 and Python Playwright with Chromium and WebKit. The last three commands use the running dev server. Set SIGNALS_SCREENSHOTS=1 to save optional captures under the ignored review directory.

```sh
node --test tests/stream.test.mjs
python3 tests/core.py
python3 tests/app.py
python3 tests/review.py
python3 tests/screens.py
```

The prototype covers a single flat list, explicit disposal, three actions and two reorder paths. Screen readers, physical mobile keyboards, IME, Firefox, performance budgets and live provider adapters still need verification.
