#!/usr/bin/env python3
"""Render the 1200x627 share card LinkedIn shows when a link is posted.

If assets/og/src/<slug>.html exists it is rendered as it stands: that is the
hand-made poster, and it is also the article's top image. Otherwise a plain
title card is generated from the post's title and standfirst.

    python3 tools/og_card.py posts/what-if-my-ai-goes-rogue.html
    python3 tools/og_card.py --home          # assets/og/home.png

Needs:  pip install playwright && playwright install chromium
"""
import asyncio, html as H, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
CSS = """
*{box-sizing:border-box} html,body{margin:0}
body{width:1200px;height:627px;background:#F5F6F7;color:#15181C;overflow:hidden;
  font-family:"Public Sans",system-ui,sans-serif;--tainted:#B23A12;--attested:#0D6E7F;
  display:grid;grid-template-rows:auto 1fr auto;padding:54px 64px 44px}
.k{font:500 19px "Roboto Mono",monospace;letter-spacing:.1em;text-transform:uppercase;color:#5A636D}
h1{font-size:%(size)dpx;line-height:1.08;letter-spacing:-.02em;margin:18px 0 0;font-weight:700;max-width:1000px}
.hook{font-size:27px;line-height:1.35;color:#5A636D;margin:18px 0 0;max-width:980px}
.art{align-self:end;border:1.5px solid #D5DAE0;background:#fff;padding:14px 22px}
.art svg{display:block;width:100%%;height:%(arth)dpx}
.ft{font:400 17px "Roboto Mono",monospace;color:#5A636D;margin-top:16px;display:flex;justify-content:space-between}
"""

def card_html(kicker, title, hook, svg, footer_right):
    big = len(title) <= 28
    return ("<!doctype html><meta charset=utf-8>"
            '<link rel="stylesheet" href="https://fonts.googleapis.com/css2?family=Public+Sans:wght@400;700&family=Roboto+Mono:wght@400;500&display=swap">'
            "<style>" + CSS % {"size": 74 if big else 58, "arth": 322 if svg else 0} + "</style>"
            '<div><div class="k">%s</div><h1>%s</h1>%s</div><div></div>'
            '<div>%s<div class="ft"><span>rafaelborja.github.io</span><span>%s</span></div></div>'
            % (H.escape(kicker), H.escape(title),
               '<p class="hook">%s</p>' % H.escape(hook) if hook and not svg else "",
               '<div class="art">%s</div>' % svg if svg else "", H.escape(footer_right)))

async def render(markup, out):
    from playwright.async_api import async_playwright
    async with async_playwright() as p:
        b = await p.chromium.launch()
        pg = await b.new_page(viewport={"width": 1200, "height": 627}, device_scale_factor=1)
        await pg.set_content(markup, wait_until="networkidle")
        await pg.evaluate("document.fonts.ready")
        out.parent.mkdir(parents=True, exist_ok=True)
        await pg.screenshot(path=str(out))
        await b.close()
    print("wrote", out.relative_to(ROOT))

def main():
    if "--home" in sys.argv:
        markup = card_html("diário de bordo · a ship's log · Montréal", "Rafael Borja",
                           "How AI gets governed in places that answer to a regulator. Also home automation, tooling, and the occasional loose thought.",
                           "", "")
        return asyncio.run(render(markup, ROOT / "assets/og/home.png"))
    page = (ROOT / sys.argv[1]).resolve()
    # A hand-made poster wins: assets/og/src/<slug>.html, drawn at 1200x627.
    poster = ROOT / "assets/og/src" / (page.stem + ".html")
    if poster.exists():
        return asyncio.run(render(poster.read_text(encoding="utf-8"), ROOT / "assets/og" / (page.stem + ".png")))
    src = page.read_text(encoding="utf-8")
    title = re.search(r"<h1>(.*?)</h1>", src, re.S).group(1)
    kicker = re.sub(r"<[^>]+>", "", re.search(r'<p class="kicker">(.*?)</p>', src, re.S).group(1))
    hook = re.sub(r"<[^>]+>", "", re.search(r'<p class="standfirst">(.*?)</p>', src, re.S).group(1))
    m = re.search(r'<figure class="hero">.*?(<svg.*?</svg>)', src, re.S)
    svg = m.group(1).replace('fill="currentColor"', 'fill="#15181C"').replace('stroke="currentColor"', 'stroke="#15181C"') if m else ""
    markup = card_html(H.unescape(kicker), H.unescape(re.sub(r"<[^>]+>", "", title)), H.unescape(hook), svg, "Rafael Borja")
    asyncio.run(render(markup, ROOT / "assets/og" / (page.stem + ".png")))

if __name__ == "__main__":
    main()
