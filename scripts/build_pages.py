"""Build static share pages g/<id>/index.html and sitemap.xml from the live database.

Social apps (LINE, Facebook) and search engines read the HTML without running JavaScript,
so every game needs its own page with the title / description / picture already inside.
Uses only the public (publishable) key: it reads the same public data as any visitor.

Run:  python scripts/build_pages.py        (from the site folder)
GitHub Actions runs it automatically (.github/workflows/build-pages.yml).
"""
import html
import json
import re
import shutil
import sys
import urllib.request
from datetime import datetime, timezone
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
SITE = "https://choin0207.github.io/lele-games/"
CATS = {"action": "動作", "adventure": "冒險", "puzzle": "益智", "shooter": "射擊", "racing": "競速",
        "casual": "休閒", "two_player": "雙人", "other": "其他"}
ID_RE = re.compile(r"^[A-Za-z0-9_-]{6,64}$")


def config():
    txt = (ROOT / "config.js").read_text(encoding="utf-8")
    url = re.search(r"url:\s*'([^']+)'", txt).group(1).rstrip("/")
    key = re.search(r"key:\s*'([^']+)'", txt).group(1)
    return url, key


def fetch(url, key, path):
    req = urllib.request.Request(url + path, headers={"apikey": key, "Accept": "application/json"})
    with urllib.request.urlopen(req, timeout=30) as r:
        return json.load(r)


def describe(g):
    if (g.get("description") or "").strip():
        d = " ".join(g["description"].split())
        return d[:150] + ("…" if len(d) > 150 else "")
    cats = "、".join(CATS[c] for c in (g.get("categories") or []) if c in CATS)
    return f"樂樂親手製作的遊戲「{g['title']}」{('，類型：' + cats) if cats else ''}。免費遊玩，歡迎按讚、評分和留言！"


def page(template, g):
    e = lambda s: html.escape(str(s or ""), quote=True)
    url = SITE + "g/" + g["id"] + "/"
    title = f"{g['title']}｜樂樂遊戲館 Lele Games"
    desc = describe(g)
    img = g.get("thumb") if re.match(r"^https://[^\s\"'<>]+$", g.get("thumb") or "") else SITE + "assets/images/og-default.jpg"
    ld = {"@context": "https://schema.org", "@type": "VideoGame", "name": g["title"], "url": url,
          "description": desc, "image": img, "inLanguage": "zh-Hant-TW", "isAccessibleForFree": True,
          "gamePlatform": "Web browser", "author": {"@type": "Person", "name": "樂樂"},
          "datePublished": (g.get("released_at") or "")[:10] or None}
    if g.get("updated_at"):
        ld["dateModified"] = g["updated_at"][:10]
    if g.get("raters"):
        ld["aggregateRating"] = {"@type": "AggregateRating", "ratingValue": round(g["avg_stars"], 1),
                                 "ratingCount": g["raters"], "bestRating": 5, "worstRating": 1}
    ld = {k: v for k, v in ld.items() if v is not None}
    meta = f"""<title>{e(title)}</title>
<meta name="description" content="{e(desc)}">
<link rel="canonical" href="{url}">
<meta property="og:type" content="website">
<meta property="og:site_name" content="樂樂遊戲館 Lele Games">
<meta property="og:title" content="{e(g['title'])}｜樂樂遊戲館">
<meta property="og:description" content="{e(desc)}">
<meta property="og:url" content="{url}">
<meta property="og:image" content="{e(img)}">
<meta property="og:locale" content="zh_TW">
<meta name="twitter:card" content="summary_large_image">
<script type="application/ld+json">{json.dumps(ld, ensure_ascii=False).replace('<', '\\u003c').replace('>', '\\u003e').replace('&', '\\u0026')}</script>
<script>window.GAME_ID = {json.dumps(g['id'])};</script>"""
    static = f"""<div id="game"><article style="margin-top:20px"><h1>{e(g['title'])}</h1><p>{e(desc)}</p>
<p><a href="{e(g['url'])}">▶ 開始遊玩</a></p></article></div>"""
    out = template.replace("<!--BASE-->", '<base href="../../">')
    out = re.sub(r"<!--META:START-->.*?<!--META:END-->", lambda m: meta, out, flags=re.S)
    out = re.sub(r"<!--STATIC:START-->.*?<!--STATIC:END-->", lambda m: static, out, flags=re.S)
    return out


def main():
    url, key = config()
    games = fetch(url, key, "/rest/v1/game_stats?select=*")
    games.sort(key=lambda g: g.get("released_at") or g.get("created_at") or "", reverse=True)
    games = [g for g in games if not g.get("hidden") and ID_RE.match(g["id"])]
    if not games:   # never wipe every page because of an empty / broken API answer
        raise RuntimeError("no games returned; keeping existing pages")
    template = (ROOT / "game.html").read_text(encoding="utf-8")
    gdir = ROOT / "g"
    gdir.mkdir(exist_ok=True)
    keep = set()
    for g in games:
        d = gdir / g["id"]
        d.mkdir(exist_ok=True)
        (d / "index.html").write_text(page(template, g), encoding="utf-8", newline="\n")
        keep.add(g["id"])
    for d in gdir.iterdir():          # pages of removed / hidden games (generated files only)
        if d.is_dir() and d.name not in keep and ID_RE.match(d.name):
            shutil.rmtree(d)
    today = datetime.now(timezone.utc).strftime("%Y-%m-%d")
    urls = [(SITE, today, "daily"), (SITE + "news.html", today, "daily"),
            (SITE + "about.html", None, "monthly"), (SITE + "privacy.html", None, "yearly")]
    urls += [(SITE + "g/" + g["id"] + "/", (g.get("updated_at") or g.get("released_at") or "")[:10] or None, "weekly")
             for g in games]
    xml = ['<?xml version="1.0" encoding="UTF-8"?>', '<urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">']
    for u, mod, freq in urls:
        xml.append(f"  <url><loc>{u}</loc>{f'<lastmod>{mod}</lastmod>' if mod else ''}<changefreq>{freq}</changefreq></url>")
    xml.append("</urlset>")
    (ROOT / "sitemap.xml").write_text("\n".join(xml) + "\n", encoding="utf-8", newline="\n")
    print(f"built {len(games)} game pages + sitemap.xml")


if __name__ == "__main__":
    try:
        main()
    except Exception as err:  # keep the old pages when the database cannot be reached
        print("build failed:", err, file=sys.stderr)
        sys.exit(1)
