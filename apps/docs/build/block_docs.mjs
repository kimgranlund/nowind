// Block docs data for apps/docs/build/templates.mjs: one entry per block, a whole section of a page (a hero, a footer, an app
// shell) put together from the components and patterns. Same shape as pattern_docs.mjs: "components" and "patterns" are
// the slugs it is built from, linked from its page. Utility classes only.

import { BTN_PRIMARY, BTN_SECONDARY, CARD, GHOST_ICON, BOX, BARE } from "./component_docs.mjs";
import { tier, HELP, BADGE, AVATAR } from "./pattern_docs.mjs";

export const KICKER = "text-xs font-mono uppercase tracking-widest fg-accent-1-11";
export const HEADLINE = "text-3xl font-display font-extrabold tracking-tight";
export const LINK = "fg-neutral-11 hover:fg-neutral-12 no-underline";
export const NAV_LINK = "flex items-center h-8 px-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast";

export function stat(label, value, delta, { up = true, headline = false } = {}) {
  const [tone, icon] = (up ? ["fg-success-11", "ph-trend-up"] : ["fg-danger-11", "ph-trend-down"]);
  const size = (headline ? "text-4xl leading-tight" : "text-3xl");
  const frame = (headline ? "ps-4 border-s-2 border-neutral-6" : "p-6 rounded-md bg-neutral-0 border border-neutral-2");
  return `    <div class="${frame} space-y-1">
      <span class="block text-sm fg-neutral-11">${label}</span>
      <span class="block ${size} font-display font-extrabold tracking-tight tabular-nums">${value}</span>
      <div class="flex flex-wrap items-baseline gap-x-1.5">
        <span class="inline-flex items-baseline text-sm ${tone}"><i class="icon -ms-1 ph-bold ${icon} p-0.5"></i><span>${delta}</span></span>
      </div>
    </div>`;
}

export function nav_item(icon, label, current = false) {
  return `<a href="#" aria-current="${(current ? "page" : "false")}" class="flex items-center min-h-8 py-1 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast"><i class="icon ph ${icon} size-8 p-1.5 -ms-px -my-1.5"></i><span class="grow">${label}</span></a>`;
}

export function footer_col(title, links) {
  const lis = links.map((l) => `<li><a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline text-sm">${l}</a></li>`).join("");
  return `    <div class="flex flex-col gap-3">
      <span class="${KICKER.replaceAll("fg-accent-1-11", "fg-neutral-11")}">${title}</span>
      <ul class="flex flex-col gap-2 list-none p-0">${lis}</ul>
    </div>`;
}

export function quote(text, initials, tone, name, role) {
  return `  <figure class="flex flex-col gap-6 p-6 rounded-md bg-neutral-0 border border-neutral-2">
    <blockquote><p class="text-base">“${text}”</p></blockquote>
    <figcaption class="flex items-center gap-4">
      <span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full text-sm font-medium bg-${tone}-9 fg-${tone}-contrast">${initials}</span>
      <div class="flex flex-col gap-1"><span class="text-base font-semibold leading-tight">${name}</span><span class="text-sm fg-neutral-11 leading-tight">${role}</span></div>
    </figcaption>
  </figure>`;
}

export const BLOCKS = [
    {
        "slug": "hero", "since": "0.20.0", "name": "Hero", "icon": "ph-flag-banner", "group": "Marketing",
        "components": ["button"],
        "summary": "The top of a landing page: a kicker, a headline at the display size, one sentence of what it is, and two actions, the primary first. Centred, at a readable measure.",
        "html": `<section aria-labelledby="blk-hero-title">
<div class="container py-20 space-y-6 text-center">
  <hgroup class="block max-w-text space-y-3 mx-auto">
    <p class="text-xs font-mono uppercase tracking-widest fg-accent-1-11">New in 0.20</p>
    <h2 id="blk-hero-title" class="text-5xl font-display font-extrabold tracking-tight text-balance">Design tokens and utilities in one plain CSS file</h2>
    <p class="text-base fg-neutral-11">Link one stylesheet and every class already exists. No build step, in any HTML.</p>
  </hgroup>
  <div class="flex flex-wrap justify-center gap-3">
    <button class="inline-flex items-center justify-center h-8 px-4 rounded-sm state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Get started</span></button>
    <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><i class="icon ph ph-book-open size-8 p-1.5 -ms-px"></i><span>Read the docs</span></button>
  </div>
</div>
</section>`,
        "use": ["One headline and one sentence; the rest of the page explains.", "The primary action first, the secondary beside it."],
        "avoid": ["A carousel of headlines; people read the first."],
    },
    {
        "slug": "feature-section", "since": "0.20.0", "name": "Feature section", "icon": "ph-squares-four", "group": "Marketing",
        "components": ["card"], "patterns": ["feature-grid"],
        "summary": "A section heading with a kicker and a lead, then the feature grid under it.",
        "html": `<section aria-labelledby="blk-feat-title">
<div class="container py-12 space-y-12">
  <hgroup class="block max-w-text space-y-3">
    <p class="text-xs font-mono uppercase tracking-widest fg-accent-1-11">Why Nowind</p>
    <h2 id="blk-feat-title" class="text-3xl font-bold tracking-tight">Everything a page needs, nothing to install</h2>
    <p class="text-base fg-neutral-11">The classes read tokens, so changing a token changes every page.</p>
  </hgroup>
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-8">
    <div class="flex flex-col gap-3"><span class="inline-flex items-center justify-center size-8 p-0 shrink-0 self-start rounded-sm bg-accent-1-3 fg-accent-1-11"><i class="icon ph ph-lightning"></i></span><span class="text-lg font-semibold">No build step</span><p class="text-base fg-neutral-11">Link one stylesheet; every class is already there.</p></div>
    <div class="flex flex-col gap-3"><span class="inline-flex items-center justify-center size-8 p-0 shrink-0 self-start rounded-sm bg-accent-1-3 fg-accent-1-11"><i class="icon ph ph-moon"></i></span><span class="text-lg font-semibold">Light and dark</span><p class="text-base fg-neutral-11">Every colour is a pair, so both modes come for free.</p></div>
    <div class="flex flex-col gap-3"><span class="inline-flex items-center justify-center size-8 p-0 shrink-0 self-start rounded-sm bg-accent-1-3 fg-accent-1-11"><i class="icon ph ph-text-aa"></i></span><span class="text-lg font-semibold">Fluid type</span><p class="text-base fg-neutral-11">Sizes grow with the screen, without a media query.</p></div>
  </div>
</div>
</section>`,
        "use": ["Lead with what the reader gets, not with what the product has."],
        "avoid": ["A feature section with no heading; the grid alone doesn't say why."],
    },
    {
        "slug": "stats-band", "since": "0.20.0", "name": "Stats band", "icon": "ph-chart-bar", "group": "Marketing",
        "components": ["stat"],
        "summary": "Three or four headline figures in a divided band, a rule at each one's start, in a row from <code>lg</code> up, each with what it counts and how it moved.",
        "html": `<section aria-label="Key figures">
<div class="container py-12">
<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-6">
${stat("Active teams", "1,284", "8%", { headline: true })}
${stat("Pages shipped", "48k", "12%", { headline: true })}
${stat("Median load", "0.9 s", "0.1 s", { headline: true })}
${stat("Support tickets", "37", "4%", { up: false, headline: true })}
</div>
</div>
</section>`,
        "use": ["Figures people can check, with what they count."],
        "avoid": ["More than four figures; the band stops being read."],
    },
    {
        "slug": "testimonials", "since": "0.20.0", "name": "Testimonials", "icon": "ph-quotes", "group": "Marketing",
        "components": ["card", "avatar"],
        "summary": "Quotes from people who use it, each a card with the quote and who said it, side by side from <code>md</code> up.",
        "html": `<section aria-label="What people say">
<div class="container py-12">
<div class="grid grid-cols-1 md:grid-cols-2 gap-6">
${quote("We deleted our build step and nothing broke.", "GH", "accent-3", "Grace Hopper", "Engineer, Northwind")}
${quote("Our CMS pages finally look like the app.", "KJ", "accent-4", "Katherine Johnson", "Design lead, Contoso")}
</div>
</div>
</section>`,
        "use": ["A name and a role with every quote."],
        "avoid": ["Quotes nobody said."],
    },
    {
        "slug": "call-to-action", "since": "0.20.0", "name": "Call to action", "icon": "ph-megaphone-simple", "group": "Marketing",
        "components": ["button"], "patterns": ["newsletter"],
        "summary": "The last section of a landing page, on the accent's solid: one line of what to do, one sentence of why, and the action, then a quieter way to keep in touch by email.",
        "html": `<div>
<section class="bg-accent-1-9 fg-accent-1-contrast" aria-labelledby="blk-cta-title">
<div class="container py-12 flex flex-col md:flex-row md:items-end gap-6">
  <hgroup class="grow space-y-3">
    <h2 id="blk-cta-title" class="text-3xl font-bold tracking-tight fg-accent-1-contrast">Start with one stylesheet</h2>
    <p class="text-base fg-accent-1-contrast">Free and open source. Link it from the CDN and start writing classes.</p>
  </hgroup>
  <button class="inline-flex items-center justify-center h-8 ps-4 pe-0 rounded-sm state border border-transparent bg-white fg-black text-base font-medium cursor-pointer"><span>Get started</span><i class="icon ph ph-arrow-right size-8 p-1.5 -me-px"></i></button>
</div>
</section>
<section aria-label="Newsletter">
<div class="container-form py-12">
<form class="p-6 rounded-md bg-neutral-0 border border-neutral-2 space-y-4">
  <div class="flex flex-col gap-1"><h3 class="text-lg font-semibold">Release notes by email</h3><span class="text-sm fg-neutral-11">One email when a version ships, about once a month.</span></div>
  <div class="flex items-center gap-1 h-8 ps-0 pe-0 rounded-sm border-2 border-transparent focus-within:border-accent-1-8 bg-neutral-3 text-base transition"><i class="icon ph ph-envelope-simple fg-neutral-11 size-7 p-1 -me-1" aria-hidden="true"></i><input class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" type="email" autocomplete="email" aria-label="Email" placeholder="ada@example.com"><button class="inline-flex items-center h-full px-3.5 shrink-0 rounded-inner state border border-transparent bg-accent-1-9 fg-accent-1-contrast text-base font-medium cursor-pointer" type="submit"><span>Subscribe</span></button></div>
</form>
</div>
</section>
</div>`,
        "use": ["The same action as the hero's primary."],
        "avoid": ["A second, different action here; the page has asked once."],
    },
    {
        "slug": "pricing-section", "since": "0.20.0", "name": "Pricing section", "icon": "ph-tag-chevron", "group": "Marketing",
        "components": ["card", "button"], "patterns": ["pricing", "faq"],
        "summary": "A centred heading and lead over the plans, a line under them for anything a plan doesn't answer, and the questions people ask before they buy.",
        "html": `<section aria-labelledby="blk-price-title">
<div class="container py-12 space-y-12">
  <hgroup class="block max-w-text space-y-3 mx-auto text-center">
    <p class="text-xs font-mono uppercase tracking-widest fg-accent-1-11">Pricing</p>
    <h2 id="blk-price-title" class="text-3xl font-bold tracking-tight">Pay per seat, cancel any time</h2>
    <p class="text-base fg-neutral-11">Every plan has every class. Plans differ in support and sign-in.</p>
  </hgroup>
  <div class="grid grid-cols-1 lg:grid-cols-3 gap-6">
${tier("Starter", "€0", "For one person trying it out.", ["3 projects", "Community support"], false)}
${tier("Team", "€12", "For teams shipping every week.", ["Unlimited projects", "Shared libraries", "Email support"], true)}
${tier("Business", "€24", "For companies with many teams.", ["Everything in Team", "Single sign-on", "Audit log"], false)}
  </div>
  <p class="text-base fg-neutral-11 text-center">Need more than 100 seats? <a href="#" class="fg-accent-1-11 hover:fg-accent-1-12 hover:underline">Talk to us</a>.</p>
<section class="space-y-6 max-w-form mx-auto" aria-labelledby="blk-price-faq">
  <h3 id="blk-price-faq" class="text-lg font-semibold">Questions</h3>
  <div class="flex flex-col">
  <details class="group border-b border-neutral-2" open>
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Do I need a build step?<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <p class="text-base fg-neutral-11 pb-4">No. Link one stylesheet and every class already exists.</p>
  </details>
  <details class="group border-b border-neutral-2">
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Does it work in a CMS?<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <p class="text-base fg-neutral-11 pb-4">Yes. Any class works in any HTML, including what an editor writes.</p>
  </details>
  <details class="group border-b border-neutral-2">
    <summary class="flex items-center justify-between gap-4 py-4 list-none cursor-pointer text-base font-semibold hover:fg-accent-1-11">Can I change the colours?<i class="icon ph-bold ph-caret-down fg-neutral-11 transition group-open:rotate-180 p-0.5" aria-hidden="true"></i></summary>
    <p class="text-base fg-neutral-11 pb-4">Set the palette tokens in your own stylesheet; every class follows.</p>
  </details>
  </div>
  <p class="text-base fg-neutral-11">Something else? <a href="#" class="fg-accent-1-11 hover:fg-accent-1-12 hover:underline">Ask us</a>.</p>
</section>
</div>
</section>`,
        "use": ["Prices in the reader's currency, with what the price is per."],
        "avoid": ["Hiding the price behind a contact form for every plan."],
    },
    {
        "slug": "site-footer", "since": "0.20.0", "name": "Site footer", "icon": "ph-rows", "group": "Marketing",
        "components": [],
        "summary": "The foot of every page: the wordmark and one line, columns of links that stack on a phone, and a last row with the year and the legal links.",
        "html": `<footer class="border-t border-neutral-2">
<div class="container pt-12 space-y-12">
  <div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-8">
    <div class="flex flex-col gap-3">
      <a href="#" class="inline-flex items-center gap-1 no-underline fg-neutral-12 hover:fg-accent-1-11 text-lg font-semibold"><i class="icon ph-bold ph-wind fg-accent-1-9"></i><span>Nowind</span></a>
      <p class="text-base fg-neutral-11">Tokens and utilities in plain CSS.</p>
    </div>
${footer_col("Product", ["Docs", "Components", "Changelog"])}
${footer_col("Company", ["About", "Blog", "Careers"])}
${footer_col("Help", ["Support", "Status", "Contact"])}
  </div>
  <div class="flex flex-wrap items-center justify-between gap-4 py-6 border-t border-neutral-2 text-sm fg-neutral-11">
    <span>© 2027 Nowind</span>
    <div class="flex flex-wrap gap-6"><a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Privacy</a><a href="#" class="fg-neutral-11 hover:fg-neutral-12 no-underline">Terms</a></div>
  </div>
</div>
</footer>`,
        "use": ["The same footer on every page.", "Column titles as small labels, not headings."],
        "avoid": ["Links people need often; those belong in the header."],
    },
    {
        "slug": "app-shell", "since": "0.20.0", "name": "App shell", "icon": "ph-app-window", "group": "Application",
        "components": ["icon-button", "sidebar-nav", "breadcrumbs", "button", "avatar", "action-menu", "composer"], "patterns": ["page-header"],
        "summary": "The frame of an app in three columns: the sidebar (the brand at its top, the navigation, the signed-in user at its foot), the page (a bar with the breadcrumb, the page's actions and notifications, the page itself, and the shell's footer) and a side panel for a copilot chat or other content.",
        "html": `<div class="border border-neutral-6 bg-neutral-1">
<div class="flex flex-col @container">
<div class="flex items-stretch flex-nowrap min-w-0">
<div class="flex-col border-e border-neutral-2 shrink-0 hidden @lg:flex">
<div class="flex-row items-center gap-3 px-3 py-3 border-b border-neutral-2 flex">
<button class="inline-flex items-center justify-center state border cursor-pointer h-8 ps-0 pe-4 rounded-sm font-medium border-transparent bg-transparent fg-neutral-12 text-base hover:fg-accent-1-11" type="button">
<i class="icon ph ph-wind size-8 p-1.5 -ms-px">
</i>
<span>Acme</span>
</button>
</div>
<nav class="flex-col gap-1 p-inset bg-neutral-1 grow flex" aria-label="Workspace">
<span class="ps-1.5 pe-4 pt-3 pb-1 text-xs font-mono uppercase tracking-widest fg-neutral-11">Workspace</span>
<a class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast" href="#" data-value="Home" aria-current="false">
<i class="icon ph ph-house size-8 p-1.5 -ms-px">
</i>
<span class="grow">Home</span>
</a>
<a class="flex items-center gap-1 h-8 ps-0 pe-1 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast" href="#" data-value="Inbox" aria-current="false">
<i class="icon ph ph-tray size-8 p-1.5 -ms-px -me-1">
</i>
<span class="grow">Inbox</span>
<span class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-full bg-accent-1-9 fg-accent-1-contrast text-xs font-medium tabular-nums leading-none">3</span>
</a>
<a class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast" href="#" data-value="Projects" aria-current="page">
<i class="icon ph ph-folder-simple size-8 p-1.5 -ms-px">
</i>
<span class="grow">Projects</span>
</a>
<a class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast" href="#" data-value="Team" aria-current="false">
<i class="icon ph ph-users size-8 p-1.5 -ms-px">
</i>
<span class="grow">Team</span>
</a>
<a class="flex items-center h-8 ps-0 pe-4 rounded-sm border border-transparent no-underline text-base fg-neutral-12 hover:bg-accent-1-4 active:bg-accent-1-5 hover:fg-accent-1-11 current:bg-accent-1-9 current:fg-accent-1-contrast" href="#" data-value="Settings" aria-current="false">
<i class="icon ph ph-gear-six size-8 p-1.5 -ms-px">
</i>
<span class="grow">Settings</span>
</a>
</nav>
<div class="flex-row items-center gap-3 px-3 py-3 border-t border-neutral-2 flex">
<span class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full border-2 border-neutral-1 text-sm font-medium bg-accent-2-9 fg-accent-2-contrast leading-none" title="Ada Lovelace">AL</span>
<span class="block text-base">Ada Lovelace</span>
<div class="inline-block">
<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" type="button" popovertarget="blk-shell-account" aria-label="Account">
<i class="icon ph-bold ph-dots-three-vertical size-8 p-1.5 -m-px">
</i>
</button>
<div class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg" id="blk-shell-account" popover>
<div class="flex flex-col gap-inset" role="menu" aria-label="Account">
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Profile">
<i class="icon ph ph-user size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Profile</span>
</button>
</div>
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Settings">
<i class="icon ph ph-gear-six size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Settings</span>
</button>
</div>
<div class="contents" role="none">
<div class="py-1" role="separator"><div class="border-t border-neutral-2"></div></div>
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Sign out">
<i class="icon ph ph-sign-out size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Sign out</span>
</button>
</div>
</div>
</div>
</div>
</div>
</div>
<div class="flex-col grow basis-0 min-w-0 min-h-0 flex">
<div class="flex-row items-center gap-3 justify-between px-3 py-3 border-b border-neutral-2 flex">
<div class="flex gap-3 items-center flex-nowrap min-w-0 grow basis-0 min-h-0">
<div class="flex-row items-center flex @lg:hidden">
<div class="inline-block">
<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 cursor-pointer hover:fg-accent-1-11" type="button" popovertarget="blk-shell-menu" aria-label="Menu">
<i class="icon ph-bold ph-list size-8 p-1.5 -m-px">
</i>
</button>
<div class="anchor-bottom w-fit p-inset rounded-md bg-neutral-1 border border-neutral-2 shadow-lg" id="blk-shell-menu" popover>
<div class="flex flex-col gap-inset" role="menu" aria-label="Menu">
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Home">
<i class="icon ph ph-house size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Home</span>
</button>
</div>
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Inbox">
<i class="icon ph ph-tray size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Inbox</span>
</button>
</div>
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Projects">
<i class="icon ph ph-folder-simple size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Projects</span>
</button>
</div>
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Team">
<i class="icon ph ph-users size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Team</span>
</button>
</div>
<div class="contents" role="none">
<button class="flex items-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-transparent text-base cursor-pointer fg-neutral-12 hover:fg-accent-1-11" type="button" role="menuitem" data-action="Settings">
<i class="icon ph ph-gear-six size-8 p-1.5 -ms-px">
</i>
<span class="grow text-start">Settings</span>
</button>
</div>
</div>
</div>
</div>
</div>
<nav aria-label="Breadcrumb">
<ol class="flex flex-wrap items-center gap-1 text-base fg-neutral-11" role="list">
<li class="inline-flex items-center gap-1">
<a class="fg-neutral-11 hover:fg-accent-1-11 no-underline" href="#" data-value="Projects">Projects</a>
<i class="icon ph-bold ph-caret-right fg-neutral-8 p-0.5" aria-hidden="true">
</i>
</li>
<li class="fg-neutral-12" aria-current="page">Nowind</li>
</ol>
</nav>
</div>
<div class="flex gap-3 items-center flex-nowrap min-w-0">
<button class="inline-flex items-center justify-center state border cursor-pointer h-8 ps-0 pe-4 rounded-sm font-medium border-transparent bg-neutral-a2 fg-neutral-12 text-base hover:fg-accent-1-11" type="button">
<i class="icon ph ph-share-network size-8 p-1.5 -ms-px">
</i>
<span>Share</span>
</button>
<button class="inline-flex items-center justify-center state border cursor-pointer size-8 p-0 shrink-0 rounded-sm border-transparent bg-transparent fg-neutral-12 hover:fg-accent-1-11" type="button" aria-label="Notifications">
<i class="icon ph ph-bell size-8 p-1.5 -m-px">
</i>
</button>
</div>
</div>
<div class="flex-col gap-6 p-6 grow basis-0 min-w-0 min-h-0 flex">
<div class="flex flex-col gap-3">
<div class="flex gap-6 justify-between items-center flex-wrap">
<div class="flex flex-col gap-1">
<span class="block text-lg font-semibold">Release notes</span>
<span class="block text-sm fg-neutral-11">Edited 2 hours ago by Ada Lovelace</span>
</div>
<div class="flex gap-3 items-center flex-wrap">
<button class="inline-flex items-center justify-center state border cursor-pointer h-8 px-4 rounded-sm font-medium border-transparent bg-accent-1-9 fg-accent-1-contrast text-base" type="button">
<span>Publish</span>
</button>
</div>
</div>
</div>
<span class="block text-sm fg-neutral-11">The page goes here: its header, its body and its footer.</span>
</div>
<div class="flex-row items-center gap-3 justify-between px-3 py-3 border-t border-neutral-2 flex">
<span class="block text-sm fg-neutral-11">© 2027 Acme</span>
<button class="inline-flex items-center justify-center state border cursor-pointer h-8 ps-0 pe-4 rounded-sm font-medium border-transparent bg-transparent fg-neutral-12 text-base hover:fg-accent-1-11" type="button">
<i class="icon ph ph-question size-8 p-1.5 -ms-px">
</i>
<span>Help</span>
</button>
</div>
</div>
<div class="flex-col border-s border-neutral-2 w-1/3 shrink-0 min-w-0 hidden @2xl:flex">
<div class="flex-row items-center gap-3 justify-between px-3 py-3 border-b border-neutral-2 flex">
<button class="inline-flex items-center justify-center state border cursor-pointer h-8 ps-0 pe-4 rounded-sm font-medium border-transparent bg-transparent fg-neutral-12 text-base hover:fg-accent-1-11" type="button">
<i class="icon ph ph-sparkle size-8 p-1.5 -ms-px">
</i>
<span>Copilot</span>
</button>
<button class="inline-flex items-center justify-center state border cursor-pointer size-8 p-0 shrink-0 rounded-sm border-transparent bg-transparent fg-neutral-12 hover:fg-accent-1-11" type="button" aria-label="Close copilot">
<i class="icon ph ph-x size-8 p-1.5 -m-px">
</i>
</button>
</div>
<div class="flex flex-col gap-4 grow basis-0 min-w-0 min-h-0 p-6">
<div class="self-end max-w-text px-3 py-2 rounded-md rounded-ee-2xs bg-accent-1-9 fg-accent-1-contrast" role="article" aria-label="You">
<p class="text-base wrap-anywhere fg-accent-1-contrast">What changed since 0.24?</p>
</div>
<div role="article" aria-label="Agent">
<p class="text-base">Six widgets, option cards, and date fields that end in a picker cell.</p>
</div>
</div>
<form class="flex flex-col border-transparent hover:border-accent-1-7 focus-within:border-accent-1-8 bg-neutral-a2 transition border-t" role="group" aria-label="Message">
<textarea class="px-4 py-4 border-0 bg-transparent resize-none field-sizing-content outline-0 text-base w-full" id="blk-shell-ask" rows="2" aria-label="Message" placeholder="Ask the copilot" data-bind="value">
</textarea>
<div class="flex flex-wrap items-center gap-1 px-2 pb-2" role="toolbar" aria-label="Message actions">
<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent cursor-pointer bg-transparent fg-neutral-11 hover:fg-accent-1-11" type="button" aria-label="Attach" data-action="attach">
<i class="icon ph ph-plus size-8 p-1 -m-px">
</i>
</button>
<span class="grow">
</span>
<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent cursor-pointer bg-transparent fg-neutral-11 hover:fg-accent-1-11" type="button" aria-label="Dictate" data-when="empty" data-action="dictate">
<i class="icon ph ph-microphone size-8 p-1 -m-px">
</i>
</button>
<button class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-full state border border-transparent cursor-pointer bg-accent-1-9 fg-accent-1-contrast" type="submit" aria-label="Send" data-when="text" data-action="send" hidden>
<i class="icon ph-bold ph-arrow-up size-8 p-1 -m-px">
</i>
</button>
</div>
</form>
</div>
</div>
</div>
</div>`,
        "use": ["Keep the sidebar's brand bar, the page's bar and the panel's bar one height (padding bar on each), and the user's row one height with the shell's footer, so the rules line up across the columns.", "In a real app give the sidebar <code>w-sidebar</code>; narrower than <code>@lg</code> of the shell its links move to the menu in the bar.", "Use the side panel for a copilot chat or other content about the page; narrower than <code>@2xl</code> it hides."],
        "avoid": ["The page title repeated as the breadcrumb's last step right above it.", "Navigation in the side panel; the sidebar holds the links."],
    },
    {
        "slug": "dashboard", "since": "0.20.0", "name": "Dashboard", "icon": "ph-gauge", "group": "Application",
        "components": ["stat", "table"], "patterns": ["page-header", "filter-bar"],
        "summary": "A page header, a row of figures, then the table the figures summarise under a search and a status filter, with a link to see all of it.",
        "html": `<div class="flex flex-col gap-8">
  <div class="flex flex-wrap items-center gap-4">
    <div class="grow min-w-0 flex flex-col gap-1"><h2 class="text-lg font-semibold">Overview</h2><span class="text-sm fg-neutral-11">March 2027</span></div>
    <button class="inline-flex items-center justify-center h-8 ps-0 pe-4 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-12 hover:fg-accent-1-11 text-base font-medium cursor-pointer"><i class="icon ph ph-download-simple size-8 p-1.5 -ms-px"></i><span>Export</span></button>
  </div>
  <div class="grid grid-cols-1 sm:grid-cols-3 gap-6">
${stat("Revenue", "€48k", "12%")}
${stat("Invoices", "126", "5%")}
${stat("Overdue", "4", "2", { up: false })}
  </div>
  <section class="flex flex-col gap-4" aria-labelledby="blk-dash-recent">
    <div class="flex items-center justify-between gap-4"><h3 id="blk-dash-recent" class="text-lg font-semibold">Recent invoices</h3><a href="#" class="text-sm fg-accent-1-11 hover:fg-accent-1-12">See all</a></div>
    <div class="flex flex-col gap-4">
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
    </div>
  </section>
</div>`,
        "use": ["Figures first, then the rows behind them."],
        "avoid": ["Charts for a single number; the figure is clearer."],
    },
];
