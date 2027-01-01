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

  {
  // What a group of testers found, each as they wrote it.
  const put = (html, tag = 'ul') => { const el = document.body.appendChild(document.createElement(tag)); el.innerHTML = html; return el; }, nap = () => new Promise((done) => setTimeout(done, 30));
  const abc = (...ids) => ids.map((id) => ({id, v: id})), T = (row, name = 'rows') => '<template data-nw-each="' + name + '">' + row + '</template>';
  let box = put(T('<option data-nw-value="v" data-nw-text="v"></option>'), 'select'); hydrate(box, {lists: {rows: signal(abc('s', 'm', 'l'))}}); ok(box.value === 's', 'the first option, not ' + box.value); box.remove();
  // The options and the value change together, or the page starts again.
  box = put('<li data-nw-key="1"><select data-nw-value="city"><option>Rome<option selected>Milan</select></li>' + T('<li><select data-nw-value="city"></select></li>'));
  const towns = signal([{id: 1, all: ['Rome', 'Milan'], city: 'Milan'}, {id: 2, all: ['Rome', 'Milan'], city: 'Milan'}]), cities = () => [...box.querySelectorAll('select')].map((el) => el.value).join();
  const go = () => hydrate(box, {lists: {rows: towns}, mount: (row, item) => { effect(() => row.querySelector('select').replaceChildren(...item.get().all.map((c) => new Option(c, c)))); }});
  let end = go(); ok(cities() === 'Milan,Milan', 'at first ' + cities()); end(); end = go(); ok(cities() === 'Milan,Milan', 'again ' + cities());
  towns.set(towns.get().map((t) => ({...t, all: ['Paris', 'Lyon'], city: 'Lyon'}))); ok(cities() === 'Lyon,Lyon', 'together ' + cities()); box.remove();
  // Text a person is writing on the page, half a number, an option's own text.
  box = put('<li data-nw-key="a"><p contenteditable data-nw-text="v">old</p></li>' + T('<li><p contenteditable data-nw-text="v"></p></li>')); const p = box.querySelector('p'); p.focus(); p.textContent = 'typed';
  hydrate(box, {lists: {rows: signal([{id: 'a', v: 'old'}])}}); ok(p.textContent === 'typed', 'written over ' + p.textContent); box.remove();
  // A form as the row and as the list's parent.
  box = put(T('<form><input name="remove"><input name="contains"></form>') + '<input name="children"><input name="append">', 'form'); const forms = signal(abc('a', 'b')); hydrate(box, {lists: {rows: forms}}); forms.set(abc('b')); const left = box.querySelectorAll('[name=remove]').length; ok(left === 1, 'forms ' + left); box.remove();
  // A textarea keeps the focus and tells of its change, in a shadow root too.
  customElements.define('x-note', class extends HTMLElement { constructor() { super(); this.attachShadow({mode: 'open'}).innerHTML = '<textarea></textarea>'; } });
  for (const note of ['<x-note></x-note>', '<textarea></textarea>']) {
    box = put(T('<li>' + note + '</li>')); const notes = signal(abc('a', 'b', 'c')); hydrate(box, {lists: {rows: notes}}); const host = box.querySelector('[data-nw-key=c]').firstChild, area = host.shadowRoot?.firstChild ?? host; let told = 0; area.addEventListener('change', () => told++);
    area.focus(); document.execCommand('insertText', false, 'x'); notes.set(abc('c', 'a', 'b')); await nap(); ok((area.getRootNode().activeElement === area) && order(box) === 'cab', 'the textarea lost the focus'); area.blur(); ok(told === 1, 'change told ' + told); box.remove();
  }
  // The focus of a row that leaves with a list in it, from its own dialog, and one the server wrote.
  box = put(T('<li><button>Row</button><ol></ol><dialog><button class="yes">Yes</button></dialog></li>')); const nest = signal(abc('a', 'b', 'c', 'd'));
  hydrate(box, {lists: {rows: nest}, mount: (row) => each(row.querySelector('ol'), signal(abc('1')), () => { const li = document.createElement('li'); li.innerHTML = '<input>'; return li; })});
  box.querySelector('[data-nw-key=b] input').focus(); nest.set(abc('a', 'c', 'd')); ok(box.querySelector('[data-nw-key=c]').contains(document.activeElement), 'from a list inside');
  box.querySelector('[data-nw-key=c] dialog').showModal(); box.querySelector('[data-nw-key=c] .yes').focus(); nest.set(abc('a', 'd')); ok(box.querySelector('[data-nw-key=d]').contains(document.activeElement), 'from its own dialog'); box.remove();
  const served = (id) => '<li data-nw-key="' + id + '"><input data-nw-value="v" value="' + id + '"></li>'; box = put(served('a') + served('x') + served('c') + T('<li><input data-nw-value="v"></li>')); box.querySelectorAll('input')[1].focus();
  hydrate(box, {lists: {rows: signal(abc('a', 'c'))}}); ok(document.activeElement.value === 'c', 'to the next, not ' + document.activeElement.value); box.remove();
  // One write for each row of a long list.
  box = put(T('<li data-nw-text="sum"></li>')); const many = signal(Array.from({length: 150}, (_, id) => ({id, n: 1, sum: 0}))); hydrate(box, {lists: {rows: many}, mount: (row, item) => { effect(() => { const {id, n, sum} = item.get(); if (sum !== n) many.set(many.get().map((r) => (r.id === id ? {...r, sum: n} : r))); }); }});
  many.set(many.get().map((r) => ({...r, n: 2}))); ok([...box.children].filter((li) => li.textContent === '2').length === 150, 'a long list'); box.remove();
  }
  {
    // The page hears where the focus of a row that leaves goes.
    const el = document.body.appendChild(document.createElement('ul')); el.innerHTML = '<template data-nw-each="rows"><li><input></li></template>'; const rows = signal([{id: 'a'}, {id: 'b'}, {id: 'c'}]), heard = [];
    hydrate(el, {lists: {rows}}); el.querySelectorAll('input')[1].focus(); el.addEventListener('focusout', (event) => heard.push(el.contains(event.relatedTarget))); rows.set([{id: 'a'}, {id: 'c'}]); ok(heard.join() === 'true' && el.children[1].contains(document.activeElement), 'the focus goes on without a word: ' + heard); el.remove();
  }
  {
    // A page that moves the focus itself as it hears of it has the last word.
    const el = document.body.appendChild(document.createElement('ul')); el.innerHTML = '<template data-nw-each="rows"><li><input></li></template>'; const rows = signal([{id: 'a'}, {id: 'b'}, {id: 'c'}]);
    hydrate(el, {lists: {rows}}); el.querySelectorAll('input')[1].focus(); el.addEventListener('focusin', () => document.querySelector('#out').focus()); rows.set([{id: 'a'}, {id: 'c'}]); ok(document.activeElement.id === 'out', "the page's own focus"); el.remove();
  }
  names.push('testers');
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

        # A list right in a shadow root whose host hands its focus on, emptied and filled again, is reached by the Tab key.
        page = browser.new_page()
        page.route('**/*', lambda r: r.fulfill(body=source, content_type='text/javascript') if r.request.url.endswith('.js') else r.fulfill(body='<!doctype html><button>before</button><div></div>', content_type='text/html'))
        page.goto('http://localhost/')
        page.evaluate('''async () => { const {signal, hydrate} = await import('/signals.js'), root = document.querySelector('div').attachShadow({mode: 'open', delegatesFocus: true}), rows = signal([{id: 'a'}]);
          root.innerHTML = '<template data-nw-each="rows"><li><input></li></template>'; hydrate(root, {lists: {rows}}); root.querySelector('input').focus(); rows.set([]); await new Promise((done) => setTimeout(done, 50)); rows.set([{id: 'b'}]); document.querySelector('button').focus(); }''')
        page.keyboard.press('Tab')
        assert page.evaluate("document.activeElement.localName + document.querySelector('div').getAttribute('tabindex')") == 'divnull', f'{kind.name}: the list in a shadow root is out of reach'
        page.close()

        # Half a number, with each key kept in a draft and written back, as the README does it.
        page = browser.new_page()
        page.route('**/*', lambda r: r.fulfill(body=source, content_type='text/javascript') if r.request.url.endswith('.js') else r.fulfill(body='''<!doctype html><ul><template data-nw-each="tickets"><li><input type="number" data-nw-value="n"><input type="text" data-nw-value="title"></li></template></ul>
<script type="module">import {hydrate, computed, createStore} from "/signals.js"; const store = createStore({value: {tickets: [{id: "a", n: 3, title: "old"}]}});
hydrate(document, {lists: {tickets: computed(() => store.get().tickets.map((t) => ({...t, n: store.draft("tickets", t.id, "n").get(), title: store.draft("tickets", t.id, "title").get()})))},
  mount: (row, item) => { for (const [i, name] of ["n", "title"].entries()) row.querySelectorAll("input")[i].addEventListener("input", (event) => store.draft("tickets", "a", name).set(event.target.value)); }}); window.ready = true;</script>''', content_type='text/html'))
        page.goto('http://localhost/')
        page.wait_for_function('window.ready')
        for keys in ['-7', '1e3', '-1.5']:
            page.locator('input').first.click(click_count=3)
            page.keyboard.type(keys)
            assert page.locator('input').first.input_value() == keys, f"{kind.name}: {keys} became {page.locator('input').first.input_value()}"
        page.locator('input').nth(1).click(click_count=3)
        page.keyboard.type('new text')
        assert page.locator('input').nth(1).input_value() == 'new text'
        page.close()

        # Back and a reload: the browser fills the fields in by their place, and the rows have moved since. A field a person is in stays.
        page = browser.new_page()
        served = []
        def write(start, *rows):
            field = lambda v: f'<input data-nw-value="v" value="{v}">'
            served[:] = ['<!doctype html><ul>' + ''.join(f'<li data-nw-key="{i}">{field(v)}</li>' for i, v in rows) + f'<template data-nw-each="rows"><li>{field("")}</li></template></ul><script type="module">import {{signal, hydrate}} from "/signals.js"; const start = () => hydrate(document, {{lists: {{rows: signal([' + ','.join(f'{{id: "{i}", v: "{v}"}}' for i, v in rows) + '])}}); ' + start + '</script>']
        page.route('**/*', lambda r: r.fulfill(body=source, content_type='text/javascript') if r.request.url.endswith('.js') else r.fulfill(body='other' if r.request.url.endswith('other') else served[0], content_type='text/html', headers={'cache-control': 'no-store'}))
        for how, start in [(how, start) for how in ['reload', 'back'] for start in ['start()', 'addEventListener("load", start)', 'addEventListener("load", () => setTimeout(start))', 'addEventListener("pageshow", start)']]:
            write(start, ('a', 'A'), ('b', 'B'))
            page.goto('http://localhost/')
            page.locator('input').nth(1).fill('typed')
            write(start, ('n', 'N'), ('a', 'A'), ('b', 'B2'))
            if how == 'back':
                page.goto('http://localhost/other')
            page.reload() if how == 'reload' else page.go_back()
            page.wait_for_timeout(200)
            shown = page.evaluate("[...document.querySelectorAll('input')].map((el) => el.value).join()")
            assert shown == 'N,A,B2', f'{kind.name} {how} {start}: {shown}'
            print(kind.name, how, start, shown, flush=True)

        # Each kind of field, in rows from the server, built by the script or both, as a first visit shows them. Each row has data of
        # its own. An image holds the load event, and by then the list is set again or a choice list gets its options.
        slow, late = [], []
        picture = lambda r: r.fulfill(body='', content_type='image/png')
        page.route('**/slow.png', lambda r: picture(r) if late else slow.append(r))
        select = lambda more, options: f'<select {more} data-nw-value="v">{options}</select>'
        three, choices = '<option>low<option>mid<option>high', (['mid', 'low', 'high'], ['high', 'mid'])
        kinds = {'text': ('<input data-nw-value="v">', ['N', 'A', 'B'], ['typed', 'more']), 'number': ('<input type="number" data-nw-value="v">', [1, 2, 3], ['91', '92']), 'area': ('<textarea data-nw-value="v"></textarea>', ['N', 'A', 'B'], ['typed', 'more']),
            'date': ('<input type="date" data-nw-value="v">', ['2026-01-01', '2026-01-02', '2026-01-03'], ['2026-03-09', '2026-03-10']), 'select': (select('', three), *choices), 'from mount': (select('class="fill"', ''), *choices), 'by a promise': (select('class="soon"', ''), *choices), 'late': (select('class="late"', ''), *choices),
            'own element': ('<x-field data-nw-value="v"></x-field>', ['N', 'A', 'B'], ['typed', 'more']), 'no option': (select('', three), ['urgent', 'none', 'x'], ['high', 'mid']), "mount's own": (select('class="fill"', ''), ['urgent', 'none', 'x'], ['high', 'mid'])}
        starts = {'at once': 'start()', 'in a load listener': 'addEventListener("load", start)', 'set again before load': 'start(); setTimeout(() => rows.set(rows.get().map((r) => ({...r}))), 60)',
            'again in a load listener': 'start(); addEventListener("load", () => { stop(); start(); })', 'again before load': 'start(); setTimeout(() => { stop(); start(); }, 60)', 'again at pageshow': 'start(); stop(); addEventListener("pageshow", start)', 'first at pageshow': 'addEventListener("pageshow", start)', 'again after it': 'start(); stop(); addEventListener("pageshow", () => setTimeout(start))'}
        # An element of the page's own in a form, which the browser gives back what it held.
        own = '<script>customElements.define("x-field", class extends HTMLElement { static formAssociated = true; #in = this.attachInternals(); #v = ""; get value() { return this.#v; } set value(v) { this.#v = v; this.#in.setFormValue(v); } formStateRestoreCallback(state) { this.value = state; } })</script>'
        see = "[...document.querySelectorAll('li > :first-child')].map((el) => el.value + (el.selectedIndex ?? '')).join()"
        def arrive(go):
            slow.clear()
            late.clear()
            go()
            page.wait_for_timeout(130)
            late.append(True)
            for r in slow:
                picture(r)
            page.wait_for_load_state('load')
            page.wait_for_timeout(60)
            return page.evaluate(see)
        for name, (field, values, typed) in kinds.items():
          # Held, Chromium fills the page in before its load event; on a page that loads at once, after it.
          for held in [True, False] if name in ['text', 'select', 'own element'] else [True]:
            for by_server in [(), ('a',), ('a', 'b')]:
                for start, code in starts.items():
                    def write(*ids):
                        rows = ''.join(f'<li data-nw-key="{i}">{field}</li>' for i in ids if i in by_server)
                        data = [{'id': i, 'v': values['nab'.index(i)]} for i in ids]
                        served[:] = [f'''<!doctype html>{own}{'<img src="/slow.png">' if held else ''}<ul>{rows}<template data-nw-each="rows"><li>{field}</li></template></ul><script type="module">import {{signal, hydrate}} from "/signals.js"; const rows = signal({data});
const fill = (box, v) => {{ box.innerHTML = "{three}"; box.value = v; }}, mount = (row, item) => {{ const box = row.firstChild, {{v}} = item.get(); if (box.matches(".fill")) fill(box, "low"); if (box.matches(".soon")) Promise.resolve().then(() => fill(box, v)); if (box.matches(".late")) setTimeout(() => fill(box, v), 30); }};
let stop; const start = () => {{ stop = hydrate(document, {{lists: {{rows}}, mount}}); }}; {code}</script>''']
                    write('n', 'a', 'b')
                    want = arrive(lambda: page.goto('http://localhost/', wait_until='commit'))
                    for how in ['reload', 'back']:
                        write('a', 'b')
                        arrive(lambda: page.goto('http://localhost/', wait_until='commit'))
                        for at in [0, 1]:
                            box = page.locator('li > :first-child').nth(at)
                            box.select_option(typed[at]) if '<select' in field else box.evaluate('(el, v) => { el.value = v; }', typed[at]) if '<x-' in field else box.fill(typed[at])
                        write('n', 'a', 'b')
                        if how == 'back':
                            page.goto('http://localhost/other')
                        shown = arrive(lambda: page.reload(wait_until='commit') if how == 'reload' else page.go_back(wait_until='commit'))
                        # Chromium's own choice may stay where no option is named, as the types say.
                        if values[0] != 'urgent' or kind.name != 'chromium':
                            assert shown == want, f'{kind.name} {how}, {name}, {by_server} from the server, {start}, {"held" if held else "at once"}: {shown}, not {want}'
        print(kind.name, 'back, each kind of field', flush=True)
        page.close()
        browser.close()

    # Firefox can keep a page whole and show it again as it was left. Nothing is filled in there, so what is typed stays.
    import http.server, threading, time
    class Pages(http.server.BaseHTTPRequestHandler):
        def log_message(self, *args): pass
        def do_GET(self):
            if self.path.startswith('/told'): told.append(self.path)
            body, kind = (source, 'text/javascript') if self.path.endswith('.js') else (kept[0], 'text/html') if self.path == '/' else ('other', 'text/html')
            self.send_response(200); self.send_header('content-type', kind); self.end_headers(); self.wfile.write(body.encode())
    server = http.server.ThreadingHTTPServer(('127.0.0.1', 0), Pages)
    threading.Thread(target=server.serve_forever, daemon=True).start()
    browser = p.firefox.launch(firefox_user_prefs={'browser.sessionhistory.max_total_viewers': 4, 'fission.bfcacheInParent': True})
    for start in ['start()', 'addEventListener("pageshow", start)']:
        told = []
        kept = [f'''<!doctype html><ul><li data-nw-key="a"><input data-nw-value="v" value="A"></li><template data-nw-each="rows"><li><input data-nw-value="v"></li></template></ul><script type="module">import {{signal, hydrate}} from "/signals.js"; const rows = signal([{{id: "a", v: "A"}}]), start = () => hydrate(document, {{lists: {{rows}}}}); {start}; addEventListener("pageshow", (event) => setTimeout(() => {{ if (event.persisted) fetch("/told?" + document.querySelector("input").value); }}, 50));</script>''']
        page = browser.new_page()
        page.goto(f'http://127.0.0.1:{server.server_port}/')
        page.locator('input').fill('typed')
        page.goto(f'http://127.0.0.1:{server.server_port}/other')
        page.evaluate('void setTimeout(() => history.back())') # No load event comes, so go_back would wait for ever, and the page tells the server itself.
        for _ in range(50):
            if told: break
            time.sleep(0.1)
        assert told == ['/told?typed'], f'firefox, shown again, {start}: {told}'
    browser.close()
    server.shutdown()
    print('firefox, a page shown again as it was', flush=True)
