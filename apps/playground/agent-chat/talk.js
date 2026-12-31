// What the chat decides about a message (chat.js), with nothing of the page in it: which Enter sends, what a failure says,
// and what a talk leaves for a reload. tooling/checks/chat.test.mjs holds it.

// Enter sends. Shift and Enter is a new line, and the Enter that ends an input method's word is the word's (229: Safari
// reports it with isComposing already off).
export const sends = (e) => e.key === "Enter" && !e.shiftKey && !e.isComposing && e.keyCode !== 229;

// What a person sends to have an answer that stopped partway go on.
export const GO_ON = "Continue your last answer where it stopped.";

// What a message that wasn't answered in full says: what happened, then what to do. The first is what is known of it: lost
// (the connection failed), silent (the server ended without its last word, or garbled it), status and error (the server
// refused, in its words), code, and message (the answer's own error event, the model service's words when code is
// "provider"). partway: some of the answer came. on: Continue asked, not the reader's own words. "" when nothing went wrong.
export function wrong({ lost, silent, status, code, error, message } = {}, partway = false, noKey = "", on = false) {
  const again = partway ? "Press Continue for the rest." : on ? "Press Continue again." : "Your message can be sent again.";
  const said = (text) => /[.!?]$/.test(text) ? text : `${text}.`;
  if (code === "no-key") return noKey;
  if (code === "limit") return partway ? "The answer stopped at today's limit." : on ? "The answer couldn't go on." : "This message wasn't answered.";
  if (lost || (silent && partway)) return partway ? "The connection was lost partway through the answer. Check it, then press Continue for the rest." : `The agent couldn't be reached. Check your connection, then ${on ? "press Continue" : "send your message"} again.`;
  if (silent) return `The server stopped before it answered. Wait a minute. ${again}`;
  if (code === "provider") return `The model service had a problem${message ? ` and said "${message}"` : ""}. Wait a minute. ${again}`;
  if (message) return `${said(message)} ${again}`;
  if (status >= 500 || (status && !error)) return `${error ? `${said(error)} ` : `The server had a problem (${status}). Wait a minute. `}${again}`;
  if (status) return `The server didn't take this message: ${said(error)}`;
  return "";
}

// A talk as a reload finds it: its messages, a drawing beside the answer that drew it, and the words that hadn't left the
// box. It lives as long as the tab (sessionStorage). A talk the browser has no room for goes without its drawings, and
// when that is still too long it isn't kept: keep says false, so the page can say so before a reload.
const KEY = "nowind-talk-";
export function keep(id, { history, draft = "" }, store) {
  const talk = (drawings) => JSON.stringify({ draft, history: drawings ? history : history.map(({ drawn, ...m }) => m) });
  try {
    if (!history.length && !draft) { store.removeItem(KEY + id); return true; }
    try { store.setItem(KEY + id, talk(true)); } catch { store.setItem(KEY + id, talk(false)); }
    return true;
  } catch { try { store.removeItem(KEY + id); } catch {} return false; }
}
export function kept(id, store) {
  try {
    const { history, draft } = JSON.parse(store.getItem(KEY + id));
    if (!Array.isArray(history) || history.some((m) => !["user", "assistant"].includes(m?.role) || typeof m.content !== "string")) return null;
    return { history, draft: typeof draft === "string" ? draft : "" };
  } catch { return null; }
}

// The newest messages the server takes, from a person's on, and only what it reads of each. It refuses a talk with one
// message over `chars` or with too much in all, so a long answer (its drawing is in it) goes with its end alone, which is
// where Continue goes on, and the oldest messages stay behind until the rest fits in `room` bytes. The newest always goes.
const CUT = "[The start of this answer is left out.]\n";
export function sent(history, { most = Infinity, chars = Infinity, room = Infinity } = {}) {
  const newest = history.slice(-most).map(({ role, content }) => ({ role, content: role === "assistant" && content.length > chars ? CUT + content.slice(CUT.length - chars).replace(/^[\uDC00-\uDFFF]/, "") : content }));
  const size = (m) => new TextEncoder().encode(JSON.stringify(m)).length + 1;
  let all = newest.reduce((n, m) => n + size(m), 0);
  while (newest.length > 1 && (newest[0].role !== "user" || all > room)) all -= size(newest.shift());
  return newest;
}
