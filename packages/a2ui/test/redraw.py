"""A Surface that redraws while someone uses it, in Chromium, WebKit and Firefox: typing, composing a word, dragging, the caret,
the focus and a redraw inside a redraw. Each case says what has the focus, what its field holds, what the data holds, the
selection where the browser tells it, and that the field in use never lost the focus on the way. Composing a word needs
Chromium's own input method calls, so the other two skip it. Build first. Run: python3 packages/a2ui/test/redraw.py [engine ...]"""
import json
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

packages = Path(__file__).resolve().parents[2]
types = {'.js': 'text/javascript', '.css': 'text/css', '.json': 'application/json', '.woff2': 'font/woff2'}
html = """<!doctype html><title>Redraws</title><link rel="stylesheet" href="/core/dist/nowind.min.css"><div id="s"></div><script type="module">
import {Surface, loadCatalog} from '/a2ui/dist/js/a2ui.bundle.js'
const library = await loadCatalog(), el = document.querySelector('#s'), log = [], V = {path: '/v'}
for (const type of ['compositionstart', 'compositionend', 'input', 'change', 'blur', 'focus']) el.addEventListener(type, () => log.push(type), true)
let every = false, inside = false, later = false, same = false
const sent = []
// What an app answers a change with: a value of its own, or its components sent again, as new objects.
const answer = () => { inside = true; if (same) send(...JSON.parse(JSON.stringify([...s.nodes.values()]))); else set('/other', Math.random()); inside = false }
const s = new Surface(el, library, {
  onError: (errors) => { throw Error(errors.join()) },
  // An app that answers each change of the data with one of its own, at once.
  onAction: (action) => { sent.push(action.name); set('/log', sent.length) },
  onData: () => { if (later && !inside) setTimeout(answer)
    if (every && !inside) { log.push('redraw'); answer() } },
})
const set = (path, value) => s.apply({updateDataModel: {surfaceId: 's', path, value}})
const send = (...components) => s.apply({updateComponents: {surfaceId: 's', components}})
window.t = {s, el, log, set, send, sent, Surface, library, later: () => later = true, same: () => same = true,
  start(value, always, ...components) { s.apply({createSurface: {surfaceId: 's', catalogId: 'nowind'}}); if (value !== null) set('/v', value); send(...components); every = always },
  field: () => window.kept = document.activeElement,
  see() { const a = document.activeElement; return {on: a === el ? 'surface' : a.localName, holds: a.value ?? null, data: s.data.v ?? null, caret: a.selectionStart ?? null} }}
</script>"""

def serve(route):
    path = route.request.url.split('localhost', 1)[1]
    file = packages / path[1:]
    if path == '/':
        route.fulfill(body=html, content_type='text/html')
    elif file.is_file():
        route.fulfill(body=file.read_bytes(), content_type=types.get(file.suffix, 'text/plain'))
    else:
        route.fulfill(status=404)

V = {'path': '/v'}
def one(component, **props):
    return {'id': 'root', 'component': component, **props}
TEXT, AREA = one('TextField', label='Name', value=V), one('TextArea', label='Name', value=V)
NUMBER, SLIDER = (one(name, label='Size', min=0, max=100, step=1, value=V) for name in ['NumberField', 'Slider'])
CHAT = one('Composer', value=V, models=['a', 'b'], model='a', action={'name': 'send'})

def run(kind, browser):
    done = 0
    def page(value, *components, always=False):
        nonlocal done
        done += 1
        p = browser.new_page()
        p.set_default_timeout(5000)
        p.faults = []
        p.on('pageerror', lambda error: p.faults.append(str(error)))
        p.route('**/*', serve)
        p.goto('http://localhost/')
        p.wait_for_function('window.t')
        p.evaluate('([value, always, parts]) => t.start(value, always, ...parts)', [value, always, list(components)])
        return p
    def use(p, selector='input'):
        p.locator('#s ' + selector).first.focus()
        p.evaluate('t.field(); t.log.length = 0')
    def same(got, want, what):
        assert got == want, f'{kind.name}, {what}: {got!r}, not {want!r}'
    def ends(p, what, on, holds, data, caret=None, stays=True):
        see = p.evaluate('t.see()')
        same([see['on'], see['holds'], see['data']], [on, holds, data], what)
        if caret is not None:
            same(see['caret'], caret, what + ', caret')
        if stays:
            same([p.evaluate('kept === document.activeElement'), 'blur' in p.evaluate('t.log')], [True, False], what + ', the field stays')
        same(p.faults, [], what + ', errors')
        p.close()
    left = 'Meta+ArrowLeft' if sys.platform == 'darwin' else 'Home'
    right = 'Meta+ArrowRight' if sys.platform == 'darwin' else 'End'
    drag = lambda p, box, *stops: [p.mouse.move(box['x'] + box['width'] * stop, box['y'] + box['height'] / 2) for stop in stops]

    # 1. A word composed with an input method, with a redraw at every input.
    if kind.name == 'chromium':
        for part in [TEXT, AREA]:
            tag = 'input' if part is TEXT else 'textarea'
            p = page('', part, always=True)
            use(p, tag)
            keys = p.context.new_cdp_session(p)
            compose = lambda text: keys.send('Input.imeSetComposition', {'text': text, 'selectionStart': len(text), 'selectionEnd': len(text)})
            compose('か'); compose('かな')
            keys.send('Input.insertText', {'text': '仮名'})
            log = p.evaluate('t.log.join(" ")')
            same([log.count('compositionstart'), log.count('compositionend'), log.endswith('compositionend')], [1, 1, True], f'one composition in {tag}')
            ends(p, f'composed in {tag}', tag, '仮名', '仮名', 2)
        for move in [True, False]:
            p = page('', one('Column', children=['x']), {**TEXT, 'id': 'x'})
            use(p)
            keys = p.context.new_cdp_session(p)
            compose('か')
            p.evaluate("t.set('/v', 'app')")
            if move:
                p.evaluate("t.send({id: 'root', component: 'Section', children: ['y']}, {id: 'y', component: 'Column', children: ['x']})")
                p.evaluate("t.set('/v', 'second')")
                ends(p, 'composition interrupted by a move', 'input', 'second', 'second', stays=False)
            else:
                p.evaluate("t.send({id: 'root', component: 'Column', children: []})")
                p.evaluate("t.send({id: 'root', component: 'TextField', label: 'New', value: 'Ada'})")
                use(p)
                p.keyboard.press(right); p.keyboard.type('!')
                p.evaluate("t.set('/other', 1)")
                same(p.evaluate('kept.value'), 'Ada!', 'composition interrupted by removal')
                p.close()
        # The data changes the value meanwhile: the word goes on, and what was typed last counts.
        p = page('', TEXT)
        use(p)
        keys = p.context.new_cdp_session(p)
        compose('か')
        p.evaluate("t.set('/v', 'app')")
        same(p.evaluate('kept.value'), 'か', 'a word goes on when the data changes')
        compose('かな')
        keys.send('Input.insertText', {'text': '仮名'})
        p.wait_for_timeout(50)
        ends(p, 'typed after the data', 'input', '仮名', '仮名')
        # The same, with nothing typed after it: the data's value shows once the word has ended.
        p = page('', TEXT)
        use(p)
        keys = p.context.new_cdp_session(p)
        compose('か')
        p.evaluate("t.set('/v', 'app')")
        p.evaluate("kept.dispatchEvent(new CompositionEvent('compositionend', {bubbles: true}))")
        p.wait_for_timeout(50)
        ends(p, 'the data after a word', 'input', 'app', 'app')

    # 2. A slider, by key and by pointer.
    p = page(40, SLIDER, always=True)
    use(p)
    p.keyboard.press('ArrowRight'); p.keyboard.press('ArrowRight')
    ends(p, 'slider by key', 'input', '42', 42)
    for part, value in [(SLIDER, 40), ({'id': 'root', 'component': 'Column', 'children': ['x']}, 40)]:
        p = page(value, part, *([{**SLIDER, 'id': 'x'}] if part is not SLIDER else []), always=True)
        box = p.locator('#s input').bounding_box()
        drag(p, box, .4); p.mouse.down(); drag(p, box, .6, .8)
        same(p.evaluate('t.s.data.v'), 80, 'a drag goes on')
        p.mouse.up()
        same([p.evaluate("t.el.querySelector('input').value"), p.evaluate("t.el.querySelector('[data-value=\"\"]')?.textContent ?? '80'")], ['80', '80'], 'a drag ends where it was let go')
        same(p.faults, [], 'drag errors')
        p.close()
    # A level, drawn at its step: one the app changes still moves the slider that has the focus.
    p = page('b', one('Composer', models=['m', 'n'], model='m', levels=['a', 'b', 'c'], level=V))
    p.evaluate("t.el.querySelector('[data-bind=level]').closest('[popover]').showPopover()")
    use(p, '[data-bind=level]')
    p.evaluate("t.set('/v', 'c')")
    same(p.evaluate("kept.closest('[popover]').matches(':popover-open')"), True, 'the menu around a field in use stays open')
    ends(p, 'a level from the data', 'input', '2', 'c')

    # 3. An app that changes the surface from a blur: one that taking the element out sends, and one of its own.
    for part, tag in [(TEXT, 'input'), (one('CheckBox', label='Yes', checked=V), 'input'), (one('Button', label='Go'), 'button')]:
        p = page(None if tag == 'button' else True if part['component'] == 'CheckBox' else 'Ada', part)
        use(p, tag)
        p.evaluate("t.el.addEventListener('blur', () => t.set('/blurred', 1), true); t.set('/other', 1)")
        same([p.evaluate('t.see().on'), p.evaluate("t.el.querySelectorAll('[data-a2ui-node=root]').length"), p.faults], [tag, 1, []], f'a redraw from the blur of a {part["component"]}')
        p.close()
    if kind.name == 'chromium':  # the other two send no blur for an element taken out
        p = page(True, one('CheckBox', label='Yes', checked=V))
        use(p)
        p.evaluate("t.el.addEventListener('blur', () => t.s.apply({deleteSurface: {surfaceId: 's'}}), true); t.set('/other', 1)")
        same([p.evaluate('t.el.innerHTML'), p.faults], ['', []], 'a surface deleted from a blur')
        p.close()

    # 4. The caret, in every kind of text field; an email tells no caret, so a letter shows it.
    for name in ['text', 'email', 'search', 'tel', 'url', 'password']:
        p = page('ada@x.io', one('TextField', label='Name', type=name, value=V))
        use(p)
        p.keyboard.press(right)
        for _ in range(5): p.keyboard.press('ArrowLeft')
        p.evaluate("t.set('/other', 1)")
        p.keyboard.type('Z')
        ends(p, f'caret in {name}', 'input', 'adaZ@x.io', 'adaZ@x.io')
    # Where the component around the field changes, so the field has to move, the caret and the word typed come along.
    p = page('ada@x.io', {'id': 'root', 'component': 'Column', 'children': ['x']}, {**TEXT, 'id': 'x', 'type': 'email'})
    use(p)
    p.keyboard.press(right)
    for _ in range(5): p.keyboard.press('ArrowLeft')
    p.evaluate("t.send({id: 'root', component: 'Section', children: ['y']}, {id: 'y', component: 'Column', children: ['x']})")
    ends(p, 'a field that moves', 'input', 'ada@x.io', 'ada@x.io', stays=False)

    # 5. A composer that sends: the box has the focus, ready for the next message.
    for how in ['click', 'key on Send', 'key in the box']:
        for frame in ['box', 'flush']:
            p = page('', {**CHAT, 'frame': frame})
            p.locator('#s textarea').click()
            p.keyboard.type('hi')
            send = p.locator('#s [data-when=text]')
            if how == 'click': send.click()
            elif how == 'key on Send': send.focus(); p.keyboard.press('Enter')
            else: p.keyboard.press('Enter')
            p.keyboard.type('next')
            ends(p, f'composer {frame}, {how}', 'textarea', 'next', 'next', 4, stays=False)
    # The Enter that ends a composed word sends nothing.
    for more in [{'isComposing': True}, {'keyCode': 229}]:
        p = page('', CHAT)
        p.locator('#s textarea').click()
        p.keyboard.type('hi')
        p.evaluate("(more) => document.activeElement.dispatchEvent(new KeyboardEvent('keydown', {key: 'Enter', bubbles: true, cancelable: true, ...more}))", more)
        ends(p, f'Enter while composing {more}', 'textarea', 'hi', 'hi', stays=False)

    # 6. A number half typed: kept while its data stays, and replaced when the data changes it. It is never written as a number.
    for typed, data in [('-', 5), ('1e', 1)]:
        for new in [None, 42, 5 if data == 1 else 1]:
            p = page(5, NUMBER)
            use(p)
            p.keyboard.press('ControlOrMeta+a')
            p.keyboard.type(typed)
            same([p.evaluate('kept.validity.badInput'), p.evaluate('t.s.data.v')], [True, data], f'{typed} half typed')
            p.evaluate("(new_) => t.set(new_ === null ? '/other' : '/v', new_ ?? 1)", new)
            same(p.evaluate('kept.validity.badInput'), new is None, f'{typed} after {new}')
            ends(p, f'{typed}, then {new}', 'input', '' if new is None else str(new), new or data)
    p = page(5, NUMBER, always=True)
    use(p)
    p.keyboard.press('ControlOrMeta+a')
    p.keyboard.type('-1.50')
    ends(p, 'a number typed through redraws', 'input', '-1.50', -1.5)

    # 7. A surface deleted, or started again, under the focus.
    for message in ['deleteSurface: {surfaceId: "s"}', 'createSurface: {surfaceId: "s", catalogId: "nowind"}']:
        p = page('Ada', TEXT)
        use(p)
        p.evaluate('t.s.apply({%s})' % message)
        same(p.evaluate('t.el.innerHTML'), '', message)
        ends(p, message, 'surface', None, None, stays=False)

    # What the data and the app change still shows in the field in use.
    p = page('Ada', TEXT)
    use(p)
    p.keyboard.press(right); p.keyboard.type('!')
    p.evaluate("t.set('/v', '')")
    ends(p, 'cleared by the app', 'input', '', '')
    p = page('Ada', TEXT, always=True)
    p.evaluate("t.el.addEventListener('input', () => t.set('/v', t.s.data.v.toUpperCase()))")
    use(p)
    p.keyboard.press(left); p.keyboard.press('ArrowRight'); p.keyboard.type('bc')
    ends(p, 'rewritten by the app', 'input', 'ABCDA', 'ABCDA', 3)
    p = page(None, one('TextField', label='Name', value='Ada'))
    use(p)
    p.keyboard.press(right); p.keyboard.type('!')
    p.evaluate("t.set('/other', 1)")
    same(p.evaluate('kept.value'), 'Ada!', 'a value of its own, typed over')
    p.evaluate("t.send({id: 'root', component: 'TextField', label: 'Full name', value: 'Ada', error: 'No'})")
    same(p.evaluate("[kept.getAttribute('aria-invalid'), t.el.querySelector('label').textContent.trim()]"), ['true', 'Full name'], 'the component around it is new')
    ends(p, 'a component sent again', 'input', 'Ada', None)
    p = page('Ada', {'id': 'root', 'component': 'Column', 'children': ['x']}, {**TEXT, 'id': 'x'})
    use(p)
    p.evaluate("t.send({id: 'root', component: 'Column', children: []})")
    ends(p, 'a field taken away', 'surface', None, 'Ada', stays=False)
    # Leaving a field after typing, in an app that answers each change at once or a moment later: the next one gets its Tab or press.
    form = [{'id': 'root', 'component': 'Column', 'children': ['x', 'y', 'c', 'b']}, {**TEXT, 'id': 'x'}, {**TEXT, 'id': 'y', 'label': 'Town', 'value': {'path': '/w'}},
        {**one('CheckBox', label='Yes', checked={'path': '/c'}), 'id': 'c'}, {**one('Button', label='Go', action={'name': 'go'}), 'id': 'b'}]
    for always, resent in [(True, False), (False, False), (True, True), (False, True)]:
        for to in ['Tab', 'y', 'c', 'b']:
            for first in [{**TEXT, 'id': 'x'}, {**NUMBER, 'id': 'x'}]:
                p = page(1, form[0], first, *form[2:], always=always)
                if not always: p.evaluate('t.later()')
                if resent: p.evaluate('t.same()')
                p.locator('[data-a2ui-node=x] input').focus()
                p.keyboard.type('12')
                p.wait_for_timeout(20)
                if to == 'Tab':
                    p.keyboard.press('Tab')
                else:
                    box = p.evaluate("(to) => t.el.querySelector(`[data-a2ui-node=${to}] :is(input, button)`).getBoundingClientRect().toJSON()", to)
                    p.mouse.move(box['x'] + box['width'] / 2, box['y'] + box['height'] / 2)
                    p.mouse.down(); p.wait_for_timeout(60); p.mouse.up()
                p.wait_for_timeout(20)
                what = f'{first["component"]} left for {to}, {"at once" if always else "later"}, {"its components" if resent else "a value"}'
                if to == 'b': same(p.evaluate('t.sent'), ['go'], what)
                elif to == 'c': same(p.evaluate('t.s.data.c'), True, what)
                elif to == 'Tab' and first['component'] == 'NumberField': same(p.evaluate("[document.activeElement.type, document.activeElement === document.body]"), ['text' if kind.name == 'webkit' else 'button', False], what)  # its own buttons come next, which WebKit's Tab skips
                else: same(p.evaluate("document.activeElement.closest('[data-a2ui-node]')?.dataset.a2uiNode"), 'y', what)
                same(p.faults, [], what)
                p.close()
    # A value that goes away, or a field bound elsewhere: the field starts anew, and what was typed isn't written back.
    for part, start, own in [(TEXT, 'Ada', ''), (AREA, 'Ada', ''), (NUMBER, 5, 0)]:
        tag = 'textarea' if part is AREA else 'input'
        for how, path in [("t.set('/', {})", 'v'), ("t.send(%s)", 'b')]:
            p = page(start, part)
            use(p, tag)
            p.keyboard.press(right); p.keyboard.type('1')
            p.evaluate(how % json.dumps({**part, 'value': {'path': '/b'}}) if '%s' in how else how)
            same([p.evaluate('kept.value'), p.evaluate('t.s.data.' + path)], ['', ''], f'{part["component"]}, {how[:8]}')
            p.close()
    # A composer whose value isn't bound empties at each message, and a component sent again as the same object shows its own value.
    for own in [{}, {'value': ''}, {'value': V}]:
        p = page('', one('Composer', models=['a', 'b'], model='a', action={'name': 'send'}, **own))
        p.locator('#s textarea').click()
        for word in ['hi', 'yo', 'third']:
            p.keyboard.type(word)
            same(p.evaluate('document.activeElement.value'), word, 'a composer of its own value')
            p.keyboard.press('Enter')
            same(p.evaluate("t.el.querySelector('[data-when=text]').hidden && t.s.data.v === ''"), True, 'send redraws and clears the draft')
        same([p.evaluate('document.activeElement.value'), p.evaluate('t.sent.length')], ['', 3], 'a composer of its own value, sent')
        p.close()
    p = page(None, one('TextField', label='Name', value='Ada'))
    use(p)
    p.keyboard.press(right); p.keyboard.type('!')
    p.evaluate("t.send(t.s.nodes.get('root'))")
    ends(p, 'the same object sent again', 'input', 'Ada', None)
    # A dialog a person opened stays open around the field in use, and closes as it does without a redraw.
    for name in ['Modal', 'Drawer']:
        p = page('', one(name, label='Open', title='Title', children=['x']), {**TEXT, 'id': 'x'}, always=True)
        p.locator('#s button').first.click()
        use(p, 'dialog input')
        p.keyboard.type('abc')
        same(p.evaluate("[t.el.querySelector('dialog').open, t.el.querySelector('dialog').matches(':modal'), kept === document.activeElement, t.s.data.v]"), [True, True, True, 'abc'], f'typed in a {name}')
        p.keyboard.press('Escape')
        p.wait_for_function("!t.el.querySelector('dialog').open")
        p.locator('#s button').first.click()
        same([p.evaluate("t.el.querySelector('dialog').open"), p.faults], [True, []], f'a {name} opened again')
        p.close()
    # A field that is hidden gives the focus to the surface, at once and for good: in an accordion the data closes, and in a tab a redraw leaves.
    for part in [one('Accordion', title='More', open={'path': '/open'}, children=['x']), one('Tabs', tabs=['One', 'Two'], children=['y', 'x'])]:
        p = page('Ada', part, {**TEXT, 'id': 'x'}, {**TEXT, 'id': 'y', 'value': {'path': '/w'}})
        if part['component'] == 'Tabs': p.locator('[role=tab]').nth(1).click()
        else: p.evaluate("t.set('/open', true)")
        p.wait_for_timeout(300)
        p.locator('[data-a2ui-node=x] input').focus()
        p.evaluate("t.set('/open', false)")
        for wait in [0, 600]:
            p.wait_for_timeout(wait)
            same(p.evaluate('document.activeElement === t.el'), True, f'a field hidden in {part["component"]}, after {wait} ms')
        p.close()
    # Two props of one field, each drawn.
    p = page(None, one('CheckBox', label='All', checked=True, indeterminate=True))
    same(p.evaluate("[t.el.querySelector('input').checked, t.el.querySelector('input').indeterminate]"), [True, True], 'checked and indeterminate')
    p.close()
    # An accordion a person opened stays open around the field in use; one the data closes closes.
    for bound in [False, True]:
        p = page('Ada', one('Accordion', title='More', children=['x'], **({'open': {'path': '/open'}} if bound else {})), {**TEXT, 'id': 'x'})
        if bound: p.evaluate("t.set('/open', true)")
        else: p.locator('summary').click()
        p.wait_for_timeout(300)  # it opens first
        use(p)
        p.evaluate("t.set('/open', false)")
        same(p.evaluate("t.el.querySelector('details').open"), not bound, f'an accordion, bound {bound}')
        p.close()
    for kindName, value in [('email', 'ada@x.io'), ('number', '123')]:
        p = page(value, TEXT)
        use(p)
        p.keyboard.press(right)
        p.keyboard.type('1')
        p.evaluate('node => t.send(node)', {**TEXT, 'type': kindName})
        p.keyboard.type('9')
        same(p.evaluate("document.activeElement.value"), value + '19', 'caret after change to ' + kindName)
        same(p.faults, [], 'change of type')
        p.close()
    accordion = one('Accordion', title='More', children=['x'], open=True)
    p = page('Ada', accordion, {**TEXT, 'id': 'x'})
    use(p)
    closed = {**accordion, 'open': False}
    p.evaluate('node => t.send(node)', closed)
    same(p.evaluate("[t.el.querySelector('details').open, document.activeElement === t.el]"), [False, True], 'literal close')
    p.locator('summary').click()
    p.wait_for_timeout(300)
    use(p)
    p.evaluate('node => t.send(node)', closed)
    same(p.evaluate("[t.el.querySelector('details').open, document.activeElement === kept]"), [True, True], 'manual opening')
    same(p.faults, [], 'literal accordion')
    p.close()
    # A surface that is gone is held by nothing.
    if kind.name == 'chromium':
        p = page('Ada', TEXT)
        p.evaluate("""() => { window.refs = []; for (let i = 0; i < 20; i++) { const el = document.body.appendChild(document.createElement('div')), s = new t.Surface(el, t.library)
          for (const m of [{createSurface: {surfaceId: 's', catalogId: 'nowind'}}, {updateComponents: {surfaceId: 's', components: [{id: 'root', component: 'Slider', label: 'Size', min: 0, max: 9, value: 3}]}}]) s.apply(m)
          el.querySelector('input').dispatchEvent(new PointerEvent('pointerdown', {bubbles: true})); document.dispatchEvent(new PointerEvent('pointerup')); el.remove(); refs.push(new WeakRef(s)) } }""")
        p.context.new_cdp_session(p).send('HeapProfiler.collectGarbage')
        same(p.evaluate('refs.filter((ref) => ref.deref()).length'), 0, 'surfaces held after they are gone')
        p.close()
    return done

with sync_playwright() as p:
    for name in sys.argv[1:] or ['chromium', 'webkit', 'firefox']:
        kind = getattr(p, name)
        browser = kind.launch()
        print(name, browser.version, run(kind, browser), 'pages', flush=True)
        browser.close()
