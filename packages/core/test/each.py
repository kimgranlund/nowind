"""Signals' keyed list, each(), in Chromium, WebKit and Firefox, as each comes and without moveBefore. Run: python3 packages/core/test/each.py"""
from pathlib import Path
from playwright.sync_api import sync_playwright

source = (Path(__file__).resolve().parents[1] / 'src/signals.js').read_text()
html = '<!doctype html><button id="out">Outside</button><ul></ul>'
test = """async (fallback) => {
  if (fallback) for (const kind of [Element, DocumentFragment, Document]) delete kind.prototype.moveBefore;
  const native = 'moveBefore' in Element.prototype;
  const {signal, effect, each, batch} = await import('/signals.js');
  const ok = (value, message) => { if (!value) throw Error(message); };
  const wait = () => new Promise((done) => setTimeout(done, 80));
  const refused = (fn, text) => { try { fn(); } catch (error) { ok(error.message.includes(text), 'wrong error: ' + error.message); return; } throw Error('not refused: ' + text); };
  const ul = document.querySelector('ul'), out = document.querySelector('#out');
  const T = (id, title = id) => ({id, title}), of = (ids) => [...ids].map((id) => T(id));
  const order = () => [...ul.children].map((el) => el.dataset.id).join('');
  const names = [];

  const list = signal(of('abcde')), log = [];
  let built = 0;
  const row = (item, gone) => {
    built++;
    const el = document.createElement('li'), id = item.get().id;
    el.dataset.id = id;
    el.innerHTML = '<span></span><input><button>x</button><div popover="manual">p</div>';
    effect(() => { el.firstChild.textContent = item.get().title; log.push('run ' + id); return () => log.push('clean ' + id); });
    gone.addEventListener('abort', () => log.push('gone ' + id));
    return el;
  };
  const stop = each(ul, list, row);
  const at = (id) => ul.querySelector('[data-id=' + id + ']');
  ok(order() === 'abcde' && built === 5, 'first draw');

  // A row's data is current, and only the row that changed runs.
  log.length = 0;
  list.set(list.get().map((t) => t.id === 'b' ? T('b', 'new') : t));
  ok(at('b').firstChild.textContent === 'new' && built === 5 && log.join() === 'clean b,run b', 'one row updates: ' + log);
  names.push('update');

  // Random orders, removals and additions: the order holds, the nodes stay, and the field in use keeps its state.
  const input = at('c').querySelector('input'), c = at('c'), pop = c.querySelector('[popover]');
  input.value = 'draft'; input.focus(); input.setSelectionRange(1, 3); pop.showPopover();
  let blurs = 0, seed = 7;
  input.addEventListener('blur', () => blurs++);
  const random = (n) => (seed = seed * 48271 % 2147483647) % n;
  for (let i = 0; i < 300; i++) {
    const ids = [...'abdefghij'].filter(() => random(3)).concat('c');
    for (let n = ids.length - 1; n > 0; n--) { const k = random(n + 1); [ids[n], ids[k]] = [ids[k], ids[n]]; }
    list.set(of(ids));
    ok(order() === ids.join(''), 'order ' + ids.join('') + ' is ' + order());
  }
  ok(at('c') === c && document.activeElement === input && input.value === 'draft' && input.selectionStart === 1 && input.selectionEnd === 3 && !blurs && pop.matches(':popover-open'), 'state kept');
  names.push('300 orders');

  // A move touches the fewest rows.
  pop.hidePopover(); out.focus();
  list.set(of('abcdef'));
  const seen = new MutationObserver(() => {}); seen.observe(ul, {childList: true});
  list.set(of('fabcde'));
  let moved = new Set(seen.takeRecords().flatMap((r) => [...r.addedNodes])).size;
  ok(moved === 1, 'one row moves, not ' + moved);
  list.set(of('fabcde')); ok(!seen.takeRecords().length, 'nothing moves');
  names.push('fewest moves');

  // An open modal dialog in a row stays open while the rows turn around it.
  const dialog = at('b').appendChild(document.createElement('dialog'));
  dialog.showModal(); let closed = 0; dialog.addEventListener('close', () => closed++);
  for (const next of ['bacdef', 'fedcba', 'cdbafe', 'abcdef']) { list.set(of(next)); ok(order() === next && dialog.matches(':modal'), 'modal ' + order()); }
  await wait(); ok(!closed, 'the dialog closed'); dialog.close(); dialog.remove();
  names.push('modal dialog');

  // Two rows in use cross: native moves both; the fallback waits, still updates and adds, and finishes once one is let go.
  at('a').querySelector('input').focus(); at('e').querySelector('[popover]').showPopover();
  list.set([...of('fecdba').map((t) => t.id === 'd' ? T('d', 'late') : t), T('z')]);
  ok(at('d').firstChild.textContent === 'late' && at('z'), 'data comes while a move waits');
  if (native) ok(order() === 'fecdbaz', 'crossed ' + order());
  else {
    ok(order() !== 'fecdbaz' && document.activeElement.closest('li') === at('a'), 'waits');
    out.focus(); await wait(); ok(order() === 'fecdbaz', 'finished ' + order());
  }
  at('e').querySelector('[popover]').hidePopover();
  names.push('crossing');

  // The focus of a row that leaves goes to the next row's same control, then the one before, then the list.
  list.set(of('abc'));
  at('b').querySelector('button').focus(); list.set(of('ac'));
  ok(document.activeElement === at('c').querySelector('button'), 'to the next row');
  list.set(of('a')); ok(document.activeElement === at('a').querySelector('button'), 'to the one before');
  list.set(of('ab')); at('b').querySelectorAll('input, button').forEach((el) => el.remove()); at('a').querySelector('button').focus();
  list.set(of('zab')); list.set(of('zb')); ok(document.activeElement === at('z').querySelector('button'), 'past a row that takes none');
  list.set([]); ok(document.activeElement === ul && ul.tabIndex === -1, 'to the list');
  out.focus(); ok(!ul.hasAttribute('tabindex'), 'no tabindex stays');
  names.push('focus of a removed row');

  // The same control, though the Tab key passes it by: a field of contenteditable, an option of a listbox, the row itself.
  const kinds = {
    field: (el) => { el.innerHTML = '<button>x</button><div contenteditable>t</div>'; return el.lastChild; },
    option: (el) => { el.innerHTML = '<input><span role="option" tabindex="-1">o</span>'; return el.lastChild; },
    row: (el) => { el.innerHTML = '<input>'; el.tabIndex = 0; return el; },
  };
  for (const [kind, fill] of Object.entries(kinds)) for (const [next, to] of [['ac', 'c'], ['a', 'a']]) {
    const box = document.body.appendChild(document.createElement('div')), rows = signal(of('abc')), own = {};
    const end = each(box, rows, (item) => { const el = document.createElement('div'); own[item.get().id] = fill(el); return el; });
    own.b.focus(); if (next === 'a') rows.set(of('ab')); rows.set(of(next));
    ok(document.activeElement === own[to], kind + ' to the same control in ' + to); end(); box.remove();
  }
  const link = document.body.appendChild(Object.assign(document.createElement('a'), {href: '/'})), one = signal(of('a'));
  const unlink = each(link, one, row); link.querySelector('input').focus(); one.set([]);
  ok(document.activeElement === link, 'a link that is the list'); unlink(); link.remove();
  names.push('same control');

  // A textarea moved by moveBefore keeps the focus and what is selected in it.
  const notes = document.body.appendChild(document.createElement('div')), texts = signal(of('abc'));
  const endNotes = each(notes, texts, () => { const el = document.createElement('div'); el.innerHTML = '<textarea>some text</textarea>'; return el; });
  const area = notes.firstChild.firstChild; area.focus(); area.setSelectionRange(2, 5);
  for (const next of ['cba', 'bca', 'acb']) { texts.set(of(next)); ok(document.activeElement === area && area.selectionStart === 2 && area.selectionEnd === 5, 'textarea in ' + next); }
  endNotes(); notes.remove(); names.push('textarea');

  // A field in use that is removed lets the waiting order go on; WebKit fires no event for it.
  list.set(of('abcde')); at('a').querySelector('input').focus(); at('e').querySelector('[popover]').showPopover(); await wait();
  list.set(of('edcba')); at('a').querySelector('input').remove(); await wait();
  ok(order() === 'edcba', 'after a removed field ' + order()); at('e').querySelector('[popover]').hidePopover(); list.set([]);
  { list.set(of('abc')); at('a').querySelector('input').focus(); at('c').querySelector('[popover]').showPopover(); await wait(); list.set(of('cba')); refused(() => list.set([{}]), 'Row 0'); out.focus(); await wait(); list.set(of('acb')); ok(order() === 'acb', 'after a refusal'); list.set([]); }
  const flat = document.body.appendChild(document.createElement('div')), few = signal(of('a')), endFlat = each(flat, few, row); flat.style.display = 'contents';
  flat.querySelector('input').focus(); few.set([]); await wait(); ok(!flat.hasAttribute('tabindex'), 'a list that takes no focus stays bare'); endFlat(); flat.remove();
  names.push('removed field');

  // Stopped in the middle of an update: nothing stays, and every row stops once.
  let halt = () => {}; customElements.define('x-row', class extends HTMLElement { disconnectedCallback() { halt('move'); } });
  for (const when of ['gone', 'cleanup', 'new row', 'move', 'blur']) {
    const box = document.body.appendChild(document.createElement('div')), rows = signal(of('abc')), ends = [], cleans = []; let halting = '';
    const end = each(box, rows, (item, gone) => {
      const el = document.createElement('x-row'), id = item.get().id; el.append(document.createElement('input'));
      effect(() => () => { cleans.push(id); if (id === 'a' && halting === 'cleanup') end(); });
      gone.addEventListener('abort', () => { ends.push(id); if (id === 'a' && halting === 'gone') end(); });
      if (halting === 'new row') end();
      return el;
    });
    box.firstChild.firstChild.focus(); box.firstChild.firstChild.addEventListener('blur', () => { if (halting === 'blur') end(); });
    halting = when; halt = (at) => { if (at === halting) end(); };
    rows.set(of('cxb')); end(); halt = () => {};
    ok(!box.childNodes.length && ends.sort().join('') === 'abcx' && cleans.sort().join('') === 'abcx', 'stopped at ' + when + ': ' + box.innerHTML + ends + cleans); box.remove();
  }
  names.push('stopped in an update');

  // A row that leaves stops once, and nothing of it runs again.
  list.set(of('ab')); log.length = 0;
  const kept = list.get();
  list.set(of('b')); list.set(kept);
  ok(log.filter((x) => x === 'gone a').length === 1 && log.filter((x) => x === 'clean a').length === 1, 'stopped once');
  // A blur listener that changes the list in the middle of a removal.
  const field = at('a').querySelector('input'); field.focus();
  field.addEventListener('blur', () => list.set(of('bq')));
  list.set(of('b')); await wait();
  ok(order() === list.get().map((t) => t.id).join(''), 'reentrant blur ' + order());
  names.push('reentrant blur');

  // A list that can't be drawn changes nothing.
  list.set(of('ab')); const before = ul.innerHTML, count = built;
  refused(() => list.set([T('a', 'x'), T('a', 'y')]), 'Two rows have the id a');
  refused(() => list.set([T('b', 'x'), {}]), 'Row 1 has no id');
  refused(() => list.set('ab'), 'holds an array');
  ok(ul.innerHTML === before && built === count, 'refused leaves all');
  list.set(of('ba')); ok(order() === 'ba', 'goes on after');
  names.push('refused');

  // A row that can't be built.
  refused(() => each(ul, signal(of('a')), () => 'text'), 'A row is one element');
  refused(() => each(ul, of('a'), row), 'takes a signal');
  ok(order() === 'ba' && ul.childNodes.length === 3, 'nothing left behind');

  // Two lists and the author's own nodes in one parent; nested lists; a signal that ends it.
  const life = new AbortController(), two = signal([{n: 1}, {n: 2}]);
  each(ul, two, (item) => { const el = document.createElement('li'); el.dataset.id = item.get().n; each(el, signal(of('v')), row); return el; }, {key: 'n', signal: life.signal});
  two.set([{n: 2}, {n: 1}]); list.set(of('ab'));
  ok(order() === 'ab21', 'two lists ' + order());
  log.length = 0; life.abort();
  ok(order() === 'ab' && log.filter((x) => x === 'gone v').length === 2, 'aborted, nested too');
  names.push('lists beside and inside');

  // In a shadow root.
  const host = document.body.appendChild(document.createElement('div')), root = host.attachShadow({mode: 'open'});
  const inner = signal(of('ab')), end = each(root, inner, row);
  root.children[1].querySelector('input').focus(); inner.set(of('ba'));
  ok(root.activeElement === root.children[0].querySelector('input'), 'shadow focus');
  inner.set([]); ok(document.activeElement === host, 'shadow list'); end();
  names.push('shadow root');

  stop(); stop();
  ok(!ul.childNodes.length, 'empty after stop'); list.set(of('a')); ok(!ul.childNodes.length, 'stopped');

  // 10,000 rows, reversed.
  const many = signal(Array.from({length: 10000}, (_, id) => ({id}))), t0 = performance.now();
  each(ul, many, (item) => Object.assign(document.createElement('li'), {textContent: item.get().id}));
  many.set(many.get().toReversed());
  ok(ul.firstChild.textContent === '9999', 'reversed');
  names.push('10,000 rows in ' + Math.round(performance.now() - t0) + ' ms');
  return {native, names};
}"""

with sync_playwright() as p:
    for kind in [p.chromium, p.webkit, p.firefox]:
        browser = kind.launch()
        for fallback in [False, True]:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: errors.append(m.text) if m.type == 'error' else None)
            page.route('**/*', lambda r: r.fulfill(body=source, content_type='text/javascript') if r.request.url.endswith('.js') else r.fulfill(body=html, content_type='text/html'))
            page.goto('http://localhost/')
            print(kind.name, browser.version, page.evaluate(test, fallback), flush=True)
            assert not errors, errors
            page.close()
        browser.close()
