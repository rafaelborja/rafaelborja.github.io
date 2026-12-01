# rafaelborja.github.io

Rafael Borja's personal site — *diário de bordo*, a ship's log. Professional and personal:
essays on how AI gets governed in regulated environments, plus notes, build logs and loose thoughts.

Static files, no build step. GitHub Pages serves this folder as it is.

```
index.html              the log: every entry, filterable by kind and by tag
about.html              the profile
posts/<slug>.html       one file per entry; posts/_template.html is the starting point
assets/site.css         the whole design system
assets/site.js          all behaviour; each feature switches on from the markup it finds
assets/og/<slug>.png    1200x627 share cards (what LinkedIn shows)
assets/img/             photographs
tools/                  bundle.py · og_card.py · structure_check.py
```

## Publishing an entry

1. `cp posts/_template.html posts/<slug>.html` and write it.
2. Add an `<li class="entry">` to the top of the log in `index.html`.
3. `python3 tools/og_card.py posts/<slug>.html` — renders the share card.
4. `python3 tools/structure_check.py` — must print PASS for every page.
5. Commit, push, check the live URL, then post the link.

`python3 tools/bundle.py` writes single-file copies to `_preview/` for reading offline or sending to someone.
The tools need `pip install playwright && playwright install chromium`.
