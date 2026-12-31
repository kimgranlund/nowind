"""The acceptance journey of issue 165, step by step, in one browser and path at a time. tests/run.py runs it."""
import json
import os
from playwright.sync_api import sync_playwright

ORIGIN = 'http://127.0.0.1:' + os.environ.get('PORT', '5253')
ENGINES = os.environ.get('SIGNALS_ENGINES', 'chromium webkit firefox').split()

# Reads the page on its own, not through the receipt the page shows. The list's observer runs as the order changes, before
# the browser paints it. The result's observer catches a success message that comes before the row is in place.
WATCH = """() => {
  const list = document.querySelector('#tickets'), result = document.querySelector('#result')
  const first = () => list.querySelector('li').dataset.nwKey
  const node = document.querySelector('[data-nw-key="NW-104"] input')
  const seen = window.seen = {moves: [], early: [], calls: 0}
  for (const name of ['moveBefore', 'insertBefore']) {
    const own = list[name]
    if (own) list[name] = function (...args) { if (args[0].parentNode === list) seen.calls++; return own.apply(list, args) }
  }
  let order = first()
  new MutationObserver(() => {
    if (first() === order) return
    order = first()
    const input = document.querySelector('[data-nw-key="NW-104"] input')
    seen.moves.push({first: order, sameNode: input === node, focus: document.activeElement === input, value: input.value,
      range: input.value.slice(input.selectionStart, input.selectionEnd), start: input.selectionStart, end: input.selectionEnd,
      details: input.closest('li').querySelector('[popover]').matches(':popover-open'), domMoves: seen.calls})
    seen.calls = 0
  }).observe(list, {childList: true})
  new MutationObserver(() => {
    const said = result.textContent.match(/^(NW-\\d+) moved from/)
    if (said && first() !== said[1]) seen.early.push(result.textContent + ' while ' + first() + ' is first')
  }).observe(result, {childList: true, characterData: true, subtree: true})
}"""


class Queue:
    def __init__(self, browser, fallback, size=(1280, 920), **options):
        self.page = browser.new_page(viewport={'width': size[0], 'height': size[1]}, **options)
        self.page.set_default_timeout(8000)
        self.errors = []
        self.page.on('pageerror', lambda e: self.errors.append(str(e)))
        self.page.goto(ORIGIN + '/tickets.html' + ('?fallback=1' if fallback else ''))

    def watch(self): self.page.evaluate(WATCH)
    def seen(self): return self.page.evaluate('window.seen')
    def order(self): return self.page.eval_on_selector_all('#tickets li', 'rows => rows.map(r => r.dataset.nwKey.slice(3)).join(" ")')
    def title(self, id): return self.page.locator(f'[data-nw-key="{id}"] input')
    def said(self): return self.page.inner_text('#result')
    def revision(self): return int(self.page.inner_text('#count').rsplit(' ', 1)[1])
    def key(self, *keys): [self.page.keyboard.press(k) for k in keys]
    # WebKit's Tab stops at fields only, as Safari's does; with Option it stops at every control.
    def hold_enter(self, selector):
        """Enter on a control, held past the repeat delay, as the keyboard sends it."""
        self.page.focus(selector)
        self.page.keyboard.down('Enter')
        self.page.wait_for_timeout(500)
        for _ in range(6):
            self.page.keyboard.down('Enter')
            self.page.wait_for_timeout(40)
        self.page.keyboard.up('Enter')
        self.settle()

    def tab(self): self.key('Alt+Tab' if self.page.context.browser.browser_type.name == 'webkit' else 'Tab')
    def tab_back(self): self.key('Alt+Shift+Tab' if self.page.context.browser.browser_type.name == 'webkit' else 'Shift+Tab')
    def run(self): self.page.click('#run')
    def settle(self): self.page.wait_for_function('document.querySelector("#stop").hidden')
    def wait(self, text): self.page.wait_for_function('t => document.querySelector("#result").textContent.includes(t)', arg=text)

    def undo_all(self):
        """How many entries the history holds, counted by undoing them."""
        count = 0
        while self.page.is_enabled('#undo'):
            self.page.click('#undo')
            count += 1
        return count

    def in_view(self, selector):
        box = self.page.locator(selector).bounding_box()
        size = self.page.viewport_size
        assert box and box['y'] >= 0 and box['y'] + box['height'] <= size['height'], (selector, box)

    def close(self):
        seen = self.page.evaluate('window.seen?.early ?? []')
        assert not seen, seen
        assert not self.errors, self.errors
        self.page.close()


QUEUED, MOVED = '101 102 103 104 105 106', '104 101 102 103 105 106'


def move_while_typing(browser, fallback):
    q = Queue(browser, fallback)
    q.watch()
    q.run()
    assert q.page.evaluate('getSelection().toString() || document.activeElement.value.slice(document.activeElement.selectionStart, document.activeElement.selectionEnd)') == 'monitors'
    q.page.keyboard.type('levels')
    q.settle()
    [move] = q.seen()['moves']
    want = {'first': 'NW-104', 'sameNode': True, 'focus': True, 'value': 'Check the levels', 'range': '', 'start': 16, 'end': 16, 'details': True}
    assert {k: move[k] for k in want} == want, move
    # The native path moves the ticket once. The fallback leaves it alone and moves the three rows above it.
    method = 'moveBefore' if not fallback and q.page.evaluate('"moveBefore" in Element.prototype') else 'insertBefore'
    assert move['domMoves'] == (1 if method == 'moveBefore' else 3), move
    receipt = ', '.join(q.page.locator('#receipt dl').inner_text().split('\n'))
    q.key('Enter')
    assert q.revision() == 2 and q.title('NW-104').input_value() == 'Check the levels'
    q.page.click('#undo')
    assert q.title('NW-104').input_value() == 'Check the monitors' and q.order() == MOVED
    q.page.click('#undo')
    assert q.order() == QUEUED and q.page.is_disabled('#undo')
    q.close()
    return {'method': method, **{k: v for k, v in move.items() if k != 'first'}, 'receipt': receipt}


def move_a_selection(browser, fallback):
    q = Queue(browser, fallback)
    q.watch()
    q.run()
    q.settle()
    [move] = q.seen()['moves']
    assert move['sameNode'] and move['focus'] and move['details'] and move['range'] == 'monitors' and move['value'] == 'Check the monitors', move
    assert 'Selection kept' in q.page.inner_text('#receipt')
    q.close()


def refuse_what_went_stale(browser, fallback):
    q = Queue(browser, fallback)
    q.watch()
    q.run()
    q.page.keyboard.type('mix')
    q.key('Enter')
    assert q.revision() == 1
    q.settle()
    assert 'queue changed' in q.said() and q.order() == QUEUED and q.revision() == 1
    assert q.title('NW-104').input_value() == 'Check the mix'
    q.run()
    q.page.click('#stop')
    q.settle()
    assert 'Stopped' in q.said() and q.order() == QUEUED and q.revision() == 1
    # Held down, Enter stops once: its repeats don't press the button the focus goes to.
    q.run()
    q.hold_enter('#stop')
    assert 'Stopped' in q.said() and q.order() == QUEUED and q.revision() == 1, q.said()
    cut = lambda route: route.fulfill(status=200, content_type='application/x-ndjson', body='{"seq":1,"type":"route","route":"queue → local"}\n{"seq":2,"type":"plan","id":"NW-104","base":1,"action":"promote"}\n{"seq":3,"ty')
    q.page.route('**/api/plan', cut)
    q.run()
    q.settle()
    assert 'ended before' in q.said() and q.order() == QUEUED and q.revision() == 1
    q.page.unroute('**/api/plan')
    assert not q.seen()['moves']
    # Only the saved title is in the history.
    assert q.undo_all() == 1 and q.title('NW-104').input_value() == 'Check the monitors'
    q.close()


def pause_rows_that_would_cross(browser, fallback):
    """Focus in one row and open details in another, both ways round. Only the fallback has to wait."""
    waits = fallback or not browser.new_page().evaluate('"moveBefore" in Element.prototype')
    focus_leaves = lambda q: q.key('Shift+Tab', 'Shift+Tab', 'Shift+Tab')
    # Closing NW-104's details for NW-103's, with the focus back in NW-104's title.
    details_leave = lambda q: q.page.evaluate("""() => {
      document.querySelector('[data-nw-key="NW-103"] .more').click()
      document.querySelector('[data-nw-key="NW-104"] input').focus()
    }""")
    # The title saved meanwhile is in a row that keeps the two apart: any row above for the first, NW-104 itself for the second.
    for arrange, saved in [(focus_leaves, 'NW-102'), (details_leave, 'NW-104')]:
        for ending in ['release', 'release from the inline cancel', 'release from the panel cancel', 'save', 'panel cancel', 'inline cancel', 'keyboard cancel', 'held key']:
            q = Queue(browser, fallback)
            q.watch()
            q.run()
            arrange(q)
            if not waits:
                q.settle()
                assert q.order() == MOVED and q.revision() == 1
                q.close()
                break
            q.wait('paused')
            assert q.order() == QUEUED and q.revision() == 0 and not q.page.is_enabled('#undo')
            if ending == 'release':
                q.key('Escape')
                q.settle()
                assert q.order() == MOVED and q.revision() == 1 and 'moved from' in q.said()
            elif ending.startswith('release from'):
                # Escape ends the wait wherever the focus is, a cancel control included, and the focus stays on the page.
                q.page.focus('.nearby button' if 'inline' in ending else '#stop')
                q.page.wait_for_timeout(300)
                assert 'paused' in q.said() and q.revision() == 0, q.said()
                q.key('Escape')
                q.settle()
                assert q.order() == MOVED and q.revision() == 1 and 'moved from' in q.said(), q.said()
                assert q.page.evaluate('document.activeElement.matches("#tickets .more")')
            elif ending == 'held key':
                q.hold_enter('#stop')
                assert q.order() == QUEUED and q.revision() == 0 and 'Stopped' in q.said() and q.page.is_disabled('#undo'), q.said()
            elif ending == 'keyboard cancel':
                # On from the row above to the notice in NW-104, or back to it from NW-104's title.
                step = q.tab if arrange is focus_leaves else q.tab_back
                for _ in range(12):
                    step()
                    if q.page.evaluate('document.activeElement.matches(".nearby button")'):
                        break
                q.page.wait_for_timeout(300)
                assert 'paused' in q.said() and q.revision() == 0, q.said()
                q.key('Enter')
                q.settle()
                assert q.page.locator('.nearby:focus').count() == 1
                assert q.order() == QUEUED and q.revision() == 0 and 'Stopped' in q.said() and q.page.is_disabled('#undo')
            elif ending.endswith('cancel'):
                # A person holds the button far longer than a test's click does.
                q.page.hover('#stop' if ending == 'panel cancel' else '.nearby button')
                q.page.mouse.down()
                q.page.wait_for_timeout(250)
                q.page.mouse.up()
                q.settle()
                assert q.order() == QUEUED and q.revision() == 0 and 'Stopped' in q.said() and q.page.is_disabled('#undo'), q.said()
            else:
                q.title(saved).evaluate("""el => { el.focus(); el.value = 'Test the lamps'; el.dispatchEvent(new Event('input', {bubbles: true})) }""")
                q.key('Enter')
                q.settle()
                assert q.order() == QUEUED and q.revision() == 1 and 'queue changed' in q.said()
                assert q.title(saved).input_value() == 'Test the lamps'
            q.close()
    return 'waits' if waits else 'moves at once'


def stay_in_reach_on_a_phone(browser, fallback):
    q = Queue(browser, fallback, (375, 667))
    q.watch()
    q.run()
    q.page.wait_for_timeout(700)
    q.in_view('.nearby button')
    q.page.keyboard.type('mix')
    q.key('Enter')
    q.settle()
    q.in_view('.nearby')
    assert 'Move skipped' in q.page.inner_text('.nearby')
    q.run()
    q.settle()
    q.page.wait_for_timeout(700)
    q.in_view('.nearby button')
    # Every Tab stop from the ticket to the end of the page, with the details open throughout.
    stops = 0
    for _ in range(60):
        q.tab()
        q.page.wait_for_timeout(400)
        state = q.page.evaluate("""() => {
          const el = document.activeElement, r = el.getBoundingClientRect()
          if (el === document.body || el.closest('#mast')) return 'end'
          return el.contains(document.elementFromPoint(r.x + r.width / 2, r.y + r.height / 2)) ? '' : el.outerHTML.slice(0, 120)
        }""")
        if state == 'end':
            break
        assert not state, state
        stops += 1
    assert stops > 15 and q.page.locator(':popover-open').count() == 1, stops
    q.page.click('.nearby button')
    q.in_view('.nearby')
    assert 'Move undone' in q.page.inner_text('.nearby') and q.page.locator('.nearby:focus').count() == 1 and q.order() == QUEUED
    q.close()
    return f'{stops} Tab stops, none covered'


def edit_by_id_and_by_name(browser, fallback):
    q = Queue(browser, fallback)
    p = q.page
    named = lambda role, name: p.get_by_role(role, name=name, exact=True)
    named('textbox', 'Title NW-102').fill('Test the lamps')
    p.select_option('#sort', 'title')
    p.click('#filters button:has-text("Closed")')
    assert q.order() == '105'
    p.click('#filters button:has-text("All")')
    p.select_option('#sort', 'new')
    # The draft came back to its own ticket, unsaved, and nothing entered the history.
    assert q.title('NW-102').input_value() == 'Test the lamps' and q.revision() == 0 and p.is_visible('[data-nw-key="NW-102"] .save')
    p.click('[data-nw-key="NW-102"] .save')
    named('button', 'Closed NW-102').click()
    assert named('button', 'Closed NW-102').get_attribute('aria-pressed') == 'true'
    named('button', 'Closed NW-102').click()
    assert named('button', 'Closed NW-102').get_attribute('aria-pressed') == 'false'
    named('textbox', 'New ticket title').fill('Count the float')
    q.key('Enter')
    assert q.order() == QUEUED + ' 107' and named('textbox', 'Title NW-107').input_value() == 'Count the float'
    named('button', 'Details NW-107').click()
    assert p.locator('#details-NW-107:popover-open').count() == 1
    q.key('Escape')
    nameless = p.eval_on_selector_all('main button, main input, main select', "all => all.filter(e => e.checkVisibility() && !(e.getAttribute('aria-label') || e.labels?.length || e.textContent.trim())).map(e => e.outerHTML)")
    assert not nameless, nameless
    assert q.revision() == 4 and q.undo_all() == 4 and q.order() == QUEUED and q.title('NW-102').input_value() == 'Test the booth lights'
    q.title('NW-101').fill('A draft')
    p.click('#reset')
    p.wait_for_function('document.querySelector("#tickets [data-nw-key=\\"NW-101\\"] input").value === "Print the door list"')
    assert q.revision() == 0 and p.is_disabled('#undo')
    q.close()


def read_without_scripts(browser, fallback):
    q = Queue(browser, fallback, java_script_enabled=False)
    row = q.page.locator('[data-nw-key="NW-101"]')
    assert q.page.locator('#tickets li').count() == 1 and row.is_visible() and 'Box office' in row.inner_text()
    assert row.locator('input').input_value() == 'Print the door list' and 'Enable JavaScript' in q.page.inner_text('noscript')
    q.page.close()


STEPS = [move_while_typing, move_a_selection, refuse_what_went_stale, pause_rows_that_would_cross, stay_in_reach_on_a_phone, edit_by_id_and_by_name, read_without_scripts]

if __name__ == '__main__':
    failed = 0
    with sync_playwright() as pw:
        for engine in ENGINES:
            browser = getattr(pw, engine).launch()
            for fallback in [False, True]:
                where = f'{engine} {browser.version} {"forced fallback" if fallback else "default"}'
                for step in STEPS:
                    try:
                        note = step(browser, fallback)
                        print('PASS', where, step.__name__.replace('_', ' '), json.dumps(note, ensure_ascii=False) if note else '', flush=True)
                    except Exception as error:
                        failed += 1
                        print('FAIL', where, step.__name__.replace('_', ' '), type(error).__name__, str(error)[:600], 'line', error.__traceback__.tb_next.tb_lineno, flush=True)
            browser.close()
    raise SystemExit(1 if failed else 0)
