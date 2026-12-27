// Pattern docs data for apps/docs/build/templates.mjs: one entry per pattern, a composition of components that answers one task
// (sign in, change a setting, filter a list). Same shape as component_docs.mjs, plus "components": the component slugs it
// is built from, linked from its page. Utility classes only.

import { BTN, BTN_PRIMARY, BTN_SECONDARY, BOX, BARE, CARD, GHOST_ICON, response_actions, trace_step, trace_rolled, composer, otp, drawn, CONTROLS_SCRIPT } from "./component_docs.mjs";

export const LABEL = "text-sm font-medium";
export const HELP = "text-sm fg-neutral-11";
export const AVATAR = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium";
export const ICON_BTN = "inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11";
export const BADGE = "inline-flex items-center h-6 px-2.5 rounded-full border text-sm font-medium";
export const BTN_DANGER = `${BTN} state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer`;

export function field(fid, label, icon, attrs, { help_ = null, visible = true } = {}) {
  const h = (help_ ? `
    <span class="text-sm fg-neutral-11">${help_}</span>` : "");
  const lab = (visible ? `
    <label for="${fid}" class="text-sm font-medium">${label}</label>` : "");
  const named = (visible ? "" : ` aria-label="${label}"`);
  return `  <div class="flex flex-col gap-2">${lab}
    <div class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition"><i class="icon ph ${icon} fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i><input id="${fid}" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" ${attrs}${named}></div>${h}
  </div>`;
}

export function setting(title, detail, control) {
  return `  <div class="flex flex-col sm:flex-row sm:items-center gap-4 py-6 border-t border-neutral-2">
    <div class="grow flex flex-col gap-1"><span class="text-base">${title}</span><span class="text-sm fg-neutral-11">${detail}</span></div>
    ${control}
  </div>`;
}

export function person_row(initials, tone, name, meta, badge) {
  return `    <li class="flex items-center gap-4 py-3 border-t border-neutral-2">
      <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium bg-${tone}-9 fg-${tone}-contrast">${initials}</span>
      <div class="grow min-w-0 flex flex-col gap-1"><span class="text-base truncate">${name}</span><span class="text-sm fg-neutral-11 truncate">${meta}</span></div>
      ${badge}
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Actions for ${name}"><i class="icon ph-bold ph-dots-three-vertical size-8 p-1.5 -m-px"></i></button>
    </li>`;
}

export function note(unread, icon, title, when) {
  const dot = (unread ? `<i class="icon p-0.5 ph-bold ph-dot-outline fg-accent-1-9" role="img" aria-label="Unread"></i>` : `<i class="icon p-0.5" aria-hidden="true"></i>`);
  return `    <li class="flex items-start gap-4 px-6 py-4 border-t border-neutral-2">
      <i class="icon ph ${icon} fg-neutral-11"></i>
      <div class="grow min-w-0 flex flex-col gap-1"><span class="text-base">${title}</span><span class="text-sm fg-neutral-11">${when}</span></div>
      ${dot}
    </li>`;
}

export function tier(name, price, blurb, feats, primary) {
  const lis = feats.map((f) => `<li class="flex items-first-line gap-1"><i class="icon ph-bold ph-check fg-success-11"></i><span>${f}</span></li>`).join("");
  const btn = (primary ? BTN_PRIMARY : BTN_SECONDARY);
  const ring = (primary ? "border-accent-1-8" : "border-neutral-6");
  return `  <div class="p-6 rounded-md bg-neutral-0 border ${ring} space-y-6">
    <div class="flex flex-col gap-1"><span class="text-lg font-semibold">${name}</span><span class="text-sm fg-neutral-11">${blurb}</span></div>
    <div class="flex items-baseline gap-1"><span class="text-3xl font-display font-extrabold tracking-tight tabular-nums">${price}</span><span class="text-sm fg-neutral-11">per seat a month</span></div>
    <ul class="flex flex-col gap-3 list-none p-0 text-base">${lis}</ul>
    <button class="${btn} w-full"><span>Choose ${name}</span></button>
  </div>`;
}

export function comment(initials, tone, name, when, text) {
  return `    <li class="flex gap-4">
      <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium bg-${tone}-9 fg-${tone}-contrast">${initials}</span>
      <div class="grow min-w-0 flex flex-col gap-1">
        <div class="flex flex-wrap items-baseline gap-3"><span class="text-base">${name}</span><span class="text-sm fg-neutral-11">${when}</span></div>
        <p class="text-base">${text}</p>
      </div>
    </li>`;
}

export function check_row(id_, label, done, files) {
  return `    <tr class="border-t border-neutral-2 hover:bg-accent-1-3 has-checked:bg-accent-1-4 transition">
      <td class="py-2 ps-5 pe-4"><input type="checkbox" aria-label="Select ${label}"${(done ? " checked" : "")}></td>
      <td class="py-2 px-4">${label}</td>
      <td class="py-2 ps-4 pe-5 text-end tabular-nums">${files}</td>
    </tr>`;
}

export function task(done, title, detail, action = null) {
  const mark = (done ? `<span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-success-9 fg-success-contrast"><i class="icon ph-bold ph-check p-0.5"></i></span>` : `<span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full border border-neutral-7" aria-hidden="true"></span>`);
  const act = (action ? `
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>${action}</span></button>` : "");
  return `    <li class="flex flex-wrap items-center gap-4 py-4 border-t border-neutral-2">
      ${mark}
      <div class="grow min-w-0 flex flex-col gap-1"><span class="text-base${(done ? " line-through" : "")}">${title}</span><span class="text-sm fg-neutral-11">${detail}</span></div>${act}
    </li>`;
}

export function upload(name, size, pct, state) {
  let tail, bar;
  if (state === "done") {
    tail = `<i class="icon ph ph-check-circle fg-success-11" role="img" aria-label="Uploaded"></i>`;
    bar = `
        <span class="text-sm fg-neutral-11 tabular-nums">${size}</span>`;
  } else if (state === "error") {
    tail = `<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Retry ${name}"><i class="icon ph ph-arrow-clockwise size-8 p-1.5 -m-px"></i></button>`;
    bar = `
        <span class="text-sm fg-danger-11">Upload failed. The file is over 10 MB.</span>`;
  } else {
    tail = `<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Cancel ${name}"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>`;
    bar = `
        <progress value="${pct}" max="100" aria-label="${name}">${pct}%</progress>
        <span class="text-sm fg-neutral-11 tabular-nums">${pct}% uploaded</span>`;
  }
  return `    <li class="flex items-start gap-4 py-3 border-t border-neutral-2">
      <i class="icon ph ph-file-image fg-neutral-11"></i>
      <div class="grow min-w-0 flex flex-col gap-2">
        <span class="text-base truncate">${name}</span>${bar}
      </div>
      ${tail}
    </li>`;
}

export function faq(q, a, open_ = false) {
  return `  <details class="group border-b border-neutral-2"${(open_ ? " open" : "")}>
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">${q}<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <p class="text-base fg-neutral-11 pb-4">${a}</p>
  </details>`;
}

export function feature(icon, title, text) {
  return `  <div class="flex flex-col gap-3">
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 self-start rounded-sm bg-accent-1-3 fg-accent-1-11"><i class="icon ph ${icon}"></i></span>
    <span class="text-lg font-semibold">${title}</span>
    <p class="text-base fg-neutral-11">${text}</p>
  </div>`;
}

export function detail(term, value) {
  return `  <dt class="text-sm font-medium fg-neutral-11">${term}</dt>
  <dd class="sm:col-span-2">${value}</dd>`;
}

export const LINK = "fg-accent-1-11 hover:fg-accent-1-12";

export function auth(fid, title, lead, body, { form = true } = {}) {
  const tag = (form ? "form" : "div");
  return `<${tag} class="max-w-form p-6 rounded-md bg-neutral-0 border border-neutral-2 space-y-6" aria-labelledby="${fid}-title">
  <div class="flex flex-col gap-1"><h3 id="${fid}-title" class="text-lg font-semibold">${title}</h3><span class="text-sm fg-neutral-11">${lead}</span></div>
${body}
</${tag}>`;
}

export function providers(passkey = false) {
  const rows = [["ph-google-logo", "Google"], ["ph-apple-logo", "Apple"], ["ph-github-logo", "GitHub"], ["ph-windows-logo", "Microsoft"]];
  const rule = (t) => `<div class="flex items-center gap-4 text-sm fg-neutral-11"><span class="grow border-t border-neutral-2" aria-hidden="true"></span><span>${t}</span><span class="grow border-t border-neutral-2" aria-hidden="true"></span></div>`;
  const btns = rows.map(([i, n]) => `    <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer w-full" type="button" aria-label="Continue with ${n}"><i class="icon ph ${i} size-8 p-1.5 -ms-px"></i><span>${n}</span></button>`).join("\n");
  const key = (passkey ? `
  <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer w-full" type="button"><i class="icon ph ph-fingerprint size-8 p-1.5 -ms-px"></i><span>Sign in with a passkey</span></button>` : "");
  return `  ${rule("Continue with")}
  <div class="grid grid-cols-2 gap-3">
${btns}
  </div>${key}
  ${rule("or")}`;
}

export function code_field(fid, label) {
  return otp(fid, label).split("\n").map((line) => "  " + line).join("\n");
}

export function connection(icon, tone, name, connected) {
  const badge = (connected ? `<span class="absolute bottom-0 end-0 inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full border-2 border-neutral-1 bg-success-9 fg-success-contrast" aria-hidden="true"><i class="icon ph-bold ph-check p-0.5"></i></span>` : "");
  const state = (connected ? `<span class="text-sm fg-success-11">Connected</span>` : `<span class="text-sm fg-neutral-11">Not connected</span>`);
  const btn = (connected ? `<button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>Use</span></button>` : `<button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Connect</span></button>`);
  return `    <li class="flex flex-wrap items-center gap-4 px-6 py-4 border-t border-neutral-2">
      <span class="relative inline-block shrink-0 pe-2 pb-2"><span class="inline-flex items-center justify-center size-8 p-0 rounded-sm ${tone}"><i class="icon ph-bold ${icon}"></i></span>${badge}</span>
      <div class="grow min-w-32 flex flex-col gap-1"><span class="text-base">${name}</span>${state}</div>
      ${btn}
    </li>`;
}

export const DRAG_SCRIPT = `<script>
document.querySelectorAll("[data-drag]:not([data-drag-ready])").forEach((handle) => {
  handle.dataset.dragReady = "";
  const panel = document.getElementById(handle.dataset.drag);
  const anchor = [...panel.classList].find((c) => c.startsWith("anchor-"));
  const moved = ["inset-auto", "start-(--x)", "top-(--y)", "m-0"];
  const place = (x, y) => {
    const r = panel.getBoundingClientRect();
    const left = Math.min(Math.max(0, x), innerWidth - r.width);  // the start edge: the left in a left-to-right page, the right otherwise
    panel.style.setProperty("--x", \`\${Math.round(getComputedStyle(panel).direction === "rtl" ? innerWidth - left - r.width : left)}px\`);
    panel.style.setProperty("--y", \`\${Math.round(Math.min(Math.max(0, y), innerHeight - r.height))}px\`);
    if (anchor) panel.classList.remove(anchor);
    panel.classList.add(...moved);
  };
  const reset = () => { panel.classList.remove(...moved); if (anchor) panel.classList.add(anchor); };
  let grab = null;
  const key = handle.querySelector("[data-drag-key]") || handle;
  handle.addEventListener("pointerdown", (e) => {
    if (e.button !== 0 || e.target.closest("button:not([data-drag-key])")) return;
    const r = panel.getBoundingClientRect();
    grab = { dx: e.clientX - r.left, dy: e.clientY - r.top };
    handle.setPointerCapture(e.pointerId);
    handle.classList.replace("cursor-grab", "cursor-grabbing");
    e.preventDefault();
  });
  handle.addEventListener("pointermove", (e) => { if (grab) place(e.clientX - grab.dx, e.clientY - grab.dy); });
  const drop = () => { grab = null; handle.classList.replace("cursor-grabbing", "cursor-grab"); };
  handle.addEventListener("pointerup", drop);
  handle.addEventListener("pointercancel", drop);
  key.addEventListener("keydown", (e) => {
    const step = e.shiftKey ? 64 : 16, r = panel.getBoundingClientRect();
    const by = { ArrowLeft: [-step, 0], ArrowRight: [step, 0], ArrowUp: [0, -step], ArrowDown: [0, step] }[e.key];
    if (by) { e.preventDefault(); place(r.left + by[0], r.top + by[1]); }
    else if (e.key === "Home") { e.preventDefault(); reset(); }
  });
});
</script>`;

export const PATTERNS = [
    {
        "slug": "sign-in", "since": "0.20.0", "name": "Sign in", "icon": "ph-sign-in", "group": "Account",
        "components": ["card", "button", "text-field"],
        "summary": `The first step of signing in: a "Continue with" rule over the providers in a 2×2 grid, then an email field and Continue. A link to create an account sits in the lead, single sign-on at the foot.`,
        "html": auth("pat-in", "Sign in", `Welcome back. Don’t <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">have an account</a>?`, providers(true) + `
${field("pat-in-email", "Email", "ph-envelope-simple", `type="email" name="email" autocomplete="email" placeholder="ada@example.com"`, { visible: false })}
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="submit"><span>Continue</span></button>
  <span class="text-sm fg-neutral-11">Signing in through work? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Use single sign-on</a></span>`),
        "use": ["Ask for the email first; the next step depends on it (password, code or single sign-on).", "Set <code>autocomplete</code> on every field."],
        "avoid": ["Asking for the password on the same screen as the providers."],
    },
    {
        "slug": "sign-in-password", "since": "0.20.0", "name": "Sign in with a password", "icon": "ph-password", "group": "Account",
        "components": ["card", "password-field", "button"],
        "summary": "The second step: who is signing in, with a way back, the password field with a key to show it, and the other ways in below.",
        "html": auth("pat-pw", "Enter your password", `Signing in as ada@example.com. <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Not you?</a>`, `  <div class="flex flex-col gap-2">
    <div class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition"><i class="icon ph ph-lock-key fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i><input id="pat-pw-input" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" aria-label="Password" type="password" name="password" autocomplete="current-password" placeholder="Your password"><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 hover:fg-accent-1-11 pressed:bg-accent-1-9 pressed:fg-accent-1-contrast cursor-pointer" type="button" aria-pressed="false" aria-label="Show password" aria-controls="pat-pw-input" data-reveal><i class="icon ph ph-eye size-6 p-1.5 -m-px"></i></button></div>
  </div>
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="submit"><span>Sign in</span></button>
  <span class="text-sm fg-neutral-11">No password? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Email me a code</a> instead. Forgot it? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Reset your password</a>.</span>`) + "\n" + CONTROLS_SCRIPT,
        "use": ["Show the email being signed in, with a link back to change it.", "A show key with <code>aria-pressed</code>, so people can check what they typed."],
        "avoid": ["Saying whether the email or the password was wrong; say they don't match."],
    },
    {
        "slug": "sign-in-code", "since": "0.20.0", "name": "Sign-in code", "icon": "ph-envelope-open", "group": "Account",
        "components": ["card", "otp", "button"],
        "summary": "A code sent by email: six cells that the platform can fill from the message, the address it went to, and a way to send another.",
        "html": auth("pat-code", "Check your email", `We sent a six-digit code to ada@example.com. <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Not you?</a>`, code_field("pat-code-input", "Sign-in code") + `
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="submit"><span>Sign in</span></button>
  <span class="text-sm fg-neutral-11">Didn’t get it? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Send another code</a>, or <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">use your password</a>.</span>`),
        "use": [`The one-time code component: six cells, the first with <code>autocomplete="one-time-code"</code>, so phones offer the code from the message.`, "Pause the resend link for a while after each send, and say for how long."],
        "avoid": ["Six cells without the script that spreads a paste across them."],
    },
    {
        "slug": "sign-up", "since": "0.20.0", "name": "Create account", "icon": "ph-user-circle-plus", "group": "Account",
        "components": ["card", "button", "text-field"],
        "summary": "The first step of signing up, built like sign-in: what the plan costs in the lead, the providers, then the work email and Continue.",
        "html": auth("pat-up", "Create your account", `Free for teams of up to three. No card needed. Already <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">have an account</a>?`, providers() + `
${field("pat-up-email", "Work email", "ph-envelope-simple", `type="email" name="email" autocomplete="email" placeholder="Your work email"`, { visible: false })}
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="submit"><span>Continue</span></button>`),
        "use": ["Say what it costs before anyone types."],
        "avoid": ["Asking for name and password before the email is checked."],
    },
    {
        "slug": "account-details", "since": "0.20.0", "name": "Account details", "icon": "ph-identification-badge", "group": "Account",
        "components": ["card", "text-field", "progress", "button"],
        "summary": "The second step of signing up: name and a new password, with a strength meter as the password's help line, and a way to skip the password.",
        "html": auth("pat-det", "Set up your account", `For ada@example.com. <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Not you?</a>`, `${field("pat-det-name", "Full name", "ph-user", `name="name" autocomplete="name" placeholder="Your full name"`, { visible: false })}
  <div class="flex flex-col gap-2">
    <div class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition"><i class="icon ph ph-lock-key fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i><input id="pat-det-pw" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" aria-label="Password" type="password" name="new-password" autocomplete="new-password" placeholder="Choose a password" aria-describedby="pat-det-strength"></div>
    <meter value="2" min="0" max="4" low="2" high="3" optimum="4" aria-label="Password strength">Fair</meter>
    <span id="pat-det-strength" class="text-sm fg-neutral-11">Fair. Add a number or a symbol.</span>
  </div>
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="submit"><span>Create account</span></button>
  <span class="text-sm fg-neutral-11">Rather not choose a password now? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Email me a sign-in link</a>. Creating an account means you agree to the <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">terms of service</a>.</span>`),
        "use": [`<code>autocomplete="new-password"</code>, so password managers offer to make one.`, "Say what would make the password stronger, not only that it is weak."],
        "avoid": ["A second field to repeat the password; the show key does the job."],
    },
    {
        "slug": "verify-email", "since": "0.20.0", "name": "Verify email", "icon": "ph-envelope-simple-open", "group": "Account",
        "components": ["card", "otp", "button"],
        "summary": "The last step of signing up: the code sent to the new address, how long it lasts, and a way to change the address.",
        "html": auth("pat-ver", "Check your email", `We sent a six-digit code to ada@example.com. It expires in 10 minutes. Wrong address? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Change it</a>`, code_field("pat-ver-input", "Verification code") + `
  <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="submit"><span>Verify email</span></button>
  <span class="text-sm fg-neutral-11">Didn’t get it? <a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Send another code</a></span>`),
        "use": ["Say when the code expires."],
        "avoid": ["Locking the account after one wrong code."],
    },
    {
        "slug": "joined-workspace", "since": "0.20.0", "name": "Joined workspace", "icon": "ph-users-three", "group": "Account",
        "components": ["card", "avatar", "button"],
        "summary": "Where an invitation ends: who is already there as a group of avatars, the workspace and your role, and one button to go in.",
        "html": auth("pat-join", "You’ve joined Grid Systems Co.", "Grace and 11 others are here. You’re an Editor.", `  <div class="flex items-center">
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium border-2 border-neutral-1 bg-accent-1-9 fg-accent-1-contrast leading-none">GH</span>
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium border-2 border-neutral-1 bg-accent-2-9 fg-accent-2-contrast -ms-2 leading-none">KJ</span>
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium border-2 border-neutral-1 bg-accent-3-9 fg-accent-3-contrast -ms-2 leading-none">MH</span>
    <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium border-2 border-neutral-1 bg-neutral-4 fg-neutral-11 -ms-2 leading-none">+9</span>
  </div>
  <button class="inline-flex items-center justify-center h-8 ps-4 pe-0 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer w-full" type="button"><span>Open Grid Systems Co.</span><i class="icon ph ph-arrow-right size-8 p-1.5 -me-px"></i></button>
  <span class="text-sm fg-neutral-11">Not now? Your other workspaces stay as they were.</span>`, { form: false }),
        "use": ["Show who is already there; it says the invitation was real."],
        "avoid": ["A tour before people reach the workspace."],
    },
    {
        "slug": "settings-section", "since": "0.20.0", "name": "Settings section", "icon": "ph-sliders", "group": "Account",
        "components": ["form-controls", "select", "button"],
        "summary": "A titled group of settings, one per row: what it does on the left, its control on the right, a rule between rows. On a phone each row stacks.",
        "html": `<section class="flex flex-col max-w-form" aria-labelledby="pat-notify">
  <div class="flex flex-col gap-1 pb-6"><h3 id="pat-notify" class="text-lg font-semibold">Notifications</h3><span class="text-sm fg-neutral-11">Choose what reaches your inbox.</span></div>
${setting("Mentions", "When someone mentions you in a comment.", `<input type="checkbox" checked aria-label="Mentions">`)}
${setting("Weekly summary", "A digest of the week's changes, on Monday mornings.", `<input type="checkbox" aria-label="Weekly summary">`)}
${setting("Language", "Used for emails and dates.", `<select class="select-base h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-accent-1-7 bg-neutral-a2 text-base w-full sm:w-fit" aria-label="Language"><option>English (UK)</option><option>Deutsch</option><option>Suomi</option></select>`)}
  <div class="flex justify-end gap-3 pt-6 border-t border-neutral-2">
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>Cancel</span></button>
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Save</span></button>
  </div>
</section>`,
        "use": ["Name each control after its row (<code>aria-label</code>), since the row's text is not its label.", "These settings wait for Save, so they use checkboxes: a switch says it applies at once. A section whose switches apply at once has no Save."],
        "avoid": ["A switch and a Save button for the same setting."],
    },
    {
        "slug": "filter-bar", "since": "0.20.0", "name": "Filter bar", "icon": "ph-funnel", "group": "Data",
        "components": ["text-field", "segmented", "table"],
        "summary": "A search field that takes the free width, a segmented control for the view, and the count of what is shown, above the list it filters.",
        "html": `<div class="flex flex-col gap-4">
  <div class="flex flex-wrap items-center gap-4">
    <div class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition grow min-w-0"><i class="icon ph ph-magnifying-glass fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i><input class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" type="search" aria-label="Filter invoices" placeholder="Filter invoices"></div>
    <div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Status">
      <button aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>All</span></button>
      <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Open</span></button>
      <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Paid</span></button>
    </div>
  </div>
  <span class="text-sm fg-neutral-11" role="status">Showing 3 of 3 invoices</span>
  <div class="overflow-x-auto rounded-md bg-neutral-0 border border-neutral-2">
    <table class="w-full">
      <thead><tr><th class="py-2 ps-5 pe-4 text-start text-sm font-medium fg-neutral-8">Invoice</th><th class="py-2 px-4 text-start text-sm font-medium fg-neutral-8">Client</th><th class="py-2 ps-4 pe-5 text-end text-sm font-medium fg-neutral-8">Amount</th></tr></thead>
      <tbody>
        <tr class="border-t border-neutral-2"><td class="py-2 ps-5 pe-4 tabular-nums">1042</td><td class="py-2 px-4">Northwind</td><td class="py-2 ps-4 pe-5 text-end tabular-nums">€1,200</td></tr>
        <tr class="border-t border-neutral-2"><td class="py-2 ps-5 pe-4 tabular-nums">1041</td><td class="py-2 px-4">Contoso</td><td class="py-2 ps-4 pe-5 text-end tabular-nums">€860</td></tr>
        <tr class="border-t border-neutral-2"><td class="py-2 ps-5 pe-4 tabular-nums">1040</td><td class="py-2 px-4">Fabrikam</td><td class="py-2 ps-4 pe-5 text-end tabular-nums">€2,450</td></tr>
      </tbody>
    </table>
  </div>
</div>`,
        "use": [`Say how many of how many are shown, in a <code>role="status"</code> line, so the change is announced.`],
        "avoid": ["More than three filters in the bar; move the rest behind a Filters button."],
    },
    {
        "slug": "member-list", "since": "0.20.0", "name": "Member list", "icon": "ph-users", "group": "Data",
        "components": ["avatar", "badge", "action-menu", "button"],
        "summary": "People one to a row: avatar, name and a supporting line, a role badge, and the row's actions behind one icon button at the end.",
        "html": `<section class="flex flex-col gap-4 max-w-form" aria-labelledby="pat-members">
  <div class="flex items-center justify-between gap-4"><h3 id="pat-members" class="text-lg font-semibold">Members</h3><button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><i class="icon ph ph-user-plus size-8 p-1.5 -ms-px"></i><span>Invite</span></button></div>
  <ul class="flex flex-col list-none p-0">
${person_row("AL", "accent-2", "Ada Lovelace", "ada@example.com", `<span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border text-sm font-medium bg-accent-1-3 border-accent-1-6 fg-accent-1-11"><span>Owner</span></span>`)}
${person_row("GH", "accent-3", "Grace Hopper", "grace@example.com", `<span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border text-sm font-medium bg-neutral-3 border-neutral-6 fg-neutral-11"><span>Editor</span></span>`)}
${person_row("KJ", "accent-4", "Katherine Johnson", "Invited 2 days ago", `<span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border text-sm font-medium bg-warning-3 border-warning-6 fg-warning-11"><span>Pending</span></span>`)}
  </ul>
</section>`,
        "use": ["Truncate the name and the supporting line, so the badge and actions stay on the row."],
        "avoid": ["A row of action buttons on every person; one menu keeps the list scannable."],
    },
    {
        "slug": "no-results", "since": "0.20.0", "name": "No results", "icon": "ph-magnifying-glass-minus", "group": "Feedback",
        "components": ["icon-button", "text-field", "empty-state", "button"],
        "summary": "A search that found nothing: the query stays in the field, and the empty state says what was searched and offers one way out.",
        "html": `<div class="flex flex-col gap-6 max-w-form">
  <div class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition"><i class="icon ph ph-magnifying-glass fg-neutral-11 size-8 p-1.5 -ms-px -me-1" aria-hidden="true"></i><input class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" type="search" aria-label="Search projects" value="quarterly forcast"><button class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Clear search"><i class="icon ph-bold ph-x size-6 p-1.5 -m-px"></i></button></div>
  <div class="flex flex-col items-center justify-center text-center gap-3 p-16 rounded-md border-2 border-dashed" role="status">
    <span class="inline-flex items-center justify-center p-4 shrink-0 rounded-full bg-neutral-3 fg-neutral-11"><i class="icon ph ph-magnifying-glass-minus size-6"></i></span>
    <h3 class="text-lg font-semibold">No projects match “quarterly forcast”</h3>
    <p class="text-base fg-neutral-11 max-w-text">Check the spelling, or search all workspaces.</p>
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>Search all workspaces</span></button>
  </div>
</div>`,
        "use": ["Repeat the query in the message, so people see what they typed."],
        "avoid": ["Clearing the field when nothing is found."],
    },
    {
        "slug": "notification-list", "since": "0.20.0", "name": "Notification list", "icon": "ph-bell", "group": "Feedback",
        "components": ["card", "button"],
        "summary": "A panel of notifications, newest first: an unread one carries a dot at the end, labelled for screen readers, and one action marks them all read.",
        "html": `<section class="flex flex-col max-w-form rounded-md bg-neutral-1 border border-neutral-2" aria-labelledby="pat-notes">
  <div class="flex items-center justify-between gap-4 ps-6 pe-3 py-3"><h3 id="pat-notes" class="text-lg font-semibold">Notifications</h3><button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-transparent fg-neutral-12 text-base font-medium cursor-pointer hover:fg-accent-1-11"><span>Mark all read</span></button></div>
  <ul class="flex flex-col list-none p-0">
${note(true, "ph-chat-circle", "Grace replied to your comment on Q3 report", "5 minutes ago")}
${note(true, "ph-user-plus", "Katherine accepted your invite", "1 hour ago")}
${note(false, "ph-check-circle", "Export finished: invoices.csv", "Yesterday")}
  </ul>
</section>`,
        "use": ["Give the unread dot its own label, so the state is not colour alone."],
        "avoid": ["Notifications people must act on; send those to the page they concern."],
    },
    {
        "slug": "confirm-delete", "since": "0.20.0", "name": "Confirm delete", "icon": "ph-warning", "group": "Feedback",
        "components": ["dialog", "text-field", "button"],
        "summary": "The body of a dialog for an action that can't be undone: what will go, a field that asks for the name, and the danger button last. Shown here in place of the dialog.",
        "html": `<div class="flex flex-col gap-6 max-w-form p-8 rounded-lg bg-neutral-1 border border-neutral-2 shadow-xl" role="alertdialog" aria-labelledby="pat-del-title" aria-describedby="pat-del-text">
  <h3 id="pat-del-title" class="text-lg font-semibold">Delete Q3 report?</h3>
  <p id="pat-del-text" class="text-base fg-neutral-11">This deletes the report and its 14 comments for everyone. You can't undo this.</p>
${field("pat-confirm", "Type the report's name to confirm", "ph-pencil-simple", `autocomplete="off" placeholder="Q3 report"`)}
  <div class="flex justify-end gap-3">
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><span>Cancel</span></button>
    <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer"><i class="icon ph ph-trash size-8 p-1.5 -ms-px"></i><span>Delete report</span></button>
  </div>
</div>`,
        "use": ["Name the thing and say what goes with it.", "Ask for the name only where a mistake is costly; one confirm is enough elsewhere."],
        "avoid": ["A confirm dialog for an action that can be undone; offer Undo in a toast instead."],
    },
    {
        "slug": "pricing", "since": "0.20.0", "name": "Pricing", "icon": "ph-currency-eur", "group": "Marketing",
        "components": ["card", "button"],
        "summary": "Plans side by side from <code>lg</code> up, each a card with a price in tabular figures, what it includes and its own button. The recommended plan takes the accent border.",
        "html": `<div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
${tier("Starter", "€0", "For one person trying it out.", ["3 projects", "Community support"], false)}
${tier("Team", "€12", "For teams shipping every week.", ["Unlimited projects", "Shared libraries", "Email support"], true)}
${tier("Business", "€24", "For companies with many teams.", ["Everything in Team", "Single sign-on", "Audit log"], false)}
</div>`,
        "use": ["Three plans at most, with the one most people should pick in the middle."],
        "avoid": ["A feature list that differs only in numbers; put those in a comparison table."],
    },
    {
        "slug": "comment-thread", "since": "0.20.0", "name": "Comment thread", "icon": "ph-chats", "group": "Content",
        "components": ["avatar", "textarea", "button"],
        "summary": "Comments oldest first, each an avatar, a name with when it was written, and the text; the reply box last, where the thread ends.",
        "html": `<section class="flex flex-col gap-6 max-w-form" aria-labelledby="pat-thread">
  <h3 id="pat-thread" class="text-lg font-semibold">Comments</h3>
  <ul class="flex flex-col gap-6 list-none p-0">
${comment("GH", "accent-3", "Grace Hopper", "Monday, 09:12", "The forecast for March looks high. Is it before or after returns?")}
${comment("AL", "accent-2", "Ada Lovelace", "Monday, 10:40", "After returns. I've added a note under the chart.")}
  </ul>
  <div class="flex flex-col gap-2">
    <label for="pat-reply" class="text-sm font-medium">Reply</label>
    <textarea id="pat-reply" rows="3" class="px-4 py-3 rounded-sm border border-transparent hover:border-accent-1-7 bg-neutral-a2 text-base w-full" placeholder="Write a reply"></textarea>
    <div class="flex justify-end"><button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Reply</span></button></div>
  </div>
</section>`,
        "use": ["Times relative while recent, a date once older than a week."],
        "avoid": ["Nesting replies more than one level; long threads read better flat."],
    },
    {
        "slug": "page-header", "since": "0.20.0", "name": "Page header", "icon": "ph-text-h", "group": "Navigation",
        "components": ["breadcrumbs", "button", "action-menu"],
        "summary": "Where the page sits, its title and one supporting line, with the page's actions at the end of the title row; on a phone the actions wrap under the title.",
        "html": `<header class="flex flex-col gap-4 pb-6 border-b border-neutral-2">
  <nav aria-label="Breadcrumb">
    <ol role="list" class="flex flex-wrap items-center gap-2 text-base fg-neutral-11">
      <li><a href="#" class="fg-neutral-11 hover:fg-accent-1-11 no-underline">Projects</a></li>
      <li class="inline-flex" aria-hidden="true"><i class="icon ph-bold ph-caret-right fg-neutral-8 p-0.5"></i></li>
      <li class="fg-neutral-12" aria-current="page">Q3 report</li>
    </ol>
  </nav>
  <div class="flex flex-wrap items-center gap-4">
    <div class="grow min-w-0 flex flex-col gap-1"><h1 class="text-2xl font-semibold tracking-tight">Q3 report</h1><span class="text-sm fg-neutral-11">Edited 2 hours ago by Ada Lovelace</span></div>
    <div class="flex items-center gap-3">
      <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><i class="icon ph ph-share-network size-8 p-1.5 -ms-px"></i><span>Share</span></button>
      <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Publish</span></button>
      <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" aria-label="More actions for Q3 report"><i class="icon ph-bold ph-dots-three size-8 p-1.5 -m-px"></i></button>
    </div>
  </div>
</header>`,
        "use": ["One primary action; the rest in secondary buttons or the menu."],
        "avoid": ["Breadcrumbs on a page one level down; the back link is enough."],
    },
    {
        "slug": "bulk-actions", "since": "0.20.0", "name": "Bulk actions", "icon": "ph-check-square", "group": "Data",
        "components": ["table", "form-controls", "button"],
        "summary": "A table with a checkbox on each row. While rows are selected a bar across the top of the table says how many, and holds what can be done to all of them.",
        "html": `<div class="overflow-x-auto rounded-md bg-neutral-0 border border-neutral-2">
  <div class="flex flex-wrap items-center gap-2 ps-5 pe-5 py-1.5 bg-accent-1-3 border-b border-neutral-2" role="region" aria-label="Selection">
    <span class="grow text-base fg-accent-1-12 tabular-nums" role="status">2 folders selected</span>
    <button class="inline-flex items-center justify-center h-7 rounded-3.5 state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer ps-0 pe-3.5"><i class="icon ph ph-archive size-7 p-1 -ms-px"></i><span>Archive</span></button>
    <button class="inline-flex items-center justify-center h-7 rounded-3.5 state border border-transparent bg-danger-9 fg-danger-contrast text-base font-medium cursor-pointer ps-0 pe-3.5"><i class="icon ph ph-trash size-7 p-1 -ms-px"></i><span>Delete</span></button>
  </div>
  <table class="w-full">
    <thead><tr><td class="py-2 ps-5 pe-4"><input type="checkbox" aria-label="Select all folders"></td><th class="py-2 px-4 text-start text-sm font-medium fg-neutral-8">Folder</th><th class="py-2 ps-4 pe-5 text-end text-sm font-medium fg-neutral-8">Files</th></tr></thead>
    <tbody>
${check_row("a", "Invoices", true, "128")}
${check_row("b", "Contracts", true, "42")}
${check_row("c", "Receipts", false, "311")}
    </tbody>
  </table>
</div>`,
        "use": [`Put the count in a <code>role="status"</code> line, so it is announced as it changes.`, "A select-all checkbox in the header."],
        "avoid": ["Showing the bar before anything is selected."],
    },
    {
        "slug": "data-table", "since": "0.21.0", "name": "Data table", "icon": "ph-table", "group": "Data",
        "components": ["text-field", "button", "sortable-table", "form-controls", "badge", "pagination"],
        "summary": "A table people work through: a search and a filter above it, sortable headers, a checkbox on each row, a status badge, and the count and pages below.",
        "html": `<div class="flex flex-col rounded-md border border-neutral-2 bg-neutral-1">
  <div class="flex items-center ps-5 pe-5 py-1 border-b border-neutral-2 has-focus:border-accent-1-8 transition">
    <i class="icon ph ph-magnifying-glass me-1 fg-neutral-11" aria-hidden="true"></i><input class="grow self-stretch min-w-0 p-0 border-0 outline-0 bg-transparent fg-neutral-12 text-base" type="search" placeholder="Search customers" aria-label="Search customers">
    <button class="inline-flex items-center gap-0.5 h-8 px-0 ms-4 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 text-base cursor-pointer" type="button" aria-haspopup="menu"><i class="icon ph ph-funnel" aria-hidden="true"></i><span class="font-medium">Filter</span></button>
  </div>
  <div class="overflow-x-auto">
    <table class="w-full">
      <thead><tr>
        <td class="py-2 ps-5 pe-4"><input type="checkbox" aria-label="Select all customers"></td>
        <th aria-sort="ascending" class="py-2 px-4 text-start"><button class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-accent-1-11 text-sm font-medium cursor-pointer"><span>Customer</span><i class="icon ph-bold ph-caret-up p-0.5"></i></button></th>
        <th class="py-2 px-4 text-start text-sm font-medium fg-neutral-8">Status</th>
        <th aria-sort="none" class="py-2 ps-4 pe-5 text-end"><button class="inline-flex items-center align-middle gap-0.5 min-h-0 p-0 border-0 bg-transparent fg-neutral-8 hover:fg-accent-1-11 text-sm font-medium cursor-pointer"><i class="icon ph-bold ph-caret-up-down p-0.5"></i><span>Seats</span></button></th>
      </tr></thead>
      <tbody>
      <tr class="border-t border-neutral-2 hover:bg-accent-1-3 has-checked:bg-accent-1-4 transition">
        <td class="py-2 ps-5 pe-4"><input type="checkbox" aria-label="Select Contoso" checked></td>
        <td class="py-2 px-4">Contoso</td>
        <td class="py-2 px-4"><span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border text-sm font-medium bg-success-3 border-success-6 fg-success-11"><span>Active</span></span></td>
        <td class="py-2 ps-4 pe-5 text-end tabular-nums">48</td>
      </tr>
      <tr class="border-t border-neutral-2 hover:bg-accent-1-3 has-checked:bg-accent-1-4 transition">
        <td class="py-2 ps-5 pe-4"><input type="checkbox" aria-label="Select Fabrikam"></td>
        <td class="py-2 px-4">Fabrikam</td>
        <td class="py-2 px-4"><span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border text-sm font-medium bg-info-3 border-info-6 fg-info-11"><span>Trial</span></span></td>
        <td class="py-2 ps-4 pe-5 text-end tabular-nums">12</td>
      </tr>
      <tr class="border-t border-neutral-2 hover:bg-accent-1-3 has-checked:bg-accent-1-4 transition">
        <td class="py-2 ps-5 pe-4"><input type="checkbox" aria-label="Select Northwind"></td>
        <td class="py-2 px-4">Northwind</td>
        <td class="py-2 px-4"><span class="inline-flex items-center w-fit h-6 px-2.5 rounded-full border text-sm font-medium bg-danger-3 border-danger-6 fg-danger-11"><span>Overdue</span></span></td>
        <td class="py-2 ps-4 pe-5 text-end tabular-nums">7</td>
      </tr>
      </tbody>
    </table>
  </div>
  <div class="flex flex-wrap items-center justify-between gap-4 ps-5 pe-3.5 py-1.5 border-t border-neutral-2">
    <span class="text-sm fg-neutral-11 tabular-nums">1–3 of 48</span>
    <nav aria-label="Pagination" class="inline-flex items-center gap-1">
      <a href="#" class="inline-flex items-center justify-center size-7 p-0 shrink-0 state border border-transparent rounded-3.5 fg-neutral-11 no-underline hover:fg-accent-1-11" aria-label="Previous"><i class="icon ph ph-caret-left size-7 p-1.5 -m-px"></i></a>
      <a href="#" aria-current="page" class="inline-flex items-center justify-center size-7 p-0 shrink-0 border border-transparent rounded-3.5 fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast no-underline text-base font-medium tabular-nums leading-none">1</a>
      <a href="#" class="inline-flex items-center justify-center size-7 p-0 shrink-0 border border-transparent rounded-3.5 fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast no-underline text-base font-medium tabular-nums leading-none">2</a>
      <a href="#" class="inline-flex items-center justify-center size-7 p-0 shrink-0 border border-transparent rounded-3.5 fg-neutral-11 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast no-underline text-base font-medium tabular-nums leading-none">3</a>
      <a href="#" class="inline-flex items-center justify-center size-7 p-0 shrink-0 state border border-transparent rounded-3.5 fg-neutral-11 no-underline hover:fg-accent-1-11" aria-label="Next"><i class="icon ph ph-caret-right size-7 p-1.5 -m-px"></i></a>
    </nav>
  </div>
</div>`,
        "use": ["Say how many rows match, and which of them are shown, beside the pages.", "Sort and filter on the server for anything past a few hundred rows, and keep the search in the URL."],
        "avoid": ["Paging a list short enough to show whole.", "Sorting by a column whose header doesn't say which way it is sorted (<code>aria-sort</code>)."],
    },
    {
        "slug": "details-panel", "since": "0.20.0", "name": "Details panel", "icon": "ph-info", "group": "Data",
        "components": ["card", "description-list", "badge"],
        "summary": "One record's facts in a card: its name and status, then terms and values that stack on a phone and sit side by side from <code>sm</code> up.",
        "html": `<section class="max-w-form p-6 rounded-md bg-neutral-0 border border-neutral-2 space-y-6" aria-labelledby="pat-inv">
  <div class="flex flex-wrap items-center gap-4"><h3 id="pat-inv" class="grow text-lg font-semibold">Invoice 1042</h3><span class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full border text-sm font-medium bg-success-3 border-success-6 fg-success-11"><i class="icon ph-bold ph-check size-6 p-1.5 -ms-px"></i><span>Paid</span></span></div>
  <dl class="grid grid-cols-1 sm:grid-cols-3 gap-x-6 gap-y-3">
${detail("Client", "Northwind Traders")}
${detail("Issued", "2 March 2027")}
${detail("Amount", `<span class="tabular-nums">€1,200.00</span>`)}
  </dl>
</section>`,
        "use": ["Status at the top, next to the name, where it is read first."],
        "avoid": ["Editing in place in a details panel; open a form."],
    },
    {
        "slug": "onboarding-checklist", "since": "0.20.0", "name": "Onboarding checklist", "icon": "ph-list-checks", "group": "Account",
        "components": ["card", "progress", "button"],
        "summary": "The first things to do, with how far along you are: done steps checked and struck through, the next one with its button.",
        "html": `<section class="max-w-form p-6 rounded-md bg-neutral-0 border border-neutral-2 space-y-4" aria-labelledby="pat-start">
  <div class="flex flex-col gap-2">
    <div class="flex items-baseline justify-between gap-4"><h3 id="pat-start" class="text-lg font-semibold">Get started</h3><span class="text-sm fg-neutral-11 tabular-nums">1 of 3 done</span></div>
    <progress value="1" max="3" aria-labelledby="pat-start">1 of 3</progress>
  </div>
  <ul class="flex flex-col list-none p-0">
${task(true, "Create your workspace", "Done on Monday.")}
${task(false, "Invite your team", "People you invite can see every project.", "Invite")}
${task(false, "Import your files", "From a folder or another tool.", "Import")}
  </ul>
</section>`,
        "use": ["Three to five steps, each finished by one action."],
        "avoid": ["Hiding the product until the list is done."],
    },
    {
        "slug": "upload-list", "since": "0.20.0", "name": "Upload list", "icon": "ph-upload", "group": "Feedback",
        "components": ["file-upload", "progress", "icon-button"],
        "summary": "Files below the drop zone, one to a row: a bar while uploading with a way to cancel, the size once done, and the reason and a retry when it fails.",
        "html": `<section class="flex flex-col max-w-form" aria-label="Uploads">
  <ul class="flex flex-col list-none p-0">
${upload("cover.png", "2.4 MB", 100, "done")}
${upload("team-photo.jpg", "", 45, "progress")}
${upload("poster.tiff", "", 0, "error")}
  </ul>
</section>`,
        "use": ["Say why an upload failed, next to the file."],
        "avoid": ["One bar for the whole batch; people need to see which file is stuck."],
    },
    {
        "slug": "invite-form", "since": "0.20.0", "name": "Invite form", "icon": "ph-user-plus", "group": "Account",
        "components": ["text-field", "select", "button"],
        "summary": "An email field and a role on one row from <code>sm</code> up, the button at the end, and a line on what the role can do.",
        "html": `<form class="flex flex-col gap-2 max-w-form">
  <label for="pat-invite" class="text-sm font-medium">Invite by email</label>
  <div class="flex flex-col sm:flex-row gap-3">
    <div class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 has-invalid:border-danger-7 bg-neutral-a2 text-base cursor-text transition grow min-w-0"><i class="icon ph ph-envelope-simple fg-neutral-11 size-8 p-1.5 -ms-px" aria-hidden="true"></i><input id="pat-invite" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" type="email" autocomplete="off" placeholder="name@example.com" aria-describedby="pat-invite-help"></div>
    <select class="select-base h-8 ps-4 pe-0 rounded-sm border border-transparent hover:border-accent-1-7 bg-neutral-a2 text-base w-full sm:w-fit" aria-label="Role"><option>Editor</option><option>Viewer</option><option>Owner</option></select>
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" type="submit"><span>Send invite</span></button>
  </div>
  <span id="pat-invite-help" class="text-sm fg-neutral-11">Editors can change every project, but not billing.</span>
</form>`,
        "use": ["Default the role to the one most people get."],
        "avoid": ["Asking for a name; the person adds it when they join."],
    },
    {
        "slug": "faq", "since": "0.20.0", "name": "FAQ", "icon": "ph-question", "group": "Marketing",
        "components": ["accordion"],
        "summary": "Questions as an accordion under a title, the first answer open, and a way to ask something the list doesn't cover.",
        "html": `<section class="flex flex-col gap-6 max-w-form" aria-labelledby="pat-faq">
  <h3 id="pat-faq" class="text-lg font-semibold">Questions</h3>
  <div class="flex flex-col">
${faq("Do I need a build step?", "No. Link one stylesheet and every class already exists.", true)}
${faq("Does it work in a CMS?", "Yes. Any class works in any HTML, including what an editor writes.")}
${faq("Can I change the colours?", "Set the palette tokens in your own stylesheet; every class follows.")}
  </div>
  <p class="text-base fg-neutral-11">Something else? <a href="#" class="fg-accent-1-11 hover:fg-accent-1-12 hover:underline">Ask us</a>.</p>
</section>`,
        "use": ["Questions in the words people ask them."],
        "avoid": ["An FAQ for things the product should explain where they happen."],
    },
    {
        "slug": "feature-grid", "since": "0.20.0", "name": "Feature grid", "icon": "ph-grid-nine", "group": "Marketing",
        "components": ["card"],
        "summary": "What a product does, three to a row from <code>lg</code> up: an icon in a tinted square, a title and one sentence each.",
        "html": `<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
${feature("ph-lightning", "No build step", "Link one stylesheet; every class is already there.")}
${feature("ph-moon", "Light and dark", "Every colour is a pair, so both modes come for free.")}
${feature("ph-text-aa", "Fluid type", "Sizes grow with the screen, without a media query.")}
</div>`,
        "use": ["One sentence per feature, about what it does for the reader."],
        "avoid": ["More than six features; the rest belong on their own page."],
    },
    {
        "slug": "newsletter", "since": "0.20.0", "name": "Newsletter sign-up", "icon": "ph-envelope", "group": "Marketing",
        "components": ["text-field", "button"],
        "summary": "A title, what people get and how often, and an email field that holds its own Subscribe button, at the small size in the field's trailing slot.",
        "html": `<form class="max-w-form p-6 rounded-md bg-neutral-0 border border-neutral-2 space-y-4">
  <div class="flex flex-col gap-1"><h3 class="text-lg font-semibold">Release notes by email</h3><span class="text-sm fg-neutral-11">One email when a version ships, about once a month.</span></div>
  <div class="flex items-center gap-1 h-8 ps-1 pe-0 rounded-sm border-2 border-transparent focus-within:border-accent-1-8 bg-neutral-3 text-base transition"><i class="icon ph ph-envelope-simple fg-neutral-11" aria-hidden="true"></i><input class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" type="email" autocomplete="email" aria-label="Email" placeholder="ada@example.com"><button class="inline-flex items-center h-full px-3.5 shrink-0 rounded-inner state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" type="submit"><span>Subscribe</span></button></div>
</form>`,
        "use": ["Say how often, so people know what they agree to."],
        "avoid": ["Asking for more than an email."],
    },
    {
        "slug": "agent-session", "since": "0.20.0", "name": "Agent session", "icon": "ph-chats-circle", "group": "Agent",
        "components": ["card", "segmented", "rich-text", "trace", "response-actions", "composer"],
        "summary": "A conversation with an agent in one card: a header with the thread choice, the messages (yours at the end edge on the accent, the agent's as rich text with its trace and actions), and the composer last.",
        "html": `<section class="max-w-form p-6 rounded-md bg-neutral-0 border border-neutral-2 space-y-6" aria-labelledby="pat-agent-title">
  <div class="flex flex-wrap items-center gap-4">
    <h3 id="pat-agent-title" class="grow text-lg font-semibold">Release review</h3>
    <div class="inline-flex items-center w-fit h-8 rounded-sm border-2 border-transparent bg-neutral-a2" role="group" aria-label="Threads">
      <button aria-pressed="true" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Changes</span></button>
      <button aria-pressed="false" class="inline-flex items-center h-full px-3.5 rounded-inner border-0 bg-transparent hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Risks</span></button>
    </div>
  </div>
  <div class="flex flex-col gap-6" role="log" aria-label="Release review messages">
    <div class="self-end max-w-text px-3 py-2 rounded-md rounded-ee-2xs bg-accent-1-9 fg-accent-1-contrast" role="article" aria-label="You"><p class="text-base wrap-anywhere fg-accent-1-contrast">What changed in this release?</p></div>
    <div class="flex flex-col gap-4" role="article" aria-label="Agent">
${trace_rolled("Read the changelog, wrote 24 words", "2.1 s", [trace_step("done", "Read the changelog", { note: "0.4 s", detail: "CHANGELOG.md: 14,210 characters", first: true }), trace_step("done", "Wrote 24 words", { note: "1.7 s", detail: "Sonnet 5.5, thinking off\nStopped at the end of its answer", last: true })])}
      <div class="flex flex-col gap-3 max-w-text">
        <p class="text-base">The release updates component guidance and examples:</p>
        <ul class="flex flex-col gap-1 ps-6 list-disc text-base"><li>Five new components, from Trace to Composer.</li><li>Patterns as a section of their own.</li></ul>
      </div>
      ${response_actions({ versions: false })}
    </div>
  </div>
  ${composer({ context: false, ident: "pat-agent-composer" })}
</section>`,
        "use": [`The messages in a <code>role="log"</code>, so new ones are announced.`, "Actions only on the latest finished answer."],
        "avoid": ["Bubbles for the agent's long answers; they read better as plain text the width of the column."],
    },
    {
        "slug": "floating-agent-session", "since": "0.20.0", "name": "Floating agent session", "icon": "ph-chat-circle-dots", "group": "Agent",
        "components": ["button", "composer"],
        "summary": "A round launcher that opens the chat as a popover over the page: a title bar with minimise and expand, the conversation, and the composer. The same draft stays when it closes.",
        "html": `<div class="flex justify-end">
  <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent bg-accent-1-9 fg-accent-1-contrast shadow-lg cursor-pointer" popovertarget="pat-float" aria-label="Open chat"><i class="icon ph ph-chat-circle-dots size-8 p-1.5 -m-px"></i></button>
  <div id="pat-float" popover class="anchor-bottom-end w-full max-w-form p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-xl">
    <div class="flex flex-col gap-3">
      <div class="flex items-center gap-1 cursor-grab touch-none select-none" role="toolbar" aria-label="Chat actions" data-drag="pat-float">
        <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-grab hover:fg-accent-1-11 touch-none" data-drag-key aria-label="Move chat" aria-describedby="pat-float-move-help"><i class="icon ph ph-dots-six-vertical size-8 p-1.5 -m-px"></i></button>
        <span class="grow text-lg font-semibold">Chat</span>
        <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Open as a page"><i class="icon ph ph-arrows-out-simple size-8 p-1.5 -m-px"></i></button>
        <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" popovertarget="pat-float" popovertargetaction="hide" aria-label="Minimise"><i class="icon ph ph-minus size-8 p-1.5 -m-px"></i></button>
      </div>
      <span id="pat-float-move-help" class="sr-only">Drag the title bar, or use the arrow keys here; Home puts the chat back.</span>
      <div class="flex flex-col gap-4 px-4" role="log" aria-label="Chat messages">
        <div class="self-end max-w-text px-3 py-2 rounded-md rounded-ee-2xs bg-accent-1-9 fg-accent-1-contrast" role="article" aria-label="You"><p class="text-base wrap-anywhere fg-accent-1-contrast">Which pages changed?</p></div>
        <p class="text-base" role="article" aria-label="Agent">The component index, the site map and nine new pattern pages.</p>
      </div>
      ${composer({ context: false, ident: "pat-float-composer", flush: true })}
    </div>
  </div>
</div>
${DRAG_SCRIPT}`,
        "use": ["A <code>popover</code> opened by <code>popovertarget</code>: it closes on Escape and outside clicks, with no script.", "Keep the draft when the panel closes.", "Its title bar is the handle: drag it to move the panel, or focus the grip at its start and use the arrow keys (Shift for bigger steps); Home puts the panel back by its launcher. The script stores the place in <code>--x</code> and <code>--y</code>, read by <code>start-(--x) top-(--y)</code> with <code>inset-auto</code>, in place of the anchor class."],
        "avoid": ["Covering the page's own primary action with the launcher."],
    },
    {
        "slug": "connections", "since": "0.20.0", "name": "Connections", "icon": "ph-plugs-connected", "group": "Account",
        "components": ["card", "button", "icon-button"],
        "summary": "The services an account is linked to, one per row: the service's mark with a check on its corner once connected, its name and state, and one action, Use or Connect.",
        "html": `<section class="flex flex-col max-w-form rounded-md bg-neutral-1 border border-neutral-2" aria-labelledby="pat-conn">
  <div class="flex items-center gap-1 ps-6 pe-3 py-3">
    <h3 id="pat-conn" class="grow text-lg font-semibold">Your connectors</h3>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Browse connectors"><i class="icon ph ph-squares-four size-8 p-1.5 -m-px"></i></button>
    <button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-transparent fg-neutral-11 cursor-pointer hover:fg-accent-1-11" aria-label="Close"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
  </div>
  <ul class="flex flex-col list-none p-0">
${connection("ph-images", "bg-neutral-12 fg-neutral-1", "Unsplash", true)}
${connection("ph-camera", "bg-accent-4-9 fg-accent-4-contrast", "Getty Images", true)}
${connection("ph-cloud", "bg-accent-1-9 fg-accent-1-contrast", "Dropbox", false)}
  </ul>
</section>`,
        "use": ["Say the state in words as well as with the check; the check is <code>aria-hidden</code>.", "The primary button only where something is still to do (Connect)."],
        "avoid": ["Disconnecting from this list without a confirm; put that in the service's settings."],
    },
];

// Patterns drawn from their trees: the snippet is packages/patterns/patterns/{slug}.json rendered by packages/components/lib/render.mjs, so the
// markup lives once, in the tree.

PATTERNS.push(...[
    {
        "slug": "kanban", "since": "0.34.0", "name": "Kanban board", "icon": "ph-kanban", "group": "Data",
        "components": ["card", "badge", "avatar"],
        "summary": "Work in columns by stage: each column's title and count, then a card per task with its title, a tag and who owns it. The columns stack on a narrow screen.",
        "html": drawn("kanban"),
        "use": ["Keep a card to its title, one tag and its owner; the task's page has the rest.", "Give each card a way to move that isn't a drag (a Move menu), for keyboards and screen readers."],
        "avoid": ["A board for a list with no stages; use a table, which sorts and filters."],
    },
    {
        "slug": "editable-grid", "since": "0.34.0", "name": "Editable grid", "icon": "ph-grid-four", "group": "Data",
        "components": ["toolbar", "table", "button"],
        "summary": "A table edited in place: the cells that change are bare inputs where their text would be, each named for its column and row, a toolbar above adds, duplicates and deletes lines, and the totals and Save sit below.",
        "html": drawn("editable-grid") + "\n" + CONTROLS_SCRIPT,
        "use": ["Make only the cells people change inputs; work the rest out (a line's total).", "Name each input for its column and row (Quantity, Desk lamp), since it shows no label."],
        "avoid": ["Editing in place when a change needs checking; open the line in a form instead."],
    },
    {
        "slug": "text-editor", "since": "0.34.0", "name": "Text editor", "icon": "ph-text-aa", "group": "Content",
        "components": ["toolbar", "textarea"],
        "summary": "A text area with a formatting toolbar over it: toggles for bold, italic and code, then headings, lists and a link. The tools send an action; the text is Markdown, so it reads the same anywhere it goes.",
        "html": drawn("text-editor") + "\n" + CONTROLS_SCRIPT,
        "use": ["Say the text is Markdown in the field's help.", "Keep the toolbar to the marks the text needs."],
        "avoid": ["A formatting toolbar on a field that holds one line; use a text field."],
    },
]);
