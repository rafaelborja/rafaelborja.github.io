#!/usr/bin/env python3
"""Bundle a page into ONE self-contained HTML file for previewing or emailing.

The site itself is never bundled: pages link to assets/site.css and
assets/site.js so a fix lands everywhere at once. A bundle is a throwaway copy.

    python3 tools/bundle.py posts/what-if-my-ai-goes-rogue.html            # -> _preview/<name>.html
    python3 tools/bundle.py index.html about.html posts/*.html
"""
import base64, mimetypes, pathlib, re, sys

ROOT = pathlib.Path(__file__).resolve().parent.parent
OUT = ROOT / "_preview"

def bundle(page: pathlib.Path) -> pathlib.Path:
    html = page.read_text(encoding="utf-8")
    base = page.parent

    def css(m):
        f = (base / m.group(1)).resolve()
        return "<style>\n" + f.read_text(encoding="utf-8") + "\n</style>"
    html, n1 = re.subn(r'<link rel="stylesheet" href="((?!https?:)[^"]+\.css)">', css, html)

    def js(m):
        f = (base / m.group(1)).resolve()
        return "<script>\n" + f.read_text(encoding="utf-8").replace("</script>", "<\\/script>") + "\n</script>"
    html, n2 = re.subn(r'<script src="((?!https?:)[^"]+\.js)"></script>', js, html)

    def data_uri(m):
        f = (base / m.group(2)).resolve()
        if not f.exists():
            return m.group(0)
        mime = mimetypes.guess_type(f.name)[0] or "application/octet-stream"
        return '%s="data:%s;base64,%s"' % (m.group(1), mime, base64.b64encode(f.read_bytes()).decode())
    html = re.sub(r'\b(src|href)="((?!https?:|data:|#|mailto:)[^"]+\.(?:png|jpe?g|webp|gif|svg))"', data_uri, html)

    OUT.mkdir(exist_ok=True)
    out = OUT / page.name
    out.write_text(html, encoding="utf-8")
    print("%-46s -> %s  (%d css, %d js inlined, %d KB)" % (page.relative_to(ROOT), out.relative_to(ROOT), n1, n2, len(html) // 1024))
    return out

if __name__ == "__main__":
    pages = sys.argv[1:] or ["index.html", "about.html"] + [str(p.relative_to(ROOT)) for p in sorted((ROOT / "posts").glob("[!_]*.html"))]
    for p in pages:
        bundle((ROOT / p).resolve())
