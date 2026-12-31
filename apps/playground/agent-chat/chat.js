// Agent chat: renders the session (session.json) with Nowind's composer, trace and response-action markup, and talks to
// the local playground gateway (node apps/playground/serve.mjs) at /api/playground/{id}/*, or, where none answers (a static
// host), to the public server the session names (connection.server). With neither, no key, or the day's public answers
// used, it plays the recorded conversation in replay.jsonl through the same UI, and a message of the
// reader's own looks for an agent again. A page may hold several
// threads, each its own conversation with its own history and turn, run in parallel (the studio gives each frame one):
// root.chat.use(id) shows a thread in the panel, and each thread reports its state as a nowind:thread event on the root.
// A page with a canvas keeps its own threads; any other page's one conversation is kept for a reload of the tab (talk.js).
(() => {
  const root = document.querySelector("[data-agent-chat]");
  if (!root) return;
  const scroller = root.querySelector("[data-feed]");
  const slot = root.querySelector("[data-composer-slot]");
  const note = document.querySelector("[data-note]");
  // The day's limit, over the composer for as long as it holds: what is a line under the box is easily missed.
  const limit = document.createElement("div");
  limit.setAttribute("role", "status");
  slot.before(limit);
  const showLimit = (text) => {
    if (limit.dataset.text === text) return;
    limit.dataset.text = text;
    limit.className = text ? "px-3 pt-3" : "";
    limit.innerHTML = text ? `<div class="flex flex-col gap-1 p-3 rounded-md border border-warning-6 bg-warning-3">
      <div class="flex items-center gap-3"><i class="icon ph ph-warning fg-warning-11 size-6" aria-hidden="true"></i><span class="text-base font-semibold fg-warning-12">No live answers left today</span></div>
      <p class="ps-9 text-base fg-warning-12">${esc(text)}</p>
    </div>` : "";
  };
  const here = new URL(".", document.currentScript?.src || location.href);
  const esc = (s) => String(s).replace(/[&<>"]/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" })[c]);

  const ROUND = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent cursor-pointer";
  const TRIGGER = "inline-flex items-center gap-0.5 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-neutral-12 text-base cursor-pointer transition-colors";
  const OPTION = "flex items-center justify-between gap-1 h-8 ps-4 pe-1 rounded-sm state border border-transparent bg-transparent fg-neutral-12 selected:bg-neutral-12 selected:fg-neutral-1 text-base text-start cursor-pointer";
  const HEAD = "block ps-4 pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11";
  const GHOST = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer";
  const ICON = { database: "ph-database", document: "ph-file-text", file: "ph-file", folder: "ph-folder-simple", code: "ph-code" };

  let session, contextFile, config = null, server = "", mode = null, replay = [], turn = 0;
  const api = (path) => `${server}/api/playground/${session.id}/${path}`;
  let attached = [];
  // Threads: each holds its feed, history, running turn, a repair waiting for that turn, and its state (idle, busy, error).
  // At most MAX_BUSY turns run at once, so parallel threads (and their repair rounds) can't spend without bound.
  const MAX_BUSY = 3;
  // What goes with each message (talk.js, sent): what the local gateway takes (limits in gateway.json), and what the public
  // server does (LIMITS in server/server.mjs), whose 96 KB hold the drawings on the canvas too.
  const HERE = { most: 100, chars: 20000 }, PUBLIC = { most: 20, chars: 20000, room: 48 * 1024 };
  const alone = !document.querySelector("[data-canvas]");
  const threads = new Map();
  let syncComposer = () => {};
  // The feed stays pinned to its end while the reader is there; scrolled up, it stays put and Jump to latest appears,
  // marked when something new arrives below. Each thread keeps its own place. The log itself is quiet (aria-live off),
  // since a streamed answer rewrites its text many times a second; a status line says each finished turn once.
  const jump = document.createElement("button");
  jump.type = "button";
  jump.hidden = true;
  jump.className = "sticky bottom-0 self-center shrink-0 inline-flex items-center h-8 ps-0 pe-4 rounded-full border border-neutral-6 bg-neutral-1 shadow-sm state fg-neutral-12 text-base cursor-pointer";
  jump.innerHTML = '<i class="icon size-8 p-1.5 -ms-px ph ph-arrow-down"></i><span data-jump-label>Jump to latest</span>';
  scroller.append(jump);
  scroller.setAttribute("aria-live", "off");
  const status = document.createElement("p");
  status.setAttribute("role", "status");
  status.className = "sr-only";
  root.append(status);
  const announce = (text) => { status.textContent = ""; setTimeout(() => { status.textContent = text; }, 50); };
  const AT_END = 32;
  const atEnd = () => scroller.scrollHeight - scroller.scrollTop - scroller.clientHeight <= AT_END;
  const showJump = (fresh) => {
    jump.hidden = cur.pinned;
    if (fresh !== undefined) jump.querySelector("[data-jump-label]").textContent = fresh ? "New messages below" : "Jump to latest";
  };
  const toEnd = () => { scroller.scrollTop = scroller.scrollHeight; cur.top = scroller.scrollTop; cur.pinned = true; showJump(false); };
  // A scroll event lands a frame after the scroll that caused it, and the feed may have grown since; only a move up
  // from where the feed last stood unpins it.
  scroller.addEventListener("scroll", () => {
    cur.pinned = atEnd() || (cur.pinned && scroller.scrollTop >= cur.top - 2);
    cur.top = scroller.scrollTop;
    showJump(cur.pinned ? false : undefined);
  }, { passive: true });
  jump.addEventListener("click", toEnd);
  const thread = (id) => {
    let t = threads.get(id);
    if (t) return t;
    const el = document.createElement("div");
    el.className = "grow flex flex-col gap-6";
    el.dataset.thread = id;
    el.hidden = true;
    scroller.insertBefore(el, jump);
    // turn: the live turn under way; back: words that weren't answered, until the box takes them back.
    t = { id, el, history: [], busy: null, turn: null, back: "", pending: null, status: "idle", failed: false, pinned: true, top: 0, fresh: false };
    threads.set(id, t);
    if (session) empty(t);
    return t;
  };
  let cur = thread(root.dataset.thread || "main");
  cur.el.hidden = false;
  const running = () => [...threads.values()].filter((t) => t.busy).length;
  // Why a message or an action waits: shown under the composer until the next turn starts.
  const capped = (text = `${MAX_BUSY} sessions are working; send this when one finishes.`) => { note.hidden = false; note.textContent = text; note.dataset.cap = "1"; };
  const setStatus = (t, status) => {
    t.status = status;
    root.dispatchEvent(new CustomEvent("nowind:thread", { detail: { id: t.id, status } }));
    if (t === cur) syncComposer();
  };
  // Something was added to thread t: keep its end in view if the reader is there, or say there is more below.
  const follow = (t) => {
    if (t !== cur) { if (!t.pinned) t.fresh = true; return; }
    // The reader may have scrolled up since the feed last moved, before the scroll event says so. (A feed that got
    // shorter clamps its scroll to the new end, which is not a move up.)
    if (cur.pinned && scroller.scrollTop < cur.top - 2 && !atEnd()) cur.pinned = false;
    if (cur.pinned) { scroller.scrollTop = scroller.scrollHeight; cur.top = scroller.scrollTop; }
    else showJump(true);
  };

  // The agent's words are Markdown, drawn by markdown.js into a prose box whose blocks, headings and table cells sit closer than a page's.
  let md, talk;
  const PROSE = 'class="prose text-base max-w-text" style="--flow-gap:var(--space-xs);--prose-heading-gap:var(--space-md);--cell-padding:var(--space-xs)"';
  // The words of a text as a status line says them: no marks, and a code block by name.
  const spoken = (text) => {
    const { content } = Object.assign(document.createElement("template"), { innerHTML: md(text) });
    content.querySelectorAll("figure").forEach((f) => f.replaceWith(" code "));
    content.querySelectorAll("br").forEach((b) => b.replaceWith(" "));
    content.querySelectorAll("p, h1, h2, h3, h4, h5, h6, ul, ol, li, th, td").forEach((b) => { b.prepend(" "); b.append(" "); });
    return content.textContent.replace(/\s+/g, " ").trim();
  };

  const userBubble = (text, t = cur) => {
    t.el.querySelector("[data-empty]")?.remove();
    t.el.insertAdjacentHTML("beforeend", `<div role="article" aria-label="${esc(session.labels.user)}" class="self-end max-w-text px-3 py-2 rounded-md rounded-ee-2xs bg-neutral-12 fg-neutral-1"><p class="text-base wrap-anywhere fg-neutral-1">${esc(text)}</p></div>`);
  };

  // The feed's link to a surface the page's canvas shows.
  const drewLink = (id) => `<p><button type="button" data-reveal="${esc(id)}" class="${TRIGGER}"><i class="icon ph ph-frame-corners"></i><span>Drew ${esc(id)}: show it</span></button></p>`;

  const agentTurn = (t = cur) => {
    t.el.insertAdjacentHTML("beforeend", `<div role="article" aria-label="${esc(session.labels.agent)}" class="flex flex-col gap-4">
      ${session.presentation === "agent" ? '<div data-trace hidden></div>' : ""}
      <div data-text ${PROSE}></div>
      <div data-notes class="flex flex-col gap-3 max-w-text" hidden></div>
      <div data-surfaces class="grid grid-cols-2 gap-4 w-full max-w-form" hidden></div>
      <div data-actions class="flex flex-wrap items-center gap-1" hidden>
        <button type="button" data-copy-answer class="${GHOST}" aria-label="Copy answer"><i class="icon ph ph-copy"></i></button>
        <span data-meta class="ps-3 text-sm fg-neutral-11 tabular-nums"></span>
      </div>
    </div>`);
    const el = t.el.lastElementChild;
    let text = "", cut = false, ended = false;
    const notes = [], drawn = new Map();
    // Links and errors sit below the prose in their own box, since each piece of the answer draws the prose again.
    const addNote = (html) => { const box = el.querySelector("[data-notes]"); box.hidden = false; box.insertAdjacentHTML("beforeend", html); };
    // The trace, drawn by the Trace contract: one line that rolls the steps up (the running step's name while it runs,
    // then what the turn did and its time), the steps behind it, each with its facts. A disclosure the reader opened or
    // closed stays that way as the trace redraws.
    const steps = new Map(), opened = new Map();
    let total = null;
    const paint = async () => {
      const box = el.querySelector("[data-trace]");
      if (!box || !steps.size) return;
      let lib, render;
      try { [{ lib }, { render }] = await Promise.all([a2ui(), import(new URL("../../../packages/components/lib/render.mjs", here))]); } catch (e) {
        // Without the catalog the trace still says where the turn stands, as plain text.
        box.hidden = false; box.className = "ps-4 text-base fg-neutral-11"; box.textContent = [...steps.values()].at(-1).label;
        console.warn("trace: the catalog didn't load", e);
        return;
      }
      const all = [...steps.values()], running = total === null && all.find((s) => s.status === "running");
      const briefs = all.filter((s) => s.status !== "running").map((s) => s.brief).filter(Boolean).join(", ");
      const items = all.map((s) => ({
        label: s.label,
        state: s.status === "running" || s.status === "failed" ? s.status : "done",
        status: s.status === "running" ? "Running" : s.time || (s.status === "failed" ? "Failed" : "Done"),
        ...(s.detail ? { detail: s.detail } : {}),
      }));
      const summary = running ? running.label : briefs ? briefs[0].toUpperCase() + briefs.slice(1) : "Done";
      const time = total !== null ? `${total.toFixed(1)} s` : running ? "Running" : "";
      box.innerHTML = render(lib.contracts.Trace, { summary, time, items });
      box.hidden = false;
      box.querySelectorAll("details").forEach((d, i) => {
        if (opened.has(i)) d.open = opened.get(i);
        d.querySelector("summary").addEventListener("click", () => opened.set(i, !d.open));
      });
    };
    // An answer that stopped partway offers to go on, until the thread's next message.
    const goOn = (why = true) => { cut = why; if (why === "limit") addNote('<p class="text-base fg-neutral-11">This answer reached its length limit.</p>'); addNote(`<p data-go-on><button type="button" class="${TRIGGER}"><i class="icon ph ph-arrow-down"></i><span>Continue</span></button></p>`); };
    return {
      el, goOn, addNote,
      get ended() { return ended; },
      get entry() { return { role: "assistant", content: this.text, ...(cut ? { cut } : {}), ...(drawn.size ? { drawn: [...drawn.values()] } : {}) }; },
      end(e) { ended = true; this.finish(e.duration); this.done([e.duration && `${e.duration.toFixed(1)} s`, e.tokens && `${e.tokens.toLocaleString("en")} tokens`].filter(Boolean).join(" · ")); if (e.cut) goOn("limit"); },
      // What went wrong, in the page's words (talk.js); what came of the answer stays, and can go on.
      wrong(facts) { ended = true; this.error(talk.wrong(facts, !!this.text, session.labels.noKey, !!t.turn?.on)); if (this.text && facts.code !== "limit") goOn(); },
      step(s) { steps.set(s.id, s); paint().then(() => follow(t)); },
      finish(duration) { total = duration ?? 0; paint().then(() => follow(t)); },
      delta(piece) { text += piece; el.querySelector("[data-text]").innerHTML = md(text); follow(t); },
      get prose() { return text; },
      done(meta) { const a = el.querySelector("[data-actions]"); a.hidden = false; a.querySelector("[data-meta]").textContent = meta; a.querySelector("[data-copy-answer]").dataset.text = text; a.hidden = !text; },
      halt() {
        for (const s of steps.values()) if (s.status === "running") steps.set(s.id, { ...s, status: "failed", label: `${s.label} stopped`, brief: "stopped" });
        paint();
      },
      error(message) {
        t.failed = true;
        for (const s of steps.values()) if (s.status === "running") steps.set(s.id, { ...s, status: "failed", label: `${s.label} stopped`, brief: "stopped" });
        paint();
        addNote(`<div role="alert" class="flex items-start gap-3 p-3 rounded-md border border-danger-6 bg-danger-3"><i class="icon ph ph-warning-circle fg-danger-11"></i><p class="text-base fg-danger-11">${esc(message)}</p></div>`); },
      async ui(e) {
        // A page with a canvas (the design studio) draws each surface there, larger, and keeps a link to it in the feed.
        const canvas = document.querySelector("[data-canvas]");
        if (canvas) {
          // The canvas sends the surface as it now stands with each message, so the history keeps only that it was drawn.
          notes.push(`[Drew surface ${e.surfaceId}]`);
          if (!el.querySelector(`[data-reveal="${CSS.escape(e.surfaceId)}"]`)) addNote(drewLink(e.surfaceId));
          canvas.dispatchEvent(new CustomEvent("nowind:surface", { detail: { thread: t.id, surfaceId: e.surfaceId, messages: e.messages } }));
          return;
        }
        notes.push(`[Drew surface ${e.surfaceId}: ${JSON.stringify(e.messages.find((m) => m.updateComponents).updateComponents.components)}]`);
        drawn.set(e.surfaceId, { surfaceId: e.surfaceId, messages: e.messages });
        const box = el.querySelector("[data-surfaces]");
        box.hidden = false;
        // A surface drawn again replaces the earlier drawing, so its derived ids (a dialog's, a tab's) stay unique on the page.
        for (const old of t.el.querySelectorAll(`[data-surface="${CSS.escape(e.surfaceId)}"]`)) old.remove();
        // Surfaces sit on a two-column grid, as widgets do on a home screen: a small widget takes one cell, the rest the row.
        const root = e.messages.find((m) => m.updateComponents)?.updateComponents.components.find((c) => c.id === "root");
        const cell = /^widget$/i.test(root?.component || "") && (root.size || "small") === "small" ? "col-span-1" : "col-span-2";
        box.insertAdjacentHTML("beforeend", `<div data-surface="${esc(e.surfaceId)}" class="${cell} min-w-0"></div>`);
        const target = box.lastElementChild;
        const { lib, Surface } = await a2ui();
        const surface = new Surface(target, lib, { onAction: (a) => act(a, e.surfaceId, t), onError: (errs) => this.error(errs.join(" ")) });
        for (const m of e.messages) surface.apply(m);
        follow(t);
      },
      get text() { return [text, ...notes].filter(Boolean).join("\n\n"); },
    };
  };

  const composer = () => {
    const models = config?.models || [];
    const model = models.find((m) => m.value === session.composer.model) || models[0];
    slot.innerHTML = `<form data-form class="flex flex-col rounded-lg border border-transparent hover:border-neutral-7 focus-within:border-accent-1-8 bg-neutral-a2 transition" aria-label="Message">
      <textarea data-input rows="2" class="px-4 py-4 border-0 bg-transparent resize-none field-sizing-content outline-0 text-base w-full" aria-label="Message" placeholder="${esc(session.composer.placeholder)}"></textarea>
      <div class="flex flex-wrap items-center gap-3 px-2 pb-2 select-none" role="toolbar" aria-label="Message actions">
        ${contextPicker()}
        ${alone ? `<button type="button" data-over class="${GHOST}" aria-label="Start over" hidden><i class="icon ph ph-arrow-counter-clockwise"></i></button>` : ""}
        <span class="grow"></span>
        <span data-mode role="status"></span>
        ${models.length ? `<button type="button" data-pick class="${TRIGGER}" popovertarget="pg-pick" aria-haspopup="listbox"></button>
        <div id="pg-pick" popover class="anchor-bottom-end w-fit p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
          <div class="flex flex-col">
            <span class="${HEAD}" id="pg-pick-model">Model</span>
            <div class="flex flex-col gap-inset" role="listbox" aria-labelledby="pg-pick-model" data-list="model"></div>
            <div class="flex flex-col gap-2 px-4 pt-3 pb-3 border-t border-neutral-2" data-thinking>
              <div class="flex justify-between text-sm font-medium"><label for="pg-level">Thinking</label><span class="fg-accent-1-11" data-level-name></span></div>
              <input id="pg-level" type="range" min="0" step="1" class="w-full" data-level>
            </div>
          </div>
        </div>` : ""}
        <button type="button" data-when="empty" class="${ROUND} bg-transparent fg-neutral-11" aria-label="Dictate" disabled><i class="icon ph ph-microphone size-6"></i></button>
        <button type="submit" data-when="text" class="${ROUND} bg-neutral-12 fg-neutral-1" aria-label="Send" hidden><i class="icon ph-bold ph-arrow-up size-6"></i></button>
        <button type="button" data-stop class="${ROUND} bg-neutral-12 fg-neutral-1" aria-label="Stop" hidden><i class="icon ph-bold ph-stop size-6"></i></button>
      </div>
    </form>`;
    const form = slot.querySelector("[data-form]"), input = form.querySelector("[data-input]");
    paintMode();
    // One trigger names the model and its thinking level; its popover lists both, each a listbox of options.
    let chosen = { model: model?.value, thinking: session.composer.thinking };
    const short = (t) => (t?.label || "").replace(/^Thinking:\s*/i, "");  // the level's own word (Off, Low…)
    const paintPick = () => {
      const trigger = form.querySelector("[data-pick]");
      if (!trigger) return;
      const m = models.find((x) => x.value === chosen.model) || models[0];
      const levels = m.thinkingOptions || [];
      if (!levels.some((t) => t.value === chosen.thinking)) chosen.thinking = levels[0]?.value;
      const level = levels.find((t) => t.value === chosen.thinking);
      const opts = (list, key) => list.map((o) => `<button type="button" role="option" data-key="${key}" data-value="${esc(o.value)}" aria-selected="${o.value === chosen[key]}" class="${OPTION}"><span>${esc(o.label)}</span><i class="icon ph ph-check${o.value === chosen[key] ? "" : " invisible"}" aria-hidden="true"></i></button>`).join("");
      const list = form.querySelector('[data-list="model"]');
      if (!list.children.length) list.innerHTML = opts(models, "model");
      else for (const o of list.querySelectorAll('[role="option"]')) {  // in place, so a keyboard pick keeps its focus
        const on = o.dataset.value === chosen.model;
        o.setAttribute("aria-selected", on);
        o.querySelector(".ph-check").classList.toggle("invisible", !on);
      }
      const slider = form.querySelector("[data-level]");
      form.querySelector("[data-thinking]").hidden = levels.length < 2;
      slider.max = Math.max(0, levels.length - 1);
      slider.value = Math.max(0, levels.indexOf(level));
      slider.setAttribute("aria-valuetext", short(level));
      form.querySelector("[data-level-name]").textContent = short(level);
      // As the Composer contract draws it: the model, then the level in its own span, spaced by the button's gap; the first
      // level (Off) goes unnamed.
      trigger.innerHTML = `<span class="font-medium">${esc(m.label)}</span>${levels.length > 1 && levels.indexOf(level) > 0 ? `<span>${esc(short(level))}</span>` : ""}`;
    };
    form.querySelector("#pg-pick")?.addEventListener("click", (e) => {
      const o = e.target.closest('[role="option"]');
      if (!o) return;
      chosen[o.dataset.key] = o.dataset.value;
      paintPick();
    });
    form.querySelector("[data-level]")?.addEventListener("input", (e) => {
      const m = models.find((x) => x.value === chosen.model) || models[0];
      chosen.thinking = (m.thinkingOptions || [])[Number(e.target.value)]?.value;
      paintPick();
    });
    paintPick();
    form.chosen = chosen;
    // Focus goes back to the box when its button goes away (a send, a stop, an answer that ends with Stop focused), never
    // just because an answer ended: by then the reader may be elsewhere, in the studio's canvas for one.
    const sync = () => {
      const empty = !input.value.trim();
      if (!cur.busy && document.activeElement === form.querySelector("[data-stop]")) input.focus();
      form.querySelector("[data-when=empty]").hidden = !empty || !!cur.busy;
      form.querySelector("[data-when=text]").hidden = empty || !!cur.busy;
      form.querySelector("[data-stop]").hidden = !cur.busy;
      const over = form.querySelector("[data-over]");
      if (over) over.hidden = !cur.history.length;
    };
    syncComposer = sync;
    input.addEventListener("input", sync);
    input.addEventListener("keydown", (e) => { if (talk.sends(e)) { e.preventDefault(); if (input.value.trim() && !cur.busy) form.requestSubmit(); } });
    // Enter in one of the form's own menus would send the draft: there it turns a switch, and does nothing on the slider.
    form.addEventListener("keydown", (e) => {
      if (e.key !== "Enter" || !e.target.matches("input")) return;
      e.preventDefault();
      if (e.target.type === "checkbox" && !e.repeat) e.target.click();
    });
    form.addEventListener("submit", async (e) => { e.preventDefault(); const text = input.value.trim(); if (!text || cur.busy) return;
      if (running() >= MAX_BUSY) { capped(); return; }
      if (mode === "replay" && text !== replay[turn]?.prompt && !(await reach())) return;
      if (cur.busy || input.value.trim() !== text) return;
      if (note.dataset.own) setMode(mode, ...standing);
      input.value = ""; toEnd(); ask(text, text, cur).finally(sync); sync(); input.focus(); });
    // One press on the sample's prompt selects it, so typing replaces it; an empty box left alone gets it back.
    input.addEventListener("focus", () => { if (mode === "replay" && input.value && input.value === input.dataset.sample) setTimeout(() => input.select()); });
    input.addEventListener("blur", () => { if (cur.busy || input.value.trim()) return; if (note.dataset.own) setMode(mode, ...standing); if (mode === "replay") prefill(); });
    // A press on Stop leaves the focus where it was until the click: the answer may end in between, and take Stop away.
    form.querySelector("[data-stop]").addEventListener("mousedown", (e) => e.preventDefault());
    form.querySelector("[data-stop]").addEventListener("click", () => { cur.busy?.abort(); input.focus(); });
    form.querySelector("[data-over]")?.addEventListener("click", () => { cur.busy?.abort(); cur.history = []; cur.turn = null; empty(cur); save(); sync(); input.focus(); });
    wireContext(form);
    if (mode === "replay") prefill();
    sync();
    return { sync };
  };

  // The reader's own words, sent while the sample plays, need an agent: look for one again (a key may have been set, or a
  // new day begun). Without one the words stay in the box and the note says why. They also stay when one that has
  // something to say first is found (where the words go), and when the composer is drawn again for its models: the note
  // asks for another press. The note stands until the box is sent or left empty, and the page's own comes back.
  let reaching = false;
  async function reach() {
    if (reaching) return false;
    reaching = true;
    const known = !!config;
    try { await connect(); } finally { reaching = false; }
    if (config?.hasKey) {
      standing = lively();
      setMode("live", ...standing);
      if (known && !config.note) return true;
      if (!known) { const kept = slot.querySelector("[data-input]").value; composer(); const input = slot.querySelector("[data-input]"); input.value = kept; syncComposer(); input.focus(); }
      own("live", `${config.note || "A live agent is here now."} Your message is still in the box. Send it again to ask.`);
      return false;
    }
    standing = resting();
    own("replay", `${config ? (config.note ? "" : `${session.labels.noKey} `) : "No live agent answered. "}Your message is still in the box.${replay[turn] ? " Clear it to play the sample." : ""}`);
    return false;
  }

  // What the agent reads with every message: a standing setting, so one button with a count stands for it, and its
  // popover lists every source with a switch, what it holds and how long it is.
  const thousands = (n) => (n < 1000 ? String(n) : `${Math.round(n / 1000)}k`);
  const contextPicker = () => `<button type="button" data-context popovertarget="pg-context" aria-haspopup="dialog" class="inline-flex items-center h-8 ps-0 pe-4 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 hover:fg-neutral-12 text-base cursor-pointer"><i class="icon ph ph-stack size-8 p-1.5 -ms-px" aria-hidden="true"></i><span class="font-medium tabular-nums" data-context-count></span></button>
        <div id="pg-context" popover role="dialog" aria-labelledby="pg-context-title" class="anchor-bottom w-80 p-inset rounded-md bg-neutral-1 border border-neutral-3 shadow-lg">
          <div class="flex items-baseline justify-between gap-4 px-4 pt-3 pb-1"><span id="pg-context-title" class="text-lg font-semibold">Context</span><span data-context-total class="text-sm fg-neutral-11 tabular-nums"></span></div>
          ${contextFile.sources.map((s) => `<label class="flex flex-col gap-0.5 px-4 py-2 rounded-sm fg-neutral-12 hover:fg-accent-1-11 cursor-pointer transition-colors">
            <span class="flex items-center gap-3"><i class="icon ph ${ICON[s.type] || "ph-file"} size-6 p-0.5 fg-neutral-11" aria-hidden="true"></i><span class="grow flex items-baseline justify-between gap-3"><span class="text-base font-medium">${esc(s.label)}</span><span data-context-size="${esc(s.id)}" class="text-sm fg-neutral-11 tabular-nums"></span></span><input type="checkbox" role="switch" data-source="${esc(s.id)}" aria-label="${esc(s.label)}"${s.description ? ` aria-describedby="pg-context-${esc(s.id)}"` : ""}${attached.includes(s.id) ? " checked" : ""}></span>
            ${s.description ? `<span id="pg-context-${esc(s.id)}" class="ps-9 text-sm fg-neutral-11">${esc(s.description)}</span>` : ""}
          </label>`).join("")}
        </div>`;
  const wireContext = (form) => {
    const panel = form.querySelector("#pg-context"), sizes = {}, cut = {};
    const paint = () => {
      const of = contextFile.sources.length, on = attached.length;
      form.querySelector("[data-context-count]").textContent = on;
      form.querySelector("[data-context]").setAttribute("aria-label", `Context: ${on} of ${of} sources on`);
      for (const s of contextFile.sources) if (sizes[s.id]) panel.querySelector(`[data-context-size="${CSS.escape(s.id)}"]`).textContent = `${cut[s.id] ? "cut to " : ""}${thousands(sizes[s.id])}`;
      const total = attached.reduce((n, id) => n + (sizes[id] || 0), 0);
      panel.querySelector("[data-context-total]").textContent = !on ? "Nothing sent" : attached.every((id) => sizes[id]) ? `${thousands(total)} characters a message` : "";
    };
    panel.addEventListener("change", () => {
      const on = new Set([...panel.querySelectorAll("[data-source]:checked")].map((i) => i.dataset.source));
      attached = contextFile.sources.map((s) => s.id).filter((id) => on.has(id));
      paint();
    });
    // The gateway measures each source; a static host has none, so the sizes stay blank there.
    panel.addEventListener("toggle", async (e) => {
      if (e.newState !== "open" || !config) return;
      await Promise.all(contextFile.sources.filter((s) => !sizes[s.id]).map(async (s) => {
        try { const r = await fetch(api(`context?source=${encodeURIComponent(s.id)}`)); if (r.ok) ({ characters: sizes[s.id], cut: cut[s.id] } = await r.json()); } catch {}
      }));
      paint();
    });
    paint();
  };

  // The sample's next prompt waits in the box, where the reader's own words replace it; words already there stay.
  const prefill = () => {
    const input = slot.querySelector("[data-input]");
    if (input.value.trim() && input.value !== input.dataset.sample) return;
    input.value = input.dataset.sample = replay[turn]?.prompt || "";
    input.dispatchEvent(new Event("input"));
    if (document.activeElement === input) input.select();
    if (!replay[turn] && !note.textContent.includes(OVER)) setMode("replay", ...(standing = [[standing[0], OVER].filter(Boolean).join(" "), standing[1]]));
  };

  // One load of the runtime and catalog, shared by every caller that asks while it is still loading.
  let a2uiLib = null;
  const a2ui = () => (a2uiLib ||= import(new URL("../../../packages/a2ui/src/a2ui.js", here)).then(async (mod) => ({ lib: await mod.loadCatalog(), Surface: mod.Surface })).catch((e) => { a2uiLib = null; throw e; }));

  // The canvas's checks found something in a drawing: with a live gateway the findings go back to the agent as the next
  // turn, once the current one ends, so it redraws. Returns false in the replay, which has no agent to ask.
  function repair(t, text, shown) {
    if (mode !== "live") return false;
    if (t.busy || running() >= MAX_BUSY) t.pending = [text, shown]; else ask(text, shown, t, true);
    return true;
  }

  // A pressed button on a surface: the action becomes the next user turn, as A2UI hosts do.
  function act(a, surfaceId, t = cur) {
    if (t.busy || running() >= MAX_BUSY) { capped(t.busy ? "This session is still working; press it again when it finishes." : undefined); return; }
    if (mode !== "live") { note.hidden = false; note.textContent = "In the replay, actions stop here; with a live gateway they go to the agent as your next message."; return; }
    const shown = `${session.labels.action} ${a.name}`;
    const sent = `${session.labels.action} "${a.name}" on surface ${surfaceId}. Context: ${JSON.stringify(a.context)}`;
    if (t === cur) toEnd();
    ask(sent, shown, t);
  }

  async function ask(text, shown = text, t = cur, fix = false) {
    const offers = [...t.el.querySelectorAll("[data-go-on]")], on = text === talk.GO_ON;
    for (const o of offers) o.hidden = true;
    t.back = "";
    userBubble(shown, t);
    const view = agentTurn(t);
    view.el.setAttribute("aria-busy", "true");
    follow(t);
    const ctrl = new AbortController(), began = mode;
    t.busy = ctrl;
    t.failed = false;
    if (note.dataset.cap) { delete note.dataset.cap; setMode(mode, ...standing); }
    setStatus(t, "busy");
    slot.querySelectorAll("[popover]").forEach((p) => p.matches(":popover-open") && p.hidePopover());
    try {
      // A page with a canvas may say what the thread's turn is about (the studio's frame, and what is picked in it), so
      // the agent knows what a message means; it goes to the agent with the message, not into the feed.
      const context = document.querySelector("[data-canvas]")?.canvasContext?.(t.id);
      // Only the reader's own words go back in the box: not a pressed button's, nor Continue's, nor what a repair asked.
      if (mode === "live") { t.turn = { view, on, words: fix || on || text !== shown ? "" : shown }; await live(context ? `${text}\n\n${context}` : text, shown === text ? "" : shown, view, ctrl, t, fix); }
      else await play(view, ctrl);
    } catch (e) {
      if (ctrl.signal.aborted) view.halt(); else view.error(String(e.message || e));
    } finally {
      t.busy = null;
      if (began === "live" && t.failed && !view.text) t.back = t.turn?.words || "";
      t.turn = null;
      // An answer that stopped partway can still go on while it is the talk's last: this turn got no answer.
      const open = !view.text && t.history.at(-1)?.cut;
      for (const o of offers) if (open) o.hidden = false; else o.remove();
      view.el.removeAttribute("aria-busy");
      follow(t);
      // One announcement per finished turn, for the thread on screen: its first words, or that it stopped. A failed
      // turn's alert speaks for itself.
      if (t === cur && !t.failed) {
        const words = spoken(view.prose);
        announce(ctrl.signal.aborted ? `${session.labels.agent}: stopped.` : `${session.labels.agent}: ${words.length > 160 ? words.slice(0, 157) + "…" : words || "done."}`);
      }
      setStatus(t, t.failed ? "error" : "idle");
      // A message that wasn't answered goes back in the box, unless the reader has typed something else by now.
      if (t === cur) { giveBack(); t.back = ""; }
      if (mode === "replay") prefill();
      syncComposer();
      save();
      // A repair that waited, this thread's first, then any other thread's, as turns free up.
      // A turn is counted from when it is scheduled, so the cap holds however many repairs wait.
      let free = MAX_BUSY - running();
      for (const x of new Set([t, ...threads.values()])) {
        if (free > 0 && x.pending && !x.busy) { const p = x.pending; x.pending = null; free--; setTimeout(() => { if (mode === "live") ask(...p, x, true); }); }
      }
    }
  }

  // The words of the shown thread that weren't answered, back in an empty box (one with the sample's prompt counts as empty).
  function giveBack() {
    const input = slot.querySelector("[data-input]");
    if (!cur.back || !input || (input.value.trim() && input.value !== input.dataset.sample)) return;
    input.value = cur.back;
    cur.back = "";
    syncComposer();
  }

  // What went wrong with a message, for the page's words about it (talk.js).
  const trouble = (facts) => Object.assign(new Error("the message wasn't answered"), { facts });
  // Sends the message and draws the answer. The history keeps what came of an answer, stopped or broken off too; a message
  // that got nothing leaves it, so the next one isn't sent behind it; one the reader stopped stays, but not Continue's.
  async function live(text, shown, view, ctrl, t, fix) {
    const history = t.history;
    history.push({ role: "user", content: text, ...(shown ? { shown } : {}) });
    try { await request(history, view, ctrl, t, fix); }
    catch (e) { if (!e.facts) throw e; view.wrong(e.facts); }
    finally { if (view.text) history.push(view.entry); else if (!ctrl.signal.aborted || t.turn?.on) history.pop(); }
  }
  async function request(history, view, ctrl, t, fix) {
    const form = slot.querySelector("[data-form]");
    const res = await fetch(api("chat"), {
      method: "POST", signal: ctrl.signal, headers: { "content-type": "application/json", ...passed() },
      // The page's context rides on the newest message only: an older one's is stale, and would be paid for again.
      body: JSON.stringify({ model: form.chosen?.model, thinking: form.chosen?.thinking, context: { sources: attached },
        messages: talk.sent(history.map((m, i) => (m.role === "user" && i < history.length - 1 ? { ...m, content: m.content.replace(/\n\n\[Canvas:[\s\S]*$/, "") } : m)), server ? PUBLIC : HERE),
        surfaces: document.querySelector("[data-canvas]")?.canvasSurfaces?.(t.id), ...(fix ? { repair: true } : {}) }),
    }).catch((e) => { throw ctrl.signal.aborted ? e : trouble({ lost: true }); });
    if (!res.ok) { const j = await res.json().catch(() => ({})); if (j.code === "limit") await spent(j.error); throw trouble({ status: res.status, code: j.code, error: j.error }); }
    await stream(res.body, view).catch((e) => { if (view.ended) return; throw ctrl.signal.aborted ? e : trouble(e instanceof SyntaxError ? { silent: true } : { lost: true }); });
    // An answer ends with its own word for it (complete or error); without one, it broke off on the way.
    if (!view.ended && !ctrl.signal.aborted) throw trouble({ silent: true });
  }

  // The public server has no answers left today: the page goes over to its sample, which the next message plays.
  async function spent(message) {
    await loadReplay();
    for (const t of threads.values()) t.pending = null;
    showLimit(message);
    setMode("replay", ...(standing = ["", message]));
  }

  async function stream(body, view) {
    const reader = body.getReader(), dec = new TextDecoder();
    let buf = "";
    for (;;) {
      const { value, done } = await reader.read();
      if (done) break;
      buf += dec.decode(value, { stream: true });
      let nl;
      while ((nl = buf.indexOf("\n")) >= 0) {
        const line = buf.slice(0, nl).trim();
        buf = buf.slice(nl + 1);
        if (line) await handle(JSON.parse(line), view);
      }
    }
  }

  const handle = (e, view) => {
    if (e.type === "step") view.step(e);
    else if (e.type === "delta") view.delta(e.text);
    else if (e.type === "ui") view.ui(e);
    else if (e.type === "complete") view.end(e);
    else if (e.type === "error") { view.wrong({ code: e.code, message: e.message }); if (e.code === "limit") return spent(e.message); }
  };

  async function play(view, ctrl) {
    const rec = replay[turn++];
    const wait = (ms) => new Promise((r, j) => { const t = setTimeout(r, ms); ctrl.signal.addEventListener("abort", () => { clearTimeout(t); j(new Error("stopped")); }); });
    for (const e of rec.events) {
      if (e.type === "delta") {
        for (const piece of e.text.match(/\S+\s*|\s+/g) || []) { view.delta(piece); await wait(18); }
      } else { handle(e, view); await wait(e.type === "step" ? 220 : 0); }
    }
  }

  // Live or Replay, as a small badge just before the model button (drawn again whenever the composer is).
  let modeHint = "";
  const paintMode = () => {
    const modeBadge = slot.querySelector("[data-mode]");
    if (!modeBadge) return;
    if (!mode) { modeBadge.className = "inline-flex items-center h-6 ps-0 pe-2.5 rounded-full border border-neutral-6 text-sm font-mono font-medium fg-neutral-11"; modeBadge.innerHTML = `<i class="icon size-6 p-1.5 -ms-px ph-bold ph-circle-notch animate-spin"></i><span>Connecting</span>`; return; }
    const live = mode === "live";
    modeBadge.title = modeHint;
    modeBadge.className = `inline-flex items-center h-6 ps-0 pe-2.5 rounded-full border text-sm font-mono font-medium ${live ? "border-success-6 bg-success-3 fg-success-11" : "border-neutral-6 bg-neutral-3 fg-neutral-11"}`;
    modeBadge.innerHTML = `<i class="icon size-6 p-1.5 -ms-px ph-bold ${live ? "ph-lightning" : "ph-play"}"></i><span>${esc(live ? (config?.pass ? "No limits" : session.labels.live) : session.labels.replay)}</span>`;
  };
  // message goes under the composer; hint is only the badge's tooltip.
  // While the chat is live, the server's note (how often it answers, where the words go) is that hint.
  // standing is the page's own message and hint, which come back after one about the reader's words (own).
  const OVER = "The sample has ended. Reload the page to play it again.";
  let standing = ["", ""];
  const own = (m, message) => { setMode(m, message, standing[1]); note.dataset.own = "1"; };
  const wrong = () => (config?.pass === false ? "The pass in your link isn't the server's, so the daily limits hold. Open your link again, or add #pass= to this address to forget the pass." : "");
  const lively = () => [wrong(), config.note || ""];
  const resting = () => (config ? [wrong(), config.note || session.labels.noKey] : [session.labels.replayNote, ""]);
  const setMode = (m, message, hint = "") => {
    delete note.dataset.own;
    mode = m;
    modeHint = hint;
    paintMode();
    note.hidden = !message;
    note.textContent = message || "";
  };

  const empty = (t = cur) => {
    t.el.innerHTML = `<div data-empty class="flex flex-col items-start gap-4 w-full max-w-text">
      <span class="inline-flex items-center justify-center size-24 shrink-0 rounded-full bg-accent-1-3 fg-accent-1-11"><i class="icon icon-xl ph ph-chat-circle-dots"></i></span>
      <p class="text-base fg-neutral-11">${esc(session.labels.empty)}</p>
      ${mode === "live" && session.composer.suggestions?.length ? `<div class="flex flex-wrap gap-2 w-full">${session.composer.suggestions.map((s) => `<button type="button" data-suggest class="inline-flex items-center h-6 px-2.5 max-w-full rounded-full state border border-neutral-6 bg-transparent fg-neutral-12 text-sm cursor-pointer"><span class="truncate">${esc(s)}</span></button>`).join("")}</div>` : ""}
    </div>`;
    t.el.querySelectorAll("[data-suggest]").forEach((b) => b.addEventListener("click", () => { const i = slot.querySelector("[data-input]"); i.value = b.textContent.trim(); i.dispatchEvent(new Event("input")); i.focus(); }));
  };

  root.addEventListener("click", (e) => {
    const on = e.target.closest("[data-go-on] button");
    if (on) {
      const t = threads.get(on.closest("[data-thread]").dataset.thread);
      if (t.busy || running() >= MAX_BUSY) capped();
      else if (mode !== "live") capped("There is no live agent to continue this answer now.");
      else { toEnd(); ask(talk.GO_ON, talk.GO_ON, t); slot.querySelector("[data-input]").focus(); }
      return;
    }
    const r = e.target.closest("[data-reveal]");
    if (r) root.dispatchEvent(new CustomEvent("nowind:reveal", { bubbles: true, detail: { thread: r.closest("[data-thread]").dataset.thread, surfaceId: r.dataset.reveal } }));
  });

  // A thread drawn again from its history (a page that keeps its threads between visits): the user's words without the
  // context the page added, and the agent's prose, with the notes the feed kept for it drawn as links again where the page has a canvas.
  const restore = (t, history) => {
    t.history = history.map((m) => ({ ...m }));
    t.el.innerHTML = "";
    for (const m of t.history) {
      if (m.role === "user") { userBubble(m.shown || m.content.replace(/\n\n\[Canvas:[\s\S]*$/, ""), t); continue; }
      const blocks = m.content.split(/\n\n/), prose = blocks.filter((b) => !b.startsWith("[Drew surface")).join("\n\n");
      const view = agentTurn(t);
      view.delta(prose);
      view.done("");
      if (!alone) for (const id of new Set(blocks.map((b) => b.match(/^\[Drew surface (.+)\]$/)?.[1]).filter(Boolean))) view.addNote(drewLink(id));
      else for (const e of m.drawn || []) view.ui(e).catch((err) => console.warn("agent chat: a kept drawing didn't load", err));
      if (m.cut && m === t.history.at(-1)) view.goOn(m.cut);
    }
    if (!t.history.length) empty(t);
  };

  // The conversation as a reload finds it. On the way out a turn may still run: what came of its answer is kept, to go on
  // with, and a message with no answer yet goes back in the box.
  let store = null;
  try { store = sessionStorage; } catch {}
  function save(leaving = false) {
    const input = slot.querySelector("[data-input]");
    if (!alone || !store || !input) return;
    let history = cur.history, draft = input.value === input.dataset.sample ? "" : input.value;
    if (leaving && cur.turn) {
      const { view, words } = cur.turn;
      if (view.text) history = [...history, { ...view.entry, ...(view.ended ? {} : { cut: true }) }]; else { history = history.slice(0, -1); draft ||= words; }
    }
    if (!talk.keep(session.id, { history, draft }, store)) own(mode, "This conversation is too long for the browser to keep. A reload clears it.");
  }
  addEventListener("pagehide", () => save(true));

  let ready;
  root.chatReady = new Promise((r) => (ready = r));
  root.chat = {
    use(id) {
      if (cur) cur.top = scroller.scrollTop;
      cur = thread(id);
      for (const x of threads.values()) x.el.hidden = x !== cur;
      syncComposer();
      scroller.scrollTop = cur.pinned ? scroller.scrollHeight : cur.top;
      cur.top = scroller.scrollTop;
      showJump(cur.fresh);
      cur.fresh = false;
      giveBack();
    },
    status: (id) => threads.get(id)?.status || "idle",
    history: (id) => threads.get(id)?.history || [],
    // The last thing the reader said in a thread, as shown in its feed (so a turn still running counts).
    asked: (id) => [...(threads.get(id)?.el.querySelectorAll(`[role="article"][aria-label="${CSS.escape(session.labels.user)}"]`) || [])].at(-1)?.textContent.trim() || "",
    restore: (id, history) => restore(thread(id), history),
    drop(id) { const t = threads.get(id); if (!t) return; t.busy?.abort(); t.el.remove(); threads.delete(id); },
    repair: (id, text, shown) => repair(thread(id), text, shown),
    act: (id, a, surfaceId) => act(a, surfaceId, thread(id)),
  };

  root.addEventListener("click", async (e) => {
    const b = e.target.closest("[data-copy], [data-copy-answer]");
    if (!b) return;
    const text = b.dataset.text ?? b.closest("figure").querySelector("code").textContent;
    try { await navigator.clipboard.writeText(text); b.setAttribute("aria-label", "Copied"); setTimeout(() => b.setAttribute("aria-label", b.hasAttribute("data-copy") ? "Copy code" : "Copy answer"), 1500); } catch {}
  });

  // The owner's own link ends in #pass= and the server's pass, which lifts the day's limits. This browser keeps it and
  // sends it to the public server alone. It leaves the address at once, so a copied address or a screenshot doesn't hold
  // it; a fragment never reaches a server's log. #pass= with nothing after it forgets it.
  const PASS = "nowind-studio-pass";
  const takePass = () => {
    const m = location.hash.match(/^#pass=(.*)$/);
    if (!m) return false;
    try { if (/^[!-~]+$/.test(m[1])) localStorage.setItem(PASS, m[1]); else localStorage.removeItem(PASS); } catch {}
    history.replaceState(history.state, "", location.pathname + location.search);
    return true;
  };
  const passed = () => { let p = ""; try { p = localStorage.getItem(PASS) || ""; } catch {} return p && server && server === session.connection.server ? { "x-studio-pass": p } : {}; };
  takePass();
  window.addEventListener("hashchange", () => { if (takePass()) location.reload(); });

  // This machine's gateway first, then the public server, which answers only the published site.
  async function connect() {
    config = null;
    for (const base of ["", session.connection.server].filter((b) => b !== undefined)) {
      server = base;
      try { const r = await fetch(api("config"), { headers: passed() }); if (r.ok) { config = await r.json(); break; } } catch {}
    }
    showLimit(config && !config.hasKey && config.note ? config.note : "");
  }

  async function loadReplay() {
    if (replay.length) return;
    const at = new URL(root.dataset.session, here);
    replay = (await (await fetch(new URL(session.connection.replay, at))).text()).split("\n").filter(Boolean).map((l) => JSON.parse(l));
  }

  (async () => {
    ({ markdown: md } = await import(new URL("markdown.js", here)));
    talk = await import(new URL("talk.js", here));
    session = await (await fetch(new URL(root.dataset.session, here))).json();
    contextFile = await (await fetch(new URL(session.connection.context, new URL(root.dataset.session, here)))).json();
    attached = [...session.context.sources];
    await connect();
    standing = config?.hasKey ? lively() : resting();
    setMode(config?.hasKey ? "live" : "replay", ...standing);
    if (mode === "replay") await loadReplay();
    const was = alone && store ? talk.kept(session.id, store) : null;
    if (was?.history.length) restore(cur, was.history);
    for (const t of threads.values()) if (!t.el.children.length) empty(t);
    composer();
    if (was?.draft) { slot.querySelector("[data-input]").value = was.draft; syncComposer(); }
    ready();
  })();
})();
