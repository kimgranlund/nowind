#!/usr/bin/env python3
"""Stamp the Nowind docs templates (designed with the massimo-vignelli agent). Shared parts are defined once here.
Usage: python3 apps/docs/build/templates.py [output-dir]   (default: apps/docs/docs/)"""
import html, json, os, re, subprocess, sys
from html.parser import HTMLParser

sys.path.insert(0, os.path.dirname(os.path.abspath(__file__)))
from component_docs import COMPONENTS  # noqa: E402
from pattern_docs import PATTERNS  # noqa: E402
from block_docs import BLOCKS  # noqa: E402
from widget_docs import WIDGETS  # noqa: E402

OUT = sys.argv[1] if len(sys.argv) > 1 and not sys.argv[1].startswith("--") else os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "docs")
E = html.escape

# ---------------------------------------------------------------- site map
# Every page of the site in four sections, docs and hand-written alike. Paths are relative to site/ (the URL; on disk, site_file).
GROUP_ORDER = list(dict.fromkeys(c["group"] for c in COMPONENTS))
BY_GROUP = sorted(COMPONENTS, key=lambda c: GROUP_ORDER.index(c["group"]))
SECTIONS = [
    ("Docs", [("docs/docs-home.html", "Overview"), ("docs/guide.html", "Guide"), ("docs/colour.html", "Colour"),
              ("docs/type-space.html", "Type and space"), ("docs/states.html", "States and variants"),
              ("docs/materials.html", "Materials"), ("docs/reference.html", "Reference"), ("docs/resets.html", "Resets"), ("docs/recipes.html", "Recipes"),
              ("docs/changelog.html", "Changelog"), ("docs/index.html", "Templates")]),
    ("Components", [("docs/components-index.html", "All components"), ("components.html", "Showcase")] +
                   [(f"docs/c-{c['slug']}.html", c["name"]) for c in BY_GROUP]),
    ("Patterns", [("docs/patterns-index.html", "All patterns")] +
                 [(f"docs/p-{x['slug']}.html", x["name"]) for x in PATTERNS]),
    ("Blocks", [("docs/blocks-index.html", "All blocks")] +
               [(f"docs/b-{x['slug']}.html", x["name"]) for x in BLOCKS] +
               [("docs/widgets-index.html", "All widgets")] +
               [(f"docs/w-{x['slug']}.html", x["name"]) for x in WIDGETS]),
    ("Specimen", [("specimen.html", "Tokens"), ("utilities.html", "Utilities demo")]),
    ("Classes", [("docs/classes.html", "Regular"), ("docs/roles.html", "Roles")]),
    ("Playground", [("playground/index.html", "All demos"), ("playground/agent-chat/index.html", "Agent chat"), ("playground/a2ui/index.html", "A2UI surface"), ("playground/geometry/index.html", "Geometry jig"), ("playground/studio/index.html", "Design studio")]),
]
HAND_PAGES = ["index.html", "components.html", "specimen.html", "utilities.html", "playground/index.html", "playground/agent-chat/index.html", "playground/a2ui/index.html", "playground/geometry/index.html", "playground/studio/index.html"]
def site_file(path):
    """A site path (as the URLs under /site/ name it) to its file on disk: the two /site/ mounts of apps/mounts.mjs."""
    if path.startswith("playground/"):
        return os.path.join(ROOT, "apps", "playground", path[len("playground/"):])
    return os.path.join(ROOT, "apps", "docs", path)
ORDER = [path for _, pages in SECTIONS for path, _ in pages]
LABELS = {path: label for _, pages in SECTIONS for path, label in pages}
TITLES = {"docs/colour.html": "Colour", "docs/type-space.html": "Type and space", "docs/states.html": "States and variants",
          "docs/materials.html": "Materials", "docs/recipes.html": "Recipes", "docs/resets.html": "Resets", "docs/docs-home.html": "Overview", "docs/guide.html": "Page layout", "docs/reference.html": "Page grid and shell",
          "docs/changelog.html": "Changelog", "docs/index.html": "About these templates", "docs/components-index.html": "Components",
          "components.html": "Showcase", "specimen.html": "Specimen", "utilities.html": "Utilities demo",
          "docs/classes.html": "Classes", "docs/roles.html": "Role classes"}
TITLES.update({f"docs/c-{c['slug']}.html": c["name"] for c in COMPONENTS})
TITLES.update({f"docs/p-{x['slug']}.html": x["name"] for x in PATTERNS})
TITLES["docs/patterns-index.html"] = "Patterns"
TITLES.update({f"docs/b-{x['slug']}.html": x["name"] for x in BLOCKS})
TITLES["docs/blocks-index.html"] = "Blocks"
TITLES.update({f"docs/w-{x['slug']}.html": x["name"] for x in WIDGETS})
TITLES["docs/widgets-index.html"] = "Widgets"
# Each contract's alternatives and rendered don'ts, by docs slug (tooling/checks/contracts.mjs renders them).
_EXTRAS = None

# The control ladder, one margin a step: xs (nested), sm, md (control), lg, xl. Each size has a height, a square and
# a padding class, and its corner tracks its height.
# The control ladder: each size's plain numeric classes (height, square, text padding, icon-side padding and gap) and
# its corner, with the old control classes beside them while the examples move over (they stay in the library).
_NUM = {"xs": ("6", "2.5", "0"), "md": ("8", "4", "1")}
_OLD = {"xs": ("h-nested", "size-nested", "px-nested"), "md": ("h-control", "size-control", "px-control")}
_CORNER = {"xs": {"rounded-inner", "rounded-xs"}, "md": {"rounded-sm"}}
LADDER = {z: {"h": {_OLD[z][0], f"h-{h}", f"min-h-{h}"}, "sq": {_OLD[z][1], f"size-{h}"},
              "pad": {_OLD[z][2], f"px-{p}", f"ps-{p}", f"pe-{p}", f"ps-{i}", f"pe-{i}", "ps-0", "pe-0", "p-0"},
              "gap": {f"gap-{i}"}, "r": _CORNER[z]} for z, (h, p, i) in _NUM.items()}
# sm and lg are md scaled by their height: one class sets height, padding and gap (control-sm), or the square
# (control-square-sm), and the corner is its own (rounded-control-sm).
# The examples write them in numeric classes too: h-7 px-3.5 rounded-3.5 and h-9 px-4.5 rounded-4.5, squares size-7 and size-9.
for z, (h, p) in (("sm", ("7", "3.5")), ("lg", ("9", "4.5"))):
    LADDER[z] = {"h": {f"control-{z}", f"h-{h}", f"min-h-{h}"}, "sq": {f"control-square-{z}", f"size-{h}"},
                 "pad": {"ps-0", "pe-0", "p-0", "ps-1", "pe-1", f"px-{p}", f"ps-{p}", f"pe-{p}"}, "gap": {"gap-1"}, "r": {f"rounded-control-{z}", f"rounded-{p}"}}
SIZED_CLASSES = {c for v in LADDER.values() for c in v["h"] | v["sq"]}
SQUARE_CLASSES = {c for v in LADDER.values() for c in v["sq"]}
SMALL_CLASSES = LADDER["xs"]["h"] | LADDER["xs"]["sq"]
OLD_SIZED = {c for o in _OLD.values() for c in o[:2]}
CTRL_PAD = {o[2] for o in _OLD.values()}

def contract_extras(slug):
    global _EXTRAS
    if _EXTRAS is None:
        _EXTRAS = json.loads(subprocess.run(["node", os.path.join(ROOT, "tooling", "checks", "contracts.mjs"), "--docs-extras"], capture_output=True, text=True, check=True, cwd=ROOT).stdout)
    return _EXTRAS.get(slug, {"alternatives": [], "donts": []})

# A widget's example is its three trees drawn by tooling/checks/contracts.mjs: small and medium side by side from lg (one column on a phone,
# a small one half the width below lg), large below, so no size is drawn smaller than a widget is.
def _widget_html(w):
    contract_extras(w["slug"])  # loads the extras, which carry each widget drawn at each size
    sizes = _EXTRAS["_widgets"][w["slug"]]
    return f"""<div class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-6">
  <div>{sizes["small"]}</div>
  <div class="sm:col-span-2">{sizes["medium"]}</div>
  <div class="sm:col-span-2">{sizes["large"]}</div>
</div>"""
# Every documented snippet: (entry, page prefix, its source file).
ITEMS = [(c, "c", "apps/docs/build/component_docs.py") for c in COMPONENTS] + [(x, "p", "apps/docs/build/pattern_docs.py") for x in PATTERNS] + [(x, "b", "apps/docs/build/block_docs.py") for x in BLOCKS] + [(x, "w", "apps/docs/build/widget_docs.py") for x in WIDGETS]

def rel(target, frm):
    """A link from the page at site path frm to site path target."""
    return os.path.relpath(target, os.path.dirname(frm) or ".").replace(os.sep, "/")

def section_of(path):
    return next((name for name, pages in SECTIONS if any(pp == path for pp, _ in pages)), None)

# ---------------------------------------------------------------- shared parts
HEAD = """<!doctype html>
<html lang="en" class="scroll-pt-32">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>{title} · Nowind</title>
<meta name="description" content="{description}">
<link rel="icon" href="data:,">
{head_extra}<link rel="stylesheet" href="../../packages/core/src/fonts.css">
<link rel="stylesheet" href="../../packages/core/src/theme.css">
<link rel="stylesheet" href="../../packages/core/generated/reset.css">
<link rel="stylesheet" href="../../packages/core/generated/defaults.css">
<link rel="stylesheet" href="../../packages/core/generated/nowind.css">
{packs}<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/regular/style.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/bold/style.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/fill/style.css">
</head>
<body class="bg-neutral-1 fg-neutral-12">
"""

# The head script applies a saved light or dark choice before the page paints, and opts the site into cross-document
# view transitions (a cross-fade between pages, none under reduced motion); the site's own, not the library's.
HEAD_EXTRA = '<script>try{var d=document.documentElement,m=localStorage.getItem("nowind-color-mode"),z=localStorage.getItem("nowind-root-size"),f=localStorage.getItem("nowind-fluid");if(m)d.dataset.colorMode=m;if(z)d.style.fontSize=z+"px";if(f==="off")d.style.setProperty("--fluid","0")}catch(e){}var v=document.createElement("style");v.textContent="@media (prefers-reduced-motion: no-preference){@view-transition{navigation:auto}}";document.head.append(v);</script>\n'

# The lens: a displacement map that bends a band along the rim (red = x, green = y, 50% = none; the centre is neutral),
# displaced three times for an R/G/B fringe and recombined. Box units, so it fits any element. Used by the lens class.
LENS_MAP = "data:image/svg+xml,%3Csvg xmlns='http://www.w3.org/2000/svg' viewBox='0 0 100 100' preserveAspectRatio='none'%3E%3Cdefs%3E%3ClinearGradient id='r'%3E%3Cstop offset='0' stop-color='#f00'/%3E%3Cstop offset='1' stop-color='#000'/%3E%3C/linearGradient%3E%3ClinearGradient id='g' x2='0' y2='1'%3E%3Cstop offset='0' stop-color='#0f0'/%3E%3Cstop offset='1' stop-color='#000'/%3E%3C/linearGradient%3E%3Cfilter id='b' x='-20%' y='-20%' width='140%' height='140%'%3E%3CfeGaussianBlur stdDeviation='7'/%3E%3C/filter%3E%3C/defs%3E%3Crect width='100' height='100' fill='url(#r)'/%3E%3Crect width='100' height='100' fill='url(#g)' style='mix-blend-mode:screen'/%3E%3Crect x='16' y='16' width='68' height='68' rx='8' fill='#808000' filter='url(#b)'/%3E%3C/svg%3E"
LENS_SVG = ('<svg width="0" height="0" class="absolute" aria-hidden="true" focusable="false"><filter id="nowind-lens" x="0" y="0" width="1" height="1" '
            'filterUnits="objectBoundingBox" primitiveUnits="objectBoundingBox" color-interpolation-filters="sRGB">'
            f'<feImage href="{E(LENS_MAP)}" x="0" y="0" width="1" height="1" preserveAspectRatio="none" result="map"/>'
            '<feDisplacementMap in="SourceGraphic" in2="map" scale="0.13" xChannelSelector="R" yChannelSelector="G" result="dr"/>'
            '<feDisplacementMap in="SourceGraphic" in2="map" scale="0.1365" xChannelSelector="R" yChannelSelector="G" result="dg"/>'
            '<feDisplacementMap in="SourceGraphic" in2="map" scale="0.143" xChannelSelector="R" yChannelSelector="G" result="db"/>'
            '<feColorMatrix in="dr" values="1 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cr"/>'
            '<feColorMatrix in="dg" values="0 0 0 0 0 0 1 0 0 0 0 0 0 0 0 0 0 0 1 0" result="cg"/>'
            '<feColorMatrix in="db" values="0 0 0 0 0 0 0 0 0 0 0 0 1 0 0 0 0 0 1 0" result="cb"/>'
            '<feBlend in="cr" in2="cg" mode="screen" result="rg"/><feBlend in="rg" in2="cb" mode="screen" result="rgb"/>'
            '<feGaussianBlur in="rgb" stdDeviation="0.004"/></filter></svg>\n')

CUR_SEC = ' aria-current="true"'
CUR_PAGE = ' aria-current="page"'
TAB_OFF = ' tabindex="-1"'

def site_map(path):
    """The full-screen dialog behind the bar's text trigger: the sections stay (a strip on a phone, a rail from sm) while
    one section's pages change beside them, in groups. It opens on this page's section, on this page. Its text is the
    page's own tier, so nothing in it is smaller than the body. shared/site.js shows one section's panel at a time."""
    cur = section_of(path) or SECTIONS[0][0]
    # Every line, a section, a heading or a page, is one row of one height, so the rail, the headings and the columns
    # share their baselines. The row's bottom border is the line hover and the chosen section draw.
    row = "inline-flex items-center w-fit py-1 border-b-2 border-transparent text-base"
    def link(page):
        pp, label = page
        on = pp == path
        return (f'<li class="flex"><a href="{rel(pp, path)}"{CUR_PAGE + " autofocus" if on else ""} class="{row} no-underline '
                f'{"fg-accent-1-11 border-accent-1-7 font-semibold" if on else "fg-neutral-11 hover:fg-accent-1-11 hover:border-accent-1-7 transition-colors"}">{label}</a></li>'.replace("border-transparent" if on else "\0", ""))
    def ul(pages): return f'<ul role="list" class="flex flex-col list-none p-0">{"".join(link(x) for x in pages)}</ul>'
    def groups(name, pages):
        if name == "Components":
            lead = [x for x in pages if not x[0].startswith("docs/c-")]
            return [("Overview", lead)] + [(g, [(f"docs/c-{c['slug']}.html", c["name"]) for c in BY_GROUP if c["group"] == g]) for g in GROUP_ORDER]
        if name == "Blocks":
            widget = lambda x: x[0].startswith("docs/w-")
            return [("Page sections", [x for x in pages if not widget(x)]), ("Widgets", [x for x in pages if widget(x)])]
        return [("", pages)]
    tabs = "".join(
        f'<button type="button" role="tab" id="site-map-tab-{n.lower()}" aria-controls="site-map-{n.lower()}" aria-selected="{"true" if n == cur else "false"}"{"" if n == cur else TAB_OFF} '
        f'class="{row} justify-start shrink-0 min-h-0 px-0 rounded-none border-x-0 border-t-0 selected:border-accent-1-7 bg-transparent fg-neutral-11 hover:fg-accent-1-11 hover:border-accent-1-7 selected:fg-neutral-12 font-semibold cursor-pointer transition-colors">{n}</button>'
        for n, _ in SECTIONS)
    gap = '<span class="block py-1 border-b-2 border-transparent text-base select-none" aria-hidden="true">&nbsp;</span>'
    def panel(n, pages):
        gs = groups(n, pages)
        stacks = []
        if len(gs) == 1:  # one list, read down its columns
            size = max(6, -(-len(pages) // 3))
            stacks = [ul(pages[i:i + size]) for i in range(0, len(pages), size)]
        else:  # up to three stacks of groups, in order, balanced by rows, one row between groups
            total, cols, at, run = sum(len(x) + 2 for _, x in gs), [[], [], []], 0, 0
            for g in gs:
                size = len(g[1]) + 2
                if run + size / 2 > total * (at + 1) / 3 and at < 2: at += 1
                cols[at].append(f'<div class="flex flex-col min-w-0"><h3 class="{row} font-semibold">{g[0]}</h3>{ul(g[1])}</div>')
                run += size
            stacks = [gap.join(x) for x in cols if x]
        body = "".join(f'<div class="flex flex-col min-w-0">{x}</div>' for x in stacks)
        return f'<div role="tabpanel" id="site-map-{n.lower()}" aria-labelledby="site-map-tab-{n.lower()}" class="grid grid-cols-1 @md:grid-cols-3 gap-x-3">{body}</div>'
    return f"""<dialog id="site-map" aria-labelledby="site-map-title" class="w-full h-dvh max-w-none max-h-none m-0 p-0 border-0 rounded-none bg-neutral-1 fg-neutral-12 overflow-hidden">
<div class="flex flex-col h-full">
  <div class="flex items-center justify-between gap-4 px-6 py-2 border-b-2 border-neutral-8">
    <div class="tier-content"><h2 id="site-map-title" class="text-base font-semibold">Site map</h2></div>
    <button type="button" commandfor="site-map" command="close" class="inline-flex items-center justify-center size-8 p-0 shrink-0 rounded-sm border border-neutral-7 state bg-transparent fg-neutral-12 hover:fg-accent-1-11 hover:border-accent-1-7 cursor-pointer transition-colors" aria-label="Close site map"><i class="icon ph ph-x size-8 p-1.5 -m-px"></i></button>
  </div>
  <div class="flex flex-col sm:grid sm:grid-cols-12 sm:gap-x-3 grow min-h-0 px-6">
    <div class="sm:col-span-3 min-w-0 shrink-0 overflow-x-auto scrollbar-none pt-6"><div class="tier-content flex sm:flex-col items-start gap-6 sm:gap-0" role="tablist" aria-label="Sections">{tabs}</div></div>
    <div class="sm:col-span-9 grow min-w-0 min-h-0 overflow-y-auto overscroll-contain pt-6 pb-8" data-site-map-pages><div class="tier-content @container">{"".join(panel(n, pages) for n, pages in SECTIONS)}</div></div>
  </div>
</div>
</dialog>
"""

def top(path):
    """The band (wordmark, sections, GitHub) and the bar under it: where you are with the site map, search, previous and next."""
    cur = section_of(path)
    band_on = "inline-flex items-center py-4 border-b-2 border-accent-1-7 no-underline fg-neutral-1 text-base font-medium"
    band_off = "inline-flex items-center py-4 border-b-2 border-transparent no-underline fg-neutral-6 hover:fg-neutral-1 hover:border-accent-1-7 text-base font-medium transition-colors"
    secs = "".join(
        f'<a href="{rel(pages[0][0], path)}"{CUR_SEC if name == cur else ""} class="{band_on if name == cur else band_off}">{name}</a>'
        for name, pages in SECTIONS)
    where = (f'<span class="hidden sm:inline fg-neutral-11">{cur}</span><span class="hidden sm:inline fg-neutral-8">/</span><span class="truncate">{LABELS[path]}</span>'
             if cur else '<span>Site map</span>')
    step = ""
    if cur:
        i = ORDER.index(path)
        arrow = "inline-flex items-center justify-center size-8 p-0 rounded-sm state border border-transparent bg-neutral-4 no-underline fg-neutral-12 hover:fg-accent-1-11 transition-colors"
        prev_a = (f'<a href="{rel(ORDER[i - 1], path)}" class="{arrow}" aria-label="Previous: {TITLES.get(ORDER[i - 1], LABELS[ORDER[i - 1]])}"><i class="icon ph ph-arrow-left"></i></a>'
                  if i > 0 else "")
        next_a = (f'<a href="{rel(ORDER[i + 1], path)}" class="{arrow}" aria-label="Next: {TITLES.get(ORDER[i + 1], LABELS[ORDER[i + 1]])}"><i class="icon ph ph-arrow-right"></i></a>'
                  if i < len(ORDER) - 1 else "")
        step = f'<span class="hidden sm:flex items-center gap-1">{prev_a}{next_a}</span>'
    return f"""<div class="sticky top-0 z-30">
<header class="light bg-neutral-12 fg-neutral-1">
  <div class="flex items-stretch gap-8 px-6">
    <a href="{rel("index.html", path)}" class="inline-flex items-center gap-0.5 py-4 no-underline fg-neutral-1 hover:fg-neutral-6 transition-colors"><i class="icon ph-bold ph-wind"></i><span class="text-base font-semibold">Nowind</span><span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-6">__VERSION__</span></a>
    <nav aria-label="Sections" class="hidden lg:flex items-stretch gap-8">{secs}</nav>
    <span class="flex items-center gap-2 ms-auto"><button type="button" popovertarget="site-settings" class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs border border-transparent bg-transparent fg-neutral-6 hover:fg-neutral-1 cursor-pointer transition-colors" aria-label="Display settings"><i class="icon ph ph-sliders-horizontal size-6 p-1 -m-px"></i></button>
    <a href="https://github.com/kimgranlund/nowind" class="inline-flex items-center justify-center size-6 p-0 shrink-0 rounded-xs border border-transparent no-underline fg-neutral-6 hover:fg-neutral-1 transition-colors" aria-label="Nowind on GitHub"><i class="icon ph ph-github-logo size-6 p-1 -m-px"></i></a></span>
  </div>
</header>
<div id="site-settings" popover class="anchor-bottom-end scope text-chrome w-max p-6 rounded-md bg-neutral-1 fg-neutral-12 border border-neutral-2 shadow-lg">
  <div class="flex flex-col gap-4">
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Theme</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Theme"><button type="button" data-setting="theme" data-value="light" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><i class="icon ph ph-sun"></i><span>Light</span></button><button type="button" data-setting="theme" data-value="dark" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><i class="icon ph ph-moon"></i><span>Dark</span></button><button type="button" data-setting="theme" data-value="system" aria-pressed="false" class="grow inline-flex items-center justify-center h-full ps-1 pe-3.5 gap-0.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><i class="icon ph ph-desktop"></i><span>System</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Base size</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Base size"><button type="button" data-setting="size" data-value="12" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>12</span></button><button type="button" data-setting="size" data-value="14" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>14</span></button><button type="button" data-setting="size" data-value="16" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>16</span></button><button type="button" data-setting="size" data-value="18" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>18</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Fluid scale</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Fluid scale"><button type="button" data-setting="fluid" data-value="on" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>On</span></button><button type="button" data-setting="fluid" data-value="off" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>Off</span></button></div>
  </div>
  <div class="flex flex-col gap-1">
    <span class="fg-neutral-11">Tier</span>
    <div class="flex h-8 rounded-sm border-2 border-transparent bg-neutral-3" role="group" aria-label="Tier"><button type="button" data-setting="tier" data-value="product" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>Product</span></button><button type="button" data-setting="tier" data-value="content" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>Content</span></button><button type="button" data-setting="tier" data-value="brand" aria-pressed="false" class="grow inline-flex items-center justify-center h-full px-3.5 rounded-inner border-0 state bg-transparent hover:fg-accent-1-11 pressed:bg-accent-1-9 fg-neutral-11 pressed:fg-accent-1-contrast font-medium cursor-pointer"><span>Brand</span></button></div>
  </div>
  </div>
</div>
<div class="flex items-center gap-3 px-6 py-2 border-b-2 border-neutral-8 bg-neutral-1">
  <button type="button" commandfor="site-map" command="show-modal" aria-haspopup="dialog" class="inline-flex items-center gap-0.5 min-w-0 h-8 px-0 rounded-xs border-0 bg-transparent fg-neutral-11 hover:fg-accent-1-11 text-base font-medium cursor-pointer transition-colors">{where}<span class="sr-only">, site map</span><i class="icon caret p-0.5" aria-hidden="true"></i></button>
  <button type="button" data-search-open aria-label="Search" class="inline-flex sm:hidden items-center justify-center ms-auto size-8 p-0 rounded-sm state border border-transparent bg-neutral-a2 fg-neutral-11 hover:fg-accent-1-11 cursor-pointer transition-colors"><i class="icon ph ph-magnifying-glass"></i></button>
  <button type="button" data-search-open class="hidden sm:inline-flex items-center gap-1 grow min-w-0 h-8 ps-0 pe-4 rounded-sm border border-transparent hover:border-accent-1-7 bg-neutral-a2 fg-neutral-8 text-base font-medium cursor-text transition-colors"><i class="icon ph ph-magnifying-glass size-8 p-1.5 -ms-px -me-1"></i><span class="grow truncate text-start">Search pages, components and classes</span><kbd class="text-base font-medium">⌘+K</kbd></button>
  {step}
</div>
</div>
{site_map(path)}"""

def bottom(path):
    """The footer and the search script, for the page at site path."""
    return f"""<footer class="flex flex-col md:flex-row md:items-center justify-between gap-1 px-6 py-6 border-t-2 border-neutral-8 text-sm fg-neutral-11">
  <span>Nowind __VERSION__. Every page here is built from Nowind utility classes only.</span>
  <span class="flex flex-wrap gap-3">
    <a href="{rel("docs/changelog.html", path)}" class="no-underline fg-neutral-11 hover:fg-accent-1-11 transition-colors">Changelog</a>
    <a href="{rel("docs/index.html", path)}" class="no-underline fg-neutral-11 hover:fg-accent-1-11 transition-colors">About these templates</a>
    <a href="https://github.com/kimgranlund/nowind" class="no-underline fg-neutral-11 hover:fg-accent-1-11 transition-colors">GitHub</a>
  </span>
</footer>
{LENS_SVG}<script src="{rel("shared/site.js", path)}" defer></script>
"""

def prev_next(path):
    i = ORDER.index(path)
    prev = ORDER[i - 1] if i > 0 else None
    nxt = ORDER[i + 1] if i < len(ORDER) - 1 else None
    cells = []
    if prev:
        cells.append(f"""          <a href="{rel(prev, path)}" class="flex flex-col gap-1 min-w-0 p-6 rounded-md border border-neutral-4 hover:border-accent-1-7 no-underline transition-colors">
            <span class="inline-flex items-center gap-0.5 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11"><i class="icon ph-bold ph-arrow-left p-0.5"></i><span>Previous</span></span>
            <span class="text-base font-semibold fg-accent-1-11 break-words max-w-full">{TITLES.get(prev, LABELS[prev])}</span>
          </a>""")
    else:
        cells.append('          <span></span>')
    if nxt:
        cells.append(f"""          <a href="{rel(nxt, path)}" class="flex flex-col items-end gap-1 min-w-0 p-6 rounded-md border border-neutral-4 hover:border-accent-1-7 no-underline text-end transition-colors">
            <span class="inline-flex items-center gap-0.5 text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11"><span>Next</span><i class="icon ph-bold ph-arrow-right p-0.5"></i></span>
            <span class="text-base font-semibold fg-accent-1-11 break-words max-w-full">{TITLES.get(nxt, LABELS[nxt])}</span>
          </a>""")
    return '<nav aria-label="Previous and next page" class="col-span-12 grid grid-cols-1 sm:grid-cols-2 gap-3 py-8 border-t border-neutral-8">\n' + "\n".join(cells) + "\n        </nav>\n"

CALLOUT = {
    "note": ("info", "ph-info", "Note"),
    "tip": ("success", "ph-check-circle", "Tip"),
    "warning": ("warning", "ph-warning", "Warning"),
}

def callout(kind, body_html):
    pal, icon, label = CALLOUT[kind]
    return f"""<aside role="note" class="flex gap-1 px-2 md:px-4 py-3 border-s-4 border-{pal}-7 bg-{pal}-3">
            <i class="icon ph {icon} fg-{pal}-11"></i>
            <div class="flex flex-col gap-1 min-w-0">
              <span class="text-sm font-medium fg-{pal}-12">{label}</span>
              <p class="text-base max-w-text break-words">{body_html}</p>
            </div>
          </aside>"""

def code(filename, lang, src):
    return f"""<figure class="flex flex-col min-w-0 rounded-md border border-neutral-4 bg-neutral-2 overflow-hidden">
            <figcaption class="flex items-center justify-between gap-3 px-5 py-3 border-b border-neutral-4">
              <span class="text-sm font-mono tabular-nums fg-neutral-11 truncate">{E(filename)}</span><span class="text-sm font-mono tabular-nums uppercase tracking-widest fg-neutral-8">{lang}</span>
            </figcaption>
            <pre class="px-5 py-3 overflow-x-auto whitespace-pre text-sm font-mono tabular-nums"><code>{E(src.strip(chr(10)))}</code></pre>
          </figure>"""

def table(headers, rows, align=None):
    align = [{"left": "start", "right": "end"}.get(x, x) for x in (align or ["left"] * len(headers))]
    # Cells pad px-4 between columns and the table's outer sides one step below a card (ps-5, pe-5), as Table does.
    last_col = len(headers) - 1
    pad = lambda k: "px-5" if last_col == 0 else "ps-5 pe-4" if k == 0 else "ps-4 pe-5" if k == last_col else "px-4"
    ths = "".join(f'<th scope="col" class="text-{a} {pad(k)} py-3 border-b border-neutral-4 text-sm font-semibold fg-neutral-8">{h}</th>' for k, (h, a) in enumerate(zip(headers, align)))
    trs = []
    for n, r in enumerate(rows):
        last = n == len(rows) - 1
        b = "" if last else " border-b border-neutral-4"
        # A class name in the first column breaks only after a hyphen, colon, slash or dot, never mid-word; code in the
        # other columns may break anywhere, so a wide table still fits a phone.
        joint = lambda c: re.sub(r"<code>(.*?)</code>", lambda m: '<code class="whitespace-normal">' + re.sub(r"([-:/.])(?=[^<>]*?(?:<|$))", r"\1<wbr>", m.group(1)) + "</code>", c)
        r = [joint(c) if k == 0 else c.replace("<code>", '<code class="whitespace-normal break-all">') for k, c in enumerate(r)]
        tds = "".join(f'<td class="text-{a} align-top {pad(k)} py-3 break-words{b}">{c}</td>' for k, (c, a) in enumerate(zip(r, align)))
        trs.append(f"                <tr>{tds}</tr>")
    return f"""<div class="rounded-md border border-neutral-4 overflow-x-auto">
            <table class="w-full text-base">
              <thead><tr>{ths}</tr></thead>
              <tbody>
{chr(10).join(trs)}
              </tbody>
            </table>
          </div>"""

def page_head(kicker, title, intro, meta=None):
    m = f'\n            <span class="text-sm fg-neutral-11">{meta}</span>' if meta else ""
    return f"""<header class="col-span-12 flex flex-col gap-1 pt-8 pb-12">
            <span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">{kicker}</span>
            <h1 class="text-4xl font-extrabold font-display tracking-tight text-balance">{title}</h1>
            <p class="text-base fg-neutral-11 max-w-text">{intro}</p>{m}
          </header>"""

def block(sid, label, *parts, attrs=""):
    """One block of a page: its label in the first three of twelve columns, its content in the other nine."""
    inner = "\n          ".join(parts)
    ident = f' id="{sid}"' if sid else ""
    return f"""<section{ident}{attrs} class="col-span-12 grid grid-cols-12 gap-x-3 gap-y-2 pt-4 pb-12 border-t border-neutral-8">
          <div class="col-span-12 md:col-span-3 flex flex-col gap-1">{label}</div>
          <div class="col-span-12 md:col-span-9 min-w-0 flex flex-col gap-4">
          {inner}
          </div>
        </section>"""

def section(sid, title, *parts):
    return block(sid, f'<h2 class="text-xl font-bold font-display tracking-tight text-balance">{title}</h2>', *parts)

def subhead(t):
    return f'<h3 class="text-base font-semibold">{t}</h3>'

def p(t):
    return f'<p class="text-base max-w-text break-words">{t}</p>'

def ul(items):
    lis = "\n".join(f'            <li>{i}</li>' for i in items)
    return f'<ul class="flex flex-col gap-1 ps-6 list-disc text-base max-w-text">\n{lis}\n          </ul>'

def doc_page(current, title, article_html, toc_items=None, wide=False, sidebar_on=True, head_extra="", packs=""):
    """packs: links to opt-in pack stylesheets, written after the core, as a page that uses them must."""
    """Every generated page: band and section row, the twelve-column grid of blocks, previous and next, footer."""
    path = "docs/" + current
    first = re.search(r"<p\b[^>]*>(.*?)</p>", article_html, re.S)
    desc = html.unescape(re.sub(r"<[^>]+>", "", first.group(1))).strip() if first else ""
    desc = re.sub(r"\s+", " ", desc) or f"{html.unescape(title)}: part of Nowind, a plain-CSS design system."
    if len(desc) > 160: desc = desc[:157].rsplit(" ", 1)[0] + "…"
    return (HEAD.format(title=E(title), description=E(desc), head_extra=HEAD_EXTRA + head_extra, packs=packs) + top(path) +
f"""<div class="px-6">
<main id="content" class="tier-product">
  <div class="grid grid-cols-12 gap-x-3">
        {article_html}
        {prev_next(path)}  </div>
</main>
</div>
{bottom(path)}</body>
</html>
""")

# ================================================================ pages

def guide():
    toc_items = []
    art = "\n        ".join([
        page_head("Guide", "Page layout",
                  "Build a documentation page from Nowind's space scale, its 12-column grid and four type sizes, in raw utilities only. Every part on this page is the template you can copy.",
                  "Applies to Nowind __VERSION__"),
        section("frame", "The frame",
            p("Every page on the site has the same three parts, after Vignelli's Unigrid: an inverse band with the four sections, a bar under a heavy rule with where you are, search and the next page, and the page itself, a stack of blocks. The band and the bar stick to the top together; the page scrolls under them."),
            code("frame.html", "HTML", """
<html class="scroll-pt-32">
<div class="sticky top-0 z-30">
<header class="light bg-neutral-12 fg-neutral-1">
  <div class="flex items-stretch gap-8 px-6">…wordmark, sections, search, each py-4…</div>
</header>
<div class="flex items-center gap-3 px-6 py-2 border-b-2 border-neutral-8 bg-neutral-1">…site map button, search, previous and next…</div>
</div>
<div class="px-6">
<main class="tier-product">
  <div class="grid grid-cols-12 gap-x-3">…page head, blocks…</div>
</main>
</div>"""),
            p("The band is as tall as its links: each is padded <code>py-4</code> around its text, so the band follows the base size and grows with the type from a phone to a wide screen. <code>scroll-pt-32</code> on <code>html</code> keeps a linked block clear of the band and the bar."),
            callout("note", "Keep one scroller: the page. Don't make <code>main</code> a scroll box; browsers paint very tall nested scrollers badly, and in-page links, find and the back button work against the window."),
        ),
        section("grid", "The block",
            p("Every block hangs from a label column: its label in the first three of twelve columns, its content in the other nine. A component's example, a palette and a release in the changelog all have this one shape. Below 768px the label sits above the content."),
            code("block.html", "HTML", """
<section class="col-span-12 grid grid-cols-12 gap-x-3 gap-y-2 pt-4 pb-12 border-t border-neutral-8">
  <div class="col-span-12 md:col-span-3"><h2 class="text-xl font-bold font-display tracking-tight">Example</h2></div>
  <div class="col-span-12 md:col-span-9 min-w-0 flex flex-col gap-4">…</div>
</section>"""),
            table(["Width", "Sections", "Label"], [
                ["Under 768px", "In the site map", "Above the content"],
                ["768px (<code>md:</code>) and up", "In the band", "Columns 1–3, content 4–12"],
            ]),
        ),
        section("measure", "The reading column",
            p("Prose stops at <code>max-w-text</code>, 68 characters of its own font. The main region is <code>tier-product</code>, so the body text is the base size you choose; the display settings switch it to <code>tier-content</code> or <code>tier-brand</code>, and its spacing and measure grow with the tier's larger base size."),
            callout("tip", "Put the tier on <code>main</code> only. The band and the section row stay in the product tier, so they look the same on every page."),
        ),
        section("type", "Four type sizes",
            p("A docs page needs four sizes and no more. Contrast between them is the hierarchy, so they sit far apart: a display size for the page title, a heading size for sections, the base size for reading and controls, and a small size for labels and code."),
            table(["Size", "Classes", "Used for"], [
                ["Display", "<code>text-4xl font-extrabold font-display tracking-tight</code>", "The page title, once per page"],
                ["Heading", "<code>text-xl font-bold font-display tracking-tight</code>", "Section headings, each under a rule"],
                ["Base", "<code>text-base</code>, with <code>font-medium</code> or <code>font-semibold</code>", "Prose, subheadings, navigation and buttons"],
                ["Small", "<code>text-sm</code>; kickers <code>text-xs font-mono font-medium uppercase tracking-widest</code>; code <code>text-sm font-mono</code>", "Metadata, table heads, kickers and code"],
            ]),
            p("Weight, not size, separates a subheading from prose: <code>text-base font-semibold</code>."),
        ),
        section("parts", "Callouts, code and tables",
            p("A callout is a coloured rule on the left, a word and a sentence. The colour codes the kind and the word says it, so the meaning never depends on colour alone."),
            callout("warning", "A callout interrupts the reader. Use at most one per section."),
            p("A code block is a figure: the file name and language in a caption, the code in a <code>pre</code> that scrolls sideways rather than wrapping. Tables wrap their cells instead of scrolling, so the code block is the only thing on the page that scrolls sideways."),
            code("callout.html", "HTML", """
<aside role="note" class="flex gap-1 p-6 border-s-4 border-info-7 bg-info-3">
  <i class="icon ph ph-info fg-info-11"></i>
  <div class="flex flex-col gap-1">
    <span class="text-sm font-medium fg-info-12">Note</span>
    <p class="text-base">One sentence the reader must not miss.</p>
  </div>
</aside>"""),
        ),
        section("menu", "Search",
            p("Press ⌘K or Ctrl+K, or <code>/</code>, on any page to search every page, block heading, component and class. The index, <code>search.json</code>, is written with the pages, so it never falls behind."),
            callout("note", "The search script is the only script every page loads. Without it the band, the section row and every link still work."),
        ),
    ])
    return doc_page("guide.html", "Page layout", art, toc_items)


def radius_section():
    gm = json.load(open(os.path.join(ROOT, "packages/core/src", "theme", "theme.geometry.manifest.json")))
    def find(o):
        if isinstance(o, dict):
            for v in o.values():
                if isinstance(v, list) and any(isinstance(x, dict) and x.get("token") == "--radius-md" for x in v):
                    return v
                r = find(v)
                if r is not None:
                    return r
    rows = [[f"<code>rounded-{x['token'][9:]}</code>", E(x["formula"]), E(x["use"])] for x in find(gm) if x.get("token", "").startswith("--radius-") and len(x["token"]) <= 11]
    return section("radius", "Radius and nesting", p(E(gm["nesting"])), table(["Class", "Value", "Use"], rows),
                   code("nest.html", "HTML", '<div popover class="rounded-md p-inset border border-neutral-2 …">\n  <a class="rounded-sm …">Rename</a>   <!-- concentric: md − inset − border = sm -->\n</div>\n<div class="rounded-lg p-4 border border-neutral-2">\n  <div class="rounded-inner …">…</div>   <!-- any other padding -->\n</div>'))


def lengths_section():
    gc = _m("packages/core/src/theme/theme.geometry.manifest.json")["geometryContract"]
    rows = [[E(k["kind"]), E(k["identify"]), f'<code>{E(k["height"])}</code>', f'<code>{E(k["padding"])}</code>', E(k["gap"]), f'<code>{E(k["corner"])}</code>'] for k in gc["kinds"]]
    return section("lengths", "Where each length goes",
        p(E(gc["description"].split(" A lint")[0]) + " The examples lint enforces it, and <code>?audit=geometry</code> on any page measures the rules below."),
        table(["Part", "Identified by", "Height", "Padding", "Gap", "Corner"], rows),
        p(" ".join(E(r) for r in gc["rules"])))


def reference():
    toc_items = [("grid", "Page grid"), ("shell", "Shell lengths"), ("levels", "Container levels"),
                 ("tiers", "Tiers"), ("radius", "Radius and nesting"), ("lengths", "Where each length goes"), ("breakpoints", "Breakpoints")]
    art = "\n        ".join([
        page_head("Reference", "Page grid and shell",
                  "The classes that place a page: the column gutter and edge padding, the shell's sidebar, header and reading measure, the container levels and the tiers. Each length is derived from the base size <code class=\"whitespace-nowrap\">--F</code>.",
                  "Nowind __VERSION__ · from packages/core/generated/classes.md"),
        section("grid", "Page grid",
            p("Grid columns are <code>grid-cols-1</code> to <code>grid-cols-12</code> with <code>col-span-*</code>. These classes set the space between and around them."),
            table(["Class", "Declaration", "Derived from"], [
                ["<code>gap-grid</code>", "<code>gap: var(--grid-gutter)</code>", "2 × margin"],
                ["<code>gap-x-grid</code>", "<code>column-gap: var(--grid-gutter)</code>", "2 × margin"],
                ["<code>p-grid-inset</code>", "<code>padding: var(--grid-inset)</code>", "Half a gutter"],
                ["<code>px-grid</code>", "<code>padding-inline: var(--grid-margin-regular)</code>", "One slot"],
                ["<code>px-grid-compact</code>", "<code>padding-inline: var(--grid-margin-compact)</code>", "The larger of a gutter and half a slot"],
            ]),
            code("grid.html", "HTML", """
<div class="grid grid-cols-4 md:grid-cols-12 gap-3 px-6">
  <div class="col-span-4 md:col-span-8">Content</div>
  <div class="col-span-4 md:col-span-4">Aside</div>
</div>"""),
        ),
        section("spacing", "Spacing by job",
            p("Every length on the page is a space step, so it follows the base size and the tier. Pick the step by what the box is."),
            table(["Classes", "Use", "At 16px"], [
                ["<code>p-6</code>", "Card, panel or sidebar", "24px"],
                ["<code>p-8</code>", "Dialog or page content area", "32px"],
                ["<code>gap-1</code>", "Label to control, control to help", "4px"],
                ["<code>gap-3</code>", "Controls side by side; the grid's gutter", "12px"],
                ["<code>gap-4</code>", "Field to field", "16px"],
                ["<code>gap-6</code>", "Before a new section", "24px"],
                ["<code>w-1/4</code>", "An app shell's sidebar", "a quarter"],
                ["<code>max-w-text</code>", "A reading column, a command palette", "68ch"],
            ], ["left", "left", "right"]),
            callout("note", "The role classes (<code>p-surface</code>, <code>gap-field</code>, <code>w-sidebar</code> and the rest) still ship for authors who want a length that names its job; the <a href=\"roles.html\">role class list</a> has them. This site uses the steps."),
        ),
        section("tiers", "Tiers",
            p("A tier changes the rhythm of a whole region. Every length inside it recomputes."),
            table(["Class", "Base size", "Page and section spacing"], [
                ["<code>tier-product</code>", "Unchanged", "× 1"],
                ["<code>tier-content</code>", "+ 2px", "× 1.5"],
                ["<code>tier-brand</code>", "+ 4px", "× 2"],
            ]),
            code("tier.html", "HTML", """
<article class="tier-content flex flex-col gap-6 py-8 max-w-text">…</article>"""),
        ),
        radius_section(),
        lengths_section(),
        section("breakpoints", "Breakpoints",
            table(["Prefix", "Min width", "In these templates"], [
                ["<code>sm:</code>", "640px", "Previous and next appear; the search field shows ⌘K"],
                ["<code>md:</code>", "768px", "Sections appear in the band; block labels take three columns"],
                ["<code>lg:</code>", "1024px", "Not used"],
                ["<code>xl:</code>", "1280px", "Not used"],
                ["<code>2xl:</code>", "1536px", "Not used"],
            ], ["left", "right", "left"]),
        ),
    ])
    return doc_page("reference.html", "Page grid and shell", art, toc_items)


# ---------------------------------------------------------------- releases, read from CHANGELOG.md
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")
for _w in WIDGETS:
    _w["html"] = _widget_html(_w)


def inline_md(text):
    """Escape, then turn `code` into <code> and **bold** into <strong>."""
    text = E(text, quote=False)
    text = re.sub(r"`([^`]+)`", r"<code>\1</code>", text)
    return re.sub(r"\*\*([^*]+)\*\*", r"<strong>\1</strong>", text)


def read_releases():
    """[(version, date, latest, intro, [(group or None, [(name or None, html)])])], newest first, Unreleased skipped."""
    releases, cur = [], None
    for line in open(os.path.join(ROOT, "CHANGELOG.md"), encoding="utf-8").read().splitlines():
        m = re.match(r"^## (\d+\.\d+\.\d+) \((\d{4}-\d{2}-\d{2})\)", line)
        if m:
            cur = [m.group(1), m.group(2), False, [], [[None, []]]]
            releases.append(cur)
            continue
        if line.startswith("## "):
            cur = None
            continue
        if cur is None or not line.strip():
            continue
        if line.startswith("### "):
            cur[4].append([line[4:].strip(), []])
        elif line.startswith("- "):
            item = line[2:].strip()
            m = re.match(r"^\*\*([^*]+?):?\*\*:?\s*(.*)$", item)
            name, text = (m.group(1), m.group(2)) if m else (None, item)
            if name and text[:1].islower():
                text = text[0].upper() + text[1:]
            cur[4][-1][1].append((name, inline_md(text)))
        else:
            cur[3].append(inline_md(line.strip()))
    for r in releases:
        r[4] = [g for g in r[4] if g[1]]
    if releases:
        releases[0][2] = True
    return [tuple(r) for r in releases]


RELEASES = read_releases()
VERSION = RELEASES[0][0] if RELEASES else "0.0.0"

def changelog():
    toc_items = [("v" + v.replace(".", "-"), v) for v, *_ in RELEASES]
    blocks = [page_head("Changelog", "Release notes",
                        "What changed in each release of Nowind, newest first. Pin a release in the CDN link and your site changes only when you change the version.")]
    blocks.append(section("pin", "Pin a release", code("index.html", "HTML", """
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.fonts.css">
<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">""")))
    for v, date, latest, intro, groups in RELEASES:
        badge = '\n <span class="inline-flex items-center w-fit h-6 px-2 rounded-full border border-transparent bg-accent-1-9 fg-accent-1-contrast text-sm font-semibold"><span>Latest</span></span>' if latest else ""
        body = [p(t) for t in intro]
        for g, entries in groups:
            if g:
                body.append(subhead(g))
            lis = []
            for name, text in entries:
                if name:
                    lis.append(f"""                <li class="flex flex-col gap-1 max-w-text"><span class="text-sm font-semibold fg-neutral-11">{name}</span><p class="text-base break-words">{text}</p></li>""")
                else:
                    lis.append(f"""                <li class="max-w-text"><p class="text-base break-words">{text}</p></li>""")
            body.append('<ul role="list" class="flex flex-col gap-4">\n' + "\n".join(lis) + "\n              </ul>")
        label = f"""<h2 class="text-base font-semibold">{v}</h2>
              <time datetime="{date}" class="text-sm fg-neutral-11">{date}</time>{badge}"""
        blocks.append(block("v" + v.replace(".", "-"), label, *body))
    art = "\n        ".join(blocks)
    return doc_page("changelog.html", "Changelog", art)


def docs_home():
    entries = [
        ("guide.html", "ph-book-open", "Guide", "How a docs page is laid out: the band, the grid, the label column and four type sizes."),
        ("reference.html", "ph-grid-four", "Reference", "Every grid, shell, level and tier class with its declaration and where it comes from."),
        ("classes.html", "ph-list-bullets", "Classes", "Every class and what it declares, regular and role, with a filter."),
        ("components-index.html", "ph-squares-four", "Components", "Buttons, forms, tables and dialogs built only from utility classes."),
        ("patterns-index.html", "ph-stack", "Patterns", "Tasks put together from the components: sign in, settings, filtering, confirming."),
        ("blocks-index.html", "ph-layout", "Blocks", "Whole sections of a page: heroes, headers, footers, app shells and dashboards."),
    ]
    cards = "\n".join(f"""            <a href="{h}" class="flex flex-col gap-1 min-w-0 p-6 rounded-md border border-neutral-4 hover:border-accent-1-7 hover:bg-accent-1-4 no-underline fg-neutral-12 transition-colors">
              <i class="icon ph {i} fg-accent-1-11"></i>
              <span class="text-base font-semibold">{t}</span>
              <span class="text-base fg-neutral-11">{d}</span>
            </a>""" for h, i, t, d in entries)
    counts = json.load(open(os.path.join(ROOT, "packages/core/generated/nowind.manifest.json")))["counts"]
    roles = json.load(open(os.path.join(ROOT, "packages/core/src", "theme", "theme.type-roles.manifest.json")))["roles"]
    palettes = json.load(open(os.path.join(ROOT, "packages/core/src", "theme", "theme.colors.manifest.json")))["palettes"]
    figures = [(f"{counts['classes']:,}", "utility classes"), (f"{counts['hover']:,}", "hover variants"),
               (f"{counts['state']:,}", "state variants"), (f"{counts['group']:,}", "group variants"),
               (f"{counts['responsive']:,}", "breakpoint variants"), (str(len(roles)), "type roles"), (str(len(palettes)), "colour palettes")]
    figs = "\n".join(f"""            <div class="flex items-baseline justify-between gap-3 py-3 border-b border-neutral-4">
              <dt class="text-base fg-neutral-11">{l}</dt><dd class="text-xl font-bold font-display tracking-tight tabular-nums">{n}</dd>
            </div>""" for n, l in figures)
    art = "\n        ".join([
        page_head("Documentation · __VERSION__", "Nowind documentation",
                  "Theme tokens and utility classes in plain CSS. Link one file and every class already exists, so it works in any HTML, including what a CMS writes. Press ⌘K on any page to search every page, component and class."),
        section("sections", "Where to go", f'<div class="grid grid-cols-1 md:grid-cols-2 gap-3">\n{cards}\n          </div>'),
        section("start", "Start in one line",
            p("Link the minified bundle from the CDN. The link pins release __VERSION__, so your site won't change until you change the version."),
            code("index.html", "HTML", '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.fonts.css">\n<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">'),
            callout("note", "Put your own CSS in <code>@layer nowind.styles</code>, so a utility class always wins over it.")),
        section("inside", "In the box", f'<dl class="flex flex-col max-w-text">\n{figs}\n          </dl>',
            '<p class="text-sm fg-neutral-11">Read from <code>packages/core/generated/nowind.manifest.json</code>, the type-role manifest and the colour manifest when the pages are built.</p>'),
    ])
    return doc_page("docs-home.html", "Overview", art)


def index():
    toc_items = [("purpose", "Purpose"), ("frame", "The frame"), ("grid", "The grid"), ("type", "Type scale"),
                 ("colour", "Colour and form"), ("parts", "Which classes make which part"),
                 ("templates", "The templates"), ("limits", "Known limits")]
    # live grid strip
    cols = "\n".join(' <div class="col-span-1 py-3 bg-accent-1-3 fg-accent-1-11 text-sm font-semibold text-center">' + str(n) + '</div>' for n in range(1, 13))
    grid_strip = f"""<div class="grid grid-cols-4 md:grid-cols-12 gap-3" aria-hidden="true">
{cols}
          </div>"""
    frame_diagram = """<div class="flex flex-col border" role="img" aria-label="Diagram of the frame: an inverse band with the sections, a bar with the site map and search under a heavy rule, then blocks with a label column of three and content of nine">
            <div class="flex items-center px-4 py-3 bg-neutral-12 fg-neutral-1 text-sm font-semibold">band · sections · search</div>
            <div class="px-4 py-3 border-b-2 border-neutral-8 text-sm font-semibold fg-neutral-11">site map · search · previous, next</div>
            <div class="grid grid-cols-12 border-b border-neutral-4">
              <div class="col-span-3 p-4 text-sm font-semibold">label · 3</div>
              <div class="col-span-9 p-4 text-sm font-semibold fg-neutral-11">content · 9</div>
            </div>
            <div class="grid grid-cols-12">
              <div class="col-span-3 p-4 text-sm font-semibold">label · 3</div>
              <div class="col-span-9 p-4 text-sm font-semibold fg-neutral-11">content · 9</div>
            </div>
          </div>"""
    type_rows = [
        ('<span class="text-4xl font-extrabold font-display tracking-tight">Aa</span>', "Display", "<code>text-display-sm</code>", "<code>--text-4xl</code>", "Page title"),
        ('<span class="text-xl font-bold font-display tracking-tight">Aa</span>', "Heading", "<code>text-heading-md</code>", "<code>--text-xl</code>", "Section heading"),
        ('<span class="text-base">Aa</span>', "Base", "<code>text-body-md</code> · <code>text-subtitle</code> · <code>text-title-sm</code>", "<code>--text-base</code>", "Prose, subheads, nav, buttons"),
        ('<span class="text-sm">Aa</span>', "Small", "<code>text-caption</code> · <code>text-label</code> · <code>text-kicker</code> · <code>text-mono-sm</code>", "<code>--text-sm</code>", "Metadata, labels, code"),
    ]
    parts = [
        ["Band", "Inside a <code>sticky top-0 z-30</code> wrapper with the bar: <code>light bg-neutral-12 fg-neutral-1</code> (dark in both modes); inner <code>flex items-center gap-8 h-header px-6</code>"],
        ["Section link", "<code>h-header border-b-2 fg-neutral-6 text-base font-medium</code>; current: <code>border-accent-1-7 fg-neutral-1</code>"],
        ["Site map", "A <code>popovertarget</code> button naming the section and page; the popover <code>anchor-bottom max-w-measure max-h-below-header overflow-y-auto</code>"],
        ["Search field", "A button that looks like a field: <code>grow max-w-form h-8 ps-1 pe-4 border bg-neutral-2 cursor-text</code> with <code>data-search-open</code>"],
        ["Bar", "<code>flex items-center gap-3 px-6 py-2 border-b-2 border-neutral-8</code>; previous and next <code>size-8 p-0 border</code>"],
        ["Main grid", "<code>tier-product px-6</code>, inner <code>grid grid-cols-12 gap-x-3</code>"],
        ["Page head", "<code>col-span-12 flex flex-col gap-1 pt-8 pb-12</code>; title <code>text-4xl font-extrabold font-display tracking-tight</code>"],
        ["Block", "<code>col-span-12 grid grid-cols-12 gap-x-3 pt-4 pb-12 border-t border-neutral-8</code>; label <code>md:col-span-3</code>, content <code>md:col-span-9</code>"],
        ["Callout", "<code>flex gap-1 p-6 border-s-4 border-info-7 bg-info-3</code>"],
        ["Code block", "<code>figure</code> with <code>border bg-neutral-2</code>; <code>pre</code> with <code>p-6 overflow-x-auto whitespace-pre text-sm font-mono tabular-nums</code>"],
        ["Table", "Box <code>border</code>, no scrolling; <code>th</code> <code>px-4 py-3 text-sm font-semibold</code>; <code>td</code> <code>px-4 py-3 border-b break-words</code>, code in cells <code>whitespace-normal break-all</code>"],
        ["Previous and next", "<code>grid grid-cols-1 md:grid-cols-2 gap-3</code>; each <code>p-6 border hover:border-neutral-8</code>"],
        ["Footer", "<code>flex flex-col md:flex-row gap-1 px-6 py-6 border-t text-sm</code>"],
    ]
    tpls = [
        ("docs-home.html", "Docs home", "A landing page: title, two actions, four entry points on the grid, an install snippet and the figures."),
        ("guide.html", "Guide", "The band, the bar with the site map and search, and the block with its label column."),
        ("reference.html", "Reference", "Tables of classes and declarations, with code."),
        ("changelog.html", "Changelog", "Releases as rows on a 1 + 3 grid, with a release index in place of the contents."),
    ]
    tpl_list = "\n".join(f"""            <li><a href="{h}" class="group flex items-center justify-between gap-3 py-4 border-b border-neutral-4 no-underline fg-neutral-12 hover:fg-accent-1-11 transition-colors"><span class="flex flex-col gap-1"><span class="text-base font-semibold">{t}</span><span class="text-base fg-neutral-11 group-hover:fg-accent-1-11 transition-colors">{d}</span></span><i class="icon ph ph-arrow-right fg-neutral-11 group-hover:fg-accent-1-11 transition-colors"></i></a></li>""" for h, t, d in tpls)
    art = "\n        ".join([
        page_head("Templates", "A documentation system for Nowind",
                  "Four page templates for a docs site, built only from Nowind's utility classes. One frame, one grid, four type sizes, one accent. Copy a page and replace the words.",
                  "No style element, no style attribute, no script"),
        section("purpose", "Purpose",
            p("A documentation reader is looking for one thing and wants to find it fast. These templates keep every part in the same place on every page, so after one visit the reader stops looking at the frame and reads the content."),
        ),
        section("frame", "The frame",
            frame_diagram,
            p("An inverse band with the four sections, then a bar under a heavy rule with the site map, search and the next page, then the page as a stack of blocks. The band and the bar stick together; the page scrolls under them. Below 768px the sections are reached through the site map."),
        ),
        section("grid", "The grid",
            grid_strip,
            p("Twelve columns, spaced by <code>gap-grid</code> and held off the edge by <code>px-grid</code>. Every block puts its label in three columns and its content in nine; below 768px the two stack. Prose inside a block stops at <code>max-w-text</code>."),
        ),
        section("type", "Type scale",
            p("Four sizes, far apart. Weight separates roles that share a size."),
            table(["Sample", "Size and use", "Classes"], [[smp, f'{size}<br><span class="text-sm fg-neutral-11">{use}, {tok}</span>', cls] for smp, size, cls, tok, use in type_rows]),
            p("One family carries everything: Inter for text, Inter Tight for display and headings, IBM Plex Mono for code and kickers. Nowind has no serif, so these pages have none."),
        ),
        section("colour", "Colour and form",
            ul([
                "Neutral roles for everything: <code>bg</code>, <code>bg-strong</code>, <code>fg</code>, <code>fg-weak</code>, <code>border-weak</code>.",
                "One accent, <code>accent-1</code>, for links, the current page, the primary button, entry icons and the Latest release badge.",
                "Status colours only in callouts, each paired with its word: Note, Tip, Warning.",
                "Square corners and no shadows. Rules and white space do the separating.",
                "Every colour is a role class, so the pages follow light and dark mode by themselves.",
            ]),
        ),
        section("parts", "Which classes make which part",
            table(["Part", "Classes"], parts),
        ),
        section("templates", "The templates",
            f'<ul role="list" class="flex flex-col border-t border-neutral-4">\n{tpl_list}\n          </ul>',
        ),
        section("limits", "Known limits",
            ul([
                "Margins and type have no breakpoint variants; padding, position, overflow, widths and gaps do. The templates rely on the fluid type scale.",
                "Search needs a web server: browsers block loading the index from a file.",
            ]),
        ),
    ])
    return doc_page("index.html", "About these templates", art, toc_items)



# ---------------------------------------------------------------- class list
ROOT = os.path.join(os.path.dirname(os.path.abspath(__file__)), "..", "..", "..")

def class_id(name):
    return "class-" + re.sub(r"[^a-z0-9-]", "_", name)

CLASS_NOTES = {}

def read_classes():
    """Categories from packages/core/generated/classes.md, the generated list: (title, [(class, declarations)])."""
    cats, cur = [], None
    for line in open(os.path.join(ROOT, "packages/core/generated/classes.md")):
        if line.startswith("## "):
            cur = (line[3:].strip(), [])
            cats.append(cur)
        elif cur and line.startswith("| `."):
            m = re.match(r"\| `\.([^`]+)` \| `(.*?)`(?: — (.*))? \|$", line.strip())
            if m:
                cur[1].append((m.group(1), m.group(2)))
                if m.group(3):
                    CLASS_NOTES[m.group(1)] = m.group(3)
    return cats

PREVIEW = {
    "Text color": lambda k: f'<span class="{k} text-lg font-semibold">Aa</span>',
    "Background color": lambda k: f'<span class="block size-8 p-0 rounded-xs border border-neutral-6 {k}"></span>',
    "Border color": lambda k: f'<span class="block size-8 p-0 rounded-xs border-2 bg-neutral-1 {k}"></span>',
    "Borders, radius, shadow": lambda k: f'<span class="block size-8 p-0 bg-neutral-2 border border-neutral-6 {k}"></span>',
}

def _length_preview(k):
    """A shell length drawn as a bar along its axis, clipped to the preview cell."""
    if re.match(r"(max-)?w-", k):
        return f'<span class="block overflow-hidden"><span class="block h-2 rounded-xs bg-accent-1-9 {k}"></span></span>'
    if k.startswith("top-"):
        return f'<span class="relative block h-8 overflow-hidden"><span class="absolute start-0 {k} size-2 p-0 rounded-xs bg-accent-1-9"></span></span>'
    return f'<span class="block h-8 overflow-hidden"><span class="block w-2 rounded-xs bg-accent-1-9 {k}"></span></span>'


def _space_preview(k):
    if k.startswith("gap"):
        return f'<span class="flex {k}"><span class="block size-4 p-0 rounded-xs bg-accent-1-9"></span><span class="block size-4 p-0 rounded-xs bg-accent-1-9"></span></span>'
    if re.match(r"(p|px|py|pt|pb)-", k):
        return f'<span class="inline-block rounded-xs bg-accent-1-4 {k}"><span class="block size-4 p-0 rounded-xs bg-accent-1-9"></span></span>'
    return _length_preview(k)


# The role page draws every role class it can show in a box, so the review renders each one (a role a page never
# drew would drift unseen): lengths as bars, motion on a swatch that moves on hover.
ROLE_PREVIEW = {
    "Type": lambda k: f'<span class="{k} truncate">Aa</span>',
    "Typography": lambda k: f'<span class="{k} text-lg">Aa</span>',
    "Levels and tiers": _space_preview,
    "Spacing": _space_preview,
    "Page grid and shell": _space_preview,
    "Controls and icons": lambda k: f'<input type="checkbox" checked aria-label="{k}" class="{k}">',
    "Motion, anchors and select": lambda k: f'<span class="block size-4 p-0 rounded-xs bg-accent-1-9 transition hover:bg-accent-1-11 {k}"></span>',
}

CLASS_FILTER = """<script>
{
  const input = document.getElementById("class-filter"), count = document.getElementById("class-count");
  const sections = [...document.querySelectorAll("[data-classes]")];
  input.addEventListener("input", () => {
    const q = input.value.trim().toLowerCase();
    let shown = 0;
    for (const s of sections) {
      let n = 0;
      for (const r of s.querySelectorAll("[data-row]")) {
        const hit = !q || r.textContent.toLowerCase().includes(q);
        r.hidden = !hit;
        n += hit;
      }
      s.hidden = n === 0;
      shown += n;
    }
    count.textContent = q ? `${shown} matching` : count.dataset.all;
  });
}
</script>
"""


PACK_FIX = {
    "roles": "write the utilities it stands for (a palette step, a numeric space step, a text size and weight); role classes are for authors who link the roles pack.",
    "shorthands": "write the numeric classes it stands for (control-sm is h-7 px-3.5, rounded-control-sm is rounded-3.5, h-control is h-8).",
    "recipes": "write the utility stack the recipe stands for (packages/core/generated/nowind.recipes.manifest.json lists it).",
}
_PACKS = None

def pack_classes():
    """Every base class each opt-in pack ships, from packages/core/generated/nowind.manifest.json's packs (decided by name in tooling/build/utilities.mjs),
    and each recipe from packages/core/generated/nowind.recipes.manifest.json: {pack: set(classes)}."""
    global _PACKS
    if _PACKS is None:
        m = json.load(open(os.path.join(ROOT, "packages/core/generated/nowind.manifest.json")))["packs"]
        rec = json.load(open(os.path.join(ROOT, "packages/core/generated/nowind.recipes.manifest.json")))
        _PACKS = {"roles": set(m["roles"]), "shorthands": set(m["shorthands"]),
                  "recipes": {r["class"] for r in rec["classes"]}}
    return _PACKS


def pack_of(k):
    """Which file ships class k: core (dist/nowind.min.css) or an opt-in pack (roles, shorthands)."""
    return next((p for p in ("roles", "shorthands") if k in pack_classes()[p]), "core")


SCOPES = re.compile(r"(tier-|material-|relief-).+|text-chrome|caret|scope")


def is_role(cat, k):
    """Role classes name a role (p-surface, fg-weak, text-heading-md); regular ones a scale step or a property value (p-6,
    border-warning-7). The rule lives once, in isRoleClass in tooling/build/utilities.mjs: a role class ships in the roles pack,
    or is a scope (tier-*, material-*, relief-*, text-chrome, caret, scope), which stays in the core."""
    return k in pack_classes()["roles"] or SCOPES.fullmatch(k) is not None

CLASS_PAGES = {
    False: ("classes.html", "Classes", "Regular classes",
            "name a step on a scale or a property value, as in Tailwind and Prewind: <code>p-6</code>, <code>text-lg</code>, <code>border-warning-7</code>, <code>flex</code>.",
            ("roles.html", "Role classes")),
    True: ("roles.html", "Role classes", "Role classes",
           "name a role in the design rather than a value: a container level (<code>p-surface</code>, <code>gap-field</code>), a colour role (<code>fg-weak</code>, <code>bg-solid-accent-1</code>), a type role (<code>text-heading-md</code>), a control length, a material or a tier. Their values follow the theme.",
           ("classes.html", "Regular classes")),
}

def class_page_of(k):
    for cat, rows in read_classes():
        if any(c == k for c, _ in rows):
            return CLASS_PAGES[is_role(cat, k)][0]
    return "classes.html"

def classes_page(role=False):
    fname, title_, kicker_name, what, (other, other_title) = CLASS_PAGES[role]
    cats = [(t, [r for r in rows if is_role(t, r[0]) == role]) for t, rows in read_classes()]
    cats = [(t, rows) for t, rows in cats if rows]
    total = sum(len(rows) for _, rows in cats)
    sections, toc_items = [], []
    for title, rows in cats:
        sid = re.sub(r"[^a-z0-9]+", "-", title.lower()).strip("-")
        toc_items.append((sid, title))
        prev = (ROLE_PREVIEW.get(title) if role else None) or PREVIEW.get(title)
        span = ("md:col-span-4", "md:col-span-6", "md:col-span-2") if prev else ("md:col-span-4", "md:col-span-8", "")
        heads = ["Class", "Declarations"] + (["Preview"] if prev else [])
        head_row = "".join(f'<span class="{"col-span-12" if i == 0 else "hidden md:block"} {sp} text-sm font-semibold fg-neutral-11">{h}</span>' for i, (h, sp) in enumerate(zip(heads, span)))
        rows_html = []
        for k, decl in rows:
            pk = pack_of(k)
            tag = f' <span class="font-sans fg-neutral-11">· {pk} pack</span>' if pk != "core" else ""
            cells = [f'<code class="col-span-12 {span[0]} break-all text-sm font-mono tabular-nums fg-neutral-12">.{E(k)}{tag}</code>',
                     f'<span class="col-span-12 {span[1]} break-words text-sm font-mono tabular-nums fg-neutral-11">{E(decl)}</span>']
            if k in CLASS_NOTES:
                note = E(CLASS_NOTES[k]).replace("site/docs/c-select.html", '<a href="c-select.html">Select</a>')
                cells.append(f'<span class="col-span-12 md:col-start-5 {span[1]} text-sm fg-neutral-11">{note}</span>')
            if prev:
                cells.append(f'<span class="col-span-12 {span[2]}">{prev(k)}</span>')
            rows_html.append(f'            <li id="{class_id(k)}" data-row class="scroll-mt-24 grid grid-cols-12 gap-x-3 gap-y-1 px-4 py-3 border-t border-neutral-4">{"".join(cells)}</li>')
        sections.append(block(sid, f'<h2 class="text-base font-semibold">{title}</h2><span class="text-sm fg-neutral-11">{len(rows)} classes</span>',
            f"""<ul role="list" class="rounded-md border border-neutral-4 overflow-hidden">
            <li aria-hidden="true" class="grid grid-cols-12 gap-x-3 px-4 py-3 bg-neutral-2">{head_row}</li>
{chr(10).join(rows_html)}
          </ul>""", attrs=" data-classes"))
    head = page_head("Reference", title_,
        f"{kicker_name} {what} {total} of them, with what each declares, read from <code>packages/core/generated/classes.md</code>. "
        f"The rest are in <a href=\"{other}\">{other_title}</a>. "
        "Colour, opacity and cursor classes also take <code>hover:</code> and the state variants; layout classes take <code>sm:</code> to <code>2xl:</code>. "
        + ("Every role class but the scopes (<code>tier-*</code>, <code>material-*</code>, <code>relief-*</code>, <code>text-chrome</code>, <code>caret</code>) ships in its own file, <code>dist/nowind.roles.min.css</code>: link it after <code>nowind.min.css</code> to use them." if role else
           "A class marked <em>shorthands pack</em> ships in <code>dist/nowind.shorthands.min.css</code>, for markup written with the older one-class lengths; link it beside <code>nowind.min.css</code> to keep that markup working, and any utility still wins over it."),
        "Nowind __VERSION__ · generated from packages/core/generated/classes.md")
    search = f"""<div class="col-span-12 flex items-center gap-3 py-3 bg-neutral-1">
          <input id="class-filter" type="search" placeholder="Filter by class or declaration" aria-label="Filter classes" class="grow min-w-0 h-8 px-4 rounded-sm border border-transparent hover:border-accent-1-7 bg-neutral-a2 text-base font-medium transition-colors">
          <span id="class-count" data-all="{total} classes" aria-live="polite" class="text-sm fg-neutral-11 whitespace-nowrap">{total} classes</span>
        </div>"""
    cards = "\n".join(
        f"""            <a href="#{sid}" class="flex items-baseline justify-between gap-3 p-6 rounded-md border border-neutral-4 hover:border-accent-1-7 hover:bg-accent-1-4 no-underline fg-neutral-12 transition-colors">
              <span class="text-base font-semibold">{title}</span><span class="text-sm fg-neutral-11 whitespace-nowrap">{len(rows)}</span>
            </a>""" for (sid, title), (_, rows) in zip(toc_items, cats))
    groups = section("groups", "Groups", f"""<nav aria-label="Class groups" class="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-3">
{cards}
          </nav>""")
    art = "\n        ".join([head, groups, search] + sections)
    packs = '<link rel="stylesheet" href="../../packages/core/generated/roles.css">\n' if role else '<link rel="stylesheet" href="../../packages/core/generated/shorthands.css">\n'
    return doc_page(fname, title_, art, toc_items, wide=True, packs=packs).replace("</body>", CLASS_FILTER + "</body>", 1)



# ---------------------------------------------------------------- system pages, read from the manifests
def _m(name):
    return json.load(open(os.path.join(ROOT, name)))

def _plain(t):
    return E(t)

def colour_page():
    cm = _m("packages/core/src/theme/theme.colors.manifest.json")
    nm = _m("packages/core/generated/nowind.manifest.json")
    ramps = []
    for name, pal in cm["palettes"].items():
        sw = "".join(f'<span class="block aspect-square {"rounded-full" if n == 9 else "rounded-sm"} bg-{name}-{n}" title="--{name}-{n}"></span>' for n in range(1, 13))
        light = "contrast-white" in pal["contrast"] and "light-dark" not in pal["contrast"]
        ramps.append(f"""<div class="flex flex-col gap-1">
            <div class="flex flex-wrap items-baseline justify-between gap-3"><span class="text-base font-semibold"><code>{name}</code> · {E(pal['family'])}</span><span class="text-sm fg-neutral-11">{E(pal['use'])}</span></div>
            <div class="grid grid-cols-12 gap-1" aria-hidden="true">{sw}</div>
            <span class="text-sm fg-neutral-11">Text on its solid: {"light in both modes" if light else "light, then dark"} (<code>fg-{name}-contrast</code>)</span>
          </div>""")
    rows = []
    for g in cm["roles"]:
        for t in g["tokens"]:
            neutral, accent = t.get("neutral", ""), t.get("accent", "")
            rows.append([f"<code>{E(neutral)}</code>", f"<code>{E(accent)}</code>", str(t.get("step", "")), E(t.get("use", ""))])
    toc = [("palettes", "Palettes"), ("roles", "Roles"), ("classes", "Class names"), ("solid", "Text on a solid"), ("modes", "Light and dark")]
    art = "\n        ".join([
        page_head("Docs", "Colour",
                  "Two layers: palettes of twelve steps, and roles that name what a step is for. Use roles where the meaning matters (a page background, a hover fill, an error border) and steps where you want a specific value. Every value is a <code>light-dark()</code> pair, so both modes come from one class."),
        section("palettes", "Palettes", p(f"{len(cm['palettes'])} palettes, each a radix-hct family of twelve steps (1–2 backgrounds, 3–5 component fills, 6–8 borders, 9–10 solids, 11–12 text) and twelve alpha steps for transparency."), *ramps),
        section("roles", "Roles", p("A role is a step chosen for a use. Moving a role moves every part that uses it, and nothing that names a step."),
                table(["Neutral", "Per palette", "Step", "Use"], rows)),
        section("classes", "Class names", p(_plain(nm["categories"]["colors"]))),
        section("solid", "Text on a solid", p("Text on a step-9 fill takes that palette's contrast colour: <code>fg-accent-1-contrast</code> in primitives, <code>fg-on-solid-accent-1</code> as a role. The accents and every status take light text in both modes; neutral is light, then dark."),
                code("solid.html", "HTML", '<button class="py-3 px-4 rounded-sm border border-transparent bg-accent-1-9 hover:bg-accent-1-10 fg-accent-1-contrast">Save</button>')),
        section("modes", "Light and dark", p("Colours follow the reader's system setting. <code>.light</code> and <code>.dark</code> (or <code>data-color-mode</code>) force a scheme on any subtree. The toggle in this site's band sets <code>data-color-mode</code> on the root and remembers it; a script in the head applies it before the page paints. There is no <code>dark:</code> variant.")),
    ])
    return doc_page("colour.html", "Colour", art)

def type_space_page():
    ty = _m("packages/core/generated/theme/theme.typography.manifest.json")
    tr = _m("packages/core/src/theme/theme.type-roles.manifest.json")
    sp = _m("packages/core/generated/theme/theme.space.manifest.json")
    sizes = [[f'<code>text-{t["token"][7:]}</code>', f'<span class="text-{t["token"][7:]}">Aa</span>', f'{t["minPx"]}–{t["maxPx"]}px', str(t["lineHeight"])] for t in ty["sizes"]]
    roles = [[f'<code>text-{r["role"][2:]}</code>', f'<code>{E(r["size"])}</code>', str(r.get("weight", "")), E(r.get("use", ""))] for r in tr["roles"]]
    num = lambda t: f'{t["multiplier"] * 4:g}'
    space = [[f'<code>{num(t)}</code>', f'<code>p-{num(t)}</code> · <code>gap-{num(t)}</code> (named <code>p-{t["token"][8:]}</code>)', f'{t["multiplier"]} × F', f'{t["minPx"]}–{t["maxPx"]}px'] for t in sp["sizes"]]
    faces = ul([f'<code>{E(f["token"])}</code>: {E(f["use"])}' for f in ty["faces"]])
    toc = [("sizes", "Type sizes"), ("contract", "Where each size goes"), ("roles", "Type roles"), ("faces", "Faces"), ("space", "Space")]
    art = "\n        ".join([
        page_head("Docs", "Type and space",
                  "One fluid scale for each: sizes grow with the viewport between a phone and a wide screen, and every space step is a multiple of the base size, F. Sizes are the primitives; roles name a size, weight and face for a use."),
        section("sizes", "Type sizes", p("Each <code>text-*</code> class sets the size and its line height, as Tailwind v4 does. Sizes are measured at the smallest and largest viewport."),
                table(["Class", "Sample", "Size", "Line height"], sizes)),
        section("contract", "Where each size goes", p(E(tr["sizeContract"]["description"].split(". Every row")[0]) + ". The examples lint enforces it, and <code>?audit=type</code> on any page checks the rendered rules below."),
                table(["Kind", "Identified by", "Size", "Icon"], [[E(k["kind"]), E(k["identify"]), E(k["size"]), E(k["icon"])] for k in tr["sizeContract"]["kinds"] if k["status"] == "decided"]),
                p(" ".join(E(r) for r in tr["sizeContract"]["rules"]))),
        section("roles", "Type roles", p(f"{len(tr['roles'])} roles, each a size with its weight, face and leading, for a use. A role names a use; in examples, write the size and weight instead."),
                table(["Class", "Size", "Weight", "Use"], roles)),
        section("faces", "Faces", faces),
        section("space", "Space", p("Space steps are a multiple of F, the base size: fluid at the page's root, and 1em inside a <code>.scope</code> or a tier, so a region with its own font size spaces itself to match. Every padding, margin and gap class takes these steps, by number: <code>--spacing</code> is a quarter of F, so <code>p-6</code> is 6 × <code>--spacing</code>, Tailwind's unit. The named classes (<code>p-md</code>) stay as aliases; the examples use the numbers."),
                table(["Step", "Classes", "Value", "Size"], space)),
    ])
    return doc_page("type-space.html", "Type and space", art)

STATE_DOCS = [
    ("hover:", ":hover, on devices that can hover", "colour roles and the raw steps of neutral, accent-1 to accent-4 and danger; opacity; cursor"),
    ("active:", ":active", "neutral and accent colours"),
    ("focus-visible:", ":focus-visible", "neutral and accent border colours"),
    ("focus-within:", ":focus-within", "neutral and accent border colours (a field box)"),
    ("selected:", '[aria-selected="true"]', "neutral and accent colours"),
    ("current:", '[aria-current], not "false"', "neutral and accent colours"),
    ("pressed:", '[aria-pressed="true"]', "neutral and accent colours"),
    ("expanded:", '[aria-expanded="true"]', "neutral and accent colours"),
    ("open:", "[open], :popover-open", "neutral and accent colours"),
    ("invalid:", '[aria-invalid="true"], :user-invalid', "neutral and danger text and border colours"),
    ("has-invalid:", "holds an invalid element", "neutral and danger text and border colours"),
    ("has-checked:", "holds a checked radio or checkbox", "neutral and accent colours (a choice card)"),
    ("disabled:", ':disabled, [aria-disabled="true"]', "neutral colours, opacity, cursor"),
]
GROUP_DOCS = [
    ("group-hover:", "the .group is hovered"),
    ("group-focus-within:", "something in the .group has focus"),
    ("group-open:", 'the .group is [open], :popover-open, aria-expanded="true", or holds an open popover'),
]

# ---------------------------------------------------------------- live examples on the docs pages
def _snip(slug, ex=None):
    """A component's snippet (or one of its extra examples), reused so the docs show the lint-checked markup."""
    c = next(c for c in COMPONENTS if c["slug"] == slug)
    return c["html"] if ex is None else next(x["html"] for x in c.get("examples", []) if x["id"] == ex)


def live(name, html_, role_demo=False, frame=""):
    """A rendered example and its code. role_demo marks a demo built on role classes (materials), which the examples
    lint leaves alone; frame adds classes to the example's frame (relative overflow-hidden for a full-bleed backdrop)."""
    return (f"""<div data-example{' data-role-demo' if role_demo else ''} class="tier-product p-6 rounded-md border border-neutral-4 bg-neutral-1{' ' + frame if frame else ''}">
{html_}
          </div>""", code(name, "HTML", html_))


def live_page(name, html_, height):
    """A whole classless page, rendered in its own document (a page's main can't sit inside the docs page's main),
    linking the same stylesheets and following the docs page's colour mode and root size."""
    doc = ('<!doctype html><html><head><meta charset="utf-8">'
           + "".join(f'<link rel="stylesheet" href="../../{f}">' for f in ("packages/core/src/fonts.css", "packages/core/src/theme.css", "packages/core/generated/reset.css", "packages/core/generated/defaults.css"))
           + '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/@phosphor-icons/web@2.1.2/src/regular/style.css">'
           + '<script>(function(){try{var p=parent.document.documentElement,d=document.documentElement;function s(){if(p.dataset.colorMode)d.dataset.colorMode=p.dataset.colorMode;else delete d.dataset.colorMode;d.style.fontSize=p.style.fontSize;d.style.setProperty("--fluid",p.style.getPropertyValue("--fluid"))}s();new MutationObserver(s).observe(p,{attributes:true})}catch(e){}})()</script>'
           + '</head><body>' + html_ + '</body></html>')
    srcdoc = doc.replace("&", "&amp;").replace('"', "&quot;")
    return (f"""<div class="rounded-md border border-neutral-4 overflow-hidden">
<iframe title="{name}" class="block w-full border-0" height="{height}" srcdoc="{srcdoc}"></iframe>
          </div>""", code(name, "HTML", html_))


def _stack(html_):
    """Several snippets in one example, a section gap apart, each in a full-width block so it keeps its own width."""
    return '<div class="flex flex-col gap-6">\n' + "\n".join(f"<div>\n{h}\n</div>" for h in html_) + "\n</div>"


_STAT = '<div class="p-6 rounded-md bg-neutral-1 border border-neutral-2 space-y-1">\n    <span class="block text-sm fg-neutral-11">{label}</span>\n    <span class="block text-3xl font-display font-extrabold tracking-tight tabular-nums">{value}</span>\n  </div>'
STATE_DEMOS = {
    "selected": _stack([_snip("tabs"), _snip("segmented"), _snip("pagination")]),
    "native": _stack([_snip("form-controls"), _snip("text-field", "states")]),
    "groups": _stack([_snip("tooltip"), _snip("menu")]),
    "breakpoints": '<div class="grid grid-cols-1 sm:grid-cols-2 2xl:grid-cols-4 gap-4">\n  '
                   + "\n  ".join(_STAT.format(label=l, value=v) for l, v in [("Visitors", "48,210"), ("Signups", "2,318"), ("Revenue", "$9,640"), ("Churn", "1.4%")]) + "\n</div>",
    "containers": '<div class="grid grid-cols-1 md:grid-cols-2 gap-6">\n<div class="min-w-0">\n' + _snip("media-card") + '\n</div>\n<div class="min-w-0">\n' + _snip("media-card") + "\n</div>\n</div>",
    "layer": _snip("button"),
    "motion": _snip("icon-button", "toolbar"),
    "indicators": _snip("accordion"),
}


def _material_card(m):
    lens = " lens" if m == "glass" else ""
    label = ('<span class="flex flex-wrap items-baseline justify-between gap-3"><span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">glass</span><span data-lens-label class="text-sm fg-neutral-11">Lens</span></span>'
             if m == "glass" else f'<span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">{m}</span>')
    return f"""  <div class="material-{m}{lens} p-6 rounded-md relief-ground bg-neutral-1 border border-neutral-4 space-y-4">
    <div class="space-y-1">
      {label}
      <span class="block text-lg font-semibold">Invite your team</span>
    </div>
    <input class="relief-field h-8 px-4 rounded-sm border bg-neutral-1 text-base font-medium w-full" placeholder="name@example.com" aria-label="Email">
    <div class="flex flex-wrap gap-3">
      <button class="relief-raised-solid inline-flex items-center h-8 px-4 rounded-sm border border-transparent bg-accent-1-9 state fg-accent-1-contrast text-base font-medium cursor-pointer"><span>Invite</span></button>
      <button class="relief-raised inline-flex items-center h-8 px-4 rounded-sm border bg-neutral-3 state hover:fg-accent-1-11 fg-neutral-12 text-base font-medium cursor-pointer"><span>Later</span></button>
    </div>
  </div>"""


MATERIAL_DEMOS = {
    "materials": '<div class="absolute inset-0 bg-neutral-2 fg-accent-1-9 bg-dots bg-dots-xs" aria-hidden="true"></div>\n<div class="relative grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-4">\n'
                 + "\n".join(_material_card(m) for m in ["flat", "physical", "frosted", "glass", "outline"]) + "\n</div>",
    "reliefs": """<div class="material-physical p-6 rounded-md relief-ground bg-neutral-1 border border-neutral-4 max-w-form space-y-4">
  <span class="block text-sm fg-neutral-11">relief-ground: the panel others sit on</span>
  <input class="relief-field h-8 px-4 rounded-sm border bg-neutral-1 text-base font-medium w-full" placeholder="relief-field: cut into the ground" aria-label="Field">
  <div class="flex flex-wrap gap-3">
    <button class="relief-raised-solid inline-flex items-center h-8 px-4 rounded-sm border border-transparent bg-accent-1-9 state fg-accent-1-contrast text-base font-medium cursor-pointer"><span>relief-raised-solid</span></button>
    <button class="relief-raised inline-flex items-center h-8 px-4 rounded-sm border bg-neutral-3 state hover:fg-accent-1-11 fg-neutral-12 text-base font-medium cursor-pointer"><span>relief-raised</span></button>
  </div>
  <div class="relief-recessed flex flex-wrap items-center gap-1 p-inset rounded-sm border border-transparent bg-neutral-2">
    <span class="relief-raised inline-flex items-center h-6 px-2.5 rounded-xs border bg-neutral-1 fg-neutral-12 text-sm"><span>relief-recessed: a tray</span></span>
    <span class="relief-raised inline-flex items-center h-6 px-2.5 rounded-xs border bg-neutral-1 fg-neutral-12 text-sm"><span>holds raised parts</span></span>
  </div>
  <span class="relief-etched flex items-center h-8 px-4 rounded-sm border border-transparent bg-neutral-2 fg-neutral-12 text-base"><span>relief-etched: a value shown in review</span></span>
  <div class="relief-overlay p-4 rounded-md border border-neutral-2 bg-neutral-1 fg-neutral-12 text-sm">relief-overlay: a menu, popover or dialog body, above the page</div>
</div>""",
    "glass": """<div data-glass-slider class="flex flex-col gap-4 p-12 rounded-md bg-neutral-3 fg-neutral-7 bg-dots bg-dots-md">
  <div class="flex flex-wrap items-baseline justify-between gap-3"><span class="text-xs font-mono font-medium uppercase tracking-widest fg-neutral-11">Glass slider: drag it</span><span data-lens-label class="text-sm fg-neutral-11">Lens</span></div>
  <div class="relative py-16">
    <div data-track class="relative py-2 rounded-full bg-neutral-6"><div data-fill class="absolute top-0 bottom-0 start-0 rounded-full bg-accent-1-9"></div></div>
    <div class="absolute inset-0 flex items-center pointer-events-none"><div data-thumb class="material-glass relief-raised lens px-16 py-8 rounded-full"></div></div>
    <input type="range" min="0" max="100" value="55" class="absolute inset-0 w-full h-full opacity-0 cursor-pointer" aria-label="Glass slider">
  </div>
</div>""",
    "backdrops": '<div class="grid grid-cols-2 sm:grid-cols-4 gap-4">\n'
                 + "\n".join(f' <div class="flex items-end h-24 p-4 rounded-md bg-neutral-3 fg-accent-1-9 bg-dots bg-dots-{k}"><span class="px-2 rounded-inner bg-neutral-1 fg-neutral-12 text-sm">bg-dots-{k}</span></div>' for k in ["xs", "sm", "md", "lg"]) + "\n</div>",
}


RECIPE_DEMOS = [
    ("buttons", "Buttons", "<code>btn</code> takes a tone; <code>icon-btn</code> holds one icon and an <code>aria-label</code>.",
     '<div class="flex flex-wrap gap-3">\n  <button class="btn btn-primary"><i class="icon ph ph-check"></i><span>Save</span></button>\n  <button class="btn btn-secondary"><span>Cancel</span></button>\n  <button class="btn btn-soft"><span>Soft</span></button>\n  <button class="btn btn-ghost"><span>Ghost</span></button>\n  <button class="btn btn-danger"><i class="icon ph ph-trash"></i><span>Delete</span></button>\n  <button class="icon-btn btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>\n</div>'),
    ("sizes", "Sizes", "A size goes with its base class: <code>btn btn-lg</code>, <code>icon-btn icon-btn-lg</code>, <code>field field-lg</code>. Medium is the base on its own. Each takes <code>sm</code> and <code>lg</code>: the base scaled by its height (28 and 36px at a 16px base), padding, icon box and corner included.",
     '<div class="flex flex-col gap-6">\n  <div role="toolbar" aria-label="Format" class="inline-flex self-start items-center gap-2 p-inset rounded-sm border border-neutral-5 bg-neutral-1">\n    <button class="btn btn-xs btn-ghost"><span>Bold</span></button>\n    <button class="icon-btn icon-btn-xs btn-ghost" aria-label="Italic"><i class="icon ph ph-text-italic p-0.5"></i></button>\n  </div>\n  <div class="flex flex-wrap items-center gap-3">\n    <button class="btn btn-sm btn-secondary"><span>Small</span></button>\n    <button class="btn btn-secondary"><span>Medium</span></button>\n    <button class="btn btn-lg btn-secondary"><span>Large</span></button>\n    <button class="btn btn-xl btn-primary"><span>Extra large</span></button>\n  </div>\n  <div class="flex flex-wrap items-center gap-3">\n    <button class="icon-btn icon-btn-sm btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>\n    <button class="icon-btn btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>\n    <button class="icon-btn icon-btn-lg btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>\n    <button class="icon-btn icon-btn-xl btn-secondary" aria-label="Settings"><i class="icon ph ph-gear"></i></button>\n  </div>\n  <div class="flex flex-col gap-3 max-w-form">\n    <div class="field field-sm"><input aria-label="Small" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Small"></div>\n    <div class="field"><input aria-label="Medium" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Medium"></div>\n    <div class="field field-lg"><input aria-label="Large" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Large"></div>\n    <div class="field field-xl"><input aria-label="Extra large" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="Extra large"></div>\n  </div>\n</div>'),
    ("small", "Segments", "<code>segment</code> sits only inside a <code>segmented</code> group.",
     '<div class="flex flex-wrap items-center gap-4">\n  <div class="segmented" role="group" aria-label="Range">\n    <button class="segment" aria-pressed="true"><span>Day</span></button>\n    <button class="segment" aria-pressed="false"><span>Week</span></button>\n    <button class="segment" aria-pressed="false"><span>Month</span></button>\n  </div>\n</div>'),
    ("fields", "Fields and badges", "<code>field</code> is the box; the input inside stays bare. Wrap a badge's text in a <code>span</code>.",
     '<div class="flex flex-col gap-6 max-w-form">\n  <div class="flex flex-col gap-2">\n    <label for="cv-email" class="text-sm font-medium">Email</label>\n    <div class="field">\n      <i class="icon ph ph-envelope-simple fg-neutral-11" aria-hidden="true"></i>\n      <input id="cv-email" type="email" class="grow min-w-0 h-full p-0 border-0 bg-transparent fg-neutral-12" placeholder="ada@example.com">\n    </div>\n  </div>\n  <div class="flex flex-wrap gap-2">\n    <span class="badge badge-neutral"><span>Draft</span></span>\n    <span class="badge badge-success ps-0 pe-2.5"><i class="icon ph-bold ph-check p-0.5"></i><span>Paid</span></span>\n    <span class="badge badge-warning"><span>Pending</span></span>\n    <span class="badge badge-danger"><span>Failed</span></span>\n    <span class="badge badge-info"><span>New</span></span>\n  </div>\n</div>'),
    ("cards", "Cards", "<code>card</code> pads and rounds; lay its content out with utilities.",
     '<div class="card flex flex-col gap-3 max-w-form">\n  <h3 class="text-lg font-semibold">Weekly report</h3>\n  <p class="fg-neutral-11">Six pages changed and two components were added.</p>\n  <div class="flex gap-3 pt-3">\n    <button class="btn btn-primary"><span>Open</span></button>\n    <button class="btn btn-ghost"><span>Later</span></button>\n  </div>\n</div>'),
]


DEFAULTS_DEMO = """<form onsubmit="return false">
  <p role="status">Your plan includes 10 seats. 3 are in use.</p>
  <div>
    <label for="df-name">Team name</label>
    <input id="df-name" value="Design Ops" aria-describedby="df-name-help">
    <small id="df-name-help">Shown in invitations and the sidebar.</small>
  </div>
  <div>
    <label for="df-role">Default role</label>
    <select id="df-role"><option>Member</option><option>Admin</option></select>
  </div>
  <div>
    <label for="df-note">Note</label>
    <textarea id="df-note" rows="2" placeholder="Shown on invitations"></textarea>
  </div>
  <label><input type="checkbox" checked> Let anyone with a company email join</label>
  <label><input type="checkbox" role="switch"> Weekly digest</label>
  <input type="range" value="60" aria-label="Seats">
  <div role="group" aria-label="Range">
    <button type="button" aria-pressed="true">Day</button>
    <button type="button" aria-pressed="false">Week</button>
    <button type="button" aria-pressed="false">Month</button>
  </div>
  <table>
    <tr><th>Member</th><th>Role</th></tr>
    <tr><td>Ada Lovelace</td><td>Owner</td></tr>
  </table>
  <p role="alert">Removing a member can't be undone.</p>
  <p>Read the <a href="#">invitation policy</a>.</p>
  <div>
    <button type="button">Cancel</button>
    <button type="submit">Save</button>
  </div>
</form>"""

PAGE_DEMO = """<main>
  <header>
    <h1>Members</h1>
    <div>
      <button type="button" aria-label="More"><i class="ph ph-dots-three"></i></button>
      <button type="submit">Invite</button>
    </div>
  </header>
  <section>
    <h2>Active</h2>
    <p>People who signed in this month.</p>
    <div>
      <table>
        <tr><th>Member</th><th>Role</th><th>Last seen</th><th>Seats</th></tr>
        <tr><td>Ada Lovelace</td><td>Owner</td><td>Today</td><td>3</td></tr>
        <tr><td>Jun Okafor</td><td>Admin</td><td>Yesterday</td><td>1</td></tr>
      </table>
    </div>
  </section>
  <section>
    <h2>Invited</h2>
    <p role="note">No pending invitations.</p>
  </section>
</main>"""

DIALOG_DEMO = """<button type="button" data-tone="danger" commandfor="df-dialog" command="show-modal">Delete team…</button>
<dialog id="df-dialog" aria-labelledby="df-dialog-title">
  <h2 id="df-dialog-title">Delete team?</h2>
  <p>This removes the team for everyone. You can't undo it.</p>
  <div>
    <button type="button" commandfor="df-dialog" command="close">Cancel</button>
    <button type="button" data-tone="danger" commandfor="df-dialog" command="close">Delete</button>
  </div>
</dialog>"""

BARE_DEMO = """<h3>A heading</h3>
<p>A paragraph with <a href="#">a link</a>, <code>inline code</code> and a <kbd>⌘K</kbd> key. Text wraps without leaving one word alone on the last line.</p>
<ul><li>A list keeps its markers</li><li>and its indent</li></ul>
<table><tr><th>Plan</th><th>Seats</th></tr><tr><td>Team</td><td>20</td></tr></table>
<p><button type="button">Button</button> <input placeholder="Input" aria-label="Input"> <select aria-label="Select"><option>Select</option></select></p>
<p><label><input type="checkbox" checked> Checkbox</label> <label><input type="radio" checked> Radio</label> <label><input type="checkbox" role="switch" checked> Switch</label></p>
<p><input type="range" value="40" aria-label="Range"> <progress value="60" max="100">60%</progress> <meter value="0.8" min="0" max="1" low="0.3" high="0.7" optimum="0.2">80%</meter></p>"""


def resets_page():
    dm = _m("packages/core/generated/nowind.defaults.manifest.json")
    rows = [[f"<code>{E(t['token'])}</code>", f"<code>{E(t['fallback'])}</code>", E(t["use"])] for t in dm["tokens"]]
    art = "\n        ".join([
        page_head("Docs", "Resets",
                  "Nowind starts from a reset that clears the browser's styles, then a layer of element defaults that gives bare buttons, fields and tables a finished look. Both sit in early layers, under <code>:where()</code>, so your CSS and any class win."),
        section("reset", "The reset",
                p("Every element gets <code>box-sizing: border-box</code> and zero-width solid borders, so a <code>border</code> class sets only the width. Headings take the heading roles unless a <code>text-*</code> class sizes them. Links keep their underline, and text wraps with balanced headings and pretty paragraphs. Checkboxes, radios, switches, sliders, progress and meter are drawn from the theme. Buttons start transparent and unpadded; the element defaults below then style them. Focus draws a ring, interactive elements transition, and reduced motion turns that off."),
                p("The example below has no classes: it is what the reset and the element defaults give you together."),
                *live("bare.html", BARE_DEMO, role_demo=True)),
        section("defaults", "Element defaults",
                p("The <code>nowind.defaults</code> layer gives bare elements a finished look: buttons, text fields, selects, textareas, checkboxes, radios, switches, sliders, links, labels and table cells. Structure does the rest, with no class anywhere: a <code>form</code> stacks its parts; a <code>div</code> of buttons becomes a row; <code>small</code> after a field is its help text; <code>role=\"status\"</code>, <code>\"alert\"</code> and <code>\"note\"</code> become info, danger and neutral notes; a <code>role=\"group\"</code> of <code>aria-pressed</code> buttons becomes a segmented control; and a classless <code>main</code> centres the page. <code>data-tone</code> (danger, accent, success, warning, info) tints a button or a note. A button with <code>type=\"submit\"</code> takes the primary fill. Nothing below carries a class."),
                p("The defaults fill only what an element's classes leave unset, so a utility class still wins, and a utility-built control picks up a default for any property it doesn't set."),
                *live("defaults.html", DEFAULTS_DEMO)),
        section("page", "Pages", p("A classless <code>main</code> centres the page and spaces its sections; a <code>header</code> in it is a row, title at the start and actions at the end; a <code>div</code> holding only a table scrolls sideways when narrow; and a button with an <code>aria-label</code> holding only an icon is square."),
                *live_page("page.html", PAGE_DEMO, 520)),
        section("dialog", "Dialogs", p("A bare <code>dialog</code> takes the dialog padding, corner, width and shadow, its heading takes the dialog title size, and its row of buttons sits at the end. Open this one."),
                *live("dialog.html", DIALOG_DEMO)),
        section("tokens", "Default tokens", p("No token is declared, so each one is free to set. Its fallback resolves at the element, so it follows the element's scope and tier."),
                table(["Token", "Fallback", "Use"], rows)),
        section("override", "Override a default",
                p("Four ways, from widest to narrowest. A token on <code>:root</code> changes every element; on a region, only that region; a rule in <code>@layer nowind.styles</code> beats the defaults outright; a utility class changes one element."),
                code("override.css", "CSS", ":root { --button-radius: 9999px; }               /* everywhere */\n.settings { --field-border: var(--border); }       /* one region */\n@layer nowind.styles { button { font-weight: 600; } }  /* beats the defaults layer */"),
                code("override.html", "HTML", '<button class="rounded-none">Square</button>      <!-- one element: the class wins -->')),
        section("layers", "Layers",
                p("Nowind declares <code>@layer nowind.reset, nowind.defaults, nowind.styles, nowind.recipes, nowind.utilities</code>, all under one <code>nowind</code> layer, so your own <code>reset</code> or <code>styles</code> layer (or Tailwind's) never merges with one of Nowind's. The reset sits in <code>nowind.reset</code> and the element defaults in <code>nowind.defaults</code>; put your own CSS in <code>nowind.styles</code>, where it beats both; the optional recipes fill <code>nowind.recipes</code>; the utilities in <code>nowind.utilities</code> win over all of them. CSS outside any layer beats every layer."),
                code("layers.css", "CSS", "@layer nowind.styles {\n  .site-nav { display: flex; gap: var(--space-md); }\n}")),
    ])
    return doc_page("resets.html", "Resets", art)


def recipes_page():
    m = _m("packages/core/generated/nowind.recipes.manifest.json")
    rows = [[f"<code>{E(c['class'])}</code>", f"<code>{E(c['recipe'])}</code>", E(c["use"])] for c in m["classes"]]
    demos = [section(sid, label, p(intro),
                     f"""<div data-example class="tier-product p-6 rounded-md border border-neutral-4 bg-neutral-1">
{html_}
          </div>""",
                     code(f"{sid}.html", "HTML", html_)) for sid, label, intro, html_ in RECIPE_DEMOS]
    art = "\n        ".join([
        page_head("Docs", "Recipes",
                  "The stacks that repeat most in the examples, as single classes in an optional second file. Each is written from its utility recipe and checked to render the same in every state, and any utility you add still wins. The rest of these docs show the utilities, so you can always see what a class is made of."),
        section("link", "Link it", p("After the main stylesheet. The classes sit in the <code>nowind.recipes</code> layer, which comes before the utilities."),
                code("index.html", "HTML", '<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.fonts.css">\n<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.min.css">\n<link rel="stylesheet" href="https://cdn.jsdelivr.net/npm/nowind-ui@__VERSION__/dist/nowind.recipes.min.css">')),
        *demos,
        section("defaults", "Element defaults", p('For markup with no classes at all, the <a href="resets.html#defaults">Resets</a> page shows the <code>defaults</code> layer, which styles bare buttons, fields and tables from overridable tokens.')),
        section("all", "Every recipe", p("Every class and the utility stack it is. A size lists only the classes it swaps in for the base\'s medium size. A utility on the element overrides any part: <code>btn btn-primary rounded-full</code> is a pill."),
                table(["Class", "Recipe", "Use"], rows)),
    ])
    return doc_page("recipes.html", "Recipes", art, head_extra='<link rel="stylesheet" href="../../packages/core/dist/nowind.recipes.css">\n')


def states_page():
    css = open(os.path.join(ROOT, "packages/core/generated/nowind.css")).read()
    def count(prefix):
        return len(set(re.findall(r"\." + re.escape(prefix[:-1]) + r"\\:([a-z0-9-]+)", css)))
    nm = _m("packages/core/generated/nowind.manifest.json")
    rows = [[f"<code>{v}</code>", f"<code>{E(sel)}</code>", E(what), str(count(v))] for v, sel, what in STATE_DOCS]
    grows = [[f"<code>{v}</code>", E(when), str(count(v))] for v, when in GROUP_DOCS]
    toc = [("states", "State variants"), ("groups", "Group variants"), ("breakpoints", "Breakpoints"), ("containers", "Container queries"), ("layer", "State layer"), ("motion", "Transitions and focus"), ("indicators", "Indicators")]
    art = "\n        ".join([
        page_head("Docs", "States and variants",
                  "A variant applies a class only in a state: <code>hover:bg-neutral-4</code>, <code>selected:border-accent-1-8</code>, <code>md:flex</code>. Each variant covers a fixed set of classes, mostly colours, so the stylesheet stays one file. The markup drives the look: set the ARIA attribute and the class follows."),
        section("states", "State variants", table(["Variant", "Matches", "Applies to", "Classes"], rows)),
        section("selected", "Selected, pressed and current", p("Tabs read <code>aria-selected</code>, segments <code>aria-pressed</code>, the current page <code>aria-current</code>. Hover any of them: a chosen item never looks hovered."),
                *live("selected.html", STATE_DEMOS["selected"])),
        section("native", "Checked, invalid and disabled", p("These follow the browser's own state: tick a box, flip the switch, or leave a field invalid and move on (<code>:user-invalid</code>)."),
                *live("native.html", STATE_DEMOS["native"])),
        section("groups", "Group variants", p("Put <code>group</code> on a parent; a child reacts to its state. These cover opacity, visibility, rotation and the text roles. Hover or focus the link for its tooltip; open the menu and its caret turns."),
                table(["Variant", "When", "Classes"], grows), *live("groups.html", STATE_DEMOS["groups"])),
        section("breakpoints", "Breakpoints", p(_plain(nm["variants"]["responsive"])), p("Resize the window: one column, two from 640px, four from 1536px."),
                *live("breakpoints.html", STATE_DEMOS["breakpoints"])),
        section("containers", "Container queries", p(_plain(nm["variants"]["container"])), p("The same card in two equal columns. Each reads its own column's width, not the window's: in two columns they stack, and in one wide column, on a narrower window, they turn into rows."),
                *live("containers.html", STATE_DEMOS["containers"])),
        section("layer", "State layer", p(_plain(nm["categories"]["state"])), p("Hover and press each: one layer tints every fill, in its own text colour."),
                *live("layer.html", STATE_DEMOS["layer"])),
        section("motion", "Transitions and focus",
                p("Every interactive element (links, buttons, summaries, fields, labels, and the button, tab, option, menuitem and switch roles) transitions its colours, opacity, shadow and transforms by default, at the motion duration and easing. Reduced motion cuts it. Anything else that changes with state names <code>transition</code>."),
                p("Focus: buttons, links and checkable controls get a 2px accent ring on <code>:focus-visible</code>. A text field draws the ring over its own border, so a border class can't hide it, and a field box (<code>cursor-text</code>) draws it on the box while its bare input draws none."),
                p("Hover to see the fade, then press Tab to walk the ring along the toolbar."), *live("motion.html", STATE_DEMOS["motion"])),
        section("indicators", "Indicators", p("An indicator follows the state it shows. A caret turns over when its disclosure or menu opens: put <code>group</code> on the <code>details</code> or on the wrapper holding the button and its popover."), p("Open each row: its caret turns with it."),
                *live("indicators.html", STATE_DEMOS["indicators"])),
    ])
    return doc_page("states.html", "States and variants", art)

def materials_page():
    mm = _m("packages/core/generated/theme/theme.materials.manifest.json")
    rows = [[f"<code>material-{k}</code>", E(v)] for k, v in mm["materials"].items()]
    toc = [("materials", "Materials"), ("reliefs", "Parts"), ("glass", "Glass and the lens"), ("backdrops", "Backdrops")]
    art = "\n        ".join([
        page_head("Docs", "Materials",
                  "A material is how a region is painted: flat, lit, frosted, clear glass or outlined. It never changes a length, so switching material moves nothing. Set it once on a region; every part inside paints itself by what it is."),
        section("materials", "Materials", table(["Class", "What it does"], rows), p("The same form in each material, over a dot grid so you can see what each does with what is behind it. Hover and press the buttons."), *live("materials.html", MATERIAL_DEMOS["materials"], role_demo=True, frame="relative overflow-hidden")),
        section("reliefs", "Parts", p(_plain(mm["usage"])), p("One physical panel, each part labelled with its relief."),
                *live("reliefs.html", MATERIAL_DEMOS["reliefs"], role_demo=True)),
        section("glass", "Glass and the lens", p(_plain(mm["materials"]["glass"])), p(_plain(mm["glass"]["lens"])),
                *live("glass.html", MATERIAL_DEMOS["glass"], role_demo=True),
                code("lens.html", "HTML", '<div class="material-glass relief-ground lens rounded-md">…</div>\n<!-- the page provides the filter and sets data-lens="on" on <html> where the engine can draw it;\n     on this site, site.js does both -->'),
                callout("note", "Only Chromium applies an SVG filter behind an element. Elsewhere glass keeps its blur, so text over it must read without the lens.")),
        section("backdrops", "Backdrops", p("Glass needs something behind it to bend. <code>bg-dots</code> paints a dot grid in <code>currentColor</code>, spaced by <code>bg-dots-xs</code>, <code>-sm</code>, <code>-md</code> or <code>-lg</code>: the showcase sets its materials on one."),
                *live("backdrops.html", MATERIAL_DEMOS["backdrops"], role_demo=True)),
    ])
    return doc_page("materials.html", "Materials", art)

# ---------------------------------------------------------------- component docs
def classes_of(snippet):
    """The utility classes a snippet uses, sorted (Phosphor's icon classes left out)."""
    found = {c for cls in re.findall(r'class="([^"]+)"', snippet) for c in cls.split() if not c.startswith("ph")}
    return sorted(found)


def ALT_PAGE(slug):
    return f"c-{slug}.html" if any(x["slug"] == slug for x in COMPONENTS) else f"p-{slug}.html"

def ALT_NAME(slug):
    return next((x["name"] for x in COMPONENTS + PATTERNS if x["slug"] == slug), slug)

def component_page(c, prefix="c"):
    name = f"{prefix}-{c['slug']}.html"
    built = c.get("components", []) or c.get("patterns", [])
    cx = contract_extras(c["slug"]) if prefix == "c" else {"alternatives": [], "donts": []}
    toc_items = ([("example", "Example"), ("usage", "Usage")] + ([("instead", "Use instead")] if cx["alternatives"] else [])
                 + ([("donts", "Don't")] if cx["donts"] else []) + ([("built-from", "Built from")] if built else []) + [("classes", "Classes")])
    extras = c.get("examples", [])
    all_html = c["html"] + "".join(x["html"] for x in extras)
    chips = " ".join(f'<a href="{class_page_of(k.split(":")[-1])}#{class_id(k.split(":")[-1])}" class="inline-flex items-center w-fit h-6 px-2.5 rounded-full bg-neutral-2 border border-neutral-6 hover:border-accent-1-7 no-underline fg-neutral-12 text-sm font-mono tabular-nums whitespace-nowrap transition-colors">{E(k)}</a>' for k in classes_of(all_html))
    def example(sid, label, html_, summary=None):
        return section(sid, label, *([p(summary)] if summary else []),
            f"""<div data-example class="tier-product p-6 rounded-md border border-neutral-4 bg-neutral-1">
{html_}
          </div>""",
            code(f"{c['slug']}-{sid}.html" if sid != "example" else f"{c['slug']}.html", "HTML", html_))
    use = "\n".join(f'            <li class="flex items-first-line gap-1"><i class="icon ph ph-check fg-success-11"></i><span>{t}</span></li>' for t in c["use"])
    avoid = "\n".join(f'            <li class="flex items-first-line gap-1"><i class="icon ph ph-x fg-danger-11"></i><span>{t}</span></li>' for t in c["avoid"])
    art = "\n        ".join([
        page_head(c["group"], c["name"], c["summary"]),
        example("example", "Example", c["html"]),
        *[example(x["id"], x["label"], x["html"], x.get("summary")) for x in extras],
        section("usage", "Usage",
            f"""<div class="grid grid-cols-1 md:grid-cols-2 gap-3">
            <div class="flex flex-col gap-1"><span class="text-sm font-semibold fg-success-11">Use</span><ul role="list" class="flex flex-col gap-3 text-base max-w-text">
{use}
            </ul></div>
            <div class="flex flex-col gap-1"><span class="text-sm font-semibold fg-danger-11">Avoid</span><ul role="list" class="flex flex-col gap-3 text-base max-w-text">
{avoid}
            </ul></div>
          </div>""",
        ),
        *([section("instead", "Use instead",
            p("When one of these fits better, use it instead."),
            '<ul role="list" class="flex flex-col gap-3 max-w-text">' + "".join(
                f'<li class="flex flex-col gap-1"><a href="{ALT_PAGE(a["use"])}" class="inline-flex items-center gap-0.5 w-fit text-base font-medium no-underline fg-accent-1-11 hover:fg-accent-1-12 transition-colors"><span>{ALT_NAME(a["use"])}</span><i class="icon ph-bold ph-arrow-right p-0.5"></i></a><span class="text-sm fg-neutral-11">When {E(a["when"])}.{(" " + E(a["why"])) if a.get("why") else ""}</span></li>'
                for a in cx["alternatives"]) + "</ul>")] if cx["alternatives"] else []),
        *([section("donts", "Don't",
            p("Each is drawn as it would render, with why it's wrong and what to use instead."),
            "\n".join(f'''<div data-dont class="flex flex-col gap-3">
            <div class="tier-product p-6 rounded-md border border-dashed border-danger-6 bg-neutral-2">{d["html"]}</div>
            <div class="flex items-first-line gap-1 text-base"><i class="icon ph-bold ph-x-circle fg-danger-11"></i><div class="flex flex-col gap-1"><span class="text-base font-medium">{E(d["label"])}</span><span class="text-sm fg-neutral-11">{E(d["why"])}{f' Use <a href="{ALT_PAGE(d["instead"])}">{ALT_NAME(d["instead"])}</a> instead.' if d.get("instead") else ""}</span></div></div>
          </div>''' for d in cx["donts"]))] if cx["donts"] else []),
        *([section("built-from", "Built from",
            p(f"The components{' and patterns' if c.get('patterns') else ''} this {({'b': 'block', 'w': 'widget'}).get(prefix, 'pattern')} puts together. Each page has the parts on their own, with what to use them for."),
            '<div class="flex flex-wrap gap-2">' + " ".join(
                f'<a href="c-{s}.html" class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full bg-neutral-2 border border-neutral-6 hover:border-accent-1-7 no-underline fg-neutral-12 text-sm whitespace-nowrap transition-colors"><i class="icon ph {cc["icon"]} fg-accent-1-11 size-6 p-1.5 -ms-px"></i><span>{cc["name"]}</span></a>'
                for s in c.get("components", []) for cc in COMPONENTS if cc["slug"] == s) + " ".join(
                f'<a href="p-{s}.html" class="inline-flex items-center w-fit h-6 ps-0 pe-2.5 rounded-full bg-neutral-2 border border-neutral-6 hover:border-accent-1-7 no-underline fg-neutral-12 text-sm whitespace-nowrap transition-colors"><i class="icon ph {pp["icon"]} fg-accent-1-11 size-6 p-1.5 -ms-px"></i><span>{pp["name"]}</span></a>'
                for s in c.get("patterns", []) for pp in PATTERNS if pp["slug"] == s) + "</div>")] if built else []),
        section("classes", "Classes",
            p(f"Every class in the examples, {len(classes_of(all_html))} in all. Each one links to its declarations in <a href=\"classes.html\">Classes</a> or <a href=\"roles.html\">Role classes</a>."),
            f'<div class="flex flex-wrap gap-2">{chips}</div>',
        ),
    ])
    return doc_page(name, c["name"], art, toc_items)


def entry_extras(x):
    """What a registry entry records beyond its prose: the release it shipped in, whether its examples carry a script,
    and the recipes whose whole recipe one of its elements already uses."""
    all_html = x["html"] + "".join(e["html"] for e in x.get("examples", []))
    stacks = [set(c.split()) for c in re.findall(r'class="([^"]*)"', all_html)]
    recipes = {c["class"]: set(c["recipe"].split()) for c in _m("packages/core/generated/nowind.recipes.manifest.json")["classes"]}
    return {"since": x.get("since"), "scripted": "<script" in all_html,
            "recipes": sorted(k for k, r in recipes.items() if any(r <= st for st in stacks))}


def kind_index(items, prefix, name, intro):
    groups = []
    for g in dict.fromkeys(x["group"] for x in items):
        cards = "\n".join(
            f"""            <a href="{prefix}-{x['slug']}.html" class="flex flex-col gap-1 min-w-0 p-6 rounded-md border border-neutral-4 hover:border-accent-1-7 hover:bg-accent-1-4 no-underline fg-neutral-12 transition-colors">
              <span class="inline-flex items-center gap-1 text-base font-semibold"><i class="icon ph {x['icon']} fg-accent-1-11"></i><span>{x['name']}</span></span>
              <span class="text-sm fg-neutral-11 break-words">{x['summary']}</span>
            </a>""" for x in items if x["group"] == g)
        sid = g.lower().replace(" ", "-")
        groups.append((sid, g, f'<div class="grid grid-cols-1 md:grid-cols-2 gap-3">\n{cards}\n          </div>'))
    page = f"{name.lower()}-index.html"
    art = "\n        ".join([page_head(name, name, intro)] + [section(sid, g, body) for sid, g, body in groups])
    return doc_page(page, name, art, [(sid, g) for sid, g, _ in groups], wide=True)


def patterns_index():
    return kind_index(PATTERNS, "p", "Patterns", f"{len(PATTERNS)} patterns, each a task (sign in, change a setting, filter a list) put together from the components, in one snippet of HTML built only from Nowind utility classes. Every page links the components it uses.")


def blocks_index():
    return kind_index(BLOCKS, "b", "Blocks", f"{len(BLOCKS)} blocks, each a whole section of a page (a hero, a footer, an app shell) built from the components and patterns, in one snippet of HTML built only from Nowind utility classes. Every page links what it is built from.")


def widgets_index():
    return kind_index(WIDGETS, "w", "Widgets", f"{len(WIDGETS)} widgets, each a glanceable card (the weather, a metric, a calendar) at three sizes, small, medium and large, drawn from its component trees in packages/patterns/widgets/. Every page shows the three sizes and links the components it uses.")


def components_index():
    groups = []
    for g in dict.fromkeys(c["group"] for c in COMPONENTS):
        cards = "\n".join(
            f"""            <a href="c-{c['slug']}.html" class="flex flex-col gap-1 min-w-0 p-6 rounded-md border border-neutral-4 hover:border-accent-1-7 hover:bg-accent-1-4 no-underline fg-neutral-12 transition-colors">
              <span class="inline-flex items-center gap-1 text-base font-semibold"><i class="icon ph {c['icon']} fg-accent-1-11"></i><span>{c['name']}</span></span>
              <span class="text-sm fg-neutral-11 break-words">{c['summary']}</span>
            </a>""" for c in COMPONENTS if c["group"] == g)
        sid = g.lower().replace(" ", "-")
        groups.append((sid, g, f'<div class="grid grid-cols-1 md:grid-cols-2 gap-3">\n{cards}\n          </div>'))
    art = "\n        ".join(
        [page_head("Components", "Components",
                   f"{len(COMPONENTS)} components, each a single snippet of HTML built only from Nowind utility classes. Every page shows the component live, its code to copy, when to use it and the classes it uses.")]
        + [section(sid, g, body) for sid, g, body in groups])
    return doc_page("components-index.html", "Components", art, [(sid, g) for sid, g, _ in groups], wide=True)

SIZE_RE = re.compile(r"text-(xs|sm|base|lg|xl|[2-6]xl)")


_RAW_SOURCES = None  # set by --lint-file: the pages before the defaults are expanded, for defaults_gap_audit
_FILE_SOURCES = None  # set by --lint-file: (path, html) pairs checked in place of the examples
_LINKED = None  # set by --lint-file: {path: the opt-in packs (roles, shorthands, recipes) its <link>s load}


def named_to_numeric(body):
    """An author's named space step (p-md) is an alias of a numeric one (p-6): the lint reads it as that step."""
    steps = {k: v for k, v in re.findall(r"--space-([\w]+): calc\(([\d.]+) \* var\(--F\)\)", open(os.path.join(ROOT, "packages/core/generated", "theme", "theme.space.css")).read())}
    num = lambda m: ("%g" % (float(steps[m.group(3)]) * 4))
    pat = re.compile(r"(?<![\w-])(-?(?:p|m)[trblxyse]?|space-y|gap|gap-x|gap-y|scroll-mt|scroll-pt)(-)(" + "|".join(steps) + r")(?![\w-])")
    return re.sub(r'class="([^"]*)"', lambda c: 'class="' + pat.sub(lambda m: f"{m.group(1)}-{num(m)}", c.group(1)) + '"', body)


def example_sources():
    """(where, html) for every component snippet and every showcase block that is not a role demo."""
    if _FILE_SOURCES is not None:
        return _FILE_SOURCES
    out = [(f"{src} {c['slug']} {x['id']}", x["html"]) for c, _, src in ITEMS for x in [{"id": "example", "html": c["html"]}] + c.get("examples", [])]
    out += [(f"apps/docs/build/templates.py states {k}", STATE_DEMOS[k]) for k in ("breakpoints", "containers")]
    page = open(site_file("components.html")).read()
    body = 'md:col-span-9 min-w-0 flex flex-col gap-4">'
    for m in re.finditer(r'<section id="([^"]+)"(.*?)\n  </section>', page, flags=re.S):
        sec = m.group(0)
        if "data-role-demo" not in sec[:80] and body in sec:
            out.append((f"apps/docs/components.html #{m.group(1)}", sec[sec.index(body) + len(body):]))
    return out


def type_audit():
    """Check every text-bearing element in the examples against the size contract in theme.type-roles.manifest.json
    (sizeContract). Each element gets a kind from its tag, role, classes and content; its effective size (its own
    text-* class, else the nearest ancestor's, else text-base) must be the kind's size. Returns (findings, unclassified)."""
    VOID = {"input", "img", "br", "hr", "meta", "link", "source", "wbr", "col"}
    WANT = {"inline": set(), "navigation": {"base"}, "control": {"base"}, "code cell": {"xl"}, "option label": {"base"}, "cell": {"base"}, "header": {"sm"}, "label": {"sm"}, "supporting": {"sm"}, "link": {"base", "sm"},
            "body": {"base"}, "title": {"lg"}, "page title": {"2xl"}, "section heading": {"3xl"}, "byline": {"base"}, "display headline": {"5xl"}, "dialog title": {"lg"}, "badge": {"sm"}, "count": {"xs"}, "keycap": {"sm"}, "kicker": {"xs"}, "figure": {"2xl", "3xl", "4xl", "5xl"}, "widget figure": {"2xl", "3xl", "5xl"}}

    class Node:
        def __init__(self, tag, attrs, parent):
            self.tag, self.attrs, self.parent = tag, attrs, parent
            self.toks = (attrs.get("class") or "").split()
            self.own = next((m.group(1) for t in self.toks for m in [SIZE_RE.fullmatch(t)] if m), None)
            self.text, self.kids = "", []
        def ancestors(self):
            n = self.parent
            while n: yield n; n = n.parent
        def eff(self):
            return self.own or next((a.own for a in self.ancestors() if a.own), None) or "base"
        def alltext(self):
            return self.text + "".join(k.alltext() for k in self.kids)
        def has(self, pred):
            return any(pred(k) or k.has(pred) for k in self.kids)

    def iter_text(n):
        for k in n.kids:
            if k.text.strip() and "icon" not in k.toks: yield k
            yield from iter_text(k)

    def is_control(n):
        role = n.attrs.get("role", "")
        sized = bool(SIZED_CLASSES & set(n.toks)) and n.tag in ("a", "button", "div", "td", "input")
        return n.tag in ("button", "select", "summary", "textarea", "input") or role in ("tab", "option", "menuitem") or sized or "cursor-text" in n.toks

    def kind(n):
        if any(is_control(a) or a.tag == "kbd" for a in n.ancestors()): return None  # text inside a control or keycap is the control's
        if n.tag == "kbd": return "keycap"
        if any(a.tag == "th" for a in n.ancestors()) and n.tag == "input" and n.attrs.get("type") in ("checkbox", "radio"): return None  # a select-all check has no text to size
        if any(a.tag == "th" for a in n.ancestors()) and is_control(n): return "header"  # a sort button is the header's text
        if n.tag == "th" and not n.text.strip() and n.has(is_control): return None  # its button carries the kind
        if "sr-only" in n.toks: return None  # visually hidden: no size to check
        if n.tag == "input" and "aspect-square" in n.toks: return "code cell"  # one digit of a one-time code, read at a glance
        if "font-display" in n.toks and n.tag in ("h1", "h2") and n.attrs.get("id") and any(a.tag == "hgroup" or a.tag == "section" and a.attrs.get("aria-labelledby") == n.attrs["id"] for a in n.ancestors()): return "display headline"  # a hero's headline (in a section labelled by it, or a Heading's hgroup)
        if "font-display" in n.toks and any(a.tag == "section" and "@container" in a.toks and "overflow-clip" in a.toks for a in n.ancestors()): return "widget figure"  # a widget may lead with its one figure at the display size
        if "font-display" in n.toks: return "figure"
        if "uppercase" in n.toks: return "kicker"
        if is_control(n):
            field = n.tag in ("input", "textarea", "select") or "cursor-text" in n.toks or n.has(lambda k: k.tag in ("input", "textarea", "select"))
            return "control" if field or n.alltext().strip() else None  # an icon-only button has no text to size
        if n.has(is_control) and any(t.startswith("bg-") for t in n.toks) and not n.text.strip() and "rounded-full" not in n.toks: return "control"  # a menu or popover of controls (a chip holding a remove button is a badge)
        if n.tag == "th": return "header"
        if n.tag == "td": return "cell"
        if n.tag == "label" and "rounded-full" in n.toks and n.has(lambda k: k.tag == "input"): return "badge"  # a chip: a pill holding a hidden check
        if n.tag == "label" and n.has(lambda k: k.tag == "input" and k.attrs.get("type") in ("checkbox", "radio")): return "option label"
        if n.tag in ("label", "legend", "dt") and not n.text.strip(): return None  # a wrapper: its text children carry the kinds
        if n.tag in ("label", "legend", "dt") or (n.tag == "dl" and n.own): return "label"
        if "rounded-full" in n.toks and {"size-nested", "size-6"} & set(n.toks) and n.alltext().strip(): return "count"
        if "rounded-full" in n.toks and n.alltext().strip(): return "badge"
        if n.tag == "h1": return "page title" if "text-2xl" in n.toks else None  # an app page's title at text-2xl; any other page heading takes the heading roles, not a surface title
        if n.attrs.get("role") == "heading" and n.attrs.get("aria-level") == "1": return "page title"  # a page's own title drawn as a span (Text variant page)
        if n.tag == "h2" and n.attrs.get("id") and any(a.tag == "hgroup" or a.tag == "section" and a.attrs.get("aria-labelledby") == n.attrs["id"] for a in n.ancestors()): return "section heading"  # names a whole section of a page (or heads one, in a Heading's hgroup)
        if n.tag in ("h2", "h3", "h4"):
            return "dialog title" if any(a.tag == "dialog" or a.attrs.get("role") == "dialog" for a in n.ancestors()) else "title"
        if n.tag == "p": return "body"
        navlist = lambda a: a.tag in ("ol", "ul") and any(b.tag == "nav" for b in a.ancestors())
        if any(navlist(a) for a in n.ancestors()): return None  # links and items in a navigation list take the list's size
        if navlist(n): return "navigation"
        if n.tag in ("span", "div", "li", "ol", "ul", "a") and n.alltext().strip():
            if n.parent and n.parent.text.strip(): return None  # inline in a sentence: takes the sentence's size
            if n.attrs.get("role") != "tooltip" and "popover" in n.attrs and not n.text.strip() and not any(t.startswith("text-") for t in n.toks) and n.has(lambda k: k.tag in ("p", "form", "section", "article")): return None  # a panel of components: its parts carry their own sizes
            if n.attrs.get("role") == "tooltip" or (("absolute" in n.toks or any(t.startswith("anchor-") for t in n.toks)) and any(t.startswith("bg-") for t in n.toks)): return "supporting"
            if any(a.tag == "figcaption" for a in n.ancestors()) and "font-semibold" in n.toks: return "byline"  # who said it: a name at the body size, set apart by weight
            if "font-semibold" in n.toks or "font-bold" in n.toks: return "title"
            prev = n.parent.kids[n.parent.kids.index(n) - 1] if n.parent and n.parent.kids.index(n) > 0 else None
            if prev is not None and "text-lg" in n.toks and "items-baseline" in n.parent.toks and ({"font-medium", "font-semibold"} & set(prev.toks)) and "text-lg" in prev.toks: return "title"  # a value trailing a title on its line at the title's size (a plan's price) reads as part of the title
            if "font-medium" in n.toks and (n.tag == "span" or "justify-between" in n.toks):
                sib = n.parent.kids[n.parent.kids.index(n) + 1] if n.parent and n.parent.kids.index(n) + 1 < len(n.parent.kids) else None
                if sib is not None and sib.tag in ("span", "p") and not sib.kids: return "title"  # heads a line of detail: a toast or item title
                return "label"  # names a group or a meter, as a field label does
            if n.tag == "a" and "href" in n.attrs:  # a link: standing alone at the body size, inline (underlined) at the size around it
                return None if "underline" in n.toks and not n.own else "link"
            if any(re.fullmatch(r"fg-[a-z]+(-\d)?-(8|11)", t) for t in n.toks): return "supporting"
            if n.own: return "body"
        return None

    findings, unclassified = [], []
    for where, html_ in example_sources():
        nodes = []
        class P(HTMLParser):
            def __init__(self): super().__init__(); self.cur = None
            def handle_starttag(self, tag, attrs):
                n = Node(tag, dict(attrs), self.cur); nodes.append(n)
                if self.cur: self.cur.kids.append(n)
                if tag not in VOID: self.cur = n
            def handle_data(self, d):
                if self.cur: self.cur.text += d
            def handle_endtag(self, tag):
                n = self.cur
                while n and n.tag != tag: n = n.parent
                if n: self.cur = n.parent
        P().feed(html_)
        for n in nodes:
            if "scope" in n.toks or any("scope" in a.toks for a in n.ancestors()):
                continue  # a scope sets its own base size: sizes inside it are relative to that base
            if "items-first-line" in n.toks:  # its icons are one line of the row's size tall: that size must be its first line's
                first = next((d for d in iter_text(n) if "icon" not in d.toks), None)
                if first is not None and first.eff() != n.eff():
                    findings.append((where, "items-first-line row", n.eff(), first.eff(), f"<{n.tag} class=\"{' '.join(n.toks)[:70]}\">"))
                continue
            k = kind(n)
            label = f"<{n.tag} class=\"{' '.join(n.toks)[:70]}\">"
            if k and n.eff() not in WANT[k]:
                findings.append((where, k, n.eff(), "/".join(sorted(WANT[k])), label))
            elif not k and n.own and n.parent and n.parent.text.strip():
                if n.own != n.parent.eff(): findings.append((where, "inline", n.own, n.parent.eff(), label))
            elif not k and n.own and not any(is_control(a) for a in n.ancestors()):
                unclassified.append((where, n.own, label))
    return findings, unclassified


def parse_tree(html_):
    """A light element tree: nodes with tag, attrs, classes, direct text, parent and children."""
    VOID = {"input", "img", "br", "hr", "meta", "link", "source", "wbr", "col"}

    class Node:
        def __init__(self, tag, attrs, parent):
            self.tag, self.attrs, self.parent = tag, attrs, parent
            self.toks = (attrs.get("class") or "").split()
            self.text, self.kids = "", []
        def ancestors(self):
            n = self.parent
            while n: yield n; n = n.parent
        def alltext(self):
            return self.text + "".join(k.alltext() for k in self.kids)

    nodes = []

    class P(HTMLParser):
        def __init__(self): super().__init__(); self.cur = None
        def handle_starttag(self, tag, attrs):
            n = Node(tag, {k: (v or "") for k, v in attrs}, self.cur); nodes.append(n)
            if self.cur: self.cur.kids.append(n)
            if tag not in VOID: self.cur = n
        def handle_data(self, d):
            if self.cur: self.cur.text += d
        def handle_endtag(self, tag):
            n = self.cur
            while n and n.tag != tag: n = n.parent
            if n: self.cur = n.parent
    P().feed(html_)
    return nodes


def paint_audit():
    """Check every palette class in the examples against the paint contract (paintContract in
    packages/core/src/theme/theme.colors.manifest.json): each class's step must suit its job (fill, border, text, icon), and text and
    icons on a solid fill take that palette's contrast token. Returns a list of (where, rule, problem, element)."""
    PAL = r"(neutral|accent-\d|danger|warning|success|info)"
    CLS = re.compile(rf"(?:([a-z-]+):)?(bg|fg|border(?:-[trblsexy])?)-{PAL}-(a?\d+|contrast)")
    WB = re.compile(r"(?:([a-z-]+):)?(bg|fg)-(white|black)")
    num = lambda st: int(st.lstrip("a"))
    def base_bg(n):
        """The base (unvariant) fill class on n, as (palette, step) or ("wb", colour)."""
        for t in n.toks:
            m = CLS.fullmatch(t)
            if m and not m.group(1) and m.group(2) == "bg": return (m.group(3), m.group(4))
            m = WB.fullmatch(t)
            if m and not m.group(1) and m.group(2) == "bg": return ("wb", m.group(3))
        return None
    out = []
    for where, html_ in example_sources():
        for n in parse_tree(html_):
            label = f"<{n.tag} class=\"{' '.join(n.toks)[:70]}\">"
            icon = n.tag == "i" or "icon" in n.toks
            surface = next((b for b in (base_bg(a) for a in [n, *n.ancestors()]) if b), None)
            plain = surface and surface[0] != "wb" and not surface[1].startswith("a")
            # A chosen row turns solid, so quiet text inside it must take the row's colour (opacity-70), not its own grey.
            turns = next((a for a in n.ancestors() if any(re.fullmatch(r"(selected|current|pressed):bg-[a-z]+(-\d)?-9", x) for x in a.toks)), None)
            if turns and not any(base_bg(a) for a in [n, *n.ancestors()][:[n, *n.ancestors()].index(turns)]):
                own = [x for x in n.toks if re.fullmatch(r"fg-(neutral|accent-\d)-\d+", x)]
                if own: out.append((where, "on-state", f"{own[0]} inside an element that turns solid when chosen (use opacity-70, which follows its colour)", label))
            inverse = plain and num(surface[1]) >= 11
            solid = plain and num(surface[1]) in (9, 10)
            ring = "rounded-full" in n.toks and "border-2" in n.toks
            for t in n.toks:
                m = CLS.fullmatch(t)
                if not m: continue
                variant, prop, pal, st = m.groups()
                prop = prop.split("-")[0]
                if st == "contrast": continue
                k, alpha = num(st), st.startswith("a")
                if prop == "bg":
                    ok = k <= 5 if alpha else (k <= 5 or k in (9, 10))
                    if not ok and k >= 11 and not alpha:
                        ok = any(re.fullmatch(rf"fg-{PAL}-(1|2|contrast)|fg-(white|black)", x) for x in n.toks) or not n.alltext().strip()
                    if not ok: out.append((where, "step-by-job", f"fill {t} (fills take 1–5, 9–10, a1–a5; 11–12 only as an inverse surface with fg 1–2)", label))
                elif prop == "border":
                    frame = any(re.fullmatch(r"rounded-(md|lg|xl)|border-[btyse]", x) for x in n.toks)
                    ok = (5 <= k <= 8) or (k <= 2 and not alpha and ring) or (k in (2, 3) and not alpha and frame)
                    if not ok: out.append((where, "step-by-job", f"border {t} (borders take 5–8; 2 or 3 on a container or a rule; 1–2 only as a cut-out ring)", label))
                else:
                    ok = k >= 6 if icon else (k in (8, 11, 12) or (k <= 2 and (inverse or bool(variant))))
                    if not ok: out.append((where, "step-by-job", f"{'icon' if icon else 'text'} {t} ({'icons take 6–12' if icon else 'text takes 11–12, 8 when quiet, 1–2 on an inverse surface'})", label))
                    if solid and not variant and surface[0] != pal and (icon or n.alltext().strip()):
                        out.append((where, "on-solid", f"{t} on a solid {surface[0]}-{surface[1]} fill (use fg-{surface[0]}-contrast, fg-white or fg-black)", label))
    return out


def behaviour_audit():
    """Check the behaviour contract's static rule (packages/core/src/theme/theme.behaviour.manifest.json, variant-attribute): an element
    with an on-state variant carries the attribute or element that fires it, so the variant can ever apply.
    Returns a list of (where, rule, problem, element)."""
    FIELDS = ("input", "select", "textarea")
    def has_desc(n, pred):
        return any(pred(k) or has_desc(k, pred) for k in n.kids)
    NEEDS = {
        "pressed": ("aria-pressed", lambda n: "aria-pressed" in n.attrs),
        "selected": ("aria-selected or role tab, option, row or gridcell", lambda n: "aria-selected" in n.attrs or n.attrs.get("role") in ("tab", "option", "row", "gridcell")),
        "current": ("aria-current, or a link", lambda n: "aria-current" in n.attrs or n.tag == "a"),
        "expanded": ("aria-expanded", lambda n: "aria-expanded" in n.attrs),
        "open": ("details, dialog or popover", lambda n: n.tag in ("details", "dialog") or "popover" in n.attrs),
        "invalid": ("a field, or aria-invalid", lambda n: n.tag in FIELDS or "aria-invalid" in n.attrs),
        "has-invalid": ("a field inside", lambda n: has_desc(n, lambda k: k.tag in FIELDS)),
        "disabled": ("a control that can be disabled, or aria-disabled", lambda n: n.tag in ("button", "fieldset", "option", "optgroup") + FIELDS or "aria-disabled" in n.attrs),
        "has-checked": ("a checkbox or radio inside", lambda n: has_desc(n, lambda k: k.tag == "input" and k.attrs.get("type") in ("checkbox", "radio"))),
    }
    out = []
    for where, html_ in example_sources():
        for n in parse_tree(html_):
            seen = set()
            for t in n.toks:
                v = t.split(":")[0] if ":" in t else None
                if v in NEEDS and v not in seen:
                    seen.add(v)
                    what, ok = NEEDS[v]
                    if not ok(n):
                        out.append((where, "variant-attribute", f"{v}: variants without {what}, so they never apply", f"<{n.tag} class=\"{' '.join(n.toks)[:70]}\">"))
    return out


def geometry_audit():
    """Check every part in the examples against the geometry contract (geometryContract in
    packages/core/src/theme/theme.geometry.manifest.json): each part gets a kind, and its height, padding, gap and corner classes must be
    the kind's. Returns a list of (where, kind, problem, element)."""
    H = lambda t: re.fullmatch(r"h-(control|nested|full|header|[0-9.]+)|size-(control|nested|[0-9.]+)|min-h-.+|control-(square-)?(sm|lg)", t)
    PAD = lambda t: re.fullmatch(r"p[xytbse]?-[a-z0-9]+", t)
    GAP = lambda t: re.fullmatch(r"gap-[a-z0-9-]+", t) and not t.startswith(("gap-x-", "gap-y-"))
    RAD = lambda t: re.fullmatch(r"rounded(-[a-z]+)?|rounded-control-(sm|lg)|rounded-\d+(\.5)?", t) and not re.fullmatch(r"rounded-[se]-.+|rounded-[tblr]+-.+", t)

    def is_ctrl(n):
        return n.tag in ("button", "select", "summary") or n.attrs.get("role") in ("tab", "option", "menuitem") or (n.tag == "a" and bool((SIZED_CLASSES | {"h-full"}) & set(n.toks)))

    def kind(n):
        t, toks, role = n.tag, set(n.toks), n.attrs.get("role", "")
        if any(a.tag == "kbd" for a in n.ancestors()): return None
        if "scope" in toks or any("scope" in a.toks for a in n.ancestors()): return None
        if t == "kbd": return "keycap"
        if "border-2" in toks and toks & LADDER["md"]["h"] and role in ("group", "toolbar"): return "control box"
        if is_ctrl(n) and {"p-0", "border-0"} <= toks: return None  # a bare slot (select, selectedcontent) inside a field box: the box owns the geometry
        if is_ctrl(n) and any(a.tag in ("th", "td") for a in n.ancestors()) and not toks & SIZED_CLASSES: return "control in a cell"
        if is_ctrl(n):
            if {"px-0", "border-0", "bg-transparent"} <= toks and t in ("button", "summary"): return "text trigger"
            if "h-full" in toks: return "item in a control box"
            if toks & SMALL_CLASSES: return "small control"
            for z in ("sm", "lg"):
                if toks & (LADDER[z]["h"] | LADDER[z]["sq"]): return f"control {z}"
            if t == "summary" and not toks & (LADDER["md"]["h"] | LADDER["md"]["sq"]): return None  # a disclosure row, not a control
            if role == "tab" or "border-b-2" in toks: return "tab"
            return "control"
        if "cursor-text" in toks or (t not in ("td", "th") and toks & LADDER["md"]["h"] and any(k.tag in ("input", "select", "textarea") for k in n.kids)): return "field box"
        if "rounded-full" in toks and n.alltext().strip() and not toks & SQUARE_CLASSES: return "badge"
        if "rounded-full" in toks and toks & SQUARE_CLASSES: return "round marker"
        if "popover" in n.attrs or ("absolute" in toks and "rounded-md" in toks): return "tooltip" if "bg-neutral-12" in toks else "popover"
        if t == "dialog" or role == "dialog": return "dialog"
        if role in ("status", "alert"):
            if "bg-neutral-12" in toks: return "toast"
            return "alert" if any(re.fullmatch(r"bg-[a-z]+-3", x) for x in toks) else None
        if t == "label" and "rounded-sm" in toks and "border" in toks: return "option card"
        if t in ("div", "article", "section", "form") and "border" in toks and any(re.fullmatch(r"rounded-(xs|sm|md|lg|xl)", x) for x in toks) and any(PAD(x) for x in toks) and not role and not "border-dashed" in toks: return "card"
        return None

    # kind: (allowed height, allowed padding, allowed gap, allowed corner); None means any, "" means none allowed
    RULES = {
        "control": (LADDER["md"]["h"] | LADDER["md"]["sq"], LADDER["md"]["pad"], LADDER["md"]["gap"] | {"gap-gutter"}, {"rounded-sm", "rounded-full", "rounded-none"}),
        "text trigger": ({"h-control", "h-8"}, {"px-0"}, {"gap-gutter-half", "gap-0.5"}, {"rounded-xs"}),
        "tab": ({"h-control", "h-8"}, LADDER["md"]["pad"] | {"px-control"}, {"gap-gutter", "gap-1"}, {"rounded-none", "rounded-t-sm"}),
        "control in a cell": (None, set(), {"gap-gutter-half", "gap-0.5"}, set()),
        "field box": (LADDER["md"]["h"], LADDER["md"]["pad"] | {"pe-0"}, LADDER["md"]["gap"] | {"gap-gutter"}, {"rounded-sm"}),
        "small control": (SMALL_CLASSES, LADDER["xs"]["pad"], LADDER["xs"]["gap"] | {"gap-gutter-half"}, {"rounded-inner", "rounded-xs", "rounded-full"}),
        **{f"control {z}": (LADDER[z]["h"] | LADDER[z]["sq"], LADDER[z]["pad"], LADDER[z]["gap"] | {"gap-gutter"}, LADDER[z]["r"] | {"rounded-full"}) for z in ("sm", "lg")},  # the corner tracks the height
        "item in a control box": ({"h-full"}, LADDER["xs"]["pad"] | {"ps-0", "pe-0", "ps-1", "pe-1", "pe-3.5", "px-3.5"}, {"gap-gutter-half", "gap-0", "gap-0.5"}, {"rounded-inner"}),
        "control box": (LADDER["md"]["h"], set(), set(), {"rounded-sm"}),
        "badge": (SMALL_CLASSES - {"size-6", "size-nested"}, {"px-nested", "px-2.5", "ps-0", "pe-0", "pe-2.5", "ps-2.5", "px-2"}, set(), {"rounded-full"}),
        "round marker": (SQUARE_CLASSES, {"p-0"}, None, {"rounded-full"}),
        "keycap": ({"h-nested", "h-6"}, {"px-1"}, set(), {"rounded-2xs", "rounded-3"}),
        "card": (None, {"p-6", "p-0"}, set(), {"rounded-md"}),  # no gap: a card's parts stack with space-y-* or their own padding
        "option card": (None, {"p-4"}, {"gap-4"}, {"rounded-sm"}),
        "popover": (None, {"p-inset"}, None, {"rounded-md"}),
        "tooltip": (None, {"py-2", "px-3"}, None, {"rounded-sm"}),
        "alert": (None, {"p-3"}, {"gap-3", "gap-1"}, {"rounded-md"}),
        "toast": (None, {"p-3"}, {"gap-3"}, {"rounded-md"}),
        "dialog": (None, {"p-8", "p-inset"}, {"gap-6"}, {"rounded-lg", "rounded-md"}),
    }
    REQUIRED = {"control": "h", "control sm": "h", "control lg": "h", "text trigger": "h", "tab": "h", "field box": "h", "small control": "h", "item in a control box": "h", "control box": "h", "keycap": "h", "round marker": "h", "card": "r", "popover": "r", "tooltip": "r", "alert": "r", "toast": "r", "dialog": "r", "badge": "r", "option card": "r"}
    def holds_table(a):
        return any(k.tag == "table" or holds_table(k) for k in a.kids)

    def in_table(n):
        # A cell, or a framed box (rounded and bordered) that also holds a table: its toolbar and footer belong to the table.
        return any(a.tag in ("td", "th") or (any(RAD(t) for t in a.toks) and "border" in a.toks and holds_table(a)) for a in n.ancestors())

    out = []
    for where, html_ in example_sources():
        for n in parse_tree(html_):
            k = kind(n)
            if not k: continue
            hs, ps, gs, rs = RULES[k]
            label = f"<{n.tag} class=\"{' '.join(n.toks)[:400]}\">"
            if k == "field box":
                for z in ("sm", "lg"):
                    if LADDER[z]["h"] & set(n.toks): hs, ps, gs, rs = LADDER[z]["h"], LADDER[z]["pad"], LADDER[z]["gap"] | {"gap-gutter"}, LADDER[z]["r"]  # a field box on the ladder: its corner tracks its height
            if k == "control" and any("border-2" in a.toks and a.toks for a in n.ancestors()):
                rs = rs | {"rounded-inner"}  # an item in a 2px-inset box nests its corner
            if k in ("control", "field box") and in_table(n):
                out.append((where, k, "a full-size control inside a table (a cell, or the toolbar or footer of a table's frame) (contract: the small ladder, h-7 px-3.5 or size-7 p-0 with rounded-3.5, so it sits in a py-2 row) [rule: table-control]", label))
            fams = [("height", H, hs), ("padding", PAD, ps), ("gap", GAP, gs), ("corner", RAD, rs)]
            for name, test, allowed in fams:
                have = [t for t in n.toks if test(t)]
                if allowed is None: continue
                ok = allowed | ({"py-1"} if name == "padding" and k == "control" and "min-h-8" in n.toks else set())  # a control that grows with a wrapped label keeps the label off its edges
                bad = [t for t in have if t not in ok]
                if bad: out.append((where, k, f"{name} {' '.join(bad)} (contract: {' or '.join(sorted(ok)) or 'none'})", label))
            req = REQUIRED.get(k, "")
            if "h" in req and not any(H(t) for t in n.toks) and k != "badge":
                if not (k == "badge" and n.has_btn if hasattr(n, "has_btn") else False):
                    out.append((where, k, f"no height class (contract: {' or '.join(sorted(hs))})", label))
            if k in ("control", "control sm", "control lg", "small control", "field box") and not any(re.fullmatch(r"border(-[0-9])?", t) for t in n.toks):
                out.append((where, k, "no border width (contract: border, with border-transparent where it shows none), so it sizes like the controls beside it", label))
            if "r" in req and not any(RAD(t) for t in n.toks):
                out.append((where, k, f"no corner class (contract: {' or '.join(sorted(rs))})", label))
    return out


def lint_examples():
    """Examples use regular (primitive) classes only. Returns one line per role class found in a component snippet
    or in a block of the showcase, except the showcase blocks marked data-role-demo."""
    cat = {k: t for t, rows in read_classes() for k, _ in rows}
    props = {k: {d.split(":")[0].strip() for d in v.strip("`").split(";") if ":" in d and not d.strip().startswith("--")} for _, rows in read_classes() for k, v in rows}
    MODIFIERS = {"icon", "icon-xl", "icon-line"}  # the icon cell's default box gives way to a size class (size-8 in a control), and its modifiers to the row
    variant = re.compile(r"^(hover|active|focus-visible|focus-within|selected|current|pressed|expanded|open|invalid|has-invalid|has-checked|disabled|group-hover|group-open|group-focus-within):")
    def bad(html_, where):
        out = []
        # Rules a contract's don'ts can name (the [rule: id] tag): a control with no accessible name, two primary
        # buttons side by side, a field with no label, and a dialog with no name.
        for n in parse_tree(html_):
            in_select = any(x.tag == "select" for x in n.ancestors())  # a customizable select's button takes the select's name
            if n.tag in ("button", "a") and not in_select and not n.alltext().strip() and not any(k in n.attrs for k in ("aria-label", "aria-labelledby", "title")):
                out.append(f"{where}: a <{n.tag}> with no text and no aria-label has no accessible name. Fix: an aria-label that says what it does. [rule: named-control]")
            if n.tag in ("input", "select", "textarea") and n.attrs.get("type") not in ("hidden", "submit", "button", "reset", "image") and not any(k in n.attrs for k in ("aria-label", "aria-labelledby", "title")) \
                    and not any(x.tag == "label" for x in n.ancestors()) and not (n.attrs.get("id") and re.search(rf'<label\b[^>]*\bfor="{re.escape(n.attrs["id"])}"', html_)):
                out.append(f"{where}: a <{n.tag}> with no label, aria-label or <label for> has no name; a placeholder isn't one. Fix: a visible label. [rule: labelled-field]")
            if (n.tag == "dialog" or n.attrs.get("role") in ("dialog", "alertdialog")) and not any(k in n.attrs for k in ("aria-label", "aria-labelledby")):
                out.append(f"{where}: a dialog with no aria-labelledby or aria-label has no name. Fix: point aria-labelledby at its title. [rule: named-dialog]")
            if {"flex", "inline-flex"} & set(n.toks) and not any(t.startswith(("items-", "flex-col", "h-", "min-h-", "size-")) for t in n.toks) and n.tag not in ("button", "a", "label", "summary") \
                    and n.kids and n.kids[0].tag in ("i", "span") and "icon" in n.kids[0].toks and any("icon" not in k.toks for k in n.kids[1:]):
                out.append(f"{where}: an icon leads a row of text with no alignment, so it sits at the top of the line box, not on the first line. Fix: items-first-line (and the text size on the row) for text that may wrap, items-center for one line.")
            ss = [t for t in n.toks if t.startswith(("stuck:", "snapped:"))]
            if ss and not any("scroll-state" in x.toks for x in n.ancestors()):
                out.append(f"{where}: {ss[0]} has no scroll-state container above it, so it never applies (a container can't query itself). Fix: scroll-state on the sticky bar or snap target that holds it. [rule: scroll-state]")
            tight = {"space-y-1", "space-y-2"} & set(n.toks)  # a text step: the lines of one text group (kicker, title, body)
            def holds(k): return k.tag in ("button", "input", "select", "textarea") or any(holds(x) for x in k.kids)
            if tight and any(holds(k) for k in n.kids) and any(not holds(k) for k in n.kids):
                out.append(f"{where}: <{n.tag} class=\"{' '.join(n.toks)[:80]}\"> spaces its text and its controls at one text step ({' '.join(tight)}), so the controls read as part of the text. Fix: space-y-1 within the text group, space-y-4 between it and the controls (nest the text in its own space-y-1). [rule: rhythm]")
            primaries = [k for k in n.kids if k.tag == "button" and "bg-accent-1-9" in k.toks]
            if len(primaries) > 1 and not any("aria-haspopup" in k.attrs or "popovertarget" in k.attrs for k in primaries):
                out.append(f"{where}: {len(primaries)} primary buttons side by side, so nothing says which one matters. Fix: one primary; make the others secondary or ghost. [rule: one-primary]")
        # An element that changes with state animates the change: interactive elements get it from the reset; any
        # other element with a state or hover variant names a transition class.
        for m in re.finditer(r'<(\w+)\b([^>]*?)\sclass="([^"]*)"([^>]*)>', html_):
            tag, toks = m.group(1), m.group(3).split()
            role = re.search(r'role="(\w+)"', m.group(2) + m.group(4))
            pads = [t for t in toks if re.fullmatch(r"p[xytbse]?-[a-z0-9]+", t)]
            sides = {"p": "xytbse", "px": "se", "py": "tb"}
            for a in pads:
                for b in pads:
                    fa, fb = a.split("-")[0], b.split("-")[0]
                    if a != b and fa in sides and (fb in sides.get(fa, "") or (len(fb) == 2 and fb[1] in sides[fa])) and fa != fb:
                        out.append(f"{where}: {a} and {b} both set padding on one side; which wins depends on stylesheet order. Fix: keep one per side (ps- and pe-, or px-).")
            seen = {}
            for t in toks:
                if ":" in t or t in MODIFIERS:
                    continue
                for pr in props.get(t, ()):
                    if pr == "line-height" and pr in seen and (t.startswith("leading-") or seen[pr].startswith("leading-")):
                        continue  # a leading-* class composes with a size (--_leading), so the pair is safe in any order
                    if pr in seen and seen[pr] != t:
                        out.append(f"{where}: {seen[pr]} and {t} both set {pr}; which wins depends on stylesheet order. Fix: keep one.")
                    seen[pr] = t
            if "rounded-full" in toks and any(re.fullmatch(r"p-(3xs|2xs|xs|sm|0\.5|1|1\.5|2|2\.5|3|3\.5|4)", t) for t in toks) and re.match(r"[^<]*[A-Za-z0-9+]", html_[m.end():]) and not re.match(r"\s*<", html_[m.end():]):
                out.append(f"{where}: a round <{tag}> holding text is sized by padding, so it is an oval. Fix: size-6 or size-8 (with p-0 shrink-0).")
            if tag == "a" and (SIZED_CLASSES | {"h-full"}) & set(toks) and not {"no-underline", "underline"} & set(toks):
                out.append(f"{where}: a link drawn as a control keeps the browser's underline (under its icon or label). Fix: add no-underline.")
            if tag in ("button", "a") and re.match(r"\s*<i\b[^>]*></i>\s*</" + tag + ">", html_[m.end():]) and (any(t.startswith(("px-", "py-", "h-")) and not (t == "h-full" and "aspect-square" in toks) for t in toks) or not any(re.fullmatch(r"p-[a-z0-9]+|size-[a-z0-9-]+|control-square-(sm|lg)|aspect-square", t) for t in toks)):
                out.append(f"{where}: an icon-only <{tag}> isn't square. Fix: size-8 p-0 or size-6 p-0 (or one padding on all sides), no px-/py-.")
            if (tag in ("button", "select") or "cursor-text" in toks or (role and role.group(1) in ("tab", "option", "menuitem"))) and any(t in ("py-3", "py-1") for t in toks) and any(re.fullmatch(r"p[xse]-.+", t) for t in toks):
                out.append(f"{where}: <{tag}> is sized by padding. Fix: a control takes the control geometry (h-8 px-4, h-6 px-2.5; size-8 p-0 or size-6 p-0 when it holds only an icon).")
            if any(t in OLD_SIZED for t in toks) and any(re.fullmatch(r"gap-(3xs|2xs|xs|sm|0\.5|1|1\.5|2|2\.5|3|3\.5|4)", t) for t in toks):
                out.append(f"{where}: <{tag}> spaces its parts with a space step. Fix: a control spaces an edge icon and its label with its icon padding (gap-1 at h-8, gap-0.5 at h-6; control-sm and control-lg set their own), and its inner parts (a field's input, a shortcut) the same way.")
            if "border" in toks and any(re.fullmatch(r"py-(3xs|2xs|xs|sm|0\.5|1|1\.5|2|2\.5|3|3\.5|4)", t) for t in toks) and re.match(r'\s*(?:<[^>]+>[^<]*</[^>]+>\s*|<[^/>][^>]*>\s*)?<(?:input|select|textarea)\b', html_[m.end():]):
                out.append(f"{where}: a field box is sized by padding. Fix: the field box geometry (flex items-center gap-1 h-8 ps-1 pe-4 rounded-sm border … cursor-text) with a bare input inside.")
            lead = re.match(r'\s*<i\b[^>]*class="([^"]*)"[^>]*></i>', html_[m.end():])
            if lead and "icon" in lead.group(1).split() and {"size-6", "size-7", "size-8", "size-9"} & set(lead.group(1).split()) and any(re.fullmatch(r"p[sx]-(?!0$).+", t) for t in toks):
                out.append(f"{where}: <{tag}> pads the side its icon cell already fills, so the glyph sits off its cell. Fix: ps-0 on that side; the cell covers the border with -ms-px.")
            if lead and "icon" in lead.group(1).split() and {"size-6", "size-7", "size-8", "size-9"} & set(lead.group(1).split()) and any(re.fullmatch(r"gap-(0\.5|1|1\.5|2)", t) for t in toks) and not _keeps_gap(html_[m.end():].split(f"</{tag}>")[0]) and "-me-1" not in lead.group(1).split():
                out.append(f"{where}: <{tag}> puts a gap beside its icon cell, which is its own space. Fix: drop the gap (or give it back with -me-1 on the cell where the control keeps one for its inner parts).")
            if any(t in ("px-4", "px-2") for t in toks) and re.match(r'\s*<(?:i|span)\b[^>]*class="[^"]*\bicon\b', html_[m.end():]):
                out.append(f"{where}: <{tag}> pads its icon edge like a text edge. Fix: at an icon edge use the block padding (ps-3 pe-4 for px-4, ps-1 pe-2 for px-2).")
            if tag != "select" and any(re.fullmatch(r"(hover|active):bg-.+", t) for t in toks) and not any(re.fullmatch(r"(pressed|selected|current|open|expanded|has-checked):bg-.+", t) for t in toks):
                out.append(f"{where}: <{tag}> tints its fill with hover:/active: bg variants. Fix: use state (keep bg variants only where a state changes the surface, such as current:bg-accent-1-9).")
            if tag in ("button", "a", "summary") and "state" in toks and not any(t.startswith(("hover:fg-", "group-hover:fg-")) for t in toks) and not any(re.fullmatch(r"fg-(?:[a-z0-9-]+-contrast|black|white|neutral-1)", t) for t in toks):
                out.append(f"{where}: <{tag}> washes its fill on hover but keeps its text colour. Fix: hover lifts the text too: hover:fg-{{p}}-12 on text at step 11 of {{p}} (hover:fg-danger-12 on fg-danger-11), hover:fg-accent-1-11 on neutral text.")
            if tag in ("a", "button", "summary", "input", "select", "textarea", "label") or (role and role.group(1) in ("button", "tab", "option", "menuitem", "switch")):
                continue
            physical = [t for t in toks if re.fullmatch(r"(?:[a-z0-9@-]+:)?(?:-?[pm][lr]-.+|left-.+|right-.+|text-(?:left|right)|border-[lr](?:-\d)?)", t)]
            if physical and _FILE_SOURCES is None:
                out.append(f"{where}: {' '.join(physical)} is physical. Fix: use the logical class (ps-, pe-, ms-, me-, start-, end-, text-start, text-end, border-s, border-e).")
            if any(re.fullmatch(r"ph-caret-[a-z-]+", t) for t in toks) and "icon" in toks and not any(re.fullmatch(r"p-(0\.5|1\.5|2)", t) for t in toks):
                out.append(f"{where}: a caret isn't the small glyph. Fix: give its icon cell the small step: p-0.5 beside text, p-2 in a control's cell (p-1.5 at size-6).")
            if tag == "i" and any(t.startswith("ph-") for t in toks) and "icon" not in toks:
                out.append(f"{where}: an icon isn't in an icon cell. Fix: give it icon (a size class for its cell, size-8 in a control, and a padding step for its glyph).")
            if any(variant.match(t) for t in toks) and not any(t.startswith("transition") for t in toks):
                out.append(f"{where}: <{tag}> changes with state but has no transition class. Fix: add transition.")
        # The small control size belongs inside an inset container (toolbar, field, segmented control), never beside
        # full-size controls in one row.
        class Rows(HTMLParser):
            def __init__(self): super().__init__(); self.stack = [[]]; self.bad = 0
            def handle_starttag(self, tag, attrs):
                cls = (dict(attrs).get("class") or "").split()
                if tag not in ("a", "button", "select", "input", "summary"): cls = [c for c in cls if c not in SMALL_CLASSES]  # a badge or marker at the small size is not a control
                if "icon" in cls: cls = []  # an icon cell takes its control's height, but it isn't a control
                self.stack[-1].append(cls)
                if tag not in ("input", "img", "br", "hr", "meta", "link", "source", "wbr", "col"): self.stack.append([])
            def handle_endtag(self, tag):
                if len(self.stack) > 1:
                    kids = self.stack.pop()
                    if any(SMALL_CLASSES & set(k) for k in kids) and any((SIZED_CLASSES - SMALL_CLASSES) & set(k) for k in kids): self.bad += 1
        rows = Rows(); rows.feed(html_)
        if rows.bad:
            out.append(f"{where}: a small control (h-6, size-6) sits beside larger controls. Fix: put it in an inset container (p-inset rounded-sm), such as a toolbar, or use a larger size (control-sm and up sit anywhere).")
        for cls in re.findall(r'class="([^"]+)"', html_):
            for t in cls.split():
                base = t.split(":")[-1]
                if base in cat and is_role(cat[base], base) and _FILE_SOURCES is None:
                    out.append(f"{where}: {t} is a role class. Fix: use regular classes in examples (the step, space or size it stands for).")
        return out
    errors = []
    if _FILE_SOURCES is not None:
        for w, h in _FILE_SOURCES:
            errors += bad(h, w)
    else:
        for c, _, src in ITEMS:
            for x in [{"id": "example", "html": c["html"]}] + c.get("examples", []):
                errors += bad(x["html"], f"{src} {c['slug']} {x['id']}")
        # The registry closes: every built-from reference names an entry, and every entry says which release it shipped in.
        slugs = {"components": {c["slug"] for c in COMPONENTS}, "patterns": {x["slug"] for x in PATTERNS}}
        for c, _, src in ITEMS:
            if not re.fullmatch(r"\d+\.\d+\.\d+|unreleased", str(c.get("since", ""))):
                errors.append(f"{src} {c['slug']}: since is {c.get('since')!r}. Fix: \"since\": \"unreleased\" (release.mjs dates it).")
            for key in ("components", "patterns"):
                for r in c.get(key, []):
                    if r not in slugs[key]:
                        errors.append(f"{src} {c['slug']}: {key} names {r!r}, which no entry has. Fix: use a slug from {'COMPONENTS' if key == 'components' else 'PATTERNS'}.")
        page = open(site_file("components.html")).read()
        body = 'md:col-span-9 min-w-0 flex flex-col gap-4">'
        for m in re.finditer(r'<section id="([^"]+)"(.*?)\n  </section>', page, flags=re.S):
            sec = m.group(0)
            if "data-role-demo" in sec[:80] or body not in sec:
                continue
            errors += bad(sec[sec.index(body) + len(body):], f"apps/docs/components.html #{m.group(1)}")
    errors += [f"{w}: {k}: {prob}. Fix: the contract's classes (geometryContract in packages/core/src/theme/theme.geometry.manifest.json). {lab}" for w, k, prob, lab in geometry_audit()]
    errors += [f"{w}: {k}: {prob}. Fix: the paint contract (paintContract in packages/core/src/theme/theme.colors.manifest.json). {lab}" for w, k, prob, lab in paint_audit()]
    errors += [f"{w}: {k}: {prob}. Fix: the behaviour contract (packages/core/src/theme/theme.behaviour.manifest.json). {lab}" for w, k, prob, lab in behaviour_audit()]
    css = open(os.path.join(ROOT, "packages/core/dist", "nowind.min.css")).read()
    unesc = lambda m: re.sub(r"\\(.)", r"\1", re.sub(r"\\([0-9a-fA-F]{1,6}) ?", lambda h: chr(int(h.group(1), 16)), m))
    defined = {unesc(m) for m in re.findall(r"\.((?:[a-zA-Z0-9_-]|\\[0-9a-fA-F]{1,6} ?|\\.)+)", css)}
    hand = [(f"apps/docs/{n}", open(site_file(n)).read()) for n in ("components.html", "utilities.html")]
    hand += [(f"apps/docs/docs/materials.html {k}", v) for k, v in MATERIAL_DEMOS.items()]  # role demos: only the class names are checked here
    for w, h in example_sources() + hand:
        for t in sorted({t for c in re.findall(r'class="([^"]*)"', h) for t in c.split()}):
            if t not in defined and not re.match(r"ph(-|$)", t):
                pk = next((k for k, v in pack_classes().items() if t in v), None)
                if pk and _LINKED is not None and pk in _LINKED.get(w.split(" ")[0], set()):
                    pass  # an author page that links the pack may use it
                elif pk and _LINKED is not None:
                    errors.append(f"{w}: class {t} is in the {pk} pack, which this page doesn't link. Fix: link dist/nowind.{pk}.min.css after dist/nowind.min.css, or {PACK_FIX[pk]}")
                elif pk:
                    errors.append(f"{w}: class {t} is in the {pk} pack (dist/nowind.{pk}.min.css), which the examples don't link. Fix: {PACK_FIX[pk]}")
                else:
                    errors.append(f"{w}: class {t} is not in the bundle, so it does nothing. Fix: use a class Nowind defines (packages/core/generated/classes.md lists them; variants cover the steps in packages/core/src/INSTRUCTIONS.md, Naming).")
    data_props = set(re.findall(r"\(--([\w-]+)\)", " ".join(defined)))
    for w, h in example_sources():
        for st in re.findall(r'style="([^"]*)"', h):
            for decl in filter(None, (d.strip() for d in st.split(";"))):
                name = decl.split(":", 1)[0].strip()
                if not name.startswith("--") or name[2:] not in data_props:
                    errors.append(f"{w}: style sets {name}, but an example's style may hold only the data properties the utilities read ({', '.join('--' + d for d in sorted(data_props))}). Fix: a class for the look, a data property for where a mark sits.")
    errors += defaults_gap_audit()
    findings, unclassified = type_audit()
    errors += [f"{w}: {k} text is text-{eff}; the size contract wants text-{want}. Fix: the contract's size (sizeContract in packages/core/src/theme/theme.type-roles.manifest.json). {lab}" for w, k, eff, want, lab in findings]
    errors += [f"{w}: {lab} sets text-{own} but has no kind in the size contract. Fix: give it a kind's classes, or let it inherit." for w, own, lab in unclassified]
    return sorted(set(errors))


def wrap_code(text):
    """Inline code keeps each class whole (the reset sets it nowrap), but a stack of classes may wrap between them, and a
    path after each slash, so a long recipe or path in prose fits a phone. Code blocks (pre) are left as they are."""
    parts = re.split(r"(<pre\b.*?</pre>)", text, flags=re.S)
    piece = lambda t: "".join(f'<span class="whitespace-nowrap">{x}</span>' for x in re.split(r"(?<=/)(?=.)", t))
    tok = lambda m: '<code class="whitespace-normal">' + " ".join(piece(t) for t in m.group(1).split(" ")) + "</code>"
    return "".join(p if p.startswith("<pre") else re.sub(r"<code>([^<\n]*?[ /][^<\n]*?)</code>", tok, p) for p in parts)


def main():
    os.makedirs(OUT, exist_ok=True)
    files = {"guide.html": guide(), "reference.html": reference(), "changelog.html": changelog(),
             "docs-home.html": docs_home(), "index.html": index(), "components-index.html": components_index(), "patterns-index.html": patterns_index(), "blocks-index.html": blocks_index(), "widgets-index.html": widgets_index(), "classes.html": classes_page(), "roles.html": classes_page(True),
             "colour.html": colour_page(), "type-space.html": type_space_page(), "states.html": states_page(), "materials.html": materials_page(), "recipes.html": recipes_page(), "resets.html": resets_page()}
    files.update({f"c-{c['slug']}.html": component_page(c) for c in COMPONENTS})
    files.update({f"p-{x['slug']}.html": component_page(x, "p") for x in PATTERNS})
    files.update({f"b-{x['slug']}.html": component_page(x, "b") for x in BLOCKS})
    files.update({f"w-{x['slug']}.html": component_page(x, "w") for x in WIDGETS})
    for name, text in files.items():
        text = text.replace("<code>--", '<code class="whitespace-nowrap">--')
        text = text.replace("__VERSION__", VERSION)
        text = wrap_code(text)
        with open(os.path.join(OUT, name), "w") as f:
            f.write(text)
        print("wrote", name, len(text))
    # Hand-written pages keep their content; the band, section row, footer and search script between the markers are stamped here.
    for path in HAND_PAGES:
        fp = site_file(path)
        text = open(fp).read()
        text = re.sub(r"<!--nowind:top-->.*?<!--/nowind:top-->", lambda m: "<!--nowind:top-->\n" + top(path) + "<!--/nowind:top-->", text, flags=re.S)
        text = re.sub(r"<!--nowind:head-->.*?<!--/nowind:head-->", lambda m: "<!--nowind:head-->\n" + HEAD_EXTRA + "<!--/nowind:head-->", text, flags=re.S)
        text = re.sub(r"<!--nowind:bottom-->.*?<!--/nowind:bottom-->", lambda m: "<!--nowind:bottom-->\n" + bottom(path) + "<!--/nowind:bottom-->", text, flags=re.S)
        text = text.replace("__VERSION__", VERSION)
        with open(fp, "w") as f:
            f.write(text)
        print("stamped", path)
        files["../" + path] = text
    # The search index: every page, every block heading, every class. Rows are [title, url, kind, detail], urls relative to site/.
    rows = [[TITLES.get(pp, label), pp, "Page", sec] for sec, pages in SECTIONS for pp, label in pages]
    for c in COMPONENTS:
        rows.append([c["name"], f"docs/c-{c['slug']}.html", "Component", html.unescape(re.sub(r"<[^>]+>", "", c["summary"]))])
    for x in PATTERNS:
        rows.append([x["name"], f"docs/p-{x['slug']}.html", "Pattern", html.unescape(re.sub(r"<[^>]+>", "", x["summary"]))])
    for x in WIDGETS:
        rows.append([x["name"], f"docs/w-{x['slug']}.html", "Widget", html.unescape(re.sub(r"<[^>]+>", "", x["summary"]))])
    for x in BLOCKS:
        rows.append([x["name"], f"docs/b-{x['slug']}.html", "Block", html.unescape(re.sub(r"<[^>]+>", "", x["summary"]))])
    for name, text in files.items():
        path = os.path.normpath(os.path.join("docs", name)).replace(os.sep, "/")
        page = TITLES.get(path, path)
        for sid, h in re.findall(r'<section id="([^"]+)"[^>]*>\s*<div[^>]*>\s*<h2[^>]*>(.*?)</h2>', text, flags=re.S):
            rows.append([html.unescape(re.sub(r"<[^>]+>", "", h)).strip(), f"{path}#{sid}", "Section", page])
    for cat, crows in read_classes():
        for k, decl in crows:
            rows.append(["." + k, f"docs/{CLASS_PAGES[is_role(cat, k)][0]}#{class_id(k)}", "Class", decl])
    with open(site_file("shared/search.json"), "w") as f:
        f.write("[\n" + ",\n".join(json.dumps(r, ensure_ascii=False) for r in rows) + "\n]\n")
    print("wrote search.json", len(rows), "entries")
    # The component manifest: each component's contract as data, from the same source as its pages.
    comp = {"file": "site/docs/c-*.html", "generated": "apps/docs/build/templates.py from apps/docs/build/component_docs.py",
            "description": "Every component, pattern and block Nowind documents: where its page is, what it is for, when to use it and not, and the classes its examples use; a pattern or block also lists the components (and patterns) it is built from. since is the release it shipped in (unreleased until release.mjs dates it), scripted says its examples carry a script, and recipe lists the recipes (nowind.recipes.css) whose whole recipe one of its elements uses, so it can be written shorter. Examples use regular classes only.",
            "components": [{"slug": c["slug"], "name": c["name"], "group": c["group"], "page": f"site/docs/c-{c['slug']}.html",
                            "summary": html.unescape(re.sub(r"<[^>]+>", "", c["summary"])),
                            "use": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in c["use"]],
                            "avoid": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in c["avoid"]],
                            "examples": ["example"] + [x["id"] for x in c.get("examples", [])],
                            "classes": classes_of(c["html"] + "".join(x["html"] for x in c.get("examples", []))), **entry_extras(c)}
                           for c in BY_GROUP],
            "patterns": [{"slug": x["slug"], "name": x["name"], "group": x["group"], "page": f"site/docs/p-{x['slug']}.html",
                          "summary": html.unescape(re.sub(r"<[^>]+>", "", x["summary"])),
                          "components": x["components"],
                          "use": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in x["use"]],
                          "avoid": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in x["avoid"]],
                          "classes": classes_of(x["html"]), **entry_extras(x)} for x in PATTERNS],
            "blocks": [{"slug": x["slug"], "name": x["name"], "group": x["group"], "page": f"site/docs/b-{x['slug']}.html",
                        "summary": html.unescape(re.sub(r"<[^>]+>", "", x["summary"])),
                        "components": x["components"], "patterns": x.get("patterns", []),
                        "use": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in x["use"]],
                        "avoid": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in x["avoid"]],
                        "classes": classes_of(x["html"]), **entry_extras(x)} for x in BLOCKS],
            "widgets": [{"slug": x["slug"], "name": x["name"], "group": x["group"], "page": f"site/docs/w-{x['slug']}.html",
                         "summary": html.unescape(re.sub(r"<[^>]+>", "", x["summary"])),
                         "components": x["components"],
                         "use": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in x["use"]],
                         "avoid": [html.unescape(re.sub(r"<[^>]+>", "", t)) for t in x["avoid"]],
                         "classes": classes_of(x["html"]), **entry_extras(x)} for x in WIDGETS]}
    classes = {"file": "packages/core/generated/nowind.css", "generated": "apps/docs/build/templates.py from packages/core/generated/classes.md",
               "description": "Every base class, one record each: its category (the packages/core/generated/classes.md heading), the file that ships it (pack: core is dist/nowind.min.css; roles and shorthands are the opt-in dist/nowind.roles.min.css and dist/nowind.shorthands.min.css), whether it is a role class (names a role: a container level, a colour role, a type role, a control length, a material or a tier) or regular (a step on a scale or a property value), what it declares, and its docs page. Variants (hover:, sm:, @md: and the rest) apply these to a state or a width; packages/core/generated/nowind.manifest.json says which variants each family takes.",
               "classes": [{"class": k, "category": cat, "role": is_role(cat, k), "pack": pack_of(k), "declares": decl,
                            "page": f"site/docs/{CLASS_PAGES[is_role(cat, k)][0]}#{class_id(k)}"} for cat, crows in read_classes() for k, decl in crows]}
    with open(os.path.join(ROOT, "packages/core/generated/classes.manifest.json"), "w") as f:
        f.write(json.dumps(classes, indent=2, ensure_ascii=False) + "\n")
    with open(os.path.join(ROOT, "packages/catalogs/dist/components.manifest.json"), "w") as f:
        f.write(json.dumps(comp, indent=2, ensure_ascii=False) + "\n")
    print("wrote packages/catalogs/dist/components.manifest.json", len(comp["components"]), "components")

if "--behaviour-report" in sys.argv:
    g = behaviour_audit()
    print(f"{len(g)} behaviour findings\n")
    for f in g: print(f"OFF  {f[0]}: {f[1]}: {f[2]}  {f[3]}")
    sys.exit(0)
if "--paint-report" in sys.argv:
    import collections
    g = paint_audit()
    print(f"{len(g)} paint findings\n")
    for (k, prob), c in collections.Counter((f[1], f[2].split(" (")[0]) for f in g).most_common():
        print(f"  {c:3}  {k:12} {prob}")
    print()
    for f in g: print(f"OFF  {f[0]}: {f[1]}: {f[2]}  {f[3]}")
    sys.exit(0)
if "--geometry-report" in sys.argv:
    import collections
    g = geometry_audit()
    print(f"{len(g)} geometry findings\n")
    for (k, prob), c in collections.Counter((f[1], f[2].split(" (")[0]) for f in g).most_common():
        print(f"  {c:3}  {k:22} {prob}")
    print()
    for f in g: print(f"OFF  {f[0]}: {f[1]}: {f[2]}  {f[3]}")
    sys.exit(0)
if "--type-report" in sys.argv:
    findings, unclassified = type_audit()
    import collections
    print(f"{len(findings)} elements off the size contract, {len(unclassified)} set a size but have no kind\n")
    for k, n in collections.Counter((f[1], f[2], f[3]) for f in findings).most_common():
        print(f"  {k[0]:13} is text-{k[1]:5} want text-{k[2]:6} x{n}")
    print()
    for f in findings: print(f"OFF  {f[0]}: {f[1]} is text-{f[2]}, want text-{f[3]}  {f[4]}")
    for u in unclassified: print(f"KIND {u[0]}: text-{u[1]}  {u[2]}")
    sys.exit(0)
def defaults_gap_audit(srcs=None):
    """Failures where a utility stack sets part of a property and the defaults layer fills the rest: a button or field
    given a border on some sides (the default border stays on the others), and a field in a flex row with no width of
    its own (the default inline-size: 100% makes it share the row with its neighbour)."""
    props = {k: {d.split(":")[0].strip() for d in v.strip("`").split(";") if ":" in d} for _, rows in read_classes() for k, v in rows}
    SIDES = {"border-width": "TBSE", "border": "TBSE", "border-block-width": "TB", "border-inline-width": "SE",
             "border-top-width": "T", "border-block-start-width": "T", "border-bottom-width": "B", "border-block-end-width": "B",
             "border-left-width": "S", "border-inline-start-width": "S", "border-right-width": "E", "border-inline-end-width": "E"}
    NOT_FIELD = ("checkbox", "radio", "range", "color", "file", "hidden", "submit", "button", "reset", "image")
    WIDTH = ("width", "inline-size", "flex-grow", "flex", "flex-basis", "max-width", "max-inline-size")
    out = []
    for where, html_ in (srcs if srcs is not None else _RAW_SOURCES if _RAW_SOURCES is not None else example_sources()):
        for n in parse_tree(html_):
            button = n.tag == "button" and not (n.parent and n.parent.tag == "select")
            field = n.tag in ("select", "textarea") or (n.tag == "input" and n.attrs.get("type") not in NOT_FIELD)
            if not (button or field) or not n.toks:
                continue
            got = set().union(*(props.get(t, set()) for t in n.toks if ":" not in t))
            sides = set("".join(SIDES[p] for p in got if p in SIDES))
            if sides and sides != set("TBSE"):
                out.append(f"{where}: <{n.tag} class=\"{' '.join(n.toks)[:60]}\"> sets a border on some sides only, so the default border shows on the others. Fix: set the other sides too (border-t-0 border-x-0 beside border-b-2).")
            ptoks = n.parent.toks if n.parent else []
            if button and n.parent and n.parent.tag in ("th", "td") and not ({"min-height", "height"} & got and any(p.startswith("padding") for p in got)):
                out.append(f"{where}: <button class=\"{' '.join(n.toks)[:60]}\"> in a table cell takes the default button height and padding, so its row grows past the others. Fix: min-h-0 p-0, or the height and padding it needs.")
            if field and n.tag != "textarea" and any(t in ("flex", "inline-flex") for t in ptoks) and "flex-col" not in ptoks and not any(p in got for p in WIDTH):
                out.append(f"{where}: <{n.tag} class=\"{' '.join(n.toks)[:60]}\"> sits in a flex row with no width of its own, so the default width (100%) makes it share the row. Fix: give it a width (w-fit shrink-0, or grow).")
    return out


def default_notes(srcs):
    """Notes, not failures: a button or field styled partly with utilities takes the element defaults (the defaults
    layer) for every part of its box its classes leave unset. Name those parts, so an author sees what they inherit."""
    props = {k: {d.split(":")[0].strip() for d in v.strip("`").split(";") if ":" in d and not d.strip().startswith("--")} for _, rows in read_classes() for k, v in rows}
    BOX = {"height": ("height", "block-size", "min-height", "min-block-size"), "padding": ("padding", "padding-inline", "padding-left", "padding-right", "padding-inline-start", "padding-inline-end"),
           "fill": ("background-color", "background"), "border": ("border-width", "border-color", "border"), "corner": ("border-radius",)}
    WANT = {"button": ["height", "padding", "fill", "border", "corner"], "field": ["height", "padding", "fill", "border", "corner"]}
    out = []
    for where, html_ in srcs:
        for n in parse_tree(html_):
            kind = "button" if n.tag == "button" and not (n.parent and n.parent.tag == "select") else "field" if n.tag in ("input", "select", "textarea") and n.attrs.get("type") not in ("checkbox", "radio", "range", "color", "file", "hidden", "button", "submit", "reset") else None
            if not kind or not n.toks:
                continue
            got = set().union(*(props.get(t, set()) for t in n.toks if ":" not in t))
            if not got:
                continue
            missing = [part for part in WANT[kind] if not any(x in got for x in BOX[part])]
            if "border-0" in n.toks and "bg-transparent" in n.toks and "corner" in missing:
                missing.remove("corner")  # no border and no fill: no corner to see
            if missing and len(missing) < len(WANT[kind]):
                out.append(f"note: {where}: <{n.tag} class=\"{' '.join(n.toks)[:60]}\"> takes the default {', '.join(missing)} (the defaults layer fills what its classes leave unset).")
    return out


def _box_props(decl_props):
    """Normalise CSS properties to the parts of a box they set, so a shorthand covers its sides: padding covers
    padding-inline and padding-block, block-size is height, inline-size is width."""
    out = set()
    for p in decl_props:
        if p == "padding": out |= {"padding-inline", "padding-block"}
        elif p in ("padding-left", "padding-right", "padding-inline-start", "padding-inline-end", "padding-inline"): out.add("padding-inline")
        elif p in ("padding-top", "padding-bottom", "padding-block-start", "padding-block-end", "padding-block"): out.add("padding-block")
        elif p in ("block-size", "min-height", "min-block-size"): out.add("height")  # a fixed height and a minimum both size the box
        elif p in ("inline-size", "min-width", "min-inline-size"): out.add("width")
        elif p in ("border", "border-width"): out.add("border-width")
        else: out.add(p)
    return out


BOX_CLASSES = {"h-header"} | SIZED_CLASSES
VOID = {"input", "img", "br", "hr", "meta", "link", "source", "wbr", "area", "col", "embed", "track"}

def _parent_classes(text, pos):
    """The classes of the element that holds the tag starting at pos: the last tag opened before it and not closed."""
    stack = []
    for t in re.finditer(r'<(/?)([a-z][a-z0-9]*)\b([^>]*)>', text[max(0, pos - 4000):pos]):
        if t.group(1): 
            while stack and stack.pop()[0] != t.group(2): pass
        elif t.group(2) not in VOID and not t.group(3).endswith("/"):
            c = re.search(r'class="([^"]*)"', t.group(3))
            stack.append((t.group(2), c.group(1).split() if c else []))
    return stack[-1][1] if stack else []

def _keeps_gap(inner):
    """As the generator decides: a control keeps its gap when it holds a field, a nested control, a second label or an
    icon in the middle; holding only edge icons and one label, its cells do the spacing."""
    kids, depth = [], 0
    for t in re.finditer(r'<(/?)([a-z][a-z0-9]*)\b([^>]*)>', inner):
        if t.group(1): depth -= 1; continue
        if depth == 0:
            c = re.search(r'class="([^"]*)"', t.group(3))
            kids.append((t.group(2), (c.group(1) if c else "").split()))
        if t.group(2) not in VOID: depth += 1
    icon = lambda k: k[0] == "i" and "icon" in k[1]
    if any(k[0] in ("input", "select", "textarea", "button", "a") or (SMALL_CLASSES & set(k[1]) and not icon(k)) for k in kids): return True
    if sum(1 for k in kids if not icon(k)) >= 2: return True
    return any(icon(k) for k in kids[1:-1])

def expand_defaults(html_):
    """Model the defaults layer for the page lint: give each button, field, label and table header the utility stack
    its element default stands for, then let the author's own classes win where they set the same property, as the
    cascade does. A bare element gains a class attribute, so the rules check it too."""
    props = {k: _box_props({d.split(":")[0].strip() for d in v.strip("`").split(";") if ":" in d and not d.strip().startswith("--")}) for _, rows in read_classes() for k, v in rows}
    STACKS = {
        "button": "inline-flex items-center justify-center h-8 px-4 gap-1 rounded-sm border border-transparent bg-neutral-a2 font-medium",
        "field": "h-8 px-4 rounded-sm border w-full",
        "textarea": "px-4 rounded-sm border w-full",
        "label": "block text-sm font-medium",
        "th": "text-sm font-medium",
    }
    def stack_for(tag, attrs, inner):
        if tag == "button":
            return STACKS["button"]
        if tag == "input" and not any(f'type="{t}"' in attrs for t in ("checkbox", "radio", "range", "color", "file", "hidden", "button", "submit", "reset", "image")):
            return STACKS["field"]
        if tag == "select" and "multiple" not in attrs and " size=" not in attrs:
            return STACKS["field"]
        if tag == "textarea":
            return STACKS["textarea"]
        if tag == "label" and not re.search(r'<input[^>]*type="(checkbox|radio)"', inner or ""):
            return STACKS["label"]
        if tag == "th":  # a header whose sort button carries its text takes the size from the button
            return None if "<button" in (inner or "") or "<input" in (inner or "") else STACKS["th"]  # or a select-all check
        return None
    def one(m):
        tag, attrs = m.group(1), m.group(2)
        rest = m.string[m.end():m.end() + 1500]  # the chunk being rewritten, not the whole page (a select splits it)
        st = stack_for(tag, attrs, rest.split(f"</{tag}>")[0] if tag in ("label", "th") else "")
        if not st:
            return m.group(0)
        cm = re.search(r'class="([^"]*)"', attrs)
        own = cm.group(1).split() if cm else []
        if own: st = st.replace("h-8 ", "")  # the default height is for an element with no classes; one with classes sizes itself
        if not _keeps_gap(rest.split(f"</{tag}>")[0]):  # one label, or edge icons and one label: the gap, if any, is the author's
            st = st.replace(" gap-1", "")
        if "h-full" in own and "aspect-square" not in own and BOX_CLASSES & set(_parent_classes(m.string, m.start())):
            st = st.replace("h-8 ", "")  # an item that fills its control box drops the default height, as the generator's h-full rule does
        owned = set().union(*(props.get(t, set()) for t in own if ":" not in t)) if own else set()
        keep = [t for t in st.split() if t not in own and not (props.get(t, set()) & owned)]
        cls = " ".join(keep + own)
        attrs2 = re.sub(r'class="[^"]*"', f'class="{cls}"', attrs) if cm else f'{attrs} class="{cls}"'
        return f"<{tag}{attrs2}>"
    # a select's own button belongs to the select, so leave buttons inside a select alone
    out, depth = [], 0
    for part in re.split(r'(<select\b.*?</select>)', html_, flags=re.S):
        if part.startswith("<select"):
            head, body = part.split(">", 1)
            out.append(re.sub(r'<(select)\b([^>]*)>', one, head + ">", count=1) + body)
        else:
            out.append(re.sub(r'<(button|input|select|textarea|label|th)\b([^>]*)>', one, part))
    return "".join(out)


def expand_recipes(html_):
    """Replace each recipe (packages/core/generated/nowind.recipes.manifest.json) with the utility stack it stands for, so the
    contracts see what renders. A utility the author added wins over an expanded one that sets the same property, as
    it does in the cascade (btn rounded-full is a pill)."""
    recipes = {c["class"]: c["recipe"].split() for c in _m("packages/core/generated/nowind.recipes.manifest.json")["classes"]}
    props = {k: _box_props({d.split(":")[0].strip() for d in v.strip("`").split(";") if ":" in d and not d.strip().startswith("--")}) for _, rows in read_classes() for k, v in rows}
    def one(m):
        toks = m.group(1).split()
        own = [t for t in toks if t not in recipes]
        owned = set().union(*(props.get(t.split(":")[-1], set()) for t in own if ":" not in t)) if own else set()
        expanded = []
        for t in toks:
            for r in recipes.get(t, []):
                if r not in expanded and r not in own and not (":" not in r and props.get(r, set()) & owned):
                    expanded.append(r)
        return 'class="' + " ".join(expanded + own) + '"'
    return re.sub(r'class="([^"]*)"', one, html_)


if "--lint-file" in sys.argv:
    paths = [a for a in sys.argv[sys.argv.index("--lint-file") + 1:] if not a.startswith("--")]
    if not paths:
        print("usage: python3 apps/docs/build/templates.py --lint-file page.html [more.html …]"); sys.exit(2)
    srcs, raw, _LINKED = [], [], {}
    for path in paths:
        text = open(path).read()
        _LINKED[path] = {k for k in ("roles", "shorthands", "recipes") if re.search(rf'<link[^>]+href="[^"]*(nowind\.{k}(\.min)?|nowind\.all\.min|(?<![\w.]){k})\.css"', text)}
        body = text[text.index("<body"):] if "<body" in text else text
        body = re.sub(r"class='([^']*)'", r'class="\1"', body)  # one quote style for the rules below
        body = named_to_numeric(body)
        srcs.append((path, expand_defaults(expand_recipes(body))))
        raw.append((path, expand_recipes(body)))
    _FILE_SOURCES, _RAW_SOURCES = srcs, raw
    problems = lint_examples()
    notes = default_notes(srcs)
    if problems: print("\n".join(problems))
    if notes: print("\n".join(notes))
    if not problems: print(f"{len(paths)} file(s): no findings" + (f", {len(notes)} note(s)" if notes else ""))
    sys.exit(1 if problems else 0)
if "--lint" in sys.argv:
    problems = lint_examples()
    print("\n".join(problems))
    sys.exit(1 if problems else 0)
main()
