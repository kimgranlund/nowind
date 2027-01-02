"""Run with Python Playwright and a built Pages stage as the only argument."""
from functools import partial
from http.server import SimpleHTTPRequestHandler, ThreadingHTTPServer
from pathlib import Path
from sys import argv
from threading import Thread

from playwright.sync_api import expect, sync_playwright


class StagedSite(SimpleHTTPRequestHandler):
    def log_message(self, *args):
        pass


def tab(browser, scripts=True):
    page = browser.new_page(java_script_enabled=scripts,
                            viewport={"width": 375, "height": 812})
    # Only use staged assets. The local font, not a CDN request, controls the swap.
    page.route("https://**/*", lambda route: route.abort())
    page.set_default_timeout(10000)
    return page


def palette_borders(browser):
    page = tab(browser)
    page.goto(docs + "palette-seeds.html#try")
    page.locator('[data-theme-pick="hot-wax"]').click()
    page.locator('[data-theme-slide="border"]').press("End")
    field = page.locator("#theme-lab .bg-neutral-a2")
    assert field.count() == 2
    for i in range(2):
        expect(field.nth(i)).to_have_css("border-top-width", "4px")
        assert field.nth(i).evaluate("""el => {
          el.style.color = 'var(--neutral-7)';
          return getComputedStyle(el).borderTopColor === getComputedStyle(el).color;
        }""")
    toggle = page.locator("[data-theme-transparent]")
    toggle.check()
    for i in range(2):
        expect(field.nth(i)).to_have_css("border-top-color", "rgba(0, 0, 0, 0)")
        expect(field.nth(i)).to_have_css("border-top-width", "4px")
    css = page.locator("#try [data-doc-code] code").first.text_content()
    assert "--border: transparent;" in css and "--border-width: 4px;" in css
    toggle.uncheck()
    for i in range(2):
        expect(field.nth(i)).not_to_have_css("border-top-color", "rgba(0, 0, 0, 0)")
    # Apply the copied root CSS outside the editor. Explicit colors still win.
    page.add_style_tag(content=css)
    page.evaluate("""() => {
      const box = document.createElement("div");
      box.id = "border-probe";
      box.className = "scope palette";
      box.innerHTML = '<div class="tier-product"><div class="border"></div><div class="border border-default"></div><div class="border border-accent-1-8"></div></div>';
      document.body.append(box);
    }""")
    probes = page.locator("#border-probe .border")
    for i in range(3):
        expect(probes.nth(i)).to_have_css("border-top-width", "4px")
    for i in range(2):
        expect(probes.nth(i)).to_have_css("border-top-color", "rgba(0, 0, 0, 0)")
    expect(probes.nth(2)).not_to_have_css("border-top-color", "rgba(0, 0, 0, 0)")
    page.close()
    print("Passed local palette borders, copied CSS, scope inheritance and explicit colors")


def page_frame(browser):
    page = tab(browser)
    def edge(selector):
        box = page.locator(selector).first.bounding_box()
        return box["x"]

    def focus_ring(selector, container):
        target = page.locator(selector).first
        target.focus()
        assert target.evaluate("""(el, scope) => {
            const css = getComputedStyle(el);
            const ring = parseFloat(css.outlineWidth) + parseFloat(css.outlineOffset);
            const rect = el.getBoundingClientRect();
            const clip = document.querySelector(scope).getBoundingClientRect();
            const header = document.querySelector('[data-home-header]').getBoundingClientRect();
            return el.matches(':focus-visible') && parseFloat(css.outlineWidth) > 0 &&
                rect.top - ring >= Math.max(clip.top, header.bottom) - 1 &&
                rect.bottom + ring <= clip.bottom + 1 &&
                rect.left - ring >= clip.left - 1 && rect.right + ring <= clip.right + 1;
        }""", container), (selector, width)

    for width in (375, 900, 1500):
        page.set_viewport_size({"width": width, "height": 900})
        page.goto(base)
        page.evaluate("document.fonts.ready")
        start = edge("h1")
        assert abs(start - edge("[data-home-brand]")) < 1
        page.keyboard.press("Tab")
        assert page.locator("[data-home-views]").evaluate("e => getComputedStyle(e).overflowY") == "visible"
        focus_ring("#tab-preview", "#demo")
        inset = edge("#tab-preview")
        for sel in ("[data-home-picker] h2", "[data-home-declaration] code", "[data-home-invite]"):
            assert abs(inset - edge(sel)) < 1, (width, sel)

        for url in (base + "site/playground/", base + "site/specimen.html",
                    base + "site/components.html", base + "site/utilities.html",
                    docs + "docs-home.html", docs + "site-map.html",
                    docs + "c-button.html"):
            page.goto(url)
            page.evaluate("document.fonts.ready")
            assert abs(start - edge("[data-home-brand]")) < 1, (width, url)
            assert abs(start - edge("body > footer span")) < 1, (width, url)
            if url.endswith("c-button.html") and width >= 1280:
                page.keyboard.press("Tab")
                focus_ring("[data-rail] summary", "[data-rail]")
                continue
            assert abs(start - edge("h1")) < 1, (width, url)

        if width < 1280:
            page.keyboard.press("Tab")
            focus_ring("[data-bar] summary", "[data-bar]")
            page.keyboard.press("Space")
            expect(page.locator("[data-bar] nav")).to_be_visible()
            assert abs(start - edge("[data-bar] summary span")) < 1
            assert abs(start - edge("[data-bar] a")) < 1
            focus_ring("[data-bar] a", "[data-bar] ul")
            page.keyboard.press("Escape")
            expect(page.locator("[data-bar] summary")).to_be_focused()
            page.keyboard.press("Space")
            page.locator('[data-bar] a[href="#geometry"]').click()
            expect(page.locator("[data-bar] nav")).to_be_hidden()
            page.wait_for_url("**/c-button.html#geometry")
            gap = page.evaluate("""() => document.querySelector('#geometry').getBoundingClientRect().top
                - document.querySelector('[data-bar]').getBoundingClientRect().bottom""")
            assert 0 <= gap < 30, ("section hidden or displaced", width, gap)
    page.close()
    print("Passed page gutters and keyboard focus clearance")


def site_map(browser):
    page = tab(browser)
    page.goto(docs + "site-map.html")
    # tab() blocks CDN requests. The only visible labels must still render.
    for selector in ("label[data-map-tools]", "[data-map-view=tiles]", "[data-map-view=list]"):
        expect(page.locator(selector + " svg")).to_be_visible()
    query = page.locator("[data-map-search]")
    links = page.locator("[data-map-page]:visible")
    total = links.count()
    assert total > 1
    query.fill("button")
    found = links.count()
    assert 0 < found < total
    expect(page.locator("[data-map-count]")).to_contain_text(f"{found} of {total}")
    # Avoid timing thresholds. WebKit reevaluates the linked spacing
    # selectors when each item or group is hidden with the global attribute.
    expect(page.locator("[data-map-groups] :is(li, section):is([hidden], .hidden)")).to_have_count(0)
    page.locator("[data-map-view=list]").click()
    expect(links).to_have_count(found)
    query.fill("xxx-no-such-page-xxx")
    expect(links).to_have_count(0)
    expect(page.locator("[data-map-group]:visible")).to_have_count(0)
    query.press("Escape")
    expect(links).to_have_count(total)
    page.close()


def delayed_font(browser):
    page = tab(browser)
    target = page.locator("#class-w-1-of-5")
    # Hold the actual font response until the hidden row has been restored.
    held = []
    page.route("**/paper-mono.woff2", lambda route: held.append(route))
    page.goto(docs + "classes.html?q=missing#class-w-1-of-5", wait_until="domcontentloaded")
    expect(target.locator('a[href="#class-filter"]')).to_be_visible()
    page.wait_for_function('document.fonts.status === "loading"')
    before = target.bounding_box()["y"]
    assert held, "The font was never requested"
    page.unroute("**/paper-mono.woff2")
    for route in held:
        route.continue_()
    page.wait_for_load_state("load")
    page.evaluate("""async () => {
        await document.fonts.ready;
        await new Promise(resolve => requestAnimationFrame(() => requestAnimationFrame(resolve)));
    }""")
    assert page.evaluate("""[...document.fonts].some(f => f.family.includes("Paper Mono") && f.status === "loaded")""")
    box = target.bounding_box()
    print("Fraction target before and after font swap", before, box, flush=True)
    header = page.locator("[data-home-header]").bounding_box()
    assert header["y"] + header["height"] <= box["y"] < page.viewport_size["height"] - box["height"]
    page.close()


def search_reopen(browser):
    page = tab(browser)
    errors = []
    page.on("pageerror", lambda error: errors.append(str(error)))
    page.goto(base)
    # Hold the first fetch until the reopened dialog has real, navigable results.
    page.evaluate("""() => {
        const fetch = window.fetch;
        window.fetch = (url, ...args) => {
            if (!String(url).endsWith("/search.json")) return fetch(url, ...args);
            window.fetch = fetch;
            return new Promise((_, reject) => { window.failFirst = reject; });
        };
    }""")
    page.keyboard.press("/")
    dialog = page.get_by_role("dialog", name="Search Nowind")
    expect(dialog.locator("[aria-live]")).to_have_text("Loading…")
    page.keyboard.press("Escape")
    expect(dialog).to_be_hidden()
    page.keyboard.press("/")
    results = dialog.get_by_role("listbox").get_by_role("option")
    expect(results.nth(1)).to_be_visible()
    count = results.count()
    page.evaluate("window.failFirst(new Error('offline'))")
    page.keyboard.press("ArrowDown")
    expect(results).to_have_count(count)
    expect(results.nth(1)).to_have_attribute("aria-selected", "true")
    expect(dialog.locator("input")).to_have_attribute("aria-activedescendant", "search-1")
    assert not errors, errors
    page.close()
    print("Passed Search reopening after a delayed failure")


def search_keyboard(browser):
    page = tab(browser)
    page.goto(base)
    page.keyboard.press("Control+k")
    dialog = page.get_by_role("dialog", name="Search Nowind")
    search = dialog.get_by_role("combobox", name="Search")
    compact = dialog.locator("select")
    expect(search).to_be_focused()
    expect(compact).to_be_visible()
    # Some engines include the scrollable results list in the tab order.
    for key, target in [("Tab", compact), ("Shift+Tab", search)]:
        for _ in range(3):
            page.keyboard.press(key)
            if target.evaluate("el => el === document.activeElement"):
                break
        expect(target).to_be_focused()
        expect(compact).to_have_value("")
    page.set_viewport_size({"width": 320, "height": 812})
    compact.select_option("Component")
    compact.focus()
    expect(compact).to_be_focused()
    assert compact.evaluate("el => el.parentElement.scrollWidth <= el.parentElement.clientWidth")
    page.set_viewport_size({"width": 960, "height": 812})
    expect(compact).to_be_hidden()
    expect(search).to_be_focused()
    page.keyboard.type("button")
    expect(search).to_have_value("button")
    expect(compact).to_have_value("Component")
    for key, value in [("Tab", "Pattern"), ("Shift+Tab", "Component")]:
        page.keyboard.press(key)
        expect(search).to_be_focused()
        expect(compact).to_have_value(value)
    page.close()
    print("Passed compact Search focus order and wide filter shortcuts")


def navigation(browser):
    plain = tab(browser, scripts=False)
    page = tab(browser)
    for slug, row in [("classes", "class-p-2_5"), ("roles", "class-p-surface")]:
        url = docs + slug + ".html"
        plain.goto(url + "?q=missing#" + row)
        expect(plain.locator("#class-tools")).to_be_hidden()
        expect(plain.locator("#groups a").first).to_be_visible()
        expect(plain.locator("#" + row)).to_be_visible()

        # The link wins temporarily. Back to filter and browser history restore
        # the exact original query, including the stylesheet that excluded the row.
        shared = url + "?q=missing" + ("&pack=core" if slug == "roles" else "")
        link = shared + "#" + row
        page.goto(link)
        q = page.locator("#class-filter")
        back = page.locator("#" + row + ' a[href="#class-filter"]')
        expect(q).to_have_value("")
        back.click()
        expect(page).to_have_url(shared + "#class-filter")
        expect(q).to_have_value("missing")
        expect(page.locator("#no-matches")).to_be_visible()
        if slug == "roles":
            expect(page.locator('[data-filter-pack="core"]')).to_have_attribute("aria-pressed", "true")
        page.go_back()
        expect(page).to_have_url(link)
        expect(back).to_be_visible()
        expect(q).to_have_value("")
        page.go_forward()
        expect(q).to_have_value("missing")
        page.locator("#clear-filter").click()
        expect(page).to_have_url(url)
        expect(page.locator("#" + row)).to_be_visible()
        page.goto(url + "?q=missing#groups")
        expect(page.locator("#groups")).to_be_visible()
        expect(q).to_have_value("")

    page.goto(docs + "classes.html")
    q = page.locator("#class-filter")
    q.fill(".")
    rows = page.locator("[data-row]")
    assert rows.evaluate_all("""rows => rows.every(row => row.hasAttribute("data-filtered-out") !== (
        row.children[0].textContent.slice(1).includes(".") || row.children[1].textContent.includes(".")
    ))"""), "A bare dot must match a literal dot in the class name or declaration"
    expect(page.locator("[data-row]:is([hidden], .hidden), [data-classes]:is([hidden], .hidden)")).to_have_count(0)
    expect(page.locator("#class-p-2_5")).to_be_visible()
    expect(page.locator("#class-w-1-of-5")).to_be_hidden()
    q.fill(".p-2.5")
    expect(page.locator("#class-match")).to_have_attribute("href", "#class-p-2_5")
    plain.close()
    page.close()


def narrow_layout(browser):
    page = tab(browser)
    for slug in ("colour", "packages"):
        page.goto(docs + slug + ".html?audit=layout")
        page.wait_for_function("Array.isArray(window.nowindLayoutAudit)")
        findings = page.evaluate("window.nowindLayoutAudit")
        assert not findings, (slug, findings)
    # The audit must still catch a genuinely misaligned paragraph.
    assert page.evaluate("""() => {
        const group = document.createElement("div");
        group.innerHTML = '<p>First line</p><p class="ps-3">Test offset</p><p>Third line</p>';
        document.body.append(group);
        return window.nowindRunLayoutAudit().some(f => f.rule === "start-edge" && f.where.includes("Test offset"));
    }"""), "The layout audit missed a displaced paragraph"
    page.set_viewport_size({"width": 1280, "height": 900})
    page.goto(docs + "colour.html?audit=layout")
    page.wait_for_function("Array.isArray(window.nowindLayoutAudit)")
    assert not page.evaluate('window.nowindLayoutAudit.filter(f => f.rule === "text-overflow")')
    assert page.evaluate("""() => {
        const line = document.createElement("p");
        line.style.cssText = "width:48px;white-space:nowrap";
        line.textContent = "Overflowing (example)";
        document.body.append(line);
        return window.nowindRunLayoutAudit().some(f => f.rule === "text-overflow" && f.where.includes("Overflowing"));
    }"""), "Hanging punctuation masked a real overflow"
    page.close()
    print("Passed Color and Packages at 375px and caught the displaced paragraph")


stage = Path(argv[1]).resolve(strict=True)
with ThreadingHTTPServer(("127.0.0.1", 0), partial(StagedSite, directory=str(stage))) as server:
    base = f"http://127.0.0.1:{server.server_port}/"
    docs = base + "site/docs/"
    Thread(target=server.serve_forever, daemon=True).start()
    try:
        with sync_playwright() as pw:
            for engine in (pw.webkit, pw.chromium):
                browser = engine.launch()
                print(engine.name, browser.version, flush=True)
                if engine == pw.webkit:
                    narrow_layout(browser)
                palette_borders(browser)
                page_frame(browser)
                site_map(browser)
                delayed_font(browser)
                search_reopen(browser)
                search_keyboard(browser)
                navigation(browser)
                browser.close()
                print("Passed delayed fonts, no script, hidden targets, history and filtering")
    finally:
        server.shutdown()
