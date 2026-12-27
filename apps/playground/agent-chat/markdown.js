// Markdown as the chat feed draws it: CommonMark's blocks and inlines with GitHub's tables, task lists, struck text and
// bare links, as HTML for a .prose box. An answer is drawn again with each piece that streams in, so every prefix of a
// text must draw: an open code block runs to the end, and an open mark stays as typed. What a model writes is never
// trusted: HTML in it is text, a link goes to the web or an address or is text, and an image is a link, so drawing an
// answer fetches nothing.
// Departures from CommonMark, for a chat: each line break shows, a list nested by two spaces nests under a number too,
// a table may follow its lead line, the entities are the common ones (ENTITY), and there are no reference links or raw HTML (but <br>).
export const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

// Headings step down from a little over the text's size: a feed isn't a page.
const HEADINGS = ["text-xl font-bold", "text-lg font-bold", "text-base font-bold", "text-base font-semibold", "text-sm font-semibold", "text-sm font-semibold fg-neutral-11"];
const COPY = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer";
const DEPTH = 12;  // quotes, lists and labels nested deeper are text

// ---- Inlines ------------------------------------------------------------------------------------------------------

const ENTITY = /&amp;(amp|lt|gt|quot|apos|nbsp|copy|reg|trade|times|middot|bull|hellip|ndash|mdash|larr|rarr|#\d{1,6}|#x[\da-f]{1,5});/gi;
const words = (s) => s.split("\n").map((l, k, all) => esc(k < all.length - 1 ? l.trimEnd() : l).replace(ENTITY, "&$1;")).join("<br>");
const PUNCT = /[\p{P}\p{S}]/u;
const webLink = (url) => /^(https?:\/\/|mailto:)[^\s\p{Cc}]+$/iu.test(url);
const anchor = (url, html) => `<a href="${esc(url)}" target="_blank" rel="noopener noreferrer">${html}</a>`;

// The end of the code span that opens at i, or -1: a run of as many backticks.
const spanEnd = (s, i, n) => {
  for (let at = s.indexOf("`", i + n); at > -1; ) {
    let end = at;
    while (s[end] === "`") end++;
    if (end - at === n) return at;
    at = s.indexOf("`", end);
  }
  return -1;
};
const run = (s, i) => { let n = 1; while (s[i + n] === s[i]) n++; return n; };

// Where each bracket that opens closes, escapes and code aside.
function brackets(s) {
  const open = [], ends = new Map();
  for (let i = 0; i < s.length; i++) {
    if (s[i] === "\\") i++;
    else if (s[i] === "`") { const n = run(s, i), end = spanEnd(s, i, n); i = (end < 0 ? i : end) + n - 1; }
    else if (s[i] === "[") open.push(i);
    else if (s[i] === "]" && open.length) ends.set(open.pop(), i);
  }
  return ends;
}
// [label](address "title") whose brackets are at i and at: { label, url, end }, or null. Each part is read once, since a
// pattern over all of it tries every split of a long run of spaces.
function linkAt(s, i, at) {
  if (at === undefined || s[at + 1] !== "(") return null;
  let p = at + 2;
  const gap = () => { const from = p; while (p < s.length && /\s/.test(s[p])) p++; return p > from; };
  const read = (re) => { re.lastIndex = p; const m = re.exec(s); if (m) p = re.lastIndex; return m; };
  gap();
  const dest = read(/<([^<>\n]*)>|((?:\\.|[^\s()\\]|\((?:\\.|[^\s()\\])*\))*)/y);
  if (gap()) { read(/"[^"]*"|'[^']*'|\([^()]*\)/y); gap(); }
  return s[p] === ")" ? { label: s.slice(i + 1, at), url: (dest[1] ?? dest[2]).replace(/\\([!-/:-@[-`{-~])/g, "$1"), end: p + 1 } : null;
}

function inline(s, linked = 0) {
  const out = [];  // strings of HTML, and runs of * _ ~~ that may mark: { ch, n, size, open, close, before, after }
  const ends = s.includes("](") ? brackets(s) : new Map();
  let text = "";
  const flush = () => { if (text) out.push(words(text)); text = ""; };
  const add = (html) => { flush(); out.push(html); };
  for (let i = 0; i < s.length; ) {
    const c = s[i];
    if (c === "\\" && /[!-/:-@[-`{-~]/.test(s[i + 1] || "")) { add(esc(s[i + 1])); i += 2; continue; }
    if (c === "\\" && s[i + 1] === "\n") { i++; continue; }
    if (c === "`") {
      const n = run(s, i), end = spanEnd(s, i, n);
      if (end < 0) { text += s.slice(i, i + n); i += n; continue; }
      let code = s.slice(i + n, end).replace(/\n/g, " ");
      if (/^ .* $/.test(code) && code.trim()) code = code.slice(1, -1);
      add(`<code>${esc(code)}</code>`);
      i = end + n;
      continue;
    }
    const image = c === "!" && s[i + 1] === "[";
    if (image || c === "[") {
      const open = i + (image ? 1 : 0), l = linkAt(s, open, ends.get(open));
      if (l) {
        const label = image ? esc(l.label || (linked ? "image" : l.url)) : linked < DEPTH ? inline(l.label, linked + 1) : esc(l.label);
        add(linked ? label : webLink(l.url) ? anchor(l.url, label || esc(l.url)) : `${label}${l.url ? ` (${esc(l.url)})` : ""}`);
        i = l.end;
        continue;
      }
    }
    if (c === "<") {
      const m = /^<(?:(br)\s*\/?|(https?:\/\/[^\s<>]+|mailto:[^\s<>]+)|([\w.+-]+@[\w-]+(?:\.[\w-]+)+))>/i.exec(s.slice(i, i + 2100));
      if (m) { add(m[1] ? "<br>" : linked ? esc(m[2] || m[3]) : anchor(m[2] || `mailto:${m[3]}`, esc(m[2] || m[3]))); i += m[0].length; continue; }
    }
    if (!linked && (c === "h" || c === "H") && !/[\p{L}\p{N}]/u.test(s[i - 1] || "")) {
      const m = /^https?:\/\/[^\s<`]+/i.exec(s.slice(i, i + 2100));
      if (m) {
        let end = m[0].length, extra = m[0].split(")").length - m[0].split("(").length;
        for (; end; end--) {
          const last = m[0][end - 1];
          if (last === ")" && extra > 0) extra--;
          else if (!/[?!.,:;*_~'"|\]]/.test(last)) break;
        }
        const url = m[0].slice(0, end);
        if (/^https?:\/\/./i.test(url)) { add(anchor(url, esc(url))); i += url.length; continue; }
      }
    }
    if (c === "*" || c === "_" || c === "~") {
      const n = run(s, i);
      // What a run may do depends on its neighbours: it opens before a word and closes after one.
      const prev = i ? String.fromCodePoint(s.codePointAt(i - 1)) : " ", next = s[i + n] === undefined ? " " : String.fromCodePoint(s.codePointAt(i + n));
      const gap = (x) => /\s/.test(x), left = !gap(next) && (!PUNCT.test(next) || gap(prev) || PUNCT.test(prev)), right = !gap(prev) && (!PUNCT.test(prev) || gap(next) || PUNCT.test(next));
      if (c === "~" && n !== 2) { text += s.slice(i, i + n); i += n; continue; }
      flush();
      out.push({ ch: c, n, size: n, open: c === "_" ? left && (!right || PUNCT.test(prev)) : left, close: c === "_" ? right && (!left || PUNCT.test(next)) : right, before: "", after: "" });
      i += n;
      continue;
    }
    text += c;
    i++;
  }
  flush();
  // Pair each closing run with the nearest opening one of its kind; the runs left between them are text.
  const opens = [];
  for (const d of out) {
    if (typeof d === "string") continue;
    while (d.close && d.n) {
      let k = opens.length - 1;
      while (k >= 0 && !(opens[k].ch === d.ch && !((opens[k].close || d.open) && (opens[k].size + d.size) % 3 === 0 && (opens[k].size % 3 || d.size % 3)))) k--;
      if (k < 0) break;
      const o = opens[k], two = o.n > 1 && d.n > 1, tag = d.ch === "~" ? "del" : two ? "strong" : "em";
      opens.length = k + 1;
      o.after = `<${tag}>${o.after}`;
      d.before += `</${tag}>`;
      o.n -= two ? 2 : 1;
      d.n -= two ? 2 : 1;
      if (!o.n) opens.pop();
    }
    if (d.open && d.n) opens.push(d);
  }
  return out.map((d) => (typeof d === "string" ? d : d.before + d.ch.repeat(d.n) + d.after)).join("");
}

// ---- Blocks -------------------------------------------------------------------------------------------------------

// A tab reaches the next fourth column, and code keeps it. So each is drawn out before the blocks are read, as one FROM
// and a MORE for each further column (noncharacters no text holds), and a line can be cut at any column: spaces() is
// the line as the blocks read it, and code() has the tabs back, with what is left of a cut one as spaces.
const FROM = "\uFDD0", MORE = "\uFDD1";
const columns = (l) => { let grown = 0; return l.replace(/\t/g, (_, at) => { const n = 4 - ((at + grown) % 4); grown += n - 1; return FROM + MORE.repeat(n - 1); }); };
const spaces = (l) => l.replace(/[\uFDD0\uFDD1]/g, " ");
const code = (l) => l.replace(/\uFDD0\uFDD1*/g, "\t").replace(/\uFDD1/g, " ");
const indent = (l) => /^ */.exec(l)[0].length;
const dedent = (l, n) => l.slice(Math.min(n, indent(spaces(l))));
const FENCE = /^ {0,3}(`{3,}(?=[^`]*$)|~{3,})\s*([^\s`]*)/;
// A heading's level and words, without the hashes that may close it, or null.
const heading = (l) => {
  const m = /^ {0,3}(#{1,6})(?: (.*))?$/.exec(l);
  if (!m) return null;
  const text = (m[2] || "").trim();
  let end = text.length;
  while (text[end - 1] === "#") end--;
  return [m[1].length, end === 0 || text[end - 1] === " " ? text.slice(0, end).trim() : text];
};
const RULE = /^ {0,3}([-*_])(?:\s*\1){2,}\s*$/;
const QUOTE = /^ {0,3}> ?/;
const ITEM = /^( *)([-*+]|\d{1,9}[.)])(?:( +)(.*)|)$/;

// A table row's cells. \| is a bar in a cell, code or not.
const cells = (line) => line.trim().replace(/^\|/, "").replace(/(^|[^\\])\|$/, "$1").split(/(?<!\\)\|/).map((c) => c.trim().replace(/\\\|/g, "|"));
const tableAt = (lines, i) => indent(lines[i]) < 4 && lines[i].includes("|") && lines[i + 1]?.includes("-") && (lines[i + 1].includes("|") || lines[i + 1].includes(":")) && cells(lines[i + 1]).every((c) => /^:?-+:?$/.test(c)) && cells(lines[i]).length === cells(lines[i + 1]).length;
// Whether a line ends the paragraph above it. A number other than 1 doesn't ("born in\n1986. …"), nor does an empty item.
const starts = (lines, i) => {
  const l = lines[i], item = ITEM.exec(l);
  return FENCE.test(l) || heading(l)?.[1] || RULE.test(l) || QUOTE.test(l) || (item?.[4] && (!/\d/.test(item[2]) || parseInt(item[2]) === 1)) || tableAt(lines, i);
};

const figure = (lang, code) => `<figure class="flex flex-col rounded-md bg-neutral-2 border border-transparent overflow-hidden"><figcaption class="flex items-center justify-between gap-4 ps-4 pe-3 py-1 border-b border-neutral-2"><span class="text-sm font-mono fg-neutral-11">${esc(lang || "code")}</span><button type="button" data-copy class="${COPY}" aria-label="Copy code"><i class="icon ph ph-copy"></i></button></figcaption><pre class="px-4 py-3 overflow-x-auto"><code class="text-sm font-mono">${esc(code)}</code></pre></figure>`;

// Prose styles stop inside a classed element, so a heading's words are a prose box of their own.
const title = (n, words) => `<h${n} class="${HEADINGS[n - 1]}"><span class="prose">${inline(words)}</span></h${n}>`;

// A row short of cells ends in one as wide as the rest, so a table is never much longer than its text.
function table(lines) {
  const ends = cells(lines[1]).map((c) => (/^:-+:$/.test(c) ? ' style="text-align:center"' : /-:$/.test(c) ? ' style="text-align:end"' : ""));
  const row = (tag, line) => { const c = cells(line).slice(0, ends.length), rest = ends.length - c.length; return `<tr>${c.map((x, k) => `<${tag}${ends[k]}>${inline(x)}</${tag}>`).join("")}${rest ? `<${tag}${rest > 1 ? ` colspan="${rest}"` : ""}></${tag}>` : ""}</tr>`; };
  return `<div><table><thead>${row("th", lines[0])}</thead>${lines.length > 2 ? `<tbody>${lines.slice(2).map((l) => row("td", l)).join("")}</tbody>` : ""}</table></div>`;
}

// The list that starts at line i: [html, the line after it]. source is the lines with their tabs, as in blocks.
function list(source, lines, i, depth) {
  const first = ITEM.exec(lines[i]), base = first[1].length, kind = first[2].at(-1), items = [];
  let loose = false;
  while (i < lines.length) {
    const m = ITEM.exec(lines[i]);
    if (!m || m[1].length >= base + 2 || m[2].at(-1) !== kind || RULE.test(lines[i])) break;
    const pad = m[3] && m[3].length <= 4 ? m[3].length : 1, inset = m[1].length + m[2].length + pad;
    const own = [source[i].slice(inset)];
    let fence = FENCE.exec(spaces(own[0]))?.[1];
    for (i++; i < lines.length; i++) {
      const l = lines[i], item = ITEM.exec(l);
      if (l.trim()) {
        // Its own by its indent, a nested item by two spaces, or the next line of its paragraph.
        const inside = indent(l) >= inset || (!fence && item && item[1].length >= m[1].length + 2);
        if (!inside && (fence || !spaces(own.at(-1)).trim() || item || starts(lines, i))) break;
      }
      const line = dedent(l, inset);
      if (fence) { if (new RegExp(`^ {0,3}\\${fence[0]}{${fence.length},}\\s*$`).test(line)) fence = null; } else fence = FENCE.exec(line)?.[1];
      own.push(dedent(source[i], inset));
    }
    const blank = own.length > 1 && !spaces(own.at(-1)).trim();
    while (own.length > 1 && !spaces(own.at(-1)).trim()) own.pop();
    const next = i < lines.length && ITEM.exec(lines[i]);
    if (blank && next && next[1].length < base + 2 && next[2].at(-1) === kind && !RULE.test(lines[i])) loose = true;
    items.push(own);
  }
  const html = items.map((own) => {
    const task = /^\[([ xX])\](?:\s+|$)/.exec(spaces(own[0]));
    if (task) own[0] = own[0].slice(task[0].length);
    // Its paragraphs are drawn bare, so its lines sit close, unless the list has gaps or the item holds more than one paragraph and lists.
    const parsed = blocks(own, depth + 1), bare = !loose && parsed.every((b) => b.p !== undefined || b.list) && parsed.filter((b) => b.p !== undefined).length < 2;
    const body = parsed.map((b, k) => (b.p !== undefined && (bare || (task && !k)) ? b.p : b.html)).join("");
    return task ? `<li style="list-style:none"><input type="checkbox" disabled${task[1] === " " ? "" : " checked"} aria-label="${task[1] === " " ? "To do" : "Done"}"> ${body}</li>` : `<li>${body}</li>`;
  }).join("");
  const from = parseInt(first[2]);
  return [kind === "." || kind === ")" ? `<ol${from === 1 ? "" : ` start="${from}"`}>${html}</ol>` : `<ul>${html}</ul>`, i];
}

// The blocks of some lines: { html }, with a paragraph's inside as p, since a tight list draws it bare, and a list marked.
// source is the lines with their tabs: what a code block or an inner block takes is cut from it.
function blocks(source, depth = 0) {
  const out = [], lines = source.map(spaces);
  const para = (ls) => { const p = inline(ls.map((l) => l.trimStart()).join("\n").trimEnd()); out.push({ html: `<p>${p}</p>`, p }); };
  if (depth > DEPTH) { if (lines.some((l) => l.trim())) para(lines); return out; }
  for (let i = 0; i < lines.length; ) {
    const l = lines[i];
    if (!l.trim()) { i++; continue; }
    const fence = FENCE.exec(l);
    if (fence) {
      const close = new RegExp(`^ {0,3}\\${fence[1][0]}{${fence[1].length},}\\s*$`), off = indent(l), own = [];
      for (i++; i < lines.length && !close.test(lines[i]); i++) own.push(code(dedent(source[i], off)));
      i++;
      out.push({ html: figure(fence[2], own.join("\n").replace(/\n+$/, "")) });
      continue;
    }
    const h = heading(l);
    if (h) {
      if (h[1]) out.push({ html: title(...h) });
      i++;
      continue;
    }
    if (RULE.test(l)) { out.push({ html: "<hr>" }); i++; continue; }
    if (QUOTE.test(l)) {
      const own = [];
      for (; i < lines.length && lines[i].trim(); i++) {
        const mark = QUOTE.exec(lines[i]);
        if (mark) own.push(source[i].slice(mark[0].length));
        else if (spaces(own.at(-1)).trim() && !starts(lines, i)) own.push(source[i]);
        else break;
      }
      out.push({ html: `<blockquote>${blocks(own, depth + 1).map((b) => b.html).join("")}</blockquote>` });
      continue;
    }
    if (ITEM.test(l)) { const [html, next] = list(source, lines, i, depth); out.push({ html, list: true }); i = next; continue; }
    if (tableAt(lines, i)) {
      const from = i;
      for (i += 2; i < lines.length && lines[i].includes("|") && !FENCE.test(lines[i]) && !QUOTE.test(lines[i]); ) i++;
      out.push({ html: table(lines.slice(from, i)) });
      continue;
    }
    if (indent(l) >= 4) {
      const own = [];
      for (; i < lines.length && (!lines[i].trim() || indent(lines[i]) >= 4); i++) own.push(code(source[i].slice(4)));
      out.push({ html: figure("", own.join("\n").trimEnd()) });
      continue;
    }
    const from = i;
    for (i++; i < lines.length && lines[i].trim() && !/^ {0,3}(=+|-{3,})\s*$/.test(lines[i]) && !starts(lines, i); ) i++;
    const under = /^ {0,3}(=+|-{3,})\s*$/.exec(lines[i] || "");
    if (under) { out.push({ html: title(under[1][0] === "=" ? 1 : 2, lines.slice(from, i).map((x) => x.trimStart()).join("\n").trimEnd()) }); i++; } else para(lines.slice(from, i));
  }
  return out;
}

export const markdown = (text) => blocks(String(text).replace(/[\uFDD0\uFDD1]/g, "").replace(/\r\n?/g, "\n").split("\n").map(columns)).map((b) => b.html).join("");
