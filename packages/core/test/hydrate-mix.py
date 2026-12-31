"""Signals' hydrate() on pages made at random, in Chromium, WebKit and Firefox, as each comes and without moveBefore.
Each page mixes a kind of field, what the server wrote, what a person did before and a run of updates. Nothing here knows how
hydrate works: a row the server wrote has to end as a row built new from the same data does, a field a person changed stays
until its own data changes, and a row that stays is the same element. Run: python3 packages/core/test/hydrate-mix.py [pages] [first seed]"""
import sys
from pathlib import Path
from playwright.sync_api import sync_playwright

source = (Path(__file__).resolve().parents[1] / 'src/signals.js').read_text()
count, first = int(sys.argv[1]) if len(sys.argv) > 1 else 400, int(sys.argv[2]) if len(sys.argv) > 2 else 1
test = r"""async ([fallback, first, count]) => {
  if (fallback) for (const kind of [Element, DocumentFragment, Document]) delete kind.prototype.moveBefore;
  const {signal, hydrate} = await import('/signals.js');
  const define = (view) => {
    view.customElements.define('x-set', class extends view.HTMLElement { set value(n) { this.textContent = 'set:' + n; } get value() { return ''; } });
    view.customElements.define('x-own', class extends view.HTMLElement { options = {min: 0}; set value(n) { this.shown = n; this.textContent = 'own:' + n; } get value() { return this.shown; } });
  };
  define(window);
  const esc = (v) => String(v).replace(/&/g, '&amp;').replace(/"/g, '&quot;').replace(/</g, '&lt;').replace(/\r/g, '&#13;').replace(/\n/g, '&#10;');
  const input = (type, more = '') => (v) => `<input type="${type}" ${more} data-nw-value="v"${v === undefined ? '' : ` value="${esc(v)}"`}>`;
  const choice = (more, options, pick = 'selected') => (v) => `<select ${more} data-nw-value="v">${options.map((o) => o === '|' ? '<optgroup label="g" disabled><option>gone</optgroup>' : `<option value="${o.replace('!', '')}"${o.includes('!') ? ' disabled' : ''}${v !== undefined && o.replace('!', '') === String(v) ? ' ' + pick : ''}>${o || 'Choose'}</option>`).join('')}</select>`;
  const words = ['', 'one', 'Two <b>', ' three ', 'é "4"', null, 5, true], sml = ['s', 'm', 'l', 'nope', '', null];
  // A field: how the server writes it with a value or bare, and the values its data has.
  const KINDS = {
    text: [input('text'), words], untyped: [(v) => `<input data-nw-value="v"${v === undefined ? '' : ` value="${esc(v)}"`}>`, words], short: [input('text', 'maxlength="3"'), words],
    search: [input('search'), words], tel: [input('tel'), words], password: [input('password'), words], hidden: [input('hidden'), words], lines: [input('text'), ['a\nb', 'a\r\nb', 'a']],
    email: [input('email'), ['a@b.c', ' a@b.c ', 'x', null]], emails: [input('email', 'multiple'), ['a@b.c , d@e.f', 'a@b.c,d@e.f', '']], url: [input('url'), [' http://a.b ', 'http://c.d', '']],
    number: [input('number'), [1, '1.50', 'abc', '', null, -3, '1e3']], stepped: [input('number', 'min="0" max="10" step="2"'), [1, 4, 50, '']],
    range: [input('range'), [0, 50, 100, 500, 'x', null]], fine: [input('range', 'min="-1" max="1" step="0.1"'), [0.7, -1, '0.70', 9]],
    color: [input('color'), ['#FF0000', '#00ff00', 'red', '', null]], alpha: [input('color', 'alpha colorspace="display-p3"'), ['#FF0000', '#00ff0080', '']],
    date: [input('date'), ['2026-01-02', '2026-13-40', '', null]], time: [input('time'), ['10:00', '10:00:00', '25:00', '']], month: [input('month'), ['2026-01', 'x', '']],
    week: [input('week'), ['2026-W05', 'x', '']], local: [input('datetime-local'), ['2026-01-02T10:00', '2026-01-02 10:00', '2026-01-02T10:00:00', '']],
    check: [input('checkbox'), ['a', 'b', '']], radio: [input('radio', 'name="r"'), ['a', 'b', '']], button: [input('submit'), ['Go', 'Stop', '']],
    area: [(v) => `<textarea data-nw-value="v">${v === undefined ? '' : esc(v)}</textarea>`, ['', 'a\nb', 'a\r\nb', 'a\rb', '\nfirst', null]],
    select: [choice('', ['s', 'm', 'l']), sml], choose: [choice('', ['!', 's', 'm', 'l']), sml], required: [choice('required', ['', 's', 'm', 'l']), sml], grouped: [choice('', ['|', 's', 'm', 'l']), sml],
    tall: [choice('size="3"', ['s', 'm', 'l']), sml], many: [choice('multiple', ['s', 'm', 'l']), sml], off: [choice('', ['!s', 'm', '!l']), sml], empty: [choice('', []), sml],
    output: [(v) => `<output data-nw-value="v">${v === undefined ? '' : esc(v)}</output>`, words], meter: [(v) => `<meter max="10" data-nw-value="v"${v === undefined ? '' : ` value="${esc(v)}"`}></meter>`, [1, 5, 0]],
    data: [(v) => `<data data-nw-value="v"${v === undefined ? '' : ` value="${esc(v)}"`}>d</data>`, words], push: [(v) => `<button data-nw-value="v"${v === undefined ? '' : ` value="${esc(v)}"`}>b</button>`, words],
    set: [() => '<x-set data-nw-value="v"></x-set>', words], own: [() => '<x-own data-nw-value="v"></x-own>', words],
  };
  const SHELLS = [['ul', 'li', ''], ['ol', 'li', ''], ['div', 'article', ''], ['tbody', 'tr', 'td'], ['section', 'fieldset', '']];
  const nap = () => new Promise((done) => setTimeout(done));
  const warn = console.warn, bad = [];
  let warned = 0; console.warn = () => { warned++; };

  for (let seed = first; seed < first + count; seed++) {
    let a = seed * 2654435761 >>> 0;
    const rnd = () => { a = a + 0x6D2B79F5 | 0; let t = Math.imul(a ^ a >>> 15, 1 | a); t = t + Math.imul(t ^ t >>> 7, 61 | t) ^ t; return ((t ^ t >>> 14) >>> 0) / 4294967296; };
    const upTo = (n) => Math.floor(rnd() * n), of = (list) => list[upTo(list.length)], maybe = (p) => rnd() < p, mix = (list) => list.map((v) => [rnd(), v]).sort((x, y) => x[0] - y[0]).map(([, v]) => v);
    const name = Object.keys(KINDS)[seed % Object.keys(KINDS).length], [write, values] = KINDS[name], [shell, tag, cell] = of(SHELLS), log = [];
    const row = (id, v, d = {}) => `<${tag}${id === undefined ? '' : ` data-nw-key="${id}"`}>${cell && `<${cell}>`}<b data-nw-text="t">${esc(d.t ?? '')}</b>${write(v)}<button data-nw-pressed="p"${d.p === undefined ? '' : ` aria-pressed="${d.p}"`}>p</button>${cell && `</${cell}>`}</${tag}>`;
    const datum = (id) => ({ id: maybe(.5) ? id : String(id), t: of(words), v: of(values), p: of([true, false, null]) });
    const parse = (html) => { const t = document.createElement('template'); t.innerHTML = html; return t.content; };
    const parts = (el) => ({ t: el.querySelector('[data-nw-text]'), v: el.querySelector('[data-nw-value]'), p: el.querySelector('[data-nw-pressed]') });
    // What a control built new shows for a value: the answer every row is held to.
    const shows = (d) => { const el = document.body.appendChild(document.importNode(parse(row()), true).firstElementChild), { v } = parts(el), text = String(d.v ?? ''); v.value = text; const seen = [v.value, v.localName.includes('-') ? v.textContent : '']; el.remove(); return JSON.stringify(seen); };
    const now = (el) => { const { v } = parts(el); return JSON.stringify([v.value, v.localName.includes('-') ? v.textContent : '']); };
    const fail = (what) => { throw Error(`${what} | ${name} in ${shell}: ${log.join('; ')}`); };
    try {
      const ids = mix([1, 2, 3, 4, 5, 6]), data = ids.slice(0, upTo(5)).map(datum), served = [];
      for (const id of mix([...data.map((d) => d.id), ...(maybe(.4) ? [ids[5]] : []), ...(maybe(.2) && data.length ? [data[0].id] : [])])) if (maybe(.8)) { const v = maybe(.3) ? undefined : of(values); served.push([id, row(id, v, datum(id)), maybe(.1)]); }
      const odd = `<${tag} data-nw-key="{}">${cell && `<${cell}>`}odd${cell && `</${cell}>`}</${tag}>`, twoLists = maybe(.25);
      const html = `<${tag} data-stays>${cell && `<${cell}>`}head</${tag}>` + served.map(([id, own, other]) => other ? odd.replace('{}', id) : own).join('') + `<template data-nw-each="rows">${row()}</template>` + (twoLists ? `${row(1, undefined)}<template data-nw-each="more">${row()}</template>` : '') + `<${tag} data-stays>${cell && `<${cell}>`}foot</${tag}>`;
      const where = of(['page', 'page', 'page', 'shadow', 'off', 'off shadow', 'frame']);
      log.push(where, served.map(([, own, other]) => other ? 'odd' : own).join(''));
      const frame = where === 'frame' ? document.body.appendChild(document.createElement('iframe')) : null, doc = frame ? frame.contentDocument : document; if (frame) define(frame.contentWindow);
      const box = doc.createElement(shell), outer = shell === 'tbody' ? doc.createElement('table') : box; if (outer !== box) outer.append(box);
      const host = doc.createElement('div'), inside = where.includes('shadow') ? host.attachShadow({ mode: 'open' }) : host; inside.append(outer);
      const content = parse(html); box.append(maybe(.5) || frame ? doc.importNode(content, true) : content); if (!where.includes('off')) doc.body.append(host);
      const root = of([box, inside === host ? host : inside]), active = () => box.getRootNode().activeElement;
      // The first served row of each ID, of the right shape and on the list, is taken over. The rest goes.
      const own = [...box.children].filter((el) => el.hasAttribute('data-nw-key') && el.compareDocumentPosition(box.querySelector('template')) & 4), took = new Map(), held = new Map();
      for (const el of own) { const id = el.dataset.nwKey; if (parts(el).v && !took.has(id) && data.some((d) => String(d.id) === id)) took.set(id, el); }
      const gone = own.filter((el) => ![...took.values()].includes(el));
      const type = (el) => { const { v } = parts(el), before = v.value; if (v.localName.includes('-') || ['hidden', 'checkbox', 'radio', 'submit'].includes(v.type) || !['input', 'select', 'textarea'].includes(v.localName)) return false; v.value = String(of(values) ?? ''); return v.value !== before && (log.push('types ' + v.value + ' in ' + el.dataset.nwKey), true); };
      for (const [id, el] of took) { if (maybe(.3) && type(el)) held.set(id, now(el)); if (maybe(.1) && !where.includes('off')) { parts(el).v.focus(); } }
      const inUse = (rows) => { for (const [id, el] of rows) if (active() && parts(el).v === active()) held.set(id, now(el)); };
      inUse(took);

      let list = signal(data), current = data, stop, mounts = new Map(), left = new Set(), rows = new Map(took);
      const start = () => { stop = hydrate(root, { lists: { rows: list, more: signal([{ id: 1, t: 'x', v: of(values), p: true }]) }, mount: (el, item, end, which) => { if (which !== 'rows') return; const id = String(item.get().id); mounts.set(el, (mounts.get(el) || 0) + 1); left.delete(el); end.addEventListener('abort', () => left.add(el)); if (item.get().id === undefined) fail('no data in mount ' + id); } }); };
      const look = (when) => {
        const shown = [...box.children].filter((el) => el.localName !== 'template' && !el.hasAttribute('data-stays') && el.compareDocumentPosition(box.querySelector('template')) & 4);
        if (shown.map((el) => el.dataset.nwKey).join() !== current.map((d) => d.id).join()) fail(`${when}: order ${shown.map((el) => el.dataset.nwKey)} for ${current.map((d) => d.id)}`);
        for (const [i, d] of current.entries()) {
          const id = String(d.id), el = shown[i], { t, p } = parts(el);
          if (rows.has(id) && rows.get(id) !== el) fail(`${when}: row ${id} is another element`);
          rows.set(id, el);
          if (t.textContent !== String(d.t ?? '')) fail(`${when}: text of ${id} is ${t.textContent}`);
          if (p.getAttribute('aria-pressed') !== String(!!d.p)) fail(`${when}: pressed of ${id}`);
          const want = held.get(id) ?? shows(d); if (now(el) !== want) fail(`${when}: value of ${id} is ${now(el)}, not ${want}${held.has(id) ? ', typed' : ''}`);
          if (parts(el).v.localName.includes('-') && Object.hasOwn(parts(el).v, 'value')) fail(`${when}: a hidden setter`);
          if (mounts.get(el) !== 1 || left.has(el)) fail(`${when}: ${id} mounted ${mounts.get(el)} times, gone ${left.has(el)}`);
        }
        for (const [id, el] of rows) if (!current.some((d) => String(d.id) === id)) { if (el.isConnected || !left.has(el)) fail(`${when}: ${id} should be gone`); rows.delete(id); held.delete(id); }
        if ([...box.children].filter((el) => el.hasAttribute('data-stays')).length !== 2 || !box.firstElementChild.hasAttribute('data-stays') || !box.lastElementChild.hasAttribute('data-stays')) fail(`${when}: head or foot moved`);
      };
      warned = 0; log.push('starts with ' + JSON.stringify(data)); start(); look('at the start');
      if (gone.some((el) => el.parentNode)) fail('a row that does not fit is left'); if (!!gone.length !== !!warned) fail(`warned ${warned} for ${gone.length}`);
      for (let step = 0, steps = 2 + upTo(6); step < steps; step++) {
        const what = of(['set', 'set', 'set', 'same', 'type', 'focus', 'again', 'move']), any = current.length && of(current), el = any && rows.get(String(any.id)), focused = active();
        if (what === 'type' && el) { if (type(el)) held.set(String(any.id), now(el)); }
        else if (what === 'focus' && el && !where.includes('off')) { parts(el).v.focus(); log.push('focus ' + any.id); }
        else if (what === 'move') { if (where.startsWith('off')) { document.body.append(host); log.push('goes on the page'); } }
        else if (what === 'again') { log.push('stops and starts'); stop(); for (const el of rows.values()) if (!left.has(el) || !el.parentNode) fail('stopped, a row still runs or left'); mounts = new Map(); inUse(rows); start(); }
        else {
          const next = what === 'same' ? current.map((d) => ({ ...d })) : mix([...current.filter(() => maybe(.8)).map((d) => maybe(.5) ? { ...d, ...of([{ v: of(values) }, { t: of(words) }, { p: maybe(.5) }]) } : maybe(.5) ? d : { ...d }), ...ids.filter((id) => !current.some((d) => String(d.id) === String(id)) && maybe(.3)).map(datum)]);
          for (const d of next) { const old = current.find((o) => String(o.id) === String(d.id)); if (old && !Object.is(old.v, d.v)) held.delete(String(d.id)); }
          const stays = focused && next.some((d) => rows.get(String(d.id))?.contains(focused)); current = next; log.push('set ' + JSON.stringify(next)); list.set(next); if (stays && active() !== focused) fail('the focus went');
        }
        look(`step ${step} ${what}`);
      }
      stop(); host.remove(); frame?.remove();
    } catch (error) { bad.push(`seed ${seed}: ${error.message}`); }
    if (seed % 100 === 0) await nap();
  }
  console.warn = warn;
  return bad;
}"""

with sync_playwright() as p:
    failed = 0
    for kind in [p.chromium, p.webkit, p.firefox]:
        browser = kind.launch()
        for fallback in [False, True]:
            page = browser.new_page()
            errors = []
            page.on('pageerror', lambda e: errors.append(str(e)))
            page.route('**/*', lambda r: r.fulfill(body=source, content_type='text/javascript') if r.request.url.endswith('.js') else r.fulfill(body='<!doctype html><body>', content_type='text/html'))
            page.goto('http://localhost/')
            bad = page.evaluate(test, [fallback, first, count]) + errors
            failed += len(bad)
            print(kind.name, browser.version, 'without moveBefore' if fallback else 'as it comes', f'{count} pages, {len(bad)} bad', flush=True)
            for line in bad[:6]:
                print('  ' + line[:1200])
            page.close()
        browser.close()
sys.exit(1 if failed else 0)
