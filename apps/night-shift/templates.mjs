import { themes, pages } from "./themes.mjs";

const icon = d => `<svg width="20" height="20" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true"><path d="${d}"/></svg>`;
const arrow = icon("M3 12h18m-7-7 7 7-7 7");
const down = icon("M12 3v13m-6-6 6 6 6-6M4 16v5h16v-5");
const ticket = icon("M2 5h20v5a2 2 0 0 0 0 4v5H2v-5a2 2 0 0 0 0-4ZM15 5v2m0 4v2m0 4v2");
const copy = icon("M9 8h11v13H9zM15 5V3H4v13h2");
const active = (a,b) => a === b ? 'aria-current="page"' : "";
const img = (id,part,alt="",cls="") => `<img class="${cls}" alt="${alt}" src="../assets/${id}-${part}.svg">`;
const navigation = '<style>@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}</style>';
const leading = glyph => `<span class="icon size-8 p-1.5 -ms-px" aria-hidden="true">${glyph}</span>`;
const menuArrow = `<span class="icon size-8 p-2 -me-px" aria-hidden="true">${arrow}</span>`;
const trailing = glyph => `<span class="icon size-9 p-2 -me-px" aria-hidden="true">${glyph}</span>`;
const saveClass = "save inline-flex items-center h-8 ps-0 pe-cap";
// The theme-only comparison uses the organizer’s border width before site.css loads.
const saveLabel = `<span class="icon size-8 p-1.5" aria-hidden="true">+</span><span>Save set</span>`;
const cta = (href,label) => `<a class="cta inline-flex items-center h-9 ps-cap pe-0" href="${href}.html">${label}${trailing(arrow)}</a>`;
const acts = [
  ["Kit Stereo","8:30 PM","Disco & soul","Kit opens with a crate of rare disco singles, handclaps and the occasional B-side played at the wrong speed."],
  ["Loop Service","9:30 PM","Live electronics","A bass player and a drummer trade eight-bar loops with a pair of samplers. Each set starts with a recording of the room."],
  ["Lumen Vale","11 PM","House","Lumen takes the last two hours, moving from slow piano house to the records that kept Bristol dancing in the early ’90s."]
];

function viewer({id,name},page,mark) {
  const keys = Object.keys(themes);
  const next = keys[(keys.indexOf(id)+1)%keys.length];
  const links = [["Docs","site/docs/docs-home.html"],["Playground","site/playground/"],["Brand System","brand-system/#posters"],["Design System","design-system/#ticket"]];
  return `<div class="viewer">
    <button type="button" id="launch" aria-expanded="false" popovertarget="switchboard" aria-label="Nowind menu" class="flex items-center h-8 px-0">${leading(mark)}<b>NOWIND</b><span class="icon size-8 p-2 -me-px" aria-hidden="true">${icon("m6 15 6-6 6 6")}</span></button>
    <a class="nexttheme" href="../${next}/${page}.html" aria-label="Next theme, ${themes[next].name}">${themes[next].name} ${arrow}</a>
    <nav id="switchboard" popover aria-label="Nowind menu">
      <div class="dockhead flex justify-between items-center"><a href="../../../../" class="flex items-center">${mark}<b>NOWIND</b></a><button class="inline-flex items-center justify-center size-8 p-0" popovertarget="switchboard" popovertargetaction="hide" aria-label="Close menu">${icon("M6 6l12 12M6 18 18 6")}</button></div>
      <div class="dockbody"><h2>Switch theme</h2>
        <div class="themes">${keys.map(key=>`<a data-theme-link="${key}" href="../${key}/${page}.html" ${active(id,key)}>${img(key,"poster")}${themes[key].name}</a>`).join("")}</div>
        <h2>Pages</h2><div class="dockpages">${Object.entries(pages).map(([key,label])=>`<a class="h-8 ${key==="design-system"?"ps-cap pe-0":"px-cap"}" href="${key}.html" ${active(page,key)}>${key==="design-system"?name+" design system"+menuArrow:label}</a>`).join("")}</div>
        <div class="resources">${links.map(([label,path])=>`<a class="min-h-8 ps-cap pe-0" href="../../../../${path}">${label}${menuArrow}</a>`).join("")}</div>
        <a class="boardlink h-8 ps-cap pe-0" href="../">All eight themes${menuArrow}</a>
        <a class="getzip h-8 ps-0 pe-cap" download href="../${id}.zip">${leading(down)}${name} template <small>ZIP</small></a>
      </div>
    </nav>
  </div>`;
}

function home({id,alt,act,lead}) {
  return `<section class="hero frame">
    <div class="hero-copy"><div class="eyebrow flex items-center"><time datetime="2027-10-16">Sat 16 Oct 2027</time><i></i><span>8 PM – 1 AM</span></div>
    <h1>${img(id,"title","Night Shift")}</h1>
    <div class="book flex items-center justify-between"><span>The Foundry, Bristol</span>${cta("tickets","Preview ticket")}</div></div>
    ${img(id,"hero",alt,"hero-art")}
  </section>
  <div class="band"><div class="frame flex justify-between items-center">${acts.map(([name],i)=>`<a href="lineup.html#${i}">${name}</a>`).join("")}</div></div>
  <section class="feature frame"><div class="stamp">${img(id,"set"+act)}</div><div><div class="label">${acts[act][0]} · ${acts[act][1]}</div><h2>${lead}</h2>
    <p>${acts[act][3]}</p>${cta("lineup","Meet the lineup")}</div></section>
  <section class="visitbar frame flex items-center justify-between"><div><div class="label">The Foundry · Bristol</div><h2>Doors open at 8 PM.</h2></div>${cta("visit","Plan your visit")}</section>`;
}

const setNotes = {
  catnap: "Kit’s got two copies of the same disco single. Listen for the handclaps on the flip side.",
  signal: "Count eight bars with the drummer. On the ninth, the sampler takes over.",
  moonpool: "Lumen Vale slows things down for the first piano record. Two hours later, the last bass note is still ringing.",
  "lunar-garden": "A glass clinks at the bar. A few seconds later, the drummer is playing along to it.",
  "moon-garden": "At eleven, Lumen lets a piano play on its own for a minute before bringing in the kick drum.",
  "hot-wax": "Kit’s first single lasts two minutes and forty seconds. Get on the floor before the needle drops.",
  "relay-radio": "You’re on the recording. Listen for your voice when Loop Service plays the room back over the bass line.",
  relay: "The handoff starts with Kit’s last break. Loop Service samples it live and carries it into the next set."
};

function lineup({id,act}) {
  return `<div class="inner frame"><div class="label">Night Shift · Sat 16 Oct</div><div class="intro"><h1>Lineup</h1>
    <div class="plan flex items-center"><output id="count">0 saved</output><button class="h-8 px-cap" data-filter aria-pressed="false">My night</button></div></div>
    <div id="acts">${acts.map(([name,time,style,bio],i)=>`<article id="${i}" class="artist">${img(id,"set"+i)}<div class="bio"><div class="label">${time} · ${style}</div><h2>${name}</h2><p>${i===act?setNotes[id]:bio}</p></div>
      <button class="${saveClass}" type="button" data-set="${i}" aria-pressed="false" aria-label="Save ${name} to my night">${saveLabel}</button></article>`).join("")}</div>
    <p id="empty" hidden>Save a set to add it to your night. Choose “All sets” to see the lineup.</p>
    <div class="end flex justify-between items-center"><span>Doors at 8 PM · 18+</span>${cta("tickets","Preview ticket")}</div></div>`;
}

function visit({id,name}) {
  return `<div class="inner frame"><div class="label">Night Shift · Bristol</div><h1>Visit</h1><div class="visit"><div>
    <h2>The Foundry</h2><p>Sat 16 Oct 2027 · 8 PM to 1 AM</p>
    <div class="faq">
      <details><summary>When should I arrive?</summary><p>Doors open at 8 PM. The first set starts at 8:30 and the last set ends at 1 AM. Last entry is at 10 PM.</p></details>
      <details><summary>Which entrance do I use?</summary><p>Use Gate B for the seated gallery. The stewards can point you to row E. Your ticket also gets you onto the dance floor.</p></details>
      <details><summary>Is there step-free access?</summary><p>Gate B has a level entrance. Take the lift beside the box office for the gallery and accessible restrooms.</p></details>
      <details><summary>What should I bring?</summary><p>Bring your ticket and photo ID. Night Shift is for ages 18 and up. If your phone runs out of battery, ask for a paper ticket at the box office.</p></details>
    </div>${cta("tickets","Preview ticket")}</div>
    <figure>${img(id,"poster",name+" Night Shift event poster")}
    <a class="download flex items-center justify-between" href="../assets/${id}-poster.svg" download>Save the poster ${down}</a></figure></div></div>`;
}

function tickets({id}) {
  return `<div class="inner frame"><div class="label">Night Shift · The Foundry</div><h1>Tickets</h1><div class="tickets">
    <div><h2>Gallery · £24</h2><p>Sat 16 Oct 2027 · 8 PM · 18+</p>
    <fieldset><legend>Choose a seat in row E</legend><div class="seats">${[11,12,13,14].map(n=>`<label><input type="radio" name="seat" value="${n}" ${n===12?"checked":""}><span class="h-8 px-cap">E${n}</span></label>`).join("")}</div></fieldset>
    <fieldset><legend>Ticket style</legend><div class="seats"><label><input type="radio" name="kind" value="admit" checked><span class="h-8 px-cap">Full color</span></label><label><input type="radio" name="kind" value="stub"><span class="h-8 px-cap">One ink</span></label></div></fieldset>
    <a class="cta inline-flex items-center h-9 ps-cap pe-0" id="export" download hidden>Download sample SVG${trailing(down)}</a>
    <p class="fine">Fictional event. No payment or reservation.</p></div>
    <figure><img id="sample" alt="" hidden><figcaption id="receipt" aria-live="polite"></figcaption>
      <noscript><a href="../assets/${id}-admit.svg">View the E12 sample ticket</a></noscript></figure>
  </div></div>`;
}

// Isolate the same button in three independent cascades, including in an unpacked site.
export function comparison(id, vendor, theme, site) {
  return ["Nowind", "+ theme.css", "+ site.css"].map((label,i)=>{
    const sheets = [vendor+"nowind.fonts.local.css",vendor+"nowind.min.css",theme,site].slice(0,2+i);
    const doc = `<!doctype html><html lang="en"><meta charset="utf-8">
      ${sheets.map(href=>`<link rel="stylesheet" href="${href}">`).join("")}
      <style>.save > .icon{margin-inline-start:calc(-1 * var(--border-width))}</style>
      <body class="${id} bg-page fg-neutral-12 flex items-center justify-center m-0 h-screen">
      <button type="button" class="${saveClass}${i && themes[id].shape === "999rem" ? " rounded-full" : ""}" aria-pressed="false">${saveLabel}</button>
      <script>
        const button=document.querySelector("button")
        button.onclick=()=>{
          const pressed=button.getAttribute("aria-pressed")!=="true"
          button.setAttribute("aria-pressed",pressed)
          button.firstElementChild.textContent=pressed?"✓":"+"
          button.lastElementChild.textContent=pressed?"Saved":"Save set"
        }
      </script></body></html>`;
    return `<div><span>${label}</span><iframe title="${themes[id].name} sample ${label}" srcdoc="${doc.replaceAll('"','&quot;')}"></iframe></div>`;
  }).join("");
}

function system({id,name,css,paper,ink,spot,alt,story,weight,width,voice,shape},hosted,vendor) {
  const palette = [["Paper","--bg-page",paper],["Ink","--neutral-12",ink],["Accent","--accent-1-9",spot]];
  const face = weight===400 ? "Georgia" : "Inter Tight";
  const shapeName = shape==="999rem" ? "Pill" : shape==="0" ? "Square" : shape+" radius";
  return `<article class="frame system">
    <div class="system-lead">
      <div><div class="label">${name} · Night Shift</div>
        <h1>Design system</h1><p>${story}</p>
        <a class="cta inline-flex items-center h-9 ps-cap pe-0" href="#tokens">Theme tokens${trailing(icon("M12 3v18m-7-7 7 7 7-7"))}</a>
      </div>
      ${img(id,"hero",alt,"system-art")}
    </div>
    <section><h2>Palette</h2>
      <div class="theme-colors">${palette.map(([role,token,color])=>`<button type="button" data-copy="${token}: ${color};" aria-label="Copy ${role} declaration, ${token}, ${color}">
        <span class="chip"></span><span class="swatch-name">${role} ${copy}</span>
        <code>${token}</code><code>${color}</code></button>`).join("")}</div>
    </section>
    <section><h2>Type</h2>
      <div class="type-lines">
        <div><span class="type-title">The Foundry</span><small id="heading-face">Heading · ${face} ${weight}</small></div>
        <div><p>Doors open at 8 PM. Bring your ticket and photo ID.</p><small>Body · Inter 500</small></div>
        <div><span class="label">Gate B · Row E · Seat 14</span><small id="label-face">Label · ${voice.includes("mono")?"Paper Mono":"Inter"}</small></div>
      </div>
    </section>
    <section><h2>Controls</h2>
      <div class="system-demo"><div class="seats" role="group" aria-label="Choose a sample seat">
        ${[12,13,14].map(n=>`<label><input type="radio" name="example" value="${n}" ${n===(id==="signal"?13:14)?"checked":""}><span class="h-8 px-cap">E${n}</span></label>`).join("")}
      </div><a id="try-seat" href="tickets.html?seat=${id==="signal"?13:14}&amp;kind=admit" class="cta inline-flex items-center h-9 ps-cap pe-0">Preview ticket${trailing(arrow)}</a></div>
      <p><span id="geometry">${shapeName} · ${width}px dividers.</span> ${id==="signal"?"The selected seat gets its ink from <code>--neutral-12</code>. The cut corner comes from <code>site.css</code>. ":""}Choose a seat to see it on the ticket.</p>
    </section>
    <section><h2>Save a set</h2><div><p>Try the same button with each layer of CSS. These samples leave your lineup alone.</p>
      <div class="control-comparison">${comparison(id,vendor,"theme.css","../site.css")}</div></div>
    </section>
    <section><h2>Artwork</h2>
      <div class="artworks">${[["symbol","Mark"],["mono","One ink"],["title","Lettering"],["hero","Illustration"]].map(([part,label])=>`<a href="../assets/${id}-${part}.svg" download>${img(id,part)}<span>${label} SVG ${down}</span></a>`).join("")}</div>
    </section>
    <section id="tokens">
      <div><h2>Theme tokens</h2>
        <p>Use these colors, typefaces and button corners with Nowind. Load <code>theme.css</code> after <code>nowind.min.css</code>. Load <code>nowind.fonts.local.css</code> from the template for the bundled fonts.${face==="Georgia"?" Headings use Georgia from your device or the default serif font.":""}</p>
        <p>Nowind reads the palette, heading font, border width and button settings. The three variables starting with <code>--night-</code> control labels, heading weight and dividers in <code>site.css</code>.</p>
        <div class="system-actions"><button type="button" class="cta inline-flex items-center h-9 ps-cap pe-0" id="copy-all">Copy theme CSS${trailing(copy)}</button>
        <a download href="theme.css" class="download inline-flex items-center">theme.css ${down}</a></div>
        <p class="source-note" hidden></p>
        ${hosted?`<p>For the layouts, seat controls, artwork and fonts, <a class="download" href="../${id}.zip" download>download the five-page site (ZIP) ↓</a></p>`:`<p>Edit <a class="download" href="theme.css">theme.css</a> for the theme and <a class="download" href="../site.css">site.css</a> for layouts and seat controls. Reload to see your changes.</p>`}
      </div>
      <pre tabindex="0"><code id="overrides">${css}</code></pre>
    </section>
    <output class="copy-result" role="status"></output>
  </article>`;
}

const content = { index:home, lineup, tickets, visit, "design-system":system };

export function sitePage(theme,page,art,mark) {
  const {id,name} = theme;
  const vendor = mark ? "../../../../packages/core/dist/" : "../vendor/";
  const samples = page==="tickets" ? ["admit","stub"].map(kind=>`<template id="${kind}">${art.get(id+"-"+kind+".svg")}</template>`).join("") : "";
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${navigation}
<title>${name} · Night Shift · ${pages[page]}</title>
<link rel="icon" href="../assets/${id}-symbol.svg">
<link rel="stylesheet" href="${vendor}nowind.fonts.local.css"><link rel="stylesheet" href="${vendor}nowind.min.css">
<link rel="stylesheet" data-theme-source href="theme.css"><link rel="stylesheet" href="../site.css">${mark?'<link rel="stylesheet" href="../viewer.css">':""}
<script defer src="../site.js"></script></head>
<body class="${id}" data-page="${page}">${mark?'<div class="preview-window">':""}<a class="skip" href="#content">Skip to content</a>
<div class="mast"><header class="frame flex items-center justify-between">
<a class="brand flex items-center" href="index.html" aria-label="${name} home">${img(id,"symbol")}${name}</a>
<nav class="links flex items-center" aria-label="${name}"><a href="index.html" class="home-link" ${active(page,"index")}>Home</a>
<a href="lineup.html" ${active(page,"lineup")}>Lineup</a><a href="visit.html" ${active(page,"visit")}>Visit</a><a href="design-system.html" class="system-link" ${active(page,"design-system")}>Design system</a></nav>
<a class="pass inline-flex items-center h-8 ps-0 pe-cap" href="tickets.html" ${active(page,"tickets")}>${leading(ticket)}Tickets</a>
</header></div>
<main id="content">${content[page](theme,!!mark,vendor)}</main>
<footer class="frame flex items-center justify-between"><a class="brand flex items-center" href="index.html">${img(id,"symbol")}${name}</a>
<a class="system-link" href="design-system.html" ${active(page,"design-system")}>Design system</a>
<small>Night Shift · Fictional event · 2027</small></footer>
${samples}
${mark?"</div>"+viewer(theme,page,mark):""}</body></html>`;
}

export function gallery(mark) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
${navigation}
<title>Night Shift · Eight site templates · Nowind Playground</title>
<link rel="icon" href="../../../nowind.svg">
<link rel="stylesheet" href="../../../packages/core/dist/nowind.fonts.local.css"><link rel="stylesheet" href="../../../packages/core/dist/nowind.min.css">
<link rel="stylesheet" href="gallery.css"><script defer src="gallery.js"></script></head>
<body><main>
<header><a href="../../../"><b>${mark}NOWIND</b></a><nav aria-label="Nowind"><a href="../">Playground</a><a href="../../../brand-system/#posters">Brand System</a><a href="../../../design-system/#ticket">Design System</a></nav></header>
<h1>One night. Eight posters.</h1>
<p class="lead">Eight fictional organizers put on the same show. Open a poster to visit the site. Switch to tickets to see what fits on a stub.</p>
<div class="tools"><div class="choice h-8" role="group" aria-label="Compare artwork">
<button type="button" class="h-full px-cap" aria-pressed="true" value="poster">Posters</button>
<button type="button" class="h-full px-cap" aria-pressed="false" value="admit">Tickets</button>
<button type="button" class="h-full px-cap" aria-pressed="false" value="stub">One ink</button></div>
<span>Each ZIP includes five pages, fonts, CSS and artwork.</span></div>
<div class="gridwall">${Object.values(themes).map(({id,name,alt})=>`<article>
<a class="frame" href="${id}/" aria-label="Open ${name}"><img width="600" height="840" data-key="${id}" src="assets/${id}-poster.svg" alt="${alt}"></a>
<div class="topline"><h2><a href="${id}/">${name} ↗</a></h2><a class="zip inline-flex items-center h-7 px-cap" href="${id}.zip" download aria-label="Download ${name} template">ZIP ↓</a></div>
<div class="routes"><a href="${id}/design-system.html">Design system</a><a href="${id}/design-system.html#tokens">Tokens</a></div>
</article>`).join("")}</div>
<footer>Try <a href="catnap/tickets.html?seat=14&amp;kind=stub">seat E14 in one ink</a>. Open the NOWIND menu to switch organizers. Your seat travels with the link. Saved acts stay in this tab.</footer>
</main></body></html>`;
}

// The gateway and raw docs server don't serve the Pages-only templates.
export function feature() {
  return `<section id="night-shift" class="space-y-4">
    <div class="space-y-1"><h2 class="text-lg font-semibold">Night Shift</h2>
    <p class="text-base fg-neutral-11 max-w-text">Eight organizers, one show. Open a poster to visit the site. Use the NOWIND menu to switch themes or download the template.</p></div>
    <div class="grid grid-cols-4 md:grid-cols-8 gap-3">${Object.values(themes).map(({id,name})=>`<a href="night-shift/${id}/" class="block hover:opacity-80" aria-label="Open ${name}"><img class="block w-full" width="600" height="840" src="night-shift/assets/${id}-poster.svg" alt="${name}"></a>`).join("")}</div>
    <a class="inline-flex items-center gap-1 fg-accent-1-11 hover:fg-neutral-12" href="night-shift/">Compare all eight themes →</a>
  </section>`;
}
