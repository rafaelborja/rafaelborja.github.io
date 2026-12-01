#!/usr/bin/env python3
"""Check a page in a real browser. Run after ANY edit that touches markup.

Mis-nesting is invisible in the source: put a <p> inside a <span> and the parser
silently closes both, so the file looks right and the DOM is wrong. This loads
the page and asserts on the live DOM instead.

    python3 tools/structure_check.py                       # every page
    python3 tools/structure_check.py posts/some-post.html

Needs:  pip install playwright && playwright install chromium
Exit code 0 = pass, 1 = fail.
"""
import asyncio, pathlib, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
TIERS = ("business", "architect", "engineer")

PROBE = """() => {
  const vis = e => e.offsetParent !== null;
  const w = document.querySelector('article .wrap');
  return {
    depth: document.body.hasAttribute('data-depth'),
    tier: document.body.getAttribute('data-tier'),
    topLevel: w ? w.children.length : null,
    straySpans: w ? w.querySelectorAll(':scope > span').length : 0,
    pInSpan: document.querySelectorAll('span p').length,
    divInP: document.querySelectorAll('p div').length,
    caveatsOutsideP: [...document.querySelectorAll('article .caveat')].filter(c => !c.closest('p')).length,
    taggedCaveats: document.querySelectorAll('.caveat[data-for], .caveat[data-not]').length,
    bothTags: document.querySelectorAll('[data-for][data-not]').length,
    badAudience: [...document.querySelectorAll('[data-for],[data-not]')].filter(e =>
      (e.getAttribute('data-for') || e.getAttribute('data-not')).trim().split(/\\s+/)
        .some(a => !['business','architect','engineer'].includes(a))).length,
    headings: [...document.querySelectorAll('article h2')].filter(vis).length,
    figures: [...document.querySelectorAll('article figure')].filter(vis).length,
    words: [...document.querySelectorAll('article > .wrap > *')].filter(vis)
      .reduce((a, e) => a + (e.textContent.trim().match(/\\S+/g) || []).length, 0),
    meta: (document.querySelector('[data-meta]') || {}).textContent || '',
    overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    barH: (document.querySelector('.reg') || {getBoundingClientRect(){return {height:0}}}).getBoundingClientRect().height,
    deadLocal: [...document.querySelectorAll('a[href^="#"]')].filter(a => a.getAttribute('href').length > 1 &&
      !/^#(tag|kind)=/.test(a.getAttribute('href')) && !document.getElementById(a.getAttribute('href').slice(1))).length,
    og: ['og:title','og:description','og:image','og:url'].filter(p => !document.querySelector('meta[property="'+p+'"]')),
  };
}"""

async def check(pw, page_path):
    bad, url = [], page_path.resolve().as_uri()
    b = await pw.chromium.launch()
    ctx = await b.new_context(viewport={"width": 1100, "height": 900})
    await ctx.add_init_script("try{localStorage.setItem('seen-chooser','1')}catch(e){}")
    pg = await ctx.new_page()
    errs = []
    pg.on("pageerror", lambda e: errs.append(str(e)))
    pg.on("console", lambda m: errs.append(m.text) if m.type == "error" else None)
    await pg.goto(url); await pg.wait_for_timeout(700)
    r = await pg.evaluate(PROBE)
    rows = []
    if r["depth"]:
        for t in TIERS:
            await pg.goto(url + "#" + t); await pg.reload(); await pg.wait_for_timeout(500)
            x = await pg.evaluate(PROBE)
            if x["tier"] != t: bad.append("hash #%s did not select the tier" % t)
            rows.append("%-10s %2d sections  %d figures  ~%4d words   byline: %s" % (t, x["headings"], x["figures"], x["words"], x["meta"]))
        await pg.goto(url + "#architect&debug"); await pg.reload(); await pg.wait_for_timeout(500)
        if not await pg.evaluate("document.body.classList.contains('debug')"): bad.append("#debug did not open the authoring view")
    if r["topLevel"] is not None and r["straySpans"]: bad.append("%d <span> at article top level — content is mis-nested" % r["straySpans"])
    if r["pInSpan"]: bad.append("%d <p> inside <span> — the parser will unnest it" % r["pInSpan"])
    if r["divInP"]: bad.append("%d <div> inside <p> — the parser will unnest it" % r["divInP"])
    if r["caveatsOutsideP"]: bad.append("%d caveat(s) not inside a paragraph" % r["caveatsOutsideP"])
    if r["taggedCaveats"]: bad.append("%d caveat chip(s) carry an audience tag — a chip is shown to everyone who sees the claim" % r["taggedCaveats"])
    if r["bothTags"]: bad.append("%d element(s) carry both data-for and data-not" % r["bothTags"])
    if r["badAudience"]: bad.append("%d audience tag(s) name something other than business/architect/engineer" % r["badAudience"])
    if r["deadLocal"]: bad.append("%d in-page link(s) point at an id that does not exist" % r["deadLocal"])
    if r["og"]: bad.append("missing share tags: %s" % ", ".join(r["og"]))
    for theme, extra in (("dark", {"color_scheme": "dark"}), ("reduced-motion", {"reduced_motion": "reduce"})):
        c2 = await b.new_context(viewport={"width": 1100, "height": 900}, **extra)
        q = await c2.new_page(); q.on("pageerror", lambda e, th=theme: errs.append("%s: %s" % (th, e)))
        await q.goto(url); await q.wait_for_timeout(400); await c2.close()
    ph = await b.new_context(viewport={"width": 390, "height": 844})
    await ph.add_init_script("try{localStorage.setItem('seen-chooser','1')}catch(e){}")
    q = await ph.new_page(); q.on("pageerror", lambda e: errs.append("phone: %s" % e))
    for t in (TIERS if r["depth"] else ("",)):
        await q.goto(url + ("#" + t if t else "")); await q.reload(); await q.wait_for_timeout(450)
        x = await q.evaluate(PROBE)
        if x["overflow"]: bad.append("horizontal overflow at 390px%s" % (" (%s)" % t if t else ""))
        if x["barH"] > 64: bad.append("sticky depth bar is %dpx tall on a phone" % x["barH"])
    errs = [e for e in errs if "favicon" not in e and "ERR_FILE_NOT_FOUND" not in e]
    if errs: bad.append("script errors: %s" % errs[:3])
    await b.close()
    name = str(page_path.relative_to(ROOT))
    print(("FAIL  " if bad else "PASS  ") + name)
    for row in rows: print("        " + row)
    for x in bad: print("      - " + x)
    return not bad

async def main():
    from playwright.async_api import async_playwright
    pages = [ROOT / p for p in sys.argv[1:]] or [ROOT / "index.html", ROOT / "about.html"] + sorted((ROOT / "posts").glob("[!_]*.html"))
    async with async_playwright() as pw:
        ok = [await check(pw, p) for p in pages]
    sys.exit(0 if all(ok) else 1)

if __name__ == "__main__":
    asyncio.run(main())
