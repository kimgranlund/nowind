"""Signals' hydrate() on a page the server wrote, in Chromium, WebKit and Firefox, as each comes and without moveBefore. Run: python3 packages/core/test/hydrate.py"""
from pathlib import Path
from playwright.sync_api import sync_playwright

source = (Path(__file__).resolve().parents[1] / 'src/signals.js').read_text()
row = '<li{key}><span data-nw-text="id">{id}</span><input data-nw-value="title" value="{title}"><button data-nw-pressed="pinned" aria-pressed="false">Pin</button><div popover="manual">more</div></li>'
def li(id='', title=''): return row.format(key=f' data-nw-key="{id}"' if id else '', id=id, title=title)
html = f'''<!doctype html><button id="out">Outside</button>
<ul id="one"><li id="head">Head</li>{li('b', 'bravo')}{li('a', 'old')}{li('gone', 'gone')}<li data-nw-key="c"><b>another shape</b></li>
<template data-nw-each="tickets">{li()}</template><li id="foot">Foot</li></ul>
<ol id="two"><template data-nw-each="numbers" data-nw-key="n"><li data-nw-text="n"></li></template></ol>
<div id="bad"><template data-nw-each="none"><p></p></template></div>'''
test = """async (fallback) => {
  if (fallback) for (const kind of [Element, DocumentFragment, Document]) delete kind.prototype.moveBefore;
  const {signal, computed, hydrate, each, effect} = await import('/signals.js');
  const ok = (value, message) => { if (!value) throw Error(message); };
  const refused = (fn, text) => { try { fn(); } catch (error) { ok(error.message.includes(text), 'wrong error: ' + error.message); return; } throw Error('not refused: ' + text); };
  const $ = (s) => document.querySelector(s), one = $('#one'), names = [];
  const order = (el = one) => [...el.children].filter((k) => k.matches('[data-nw-key]:not(template)')).map((k) => k.dataset.nwKey).join('');
  const row = (id) => one.querySelector('[data-nw-key=' + id + ']');
  const tickets = signal([{id: 'a', title: 'alpha', pinned: true}, {id: 'b', title: 'bravo'}, {id: 'c', title: 'charlie'}]);
  const numbers = signal([{n: 1}, {n: 2}]);
  const lists = {tickets, numbers};

  // Nothing is written until every template and list is in order.
  const before = document.body.innerHTML;
  refused(() => hydrate(document, {lists}), 'the list none');
  refused(() => hydrate(one, {lists: {tickets: signal([{id: 'a'}, {id: 'a'}])}}), 'Two rows have the id a');
  refused(() => hydrate(one, {lists: {tickets: signal([{id: 1}, {id: '1'}])}}), 'Two rows have the id 1');
  refused(() => hydrate(one, {}), 'lists by name');
  ok(document.body.innerHTML === before, 'refused leaves the page');
  $('#bad').remove();
  names.push('refused');

  // A person has typed in b and is in a's field before the script comes.
  const a = row('a'), b = row('b'), field = a.querySelector('input'), typed = b.querySelector('input');
  typed.value = 'typed'; field.focus(); field.setSelectionRange(1, 2);
  const mounted = [], left = [], life = new AbortController();
  const options = {lists, signal: life.signal, mount(el, item, gone, name) { mounted.push(name + item.get()[name === 'tickets' ? 'id' : 'n']); gone.addEventListener('abort', () => left.push(el.dataset.nwKey)); }};
  const stop = hydrate(document, options);
  ok(order() === 'abc' && row('a') === a && row('b') === b, 'served rows stay ' + order());
  ok(typed.value === 'typed' && field.value === 'old' && document.activeElement === field && field.selectionStart === 1, 'typed text stays');
  ok(a.querySelector('button').ariaPressed === 'true' && row('c').querySelector('input').value === 'charlie', 'drawn from data');
  ok(one.firstElementChild.id === 'head' && one.lastElementChild.id === 'foot', 'the rest of the list stays');
  ok(order($('#two')) === '12' && $('#two').textContent.trim() === '12' && mounted.join() === 'ticketsa,ticketsb,ticketsc,numbers1,numbers2', 'two lists ' + mounted);
  names.push('takes over');

  // Again: nothing is done twice, and a new template joins.
  hydrate(document, options); ok(mounted.length === 5, 'once');
  document.body.insertAdjacentHTML('beforeend', '<div id="late"><template data-nw-each="numbers" data-nw-key="n"><p data-nw-text="n"></p></template></div>');
  const late = hydrate(document, options); ok(order($('#late')) === '12' && mounted.length === 7, 'a late one');
  names.push('again');

  // Another field's change leaves what is typed; its own writes it. A move keeps all of it.
  tickets.set([{id: 'c', title: 'charlie'}, {id: 'b', title: 'bravo', pinned: true}, {id: 'a', title: 'alpha'}]);
  ok(order() === 'cba' && typed.value === 'typed' && field.value === 'old' && document.activeElement === field && field.selectionStart === 1, 'kept in a move');
  ok(b.querySelector('button').ariaPressed === 'true' && a.querySelector('button').ariaPressed === 'false', 'pressed');
  tickets.set(tickets.get().map((t) => ({...t, title: t.id + '!'})));
  ok(typed.value === 'b!' && field.value === 'a!', 'its own change is written');
  names.push('bindings');

  // Data is text, never markup or a rule.
  numbers.set([{n: '<img src=x onerror=alert(1)>'}]); ok($('#two').querySelector('img') === null && $('#two').textContent.includes('<img'), 'text only');
  names.push('text only');

  // The focus of a row that leaves; a stop that leaves the page as it is; a second start on it.
  tickets.set(tickets.get().filter((t) => t.id !== 'a')); ok(left.includes('a') && document.activeElement === b.querySelector('input'), 'focus passed on');
  const shown = one.innerHTML; stop(); stop(); late(); tickets.set([]); ok(one.innerHTML === shown && order() === 'cb', 'stop leaves the rows');
  mounted.length = 0; tickets.set([{id: 'b', title: 'back'}, {id: 'c', title: 'c!'}]); hydrate(document, options);
  ok(row('b') === b && order() === 'bc' && b.querySelector('input').value === 'b!', 'taken over again: ' + b.querySelector('input').value); 
  life.abort(); tickets.set([]); ok(order() === 'bc', 'aborted');
  names.push('stop and start');

  // A choice list: what the server chose follows the data, what a person chose stays.
  const pick = (id, on) => `<li data-nw-key="${id}"><select data-nw-value="size"><option>s<option ${on ? 'selected' : ''}>m<option>l</select></li>`;
  const box = document.body.appendChild(document.createElement('ul')); box.innerHTML = pick('a', true) + pick('b', true) + pick('c', false) + '<template data-nw-each="sizes">' + pick('', false).replace(' data-nw-key=""', '') + '</template>';
  const [x, y, z] = box.querySelectorAll('select'); y.value = 'l';
  const sizes = signal(['a', 'b', 'c'].map((id) => ({id, size: 's'}))); sizes.set(sizes.get().map((t) => t.id === 'c' ? {...t, size: 'm'} : t));
  let halt = () => {}; const end = hydrate(box, {lists: {sizes}, mount: () => halt()});
  ok([x.value, y.value, z.value].join('') === 'slm', 'choices ' + [x.value, y.value, z.value]);
  names.push('choices');

  // Stopped in the middle of an update, the template and the rows stay for the next start; a template taken out comes back.
  halt = () => end(); sizes.set([{id: 'c', size: 's'}, {id: 'n', size: 's'}, {id: 'a', size: 's'}]);
  ok(box.querySelector('template') && x.isConnected && z.isConnected, 'stopped in an update'); halt = () => {};
  hydrate(box, {lists: {sizes}}); ok(order(box) === 'cna', 'started again ' + order(box));
  box.querySelector('template').remove(); sizes.set([{id: 'a', size: 's'}, {id: 'c', size: 's'}]); ok(order(box) === 'ac', 'without its template');
  names.push('stopped in an update');

  // Two lists in one parent, each with its own rows; and a start in an effect, which starts again when the effect does.
  const both = document.body.appendChild(document.createElement('ul')), T2 = (name) => '<template data-nw-each="' + name + '" data-nw-key="id"><li data-nw-text="title"></li></template>';
  both.innerHTML = '<li data-nw-key="1" data-nw-text="title">One</li>' + T2('open') + '<li data-nw-key="1" data-nw-text="title">Two</li>' + T2('closed');
  const kids = [...both.children], open = signal([{id: 1, title: 'One'}]), closed = signal([{id: 1, title: 'Two'}]), again = signal(0);
  const halt2 = effect(() => { again.get(); hydrate(both, {lists: {open, closed}}); }); again.set(1);
  ok([...both.children].every((el, i) => el === kids[i]), 'two lists stay ' + both.innerHTML);
  open.set([{id: 2, title: 'New'}, {id: 1, title: 'One!'}]); closed.set([]); ok(both.textContent === 'NewOne!', 'two lists ' + both.textContent);
  halt2(); open.set([]); ok(both.textContent === 'NewOne!', 'stopped with its effect'); hydrate(both, {lists: {open, closed}}); ok(both.textContent === '', 'and started again');
  names.push('two in one parent');

  // Code of the page that hears a stale row go, or the focus move on, and reads a signal doesn't start the lists again.
  const theme = signal('light'), once = document.body.appendChild(document.createElement('ul')); let mounts = 0;
  customElements.define('x-old', class extends HTMLElement { disconnectedCallback() { theme.get(); } });
  once.innerHTML = '<li data-nw-key="old"><x-old></x-old><input data-nw-value="title"></li><li data-nw-key="a"><input data-nw-value="title"></li><template data-nw-each="rows"><li><input data-nw-value="title"></li></template>';
  once.querySelector('input').focus(); const hear = () => theme.get(); document.addEventListener('focusin', hear);
  hydrate(once, {lists: {rows: signal([{id: 'a', title: 'A'}])}, mount: () => mounts++}); theme.set('dark'); document.removeEventListener('focusin', hear);
  ok(mounts === 1 && order(once) === 'a' && once.contains(document.activeElement), 'mounted once, not ' + mounts); once.remove();
  names.push('once');

  // A custom element is at work in a new row as in one from the server, and an effect it starts itself goes on.
  const look = signal('light'), stars = document.body.appendChild(document.createElement('ul')), scores = signal([{id: 'a', n: 1, note: ''}, {id: 'b', n: 2, note: ''}]);
  customElements.define('x-stars', class extends HTMLElement {
    static observedAttributes = ['aria-pressed'];
    set value(n) { this.n = n; this.stop?.(); this.stop = effect(() => { this.textContent = n + look.get(); }); }
    get value() { return this.n ?? ''; }
    attributeChangedCallback() { this.told?.(); this.told = effect(() => { this.title = look.get(); }); }
  });
  stars.innerHTML = '<li data-nw-key="a"><x-stars data-nw-value="n" data-nw-pressed="on"></x-stars><b data-nw-text="note"></b></li><template data-nw-each="scores"><li><x-stars data-nw-value="n" data-nw-pressed="on"></x-stars><b data-nw-text="note"></b></li></template>';
  const show = () => [...stars.querySelectorAll('x-stars')].map((el) => el.textContent + ' ' + el.title).join(), quit = hydrate(stars, {lists: {scores}});
  ok(show() === '1light light,2light light', 'custom elements ' + show());
  scores.set([{id: 'b', n: 2, note: 'x'}, {id: 'a', n: 3, note: 'y'}, {id: 'c', n: 4, note: ''}]); look.set('dark'); ok(show() === '2dark dark,3dark dark,4dark dark', 'they go on ' + show());
  quit(); look.set('dim'); ok(show() === '2dim dim,3dim dim,4dim dim', 'and after a stop ' + show()); hydrate(stars, {lists: {scores}}); look.set('light'); ok(show() === '2light light,3light light,4light light', 'and a new start ' + show()); stars.remove();
  names.push('custom elements');

  // A fragment is refused before anything is drawn; put on the page it works. What the browser made of a default isn't typed.
  const loose = document.createRange().createContextualFragment('<li data-nw-key="a"><input type="color" data-nw-value="tint" value="#FF0000"><input type="range" data-nw-value="size" max="1" step="0.1"></li><template data-nw-each="looks"><li><input type="color" data-nw-value="tint"><input type="range" data-nw-value="size" max="1" step="0.1"></li></template>'), looks = signal([{id: 'a', tint: '#00ff00', size: 0.7}]);
  let no = ''; try { hydrate(loose, {lists: {looks}}); } catch (error) { no = error.message; } ok(/put a fragment on the page first/.test(no), 'a fragment ' + no);
  no = ''; try { hydrate(document.implementation.createHTMLDocument(''), {lists: {looks}}); } catch (error) { no = error.message; } ok(no, 'a document that is not shown');
  const place = document.body.appendChild(document.createElement('ul')); place.append(loose); const [tint, size] = place.querySelectorAll('input');
  hydrate(place, {lists: {looks}}); ok(tint.value + size.value === '#00ff000.7', 'defaults ' + tint.value + size.value); place.remove();
  names.push('a fragment, defaults');

  // A choice list nobody touched follows the data however the browser chose its start, and one a person set stays. A custom
  // element in a part that isn't on the page yet is made one first.
  const O = (...all) => all.map((v) => '<option' + (v[1] || '') + ' value="' + v[0] + '">' + v[0] + '</option>').join(''), plain = O(['s'], ['m'], ['l']);
  for (const [attrs, options] of [['', plain], ['', O(['', ' disabled'], ['s'], ['m'], ['l'])], ['', O(['', ' disabled selected'], ['m', ' selected'], ['l'])], ['', '<optgroup disabled>' + O(['s']) + '</optgroup>' + O(['m'], ['l'])], [' size="3"', plain], [' multiple', plain]]) for (const touched of [false, true]) {
    const pick = document.body.appendChild(document.createElement('ul')), S = '<select data-nw-value="v"' + attrs + '>' + options + '</select>';
    pick.innerHTML = '<li data-nw-key="a">' + S + '</li><template data-nw-each="picks"><li>' + S + '</li></template>'; const field = pick.querySelector('select'); if (touched) field.value = 'm';
    const same = touched && field.cloneNode(true).value === 'm'; hydrate(pick, {lists: {picks: signal([{id: 'a', v: 'l'}])}}); ok(field.value === (touched && !same ? 'm' : 'l'), 'choice ' + attrs + options + touched + field.value); pick.remove();
  }
  customElements.define('x-late', class extends HTMLElement { set value(n) { this.textContent = 'set:' + n; } get value() { return ''; } });
  const held = document.createElement('template'); held.innerHTML = '<li data-nw-key="a"><x-late data-nw-value="n"></x-late></li><template data-nw-each="late"><li><x-late data-nw-value="n"></x-late></li></template>';
  const off = document.createElement('ul'), rows6 = signal([{id: 'a', n: 1}, {id: 'b', n: 2}]); off.append(held.content.cloneNode(true)); hydrate(off, {lists: {late: rows6}}); document.body.append(off); rows6.set([{id: 'a', n: 5}, {id: 'b', n: 6}]);
  ok(off.textContent === 'set:5set:6', 'made one first ' + off.textContent); off.remove();
  names.push('choice lists, off the page');

  // Options made in mount: the value comes after them, and one no option has leaves what mount chose.
  const sized = document.body.appendChild(document.createElement('ul')), dims = signal([{id: 'a', size: 'm'}, {id: 'b', size: 'l'}, {id: 'c', size: 'x'}]);
  sized.innerHTML = '<li data-nw-key="a"><select data-nw-value="size"></select></li><template data-nw-each="dims"><li><select data-nw-value="size"></select></li></template>';
  const fill = (row, item, gone) => { const box = row.querySelector('select'); each(box, signal(['s', 'm', 'l'].map((id) => ({id}))), (o) => { const el = document.createElement('option'); el.textContent = el.value = o.get().id; return el; }); if (item.get().size === 'x') box.value = 's'; };
  hydrate(sized, {lists: {dims}, mount: fill}); const picked = () => [...sized.querySelectorAll('select')].map((s) => s.value).join('');
  ok(picked() === 'mls', 'options from mount ' + picked()); dims.set([{id: 'b', size: 's'}, {id: 'a', size: 'm'}, {id: 'c', size: 'x'}]); ok(picked() === 'sms', 'then ' + picked()); sized.remove();
  // An element that throws as it is told its value, in a row that is there: the rest is drawn.
  const half = document.body.appendChild(document.createElement('ul')), boom = signal([{id: 'a', n: 1}, {id: 'b', n: 2}, {id: 'z', n: 3}]);
  customElements.define('x-boom', class extends HTMLElement { set value(n) { if (n === '9') throw Error('boom'); this.textContent = n; } get value() { return ''; } });
  half.innerHTML = '<template data-nw-each="boom"><li><x-boom data-nw-value="n"></x-boom></li></template>'; hydrate(half, {lists: {boom}});
  let heard = ''; try { boom.set([{id: 'c', n: 4}, {id: 'b', n: 9}, {id: 'a', n: 5}]); } catch (error) { heard = error.message; } ok(heard + half.textContent === 'boom425', 'told ' + heard + half.textContent); half.remove();
  names.push('options from mount');
  return names;
}"""

with sync_playwright() as p:
    for kind in [p.chromium, p.webkit, p.firefox]:
        browser = kind.launch()
        for fallback in [False, True]:
            page = browser.new_page()
            errors, warned = [], []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.on('console', lambda m: (errors if m.type == 'error' else warned).append(m.text))
            page.route('**/*', lambda r: r.fulfill(body=source, content_type='text/javascript') if r.request.url.endswith('.js') else r.fulfill(body=html, content_type='text/html'))
            page.goto('http://localhost/')
            print(kind.name, browser.version, page.evaluate(test, fallback), warned, flush=True)
            assert not errors, errors
            page.close()
        browser.close()
