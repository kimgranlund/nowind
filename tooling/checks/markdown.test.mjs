#!/usr/bin/env node
// The chat feed's Markdown (apps/playground/agent-chat/markdown.js), one named case each. Usage:
//   node tooling/checks/markdown.test.mjs   (tooling/checks/apps.mjs runs it)
import test from "node:test";
import assert from "node:assert/strict";
import { markdown } from "../../apps/playground/agent-chat/markdown.js";

const FIGURE = /<figure class="[^"]*"><figcaption.*?<span[^>]*>(.*?)<\/span>.*?<pre[^>]*><code[^>]*>([\s\S]*?)<\/code><\/pre><\/figure>/g;
// The markup without its link attributes and heading classes, a code block as [language|code].
const draw = (s) => markdown(s).replace(FIGURE, "[$1|$2]").replace(/ target="_blank" rel="noopener noreferrer"/g, "").replace(/<(h\d) class="[^"]*"><span class="prose">(.*?)<\/span>/g, "<$1>$2");
const CASES = {
  "headings, one to six": ["# A\n## B\n### C\n#### D\n##### E\n###### F ##", "<h1>A</h1><h2>B</h2><h3>C</h3><h4>D</h4><h5>E</h5><h6>F</h6>"],
  "headings by underline": ["A\n===\n\nB\n---", "<h1>A</h1><h2>B</h2>"],
  "a hash that heads nothing": ["#tag\n####### seven", "<p>#tag<br>####### seven</p>"],
  "bold and italic": ["**b** __b__ *i* _i_ ***x***", "<p><strong>b</strong> <strong>b</strong> <em>i</em> <em>i</em> <em><strong>x</strong></em></p>"],
  "marks inside marks": ["**a *b* c** and *a **b** c*", "<p><strong>a <em>b</em> c</strong> and <em>a <strong>b</strong> c</em></p>"],
  "struck text": ["~~s~~, ~5 and ~10", "<p><del>s</del>, ~5 and ~10</p>"],
  "marks that mark nothing": ["2 * 3 * 4, snake_case_name, **open", "<p>2 * 3 * 4, snake_case_name, **open</p>"],
  "escapes": ["\\*a\\* \\`b\\` c\\d", "<p>*a* `b` c\\d</p>"],
  "code": ["`a**b` `c**d` ``x`y`` ` open", "<p><code>a**b</code> <code>c**d</code> <code>x`y</code> ` open</p>"],
  "a line break": ["a\nb<br>c  \nd", "<p>a<br>b<br>c<br>d</p>"],
  "entities": ["a &lt;b&gt; &nope; `&lt;`", "<p>a &lt;b&gt; &amp;nope; <code>&amp;lt;</code></p>"],
  "a link": ['[**N**](https://x.dev/a_b_(c) "t") [m](mailto:a@x.dev)', '<p><a href="https://x.dev/a_b_(c)"><strong>N</strong></a> <a href="mailto:a@x.dev">m</a></p>'],
  "bare links": ["see https://x.dev/a_b_c. (https://x.dev/) <https://y.dev> **https://z.dev**", '<p>see <a href="https://x.dev/a_b_c">https://x.dev/a_b_c</a>. (<a href="https://x.dev/">https://x.dev/</a>) <a href="https://y.dev">https://y.dev</a> <strong><a href="https://z.dev">https://z.dev</a></strong></p>'],
  "a link elsewhere is text": ["[x](javascript:alert(1)) [r](README.md) [d](data:text/html,x)", "<p>x (javascript:alert(1)) r (README.md) d (data:text/html,x)</p>"],
  "an image is a link": ["![alt](https://x.dev/a.png) [![b](https://x.dev/b.png)](https://y.dev)", '<p><a href="https://x.dev/a.png">alt</a> <a href="https://y.dev">b</a></p>'],
  "HTML is text": ['<b onclick="x">a</b> <script>', "<p>&lt;b onclick=&quot;x&quot;&gt;a&lt;/b&gt; &lt;script&gt;</p>"],
  "an address can't leave its attribute": ['[a](https://x.dev/"onclick=x) https://x.dev/"b', '<p><a href="https://x.dev/&quot;onclick=x">a</a> <a href="https://x.dev/&quot;b">https://x.dev/&quot;b</a></p>'],
  "a quote": ["> a\n> b\nc\n>\n> - d\n\ne", "<blockquote><p>a<br>b<br>c</p><ul><li>d</li></ul></blockquote><p>e</p>"],
  "a quote in a quote": ["> a\n>> b", "<blockquote><p>a</p><blockquote><p>b</p></blockquote></blockquote>"],
  "a rule": ["a\n\n---\n\n* * *", "<p>a</p><hr><hr>"],
  "lists under a lead line": ["Do:\n- a\n+ b\n\n1. c\n2) d", "<p>Do:</p><ul><li>a</li></ul><ul><li>b</li></ul><ol><li>c</li></ol><ol start=\"2\"><li>d</li></ol>"],
  "a number that starts no list": ["born in\n1986. Then", "<p>born in<br>1986. Then</p>"],
  "nested lists": ["- a\n  - b\n    - c\n- d", "<ul><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ul>"],
  "a list nested by two spaces under a number": ["1. a\n  - b\n2. c", "<ol><li>a<ul><li>b</li></ul></li><li>c</li></ol>"],
  "a list nested by four spaces": ["1. a\n    - b\n        - c\n2. d", "<ol><li>a<ul><li>b<ul><li>c</li></ul></li></ul></li><li>d</li></ol>"],
  "a list with gaps": ["1. a\n\n2. b\n\n   more", "<ol><li><p>a</p></li><li><p>b</p><p>more</p></li></ol>"],
  "an item of two paragraphs": ["1. a\n2. b\n\n   c", "<ol><li>a</li><li><p>b</p><p>c</p></li></ol>"],
  "an item with words after its list": ["- a\n  - b\n\n  c", "<ul><li><p>a</p><ul><li>b</li></ul><p>c</p></li></ul>"],
  "a list from three": ["3. c\n4. d", '<ol start="3"><li>c</li><li>d</li></ol>'],
  "tasks": ["- [x] a\n- [ ] b", '<ul><li style="list-style:none"><input type="checkbox" disabled checked aria-label="Done"> a</li><li style="list-style:none"><input type="checkbox" disabled aria-label="To do"> b</li></ul>'],
  "a task with a list in it": ["- [ ] a\n  - b", '<ul><li style="list-style:none"><input type="checkbox" disabled aria-label="To do"> a<ul><li>b</li></ul></li></ul>'],
  "code in an item": ["1. a\n\n   ```js\n   x\n\n     y\n   ```\n2. b", "<ol><li><p>a</p>[js|x\n\n  y]</li><li>b</li></ol>"],
  "code by fence": ["```c++\n<a> **b**\n```\n~~~\n```\n~~~\nc", "[c++|&lt;a&gt; **b**]" + "[code|```]" + "<p>c</p>"],
  "tabs in code": ["```make\nall:\n\techo\n```\n1. a\n\n\t```\n\t\tb\n\t```\n\n> ```\n> \tc\n> ```", "[make|all:\n\techo]<ol><li><p>a</p>[code|\tb]</li></ol><blockquote>[code|\tc]</blockquote>"],
  "a tab after a mark": ["-\ta\n#\tb\n>\t**c** d\n\n> \te\n\n>\t- f\n>\t- g\n\n1. \th", "<ul><li>a</li></ul><h1>b</h1><blockquote><p><strong>c</strong> d</p></blockquote><blockquote><p>e</p></blockquote><blockquote><ul><li>f</li><li>g</li></ul></blockquote><ol><li>h</li></ol>"],
  "code by a tab": ["\ta\n\t\tb\n  \tc", "[code|a\n\tb\nc]"],
  "a tab in code a list and a fence cut": ["- a\n  ```md\n      ```\n  \tx\n  ```\n-\t\ty", "<ul><li><p>a</p>[md|    ```\n\tx]</li><li>[code|  y]</li></ul>"],
  "a table indented as code": ["    a | b\n    -|-", "[code|a | b\n-|-]"],
  "a row short of cells": ["a|b|c\n-|-|-\n|1", "<div><table><thead><tr><th>a</th><th>b</th><th>c</th></tr></thead><tbody><tr><td>1</td><td colspan=\"2\"></td></tr></tbody></table></div>"],
  "a link in brackets": ["(https://x.dev/a_(b)).", '<p>(<a href="https://x.dev/a_(b)">https://x.dev/a_(b)</a>).</p>'],
  "a longer fence": ["````md\n```js\nx\n```\n````", "[md|```js\nx\n```]"],
  "code by indent": ["a\n\n    b\n      c\n\nd", "<p>a</p>[code|b\n  c]<p>d</p>"],
  "a table": ["Lead:\n| A | B | C |\n|---|:-:|--:|\n| `a\\|b` | **2** |\n| 1<br>2 | 3 | 4 | 5 |\nafter", '<p>Lead:</p><div><table><thead><tr><th>A</th><th style="text-align:center">B</th><th style="text-align:end">C</th></tr></thead><tbody><tr><td><code>a|b</code></td><td style="text-align:center"><strong>2</strong></td><td></td></tr><tr><td>1<br>2</td><td style="text-align:center">3</td><td style="text-align:end">4</td></tr></tbody></table></div><p>after</p>'],
  "a table without outer bars": ["A | B\n--- | ---\n1 | 2", "<div><table><thead><tr><th>A</th><th>B</th></tr></thead><tbody><tr><td>1</td><td>2</td></tr></tbody></table></div>"],
  "bars that make no table": ["a | b\nc | d", "<p>a | b<br>c | d</p>"],
  "Windows line ends and tabs": ["- a\r\n\t- b\r\n", "<ul><li>a<ul><li>b</li></ul></li></ul>"],
  "nothing": ["\n \n", ""],
};
for (const [name, [text, html]] of Object.entries(CASES)) test(name, () => assert.equal(draw(text), html));

test("headings step from a quarter over the text to an eighth under it", () => assert.deepEqual([1, 2, 3, 4, 5, 6].map((n) => markdown(`${"#".repeat(n)} x`).match(/text-(\w+)/)[1]), ["xl", "lg", "base", "base", "sm", "sm"]));

// Every tag closes in order, whatever the text.
const balanced = (html) => {
  const open = [];
  for (const [, end, tag] of html.matchAll(/<(\/?)([a-z][a-z0-9]*)(?:\s(?:[^>"]|"[^"]*")*)?>/g)) {
    if (["br", "hr", "input"].includes(tag)) continue;
    if (!end) open.push(tag); else if (open.pop() !== tag) return false;
  }
  return !open.length;
};
test("each prefix of a streamed answer draws, with every tag closed", () => {
  const all = Object.values(CASES).map(([t]) => t).join("\n\n");
  for (let i = 0; i <= all.length; i++) assert.ok(balanced(markdown(all.slice(0, i))), JSON.stringify(all.slice(Math.max(0, i - 40), i)));
});
test("text made of marks draws safely", () => {
  const bits = ["*", "**", "_", "~~", "`", "```\n", "[", "](", ")", "!", "<", ">", "|", "|-|-|\n", "- ", "1. ", "> ", "# ", "\n", "\n\n", "  ", "a", " b ", "\\", '"', "https://x.dev", "javascript:x", "&lt;"];
  let seed = 7;
  const pick = () => bits[(seed = (seed * 48271) % 2147483647) % bits.length];
  for (let n = 0; n < 4000; n++) {
    const text = Array.from({ length: 24 }, pick).join(""), html = markdown(text);
    assert.ok(balanced(html), JSON.stringify(text));
    for (const [, url] of html.matchAll(/<a href="([^"]*)"/g)) assert.match(url, /^(https?:\/\/|mailto:)/, JSON.stringify(text));
  }
});
test("text of tabs, spaces and marks keeps every word", () => {
  const bits = ["\t", "\t", " ", "  ", "    ", "- ", "-", "1. ", "1.", "> ", ">", "#", "# ", "```\n", "~~~\n", "\n", "\n", "\n\n", "w ", "w", "**w**"];
  let seed = 11;
  const pick = () => bits[(seed = (seed * 48271) % 2147483647) % bits.length], count = (s) => s.split("w").length;
  for (let n = 0; n < 20000; n++) {
    const text = Array.from({ length: 16 }, pick).join("");
    if (/(```|~~~)[^\n]*w/.test(text)) continue;  // a fence's line names its language alone
    const html = markdown(text).replace(/<[^>]*>/g, "");
    assert.equal(count(html), count(text), JSON.stringify(text));
    assert.doesNotMatch(html, /[\uFDD0\uFDD1]/, JSON.stringify(text));
  }
});
test("a wide table with short rows stays near its text's length", () => {
  const text = `${"a|".repeat(4000)}a\n${"-|".repeat(4000)}-\n${"|\n".repeat(8000)}`;
  assert.ok(markdown(text).length < text.length * 20);
});
test("long and deep text draws in time", () => {
  for (const t of ["> ", "- ", "1. ", "*a ", "a*b", "a**b*c", "*a _b ", "[", "[a", "[a](", "[a](<", "]", "`", "`a``b", "| a ", "https://x.dev/)", `https://x.dev/${")".repeat(2086)} `, "\t", "\t|", ">\t", "-\t", "\\", "<", "<a@", "&", "# ", ":-|", "a\n", "- a\n", "a|b\n-|-\n"].map((x) => x.repeat(65536 / x.length)).concat(["", "# a", "[a](", "[a](b", ":-|-", "a", "- a", "#"].map((x) => x + " ".repeat(65536) + "b"), "#".repeat(65536), "[".repeat(20000) + "a" + "](x)".repeat(20000))) {
    const from = performance.now();
    assert.ok(balanced(markdown(t)));
    assert.ok(performance.now() - from < 1000, `${JSON.stringify(t.slice(0, 12))}… took ${Math.round(performance.now() - from)} ms`);
  }
});
