"""Component docs data for scripts/templates.py: one entry per component, each a single HTML snippet that is both
rendered live and shown as code, with when to use it and when not to. Utility classes only."""

import re
from html import escape

BTN = "inline-flex items-center justify-center h-8 px-4 rounded-sm"
BTN_PRIMARY = f"{BTN} state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"
TEXT_TRIGGER = "inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 disabled:fg-neutral-11 text-base cursor-pointer"
BTN_SECONDARY = f"{BTN} state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"
FIELD = "h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full"
BOX = "flex items-center gap-1 h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition"
BARE = "grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12"
KBD = "inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono"
NESTED_SELECT = "select-base w-fit shrink-0 h-6 ps-2.5 pe-0 rounded-xs border border-transparent bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 fg-neutral-12 text-base cursor-pointer"
NESTED_ICON = "inline-flex items-center justify-center size-6 p-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-accent-1-11 cursor-pointer"
CARD = "p-6 rounded-md bg-neutral-1 border border-neutral-6"
MENU_ITEM = "flex items-center h-8 px-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast"



CALENDAR_DAYS = """    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="1 March 2027"><span>1</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="2 March 2027"><span>2</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-accent-1-11 hover:fg-accent-1-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer font-semibold" aria-pressed="false" aria-current="date" aria-label="3 March 2027"><span>3</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="4 March 2027"><span>4</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="true" aria-label="5 March 2027"><span>5</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="6 March 2027"><span>6</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="7 March 2027"><span>7</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="8 March 2027"><span>8</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="9 March 2027"><span>9</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="10 March 2027"><span>10</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="11 March 2027"><span>11</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="12 March 2027"><span>12</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="13 March 2027"><span>13</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="14 March 2027"><span>14</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="15 March 2027"><span>15</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="16 March 2027"><span>16</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="17 March 2027"><span>17</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="18 March 2027"><span>18</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="19 March 2027"><span>19</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="20 March 2027"><span>20</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="21 March 2027"><span>21</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="22 March 2027"><span>22</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="23 March 2027"><span>23</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="24 March 2027"><span>24</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="25 March 2027"><span>25</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="26 March 2027"><span>26</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="27 March 2027"><span>27</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="28 March 2027"><span>28</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="29 March 2027"><span>29</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="30 March 2027"><span>30</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-12 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="31 March 2027"><span>31</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-8 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="1 April 2027"><span>1</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-8 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="2 April 2027"><span>2</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-8 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="3 April 2027"><span>3</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent pressed:bg-accent-1-9 fg-neutral-8 pressed:fg-accent-1-contrast text-base tabular-nums cursor-pointer hover:fg-accent-1-11" aria-pressed="false" aria-label="4 April 2027"><span>4</span></button>"""


GHOST_ICON = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11"


def response_actions(meta="Just now · 340 tokens", versions=True):
    v = f"""
    <div class="flex items-center gap-1" role="group" aria-label="Response versions">
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Previous version"><i class="icon icon-sm ph-bold ph-caret-left"></i></button>
      <span class="text-sm fg-neutral-11 tabular-nums whitespace-nowrap">2 / 3</span>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Next version"><i class="icon icon-sm ph-bold ph-caret-right"></i></button>
    </div>""" if versions else ""
    return f"""<div class="flex flex-wrap items-center gap-3" role="group" aria-label="Response actions">
  <div class="flex flex-wrap items-center gap-1" role="toolbar" aria-label="Response actions">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Copy"><i class="icon ph ph-copy"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11 pressed:bg-accent-1-9 pressed:fg-accent-1-contrast" aria-pressed="true" aria-label="Helpful"><i class="icon ph ph-thumbs-up"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11 pressed:bg-accent-1-9 pressed:fg-accent-1-contrast" aria-pressed="false" aria-label="Not helpful"><i class="icon ph ph-thumbs-down"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Retry"><i class="icon ph ph-arrow-clockwise"></i></button>{v}
  </div>
  <span class="text-sm fg-neutral-11">{meta}</span>
</div>"""


def trace_step(status, label, note="", detail="", open_=False, first=False, last=False, prev="done"):
    marks = {"done": ("bg-success-3 fg-success-11", "ph-check", ""),
             "running": ("bg-accent-1-3 fg-accent-1-11", "ph-circle-notch", " animate-spin"),
             "pending": ("bg-neutral-3 fg-neutral-11", "ph-dots-three", ""),
             "failed": ("bg-danger-3 fg-danger-11", "ph-x", "")}
    tone, icon, spin = marks[status]
    words = {"done": note, "running": "Running", "pending": "Waiting", "failed": "Failed"}
    ink = {"failed": "fg-danger-11"}.get(status, "fg-neutral-11")
    rule = lambda st: "border-s border-neutral-7" if st == "done" else "border-s border-dashed border-neutral-6"
    after = rule(status)
    seg = lambda on, cls: f'<span class="grow{" " + cls if on else ""}" aria-hidden="true"></span>'
    body = f"""
      <div class="flex items-center min-h-8 ps-1 pe-4 py-1 border border-transparent gap-1"><span class="icon" aria-hidden="true"></span><p class="text-base fg-neutral-11 whitespace-pre-line">{detail}</p></div>""" if detail else ""
    return f"""  <li class="relative">
    <div class="absolute top-0 bottom-0 start-0 min-w-8 flex flex-col items-center" aria-hidden="true"><span class="flex flex-col items-center h-8">{seg(not first, rule(prev))}<span class="size-6 p-0 shrink-0"></span>{seg(not last, after)}</span>{seg(not last, after)}</div>
    <details class="group"{" open" if open_ else ""}>
      <summary class="relative flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="{label}, {words[status] or "done"}"><span class="icon" aria-hidden="true"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full {tone}"><i class="icon icon-sm ph-bold {icon}{spin}"></i></span></span><span class="grow min-w-0">{label}</span><span class="text-sm {ink} tabular-nums whitespace-nowrap">{words[status]}</span><i class="icon icon-sm ph-bold ph-caret-right fg-neutral-11 transition group-open:rotate-90" aria-hidden="true"></i></summary>{body}
    </details>
  </li>"""


TRACE = "\n".join([
    '<div class="flex flex-col">',
    '<ol class="flex flex-col list-none p-0" role="list" aria-label="Agent trace">',
    trace_step("done", "Read configuration", "0.2 s", "Found nowind.config.json and three page templates.", first=True),
    trace_step("running", "Build assets", detail="Bundling 34 stylesheets into dist/nowind.min.css.", open_=True),
    trace_step("pending", "Review output", prev="running"),
    trace_step("failed", "Validate content", detail="One example is missing a label.", last=True, prev="pending"),
    "</ol>",
    "</div>",
])


def trace_rolled(summary, time, steps, open_=False):
    """A trace whose steps fold under one line: the summary, its done mark, the whole turn's time, and the steps behind it."""
    summary, time = escape(summary), escape(time)
    return "\n".join([
        '<div class="flex flex-col">',
        f'<details class="group"{" open" if open_ else ""}>',
        f'  <summary class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="{summary}, {time}"><span class="icon" aria-hidden="true"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-success-3 fg-success-11"><i class="icon icon-sm ph-bold ph-check"></i></span></span><span class="grow min-w-0 truncate">{summary}</span><span class="text-sm tabular-nums whitespace-nowrap fg-neutral-11">{time}</span><i class="icon icon-sm ph-bold ph-caret-right fg-neutral-11 transition group-open:rotate-90" aria-hidden="true"></i></summary>',
        '<ol class="flex flex-col list-none ps-0 pe-0 pb-0 pt-1" role="list" aria-label="Agent trace">',
        *steps,
        "</ol>",
        "</details>",
        "</div>",
    ])


TRACE_ROLLED = trace_rolled("Read 4 sources, wrote 64 words, drew settings-row", "8.7 s", [
    trace_step("done", "Read 4 context sources", "38 ms", "Class registry: 85,429 characters\nComponent registry: 84,401 characters", first=True),
    trace_step("done", "Wrote 64 words, then planned settings-row", "3.7 s", "Sonnet 5.5, thinking off\nRead 102,340 tokens of input, 98% from the cache\nStopped to draw a surface"),
    trace_step("done", "Drew settings-row", "12 ms", "3 components: Column, Text, CheckBox\nBinds /mentions\nPassed the catalog check", last=True),
])

COMPOSER_SCRIPT = """<script>
document.querySelectorAll("[data-composer]:not([data-composer-ready])").forEach((form) => {
  form.dataset.composerReady = "";
  const text = form.querySelector("textarea");
  const dictate = form.querySelector("[data-when=empty]");
  const send = form.querySelector("[data-when=text]");
  if (!text || !dictate || !send) return;
  const sync = () => { const empty = !text.value.trim(); dictate.hidden = !empty; send.hidden = empty; };
  text.addEventListener("input", sync);
  form.addEventListener("submit", (e) => { e.preventDefault(); text.value = ""; sync(); text.focus(); });
  text.addEventListener("keydown", (e) => { if (e.key === "Enter" && !e.shiftKey && text.value.trim()) { e.preventDefault(); form.requestSubmit(send); } });
  form.addEventListener("click", (e) => {
    const opt = e.target.closest('[role="option"]');
    if (!opt) return;
    for (const o of opt.parentElement.querySelectorAll('[role="option"]')) { o.setAttribute("aria-selected", o === opt); o.querySelector("[data-check]")?.classList.toggle("invisible", o !== opt); }
    form.querySelector("[data-chosen]").textContent = opt.dataset.value;
    opt.closest("[popover]").hidePopover();
  });
  sync();
});
</script>"""


def composer(running=False, chips=True, ident="doc-composer", value="", script=True, flush=False):
    chip = """
  <div class="flex flex-wrap items-center gap-1 ps-4 pe-4 pt-6 select-none" role="toolbar" aria-label="Message context"><span class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full bg-neutral-3 fg-neutral-12 text-sm font-medium shrink-0 whitespace-nowrap"><i class="icon icon-sm ph ph-file-text"></i><span>Release notes</span></span></div>""" if chips else ""
    round_ = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent cursor-pointer"
    empty = not value
    if running:
        end = f'<button class="{round_} bg-neutral-12 fg-neutral-1" type="button" aria-label="Stop"><i class="icon icon-lg ph-bold ph-stop"></i></button>'
    else:
        end = (f'<button class="{round_} bg-transparent fg-neutral-11 hover:fg-accent-1-11" type="button" aria-label="Dictate" data-when="empty"{"" if empty else " hidden"}><i class="icon icon-lg ph ph-microphone"></i></button>\n'
               f'    <button class="{round_} bg-accent-1-9 fg-accent-1-contrast" type="submit" aria-label="Send" data-when="text"{" hidden" if empty else ""}><i class="icon icon-lg ph-bold ph-arrow-up"></i></button>')
    off = " disabled" if running else ""
    tail = "\n" + COMPOSER_SCRIPT if script and not running else ""
    return f"""<form class="flex flex-col {"border-t" if flush else "border rounded-lg"} border-neutral-6 hover:border-neutral-7 focus-within:border-accent-1-8 bg-neutral-1 transition" role="group" aria-label="Message" data-composer>{chip}
  <textarea id="{ident}" rows="2" class="px-4 py-4 border-0 bg-transparent resize-none field-sizing-content outline-0 text-base w-full" aria-label="Message" placeholder="How can I help you today?"{off}>{value}</textarea>
  <div class="flex flex-wrap items-center gap-3 px-2 pb-2 select-none" role="toolbar" aria-label="Message actions">
    <button class="{round_} bg-transparent fg-neutral-11 hover:fg-accent-1-11" type="button" aria-label="Attach"><i class="icon icon-lg ph ph-plus"></i></button>
    <span class="grow"></span>
    <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 disabled:fg-neutral-11 text-base cursor-pointer" type="button" popovertarget="{ident}-models" aria-haspopup="listbox"{off}><span class="font-medium" data-chosen>Balanced model</span></button>
    <div id="{ident}-models" popover class="anchor-bottom-end w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
      <span class="block ps-4 pe-4 pt-3 pb-1 text-sm fg-neutral-11" id="{ident}-models-head">Model</span>
      <div class="flex flex-col gap-inset" role="listbox" aria-labelledby="{ident}-models-head">
        <button class="flex items-center justify-between gap-1 h-8 ps-4 pe-1 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base text-start cursor-pointer hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast" type="button" role="option" data-value="Balanced model" aria-selected="true"><span>Balanced model</span><i class="icon ph ph-check" data-check aria-hidden="true"></i></button>
        <button class="flex items-center justify-between gap-1 h-8 ps-4 pe-1 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base text-start cursor-pointer hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast" type="button" role="option" data-value="Fast model" aria-selected="false"><span>Fast model</span><i class="icon ph ph-check invisible" data-check aria-hidden="true"></i></button>
      </div>
    </div>
    {end}
  </div>
</form>{tail}"""


OTP_CELL = "w-full min-w-0 h-auto min-h-0 aspect-square p-0 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-visible:border-accent-1-8 invalid:border-danger-7 bg-neutral-1 fg-neutral-12 text-center text-xl font-mono tabular-nums transition"
OTP_SCRIPT = """<script>
document.querySelectorAll("[data-otp]:not([data-otp-ready])").forEach((group) => {
  group.dataset.otpReady = "";
  const cells = [...group.querySelectorAll("input")];
  cells.forEach((cell, i) => {
    cell.addEventListener("input", () => {
      const digits = cell.value.replace(/\\D/g, "");
      if (digits.length > 1) {
        [...digits].slice(0, cells.length - i).forEach((d, j) => { cells[i + j].value = d; });
        cells[Math.min(i + digits.length, cells.length - 1)].focus();
        return;
      }
      cell.value = digits;
      if (digits && cells[i + 1]) cells[i + 1].focus();
    });
    cell.addEventListener("keydown", (e) => {
      if (e.key === "Backspace" && !cell.value && cells[i - 1]) cells[i - 1].focus();
      if (e.key === "ArrowLeft" && cells[i - 1]) cells[i - 1].focus();
      if (e.key === "ArrowRight" && cells[i + 1]) cells[i + 1].focus();
    });
  });
});
</script>"""


def otp(fid, label, value="", invalid=False, script=True):
    vals = (list(value) + [""] * 6)[:6]
    def cell(n):
        auto = ' autocomplete="one-time-code"' if n == 0 else ' autocomplete="off"'
        bad = ' aria-invalid="true"' if invalid else ""
        v = f' value="{vals[n]}"' if vals[n] else ""
        first = f' id="{fid}"' if n == 0 else ""
        return f'<input{first} class="w-full min-w-0 h-auto min-h-0 aspect-square p-0 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-visible:border-accent-1-8 invalid:border-danger-7 bg-neutral-1 fg-neutral-12 text-center text-xl font-mono tabular-nums transition" inputmode="numeric" pattern="[0-9]*"{auto}{bad}{v} aria-label="Digit {n + 1} of 6">'
    group = lambda a, b: f'<div class="grow grid grid-cols-3 gap-2">{"".join(cell(n) for n in range(a, b))}</div>'
    return f"""<div class="flex flex-col gap-2">
  <label for="{fid}" class="text-sm font-semibold">{label}</label>
  <div class="flex items-center gap-3" role="group" aria-label="{label}" data-otp>
    {group(0, 3)}
    <span class="text-sm fg-neutral-8" aria-hidden="true">–</span>
    {group(3, 6)}
  </div>
</div>""" + ("\n" + OTP_SCRIPT if script else "")


COMPONENTS = [
    {
        "slug": "button", "since": "0.6.0", "name": "Button", "icon": "ph-cursor-click", "group": "Actions",
        "summary": "Starts an action. One control height tall by default, with a small and a large size beside it. Plain numeric classes set the default: <code>h-8 px-4 rounded-sm</code>. A side with an icon pads less (<code>ps-1</code>) and the icon meets the label at the same step (<code>gap-1</code>).",
        "html": f"""<div class="flex flex-wrap items-center gap-4">
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Save changes</span></button>
  <button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1"><i class="icon ph ph-download-simple"></i><span>Export</span></button>
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Cancel</span></button>
  <button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer gap-1"><i class="icon ph ph-trash"></i><span>Delete</span></button>
</div>""",
        "examples": [
        ],
        "use": ["One primary button per view, for the action most people take.", "Wrap the label in a <code>&lt;span&gt;</code>, and put the icon in its own <code>&lt;i&gt;</code> beside it."],
        "avoid": ["A button for navigation; use a link styled the same way.", "Two primary buttons side by side; make the second secondary."],
    },
    {
        "slug": "icon-button", "since": "0.6.0", "name": "Icon button", "icon": "ph-plus-circle", "group": "Actions",
        "summary": "A button with only an icon. <code>size-8 p-0</code> makes it square and the same height as a text button; <code>control-square-sm</code> and <code>control-square-lg</code> are the small and large sizes (28 and 36px at a 16px base), and <code>size-6</code> is the small size for inside a toolbar or field.",
        "html": f"""<div class="flex items-center gap-4">
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Settings"><i class="icon ph ph-gear"></i></button>
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent bg-accent-1-9 fg-accent-1-contrast cursor-pointer" aria-label="Add"><i class="icon ph-bold ph-plus"></i></button>
</div>""",
        "examples": [
            {"id": "toolbar", "label": "In a toolbar",
             "summary": "The toolbar is built like the segmented control: <code>h-8 rounded-sm border-2 border-transparent</code>, a 2px inset, with <code>h-full rounded-inner</code> items (<code>aspect-square</code> for an icon) that touch, and a divider between groups. On its own, beside full-size buttons, it looks undersized and square.",
             "html": """<div class="inline-flex h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="toolbar" aria-label="Table tools">
  <button class="inline-flex items-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner state border-0 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><i class="icon icon-sm ph-bold ph-funnel"></i><span>Filter</span></button>
  <button class="inline-flex items-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner state border-0 bg-transparent fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><i class="icon icon-sm ph-bold ph-sort-ascending"></i><span>Sort</span></button>
  <span class="mx-1 my-2 border-s border-neutral-2" aria-hidden="true"></span>
  <button class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Close"><i class="icon icon-sm ph-bold ph-x"></i></button>
</div>"""},
        ],
        "use": ["Always give it an <code>aria-label</code>.", "<code>size-8</code> on its own; <code>size-6</code> with <code>icon icon-sm</code> inside a toolbar, field or segmented control."],
        "avoid": ["An icon whose meaning isn't obvious; add a text label instead."],
    },
    {
        "slug": "text-trigger", "since": "0.27.0", "name": "Text trigger", "icon": "ph-caret-circle-down", "group": "Actions",
        "summary": "A label that opens something, with no box. It has no fill, border or side padding, so its text lines up with the text above and below; <code>h-8</code> keeps the tap target, and the caret says it opens.",
        "html": f"""<div class="flex flex-col items-start">
  <div class="group inline-block">
    <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 disabled:fg-neutral-11 text-base cursor-pointer" type="button" popovertarget="doc-text-trigger" aria-haspopup="listbox"><span class="font-medium">Last edited</span><i class="icon icon-sm ph ph-caret-down transition group-open:rotate-180" aria-hidden="true"></i></button>
    <div id="doc-text-trigger" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
      <div class="flex flex-col gap-inset" role="listbox" aria-label="Sort by">
        <a href="#" class="flex items-center h-8 px-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast" role="option" aria-selected="true"><span class="grow">Last edited</span></a>
        <a href="#" class="flex items-center h-8 px-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast" role="option" aria-selected="false"><span class="grow">Name</span></a>
      </div>
    </div>
  </div>
  <p class="text-base fg-neutral-11">Twelve files, newest first.</p>
</div>""",
        "examples": [
            {"id": "parts", "label": "Icon, detail and disabled",
             "summary": "An icon may lead, and a lighter word may follow the label. Disabled, it keeps its place and doesn't answer hover.",
             "html": f"""<div class="flex flex-wrap items-center gap-8">
  <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 disabled:fg-neutral-11 text-base cursor-pointer" type="button" aria-haspopup="dialog"><i class="icon ph ph-funnel" aria-hidden="true"></i><span class="font-medium">Filters</span><i class="icon icon-sm ph ph-caret-down transition group-open:rotate-180" aria-hidden="true"></i></button>
  <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 disabled:fg-neutral-11 text-base cursor-pointer" type="button" aria-haspopup="listbox"><span class="font-medium">Balanced model</span><span>High</span><i class="icon icon-sm ph ph-caret-down transition group-open:rotate-180" aria-hidden="true"></i></button>
  <button class="inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 disabled:fg-neutral-11 text-base cursor-pointer" type="button" aria-haspopup="listbox" disabled><span class="font-medium">Balanced model</span><i class="icon icon-sm ph ph-caret-down transition group-open:rotate-180" aria-hidden="true"></i></button>
</div>"""},
        ],
        "use": ["A trigger that should start on the text's edge: a page's place in a bar, a sort under a heading, a model beside a key.", "Put it and its popover in one <code>group</code>, so the caret turns while it is open."],
        "avoid": ["An action such as Save; use a button, which has a box to press.", "Two side by side with little space; with no boxes, only the gap tells them apart."],
    },
    {
        "slug": "segmented", "since": "0.6.0", "name": "Segmented control", "icon": "ph-squares-four", "group": "Actions",
        "summary": "A set of mutually exclusive options. The pressed segment is styled by <code>aria-pressed</code>, not by a class.",
        "html": """<div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Range">
  <button aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Day</span></button>
  <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Week</span></button>
  <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Month</span></button>
</div>""",
        "examples": [
            {"id": "icons", "label": "Icons",
             "summary": "Icon segments are <code>h-full aspect-square p-0</code> squares in the same box, so they fill it edge to edge less the 2px inset.",
             "html": """<div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Alignment">
  <button class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast cursor-pointer" aria-label="Align start" aria-pressed="true"><i class="icon ph ph-text-align-left"></i></button>
  <button class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast cursor-pointer" aria-label="Align center" aria-pressed="false"><i class="icon ph ph-text-align-center"></i></button>
  <button class="inline-flex items-center justify-center h-full aspect-square p-0 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast cursor-pointer" aria-label="Align end" aria-pressed="false"><i class="icon ph ph-text-align-right"></i></button>
</div>"""},
        ],
        "use": ["Two to five short options that change a view in place.", "The box is <code>h-8 rounded-sm border-2 border-transparent</code>: the transparent border is its only padding (2px), and the segments are <code>h-full rounded-inner</code>, so their corners follow the box exactly.", "Segments touch; the pressed one lifts with <code>pressed:bg-white</code>."],
        "avoid": ["Options that navigate to another page; use tabs."],
    },
    {
        "slug": "badge", "since": "0.6.0", "name": "Badge", "icon": "ph-tag", "group": "Status",
        "summary": "A short label for a status or category, at the nested control size.",
        "html": """<div class="flex flex-wrap items-center gap-2">
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border bg-neutral-3 border-neutral-6 fg-neutral-11 text-sm font-medium shrink-0 whitespace-nowrap"><span>Draft</span></span>
  <span class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full border bg-success-3 border-success-6 fg-success-11 text-sm font-medium shrink-0 whitespace-nowrap"><i class="icon icon-sm ph-bold ph-check"></i><span>Paid</span></span>
  <span class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full border bg-warning-3 border-warning-6 fg-warning-11 text-sm font-medium shrink-0 whitespace-nowrap"><i class="icon icon-sm ph-bold ph-clock"></i><span>Pending</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-transparent bg-info-9 fg-info-contrast text-sm font-medium shrink-0 whitespace-nowrap"><span>New</span></span>
</div>""",
        "use": ["Pair a status color with its word, never color alone."],
        "avoid": ["A badge as a button; badges aren't interactive."],
    },
    {
        "slug": "alert", "since": "0.6.0", "name": "Alert", "icon": "ph-warning-circle", "group": "Status",
        "summary": "A message about the page or a task, tinted by its status. One line sits in the geometry of a field; a titled alert puts a large icon beside its title and the detail below.",
        "html": """<div class="flex flex-col gap-3 max-w-form">
  <div class="flex items-center gap-3 p-3 rounded-md border border-info-6 bg-info-3" role="status">
    <i class="icon icon-lg ph ph-info fg-info-11"></i>
    <span class="text-base fg-info-12">A new version is available.</span>
  </div>
  <div class="flex flex-col gap-1 p-3 rounded-md border border-warning-6 bg-warning-3" role="status">
    <div class="flex items-center gap-3">
      <i class="icon icon-lg ph ph-warning fg-warning-11"></i>
      <span class="text-lg font-semibold fg-warning-12">Your trial ends in 3 days</span>
    </div>
    <p class="text-base fg-warning-11">Add a payment method to keep your projects active.</p>
  </div>
</div>""",
        "examples": [
            {"id": "single-line", "label": "One line",
             "summary": "One sentence, no title: the alert takes a field's height and padding (py-3, ps-3 at the icon edge) and the titled alert's corner (rounded-md) and the base icon size, so it lines up with the controls around it.",
             "html": """<div class="flex items-center gap-3 p-3 rounded-md border border-success-6 bg-success-3 max-w-form" role="status">
  <i class="icon icon-lg ph ph-check-circle fg-success-11"></i>
  <span class="text-base fg-success-12">Payment received.</span>
</div>"""},
            {"id": "titled", "label": "Title, detail and actions",
             "summary": "A title, a line of detail and actions: icon-lg sits on the title row, centred on it, and the detail and actions run the full width below. <code>p-3</code> in <code>rounded-md</code>, the toast's padding, and its actions are full-size pills (<code>h-8 rounded-full</code>).",
             "html": """<div class="flex flex-col gap-1 p-3 rounded-md border border-danger-6 bg-danger-3 max-w-form" role="alert">
  <div class="flex items-center gap-3">
    <i class="icon icon-lg ph ph-warning-octagon fg-danger-11"></i>
    <span class="text-lg font-semibold fg-danger-12">Deployment failed</span>
  </div>
  <p class="text-base fg-danger-11">The build stopped at step 4 of 6.</p>
  <div class="flex gap-2 pt-2">
    <button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><span>View logs</span></button>
    <button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-danger-a3 fg-danger-11 hover:fg-danger-12 text-base font-medium cursor-pointer"><span>Dismiss</span></button>
  </div>
</div>"""},
        ],
        "use": ["One line for a single sentence; a title row with <code>icon-lg</code> when there is detail or an action.", "<code>role=\"status\"</code> for information, <code>role=\"alert\"</code> only for errors that need attention now."],
        "avoid": ["Stacking several alerts; merge them into one.", "A large icon on a one-line alert, or the base icon beside a title."],
    },
    {
        "slug": "toast", "since": "0.6.0", "name": "Toast", "icon": "ph-bell-ringing", "group": "Status",
        "summary": "A brief confirmation on the inverse colours. One line keeps its action inline; a toast with detail stacks title, detail and actions in one text column, with the icon and dismiss on the first line.",
        "html": """<div class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
  <i class="icon icon-lg ph ph-check-circle fg-success-9"></i>
  <span class="text-base fg-neutral-1">Changes saved</span>
  <button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Undo</span></button>
</div>""",
        "examples": [
            {"id": "stack", "label": "A stack",
             "summary": "Several toasts at once sit in one list at the end edge, newest at the bottom, a small gap apart (<code>gap-2</code>), each its own width. An error takes <code>role=\"alert\"</code>; the others stay <code>status</code>.",
             "html": """<ol role="list" aria-label="Notifications" class="flex flex-col items-end gap-2">
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="alert">
      <i class="icon icon-lg ph ph-x-circle fg-danger-9"></i>
      <span class="text-base fg-neutral-1">Upload failed</span>
      <button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Retry</span></button>
    </li>
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
      <i class="icon icon-lg ph ph-info fg-info-9"></i>
      <span class="text-base fg-neutral-1">Export started</span>
    </li>
    <li class="flex items-center gap-3 p-3 w-fit rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
      <i class="icon icon-lg ph ph-check-circle fg-success-9"></i>
      <span class="text-base fg-neutral-1">Changes saved</span>
      <button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Undo</span></button>
    </li>
</ol>"""},
            {"id": "detail", "label": "Title, detail and action",
             "summary": "Fixed slots: icon, a text column (title, detail, actions) and dismiss. <code>items-start</code> keeps the icon and dismiss on the title's line however the text wraps (the icon box and the title's line are both one slot tall). The toast pads <code>p-3</code> on every side and the dismiss nests its corner with <code>rounded-inner</code>.",
             "html": """<div class="flex flex-col gap-2 max-w-form">
  <div class="flex items-start gap-3 p-3 rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon icon-lg ph ph-check-circle fg-success-9"></i>
    <div class="grow min-w-0 flex flex-col gap-1">
      <span class="text-lg font-medium fg-neutral-1">Invite sent</span>
      <span class="text-sm fg-neutral-8">grace@example.com can now join the workspace.</span>
      <div class="flex gap-1 pt-1"><button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Undo</span></button></div>
    </div>
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-accent-1-11" aria-label="Dismiss"><i class="icon icon-sm ph-bold ph-x"></i></button>
  </div>
  <div class="flex items-start gap-3 p-3 rounded-md bg-neutral-12 fg-neutral-1 shadow-lg" role="status">
    <i class="icon icon-lg ph ph-x-circle fg-danger-9"></i>
    <div class="grow min-w-0 flex flex-col gap-1">
      <span class="text-lg font-medium fg-neutral-1">Upload failed</span>
      <span class="text-sm fg-neutral-8">report.pdf is over the 10 MB limit.</span>
      <div class="flex gap-1 pt-1"><button class="inline-flex items-center h-8 px-4 rounded-full state border border-transparent bg-neutral-1 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Retry</span></button></div>
    </div>
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-inner state border-0 bg-transparent fg-neutral-8 cursor-pointer hover:fg-accent-1-11" aria-label="Dismiss"><i class="icon icon-sm ph-bold ph-x"></i></button>
  </div>
</div>"""},
        ],
        "use": ["Confirm an action that already happened, with Undo when it can be reversed.", "One line when the message is a few words; title and detail when it needs a second sentence."],
        "avoid": ["Errors the person must fix; use an alert near the problem."],
    },
    {
        "slug": "text-field", "since": "0.6.0", "name": "Text field", "icon": "ph-textbox", "group": "Forms",
        "summary": "A labelled field built from slots: a leading icon that says what kind of value it takes, a prefix, the input, a suffix and a trailing action. The box is the control; the input inside is bare.",
        "html": f"""<div class="flex flex-col gap-6 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="doc-name" class="text-sm font-semibold">Full name</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-user-circle fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-name" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="name" placeholder="Ada Lovelace">
    </div>
    <span class="text-sm fg-neutral-11">Shown on your profile.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-email" class="text-sm font-semibold">Email</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-envelope-simple fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-email" type="email" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="email" value="ada@" aria-invalid="true" aria-describedby="doc-email-error">
      <i class="icon ph ph-warning-circle fg-danger-11" aria-hidden="true"></i>
    </div>
    <span id="doc-email-error" class="text-sm fg-danger-11">Enter a complete email address.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-photo" class="text-sm font-semibold">Photo</label>
    <input id="doc-photo" type="file" accept="image/*">
    <span class="text-sm fg-neutral-11">PNG or JPEG, up to 5 MB. The reset themes the button.</span>
  </div>
</div>""",
        "examples": [
            {"id": "slots", "label": "Slots",
             "summary": "Five slots, always in this order: leading icon, prefix, input, suffix, trailing. Any of them can be left out. An icon or a nested control at either end sits one margin from the edge, the same as in a button.",
             "html": f"""<div class="flex flex-col gap-6 max-w-form">
  <div class="flex flex-col gap-2">
    <label for="doc-user" class="text-sm font-semibold">Username <span class="fg-neutral-11">· leading icon</span></label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-at fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-user" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="username" spellcheck="false" placeholder="ada">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-site" class="text-sm font-semibold">Website <span class="fg-neutral-11">· prefix</span></label>
    <div class="flex items-center gap-1 h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <span class="fg-neutral-11 whitespace-nowrap" aria-hidden="true">https://</span>
      <input id="doc-site" type="text" inputmode="url" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="url" spellcheck="false" placeholder="yoursite.com">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-find" class="text-sm font-semibold">Search <span class="fg-neutral-11">· leading icon and trailing key</span></label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-magnifying-glass fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-find" type="search" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Search…">
      <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">⌘S</kbd>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-amount" class="text-sm font-semibold">Amount <span class="fg-neutral-11">· prefix and trailing select</span></label>
    <div class="flex items-center gap-1 h-8 ps-4 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <span class="fg-neutral-11" aria-hidden="true">$</span>
      <input id="doc-amount" type="text" inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" placeholder="0.00">
      <select class="select-base w-fit shrink-0 h-6 ps-2.5 pe-0 rounded-xs border border-transparent bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 fg-neutral-12 text-base cursor-pointer" aria-label="Currency"><option>USD</option><option>EUR</option><option>GBP</option></select>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-phone" class="text-sm font-semibold">Phone <span class="fg-neutral-11">· leading select</span></label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <select class="select-base w-fit shrink-0 h-6 ps-2.5 pe-0 rounded-xs border border-transparent bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 fg-neutral-12 text-base cursor-pointer" aria-label="Country code"><option>US +1</option><option>FI +358</option><option>GB +44</option></select>
      <input id="doc-phone" type="tel" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="tel-national" placeholder="Phone number">
    </div>
  </div>
</div>"""},
            {"id": "types", "label": "Data types",
             "summary": "The leading icon names the kind of value; <code>type</code>, <code>inputmode</code> and <code>autocomplete</code> give the right keyboard and autofill. Units sit in the suffix, never in the value.",
             "html": f"""<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
  <div class="flex flex-col gap-2">
    <label for="doc-pass" class="text-sm font-semibold">Password</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-lock-simple fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-pass" type="password" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" autocomplete="new-password" value="correct horse">
      <button type="button" class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-accent-1-11 cursor-pointer" aria-label="Show password" aria-pressed="false" onclick="const i=this.parentElement.querySelector('input');i.type=i.type==='password'?'text':'password';this.setAttribute('aria-pressed',i.type==='text')"><i class="icon ph ph-eye"></i></button>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-card" class="text-sm font-semibold">Card number</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-credit-card fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-card" type="text" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="cc-number" placeholder="1234 5678 9012 3456">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-start" class="text-sm font-semibold">Start date</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-calendar-blank fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-start" type="date" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="2027-03-01">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-time" class="text-sm font-semibold">Meeting time</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-clock fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-time" type="time" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="09:30">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-weight" class="text-sm font-semibold">Weight</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-scales fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-weight" type="text" inputmode="decimal" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" value="72.5">
      <span class="fg-neutral-11" aria-hidden="true">kg</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-discount" class="text-sm font-semibold">Discount</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-percent fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-discount" type="number" min="0" max="100" step="5" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="15">
      <span class="fg-neutral-11" aria-hidden="true">%</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-quantity" class="text-sm font-semibold">Quantity</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-hash fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-quantity" type="number" min="1" step="1" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="3">
      <span class="fg-neutral-11" aria-hidden="true">seats</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-hex" class="text-sm font-semibold">Brand colour</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-palette fg-neutral-11" aria-hidden="true"></i>
      <span class="fg-neutral-11" aria-hidden="true">#</span>
      <input id="doc-hex" type="text" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" spellcheck="false" maxlength="6" value="0090FF">
      <input type="color" class="size-6 p-0 shrink-0 rounded-xs border-0 bg-transparent cursor-pointer" value="#0090ff" aria-label="Pick a colour">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-zip" class="text-sm font-semibold">Postal code</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-map-pin fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-zip" type="text" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 tabular-nums" autocomplete="postal-code" placeholder="00100">
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-duration" class="text-sm font-semibold">Duration</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-timer fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-duration" type="number" min="0" step="15" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none tabular-nums" value="45">
      <span class="fg-neutral-11" aria-hidden="true">min</span>
    </div>
  </div>
</div>"""},
            {"id": "states", "label": "States",
             "summary": "The box shows every state of the input inside it: <code>focus-within:</code> turns the border accent, <code>has-invalid:</code> turns it danger. A disabled or read-only field says so with its fill as well as its text.",
             "html": f"""<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
  <div class="flex flex-col gap-2">
    <label for="doc-handle" class="text-sm font-semibold">Handle</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-at fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-handle" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" value="ada lovelace" pattern="[a-z0-9_]+" aria-invalid="true" aria-describedby="doc-handle-error">
    </div>
    <span id="doc-handle-error" class="text-sm fg-danger-11">Use lowercase letters, numbers and underscores.</span>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-title" class="text-sm font-semibold">Title</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
      <i class="icon ph ph-text-t fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-title" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" maxlength="40" value="Analytical Engine notes" aria-describedby="doc-title-count">
      <span id="doc-title-count" class="fg-neutral-11 text-sm tabular-nums">23/40</span>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-id" class="text-sm font-semibold">Account ID</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-2 text-base cursor-text transition">
      <i class="icon ph ph-identification-card fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-id" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-11 tabular-nums" value="AC-20481" readonly>
      <i class="icon ph ph-lock-simple fg-neutral-8" aria-hidden="true"></i>
    </div>
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-seat" class="text-sm font-semibold fg-neutral-11">Seat</label>
    <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-3 text-base cursor-not-allowed transition opacity-50">
      <i class="icon ph ph-armchair fg-neutral-11" aria-hidden="true"></i>
      <input id="doc-seat" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" value="14C" disabled>
    </div>
  </div>
</div>"""},
        ],
        "use": ["A leading icon for the kind of value, so a long form scans by shape.", "Prefixes and suffixes for parts the person doesn't type: a scheme, a currency sign, a unit.", "<code>gap-2</code> between label, box and help; <code>gap-6</code> between fields."],
        "avoid": ["A placeholder instead of a label.", "A unit inside the value (\"72.5 kg\"): it breaks number keyboards and parsing.", "More than one trailing action in a box."],
    },
    {
        "slug": "select", "since": "0.6.0", "name": "Select", "icon": "ph-list-dashes", "group": "Forms",
        "summary": "A native select. <code>select-base</code> turns on the customizable select, so the picker takes the theme; a <code>&lt;button&gt;</code> holding <code>&lt;selectedcontent&gt;</code> lets a long value end in an ellipsis instead of wrapping.",
        "html": f"""<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-tz" class="text-sm font-semibold">Time zone</label>
  <select id="doc-tz" class="select-base h-8 ps-4 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full">
    <button type="button" class="grow min-w-0 p-0 border-0 bg-transparent text-start"><selectedcontent class="block truncate"></selectedcontent></button>
    <option>Europe/Helsinki (UTC+2)</option>
    <option>Europe/London (UTC+0)</option>
    <option>America/New_York (UTC−5)</option>
  </select>
</div>""",
        "use": ["Five or more options; fewer fit a segmented control or radios."],
        "avoid": ["Options people need to compare side by side."],
    },
    {
        "slug": "form-controls", "since": "0.6.0", "name": "Checkbox, radio and switch", "icon": "ph-toggle-right", "group": "Forms",
        "summary": "Native inputs drawn by the reset at Affine's mark size. A switch is a checkbox with <code>role=\"switch\"</code>.",
        "html": """<div class="flex flex-col gap-3">
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="checkbox" checked> Product updates</label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan" checked> Team plan</label>
  <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan"> Business plan</label>
  <label class="flex items-center justify-between gap-4 max-w-form text-base cursor-pointer"><span>Email me about mentions</span><input type="checkbox" role="switch" checked></label>
  <input type="range" class="max-w-form" value="60" aria-label="Volume">
</div>""",
        "use": ["A switch for a setting that applies at once; a checkbox for one that waits for Save.", "Wrap each one in its label, so the text is part of the target."],
        "avoid": ["Wrapping inputs in custom elements; the reset styles the native ones."],
    },
    {
        "slug": "card", "since": "0.6.0", "name": "Card", "icon": "ph-cards", "group": "Layout",
        "summary": "A surface that groups related content, padded at the surface level.",
        "html": f"""<article class="p-6 rounded-md bg-neutral-1 border border-neutral-2 shadow-sm max-w-form space-y-4">
  <div class="space-y-1">
    <span class="block text-xs font-mono uppercase tracking-widest fg-accent-1-11">Guide</span>
    <h3 class="text-lg font-semibold">Designing with fluid type</h3>
    <p class="text-base fg-neutral-11">Sizes that grow with the screen, without a single media query.</p>
  </div>
  <div class="flex gap-4"><button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>Read</span></button></div>
</article>""",
        "use": ["<code>p-6</code> for padding, the same on every card.", "Space by relation: <code>space-y-1</code> between the lines of one text group (kicker, title, body), <code>space-y-4</code> between groups (the text and the actions)."],
        "avoid": ["Cards inside cards; use a divider or a subtle background instead."],
    },
    {
        "slug": "tabs", "since": "0.6.0", "name": "Tabs", "icon": "ph-tabs", "group": "Navigation",
        "summary": "Switches between views of the same thing. The selected tab is styled by <code>aria-selected</code>.",
        "html": """<div class="flex gap-6 border-b border-neutral-2 overflow-x-auto" role="tablist">
  <button role="tab" aria-selected="true" class="inline-flex items-center h-8 ps-1 pe-4 border-t-0 border-x-0 border-b-4 border-transparent selected:border-accent-1-8 bg-transparent fg-neutral-11 hover:fg-accent-1-11 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none gap-1"><i class="icon ph ph-user"></i><span>Profile</span></button>
  <button role="tab" aria-selected="false" class="inline-flex items-center h-8 ps-1 pe-4 border-t-0 border-x-0 border-b-4 border-transparent selected:border-accent-1-8 bg-transparent fg-neutral-11 hover:fg-accent-1-11 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none gap-1"><i class="icon ph ph-credit-card"></i><span>Billing</span></button>
  <button role="tab" aria-selected="false" class="inline-flex items-center h-8 ps-1 pe-4 border-t-0 border-x-0 border-b-4 border-transparent selected:border-accent-1-8 bg-transparent fg-neutral-11 hover:fg-accent-1-11 selected:fg-neutral-12 text-base font-medium cursor-pointer rounded-none gap-1"><i class="icon ph ph-users"></i><span>Members</span></button>
</div>""",
        "use": ["Moving <code>aria-selected</code> is all the script a tab needs for its look."],
        "avoid": ["More than six tabs; use a sidebar."],
    },
    {
        "slug": "breadcrumbs", "since": "0.6.0", "name": "Breadcrumbs", "icon": "ph-caret-right", "group": "Navigation",
        "summary": "Shows where a page sits in the hierarchy.",
        "html": """<nav aria-label="Breadcrumb">
  <ol role="list" class="flex flex-wrap items-center gap-1 text-base fg-neutral-11">
    <li class="inline-flex items-center gap-1"><a href="#" class="fg-neutral-11 hover:fg-accent-1-11 no-underline">Projects</a><i class="icon icon-sm ph-bold ph-caret-right fg-neutral-8" aria-hidden="true"></i></li>
    <li class="inline-flex items-center gap-1"><a href="#" class="fg-neutral-11 hover:fg-accent-1-11 no-underline">Nowind</a><i class="icon icon-sm ph-bold ph-caret-right fg-neutral-8" aria-hidden="true"></i></li>
    <li class="fg-neutral-12" aria-current="page">Settings</li>
  </ol>
</nav>""",
        "use": ["Three or more levels deep."],
        "avoid": ["Repeating the page title right below it."],
    },
    {
        "slug": "pagination", "since": "0.6.0", "name": "Pagination", "icon": "ph-dots-three", "group": "Navigation",
        "summary": "Moves through pages of results. The current page is styled by <code>aria-current</code>.",
        "html": """<nav aria-label="Pagination" class="inline-flex items-center gap-1">
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 state border border-transparent rounded-sm fg-neutral-11 no-underline hover:fg-accent-1-11" aria-label="Previous"><i class="icon icon-sm ph ph-caret-left"></i></a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast no-underline text-base font-medium tabular-nums leading-none">2</a>
  <a href="#" aria-current="page" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast no-underline text-base font-medium tabular-nums leading-none">3</a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 border border-transparent rounded-sm fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast no-underline text-base font-medium tabular-nums leading-none">4</a>
  <a href="#" class="inline-flex items-center justify-center size-8 p-0 shrink-0 state border border-transparent rounded-sm fg-neutral-11 no-underline hover:fg-accent-1-11" aria-label="Next"><i class="icon icon-sm ph ph-caret-right"></i></a>
</nav>""",
        "use": ["Long lists where people jump to a page; show the total near it."],
        "avoid": ["Feeds people scroll through; load more instead."],
    },
    {
        "slug": "menu", "since": "0.6.0", "name": "Popover menu", "icon": "ph-list", "group": "Overlays",
        "summary": "A menu that opens with <code>popovertarget</code> and sits against its button with <code>anchor-bottom</code>. No script.",
        "html": f"""<div class="group inline-block">
<button class="inline-flex items-center justify-center h-8 ps-1 pe-1 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1" popovertarget="doc-sort"><i class="icon ph ph-sort-ascending"></i><span>Sort</span><i class="icon icon-sm ph ph-caret-down transition group-open:rotate-180" aria-hidden="true"></i></button>
<div id="doc-sort" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
  <div class="flex flex-col gap-inset" role="listbox" aria-label="Sort by">
    <a href="#" class="flex items-center h-8 ps-1 pe-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast gap-1" role="option" aria-selected="true"><i class="icon ph ph-clock"></i><span class="grow">Last edited</span></a>
    <a href="#" class="flex items-center h-8 ps-1 pe-4 border border-transparent rounded-sm no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast gap-1" role="option" aria-selected="false"><i class="icon ph ph-text-aa"></i><span class="grow">Name</span></a>
  </div>
</div>
</div>""",
        "use": ["Put layout classes such as <code>flex</code> on an inner element: on the popover itself they would keep it visible when closed."],
        "avoid": ["A menu for the page's main navigation."],
    },
    {
        "slug": "dialog", "since": "0.6.0", "name": "Dialog", "icon": "ph-app-window", "group": "Overlays",
        "summary": "A modal <code>&lt;dialog&gt;</code> opened with the <code>command</code> attribute; the reset dims the page behind it.",
        "html": f"""<button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1" commandfor="doc-dialog" command="show-modal"><i class="icon ph ph-trash"></i><span>Delete project…</span></button>
<dialog id="doc-dialog" class="m-auto p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-dialog-title">
  <div class="flex flex-col gap-6">
    <h3 id="doc-dialog-title" class="text-lg font-semibold">Delete project?</h3>
    <p class="text-base fg-neutral-11">This removes the project for everyone. You can't undo this.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer" commandfor="doc-dialog" command="close"><span>Cancel</span></button>
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer" commandfor="doc-dialog" command="close"><span>Delete</span></button>
    </div>
  </div>
</dialog>""",
        "use": ["<code>m-auto</code> centers it; the reset zeroes margins.", "Confirm destructive actions with the action's own word, not OK."],
        "avoid": ["Dialogs that open on page load."],
    },
    {
        "slug": "accordion", "since": "0.6.0", "name": "Accordion", "icon": "ph-rows", "group": "Disclosure",
        "summary": "Sections that open and close, built from <code>&lt;details&gt;</code>.",
        "html": """<div class="max-w-form">
  <details class="group border-b border-neutral-2" open>
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Do I need a build step?<i class="icon icon-sm ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-3 pb-4"><p class="text-base fg-neutral-11">No. Link one stylesheet; every class already exists.</p></div>
  </details>
  <details class="group border-b border-neutral-2">
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Does it work in a CMS?<i class="icon icon-sm ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-3 pb-4"><p class="text-base fg-neutral-11">Yes. Any class works in any HTML.</p></div>
  </details>
</div>""",
        "use": ["<code>list-none</code> on the summary hides the marker, including Safari's."],
        "avoid": ["Hiding content most people need; show it."],
    },
    {
        "slug": "avatar", "since": "0.6.0", "name": "Avatar and group", "icon": "ph-user-circle", "group": "Data display",
        "summary": "Initials on an accent solid, one control height square; a group overlaps them.",
        "html": """<div class="flex items-center">
  <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-accent-1-9 fg-accent-1-contrast text-sm font-medium leading-none">AL</span>
  <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-accent-2-9 fg-accent-2-contrast text-sm font-medium -ms-2 leading-none">GH</span>
  <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-accent-3-9 fg-accent-3-contrast text-sm font-medium -ms-2 leading-none">KJ</span>
  <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-neutral-4 fg-neutral-11 text-sm font-medium -ms-2 leading-none">+5</span>
</div>""",
        "use": ["A border in the page color separates overlapping avatars."],
        "avoid": ["More than five in a row; end with a count."],
    },
    {
        "slug": "progress", "since": "0.6.0", "name": "Progress bar", "icon": "ph-chart-bar-horizontal", "group": "Data display",
        "summary": "Native <code>progress</code> and <code>meter</code>, themed by the reset, or a track and a fill sized with a fraction class.",
        "html": """<div class="flex flex-col gap-6 max-w-form">
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-upload">Uploading</label><span class="fg-neutral-11 tabular-nums">64%</span></div>
    <progress id="doc-upload" value="64" max="100">64%</progress>
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-disk">Disk</label><span class="fg-neutral-11 tabular-nums">9.1 of 10 GB</span></div>
    <meter id="doc-disk" value="9.1" min="0" max="10" low="6" high="8.5" optimum="2">9.1 of 10 GB</meter>
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><span>Storage</span><span class="fg-neutral-11 tabular-nums">6.4 of 10 GB</span></div>
    <div class="h-2 rounded-full bg-neutral-4 overflow-hidden" role="progressbar" aria-valuenow="64" aria-valuemin="0" aria-valuemax="100" aria-label="Storage used">
      <div class="w-2/3 h-full rounded-full bg-accent-1-9"></div>
    </div>
  </div>
</div>""",
        "use": ["Always print the value next to the bar.", "<code>progress</code> for a task under way; <code>meter</code> for a level within a range, which turns warning or danger past its <code>high</code> and <code>low</code>."],
        "avoid": ["A bar for something that isn't a share of a whole."],
    },
    {
        "slug": "table", "since": "0.6.0", "name": "Table", "icon": "ph-table", "group": "Data display",
        "summary": "Rows of records in a surface that scrolls sideways on narrow screens.",
        "html": """<div class="rounded-md bg-neutral-1 border border-neutral-2 overflow-x-auto">
  <table class="w-full">
    <thead>
      <tr><th class="text-start py-2 ps-5 pe-4 text-sm font-medium fg-neutral-8 border-b border-neutral-2">Invoice</th><th class="text-start py-2 ps-4 pe-4 text-sm font-medium fg-neutral-8 border-b border-neutral-2">Status</th><th class="text-end py-2 ps-4 pe-5 text-sm font-medium fg-neutral-8 border-b border-neutral-2">Amount</th></tr>
    </thead>
    <tbody>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 font-mono border-b border-neutral-2 whitespace-nowrap">INV-1042</td><td class="py-2 ps-4 pe-4 border-b border-neutral-2">Paid</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums border-b border-neutral-2 whitespace-nowrap">$1,280.00</td></tr>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 font-mono whitespace-nowrap">INV-1043</td><td class="py-2 ps-4 pe-4">Pending</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums whitespace-nowrap">$640.50</td></tr>
    </tbody>
  </table>
</div>""",
        "use": ["<code>font-mono tabular-nums</code> for figures so columns line up."],
        "avoid": ["A table for layout."],
    },
    {
        "slug": "empty-state", "since": "0.6.0", "name": "Empty state", "icon": "ph-folder-open", "group": "Feedback",
        "summary": "What a view shows before it has content, with the action that fills it.",
        "html": f"""<div class="flex flex-col items-center justify-center text-center gap-3 p-16 rounded-md border-2 border-dashed">
  <span class="inline-flex items-center justify-center p-4 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon icon-lg ph ph-folder-open"></i></span>
  <h3 class="text-lg font-semibold">No projects yet</h3>
  <p class="text-base fg-neutral-11 max-w-text">Create a project to collect designs, notes and feedback in one place.</p>
  <button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer gap-1"><i class="icon ph ph-plus"></i><span>New project</span></button>
</div>""",
        "use": ["Say what will appear here and how to start."],
        "avoid": ["Jokes or illustrations that hide the action."],
    },
    {
        "slug": "loading", "since": "0.6.0", "name": "Spinner and skeleton", "icon": "ph-circle-notch", "group": "Feedback",
        "summary": "<code>animate-spin</code> for a short wait, <code>animate-pulse</code> placeholders for content that's on its way.",
        "html": """<div class="flex flex-col gap-6 max-w-form">
  <div class="flex items-center gap-4"><i class="icon icon-sm ph-bold ph-circle-notch animate-spin fg-accent-1-11" aria-hidden="true"></i><span class="text-sm fg-neutral-11">Saving changes…</span></div>
  <div class="flex items-center gap-4 animate-pulse" aria-hidden="true">
    <span class="p-3 rounded-full bg-neutral-4"></span>
    <span class="flex flex-col gap-2 grow"><span class="w-1/2 py-2 rounded-full bg-neutral-4"></span><span class="w-3/4 py-2 rounded-full bg-neutral-4"></span></span>
  </div>
</div>""",
        "use": ["Shape skeletons like the content that replaces them."],
        "avoid": ["A spinner for a wait longer than a few seconds; show progress."],
    },
    {
        "slug": "tooltip", "since": "0.8.0", "name": "Tooltip", "icon": "ph-chat-centered-text", "group": "Overlays",
        "summary": "A hint that shows when its trigger is hovered or focused. The wrapper is a <code>group</code>; the hint uses <code>group-hover:</code> and <code>group-focus-within:</code>. No script.",
        "html": """<span class="group relative inline-block">
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Copy link" aria-describedby="doc-tip"><i class="icon ph ph-link"></i></button>
  <span id="doc-tip" role="tooltip" class="absolute top-full start-0 z-20 mt-1 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Copy link</span>
</span>""",
        "examples": [
            {"id": "placement", "label": "Placement",
             "summary": "Above, below, start and end. The wrapper is a flex box that centres its children, and the tip is absolute on one axis only (<code>bottom-full</code>, <code>top-full</code>, <code>end-full</code>, <code>start-full</code>), so on the other axis it keeps its centred static position: centred on its trigger without a script.",
             "html": """<div class="flex flex-wrap items-center justify-center gap-24 py-12">
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Above" aria-describedby="doc-tip-top"><i class="icon ph ph-arrow-up"></i></button>
    <span id="doc-tip-top" role="tooltip" class="absolute bottom-full mb-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Above</span>
  </span>
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Below" aria-describedby="doc-tip-bottom"><i class="icon ph ph-arrow-down"></i></button>
    <span id="doc-tip-bottom" role="tooltip" class="absolute top-full mt-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Below</span>
  </span>
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Start" aria-describedby="doc-tip-start"><i class="icon ph ph-arrow-left"></i></button>
    <span id="doc-tip-start" role="tooltip" class="absolute end-full me-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">Start</span>
  </span>
  <span class="group relative inline-flex items-center justify-center">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="End" aria-describedby="doc-tip-end"><i class="icon ph ph-arrow-right"></i></button>
    <span id="doc-tip-end" role="tooltip" class="absolute start-full ms-1 z-20 px-3 py-1 rounded-xs bg-neutral-12 fg-neutral-1 text-sm whitespace-nowrap opacity-0 invisible group-hover:opacity-100 group-hover:visible group-focus-within:opacity-100 group-focus-within:visible transition-opacity">End</span>
  </span>
</div>"""},
        ],
        "use": ["A short label for an icon-only button, also given as its <code>aria-label</code>.", "<code>group-focus-within:</code> as well as <code>group-hover:</code>, so keyboard users see it."],
        "avoid": ["Anything people need to read to finish a task; put it on the page."],
    },
    {
        "slug": "combobox", "since": "0.8.0", "name": "Combobox", "icon": "ph-magnifying-glass", "group": "Forms",
        "summary": "A text field with suggestions, using the native <code>list</code> attribute and a <code>&lt;datalist&gt;</code>.",
        "html": f"""<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-country" class="text-sm font-semibold">Country</label>
  <input id="doc-country" list="doc-countries" class="h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full" placeholder="Start typing">
  <datalist id="doc-countries">
    <option value="Finland"></option><option value="France"></option><option value="Germany"></option><option value="Japan"></option>
  </datalist>
</div>""",
        "use": ["Long lists where typing is faster than scrolling, and free text is allowed."],
        "avoid": ["A fixed set of five or fewer; use radios or a segmented control."],
    },
    {
        "slug": "sortable-table", "since": "0.8.0", "name": "Sortable table", "icon": "ph-sort-ascending", "group": "Data display",
        "summary": "Column headers hold buttons; <code>aria-sort</code> on the header says which column sorts the rows and in which order.",
        "html": """<div class="rounded-md bg-neutral-1 border border-neutral-2 overflow-x-auto">
  <table class="w-full">
    <thead>
      <tr>
        <th aria-sort="ascending" class="text-start py-2 ps-5 pe-4 border-b border-neutral-2"><button class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-accent-1-11 text-sm font-medium cursor-pointer"><span>Name</span><i class="icon icon-sm ph-bold ph-caret-up"></i></button></th>
        <th aria-sort="none" class="text-end py-2 ps-4 pe-5 border-b border-neutral-2"><button class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-accent-1-11 text-sm font-medium cursor-pointer"><i class="icon icon-sm ph-bold ph-caret-up-down"></i><span>Seats</span></button></th>
      </tr>
    </thead>
    <tbody>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 border-b border-neutral-2">Contoso</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums border-b border-neutral-2 whitespace-nowrap">48</td></tr>
      <tr class="transition state"><td class="py-2 ps-5 pe-4 border-b border-neutral-2">Fabrikam</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums border-b border-neutral-2 whitespace-nowrap">12</td></tr>
      <tr class="transition state"><td class="py-2 ps-5 pe-4">Northwind</td><td class="py-2 ps-4 pe-5 text-end font-mono tabular-nums whitespace-nowrap">7</td></tr>
    </tbody>
  </table>
</div>""",
        "use": ["Show the sort direction with an icon and in <code>aria-sort</code>.", "Sorting itself is a script's job; the classes only show the state."],
        "avoid": ["Sorting columns nobody compares."],
    },
    {
        "slug": "date-range", "since": "0.8.0", "name": "Date range", "icon": "ph-calendar-blank", "group": "Forms",
        "summary": "Two native date fields grouped as one, with their own labels.",
        "html": f"""<fieldset class="flex flex-col gap-2 border-0 p-0">
  <legend class="text-sm font-semibold pb-4">Stay</legend>
  <div class="grid grid-cols-1 sm:grid-cols-2 gap-4">
    <div class="flex flex-col gap-2"><label for="doc-from" class="text-sm font-normal fg-neutral-11">Check in</label><input id="doc-from" type="date" class="h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full" value="2027-03-01"></div>
    <div class="flex flex-col gap-2"><label for="doc-to" class="text-sm font-normal fg-neutral-11">Check out</label><input id="doc-to" type="date" class="h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full" value="2027-03-05"></div>
  </div>
</fieldset>""",
        "use": ["Native date inputs: they bring the platform's picker and keyboard support."],
        "avoid": ["A single text field for both dates."],
    },
    {
        "slug": "media-card", "since": "0.8.0", "name": "Media card", "icon": "ph-image", "group": "Layout",
        "summary": "A card led by a 16:9 media area, then a title, a line of detail and its author.",
        "html": f"""<div class="@container">
<article class="flex flex-col @md:flex-row rounded-md bg-neutral-1 border border-neutral-2 overflow-hidden">
  <div class="aspect-video @md:basis-1/3 shrink-0 flex items-center justify-center bg-accent-2-a4 fg-accent-2-11"><i class="icon icon-lg ph-light ph-mountains"></i></div>
  <div class="flex flex-col gap-2 p-6">
    <span class="text-xs font-mono uppercase tracking-widest fg-accent-2-11">Case study</span>
    <h3 class="text-lg font-semibold">Rebuilding a design system in a week</h3>
    <div class="flex items-center gap-3 pt-2">
      <span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-accent-3-9 fg-accent-3-contrast text-xs font-medium leading-none">GH</span>
      <span class="text-sm fg-neutral-11">Grace Hopper · 6 min read</span>
    </div>
  </div>
</article>
</div>""",
        "use": ["<code>aspect-video</code> keeps the media area's shape before the image loads.", "<code>@container</code> on the wrapper lets the card lay itself out by its own width: <code>@md:flex-row</code> puts the media beside the text once the card is 448px wide, wherever it sits."],
        "avoid": ["Text over the image without a scrim."],
    },
    {
        "slug": "textarea", "since": "0.20.0", "name": "Textarea", "icon": "ph-text-align-left", "group": "Forms",
        "summary": "A field for more than one line. It pads like a text field and grows with <code>rows</code>; the help line under it counts down.",
        "html": f"""<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-bio" class="text-sm font-semibold">Bio</label>
  <textarea id="doc-bio" rows="4" class="px-4 py-3 rounded-sm border border-neutral-5 hover:border-accent-1-7 bg-neutral-1 text-base w-full" aria-describedby="doc-bio-help" placeholder="A few words about you"></textarea>
  <span id="doc-bio-help" class="text-sm fg-neutral-11">Up to 280 characters.</span>
</div>""",
        "use": ["Set <code>rows</code> to the length you expect; the reset lets people resize it vertically.", "Tie the help line to the field with <code>aria-describedby</code>."],
        "avoid": ["A textarea for one line of text; use a text field."],
    },
    {
        "slug": "slider", "since": "0.20.0", "name": "Slider", "icon": "ph-sliders-horizontal", "group": "Forms",
        "summary": "A native range input, themed by the reset: track, fill and thumb in the accent. Its value prints beside the label in tabular figures.",
        "html": f"""<div class="flex flex-col gap-6 max-w-form">
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-volume">Volume</label><span class="fg-neutral-11 tabular-nums">60%</span></div>
    <input id="doc-volume" type="range" min="0" max="100" value="60" class="w-full">
  </div>
  <div class="flex flex-col gap-2">
    <label for="doc-radius" class="text-sm font-semibold">Corner radius</label>
    <div class="flex items-center gap-4">
      <span class="text-sm fg-neutral-11 tabular-nums">0</span>
      <input id="doc-radius" type="range" min="0" max="24" value="8" class="grow">
      <span class="text-sm fg-neutral-11 tabular-nums">24</span>
    </div>
  </div>
</div>""",
        "use": ["Print the value next to the label so the slider isn't the only way to read it.", "Show the ends of the range when they mean something."],
        "avoid": ["A slider for an exact number; pair it with a number field or use one."],
    },
    {
        "slug": "number-field", "since": "0.20.0", "name": "Number field", "icon": "ph-plus-minus", "group": "Forms",
        "summary": "A field box with a step button at each end and a bare number input between, so people can type or step.",
        "html": f"""<div class="flex flex-col gap-2">
  <label for="doc-seats" class="text-sm font-semibold">Seats</label>
  <div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition w-fit">
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-accent-1-11 cursor-pointer" aria-label="Fewer seats"><i class="icon icon-sm ph ph-minus"></i></button>
    <input id="doc-seats" type="number" min="1" max="50" value="5" inputmode="numeric" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12 appearance-none text-center tabular-nums">
    <button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-accent-1-11 cursor-pointer" aria-label="More seats"><i class="icon icon-sm ph ph-plus"></i></button>
  </div>
</div>""",
        "use": ["Label each step button with what it does (Fewer seats, More seats), not with minus and plus."],
        "avoid": ["Step buttons for a value people mostly type, such as a year."],
    },
    {
        "slug": "file-upload", "since": "0.20.0", "name": "File upload", "icon": "ph-upload-simple", "group": "Forms",
        "summary": "A drop zone that is a label for a hidden file input, so a click opens the picker and the whole area is the target.",
        "html": f"""<label class="flex flex-col items-center justify-center text-center gap-3 p-8 rounded-md border-2 border-dashed border-neutral-6 hover:border-accent-1-8 bg-neutral-1 cursor-pointer max-w-form transition">
  <span class="inline-flex items-center justify-center p-4 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon icon-lg ph ph-upload-simple"></i></span>
  <span class="text-lg font-semibold">Drop files to upload</span>
  <span class="text-sm fg-neutral-11">or click to choose · PNG or JPG, up to 10 MB</span>
  <input type="file" accept="image/png, image/jpeg" multiple class="sr-only">
</label>""",
        "use": ["Say which files it takes and how large, before anyone tries.", "Keep the input in the label (<code>sr-only</code>), so keyboard and screen reader users get the native picker."],
        "avoid": ["A drop zone with no click fallback."],
    },
    {
        "slug": "tag-input", "since": "0.20.0", "name": "Tag input", "icon": "ph-tag-simple", "group": "Forms",
        "summary": "Chips inside a field box, each with its own remove button, then a bare input for the next one.",
        "html": f"""<div class="flex flex-col gap-2 max-w-form">
  <label for="doc-topic" class="text-sm font-semibold">Topics</label>
  <div class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition">
    <span class="inline-flex items-center h-6 ps-2.5 pe-0 rounded-xs bg-neutral-3 text-sm font-medium gap-0.5"><span>design</span><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Remove design"><i class="icon icon-sm ph-bold ph-x"></i></button></span>
    <span class="inline-flex items-center h-6 ps-2.5 pe-0 rounded-xs bg-neutral-3 text-sm font-medium gap-0.5"><span>tokens</span><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Remove tokens"><i class="icon icon-sm ph-bold ph-x"></i></button></span>
    <input id="doc-topic" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Add a topic">
  </div>
</div>""",
        "use": ["Name each remove button after its chip (Remove design).", "Inside a field box the chips take <code>rounded-xs</code>, the nested corner, as a nested select does."],
        "avoid": ["Chips for a single value; use a select."],
    },
    {
        "slug": "sidebar-nav", "since": "0.20.0", "name": "Sidebar navigation", "icon": "ph-sidebar-simple", "group": "Navigation",
        "summary": "A column of links at the control height, each an icon and a label. <code>aria-current=\"page\"</code> marks where you are, and <code>current:</code> paints it.",
        "html": f"""<nav aria-label="Workspace" class="flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2">
  <span class="ps-glyph pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Workspace</span>
  <a href="#" aria-current="page" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-house"></i><span class="grow">Home</span></a>
  <a href="#" aria-current="false" class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><i class="icon ph ph-tray"></i><span class="grow">Inbox</span><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-accent-1-9 fg-accent-1-contrast text-xs font-medium tabular-nums leading-none">3</span></a>
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-folder-simple"></i><span class="grow">Projects</span></a>
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-gear-six"></i><span class="grow">Settings</span></a>
</nav>""",
        "use": ["In an app shell, <code>w-sidebar</code> gives it the shell's sidebar width.", "A count sits at the end of its row, in a small round marker."],
        "avoid": ["More than about eight links without a heading between groups."],
        "examples": [
            {"id": "groups", "label": "Groups and dividers",
             "summary": "A heading names each group, and an <code>&lt;hr&gt;</code> (<code>border-t border-neutral-6</code>, spaced by the list's own gap) sets a last group apart without one.",
             "html": """<nav aria-label="Workspace, grouped" class="flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2">
  <span class="ps-glyph pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Workspace</span>
  <a href="#" aria-current="page" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-house"></i><span class="grow">Home</span></a>
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-tray"></i><span class="grow">Inbox</span></a>
  <hr class="border-0 border-t border-neutral-2">
  <span class="ps-glyph pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Library</span>
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-folder-simple"></i><span class="grow">Projects</span></a>
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-file-text"></i><span class="grow">Documents</span></a>
  <hr class="border-0 border-t border-neutral-2">
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-gear-six"></i><span class="grow">Settings</span></a>
</nav>"""},
            {"id": "nested", "label": "Expanding groups",
             "summary": "A <code>&lt;details&gt;</code> per group: its summary is a row at the control height with a caret that turns when it opens, and its links sit under a start rule, one step in. Open the group that holds the current page.",
             "html": """<nav aria-label="Workspace, nested" class="flex flex-col gap-1 w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2">
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-house"></i><span class="grow">Home</span></a>
  <details class="group" open>
    <summary class="flex items-center h-8 ps-1 pe-1 rounded-sm state border border-transparent list-none cursor-pointer text-base fg-neutral-12 hover:fg-accent-1-11 gap-1"><i class="icon ph ph-folder-simple"></i><span class="grow">Projects</span><i class="icon icon-sm ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-1 mt-1 ms-6 ps-1 border-s border-neutral-2">
      <a href="#" aria-current="page" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span class="grow">Nowind</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span class="grow">Massimo</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span class="grow">Archive</span></a>
    </div>
  </details>
  <details class="group">
    <summary class="flex items-center h-8 ps-1 pe-1 rounded-sm state border border-transparent list-none cursor-pointer text-base fg-neutral-12 hover:fg-accent-1-11 gap-1"><i class="icon ph ph-users"></i><span class="grow">Team</span><i class="icon icon-sm ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180" aria-hidden="true"></i></summary>
    <div class="flex flex-col gap-1 mt-1 ms-6 ps-1 border-s border-neutral-2">
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span class="grow">Members</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span class="grow">Roles</span></a>
    </div>
  </details>
  <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-gear-six"></i><span class="grow">Settings</span></a>
</nav>"""},
            {"id": "rail", "label": "Rail",
             "summary": "Icons only, as <code>size-8</code> squares, for a collapsed sidebar. Each link keeps its name in <code>aria-label</code> and <code>title</code>.",
             "html": """<nav aria-label="Workspace, rail" class="flex flex-col w-fit gap-1 p-inset rounded-md bg-neutral-1 border border-neutral-2">
  <a href="#" aria-current="page" aria-label="Home" title="Home" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><i class="icon ph ph-house"></i></a>
  <a href="#" aria-current="false" aria-label="Inbox" title="Inbox" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><i class="icon ph ph-tray"></i></a>
  <a href="#" aria-current="false" aria-label="Projects" title="Projects" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><i class="icon ph ph-folder-simple"></i></a>
  <hr class="border-0 border-t border-neutral-2">
  <a href="#" aria-current="false" aria-label="Settings" title="Settings" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent no-underline fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><i class="icon ph ph-gear-six"></i></a>
</nav>"""},
        ],
    },
    {
        "slug": "navbar", "since": "0.20.0", "name": "Navbar", "icon": "ph-browser", "group": "Navigation",
        "summary": "The app's top bar: a wordmark, the main links, then actions at the end. When the bar is narrower than <code>@lg</code> (its own width) the links move into a menu behind a button at the start.",
        "html": f"""<div class="@container">
<header class="flex items-center gap-3 px-3 py-3 bg-neutral-1 border-b border-neutral-2">
  <div class="@lg:hidden">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-12 cursor-pointer hover:fg-accent-1-11" popovertarget="doc-nav-menu" aria-label="Menu"><i class="icon ph ph-list"></i></button>
    <div id="doc-nav-menu" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
      <nav aria-label="Main" class="flex flex-col">
        <a href="#" aria-current="page" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span>Projects</span></a>
        <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span>Reports</span></a>
        <a href="#" aria-current="false" class="flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><span>Team</span></a>
      </nav>
    </div>
  </div>
  <a href="#" class="inline-flex items-center gap-1 px-3 no-underline fg-neutral-12 hover:fg-accent-1-11 text-lg font-semibold"><i class="icon ph-bold ph-wind fg-accent-1-9"></i><span>Acme</span></a>
  <nav aria-label="Main" class="hidden @lg:flex items-center gap-1">
    <a href="#" aria-current="page" class="inline-flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-3 current:fg-accent-1-11"><span>Projects</span></a>
    <a href="#" aria-current="false" class="inline-flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-3 current:fg-accent-1-11"><span>Reports</span></a>
    <a href="#" aria-current="false" class="inline-flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-3 current:fg-accent-1-11"><span>Team</span></a>
  </nav>
  <span class="grow"></span>
  <div class="flex items-center gap-3">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Notifications"><i class="icon ph ph-bell"></i></button>
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full bg-accent-2-9 fg-accent-2-contrast text-sm font-medium leading-none">AL</span>
  </div>
</header>
</div>""",
        "use": ["In an app shell give it <code>h-header</code>, and keep its content on one line: that is the height the rest of the shell assumes.", "The same links twice: <code>hidden @lg:flex</code> in the bar, and in a popover behind an <code>@lg:hidden</code> menu button. The bar is its own <code>@container</code>, so it switches by its own width, in a sidebar layout or a narrow pane as well as on a phone."],
        "avoid": ["More than one primary action in the bar."],
    },
    {
        "slug": "steps", "since": "0.20.0", "name": "Steps", "icon": "ph-list-numbers", "group": "Navigation",
        "summary": "A numbered row of the steps in a task: done steps show a check, the current one carries <code>aria-current=\"step\"</code>, and a rule joins each to the next.",
        "html": f"""<ol class="flex flex-col sm:flex-row sm:items-center gap-3 list-none p-0 max-w-form">
  <li class="flex items-center gap-3 grow"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-accent-1-9 fg-accent-1-contrast"><i class="icon icon-sm ph-bold ph-check"></i></span><span class="text-base fg-neutral-12">Account</span><span class="hidden sm:block grow border-t border-accent-1-7" aria-hidden="true"></span></li>
  <li class="flex items-center gap-3 grow" aria-current="step"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full border border-accent-1-8 fg-accent-1-11 text-xs font-medium tabular-nums leading-none">2</span><span class="text-base fg-neutral-12">Team</span><span class="hidden sm:block grow border-t border-neutral-2" aria-hidden="true"></span></li>
  <li class="flex items-center gap-3"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full border border-neutral-6 fg-neutral-11 text-xs font-medium tabular-nums leading-none">3</span><span class="text-base fg-neutral-12">Billing</span></li>
</ol>""",
        "use": ["Three to five steps; name each by what it collects."],
        "avoid": ["Steps for a single form people fill in one go."],
    },
    {
        "slug": "drawer", "since": "0.20.0", "name": "Drawer", "icon": "ph-sidebar", "group": "Overlays",
        "summary": "A modal <code>&lt;dialog&gt;</code> that sits against the end edge, opened with <code>command</code>. For filters and settings that work on the page behind it.",
        "html": f"""<button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1" commandfor="doc-drawer" command="show-modal"><i class="icon ph ph-funnel"></i><span>Filters</span></button>
<dialog id="doc-drawer" class="ms-auto me-3 my-3 p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-auto" aria-labelledby="doc-drawer-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-title" class="text-lg font-semibold">Filters</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" commandfor="doc-drawer" command="close" aria-label="Close filters"><i class="icon ph ph-x"></i></button>
    </div>
    <div class="flex flex-col gap-4">
      <label class="flex items-center gap-3 text-base"><input type="checkbox" checked><span>Assigned to me</span></label>
      <label class="flex items-center gap-3 text-base"><input type="checkbox"><span>Has attachments</span></label>
      <div class="flex justify-end gap-3">
        <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer" commandfor="doc-drawer" command="close"><span>Reset</span></button>
        <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" commandfor="doc-drawer" command="close"><span>Apply</span></button>
      </div>
    </div>
  </div>
</dialog>""",
        "examples": [
            {"id": "start", "label": "From the start edge",
             "summary": "<code>me-auto ms-3</code> instead of <code>ms-auto me-3</code>: navigation and outlines open from the side they belong to.",
             "html": f"""<button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1" commandfor="doc-drawer-start" command="show-modal"><i class="icon ph ph-list"></i><span>Navigation</span></button>
<dialog id="doc-drawer-start" class="me-auto ms-3 my-3 p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-auto" aria-labelledby="doc-drawer-start-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-start-title" class="text-lg font-semibold">Navigation</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" commandfor="doc-drawer-start" command="close" aria-label="Close"><i class="icon ph ph-x"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" commandfor="doc-drawer-start" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>"""},
            {"id": "sheet", "label": "Bottom sheet",
             "summary": "<code>mt-auto mb-3 mx-auto</code> sets it on the bottom edge, centred: the phone's sheet, for a few choices close to the thumb.",
             "html": f"""<button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1" commandfor="doc-drawer-sheet" command="show-modal"><i class="icon ph ph-share-network"></i><span>Share</span></button>
<dialog id="doc-drawer-sheet" class="mt-auto mb-3 mx-auto p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-drawer-sheet-title">
  <div class="flex flex-col gap-6">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-sheet-title" class="text-lg font-semibold">Share</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" commandfor="doc-drawer-sheet" command="close" aria-label="Close"><i class="icon ph ph-x"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" commandfor="doc-drawer-sheet" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>"""},
            {"id": "full", "label": "Full height",
             "summary": "<code>h-dvh max-h-dvh my-0 me-0</code> runs it the height of the window against the end edge, and <code>justify-between</code> keeps its actions at the foot: for long settings.",
             "html": f"""<button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer gap-1" commandfor="doc-drawer-full" command="show-modal"><i class="icon ph ph-gear-six"></i><span>Settings</span></button>
<dialog id="doc-drawer-full" class="ms-auto me-0 my-0 h-dvh max-h-dvh p-8 rounded-lg bg-neutral-1 border-0 shadow-xl max-w-form w-full" aria-labelledby="doc-drawer-full-title">
  <div class="flex flex-col gap-6 h-full justify-between">
    <div class="flex items-center justify-between gap-4">
      <h3 id="doc-drawer-full-title" class="text-lg font-semibold">Settings</h3>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" commandfor="doc-drawer-full" command="close" aria-label="Close"><i class="icon ph ph-x"></i></button>
    </div>
    <p class="text-base fg-neutral-11">The same drawer, placed by its margins.</p>
    <div class="flex justify-end gap-3">
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" commandfor="doc-drawer-full" command="close"><span>Done</span></button>
    </div>
  </div>
</dialog>"""},
        ],
        "use": ["<code>ms-auto</code> pushes it to the end edge; <code>my-3 me-3</code> keep it off the window's edges."],
        "avoid": ["A drawer for a short confirmation; use a dialog."],
    },
    {
        "slug": "carousel", "since": "0.21.0", "name": "Carousel", "icon": "ph-slideshow", "group": "Data display",
        "summary": "Slides in a row that snap into place as you swipe or scroll, the neighbours peeking in at each side, with previous and next keys over the peeking edges and a dot per slide, all in CSS: <code>snap-x snap-mandatory</code> on the scroller, <code>snap-center basis-3/4</code> on each slide, <code>scroll-buttons</code> and <code>scroll-markers</code> for the keys and dots.",
        "html": f"""<div class="relative">
  <ul class="scroll-buttons scroll-markers flex gap-4 overflow-x-auto snap-x snap-mandatory scroll-smooth scrollbar-none list-none p-0" aria-label="What's in Nowind">
    <li class="snap-center shrink-0 basis-3/4 flex flex-col justify-end gap-2 min-h-0 p-12 rounded-md bg-accent-1-3">
      <i class="icon icon-lg ph ph-palette fg-accent-1-11"></i>
      <span class="text-lg font-semibold">Colour in light-dark()</span>
      <p class="text-base fg-neutral-11">Every role switches with the mode, with no dark: variant to keep in step.</p>
    </li>
    <li class="snap-center shrink-0 basis-3/4 flex flex-col justify-end gap-2 min-h-0 p-12 rounded-md bg-accent-2-3">
      <i class="icon icon-lg ph ph-ruler fg-accent-2-11"></i>
      <span class="text-lg font-semibold">Geometry from one size</span>
      <p class="text-base fg-neutral-11">Controls, radii and gaps grow with the type, from a phone to a wide screen.</p>
    </li>
    <li class="snap-center shrink-0 basis-3/4 flex flex-col justify-end gap-2 min-h-0 p-12 rounded-md bg-accent-3-3">
      <i class="icon icon-lg ph ph-squares-four fg-accent-3-11"></i>
      <span class="text-lg font-semibold">Components as contracts</span>
      <p class="text-base fg-neutral-11">Each component is data an agent can draw, checked against its recipe.</p>
    </li>
  </ul>
</div>""",
        "use": ["A few things of the same kind that take turns in one place: highlights, a product's photos, onboarding steps.", "Give the list an <code>aria-label</code>; the keys are named Previous and Next, and each dot takes you to its slide.", "The keys and dots are CSS pseudo-elements (<code>::scroll-button</code>, <code>::scroll-marker</code>), in Chromium for now; elsewhere the slides still swipe and snap."],
        "avoid": ["Anything people must not miss: most never see past the first slide.", "Turning slides on a timer."],
    },
    {
        "slug": "list", "since": "0.21.0", "name": "List", "icon": "ph-list-bullets", "group": "Data display",
        "summary": 'A column (or row) of items, each in its own <code>&lt;li&gt;</code>, with an optional rule between them.',
        "html": """<ul role="list" class="flex flex-col list-none p-0 max-w-form">
  <li class="py-3 border-b border-neutral-2"><span class="text-base">Contoso</span></li>
  <li class="py-3 border-b border-neutral-2"><span class="text-base">Fabrikam</span></li>
  <li class="py-3"><span class="text-base">Northwind</span></li>
</ul>""",
        "use": ['Items of one kind, read in order: people, files, results.'],
        "avoid": ['A list for data people compare across columns; use a table.'],
    },
    {
        "slug": "divider", "since": "0.21.0", "name": "Divider", "icon": "ph-minus", "group": "Data display",
        "summary": 'A one-border rule between groups: across, or upright between items in a row.',
        "html": """<div class="flex flex-col gap-4 max-w-form">
  <p class="text-base">Account</p>
  <hr class="border-0 border-t border-neutral-2">
  <div class="flex items-center gap-4"><span class="text-base">Edit</span><span class="self-stretch border-s border-neutral-2" role="separator" aria-orientation="vertical"></span><span class="text-base">Share</span></div>
</div>""",
        "use": ["Between groups whose spacing alone doesn't separate them."],
        "avoid": ['A divider under every row of a list that already has room between items.'],
    },
    {
        "slug": "image", "since": "0.21.0", "name": "Image", "icon": "ph-image", "group": "Media",
        "summary": 'A picture with alt text, fitted to its box (<code>object-cover</code> fills and crops, <code>object-contain</code> fits whole), at a feature size or as an avatar.',
        "html": """<div class="flex flex-wrap items-end gap-6">
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E" alt="A blue landscape with hills and a sun" class="block w-full max-w-form aspect-video object-cover rounded-md">
  <img src="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E" alt="Ada Lovelace" class="block size-8 p-0 shrink-0 object-cover rounded-full">
</div>""",
        "use": ['Write alt text that says what the picture shows, or alt="" when it only decorates.'],
        "avoid": ["Text set in an image; it can't be read, searched or translated."],
    },
    {
        "slug": "icon", "since": "0.21.0", "name": "Icon", "icon": "ph-shapes", "group": "Data display",
        "summary": "A Phosphor glyph in Nowind's icon box, at the small, base or large size, taking the colour of its text.",
        "html": """<div class="flex items-center gap-6 fg-neutral-12">
  <i class="icon icon-sm ph ph-house" aria-hidden="true"></i>
  <i class="icon ph ph-house" aria-hidden="true"></i>
  <i class="icon icon-lg ph ph-house" aria-hidden="true"></i>
  <span class="inline-flex items-center gap-1 text-base"><i class="icon ph ph-envelope-simple" aria-hidden="true"></i><span>Inbox</span></span>
</div>""",
        "use": ['Size it to the text beside it: icon-sm with text-sm, icon with text-base, icon-lg with a title.', 'Hide it from screen readers (aria-hidden) when a word says the same.'],
        "avoid": ['An icon alone for an action nobody would guess; add a label.'],
    },
    {
        "slug": "video", "since": "0.21.0", "name": "Video", "icon": "ph-film-strip", "group": "Media",
        "summary": "A video with the browser's controls, a poster frame and a 16:9 box, so the layout doesn't jump when it loads.",
        "html": """<video controls preload="none" poster="data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 160 90'%3E%3Crect width='160' height='90' fill='%233b82f6'/%3E%3Cpath d='M0 70 50 35l30 25 25-15 55 45H0z' fill='%231e3a8a'/%3E%3Ccircle cx='120' cy='22' r='9' fill='%23fde68a'/%3E%3C/svg%3E" class="block w-full max-w-form aspect-video rounded-md bg-neutral-12" aria-label="Product tour"></video>""",
        "use": ['Give it captions (a track) and a poster.', 'Let people start it: no autoplay with sound.'],
        "avoid": ['A video for something a few lines of text say faster.'],
    },
    {
        "slug": "audio-player", "since": "0.21.0", "name": "Audio player", "icon": "ph-speaker-high", "group": "Media",
        "summary": "Audio with the browser's controls, as wide as its column, with a name for assistive technology.",
        "html": """<figure class="flex flex-col gap-2 max-w-form">
  <figcaption><span class="text-sm fg-neutral-11">Episode 12 · Fluid type</span></figcaption>
  <audio controls preload="none" class="block w-full" aria-label="Episode 12, Fluid type"></audio>
</figure>""",
        "use": ['Name what it is in a caption, and link a transcript.'],
        "avoid": ['Playing sound on load.'],
    },
    {
        "slug": "choice-group", "since": "0.21.0", "name": "Choice group", "icon": "ph-list-checks", "group": "Forms",
        "summary": 'A labelled set of options: radios when one is chosen, checkboxes when several are, chips for a compact row, or rows joined in one frame when each option needs a line and a figure (a plan and its price). One <code>&lt;fieldset&gt;</code> and its <code>&lt;legend&gt;</code> name them all.',
        "html": """<div class="flex flex-col gap-6 max-w-form">
  <fieldset class="flex flex-col gap-2 border-0 p-0">
    <legend class="text-sm font-semibold pb-2">Plan</legend>
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan2" value="Team" checked><span>Team</span></label>
    <label class="inline-flex items-center gap-3 text-base cursor-pointer"><input type="radio" name="doc-plan2" value="Business"><span>Business</span></label>
  </fieldset>
  <fieldset class="flex flex-col gap-2 border-0 p-0">
    <legend class="text-sm font-semibold pb-2">Billing</legend>
    <div class="flex flex-col gap-px rounded-sm border border-neutral-5 bg-neutral-5 overflow-hidden">
      <label class="flex items-center gap-4 p-4 bg-neutral-1 hover:bg-accent-1-a3 active:bg-accent-1-a4 has-checked:bg-accent-1-4 cursor-pointer"><input type="radio" name="doc-plan3" value="Monthly" checked><span class="flex flex-col grow min-w-0"><span class="flex items-baseline gap-4"><span class="grow min-w-0 text-lg font-medium">Monthly</span><span class="text-lg font-mono tabular-nums fg-neutral-11 text-end">€12/mo</span></span><span class="text-sm fg-neutral-11">Cancel any time</span></span></label>
      <label class="flex items-center gap-4 p-4 bg-neutral-1 hover:bg-accent-1-a3 active:bg-accent-1-a4 has-checked:bg-accent-1-4 cursor-pointer"><input type="radio" name="doc-plan3" value="Yearly"><span class="flex flex-col grow min-w-0"><span class="flex items-baseline gap-4"><span class="grow min-w-0 text-lg font-medium">Yearly</span><span class="text-lg font-mono tabular-nums fg-neutral-11 text-end">€120/yr</span></span><span class="text-sm fg-neutral-11">Saves €24</span></span></label>
    </div>
  </fieldset>
  <fieldset class="flex flex-col gap-2 border-0 p-0">
    <legend class="text-sm font-semibold pb-2">Topics</legend>
    <div class="flex flex-wrap gap-2">
      <label class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 has-checked:border-accent-1-8 bg-transparent has-checked:bg-accent-1-9 fg-neutral-12 has-checked:fg-accent-1-contrast text-sm font-medium cursor-pointer transition hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11"><input type="checkbox" class="sr-only" value="Design" checked><span>Design</span></label>
      <label class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 has-checked:border-accent-1-8 bg-transparent has-checked:bg-accent-1-9 fg-neutral-12 has-checked:fg-accent-1-contrast text-sm font-medium cursor-pointer transition hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11"><input type="checkbox" class="sr-only" value="Tokens"><span>Tokens</span></label>
      <label class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border border-neutral-6 has-checked:border-accent-1-8 bg-transparent has-checked:bg-accent-1-9 fg-neutral-12 has-checked:fg-accent-1-contrast text-sm font-medium cursor-pointer transition hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11"><input type="checkbox" class="sr-only" value="Motion"><span>Motion</span></label>
    </div>
  </fieldset>
</div>""",
        "use": ['Radios for up to about five choices of one; a select for more.'],
        "avoid": ['Chips for choices people need to read in full.'],
    },
    {
        "slug": "date-time-field", "since": "0.21.0", "name": "Date and time field", "icon": "ph-calendar-blank", "group": "Forms",
        "summary": "A labelled date, time or date-and-time input at the control height, using the browser's own picker.",
        "html": """<div class="grid grid-cols-1 sm:grid-cols-2 gap-4 max-w-form">
  <div class="flex flex-col gap-2"><label for="doc-when" class="text-sm font-semibold">Date</label><input id="doc-when" type="date" value="2027-03-01" class="h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full"></div>
  <div class="flex flex-col gap-2"><label for="doc-at" class="text-sm font-semibold">Time</label><input id="doc-at" type="time" value="09:30" class="h-8 px-4 rounded-sm border border-neutral-5 hover:border-accent-1-7 invalid:border-danger-7 bg-neutral-1 text-base w-full"></div>
</div>""",
        "use": ['Set min and max when only some dates make sense.'],
        "avoid": ['Three selects for day, month and year.'],
    },
    {
        "slug": "description-list", "since": "0.20.0", "name": "Description list", "icon": "ph-list-dashes", "group": "Data display",
        "summary": "Terms and their values in a <code>&lt;dl&gt;</code>: one column on a phone, the term beside its value from <code>sm</code> up.",
        "html": f"""<dl class="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3 max-w-form">
  <dt class="text-sm font-medium fg-neutral-11">Plan</dt>
  <dd class="sm:col-span-2">Team, billed yearly</dd>
  <dt class="text-sm font-medium fg-neutral-11">Seats</dt>
  <dd class="sm:col-span-2 tabular-nums">7 of 10</dd>
  <dt class="text-sm font-medium fg-neutral-11">Renews</dt>
  <dd class="sm:col-span-2">2 March 2027</dd>
</dl>""",
        "use": ["Read-only facts about one thing: an account, an order, a file."],
        "avoid": ["A description list for data people compare across rows; use a table."],
    },
    {
        "slug": "stat", "since": "0.20.0", "name": "Stat", "icon": "ph-chart-line-up", "group": "Data display",
        "summary": "One figure in a card: what it counts, the value in tabular figures, and how it moved.",
        "html": f"""<div class="p-6 rounded-md bg-neutral-1 border border-neutral-2 max-w-form space-y-1">
  <span class="block text-sm fg-neutral-11">Monthly revenue</span>
  <div class="flex flex-wrap items-baseline gap-3">
    <span class="text-3xl font-display font-extrabold tracking-tight tabular-nums">$48,210</span>
    <span class="inline-flex items-baseline text-sm fg-success-11"><i class="icon icon-sm ph-bold ph-trend-up"></i><span>12%</span></span>
  </div>
  <span class="block text-sm fg-neutral-11">vs. last month</span>
</div>""",
        "use": ["Say what the change compares against.", "Put the direction in an icon as well as the colour."],
        "avoid": ["More than four stats in a row; people stop reading them."],
    },
    {
        "slug": "chart", "since": "0.24.0", "name": "Chart", "icon": "ph-chart-bar", "group": "Data display",
        "summary": "One series in HTML and CSS: columns, a line, an area or low-to-high ranges, each mark placed by a custom property so the chart fills its container.",
        "html": """<div class="grid grid-cols-1 gap-8">
  <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-rev-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-8" id="doc-chart-rev-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Revenue</h3><span class="hidden @sm:block text-sm fg-neutral-11">By month, thousands of euros</span></div><div class="flex items-center gap-4 shrink-0"><div class="hidden @md:flex items-center gap-2 shrink-0"><i class="p-1 rounded-full bg-accent-1-9"></i><span class="text-sm fg-neutral-11">Revenue</span></div></div></figcaption><p class="sr-only">June leads with 48 thousand euros.</p><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(39.68%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(79.37%, 100% - 1px)"></i><div class="relative h-full"><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 6.42%; --y0: 0%; --w: 9.17%; --h: 63.49%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 22.02%; --y0: 0%; --w: 9.17%; --h: 75.4%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 37.61%; --y0: 0%; --w: 9.17%; --h: 69.44%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 53.21%; --y0: 0%; --w: 9.17%; --h: 81.35%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 68.81%; --y0: 0%; --w: 9.17%; --h: 91.27%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 84.4%; --y0: 0%; --w: 9.17%; --h: 95.24%"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-rev-tip-0" aria-label="Jan: €32k" style="--x: 0%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 58.53%; --y: 63.49%; --anchor: --doc-chart-rev-p0"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-rev-tip-0" role="tooltip" style="--anchor: --doc-chart-rev-p0"><span class="flex items-baseline gap-3"><span>Jan</span><strong class="font-semibold tabular-nums">€32k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-rev-tip-1" aria-label="Feb: €38k" style="--x: 18.81%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 75.4%; --anchor: --doc-chart-rev-p1"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-rev-tip-1" role="tooltip" style="--anchor: --doc-chart-rev-p1"><span class="flex items-baseline gap-3"><span>Feb</span><strong class="font-semibold tabular-nums">€38k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-rev-tip-2" aria-label="Mar: €35k" style="--x: 34.41%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 69.44%; --anchor: --doc-chart-rev-p2"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-rev-tip-2" role="tooltip" style="--anchor: --doc-chart-rev-p2"><span class="flex items-baseline gap-3"><span>Mar</span><strong class="font-semibold tabular-nums">€35k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-rev-tip-3" aria-label="Apr: €41k" style="--x: 50%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 81.35%; --anchor: --doc-chart-rev-p3"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-rev-tip-3" role="tooltip" style="--anchor: --doc-chart-rev-p3"><span class="flex items-baseline gap-3"><span>Apr</span><strong class="font-semibold tabular-nums">€41k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-rev-tip-4" aria-label="May: €46k" style="--x: 65.6%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 91.27%; --anchor: --doc-chart-rev-p4"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-rev-tip-4" role="tooltip" style="--anchor: --doc-chart-rev-p4"><span class="flex items-baseline gap-3"><span>May</span><strong class="font-semibold tabular-nums">€46k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-rev-tip-5" aria-label="Jun: €48k" style="--x: 81.19%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 41.47%; --y: 95.24%; --anchor: --doc-chart-rev-p5"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-rev-tip-5" role="tooltip" style="--anchor: --doc-chart-rev-p5"><span class="flex items-baseline gap-3"><span>Jun</span><strong class="font-semibold tabular-nums">€48k</strong></span></span></button></div><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 39.68%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">€20k</span></span><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 79.37%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">€40k</span></span><div class="absolute start-0 end-0 bottom-0 pb-4"><div class="relative py-4"><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 11.01%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Jan</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 26.61%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Feb</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 42.2%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Mar</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 57.8%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Apr</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 73.39%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">May</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 88.99%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Jun</span></span></div></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Jan</th><td>€32k</td></tr><tr><th class="text-sm font-medium" scope="row">Feb</th><td>€38k</td></tr><tr><th class="text-sm font-medium" scope="row">Mar</th><td>€35k</td></tr><tr><th class="text-sm font-medium" scope="row">Apr</th><td>€41k</td></tr><tr><th class="text-sm font-medium" scope="row">May</th><td>€46k</td></tr><tr><th class="text-sm font-medium" scope="row">Jun</th><td>€48k</td></tr></tbody></table></div></figure>
  <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-hist-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-8" id="doc-chart-hist-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Session duration</h3><span class="hidden @sm:block text-sm fg-neutral-11">Minutes, this period</span></div><div class="flex items-center gap-4 shrink-0"><div class="hidden @md:flex items-center gap-2 shrink-0"><i class="p-1 rounded-full bg-accent-1-9"></i><span class="text-sm fg-neutral-11">Sessions</span></div></div></figcaption><p class="sr-only">Most sessions last between 12 and 21 minutes.</p><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(41.41%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(82.82%, 100% - 1px)"></i><div class="relative h-full"><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 0%; --y0: 0%; --w: 7.9%; --h: 4.14%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 8.37%; --y0: 0%; --w: 7.9%; --h: 14.49%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 16.75%; --y0: 0%; --w: 7.9%; --h: 31.06%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 25.12%; --y0: 0%; --w: 7.9%; --h: 55.9%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 33.49%; --y0: 0%; --w: 7.9%; --h: 78.67%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 41.86%; --y0: 0%; --w: 7.9%; --h: 95.24%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 50.24%; --y0: 0%; --w: 7.9%; --h: 82.82%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 58.61%; --y0: 0%; --w: 7.9%; --h: 64.18%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 66.98%; --y0: 0%; --w: 7.9%; --h: 47.62%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 75.36%; --y0: 0%; --w: 7.9%; --h: 28.99%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 83.73%; --y0: 0%; --w: 7.9%; --h: 16.56%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 92.1%; --y0: 0%; --w: 7.9%; --h: 8.28%"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-0" aria-label="0–3: 2" style="--x: 0%; --w: 8.14%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 48.56%; --y: 4.14%; --anchor: --doc-chart-hist-p0"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-0" role="tooltip" style="--anchor: --doc-chart-hist-p0"><span class="flex items-baseline gap-3"><span>0–3</span><strong class="font-semibold tabular-nums">2</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-1" aria-label="3–6: 7" style="--x: 8.14%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 14.49%; --anchor: --doc-chart-hist-p1"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-1" role="tooltip" style="--anchor: --doc-chart-hist-p1"><span class="flex items-baseline gap-3"><span>3–6</span><strong class="font-semibold tabular-nums">7</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-2" aria-label="6–9: 15" style="--x: 16.51%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 31.06%; --anchor: --doc-chart-hist-p2"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-2" role="tooltip" style="--anchor: --doc-chart-hist-p2"><span class="flex items-baseline gap-3"><span>6–9</span><strong class="font-semibold tabular-nums">15</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-3" aria-label="9–12: 27" style="--x: 24.89%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 55.9%; --anchor: --doc-chart-hist-p3"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-3" role="tooltip" style="--anchor: --doc-chart-hist-p3"><span class="flex items-baseline gap-3"><span>9–12</span><strong class="font-semibold tabular-nums">27</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-4" aria-label="12–15: 38" style="--x: 33.25%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 78.67%; --anchor: --doc-chart-hist-p4"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-4" role="tooltip" style="--anchor: --doc-chart-hist-p4"><span class="flex items-baseline gap-3"><span>12–15</span><strong class="font-semibold tabular-nums">38</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-5" aria-label="15–18: 46" style="--x: 41.63%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 95.24%; --anchor: --doc-chart-hist-p5"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-5" role="tooltip" style="--anchor: --doc-chart-hist-p5"><span class="flex items-baseline gap-3"><span>15–18</span><strong class="font-semibold tabular-nums">46</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-6" aria-label="18–21: 40" style="--x: 50%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 82.82%; --anchor: --doc-chart-hist-p6"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-6" role="tooltip" style="--anchor: --doc-chart-hist-p6"><span class="flex items-baseline gap-3"><span>18–21</span><strong class="font-semibold tabular-nums">40</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-7" aria-label="21–24: 31" style="--x: 58.38%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 64.18%; --anchor: --doc-chart-hist-p7"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-7" role="tooltip" style="--anchor: --doc-chart-hist-p7"><span class="flex items-baseline gap-3"><span>21–24</span><strong class="font-semibold tabular-nums">31</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-8" aria-label="24–27: 23" style="--x: 66.75%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 47.62%; --anchor: --doc-chart-hist-p8"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-8" role="tooltip" style="--anchor: --doc-chart-hist-p8"><span class="flex items-baseline gap-3"><span>24–27</span><strong class="font-semibold tabular-nums">23</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-9" aria-label="27–30: 14" style="--x: 75.12%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 28.99%; --anchor: --doc-chart-hist-p9"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-9" role="tooltip" style="--anchor: --doc-chart-hist-p9"><span class="flex items-baseline gap-3"><span>27–30</span><strong class="font-semibold tabular-nums">14</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-10" aria-label="30–33: 8" style="--x: 83.49%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 16.56%; --anchor: --doc-chart-hist-p10"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-10" role="tooltip" style="--anchor: --doc-chart-hist-p10"><span class="flex items-baseline gap-3"><span>30–33</span><strong class="font-semibold tabular-nums">8</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-hist-tip-11" aria-label="33–36: 4" style="--x: 91.87%; --w: 8.13%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 51.44%; --y: 8.28%; --anchor: --doc-chart-hist-p11"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-hist-tip-11" role="tooltip" style="--anchor: --doc-chart-hist-p11"><span class="flex items-baseline gap-3"><span>33–36</span><strong class="font-semibold tabular-nums">4</strong></span></span></button></div><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 41.41%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">20</span></span><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 82.82%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">40</span></span><div class="absolute start-0 end-0 bottom-0 pb-4"><div class="relative py-4"><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 3.95%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">0–3</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 12.32%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">3–6</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 20.7%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">6–9</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 29.07%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">9–12</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 37.44%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">12–15</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 45.81%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">15–18</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 54.19%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">18–21</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 62.56%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">21–24</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 70.93%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">24–27</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 79.3%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">27–30</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 87.68%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">30–33</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 96.05%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">33–36</span></span></div></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">0–3</th><td>2</td></tr><tr><th class="text-sm font-medium" scope="row">3–6</th><td>7</td></tr><tr><th class="text-sm font-medium" scope="row">6–9</th><td>15</td></tr><tr><th class="text-sm font-medium" scope="row">9–12</th><td>27</td></tr><tr><th class="text-sm font-medium" scope="row">12–15</th><td>38</td></tr><tr><th class="text-sm font-medium" scope="row">15–18</th><td>46</td></tr><tr><th class="text-sm font-medium" scope="row">18–21</th><td>40</td></tr><tr><th class="text-sm font-medium" scope="row">21–24</th><td>31</td></tr><tr><th class="text-sm font-medium" scope="row">24–27</th><td>23</td></tr><tr><th class="text-sm font-medium" scope="row">27–30</th><td>14</td></tr><tr><th class="text-sm font-medium" scope="row">30–33</th><td>8</td></tr><tr><th class="text-sm font-medium" scope="row">33–36</th><td>4</td></tr></tbody></table></div></figure>
  <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-mix-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-8" id="doc-chart-mix-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Enrollment mix</h3><span class="hidden @sm:block text-sm fg-neutral-11">By month and plan</span></div><div class="flex items-center gap-4 shrink-0"><div class="flex items-center gap-3"><div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Period"><button class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer" type="button" data-value="Current" aria-pressed="true"><span>Current</span></button><button class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer" type="button" data-value="Previous" aria-pressed="false"><span>Previous</span></button></div></div></div><div class="flex flex-wrap items-center gap-4 w-full"><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full bg-accent-1-9"></i><span class="text-sm fg-neutral-11">Basic</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full bg-accent-1-11"></i><span class="text-sm fg-neutral-11">Plus</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full bg-accent-1-12"></i><span class="text-sm fg-neutral-11">Pro</span></span></div></figcaption><p class="sr-only">Enrollments grow every month but June, to 22 in August.</p><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(43.29%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(86.58%, 100% - 1px)"></i><div class="relative h-full"><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 6.42%; --y0: 0%; --w: 9.17%; --h: 34.63%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 25%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 25%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 50%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 22.02%; --y0: 0%; --w: 9.17%; --h: 47.62%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 27.27%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 27.27%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 45.45%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 37.61%; --y0: 0%; --w: 9.17%; --h: 56.28%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 30.77%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 23.08%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 46.15%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 53.21%; --y0: 0%; --w: 9.17%; --h: 51.95%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 33.33%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 25%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 41.67%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 68.81%; --y0: 0%; --w: 9.17%; --h: 73.59%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 29.41%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 23.53%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 47.06%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 84.4%; --y0: 0%; --w: 9.17%; --h: 95.24%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 31.82%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 27.27%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 40.91%"></i></span><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-mix-tip-0" aria-label="Mar: 8: Basic 2, Plus 2, Pro 4" style="--x: 0%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 58.53%; --y: 34.63%; --anchor: --doc-chart-mix-p0"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-mix-tip-0" role="tooltip" style="--anchor: --doc-chart-mix-p0"><span class="flex flex-col gap-1"><strong class="font-semibold">March 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 2</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 2</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 4</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-mix-tip-1" aria-label="Apr: 11: Basic 3, Plus 3, Pro 5" style="--x: 18.81%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 47.62%; --anchor: --doc-chart-mix-p1"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-mix-tip-1" role="tooltip" style="--anchor: --doc-chart-mix-p1"><span class="flex flex-col gap-1"><strong class="font-semibold">April 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 5</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-mix-tip-2" aria-label="May: 13: Basic 4, Plus 3, Pro 6" style="--x: 34.41%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 56.28%; --anchor: --doc-chart-mix-p2"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-mix-tip-2" role="tooltip" style="--anchor: --doc-chart-mix-p2"><span class="flex flex-col gap-1"><strong class="font-semibold">May 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 4</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 6</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-mix-tip-3" aria-label="Jun: 12: Basic 4, Plus 3, Pro 5" style="--x: 50%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 51.95%; --anchor: --doc-chart-mix-p3"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-mix-tip-3" role="tooltip" style="--anchor: --doc-chart-mix-p3"><span class="flex flex-col gap-1"><strong class="font-semibold">June 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 4</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 5</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-mix-tip-4" aria-label="Jul: 17: Basic 5, Plus 4, Pro 8" style="--x: 65.6%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 73.59%; --anchor: --doc-chart-mix-p4"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-mix-tip-4" role="tooltip" style="--anchor: --doc-chart-mix-p4"><span class="flex flex-col gap-1"><strong class="font-semibold">July 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 5</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 4</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 8</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-mix-tip-5" aria-label="Aug: 22: Basic 7, Plus 6, Pro 9" style="--x: 81.19%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 41.47%; --y: 95.24%; --anchor: --doc-chart-mix-p5"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-mix-tip-5" role="tooltip" style="--anchor: --doc-chart-mix-p5"><span class="flex flex-col gap-1"><strong class="font-semibold">August 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 7</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 6</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 9</span></span></span></span></button></div><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 43.29%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">10</span></span><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 86.58%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">20</span></span><div class="absolute start-0 end-0 bottom-0 pb-4"><div class="relative py-4"><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 11.01%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Mar</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 26.61%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Apr</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 42.2%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">May</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 57.8%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Jun</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 73.39%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Jul</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 88.99%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Aug</span></span></div></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Mar</th><td>8: Basic 2, Plus 2, Pro 4</td></tr><tr><th class="text-sm font-medium" scope="row">Apr</th><td>11: Basic 3, Plus 3, Pro 5</td></tr><tr><th class="text-sm font-medium" scope="row">May</th><td>13: Basic 4, Plus 3, Pro 6</td></tr><tr><th class="text-sm font-medium" scope="row">Jun</th><td>12: Basic 4, Plus 3, Pro 5</td></tr><tr><th class="text-sm font-medium" scope="row">Jul</th><td>17: Basic 5, Plus 4, Pro 8</td></tr><tr><th class="text-sm font-medium" scope="row">Aug</th><td>22: Basic 7, Plus 6, Pro 9</td></tr></tbody></table></div></figure>
  <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-members-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-8" id="doc-chart-members-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Active members</h3><span class="hidden @sm:block text-sm fg-neutral-11">Daily, the last ten days</span></div><div class="flex items-center gap-4 shrink-0"><div class="hidden @md:flex items-center gap-2 shrink-0"><i class="p-1 rounded-full bg-accent-1-9"></i><span class="text-sm fg-neutral-11">Members</span></div></div></figcaption><p class="sr-only">Members held near 70 a day; Thursday's count is missing.</p><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(12.12%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(50%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(87.88%, 100% - 1px)"></i><div class="relative h-full"><i class="absolute inset-0 clip-(--shape) bg-dash fg-neutral-8" style="--shape: polygon(calc(33.33% - 0.5px) calc(34.85% + 0.87px), calc(55.56% - 0.5px) calc(57.58% + 0.87px), calc(55.56% + 0.5px) calc(57.58% - 0.87px), calc(33.33% + 0.5px) calc(34.85% - 0.87px))"></i><i class="absolute inset-0 clip-(--shape) bg-accent-1-9" style="--shape: polygon(calc(0% + 0.84px) calc(95.45% + 0.55px), calc(11.11% + 0.25px) calc(65.15% + 1.45px), calc(22.22% + 0.41px) calc(80.3% + 1.57px), calc(33.33% + 0.92px) calc(34.85% + 0.4px), calc(33.33% - 0.92px) calc(34.85% - 0.4px), calc(22.22% - 0.41px) calc(80.3% - 1.57px), calc(11.11% - 0.25px) calc(65.15% - 1.45px), calc(0% - 0.84px) calc(95.45% - 0.55px))"></i><i class="absolute inset-0 clip-(--shape) bg-accent-1-9" style="--shape: polygon(calc(55.56% + 0.89px) calc(57.58% + 0.46px), calc(66.67% + 0.21px) calc(19.7% + 1.76px), calc(77.78% + 0.21px) calc(42.42% + 1.76px), calc(88.89% + 0px) calc(4.55% + 2.16px), calc(100% - 0.89px) calc(42.42% + 0.46px), calc(100% + 0.89px) calc(42.42% - 0.46px), calc(88.89% + 0px) calc(4.55% - 2.16px), calc(77.78% - 0.21px) calc(42.42% - 1.76px), calc(66.67% - 0.21px) calc(19.7% - 1.76px), calc(55.56% - 0.89px) calc(57.58% - 0.46px))"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-0" aria-label="Sep 21: 64" style="--x: 0%; --w: 5.56%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 0%; --y: 4.55%; --anchor: --doc-chart-members-p0"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-0" role="tooltip" style="--anchor: --doc-chart-members-p0"><span class="flex items-baseline gap-3"><span>Sep 21</span><strong class="font-semibold tabular-nums">64</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-1" aria-label="Sep 22: 68" style="--x: 5.56%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 34.85%; --anchor: --doc-chart-members-p1"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-1" role="tooltip" style="--anchor: --doc-chart-members-p1"><span class="flex items-baseline gap-3"><span>Sep 22</span><strong class="font-semibold tabular-nums">68</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-2" aria-label="Sep 23: 66" style="--x: 16.67%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 19.7%; --anchor: --doc-chart-members-p2"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-2" role="tooltip" style="--anchor: --doc-chart-members-p2"><span class="flex items-baseline gap-3"><span>Sep 23</span><strong class="font-semibold tabular-nums">66</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-3" aria-label="Sep 24: 72" style="--x: 27.78%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 65.15%; --anchor: --doc-chart-members-p3"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-3" role="tooltip" style="--anchor: --doc-chart-members-p3"><span class="flex items-baseline gap-3"><span>Sep 24</span><strong class="font-semibold tabular-nums">72</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-5" aria-label="Sep 26: 69" style="--x: 50%; --w: 11.12%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 42.42%; --anchor: --doc-chart-members-p5"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-5" role="tooltip" style="--anchor: --doc-chart-members-p5"><span class="flex items-baseline gap-3"><span>Sep 26</span><strong class="font-semibold tabular-nums">69</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-6" aria-label="Sep 27: 74" style="--x: 61.12%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 80.3%; --anchor: --doc-chart-members-p6"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-6" role="tooltip" style="--anchor: --doc-chart-members-p6"><span class="flex items-baseline gap-3"><span>Sep 27</span><strong class="font-semibold tabular-nums">74</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-7" aria-label="Sep 28: 71" style="--x: 72.22%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 57.58%; --anchor: --doc-chart-members-p7"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-7" role="tooltip" style="--anchor: --doc-chart-members-p7"><span class="flex items-baseline gap-3"><span>Sep 28</span><strong class="font-semibold tabular-nums">71</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-8" aria-label="Sep 29: 76" style="--x: 83.34%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 95.45%; --anchor: --doc-chart-members-p8"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-8" role="tooltip" style="--anchor: --doc-chart-members-p8"><span class="flex items-baseline gap-3"><span>Sep 29</span><strong class="font-semibold tabular-nums">76</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-members-tip-9" aria-label="Sep 30: 71" style="--x: 94.45%; --w: 5.56%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 100%; --y: 57.58%; --anchor: --doc-chart-members-p9"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-members-tip-9" role="tooltip" style="--anchor: --doc-chart-members-p9"><span class="flex items-baseline gap-3"><span>Sep 30</span><strong class="font-semibold tabular-nums">71</strong></span></span></button></div><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 12.12%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">65</span></span><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 50%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">70</span></span><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 87.88%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">75</span></span></div><div class="pb-4"><div class="relative py-4"><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 0%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 21</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 11.11%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 22</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 22.22%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 23</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 33.33%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 24</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 44.44%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 25</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 55.56%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 26</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 66.67%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 27</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 77.78%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 28</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 88.89%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 29</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 100%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Sep 30</span></span></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Sep 21</th><td>64</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 22</th><td>68</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 23</th><td>66</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 24</th><td>72</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 25</th><td>No data</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 26</th><td>69</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 27</th><td>74</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 28</th><td>71</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 29</th><td>76</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 30</th><td>71</td></tr></tbody></table></div></figure>
  <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-price-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-8" id="doc-chart-price-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">ACME</h3><span class="hidden @sm:block text-sm fg-neutral-11">Share price over 12 days, US dollars</span></div><div class="flex items-center gap-4 shrink-0"><div class="hidden @md:flex items-center gap-2 shrink-0"><i class="p-1 rounded-full bg-success-9"></i><span class="text-sm fg-neutral-11">Close</span></div></div></figcaption><p class="sr-only">The price rose from 182.40 to 191.60 dollars.</p><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(0%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(41.05%, 100% - 1px)"></i><i class="absolute start-0 end-0 bottom-(--y) border-b border-neutral-5" style="--y: min(82.1%, 100% - 1px)"></i><div class="relative h-full"><i class="absolute inset-0 clip-(--shape) mask-fade bg-success-a5" style="--shape: polygon(0% 100%, 0% 80.3%, 2.27% 79.4%, 4.55% 77.43%, 6.82% 75.45%, 9.09% 74.55%, 11.36% 76.35%, 13.64% 80.3%, 15.91% 84.24%, 18.18% 86.04%, 20.45% 81.94%, 22.73% 72.91%, 25% 63.87%, 27.27% 59.77%, 29.54% 58.1%, 31.82% 54.44%, 34.09% 50.77%, 36.36% 49.1%, 38.63% 50.13%, 40.91% 52.39%, 43.18% 54.64%, 45.45% 55.67%, 47.73% 52.59%, 50% 45.82%, 52.28% 39.04%, 54.55% 35.96%, 56.82% 37.11%, 59.1% 39.66%, 61.37% 42.2%, 63.64% 43.35%, 65.91% 40.27%, 68.19% 33.5%, 70.46% 26.73%, 72.73% 23.65%, 75% 22.62%, 77.28% 20.36%, 79.55% 18.11%, 81.82% 17.08%, 84.09% 18.88%, 86.37% 22.83%, 88.64% 26.77%, 90.91% 28.57%, 93.18% 24.85%, 95.46% 16.67%, 97.73% 8.48%, 100% 4.76%, 100% 100%)"></i><i class="absolute inset-0 clip-(--shape) bg-success-9" style="--shape: polygon(calc(0% + 0.22px) calc(80.3% + 0.98px), calc(2.27% + 0.33px) calc(79.4% + 0.95px), calc(4.55% + 0.44px) calc(77.43% + 0.9px), calc(6.82% + 0.33px) calc(75.45% + 0.95px), calc(9.09% - 0.1px) calc(74.55% + 1.05px), calc(11.36% - 0.57px) calc(76.35% + 0.84px), calc(13.64% - 0.7px) calc(80.3% + 0.72px), calc(15.91% - 0.57px) calc(84.24% + 0.84px), calc(18.18% + 0.23px) calc(86.04% + 1.2px), calc(20.45% + 0.84px) calc(81.94% + 0.57px), calc(22.73% + 0.91px) calc(72.91% + 0.41px), calc(25% + 0.84px) calc(63.87% + 0.57px), calc(27.27% + 0.57px) calc(59.77% + 0.85px), calc(29.54% + 0.54px) calc(58.1% + 0.86px), calc(31.82% + 0.67px) calc(54.44% + 0.74px), calc(34.09% + 0.54px) calc(50.77% + 0.86px), calc(36.36% + 0.08px) calc(49.1% + 1.05px), calc(38.63% - 0.37px) calc(50.13% + 0.94px), calc(40.91% - 0.49px) calc(52.39% + 0.87px), calc(43.18% - 0.37px) calc(54.64% + 0.94px), calc(45.45% + 0.22px) calc(55.67% + 1.09px), calc(47.73% + 0.76px) calc(52.59% + 0.68px), calc(50% + 0.86px) calc(45.82% + 0.51px), calc(52.28% + 0.76px) calc(39.04% + 0.68px), calc(54.55% + 0.21px) calc(35.96% + 1.1px), calc(56.82% - 0.41px) calc(37.11% + 0.92px), calc(59.1% - 0.53px) calc(39.66% + 0.85px), calc(61.37% - 0.41px) calc(42.2% + 0.92px), calc(63.64% + 0.21px) calc(43.35% + 1.1px), calc(65.91% + 0.76px) calc(40.27% + 0.68px), calc(68.19% + 0.86px) calc(33.5% + 0.51px), calc(70.46% + 0.76px) calc(26.73% + 0.68px), calc(72.73% + 0.44px) calc(23.65% + 0.92px), calc(75% + 0.37px) calc(22.62% + 0.94px), calc(77.28% + 0.49px) calc(20.36% + 0.87px), calc(79.55% + 0.37px) calc(18.11% + 0.94px), calc(81.82% - 0.09px) calc(17.08% + 1.05px), calc(84.09% - 0.57px) calc(18.88% + 0.84px), calc(86.37% - 0.7px) calc(22.83% + 0.72px), calc(88.64% - 0.57px) calc(26.77% + 0.84px), calc(90.91% + 0.19px) calc(28.57% + 1.18px), calc(93.18% + 0.81px) calc(24.85% + 0.61px), calc(95.46% + 0.9px) calc(16.67% + 0.44px), calc(97.73% + 0.81px) calc(8.48% + 0.61px), calc(100% + 0.68px) calc(4.76% + 0.74px), calc(100% - 0.68px) calc(4.76% - 0.74px), calc(97.73% - 0.81px) calc(8.48% - 0.61px), calc(95.46% - 0.9px) calc(16.67% - 0.44px), calc(93.18% - 0.81px) calc(24.85% - 0.61px), calc(90.91% - 0.19px) calc(28.57% - 1.18px), calc(88.64% + 0.57px) calc(26.77% - 0.84px), calc(86.37% + 0.7px) calc(22.83% - 0.72px), calc(84.09% + 0.57px) calc(18.88% - 0.84px), calc(81.82% + 0.09px) calc(17.08% - 1.05px), calc(79.55% - 0.37px) calc(18.11% - 0.94px), calc(77.28% - 0.49px) calc(20.36% - 0.87px), calc(75% - 0.37px) calc(22.62% - 0.94px), calc(72.73% - 0.44px) calc(23.65% - 0.92px), calc(70.46% - 0.76px) calc(26.73% - 0.68px), calc(68.19% - 0.86px) calc(33.5% - 0.51px), calc(65.91% - 0.76px) calc(40.27% - 0.68px), calc(63.64% - 0.21px) calc(43.35% - 1.1px), calc(61.37% + 0.41px) calc(42.2% - 0.92px), calc(59.1% + 0.53px) calc(39.66% - 0.85px), calc(56.82% + 0.41px) calc(37.11% - 0.92px), calc(54.55% - 0.21px) calc(35.96% - 1.1px), calc(52.28% - 0.76px) calc(39.04% - 0.68px), calc(50% - 0.86px) calc(45.82% - 0.51px), calc(47.73% - 0.76px) calc(52.59% - 0.68px), calc(45.45% - 0.22px) calc(55.67% - 1.09px), calc(43.18% + 0.37px) calc(54.64% - 0.94px), calc(40.91% + 0.49px) calc(52.39% - 0.87px), calc(38.63% + 0.37px) calc(50.13% - 0.94px), calc(36.36% - 0.08px) calc(49.1% - 1.05px), calc(34.09% - 0.54px) calc(50.77% - 0.86px), calc(31.82% - 0.67px) calc(54.44% - 0.74px), calc(29.54% - 0.54px) calc(58.1% - 0.86px), calc(27.27% - 0.57px) calc(59.77% - 0.85px), calc(25% - 0.84px) calc(63.87% - 0.57px), calc(22.73% - 0.91px) calc(72.91% - 0.41px), calc(20.45% - 0.84px) calc(81.94% - 0.57px), calc(18.18% - 0.23px) calc(86.04% - 1.2px), calc(15.91% + 0.57px) calc(84.24% - 0.84px), calc(13.64% + 0.7px) calc(80.3% - 0.72px), calc(11.36% + 0.57px) calc(76.35% - 0.84px), calc(9.09% + 0.1px) calc(74.55% - 1.05px), calc(6.82% - 0.33px) calc(75.45% - 0.95px), calc(4.55% - 0.44px) calc(77.43% - 0.9px), calc(2.27% - 0.33px) calc(79.4% - 0.95px), calc(0% - 0.22px) calc(80.3% - 0.98px))"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-0" aria-label="Oct 1: $182.4" style="--x: 0%; --w: 4.55%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 0%; --y: 19.7%; --anchor: --doc-chart-price-p0"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-0" role="tooltip" style="--anchor: --doc-chart-price-p0"><span class="flex items-baseline gap-3"><span>Oct 1</span><strong class="font-semibold tabular-nums">$182.4</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-1" aria-label="Oct 2: $183.1" style="--x: 4.55%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 25.45%; --anchor: --doc-chart-price-p1"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-1" role="tooltip" style="--anchor: --doc-chart-price-p1"><span class="flex items-baseline gap-3"><span>Oct 2</span><strong class="font-semibold tabular-nums">$183.1</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-2" aria-label="Oct 3: $181.7" style="--x: 13.64%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 13.96%; --anchor: --doc-chart-price-p2"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-2" role="tooltip" style="--anchor: --doc-chart-price-p2"><span class="flex items-baseline gap-3"><span>Oct 3</span><strong class="font-semibold tabular-nums">$181.7</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-3" aria-label="Oct 4: $184.9" style="--x: 22.73%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 40.23%; --anchor: --doc-chart-price-p3"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-3" role="tooltip" style="--anchor: --doc-chart-price-p3"><span class="flex items-baseline gap-3"><span>Oct 4</span><strong class="font-semibold tabular-nums">$184.9</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-4" aria-label="Oct 5: $186.2" style="--x: 31.82%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 50.9%; --anchor: --doc-chart-price-p4"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-4" role="tooltip" style="--anchor: --doc-chart-price-p4"><span class="flex items-baseline gap-3"><span>Oct 5</span><strong class="font-semibold tabular-nums">$186.2</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-5" aria-label="Oct 6: $185.4" style="--x: 40.91%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 44.33%; --anchor: --doc-chart-price-p5"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-5" role="tooltip" style="--anchor: --doc-chart-price-p5"><span class="flex items-baseline gap-3"><span>Oct 6</span><strong class="font-semibold tabular-nums">$185.4</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-6" aria-label="Oct 7: $187.8" style="--x: 50%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 64.04%; --anchor: --doc-chart-price-p6"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-6" role="tooltip" style="--anchor: --doc-chart-price-p6"><span class="flex items-baseline gap-3"><span>Oct 7</span><strong class="font-semibold tabular-nums">$187.8</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-7" aria-label="Oct 8: $186.9" style="--x: 59.1%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 56.65%; --anchor: --doc-chart-price-p7"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-7" role="tooltip" style="--anchor: --doc-chart-price-p7"><span class="flex items-baseline gap-3"><span>Oct 8</span><strong class="font-semibold tabular-nums">$186.9</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-8" aria-label="Oct 9: $189.3" style="--x: 68.19%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 76.35%; --anchor: --doc-chart-price-p8"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-8" role="tooltip" style="--anchor: --doc-chart-price-p8"><span class="flex items-baseline gap-3"><span>Oct 9</span><strong class="font-semibold tabular-nums">$189.3</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-9" aria-label="Oct 10: $190.1" style="--x: 77.28%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 82.92%; --anchor: --doc-chart-price-p9"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-9" role="tooltip" style="--anchor: --doc-chart-price-p9"><span class="flex items-baseline gap-3"><span>Oct 10</span><strong class="font-semibold tabular-nums">$190.1</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-10" aria-label="Oct 11: $188.7" style="--x: 86.37%; --w: 9.09%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 71.43%; --anchor: --doc-chart-price-p10"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-10" role="tooltip" style="--anchor: --doc-chart-price-p10"><span class="flex items-baseline gap-3"><span>Oct 11</span><strong class="font-semibold tabular-nums">$188.7</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-price-tip-11" aria-label="Oct 12: $191.6" style="--x: 95.46%; --w: 4.55%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 100%; --y: 95.24%; --anchor: --doc-chart-price-p11"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-success-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-price-tip-11" role="tooltip" style="--anchor: --doc-chart-price-p11"><span class="flex items-baseline gap-3"><span>Oct 12</span><strong class="font-semibold tabular-nums">$191.6</strong></span></span></button></div><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 41.05%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">$185</span></span><span class="absolute start-0 bottom-(--y) h-0 flex items-center pointer-events-none ms-6" style="--y: 82.1%"><span class="px-1 py-1 rounded-xs bg-neutral-3 text-sm leading-none fg-neutral-11 tabular-nums whitespace-nowrap">$190</span></span></div><div class="pb-4"><div class="relative py-4"><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 0%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 1</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 9.09%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 2</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 18.18%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 3</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 27.27%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 4</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 36.36%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 5</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 45.45%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 6</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 54.55%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 7</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 63.64%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 8</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center flex" style="--x: 72.73%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 9</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 81.82%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 10</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden @md:flex" style="--x: 90.91%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 11</span></span><span class="absolute start-(--x) top-0 bottom-0 w-0 items-center justify-center hidden" style="--x: 100%"><span class="px-1 py-1 rounded-xs text-sm leading-none tabular-nums whitespace-nowrap bg-neutral-3 fg-neutral-11">Oct 12</span></span></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Oct 1</th><td>$182.4</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 2</th><td>$183.1</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 3</th><td>$181.7</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 4</th><td>$184.9</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 5</th><td>$186.2</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 6</th><td>$185.4</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 7</th><td>$187.8</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 8</th><td>$186.9</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 9</th><td>$189.3</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 10</th><td>$190.1</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 11</th><td>$188.7</td></tr><tr><th class="text-sm font-medium" scope="row">Oct 12</th><td>$191.6</td></tr></tbody></table></div></figure>
  <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-temp-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-8" id="doc-chart-temp-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Forecast</h3><span class="hidden @sm:block text-sm fg-neutral-11">The next five days, °C</span></div><div class="flex items-center gap-4 shrink-0"><div class="hidden @md:flex items-center gap-2 shrink-0"><i class="p-1 rounded-full bg-accent-1-9"></i><span class="text-sm fg-neutral-11">Low to high</span></div></div></figcaption><div class="grid gap-1 px-6 pb-6" aria-hidden="true"><div class="flex items-center gap-3 py-1 -mx-3 px-3 rounded-sm bg-neutral-2"><span class="w-1/5 min-w-0 truncate fg-accent-1-12" aria-current="date">Mon</span><span class="min-w-8 shrink-0 text-end tabular-nums">−2°</span><span class="relative grow h-mark rounded-full bg-neutral-3"><i class="absolute start-(--lo) w-(--span) h-full rounded-full bg-accent-1-9" style="--lo: 15.91%; --span: 45.45%"></i></span><span class="min-w-8 shrink-0 tabular-nums">6°</span></div><div class="flex items-center gap-3 py-1"><span class="w-1/5 min-w-0 truncate">Tue</span><span class="min-w-8 shrink-0 text-end tabular-nums">1°</span><span class="relative grow h-mark rounded-full bg-neutral-3"><i class="absolute start-(--lo) w-(--span) h-full rounded-full bg-accent-1-9" style="--lo: 32.95%; --span: 45.46%"></i></span><span class="min-w-8 shrink-0 tabular-nums">9°</span></div><div class="flex items-center gap-3 py-1"><span class="w-1/5 min-w-0 truncate">Wed</span><span class="min-w-8 shrink-0 text-end tabular-nums">3°</span><span class="relative grow h-mark rounded-full bg-neutral-3"><i class="absolute start-(--lo) w-(--span) h-full rounded-full bg-accent-1-9" style="--lo: 44.32%; --span: 51.13%"></i></span><span class="min-w-8 shrink-0 tabular-nums">12°</span></div><div class="flex items-center gap-3 py-1"><span class="w-1/5 min-w-0 truncate">Thu</span><span class="min-w-8 shrink-0 text-end tabular-nums">0°</span><span class="relative grow h-mark rounded-full bg-neutral-3"><i class="absolute start-(--lo) w-(--span) h-full rounded-full bg-accent-1-9" style="--lo: 27.27%; --span: 39.78%"></i></span><span class="min-w-8 shrink-0 tabular-nums">7°</span></div><div class="flex items-center gap-3 py-1"><span class="w-1/5 min-w-0 truncate">Fri</span><span class="min-w-8 shrink-0 text-end tabular-nums">−4°</span><span class="relative grow h-mark rounded-full bg-neutral-3"><i class="absolute start-(--lo) w-(--span) h-full rounded-full bg-accent-1-9" style="--lo: 4.55%; --span: 39.77%"></i></span><span class="min-w-8 shrink-0 tabular-nums">3°</span></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row" aria-current="date">Mon</th><td>−2° to 6°</td></tr><tr><th class="text-sm font-medium" scope="row">Tue</th><td>1° to 9°</td></tr><tr><th class="text-sm font-medium" scope="row">Wed</th><td>3° to 12°</td></tr><tr><th class="text-sm font-medium" scope="row">Thu</th><td>0° to 7°</td></tr><tr><th class="text-sm font-medium" scope="row">Fri</th><td>−4° to 3°</td></tr></tbody></table></div></figure>
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-8">
    <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-snap-rev-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-4" id="doc-chart-snap-rev-caption"><div class="flex flex-col gap-1 min-w-0"><span class="text-sm fg-neutral-11">Revenue</span><span class="text-3xl font-display font-extrabold tracking-tight tabular-nums">€48k</span><span class="text-sm fg-neutral-11">June</span></div></figcaption><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><div class="relative h-full"><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 6.42%; --y0: 0%; --w: 9.17%; --h: 66.67%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 22.02%; --y0: 0%; --w: 9.17%; --h: 79.17%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 37.61%; --y0: 0%; --w: 9.17%; --h: 72.92%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 53.21%; --y0: 0%; --w: 9.17%; --h: 85.42%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 68.81%; --y0: 0%; --w: 9.17%; --h: 95.83%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm bg-accent-1-9" style="--x: 84.4%; --y0: 0%; --w: 9.17%; --h: 100%"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-rev-tip-0" aria-label="Jan: €32k" style="--x: 0%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 58.53%; --y: 66.67%; --anchor: --doc-chart-snap-rev-p0"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-rev-tip-0" role="tooltip" style="--anchor: --doc-chart-snap-rev-p0"><span class="flex items-baseline gap-3"><span>Jan</span><strong class="font-semibold tabular-nums">€32k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-rev-tip-1" aria-label="Feb: €38k" style="--x: 18.81%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 79.17%; --anchor: --doc-chart-snap-rev-p1"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-rev-tip-1" role="tooltip" style="--anchor: --doc-chart-snap-rev-p1"><span class="flex items-baseline gap-3"><span>Feb</span><strong class="font-semibold tabular-nums">€38k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-rev-tip-2" aria-label="Mar: €35k" style="--x: 34.41%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 72.92%; --anchor: --doc-chart-snap-rev-p2"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-rev-tip-2" role="tooltip" style="--anchor: --doc-chart-snap-rev-p2"><span class="flex items-baseline gap-3"><span>Mar</span><strong class="font-semibold tabular-nums">€35k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-rev-tip-3" aria-label="Apr: €41k" style="--x: 50%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 85.42%; --anchor: --doc-chart-snap-rev-p3"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-rev-tip-3" role="tooltip" style="--anchor: --doc-chart-snap-rev-p3"><span class="flex items-baseline gap-3"><span>Apr</span><strong class="font-semibold tabular-nums">€41k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-rev-tip-4" aria-label="May: €46k" style="--x: 65.6%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 95.83%; --anchor: --doc-chart-snap-rev-p4"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-rev-tip-4" role="tooltip" style="--anchor: --doc-chart-snap-rev-p4"><span class="flex items-baseline gap-3"><span>May</span><strong class="font-semibold tabular-nums">€46k</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-rev-tip-5" aria-label="Jun: €48k" style="--x: 81.19%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 41.47%; --y: 100%; --anchor: --doc-chart-snap-rev-p5"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-rev-tip-5" role="tooltip" style="--anchor: --doc-chart-snap-rev-p5"><span class="flex items-baseline gap-3"><span>Jun</span><strong class="font-semibold tabular-nums">€48k</strong></span></span></button></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Jan</th><td>€32k</td></tr><tr><th class="text-sm font-medium" scope="row">Feb</th><td>€38k</td></tr><tr><th class="text-sm font-medium" scope="row">Mar</th><td>€35k</td></tr><tr><th class="text-sm font-medium" scope="row">Apr</th><td>€41k</td></tr><tr><th class="text-sm font-medium" scope="row">May</th><td>€46k</td></tr><tr><th class="text-sm font-medium" scope="row">Jun</th><td>€48k</td></tr></tbody></table></div></figure>
    <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-snap-hist-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-4" id="doc-chart-snap-hist-caption"><div class="flex flex-col gap-1 min-w-0"><span class="text-sm fg-neutral-11">Session duration</span><span class="text-3xl font-display font-extrabold tracking-tight tabular-nums">256</span><span class="text-sm fg-neutral-11">Total sessions</span></div></figcaption><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><div class="relative h-full"><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 0%; --y0: 0%; --w: 7.9%; --h: 4.35%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 8.37%; --y0: 0%; --w: 7.9%; --h: 15.22%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 16.75%; --y0: 0%; --w: 7.9%; --h: 32.61%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 25.12%; --y0: 0%; --w: 7.9%; --h: 58.7%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 33.49%; --y0: 0%; --w: 7.9%; --h: 82.61%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 41.86%; --y0: 0%; --w: 7.9%; --h: 100%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 50.24%; --y0: 0%; --w: 7.9%; --h: 86.96%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 58.61%; --y0: 0%; --w: 7.9%; --h: 67.39%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 66.98%; --y0: 0%; --w: 7.9%; --h: 50%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 75.36%; --y0: 0%; --w: 7.9%; --h: 30.43%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 83.73%; --y0: 0%; --w: 7.9%; --h: 17.39%"></i><i class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-xs rounded-se-xs bg-accent-1-9" style="--x: 92.1%; --y0: 0%; --w: 7.9%; --h: 8.7%"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-0" aria-label="0–3: 2" style="--x: 0%; --w: 8.14%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 48.56%; --y: 4.35%; --anchor: --doc-chart-snap-hist-p0"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-0" role="tooltip" style="--anchor: --doc-chart-snap-hist-p0"><span class="flex items-baseline gap-3"><span>0–3</span><strong class="font-semibold tabular-nums">2</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-1" aria-label="3–6: 7" style="--x: 8.14%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 15.22%; --anchor: --doc-chart-snap-hist-p1"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-1" role="tooltip" style="--anchor: --doc-chart-snap-hist-p1"><span class="flex items-baseline gap-3"><span>3–6</span><strong class="font-semibold tabular-nums">7</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-2" aria-label="6–9: 15" style="--x: 16.51%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 32.61%; --anchor: --doc-chart-snap-hist-p2"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-2" role="tooltip" style="--anchor: --doc-chart-snap-hist-p2"><span class="flex items-baseline gap-3"><span>6–9</span><strong class="font-semibold tabular-nums">15</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-3" aria-label="9–12: 27" style="--x: 24.89%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 58.7%; --anchor: --doc-chart-snap-hist-p3"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-3" role="tooltip" style="--anchor: --doc-chart-snap-hist-p3"><span class="flex items-baseline gap-3"><span>9–12</span><strong class="font-semibold tabular-nums">27</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-4" aria-label="12–15: 38" style="--x: 33.25%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 82.61%; --anchor: --doc-chart-snap-hist-p4"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-4" role="tooltip" style="--anchor: --doc-chart-snap-hist-p4"><span class="flex items-baseline gap-3"><span>12–15</span><strong class="font-semibold tabular-nums">38</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-5" aria-label="15–18: 46" style="--x: 41.63%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 100%; --anchor: --doc-chart-snap-hist-p5"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-5" role="tooltip" style="--anchor: --doc-chart-snap-hist-p5"><span class="flex items-baseline gap-3"><span>15–18</span><strong class="font-semibold tabular-nums">46</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-6" aria-label="18–21: 40" style="--x: 50%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 86.96%; --anchor: --doc-chart-snap-hist-p6"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-6" role="tooltip" style="--anchor: --doc-chart-snap-hist-p6"><span class="flex items-baseline gap-3"><span>18–21</span><strong class="font-semibold tabular-nums">40</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-7" aria-label="21–24: 31" style="--x: 58.38%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 67.39%; --anchor: --doc-chart-snap-hist-p7"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-7" role="tooltip" style="--anchor: --doc-chart-snap-hist-p7"><span class="flex items-baseline gap-3"><span>21–24</span><strong class="font-semibold tabular-nums">31</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-8" aria-label="24–27: 23" style="--x: 66.75%; --w: 8.37%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 50%; --anchor: --doc-chart-snap-hist-p8"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-8" role="tooltip" style="--anchor: --doc-chart-snap-hist-p8"><span class="flex items-baseline gap-3"><span>24–27</span><strong class="font-semibold tabular-nums">23</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-9" aria-label="27–30: 14" style="--x: 75.12%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.97%; --y: 30.43%; --anchor: --doc-chart-snap-hist-p9"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-9" role="tooltip" style="--anchor: --doc-chart-snap-hist-p9"><span class="flex items-baseline gap-3"><span>27–30</span><strong class="font-semibold tabular-nums">14</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-10" aria-label="30–33: 8" style="--x: 83.49%; --w: 8.38%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.03%; --y: 17.39%; --anchor: --doc-chart-snap-hist-p10"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-10" role="tooltip" style="--anchor: --doc-chart-snap-hist-p10"><span class="flex items-baseline gap-3"><span>30–33</span><strong class="font-semibold tabular-nums">8</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-hist-tip-11" aria-label="33–36: 4" style="--x: 91.87%; --w: 8.13%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 51.44%; --y: 8.7%; --anchor: --doc-chart-snap-hist-p11"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-hist-tip-11" role="tooltip" style="--anchor: --doc-chart-snap-hist-p11"><span class="flex items-baseline gap-3"><span>33–36</span><strong class="font-semibold tabular-nums">4</strong></span></span></button></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">0–3</th><td>2</td></tr><tr><th class="text-sm font-medium" scope="row">3–6</th><td>7</td></tr><tr><th class="text-sm font-medium" scope="row">6–9</th><td>15</td></tr><tr><th class="text-sm font-medium" scope="row">9–12</th><td>27</td></tr><tr><th class="text-sm font-medium" scope="row">12–15</th><td>38</td></tr><tr><th class="text-sm font-medium" scope="row">15–18</th><td>46</td></tr><tr><th class="text-sm font-medium" scope="row">18–21</th><td>40</td></tr><tr><th class="text-sm font-medium" scope="row">21–24</th><td>31</td></tr><tr><th class="text-sm font-medium" scope="row">24–27</th><td>23</td></tr><tr><th class="text-sm font-medium" scope="row">27–30</th><td>14</td></tr><tr><th class="text-sm font-medium" scope="row">30–33</th><td>8</td></tr><tr><th class="text-sm font-medium" scope="row">33–36</th><td>4</td></tr></tbody></table></div></figure>
    <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-snap-mix-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-4" id="doc-chart-snap-mix-caption"><div class="flex flex-col gap-1 min-w-0"><span class="text-sm fg-neutral-11">Enrollment mix</span><span class="text-3xl font-display font-extrabold tracking-tight tabular-nums">22</span><span class="text-sm fg-neutral-11">Latest month</span></div></figcaption><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><div class="relative h-full"><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 6.42%; --y0: 0%; --w: 9.17%; --h: 36.36%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 25%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 25%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 50%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 22.02%; --y0: 0%; --w: 9.17%; --h: 50%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 27.27%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 27.27%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 45.45%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 37.61%; --y0: 0%; --w: 9.17%; --h: 59.09%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 30.77%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 23.08%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 46.15%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 53.21%; --y0: 0%; --w: 9.17%; --h: 54.55%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 33.33%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 25%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 41.67%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 68.81%; --y0: 0%; --w: 9.17%; --h: 77.27%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 29.41%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 23.53%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 47.06%"></i></span><span class="absolute start-(--x) bottom-(--y0) w-(--w) h-(--h) rounded-ss-sm rounded-se-sm overflow-hidden flex flex-col-reverse" style="--x: 84.4%; --y0: 0%; --w: 9.17%; --h: 100%"><i class="shrink-0 h-(--h) bg-accent-1-9" style="--h: 31.82%"></i><i class="shrink-0 h-(--h) bg-accent-1-11" style="--h: 27.27%"></i><i class="shrink-0 h-(--h) bg-accent-1-12" style="--h: 40.91%"></i></span><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mix-tip-0" aria-label="Mar: 8: Basic 2, Plus 2, Pro 4" style="--x: 0%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 58.53%; --y: 36.36%; --anchor: --doc-chart-snap-mix-p0"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mix-tip-0" role="tooltip" style="--anchor: --doc-chart-snap-mix-p0"><span class="flex flex-col gap-1"><strong class="font-semibold">March 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 2</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 2</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 4</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mix-tip-1" aria-label="Apr: 11: Basic 3, Plus 3, Pro 5" style="--x: 18.81%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 50%; --anchor: --doc-chart-snap-mix-p1"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mix-tip-1" role="tooltip" style="--anchor: --doc-chart-snap-mix-p1"><span class="flex flex-col gap-1"><strong class="font-semibold">April 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 5</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mix-tip-2" aria-label="May: 13: Basic 4, Plus 3, Pro 6" style="--x: 34.41%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 59.09%; --anchor: --doc-chart-snap-mix-p2"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mix-tip-2" role="tooltip" style="--anchor: --doc-chart-snap-mix-p2"><span class="flex flex-col gap-1"><strong class="font-semibold">May 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 4</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 6</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mix-tip-3" aria-label="Jun: 12: Basic 4, Plus 3, Pro 5" style="--x: 50%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 54.55%; --anchor: --doc-chart-snap-mix-p3"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mix-tip-3" role="tooltip" style="--anchor: --doc-chart-snap-mix-p3"><span class="flex flex-col gap-1"><strong class="font-semibold">June 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 4</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 3</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 5</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mix-tip-4" aria-label="Jul: 17: Basic 5, Plus 4, Pro 8" style="--x: 65.6%; --w: 15.6%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 77.27%; --anchor: --doc-chart-snap-mix-p4"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mix-tip-4" role="tooltip" style="--anchor: --doc-chart-snap-mix-p4"><span class="flex flex-col gap-1"><strong class="font-semibold">July 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 5</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 4</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 8</span></span></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mix-tip-5" aria-label="Aug: 22: Basic 7, Plus 6, Pro 9" style="--x: 81.19%; --w: 18.81%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 41.47%; --y: 100%; --anchor: --doc-chart-snap-mix-p5"></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mix-tip-5" role="tooltip" style="--anchor: --doc-chart-snap-mix-p5"><span class="flex flex-col gap-1"><strong class="font-semibold">August 2026</strong><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-9"></i><span class="tabular-nums">Basic: 7</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-11"></i><span class="tabular-nums">Plus: 6</span></span><span class="flex items-center gap-2"><i class="shrink-0 p-1 rounded-full border border-neutral-8 bg-accent-1-12"></i><span class="tabular-nums">Pro: 9</span></span></span></span></button></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Mar</th><td>8: Basic 2, Plus 2, Pro 4</td></tr><tr><th class="text-sm font-medium" scope="row">Apr</th><td>11: Basic 3, Plus 3, Pro 5</td></tr><tr><th class="text-sm font-medium" scope="row">May</th><td>13: Basic 4, Plus 3, Pro 6</td></tr><tr><th class="text-sm font-medium" scope="row">Jun</th><td>12: Basic 4, Plus 3, Pro 5</td></tr><tr><th class="text-sm font-medium" scope="row">Jul</th><td>17: Basic 5, Plus 4, Pro 8</td></tr><tr><th class="text-sm font-medium" scope="row">Aug</th><td>22: Basic 7, Plus 6, Pro 9</td></tr></tbody></table></div></figure>
    <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-snap-mem-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-4" id="doc-chart-snap-mem-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Members</h3></div></figcaption><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><div class="relative h-full"><i class="absolute inset-0 clip-(--shape) bg-dash fg-neutral-8" style="--shape: polygon(calc(33.33% - 0.53px) calc(33.33% + 0.85px), calc(55.56% - 0.53px) calc(58.33% + 0.85px), calc(55.56% + 0.53px) calc(58.33% - 0.85px), calc(33.33% + 0.53px) calc(33.33% - 0.85px))"></i><i class="absolute inset-0 clip-(--shape) bg-accent-1-9" style="--shape: polygon(calc(0% + 0.86px) calc(100% + 0.51px), calc(11.11% + 0.26px) calc(66.67% + 1.53px), calc(22.22% + 0.42px) calc(83.33% + 1.66px), calc(33.33% + 0.93px) calc(33.33% + 0.37px), calc(33.33% - 0.93px) calc(33.33% - 0.37px), calc(22.22% - 0.42px) calc(83.33% - 1.66px), calc(11.11% - 0.26px) calc(66.67% - 1.53px), calc(0% - 0.86px) calc(100% - 0.51px))"></i><i class="absolute inset-0 clip-(--shape) bg-accent-1-9" style="--shape: polygon(calc(55.56% + 0.9px) calc(58.33% + 0.43px), calc(66.67% + 0.21px) calc(16.67% + 1.88px), calc(77.78% + 0.21px) calc(41.67% + 1.88px), calc(88.89% + 0px) calc(0% + 2.33px), calc(100% - 0.9px) calc(41.67% + 0.43px), calc(100% + 0.9px) calc(41.67% - 0.43px), calc(88.89% + 0px) calc(0% - 2.33px), calc(77.78% - 0.21px) calc(41.67% - 1.88px), calc(66.67% - 0.21px) calc(16.67% - 1.88px), calc(55.56% - 0.9px) calc(58.33% - 0.43px))"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-0" aria-label="Sep 21: 64" style="--x: 0%; --w: 5.56%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 0%; --y: 0%; --anchor: --doc-chart-snap-mem-p0"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-0" role="tooltip" style="--anchor: --doc-chart-snap-mem-p0"><span class="flex items-baseline gap-3"><span>Sep 21</span><strong class="font-semibold tabular-nums">64</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-1" aria-label="Sep 22: 68" style="--x: 5.56%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 33.33%; --anchor: --doc-chart-snap-mem-p1"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-1" role="tooltip" style="--anchor: --doc-chart-snap-mem-p1"><span class="flex items-baseline gap-3"><span>Sep 22</span><strong class="font-semibold tabular-nums">68</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-2" aria-label="Sep 23: 66" style="--x: 16.67%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 16.67%; --anchor: --doc-chart-snap-mem-p2"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-2" role="tooltip" style="--anchor: --doc-chart-snap-mem-p2"><span class="flex items-baseline gap-3"><span>Sep 23</span><strong class="font-semibold tabular-nums">66</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-3" aria-label="Sep 24: 72" style="--x: 27.78%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 66.67%; --anchor: --doc-chart-snap-mem-p3"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-3" role="tooltip" style="--anchor: --doc-chart-snap-mem-p3"><span class="flex items-baseline gap-3"><span>Sep 24</span><strong class="font-semibold tabular-nums">72</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-5" aria-label="Sep 26: 69" style="--x: 50%; --w: 11.12%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 41.67%; --anchor: --doc-chart-snap-mem-p5"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-5" role="tooltip" style="--anchor: --doc-chart-snap-mem-p5"><span class="flex items-baseline gap-3"><span>Sep 26</span><strong class="font-semibold tabular-nums">69</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-6" aria-label="Sep 27: 74" style="--x: 61.12%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 83.33%; --anchor: --doc-chart-snap-mem-p6"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-6" role="tooltip" style="--anchor: --doc-chart-snap-mem-p6"><span class="flex items-baseline gap-3"><span>Sep 27</span><strong class="font-semibold tabular-nums">74</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-7" aria-label="Sep 28: 71" style="--x: 72.22%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 58.33%; --anchor: --doc-chart-snap-mem-p7"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-7" role="tooltip" style="--anchor: --doc-chart-snap-mem-p7"><span class="flex items-baseline gap-3"><span>Sep 28</span><strong class="font-semibold tabular-nums">71</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-8" aria-label="Sep 29: 76" style="--x: 83.34%; --w: 11.11%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 100%; --anchor: --doc-chart-snap-mem-p8"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-8" role="tooltip" style="--anchor: --doc-chart-snap-mem-p8"><span class="flex items-baseline gap-3"><span>Sep 29</span><strong class="font-semibold tabular-nums">76</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-mem-tip-9" aria-label="Sep 30: 71" style="--x: 94.45%; --w: 5.56%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 100%; --y: 58.33%; --anchor: --doc-chart-snap-mem-p9"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-mem-tip-9" role="tooltip" style="--anchor: --doc-chart-snap-mem-p9"><span class="flex items-baseline gap-3"><span>Sep 30</span><strong class="font-semibold tabular-nums">71</strong></span></span></button></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Sep 21</th><td>64</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 22</th><td>68</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 23</th><td>66</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 24</th><td>72</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 25</th><td>No data</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 26</th><td>69</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 27</th><td>74</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 28</th><td>71</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 29</th><td>76</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 30</th><td>71</td></tr></tbody></table></div></figure>
    <figure class="@container relative flex flex-col min-w-0 rounded-md border border-neutral-2 bg-neutral-1 overflow-hidden" aria-labelledby="doc-chart-snap-caption"><figcaption class="flex flex-wrap items-start justify-between gap-4 px-6 pt-6 pb-4" id="doc-chart-snap-caption"><div class="flex flex-col gap-1 min-w-0"><h3 class="text-lg font-semibold">Enrollments</h3></div></figcaption><div class="relative overflow-clip aspect-video grow" aria-hidden="true"><div class="relative h-full"><i class="absolute inset-0 clip-(--shape) mask-fade bg-accent-1-a5" style="--shape: polygon(0% 100%, 0% 0%, 2.38% 0.38%, 4.76% 1.37%, 7.14% 2.72%, 9.53% 4.18%, 11.91% 5.53%, 14.29% 6.52%, 16.67% 6.9%, 19.05% 7.28%, 21.43% 8.27%, 23.81% 9.61%, 26.19% 11.08%, 28.57% 12.42%, 30.95% 13.41%, 33.33% 13.79%, 35.71% 14.17%, 38.09% 15.16%, 40.47% 16.51%, 42.86% 17.97%, 45.24% 19.32%, 47.62% 20.31%, 50% 20.69%, 52.38% 20.88%, 54.76% 21.37%, 57.14% 22.05%, 59.53% 22.78%, 61.91% 23.46%, 64.29% 23.95%, 66.67% 24.14%, 69.05% 24.14%, 71.43% 24.14%, 73.81% 24.14%, 76.19% 24.14%, 78.57% 24.14%, 80.95% 24.14%, 83.33% 24.14%, 85.71% 23.95%, 88.09% 23.46%, 90.47% 22.78%, 92.86% 22.05%, 95.24% 21.37%, 97.62% 20.88%, 100% 20.69%, 100% 100%)"></i><i class="absolute inset-0 clip-(--shape) bg-accent-1-9" style="--shape: polygon(calc(0% - 0.09px) calc(0% + 1px), calc(2.38% - 0.16px) calc(0.38% + 0.99px), calc(4.76% - 0.27px) calc(1.37% + 0.96px), calc(7.14% - 0.32px) calc(2.72% + 0.95px), calc(9.53% - 0.32px) calc(4.18% + 0.95px), calc(11.91% - 0.27px) calc(5.53% + 0.96px), calc(14.29% - 0.16px) calc(6.52% + 0.99px), calc(16.67% - 0.09px) calc(6.9% + 1px), calc(19.05% - 0.16px) calc(7.28% + 0.99px), calc(21.43% - 0.27px) calc(8.27% + 0.96px), calc(23.81% - 0.32px) calc(9.61% + 0.95px), calc(26.19% - 0.32px) calc(11.08% + 0.95px), calc(28.57% - 0.27px) calc(12.42% + 0.96px), calc(30.95% - 0.16px) calc(13.41% + 0.99px), calc(33.33% - 0.09px) calc(13.79% + 1px), calc(35.71% - 0.16px) calc(14.17% + 0.99px), calc(38.09% - 0.27px) calc(15.16% + 0.96px), calc(40.47% - 0.32px) calc(16.51% + 0.95px), calc(42.86% - 0.32px) calc(17.97% + 0.95px), calc(45.24% - 0.27px) calc(19.32% + 0.96px), calc(47.62% - 0.16px) calc(20.31% + 0.99px), calc(50% - 0.07px) calc(20.69% + 1px), calc(52.38% - 0.08px) calc(20.88% + 1px), calc(54.76% - 0.14px) calc(21.37% + 0.99px), calc(57.14% - 0.16px) calc(22.05% + 0.99px), calc(59.53% - 0.16px) calc(22.78% + 0.99px), calc(61.91% - 0.14px) calc(23.46% + 0.99px), calc(64.29% - 0.08px) calc(23.95% + 1px), calc(66.67% - 0.02px) calc(24.14% + 1px), calc(69.05% + 0px) calc(24.14% + 1px), calc(71.43% + 0px) calc(24.14% + 1px), calc(73.81% + 0px) calc(24.14% + 1px), calc(76.19% + 0px) calc(24.14% + 1px), calc(78.57% + 0px) calc(24.14% + 1px), calc(80.95% + 0px) calc(24.14% + 1px), calc(83.33% + 0.02px) calc(24.14% + 1px), calc(85.71% + 0.08px) calc(23.95% + 1px), calc(88.09% + 0.14px) calc(23.46% + 0.99px), calc(90.47% + 0.16px) calc(22.78% + 0.99px), calc(92.86% + 0.16px) calc(22.05% + 0.99px), calc(95.24% + 0.14px) calc(21.37% + 0.99px), calc(97.62% + 0.08px) calc(20.88% + 1px), calc(100% + 0.05px) calc(20.69% + 1px), calc(100% - 0.05px) calc(20.69% - 1px), calc(97.62% - 0.08px) calc(20.88% - 1px), calc(95.24% - 0.14px) calc(21.37% - 0.99px), calc(92.86% - 0.16px) calc(22.05% - 0.99px), calc(90.47% - 0.16px) calc(22.78% - 0.99px), calc(88.09% - 0.14px) calc(23.46% - 0.99px), calc(85.71% - 0.08px) calc(23.95% - 1px), calc(83.33% - 0.02px) calc(24.14% - 1px), calc(80.95% + 0px) calc(24.14% - 1px), calc(78.57% + 0px) calc(24.14% - 1px), calc(76.19% + 0px) calc(24.14% - 1px), calc(73.81% + 0px) calc(24.14% - 1px), calc(71.43% + 0px) calc(24.14% - 1px), calc(69.05% + 0px) calc(24.14% - 1px), calc(66.67% + 0.02px) calc(24.14% - 1px), calc(64.29% + 0.08px) calc(23.95% - 1px), calc(61.91% + 0.14px) calc(23.46% - 0.99px), calc(59.53% + 0.16px) calc(22.78% - 0.99px), calc(57.14% + 0.16px) calc(22.05% - 0.99px), calc(54.76% + 0.14px) calc(21.37% - 0.99px), calc(52.38% + 0.08px) calc(20.88% - 1px), calc(50% + 0.07px) calc(20.69% - 1px), calc(47.62% + 0.16px) calc(20.31% - 0.99px), calc(45.24% + 0.27px) calc(19.32% - 0.96px), calc(42.86% + 0.32px) calc(17.97% - 0.95px), calc(40.47% + 0.32px) calc(16.51% - 0.95px), calc(38.09% + 0.27px) calc(15.16% - 0.96px), calc(35.71% + 0.16px) calc(14.17% - 0.99px), calc(33.33% + 0.09px) calc(13.79% - 1px), calc(30.95% + 0.16px) calc(13.41% - 0.99px), calc(28.57% + 0.27px) calc(12.42% - 0.96px), calc(26.19% + 0.32px) calc(11.08% - 0.95px), calc(23.81% + 0.32px) calc(9.61% - 0.95px), calc(21.43% + 0.27px) calc(8.27% - 0.96px), calc(19.05% + 0.16px) calc(7.28% - 0.99px), calc(16.67% + 0.09px) calc(6.9% - 1px), calc(14.29% + 0.16px) calc(6.52% - 0.99px), calc(11.91% + 0.27px) calc(5.53% - 0.96px), calc(9.53% + 0.32px) calc(4.18% - 0.95px), calc(7.14% + 0.32px) calc(2.72% - 0.95px), calc(4.76% + 0.27px) calc(1.37% - 0.96px), calc(2.38% + 0.16px) calc(0.38% - 0.99px), calc(0% + 0.09px) calc(0% - 1px))"></i><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-0" aria-label="Sep 21: 29" style="--x: 0%; --w: 8.34%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 0%; --y: 100%; --anchor: --doc-chart-snap-p0"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-0" role="tooltip" style="--anchor: --doc-chart-snap-p0"><span class="flex items-baseline gap-3"><span>Sep 21</span><strong class="font-semibold tabular-nums">29</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-1" aria-label="Sep 22: 27" style="--x: 8.34%; --w: 16.67%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 93.1%; --anchor: --doc-chart-snap-p1"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-1" role="tooltip" style="--anchor: --doc-chart-snap-p1"><span class="flex items-baseline gap-3"><span>Sep 22</span><strong class="font-semibold tabular-nums">27</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-2" aria-label="Sep 23: 25" style="--x: 25%; --w: 16.67%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 86.21%; --anchor: --doc-chart-snap-p2"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-2" role="tooltip" style="--anchor: --doc-chart-snap-p2"><span class="flex items-baseline gap-3"><span>Sep 23</span><strong class="font-semibold tabular-nums">25</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-3" aria-label="Sep 24: 23" style="--x: 41.67%; --w: 16.67%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50%; --y: 79.31%; --anchor: --doc-chart-snap-p3"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-3" role="tooltip" style="--anchor: --doc-chart-snap-p3"><span class="flex items-baseline gap-3"><span>Sep 24</span><strong class="font-semibold tabular-nums">23</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-4" aria-label="Sep 25: 22" style="--x: 58.34%; --w: 16.67%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 50.02%; --y: 75.86%; --anchor: --doc-chart-snap-p4"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-4" role="tooltip" style="--anchor: --doc-chart-snap-p4"><span class="flex items-baseline gap-3"><span>Sep 25</span><strong class="font-semibold tabular-nums">22</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-5" aria-label="Sep 26: 22" style="--x: 75%; --w: 16.66%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 49.98%; --y: 75.86%; --anchor: --doc-chart-snap-p5"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-5" role="tooltip" style="--anchor: --doc-chart-snap-p5"><span class="flex items-baseline gap-3"><span>Sep 26</span><strong class="font-semibold tabular-nums">22</strong></span></span></button><button class="group absolute top-0 bottom-0 start-(--x) w-(--w) z-10 p-0 border-0 rounded-none bg-transparent cursor-default interest-delay-0" type="button" tabindex="-1" interestfor="doc-chart-snap-tip-6" aria-label="Sep 27: 23" style="--x: 91.67%; --w: 8.34%"><span class="absolute start-(--x) bottom-(--y) w-0 h-0 flex items-center justify-center anchor-name-(--anchor)" style="--x: 100%; --y: 79.31%; --anchor: --doc-chart-snap-p6"><i class="shrink-0 p-1 rounded-full border-2 border-neutral-1 opacity-0 group-hover:opacity-100 transition bg-accent-1-9"></i></span><span class="anchor-top-center position-anchor-(--anchor) px-3 py-2 rounded-sm bg-neutral-12 fg-neutral-1 border-0 shadow-md text-sm whitespace-nowrap pointer-events-none" popover="hint" id="doc-chart-snap-tip-6" role="tooltip" style="--anchor: --doc-chart-snap-p6"><span class="flex items-baseline gap-3"><span>Sep 27</span><strong class="font-semibold tabular-nums">23</strong></span></span></button></div></div><div class="sr-only"><table><tbody><tr><th class="text-sm font-medium" scope="row">Sep 21</th><td>29</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 22</th><td>27</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 23</th><td>25</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 24</th><td>23</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 25</th><td>22</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 26</th><td>22</td></tr><tr><th class="text-sm font-medium" scope="row">Sep 27</th><td>23</td></tr></tbody></table></div></figure>
  </div>
</div>""",
        "use": ["Title it in a word or two; put the period and the unit in the description, which narrow cards drop.", "Fit the scale to the data for a price or a temperature; start columns at zero.", "Give it fit=\"fill\" and size=\"snapshot\" in a widget: the marks alone, at the height the widget gives them.", "Write a summary: what the chart says, in a sentence.", "Name the series on a large chart; its legend sits beside the title. A small chart leaves it out."],
        "avoid": ["A chart for one or two values; a stat says it better.", "Colour as the only difference between a rise and a fall: say it in the caption or the value too."],
    },
    {
        "slug": "timeline", "since": "0.20.0", "name": "Timeline", "icon": "ph-git-commit", "group": "Data display",
        "summary": "Events in order down a rule: a small round marker for each, its title and when it happened.",
        "html": f"""<ol class="flex flex-col list-none p-0 max-w-form">
  <li class="flex gap-4">
    <div class="flex flex-col items-center"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-success-3 fg-success-11"><i class="icon icon-sm ph-bold ph-check"></i></span><span class="grow border-s border-neutral-2" aria-hidden="true"></span></div>
    <div class="flex flex-col gap-1 pb-6"><span class="text-base fg-neutral-12">Deployed to production</span><span class="text-sm fg-neutral-11">Today, 14:02</span></div>
  </li>
  <li class="flex gap-4">
    <div class="flex flex-col items-center"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon icon-sm ph-bold ph-git-pull-request"></i></span><span class="grow border-s border-neutral-2" aria-hidden="true"></span></div>
    <div class="flex flex-col gap-1 pb-6"><span class="text-base fg-neutral-12">Pull request merged</span><span class="text-sm fg-neutral-11">Today, 13:48</span></div>
  </li>
  <li class="flex gap-4">
    <div class="flex flex-col items-center"><span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon icon-sm ph-bold ph-chat-circle"></i></span></div>
    <div class="flex flex-col gap-1"><span class="text-base fg-neutral-12">Review requested</span><span class="text-sm fg-neutral-11">Yesterday, 17:20</span></div>
  </li>
</ol>""",
        "use": ["Newest first, unless the order of steps matters more than recency."],
        "avoid": ["A timeline for events people need to filter or sort; use a table."],
    },
    {
        "slug": "code-block", "since": "0.20.0", "name": "Code block", "icon": "ph-code", "group": "Data display",
        "summary": "A <code>&lt;figure&gt;</code> with a caption naming the file and a copy button, over a <code>&lt;pre&gt;</code> that scrolls sideways rather than wrap.",
        "html": f"""<figure class="flex flex-col rounded-md bg-neutral-1 border border-neutral-2 overflow-hidden max-w-form">
  <figcaption class="flex items-center justify-between gap-4 ps-5 pe-3 py-1 border-b border-neutral-2">
    <span class="text-sm font-mono fg-neutral-11">index.html</span>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Copy code"><i class="icon ph ph-copy"></i></button>
  </figcaption>
  <pre class="px-5 py-3 overflow-x-auto"><code class="font-mono">&lt;link rel="stylesheet" href="nowind.min.css"&gt;</code></pre>
</figure>""",
        "use": ["Name the file or language in the caption.", "Let long lines scroll (<code>overflow-x-auto</code>) so the code keeps its shape."],
        "avoid": ["Wrapping code lines; it changes what the code looks like."],
    },
    {
        "slug": "kbd", "since": "0.20.0", "name": "Keyboard key", "icon": "ph-keyboard", "group": "Data display",
        "summary": "A key in running text, at the nested height with the keycap's padding and corner, set in the mono face.",
        "html": f"""<p class="text-base max-w-text">Press <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">⌘+K</kbd> to search, or <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">/</kbd> from anywhere on the page.</p>""",
        "use": ["One <code>&lt;kbd&gt;</code> per key, a space between the keys of a shortcut."],
        "avoid": ["Keycaps for words that aren't keys."],
    },
    {
        "slug": "banner", "since": "0.20.0", "name": "Banner", "icon": "ph-megaphone", "group": "Feedback",
        "summary": "A message across the top of a page or region, on the accent's solid with its contrast text, and one link.",
        "html": f"""<div role="status" class="flex flex-wrap items-center gap-1 py-3 ps-3 pe-4 rounded-md bg-accent-1-9 fg-accent-1-contrast">
  <i class="icon ph ph-megaphone"></i>
  <span class="grow text-base">Element defaults and a new command palette are out.</span>
  <a href="#" class="hover:opacity-70 text-base font-medium fg-accent-1-contrast">Read the release notes</a>
</div>""",
        "use": ["One banner at a time, for news that concerns everyone on the page."],
        "avoid": ["A banner for an error in a form; put that next to the field."],
    },
    {
        "slug": "callout", "since": "0.20.0", "name": "Callout", "icon": "ph-lightbulb", "group": "Feedback",
        "summary": "A note set apart from the text around it by a start rule and a soft fill, with a title and its detail.",
        "html": f"""<aside class="flex items-first-line gap-1 p-6 rounded-md border-s-4 text-lg border-info-7 bg-info-2 max-w-form">
  <i class="icon ph ph-lightbulb fg-info-11"></i>
  <div class="flex flex-col gap-1">
    <span class="text-lg font-semibold">Tip</span>
    <p class="text-base fg-neutral-11">Wrap a control's label in a span, so the reset can trim it to its cap height.</p>
  </div>
</aside>""",
        "use": ["Asides in long text: a tip, a caveat, a note on an older version."],
        "avoid": ["A callout for a status the reader must act on; use an alert."],
    },
    {
        "slug": "context-menu", "since": "0.21.0", "name": "Context menu", "icon": "ph-cursor-click", "group": "Actions",
        "summary": "The menu a right-click opens, at the pointer: the same items as an action menu, each with its shortcut. The area is focusable, so Shift+F10 or the menu key opens it too, at the area's centre.",
        "html": """<div tabindex="0" data-context-menu="doc-context" class="flex items-center justify-center p-12 rounded-md border-2 border-dashed border-neutral-6 text-center select-none" aria-label="Design canvas, right-click for actions"><p class="text-base fg-neutral-11">Right-click here, or focus it and press Shift+F10.</p></div>
<div id="doc-context" popover class="w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
  <div class="flex flex-col gap-inset" role="menu" aria-label="Canvas actions">
    <button class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" role="menuitem"><i class="icon ph ph-scissors"></i><span class="grow text-start">Cut</span><span class="ps-6 text-sm fg-neutral-11 font-mono">⌘X</span></button>
    <button class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" role="menuitem"><i class="icon ph ph-copy"></i><span class="grow text-start">Copy</span><span class="ps-6 text-sm fg-neutral-11 font-mono">⌘C</span></button>
    <button class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" role="menuitem"><i class="icon ph ph-clipboard-text"></i><span class="grow text-start">Paste</span><span class="ps-6 text-sm fg-neutral-11 font-mono">⌘V</span></button>
    <div class="py-1" role="separator"><div class="border-t border-neutral-2"></div></div>
    <button class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-danger-11 hover:fg-danger-12" role="menuitem"><i class="icon ph ph-trash"></i><span class="grow text-start">Delete</span><span class="ps-6 text-sm fg-neutral-11 font-mono">⌫</span></button>
  </div>
</div>
<script>
document.querySelectorAll("[data-context-menu]:not([data-context-ready])").forEach((area) => {
  area.dataset.contextReady = "";
  const menu = document.getElementById(area.dataset.contextMenu);
  if (!menu) return;
  area.addEventListener("contextmenu", (e) => {
    e.preventDefault();
    const r = area.getBoundingClientRect();
    const x = e.clientX || r.left + r.width / 2, y = e.clientY || r.top + r.height / 2;
    menu.style.margin = "0";
    menu.style.inset = "auto";
    menu.showPopover();
    const w = menu.offsetWidth, h = menu.offsetHeight;
    menu.style.left = Math.min(x, innerWidth - w - 8) + "px";
    menu.style.top = Math.min(y, innerHeight - h - 8) + "px";
    menu.querySelector("[role=menuitem]")?.focus();
  });
  menu.addEventListener("keydown", (e) => {
    const items = [...menu.querySelectorAll("[role=menuitem]")], i = items.indexOf(document.activeElement);
    if (e.key === "ArrowDown" || e.key === "ArrowUp") { e.preventDefault(); items[(i + (e.key === "ArrowDown" ? 1 : items.length - 1)) % items.length].focus(); }
  });
  menu.addEventListener("click", (e) => { if (e.target.closest("[role=menuitem]")) menu.hidePopover(); });
  menu.addEventListener("toggle", (e) => { if (e.newState === "closed") area.focus(); });
});
</script>""",
        "use": ["Every item a context menu holds must also be reachable another way (a toolbar, an action menu, a shortcut): people don't know to right-click.", "Shortcuts at the end of each row, in the mono face."],
        "avoid": ["Replacing the browser's own menu on text people may want to copy or look up."],
    },
    {
        "slug": "action-menu", "since": "0.20.0", "name": "Action menu", "icon": "ph-dots-three-vertical", "group": "Overlays",
        "summary": "The actions for one item, behind an icon button: a <code>role=\"menu\"</code> popover with a rule between groups and the destructive action last, in the danger colour. A script can open the same menu on right-click with <code>showPopover()</code>.",
        "html": f"""<div class="inline-block">
<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" popovertarget="doc-actions" aria-label="Actions for Q3 report"><i class="icon ph-bold ph-dots-three-vertical"></i></button>
<div id="doc-actions" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
  <div class="flex flex-col gap-inset" role="menu" aria-label="Actions for Q3 report">
    <button class="flex items-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base cursor-pointer hover:fg-accent-1-11 gap-1" role="menuitem"><i class="icon ph ph-pencil-simple"></i><span class="grow text-start">Rename</span></button>
    <button class="flex items-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base cursor-pointer hover:fg-accent-1-11 gap-1" role="menuitem"><i class="icon ph ph-copy"></i><span class="grow text-start">Duplicate</span></button>
    <button class="flex items-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base cursor-pointer hover:fg-accent-1-11 gap-1" role="menuitem"><i class="icon ph ph-share-network"></i><span class="grow text-start">Share</span></button>
    <div class="py-1" role="separator"><div class="border-t border-neutral-2"></div></div>
    <button class="flex items-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent fg-danger-11 hover:fg-danger-12 text-base cursor-pointer gap-1" role="menuitem"><i class="icon ph ph-trash"></i><span class="grow text-start">Delete</span></button>
  </div>
</div>
</div>""",
        "use": ["Name the button after its item (Actions for Q3 report), since its icon says nothing.", "Put the destructive action last, after a rule."],
        "avoid": ["An action menu for the one action most people take; show that as a button."],
    },
    {
        "slug": "popover-card", "since": "0.20.0", "name": "Popover card", "icon": "ph-identification-card", "group": "Overlays",
        "summary": "A preview of a person or a thing, opened from its name with <code>popovertarget</code> and placed with <code>anchor-bottom</code>. A hover card is the same card, shown by a script on hover and focus.",
        "html": f"""<p class="text-base max-w-text">Reviewed by <button class="inline p-0 border-0 bg-transparent fg-accent-1-11 hover:fg-accent-1-12 font-medium underline cursor-pointer" popovertarget="doc-person">Ada Lovelace</button> on Monday.</p>
<div id="doc-person" popover class="anchor-bottom w-fit max-w-form p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg text-sm">
  <div class="flex gap-4 p-3">
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 self-start rounded-full bg-accent-2-9 fg-accent-2-contrast text-sm font-medium leading-none">AL</span>
    <div class="flex flex-col gap-1">
      <span class="text-lg font-semibold">Ada Lovelace</span>
      <span class="text-sm fg-neutral-11">Analyst · London</span>
      <p class="text-base">Reviews the quarterly reports and owns the forecasting model.</p>
    </div>
  </div>
</div>""",
        "use": ["Facts that help people decide whether to open the full page."],
        "avoid": ["Anything people need to finish a task; a card that only shows on hover is easy to miss."],
    },
    {
        "slug": "tree", "since": "0.20.0", "name": "Tree", "icon": "ph-tree-structure", "group": "Navigation",
        "summary": "Folders as <code>&lt;details&gt;</code>, each a row at the control height whose caret turns when it opens, and its files indented one step. <code>aria-current=\"page\"</code> marks the open file.",
        "html": f"""<nav aria-label="Files" class="flex flex-col w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2">
  <details open class="group">
    <summary class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer hover:fg-accent-1-11"><i class="icon icon-sm ph-bold ph-caret-right transition group-open:rotate-90" aria-hidden="true"></i><i class="icon ph ph-folder-simple"></i><span class="grow">theme</span></summary>
    <div class="flex flex-col ps-6">
      <a href="#" aria-current="page" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-file-css"></i><span class="grow">colors.css</span></a>
      <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-file-css"></i><span class="grow">geometry.css</span></a>
    </div>
  </details>
  <details class="group">
    <summary class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent list-none text-base fg-neutral-12 cursor-pointer hover:fg-accent-1-11"><i class="icon icon-sm ph-bold ph-caret-right transition group-open:rotate-90" aria-hidden="true"></i><i class="icon ph ph-folder-simple"></i><span class="grow">scripts</span></summary>
    <div class="flex flex-col ps-6">
      <a href="#" aria-current="false" class="flex items-center h-8 ps-1 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast gap-1"><i class="icon ph ph-file-js"></i><span class="grow">bundle.mjs</span></a>
    </div>
  </details>
</nav>""",
        "use": ["One level of folders; deeper trees need a script for the arrow keys a tree role promises."],
        "avoid": ["A tree for fewer than a dozen items; a list is quicker to scan."],
    },
    {
        "slug": "calendar", "since": "0.20.0", "name": "Calendar", "icon": "ph-calendar", "group": "Forms",
        "summary": "A month as a seven-column grid of day buttons. The chosen day is <code>aria-pressed</code>, today carries <code>aria-current=\"date\"</code>, and days from the next month are quieter.",
        "html": f"""<div class="w-fit p-6 rounded-md bg-neutral-1 border border-neutral-2 space-y-4">
  <div class="flex items-center justify-between gap-4">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Previous month"><i class="icon icon-sm ph-bold ph-caret-left"></i></button>
    <span class="text-lg font-semibold">March 2027</span>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Next month"><i class="icon icon-sm ph-bold ph-caret-right"></i></button>
  </div>
  <div class="grid grid-cols-7 gap-1 text-center text-sm fg-neutral-11" aria-hidden="true"><span>Mo</span><span>Tu</span><span>We</span><span>Th</span><span>Fr</span><span>Sa</span><span>Su</span></div>
  <div class="grid grid-cols-7 gap-1" role="group" aria-label="March 2027">
{CALENDAR_DAYS}
  </div>
</div>""",
        "use": ["Label each day with the full date, so a screen reader doesn't read a bare number.", "Prefer the native date field (see Date range) unless people need to see the month."],
        "avoid": ["A calendar for a date years away, such as a birthday; let people type it."],
    },
    {
        "slug": "command-palette", "since": "0.20.0", "name": "Command palette", "icon": "ph-command", "group": "Overlays",
        "summary": "A search field with a close button and filters over grouped results, one line each, with the active result <code>aria-selected</code> and marked with the Enter key, and the keys in a footer. Shown here in place; on a page it is a modal <code>&lt;dialog&gt;</code> opened with ⌘K.",
        "html": """<div class="flex flex-col rounded-lg bg-neutral-1 fg-neutral-12 border border-neutral-6 shadow-xl" role="dialog" aria-label="Command menu">
  <div class="flex items-center gap-1 ps-6 pe-3 py-3">
    <i class="icon ph ph-magnifying-glass fg-neutral-11"></i><input class="grow min-w-0 p-0 border-0 bg-transparent fg-neutral-12 text-base outline-0" role="combobox" aria-expanded="true" aria-controls="doc-cmd-results" aria-label="Search commands" placeholder="Search commands" value="new">
    <button type="button" aria-label="Close" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-transparent bg-transparent state fg-neutral-11 hover:fg-accent-1-11 cursor-pointer"><i class="icon ph ph-x"></i></button>
  </div>
  <div class="px-6 pb-3 border-b border-neutral-6 overflow-x-auto"><div role="group" aria-label="Filter" class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2">
    <button type="button" aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-accent-1-9 fg-neutral-11 hover:fg-accent-1-11 pressed:fg-accent-1-contrast text-base font-medium whitespace-nowrap cursor-pointer"><span>All</span></button><button type="button" aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-accent-1-9 fg-neutral-11 hover:fg-accent-1-11 pressed:fg-accent-1-contrast text-base font-medium whitespace-nowrap cursor-pointer"><span>Files</span></button><button type="button" aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 state bg-transparent pressed:bg-accent-1-9 fg-neutral-11 hover:fg-accent-1-11 pressed:fg-accent-1-contrast text-base font-medium whitespace-nowrap cursor-pointer"><span>People</span></button>
  </div></div>
  <ul id="doc-cmd-results" role="listbox" class="flex flex-col px-3 py-inset list-none">
    <li role="presentation" class="px-4 pt-3 pb-1 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">Create</li>
    <li role="option" aria-selected="true" class="flex items-center h-8 ps-1 pe-1 gap-1 rounded-sm border border-transparent text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast cursor-pointer transition"><i class="icon ph ph-file-plus"></i><span class="grow">New document</span><i class="icon ph ph-arrow-elbow-down-left" aria-hidden="true"></i></li>
    <li role="option" aria-selected="false" class="flex items-center h-8 ps-1 pe-1 gap-1 rounded-sm border border-transparent text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast cursor-pointer transition"><i class="icon ph ph-folder-plus"></i><span class="grow">New folder</span><i class="icon ph ph-arrow-elbow-down-left invisible" aria-hidden="true"></i></li>
    <li role="presentation" class="px-4 pt-3 pb-1 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">Team</li>
    <li role="option" aria-selected="false" class="flex items-center h-8 ps-1 pe-1 gap-1 rounded-sm border border-transparent text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 selected:bg-accent-1-9 selected:fg-accent-1-contrast cursor-pointer transition"><i class="icon ph ph-user-plus"></i><span class="grow">Invite a new member</span><i class="icon ph ph-arrow-elbow-down-left invisible" aria-hidden="true"></i></li>
  </ul>
  <div class="flex flex-wrap items-center gap-6 px-6 py-3 border-t border-neutral-6 text-sm fg-neutral-11">
    <span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 text-sm font-mono tabular-nums">↑</kbd><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 text-sm font-mono tabular-nums">↓</kbd><span>Navigate</span></span><span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 text-sm font-mono tabular-nums">↵</kbd><span>Open</span></span><span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 text-sm font-mono tabular-nums">Tab</kbd><span>Filter</span></span><span class="inline-flex items-center gap-1"><kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 text-sm font-mono tabular-nums">Esc</kbd><span>Close</span></span>
  </div>
</div>""",
        "use": ["Group results by kind, and keep each to one line.", "Keep focus in the field and move the selection with <code>aria-activedescendant</code>."],
        "avoid": ["A palette as the only way to reach a command; it is a shortcut, not the menu."],
    },
    {
        "slug": "link", "since": "0.21.0", "name": "Link", "icon": "ph-link", "group": "Actions",
        "summary": "Goes somewhere: another page, a place on this one, a file. Inline in running text it is underlined; standing alone it is a medium-weight line in the accent with an arrow, and one that leaves the site says so.",
        "html": """<div class="flex flex-col gap-4 max-w-text">
  <p class="text-base">Read the <a href="#" class="underline fg-accent-1-11 hover:fg-accent-1-12">migration guide</a> before you upgrade.</p>
  <a href="#" class="inline-flex items-center gap-0.5 w-fit no-underline text-base font-medium fg-accent-1-11 hover:fg-accent-1-12"><span>All components</span><i class="icon ph-bold ph-arrow-right"></i></a>
  <a href="https://github.com/kimgranlund/nowind" target="_blank" rel="noopener" class="inline-flex items-center gap-0.5 w-fit no-underline text-base font-medium fg-accent-1-11 hover:fg-accent-1-12"><span>Nowind on GitHub</span><i class="icon ph-bold ph-arrow-up-right"></i></a>
</div>""",
        "use": ["Name where it goes (the migration guide), never what to do with it (click here).", "Underline a link inside text, so it doesn't rely on colour alone.", "Mark a link that leaves the site with the up-right arrow, and open it in a new tab only when the user would lose work otherwise."],
        "avoid": ["A link that does something on this page instead of going somewhere; use a button."],
    },
    {
        "slug": "button-group", "since": "0.20.0", "name": "Button group", "icon": "ph-rows-plus-bottom", "group": "Actions",
        "summary": "Related buttons in one run, a hairline (<code>gap-px</code>) apart. The outer ends keep the control corner; the corners that face each other drop to the small one, so the run reads as one object.",
        "html": f"""<div class="flex flex-wrap items-center gap-6">
  <div class="inline-flex items-center gap-px" role="group" aria-label="History">
    <button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-s-sm rounded-e-xs state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11 gap-1"><i class="icon ph ph-arrow-counter-clockwise"></i><span>Undo</span></button>
    <button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-s-xs rounded-e-sm state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11 gap-1"><i class="icon ph ph-arrow-clockwise"></i><span>Redo</span></button>
  </div>
  <div class="inline-flex items-center gap-px" role="group" aria-label="Zoom">
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-s-sm rounded-e-xs state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Zoom out"><i class="icon ph ph-minus"></i></button>
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-s-xs rounded-e-xs state border border-transparent bg-neutral-a2 fg-neutral-12 text-base font-medium tabular-nums cursor-pointer hover:fg-accent-1-11"><span>100%</span></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-s-xs rounded-e-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="Zoom in"><i class="icon ph ph-plus"></i></button>
  </div>
</div>""",
        "use": ["Two to four actions that belong together, such as Undo and Redo.", "<code>rounded-s-sm rounded-e-xs</code> on the first, <code>rounded-xs</code> between, <code>rounded-s-xs rounded-e-sm</code> on the last; logical sides, so the run mirrors in right-to-left text."],
        "avoid": ["A group for options where one is chosen; use a segmented control."],
    },
    {
        "slug": "split-button", "since": "0.20.0", "name": "Split button", "icon": "ph-caret-circle-down", "group": "Actions",
        "summary": "The usual action and, joined to it, a square key that opens the other ways to do it in a menu. Both halves share a variant; the group has its own name.",
        "html": f"""<div class="inline-flex items-center gap-px" role="group" aria-label="Save options">
  <button class="inline-flex items-center justify-center h-8 ps-1 pe-4 rounded-s-sm rounded-e-xs state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer gap-1"><i class="icon ph ph-floppy-disk"></i><span>Save</span></button>
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-s-xs rounded-e-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast cursor-pointer" popovertarget="doc-save-menu" aria-haspopup="menu" aria-label="More save options"><i class="icon icon-sm ph-bold ph-caret-down"></i></button>
  <div id="doc-save-menu" popover class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg">
    <div class="flex flex-col gap-inset" role="menu" aria-label="More save options">
      <button class="flex items-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base cursor-pointer hover:fg-accent-1-11 gap-1" role="menuitem"><i class="icon ph ph-copy"></i><span class="grow text-start">Save as copy</span></button>
      <button class="flex items-center h-8 ps-1 pe-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base cursor-pointer hover:fg-accent-1-11 gap-1" role="menuitem"><i class="icon ph ph-file-arrow-down"></i><span class="grow text-start">Save and download</span></button>
    </div>
  </div>
</div>""",
        "use": ["When one action is the common one and the others are its variations.", "Name the key after what it opens (More save options)."],
        "avoid": ["A split button whose menu holds unrelated actions; use an action menu."],
    },
    {
        "slug": "tag", "since": "0.20.0", "name": "Tag", "icon": "ph-tag", "group": "Status",
        "summary": "A label someone added, at the nested height on a full round, in a neutral, tinted, solid or draft (dashed) face. A removable tag ends in its own small round key.",
        "html": f"""<div class="flex flex-wrap items-center gap-2">
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-neutral-6 bg-neutral-2 fg-neutral-12 text-sm font-medium shrink-0 whitespace-nowrap"><span>Design</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-accent-2-6 bg-accent-2-3 fg-accent-2-11 text-sm font-medium shrink-0 whitespace-nowrap"><span>Research</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-transparent bg-accent-3-9 fg-accent-3-contrast text-sm font-medium shrink-0 whitespace-nowrap"><span>Launch</span></span>
  <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-dashed border-neutral-7 bg-transparent fg-neutral-11 text-sm font-medium shrink-0 whitespace-nowrap"><span>Draft</span></span>
  <span class="inline-flex items-center ps-2.5 pe-0 rounded-full border border-neutral-6 bg-neutral-2 fg-neutral-12 text-sm font-medium"><span>Tokens</span><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full state border-0 bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Remove Tokens"><i class="icon icon-sm ph-bold ph-x"></i></button></span>
</div>""",
        "use": ["Tags for what people file things under; badges for a status the system sets.", "Name each remove key after its tag (Remove Tokens)."],
        "avoid": ["Colour as the only meaning of a tag; the label says it."],
    },
    {
        "slug": "rich-text", "since": "0.20.0", "name": "Rich text", "icon": "ph-article", "group": "Data display",
        "summary": "Formatted prose, such as rendered Markdown or an agent's answer: a heading, paragraphs, a list, a quote and code, each block a step apart in one column at a readable measure.",
        "html": f"""<article class="flex flex-col gap-4 max-w-text">
  <h3 class="text-lg font-semibold">Release summary</h3>
  <p class="text-base">This release is a <strong>draft</strong>. It adds element defaults and a command palette, and changes one class name.</p>
  <ul class="flex flex-col gap-1 ps-6 list-disc text-base">
    <li>Buttons and fields are styled without classes.</li>
    <li>Press <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">⌘+K</kbd> to search every page.</li>
    <li><code class="font-mono">text-sm-label</code> is now <code class="font-mono">text-label</code>.</li>
  </ul>
  <blockquote class="relative ps-6 fg-neutral-11"><span class="absolute top-0 bottom-0 start-0 w-1 bg-neutral-5" aria-hidden="true"></span>Link one stylesheet and every class already exists.</blockquote>
  <pre class="p-4 rounded-sm bg-neutral-2 overflow-x-auto"><code class="font-mono">&lt;link rel="stylesheet" href="nowind.min.css"&gt;</code></pre>
</article>""",
        "use": ["One column, <code>gap-4</code> between blocks, at <code>max-w-text</code>.", "Let code scroll sideways rather than wrap."],
        "avoid": ["Headings larger than the page's own; rich text sits inside a page."],
    },
    {
        "slug": "color-picker", "since": "0.20.0", "name": "Colour picker", "icon": "ph-palette", "group": "Forms",
        "summary": "The platform colour input as the swatch, a row of presets that are pressed when chosen, and the hue and lightness as labelled sliders with their values printed.",
        "html": f"""<div class="flex flex-col gap-6 max-w-form p-6 rounded-md bg-neutral-1 border border-neutral-2" role="group" aria-labelledby="doc-colour-label">
  <div class="flex items-center gap-4">
    <input id="doc-colour" type="color" value="#3e63dd" class="size-8 p-0 shrink-0 rounded-sm border border-neutral-6 bg-neutral-1 cursor-pointer">
    <div class="flex flex-col gap-1"><label id="doc-colour-label" for="doc-colour" class="text-sm font-semibold">Accent colour</label><span class="text-sm fg-neutral-11 font-mono">#3e63dd</span></div>
  </div>
  <div class="flex flex-wrap items-center gap-3" role="group" aria-label="Presets">
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-accent-1-9 cursor-pointer" aria-pressed="true" aria-label="Blue"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-accent-2-9 cursor-pointer" aria-pressed="false" aria-label="Violet"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-accent-3-9 cursor-pointer" aria-pressed="false" aria-label="Plum"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-success-9 cursor-pointer" aria-pressed="false" aria-label="Green"></button>
    <button class="size-8 p-0 shrink-0 rounded-full border-2 border-transparent hover:border-neutral-6 pressed:border-neutral-8 bg-warning-9 cursor-pointer" aria-pressed="false" aria-label="Amber"></button>
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-hue">Hue</label><span class="fg-neutral-11 tabular-nums">245°</span></div>
    <input id="doc-hue" type="range" min="0" max="360" value="245" class="w-full">
  </div>
  <div class="flex flex-col gap-2">
    <div class="flex justify-between text-sm font-medium"><label for="doc-light">Lightness</label><span class="fg-neutral-11 tabular-nums">65%</span></div>
    <input id="doc-light" type="range" min="0" max="100" value="65" class="w-full">
  </div>
  <div class="flex justify-end gap-3">
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>Cancel</span></button>
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Apply</span></button>
  </div>
</div>""",
        "use": ["The native colour input for the swatch: it brings the platform's picker.", "Name each preset by its colour, not its value."],
        "avoid": ["Colour without a name or value beside it; not everyone can tell the swatches apart."],
    },
    {
        "slug": "response-actions", "since": "0.20.0", "name": "Response actions", "icon": "ph-thumbs-up", "group": "Agent",
        "summary": "The row under a generated answer: copy, helpful and not helpful as pressed toggles, retry, the version switcher, then a quiet line of when and how long.",
        "html": response_actions(),
        "examples": [
            {"id": "history", "label": "An older answer",
             "summary": "Only the line of when and what, with no actions, for an answer that can't be changed any more.",
             "html": '<span class="text-sm fg-neutral-11">Yesterday · Archived response</span>'},
        ],
        "use": ["Helpful and Not helpful as <code>aria-pressed</code> toggles; pressing again clears it.", "Disable Previous and Next at the ends; hide the switcher with one version."],
        "avoid": ["Labels on every action; the icons are common enough, and each has an <code>aria-label</code>."],
    },
    {
        "slug": "trace", "since": "0.20.0", "name": "Trace", "icon": "ph-path", "group": "Agent",
        "summary": "What an agent did, one step to a row: a round mark for its state (done, running, waiting, failed), its name, its time or status, and the detail behind a <code>&lt;details&gt;</code>. A rule joins each mark to the next: solid after a finished step, dashed after one still to come.",
        "html": TRACE,
        "examples": [
            {"id": "rolled", "label": "Rolled up",
             "summary": "With a summary, the steps fold under one line: its mark is the trace's state, its text what the turn did, its time the whole turn's. It opens by itself when a step failed.",
             "html": TRACE_ROLLED},
        ],
        "use": ["Each row's <code>aria-label</code> joins the name and the state, so it reads as one.", "Open the running step, closed the rest.", "Roll a finished turn up to one line, and put one fact on each line of a step's detail."],
        "avoid": ["The trace instead of the answer; it explains how, the answer says what."],
    },
    {
        "slug": "composer", "since": "0.20.0", "name": "Composer", "icon": "ph-chat-text", "group": "Agent",
        "summary": "A message box: context chips, a text area that grows with what is typed (<code>field-sizing-content</code>), then one row with Attach at the start and, at the end, the model as a quiet text trigger and one round key at the full control size: Dictate while the box is empty, Send once something is typed (a few lines of script swap their <code>hidden</code>).",
        "html": composer(),
        "examples": [
            {"id": "running", "label": "While answering",
             "summary": "The end key turns into Stop, and the text area and the model are disabled until the answer is done.",
             "html": composer(running=True, chips=False, ident="doc-composer-running", value="Summarize the changes in this release.")},
        ],
        "use": ["A <code>&lt;form&gt;</code>, so Send submits it; the script adds Enter to send and keeps Shift+Enter for a new line.", "Name Send and Stop in <code>aria-label</code>; they are icons."],
        "avoid": ["A placeholder as the only label."],
    },
    {
        "slug": "otp", "since": "0.20.0", "name": "One-time code", "icon": "ph-password", "group": "Forms",
        "summary": "Six square cells in two groups of three, one digit each. A few lines of script move to the next cell as you type, back on Backspace, and spread a pasted or autofilled code across the cells. The first cell takes <code>autocomplete=\"one-time-code\"</code>, so a phone offers the code from the message.",
        "html": otp("doc-otp", "Verification code", "482"),
        "examples": [
            {"id": "invalid", "label": "Wrong code",
             "summary": "<code>aria-invalid</code> on every cell paints the border in the danger colour; the reason goes under the cells.",
             "html": otp("doc-otp-bad", "Verification code", "482913", invalid=True, script=False).replace("</div>\n</div>", "</div>\n  <span class=\"text-sm fg-danger-11\">That code doesn’t match. Check the latest email, or send a new one.</span>\n</div>")},
        ],
        "use": ["<code>inputmode=\"numeric\"</code> on every cell, so phones show the number pad.", "Without the script the cells still work one by one; the script only moves focus and spreads a paste."],
        "avoid": ["Clearing every cell on a wrong code; let people fix the digit they got wrong."],
    },
]


# Sizes: a component's size comes from the base size it is drawn at. Wrapping it in `scope text-sm` or `scope text-lg`
# makes that region's base the small or large text step, so height, padding, gaps, icons and corners all recompute; the
# component's own text inherits the scope's size instead of pinning text-base.
def _scaled(html):
    return html.replace(" text-base", "")


_LADDER = [("sm", "Small"), ("md", "Default"), ("lg", "Large")]
# sm and lg are md scaled by their height: one class carries height, padding and gap (control-sm, or control-square-sm
# for a square) and the corner is its own (rounded-control-sm); md is written in the numeric classes.
_SIZE = {"sm": ("control-sm", "control-square-sm", "rounded-control-sm"), "lg": ("control-lg", "control-square-lg", "rounded-control-lg")}
_MD = {"h-8", "px-4", "ps-4", "pe-4", "ps-1", "pe-1", "gap-1", "size-8", "p-0"}


def _resize(html, key):
    """The md example at another size: each element sized h-8 or size-8 trades its height, paddings, gap and corner for the size's classes."""
    if key == "md": return html
    ctl, sq, r = _SIZE[key]
    def one(mt):
        toks = mt.group(2).split()
        if not {"h-8", "size-8"} & set(toks): return mt.group(0)
        lead = sq if "size-8" in toks else ctl
        out, placed = [], False
        for t in toks:
            if t in _MD:
                if not placed: out.append(lead); placed = True
                continue
            out.append(r if t == "rounded-sm" else t)
        return mt.group(1) + " ".join(out) + mt.group(3)
    return re.sub(r'(class=")([^"]*)(")', one, html)


def _sizes(html, sizes=("sm", "md", "lg"), wrap="flex flex-wrap items-center gap-4"):
    """One row per size on the control ladder; each element carries its size's classes, no scope wrapper."""
    out = []
    for key, label in _LADDER:
        if key not in sizes: continue
        body = _resize(html, key)
        if key != "md": body = "\n".join(l for l in body.splitlines() if "<kbd" not in l)  # a nested key nests its corner only in a default box, one margin in
        if key == "md": shown = "size-8 p-0 rounded-sm" if "size-8" in html and "h-8" not in html else "h-8 px-4 rounded-sm"
        else: shown = f"{_SIZE[key][1] if 'size-8' in html and 'h-8' not in html else _SIZE[key][0]} {_SIZE[key][2]}"
        inner = "\n".join("      " + l for l in body.splitlines())
        out.append(f"""  <div class="flex flex-col gap-2">
    <span class="text-sm fg-neutral-11">{label} · <code>{shown}</code></span>
    <div class="{wrap}">
{inner}
    </div>
  </div>""")
    return '<div class="flex flex-col gap-6">\n' + "\n".join(out) + "\n</div>"


_SIZE_FIELD = f"""<div class="flex items-center gap-1 h-8 ps-1 pe-1 rounded-sm border border-neutral-5 hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-1 text-base cursor-text transition w-full max-w-form">
  <i class="icon ph ph-magnifying-glass fg-neutral-11" aria-hidden="true"></i>
  <input type="search" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Search projects" aria-label="Search projects">
  <kbd class="inline-flex items-center justify-center h-6 min-w-6 px-1 rounded-xs border border-neutral-6 bg-neutral-2 fg-neutral-11 text-sm font-mono">/</kbd>
</div>"""

_SIZE_DEMOS = {
    "button": (lambda c: '\n'.join(l for l in c["html"].splitlines()[1:-1]), ("sm", "md", "lg")),
    "icon-button": (lambda c: '\n'.join(l for l in c["html"].splitlines()[1:-1]), ("sm", "md", "lg")),
    "text-field": (lambda c: _SIZE_FIELD, ("sm", "md", "lg")),
}
for _c in COMPONENTS:
    if _c["slug"] in _SIZE_DEMOS:
        _demo, _keys = _SIZE_DEMOS[_c["slug"]]
        _c.setdefault("examples", []).append({
            "id": "sizes", "label": "Sizes",
            "summary": "The control ladder, one spacing unit a step: 28, 32 and 36px at a 16px base. The default is written in plain numeric classes (<code>h-8 px-4 rounded-sm</code>, <code>ps-1 gap-1</code> on an icon side, <code>size-8 p-0</code> for a square). Small and large are the default scaled by their height, each one class (<code>control-sm</code>, <code>control-lg</code>, or <code>control-square-sm</code>, <code>-lg</code> for a square) that sets height, text padding and gap, pads an icon side at its icon padding and sizes its icons' box, with a corner of its own (<code>rounded-control-sm</code>, <code>-lg</code>). The text stays at the body size and the glyph keeps its size; its box never drops below it.",
            "html": _sizes(_demo(_c), _keys),
        })

# Components drawn from their contracts: the snippet is the contract's example rendered by scripts/render.mjs, so the
# markup lives once, in the contract, and the docs, the A2UI catalog and the runtime draw the same thing.
_DRAWN = None


def drawn(cid, eid=None):
    """The markup of contract cid's example eid, drawn by scripts/render.mjs; with no eid, pattern cid's tree."""
    global _DRAWN
    if _DRAWN is None:
        import json, os, subprocess
        root = os.path.dirname(os.path.dirname(os.path.abspath(__file__)))
        js = ("import {readdirSync, readFileSync} from 'node:fs'; import {render, renderTree} from './scripts/render.mjs'; const o = {}, byId = {};"
              "const read = (d) => readdirSync(d).filter((n) => n.endsWith('.json')).map((n) => JSON.parse(readFileSync(d + '/' + n, 'utf8')));"
              "for (const c of read('contracts/components')) { byId[c.id] = c; o[c.id] = Object.fromEntries((c.examples || []).map((x) => [x.id, render(c, x.props)])); }"
              "o._patterns = Object.fromEntries(read('contracts/patterns').map((p) => [p.id, renderTree(p.tree, byId, {prefix: 'doc-' + p.id + '-', data: p.data || {}})]));"
              "process.stdout.write(JSON.stringify(o));")
        _DRAWN = json.loads(subprocess.run(["node", "--input-type=module", "-e", js], cwd=root, capture_output=True, text=True, check=True).stdout)
    return _DRAWN["_patterns"][cid] if eid is None else _DRAWN[cid][eid]


def _max(html, width="max-w-form"):
    return f'<div class="{width}">\n{html}\n</div>'


COMPONENTS += [
    {
        "slug": "approval", "since": "0.34.0", "name": "Approval", "icon": "ph-shield-check", "group": "Agent",
        "summary": "An agent asks before it acts: what it wants to do, why, the exact command or change as code, and Allow and Deny. The tone says how much is at stake; once answered, the buttons give way to the answer, so the turn keeps a record.",
        "html": _max(drawn("approval", "command")),
        "examples": [
            {"id": "answered", "label": "Answered",
             "summary": "After an answer the buttons go, and a status line says what was chosen, by whom and when. A request that can't be undone takes the danger tone, and its allow button says what it does.",
             "html": _max(drawn("approval", "answered"))},
        ],
        "use": ["Show the exact command or change, not a paraphrase of it.", "Name the allow button for what it does (Delete, Push) when the request can't be undone.", "Keep the answered card in the conversation, so the turn shows what was allowed."],
        "avoid": ["Asking for a step that changes nothing; a read needs no approval.", "A dialog for a request inside a conversation; it blocks the whole app."],
    },
]
COMPONENTS += [
    {
        "slug": "tool-call", "since": "0.34.0", "name": "Tool call", "icon": "ph-wrench", "group": "Agent",
        "summary": "One call an agent made to a tool: its icon and name, what it acted on, and where it stands, with the input it was given and the output it returned behind a <code>&lt;details&gt;</code>.",
        "html": _max(drawn("tool-call", "read")),
        "examples": [
            {"id": "states", "label": "Failed and running",
             "summary": "A failed call says so in its row and shows its error as the output; a running one spins until it returns. Waiting marks a call held for an approval.",
             "html": _max(drawn("tool-call", "states") + "\n" + drawn("tool-call", "running"), "max-w-form flex flex-col gap-3")},
        ],
        "use": ["Name the tool as the agent calls it, and what it acted on in a few words.", "Open a failed call, so its error shows; keep finished ones closed.", "A run of several calls reads better as a trace."],
        "avoid": ["Raw output pages long; trim it and link to the whole."],
    },
]


def _cited():
    """An answer's paragraph with its citation marks, and the Sources list under it."""
    return (f'<div class="max-w-text space-y-4">\n<p class="text-base">Container queries size a component by its container, not the viewport{drawn("citation", "one")}, '
            f'and every current engine supports them{drawn("citation", "two")}.</p>\n{drawn("sources", "two")}\n</div>')


COMPONENTS += [
    {
        "slug": "citation", "since": "0.34.0", "name": "Citation", "icon": "ph-quotes", "group": "Agent",
        "summary": "A numbered mark in an answer's text that links to the source behind a claim. Its number is the source's place in the Sources list under the answer, and its name reads the source's title.",
        "html": _cited(),
        "use": ["Put the mark straight after the claim it backs, before the full stop.", "Number sources in the order they're first cited, and list them in that order."],
        "avoid": ["A mark with no source listed under the answer.", "Citing the same source twice with two numbers."],
    },
    {
        "slug": "sources", "since": "0.34.0", "name": "Sources", "icon": "ph-books", "group": "Agent",
        "summary": "The sources under an answer, one to a row: the number its citations carry, its title and its site, each row a link.",
        "html": _cited(),
        "use": ["Keep each row to its title and site; the page itself has the rest."],
        "avoid": ["Listing pages the answer didn't use."],
    },
    {
        "slug": "suggestions", "since": "0.34.0", "name": "Suggestions", "icon": "ph-lightning", "group": "Agent",
        "summary": "A row of follow-up prompts under an answer, or over an empty composer. Pressing one sends it as the action's value.",
        "html": _max(drawn("suggestions", "follow-up")),
        "use": ["Two to four prompts, each a question the reader might ask next, in their words.", "Clear them once a new message is sent."],
        "avoid": ["Prompts that act on the answer (copy, retry); those are response actions."],
    },
    {
        "slug": "attachment", "since": "0.34.0", "name": "Attachment", "icon": "ph-paperclip", "group": "Agent",
        "summary": "A file in a message or the composer: a thumbnail or its type's icon, its name and size, and a button that removes it. While it uploads it spins; if it fails, it says so.",
        "html": f'<div class="flex flex-wrap gap-3">\n{drawn("attachment", "files")}\n{drawn("attachment", "uploading")}\n{drawn("attachment", "failed")}\n</div>',
        "use": ["The file type's icon when there's no thumbnail (file-pdf, file-csv).", "Remove only before the message is sent."],
        "avoid": ["An attachment card for a form's files; use file upload, with its drop zone and list."],
    },
]


# Toolbar and Resizable split take their keys and drag from the A2UI runtime's controls(), the same code a surface runs.
CONTROLS_SCRIPT = """<script type="module">
import { controls } from "../shared/a2ui.js";
controls(document);
</script>"""

RATING_SCRIPT = """<script>
document.querySelectorAll("[data-rating]:not([data-rating-ready])").forEach((r) => {
  r.dataset.ratingReady = "";
  const stars = [...r.querySelectorAll("button")], text = r.parentElement.querySelector("span");
  stars.forEach((b, i) => b.addEventListener("click", () => {
    stars.forEach((s, j) => {
      s.setAttribute("aria-pressed", String(j === i));
      s.firstElementChild.classList.toggle("fg-warning-9", j <= i);
      s.firstElementChild.classList.toggle("fg-neutral-7", j > i);
    });
    if (text) text.textContent = `${i + 1} of ${stars.length}`;
  }));
});
</script>"""

_SPLIT_FILES = "\n".join(f'<li><a href="#" class="flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm state border border-transparent no-underline text-base fg-neutral-12 hover:fg-accent-1-11"><i class="icon ph ph-{i}"></i><span class="truncate">{n}</span></a></li>' for i, n in [("file-css", "theme.css"), ("file-css", "reset.css"), ("file-js", "site.js"), ("file-text", "README.md")])


def _split():
    html = drawn("split", "panes")
    html = html.replace('style="--w: 40%"></div>', f'style="--w: 40%"><nav class="p-2" aria-label="Files"><ul class="flex flex-col list-none p-0">\n{_SPLIT_FILES}\n</ul></nav></div>', 1)
    html = html.replace('<div class="grow min-w-0 overflow-auto"></div>', '<div class="grow min-w-0 overflow-auto"><div class="p-6 space-y-2"><h3 class="text-lg font-semibold">theme.css</h3><p class="text-base fg-neutral-11">Imports the four theme groups: colours, geometry, type roles and motion. Drag the handle, or focus it and press Left or Right.</p></div></div>', 1)
    return html + "\n" + CONTROLS_SCRIPT


COMPONENTS += [
    {
        "slug": "toolbar", "since": "0.34.0", "name": "Toolbar", "icon": "ph-toolbox", "group": "Actions",
        "summary": "A row of tools in one box, built like the segmented control (<code>h-8 rounded-sm border-2 border-transparent</code>, <code>h-full rounded-inner</code> items that touch): buttons that act, toggles that stay pressed, and dividers between groups. Left and Right move between the tools, Home and End to the first and last.",
        "html": drawn("toolbar", "format") + "\n" + CONTROLS_SCRIPT,
        "use": ["Name it for what its tools work on (Text formatting).", "Give an icon-only tool its name as <code>aria-label</code>, and a toggle <code>aria-pressed</code>.", "Group related tools between dividers."],
        "avoid": ["A toolbar for one choice among a few; use a segmented control.", "Hiding a tool someone needs often behind an icon nobody recognises; give it its label."],
    },
    {
        "slug": "rating", "since": "0.34.0", "name": "Rating", "icon": "ph-star", "group": "Forms",
        "summary": "A score out of a few stars. Each star is a button named for what it means (Poor … Excellent); pressing one sets the score, the stars up to it fill, and the score is written out after them.",
        "html": drawn("rating", "four").replace('role="group"', 'data-rating role="group"', 1) + "\n" + RATING_SCRIPT,
        "use": ["Name each star for what it means, so a screen reader says Very good, not 4.", "Write the score after the stars."],
        "avoid": ["A rating for a choice between words; use a choice group.", "More than five or so stars; use a slider."],
    },
    {
        "slug": "meter", "since": "0.34.0", "name": "Meter", "icon": "ph-gauge", "group": "Status",
        "summary": "A measure within a known range, drawn with the native <code>&lt;meter&gt;</code>. Its fill turns from green to amber to red as the value crosses the range's <code>low</code> and <code>high</code> marks, by which side <code>optimum</code> says is good.",
        "html": f'<div class="flex flex-col gap-6 max-w-form">\n{drawn("meter", "storage")}\n{drawn("meter", "full")}\n{drawn("meter", "good")}\n</div>',
        "use": ["Set low, high and optimum, so the colour says whether the value is good.", "Write the value out beside the label (38 of 50 GB)."],
        "avoid": ["A meter for a task moving toward done; use a progress bar."],
    },
    {
        "slug": "split", "since": "0.34.0", "name": "Resizable split", "icon": "ph-columns", "group": "Layout",
        "summary": "Two panes side by side with a handle between them that resizes them: drag it, or focus it and press Left and Right (Home and End go to the limits). The start pane's width is a share of the whole (<code>--w</code>), kept between a minimum and a maximum.",
        "html": _split(),
        "use": ["Keep a minimum share, so neither pane can vanish.", "Name the handle for the pane it resizes (Resize the file list)."],
        "avoid": ["A split on a phone; stack the panes, or open the second in a drawer."],
    },
]
