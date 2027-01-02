"""The six components of #167 in a list that follows a store: pointer, touch, keyboard, menus, right to left, tokens and measuring."""
import os
import subprocess
from pathlib import Path
from playwright.sync_api import sync_playwright

here = Path(__file__).resolve().parent
packages = here.parents[2] / 'packages'
html = subprocess.run(['node', str(here / 'parts.mjs')], capture_output=True, text=True, check=True).stdout
types = {'.js': 'text/javascript', '.css': 'text/css', '.woff2': 'font/woff2'}

def serve(route):
    path = route.request.url.split('localhost', 1)[1]
    if path == '/':
        return route.fulfill(body=html, content_type='text/html')
    for name, folder in {'/core/': packages / 'core/dist', '/a2ui/': packages / 'a2ui/dist/js'}.items():
        file = folder / path[len(name):]
        if path.startswith(name) and file.is_file():
            return route.fulfill(body=file.read_bytes(), content_type=types[file.suffix])
    route.fulfill(status=404)

def run(kind, browser, fallback, rtl, touch):
    context = browser.new_context(has_touch=touch, viewport={'width': 1200, 'height': 800})
    page = context.new_page()
    errors = []
    page.on('pageerror', lambda error: errors.append(str(error)))
    page.on('console', lambda message: errors.append(message.text) if message.type in ['error', 'warning'] else None)
    page.route('**/*', serve)
    if fallback:
        page.add_init_script('for (const kind of [Element, DocumentFragment, Document]) delete kind.prototype.moveBefore')
    if rtl:
        page.route('http://localhost/', lambda route: route.fulfill(body=html.replace('<html ', '<html dir="rtl" '), content_type='text/html'))
    page.goto('http://localhost/')
    page.wait_for_function('window.test')
    where = f'{kind.name}{" fallback" if fallback else ""}{" rtl" if rtl else ""}{" touch" if touch else ""}'
    see = page.evaluate
    assert see("getComputedStyle(document.querySelector('[role=menu]')).direction") == ('rtl' if rtl else 'ltr'), where
    def same(got, want, what):
        assert got == want, f'{where}, {what}: {got!r}, not {want!r}'
    row = lambda id: page.locator(f'#list > [data-nw-key={id}]')
    order = lambda: see("[...document.querySelectorAll('#list > li')].map((el) => el.dataset.nwKey ?? el.getAttribute('data-nw-key')).join('')")
    focus = lambda: see("(() => { const el = document.activeElement; return [el.closest('li')?.getAttribute('data-nw-key') ?? '', el.getAttribute('aria-label') ?? el.textContent.trim()]; })()")
    # For a frame after a moveBefore, Firefox can send a key to the page, not to the element with the focus.
    frame = lambda: see('new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(done)))')
    press = lambda locator: locator.tap() if touch else locator.click()
    button = lambda id, name: row(id).get_by_role('button', name=name, exact=True)
    opened = lambda: see("[...document.querySelectorAll(':popover-open')].map((el) => el.id).join()")

    # Taken over, not built again, and named as the contracts say.
    same(order(), 'abc', 'rows')
    same(see("test.served.every((el) => el.isConnected)"), True, 'the served rows stay')
    same(see("new Set([...document.querySelectorAll('[id]')].map((el) => el.id)).size === document.querySelectorAll('[id]').length"), True, 'IDs of their own')
    for id in 'abc':
        for name in ['Pin', 'Save', 'More save options', 'Zoom out', '100%', 'Zoom in', f'Close {id}', 'Day', 'Week', 'Month', 'More']:
            same(button(id, name).count(), 1, f'{name} in {id}')
        for name in ['Save options', 'Zoom', 'Range']:
            same(row(id).get_by_role('group', name=name, exact=True).count(), 1, f'group {name} in {id}')
    # Button, button group and segmented control.
    for id in 'ac':
        press(button(id, 'Pin'))
        same(button(id, 'Pinned').get_attribute('aria-pressed'), 'true', f'pinned {id}')
        press(button(id, 'Zoom in')); press(button(id, 'Zoom in')); press(button(id, 'Zoom in'))
        same(row(id).get_by_text('200%').count(), 1, f'a refused zoom leaves {id} at 200%')
        press(button(id, 'Month'))
        same(row(id).locator('[data-value][aria-pressed=true]').all_inner_texts(), ['Month'], f'range {id}')
    same(button('b', 'Pin').get_attribute('aria-pressed'), 'false', 'b is left alone')
    # A token of one row stays its own, through a new order.
    fill = lambda id: see(f"getComputedStyle(document.querySelector('[data-nw-key={id}] [data-action=Pin]')).backgroundColor")
    before = [fill(id) for id in 'abc']
    assert before[0] == before[2] != before[1], f'{where}, fills {before}'
    see('test.turn()')
    same(order(), 'cba', 'turned')
    same([fill(id) for id in 'abc'], before, 'fills after the turn')
    see("test.change('b', {accent: ''})")
    page.wait_for_timeout(400)  # The fill fades.
    same(fill('b'), before[0], 'the token taken back')
    # The keyboard: every control in its order, Enter and Space, and the focus through a new order.
    if not touch:
        button('c', 'Pinned').focus()
        names = []
        for _ in range(11):
            names.append(focus()[1])
            page.keyboard.press('Alt+Tab' if kind.name == 'webkit' else 'Tab')
        same(names, ['Pinned', 'Save', 'More save options', 'Zoom out', '200%', 'Zoom in', 'Close c', 'Day', 'Week', 'Month', 'More'], 'Tab')
        button('c', 'Day').focus(); page.keyboard.press('Enter')
        same(row('c').locator('[data-value][aria-pressed=true]').all_inner_texts(), ['Day'], 'Enter chooses')
        button('c', 'Week').focus(); page.keyboard.press('Space')
        same(row('c').locator('[data-value][aria-pressed=true]').all_inner_texts(), ['Week'], 'Space chooses')
        see('test.turn()')
        same([order(), *focus()], ['abc', 'c', 'Week'], 'the focus through a turn')
        see('test.turn()')
        # A menu stays open with the focus in it, whichever row moves.
        for id in 'abc':
            button(id, 'More save options').focus(); page.keyboard.press('ArrowDown')
            for want in ['abc', 'cba']:
                see('test.turn()')
                same([order(), opened(), *focus()], [want, f'save-{id}', id, 'Save as copy'], f'the menu of {id} through a turn')
            frame()
            page.keyboard.press('Escape')
            same([opened(), *focus()], ['', id, 'More save options'], f'Escape in {id}')
        # Action menu from the keyboard. It stays open, on its item, through a new order and a change of its row's data.
        button('c', 'More').focus(); page.keyboard.press('ArrowDown')
        same([opened(), focus()[1]], ['more-c', 'Rename'], 'Down opens')
        page.keyboard.press('ArrowDown')
        see("test.turn(); test.change('c', {title: 'new'})")
        same([order(), opened(), *focus()], ['abc', 'more-c', 'c', 'Show grid'], 'open through a turn')
        frame()
        page.keyboard.press('Space')
        item = row('c').get_by_role('menuitemcheckbox', name='Show grid', include_hidden=True)
        same([item.get_attribute('aria-checked'), opened(), see("test.store.get().tickets.find((t) => t.id === 'c').grid")], ['true', 'more-c', True], 'Space checks and stays')
        page.keyboard.press('ArrowDown')
        page.keyboard.press('ArrowLeft' if rtl else 'ArrowRight')
        same([opened(), focus()[1]], ['more-c,more-2-c', 'PNG'], 'the submenu')
        page.keyboard.press('Escape')
        page.keyboard.press('Escape')
        same([opened(), *focus()], ['', 'c', 'More'], 'Escape')
    # Dismissal by a press outside, and a menu whose row goes while it is open.
    press(button('b', 'More save options'))
    same(opened(), 'save-b', 'split button')
    inside = see("(() => { const box = document.querySelector('#save-b').getBoundingClientRect(); return box.left >= 0 && box.right <= innerWidth && box.width > 0; })()")
    same(inside, True, 'the menu is on the page')
    page.touchscreen.tap(600, 780) if touch else page.mouse.click(600, 780)
    same(opened(), '', 'a press outside')
    press(button('b', 'More save options'))
    press(row('b').get_by_role('menuitem', name='Save as copy'))
    same([order()[-2:], opened()], ['b2', ''], 'a copy')
    same(button('b2', 'Close b2').count(), 1, 'the copy is named for itself')
    press(button('b2', 'More'))
    same(opened(), 'more-b2', "the copy's own menu")
    see("test.remove('b2')")
    same([opened(), 'b2' in order()], ['', False], 'a row that goes takes its open menu along')
    # Deleting from a menu hands the focus to a row that is still there.
    if not touch:
        see("test.add('d')")
        button('b', 'More').focus(); page.keyboard.press('Enter')
        page.wait_for_function("document.activeElement.getAttribute('role') === 'menuitem'")
        same(focus()[1], 'Rename', 'Enter opens')
        page.keyboard.press('End')
        same(focus()[1], 'Delete', 'End')
        next_row = see("document.querySelector('[data-nw-key=b]').nextElementSibling.getAttribute('data-nw-key')")
        page.keyboard.press('Enter')
        same(['b' in order(), opened()], [False, ''], 'deleted from the menu')
        same(focus()[0], next_row, 'the focus after the deletion')
        button('a', 'Close a').focus(); page.keyboard.press('Enter')
        same(focus()[1].startswith('Close '), True, 'the same control of the next row')
    # Measuring settles: each row hears of a new width a few times at most, and no loop is reported.
    see('test.log.measured = 0')
    page.set_viewport_size({'width': 420, 'height': 800})
    page.wait_for_timeout(150)
    count, rows = see("[test.log.measured, document.querySelectorAll('#list > li').length]")
    assert 0 < count <= rows * 3, f'{where}, measured {count} times for {rows} rows'
    same(see("[...document.querySelectorAll('#list > li')].every((el) => el.style.getPropertyValue('--gap') === '24px')"), True, 'narrow')
    same(see('document.documentElement.scrollWidth <= innerWidth'), True, 'no sideways scroll at 420px')
    # Stopping leaves the rows on the page as plain components: a press does nothing more, and nothing is measured.
    last = order()
    see("test.stop(); test.log.length = 0; test.log.measured = 0")
    press(button(last[0], 'Month'))
    see("test.turn()")
    page.set_viewport_size({'width': 1200, 'height': 800})
    page.wait_for_timeout(100)
    same([order(), see('[test.log.length, test.log.measured]')], [last, [0, 0]], 'stopped')
    same(errors, [], 'errors')
    context.close()

def plain(kind, browser):
    """Without scripts the served rows are components still: drawn, and their menus open."""
    context = browser.new_context(java_script_enabled=False)
    page = context.new_page()
    page.route('**/*', serve)
    page.goto('http://localhost/')
    more = page.locator('[data-nw-key=a]').get_by_role('button', name='More', exact=True)
    assert more.bounding_box()['height'] >= 24, f'{kind.name}, no styles without scripts'
    more.click()
    assert page.get_by_role('menuitem', name='Rename').is_visible(), f'{kind.name}, no menu without scripts'
    context.close()

with sync_playwright() as p:
    for name in os.environ.get('SIGNALS_ENGINES', 'chromium,webkit,firefox').split(','):
        kind = getattr(p, name)
        browser = kind.launch()
        for fallback in [False, True]:
            for rtl in [False, True]:
                for touch in [False, True]:
                    run(kind, browser, fallback, rtl, touch)
        plain(kind, browser)
        print(name, browser.version, 'six components, 8 runs and one without scripts', flush=True)
        browser.close()
