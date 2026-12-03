"""Fetch recent headlines from every outlet's feeds, and article text on demand."""
import calendar
import concurrent.futures as cf
import hashlib
import html
import re
import time
from datetime import datetime, timezone
from urllib.parse import urljoin

import feedparser
import httpx

from . import config

HEADERS = {"User-Agent": config.USER_AGENT,
           "Accept": "application/rss+xml, application/xml;q=0.9, text/html;q=0.8, */*;q=0.5",
           "Accept-Language": "ar,en;q=0.7"}
TAG_RE = re.compile(r"<[^>]+>")
IMG_SRC_RE = re.compile(r"""<img[^>]+src=["']([^"']+)""", re.I)
META_IMAGE_RE = re.compile(
    r"""<meta[^>]+(?:property|name)=["'](?:og:image(?::secure_url)?|twitter:image(?::src)?)["'][^>]*>""", re.I)
CONTENT_RE = re.compile(r"""content=["']([^"']+)""", re.I)
NOT_A_PHOTO = re.compile(r"logo|placeholder|default|icon|avatar|blank|spacer|pixel|1x1|sprite|\.svg|\.gif", re.I)


def good_image(url: str, base: str = "") -> str:
    """An absolute https URL for a real photo, or ''. Logos, placeholders and data: URLs are skipped."""
    url = html.unescape((url or "").strip())
    if not url or url.startswith("data:"):
        return ""
    url = urljoin(base, url) if base else url
    if url.startswith("//"):
        url = "https:" + url
    if url.startswith("http://"):
        url = "https://" + url[len("http://"):]  # the site is served over https
    if not url.startswith("https://") or NOT_A_PHOTO.search(url.split("?")[0]):
        return ""
    if "/wp-content/uploads/" in url:
        # WordPress thumbnails end in -150x150.jpg; without the suffix it is the full-size upload.
        url = re.sub(r"-\d{2,4}x\d{2,4}(?=\.\w+(?:\?|$))", "", url)
    return url


def entry_image(e, link: str) -> str:
    """Lead image named in an RSS item: media:content, media:thumbnail, an image enclosure, or an <img> in the summary."""
    candidates = []
    for m in e.get("media_content") or []:
        if m.get("medium", "image") == "image" or str(m.get("type", "")).startswith("image"):
            candidates.append(m.get("url"))
    candidates += [m.get("url") for m in e.get("media_thumbnail") or []]
    candidates += [l.get("href") for l in e.get("links") or []
                   if l.get("rel") == "enclosure" and str(l.get("type", "")).startswith("image")]
    for field in ("summary", "content"):
        raw = e.get(field)
        raw = " ".join(c.get("value", "") for c in raw) if isinstance(raw, list) else (raw or "")
        candidates += IMG_SRC_RE.findall(raw)
    for c in candidates:
        if good := good_image(c, link):
            return good
    return ""


def page_image(page: str, url: str) -> str:
    """og:image or twitter:image from an article page."""
    for tag in META_IMAGE_RE.findall(page[:200000]):
        m = CONTENT_RE.search(tag)
        if m and (good := good_image(m.group(1), url)):
            return good
    return ""


def clean_text(s: str) -> str:
    s = html.unescape(TAG_RE.sub(" ", s or ""))
    return re.sub(r"\s+", " ", s).strip()


def article_id(url: str) -> str:
    return hashlib.sha1(url.encode("utf-8")).hexdigest()[:12]


def entry_time(e) -> datetime | None:
    for key in ("published_parsed", "updated_parsed"):
        t = e.get(key)
        if t:
            return datetime.fromtimestamp(calendar.timegm(t), tz=timezone.utc)
    return None


def fetch_feed(outlet_id: str, url: str) -> tuple[list[dict], str | None]:
    """Return (articles, error) for one feed."""
    is_google = "news.google.com" in url
    r, err = None, None
    for attempt in range(3):
        try:
            r = httpx.get(url, headers=HEADERS, timeout=30, follow_redirects=True)
            r.raise_for_status()
            err = None
            break
        except Exception as e:  # network errors are reported, never fatal
            err = f"{type(e).__name__}: {str(e)[:120]}"
            time.sleep(3 + attempt * 5)
    if err:
        return [], err
    feed = feedparser.parse(r.content)
    cutoff = time.time() - config.WINDOW_HOURS * 3600
    out = []
    for e in feed.entries:
        published = entry_time(e)
        if not published or published.timestamp() < cutoff:
            continue
        title = clean_text(e.get("title", ""))
        if is_google:
            # Google News appends " - Outlet name" to every headline.
            title = re.sub(r"\s+[-–|]\s+[^-–|]{2,60}$", "", title)
        link = e.get("link", "")
        if not title or not link:
            continue
        summary = "" if is_google else clean_text(e.get("summary", ""))[:600]
        out.append({
            "id": article_id(link),
            "outlet_id": outlet_id,
            "title": title,
            "url": link,
            "published_at": published.isoformat().replace("+00:00", "Z"),
            "summary": summary,
            "image": "" if is_google else entry_image(e, link),
            "via": "google_news" if is_google else "rss",
        })
    return out, None


def collect() -> tuple[list[dict], dict]:
    """Fetch every outlet. Returns (articles, per-outlet report)."""
    jobs = [(o["id"], url) for o in config.OUTLETS for url in o["feeds"]]
    results: dict[str, list] = {o["id"]: [] for o in config.OUTLETS}
    errors: dict[str, list] = {o["id"]: [] for o in config.OUTLETS}

    def google_jobs():
        # Google News rate-limits bursts, so its feeds are read one at a time.
        out = []
        for oid, url in jobs:
            if "news.google.com" in url:
                out.append((oid, url, *fetch_feed(oid, url)))
                time.sleep(1.5)
        return out

    with cf.ThreadPoolExecutor(max_workers=16) as ex:
        g = ex.submit(google_jobs)
        futs = {ex.submit(fetch_feed, oid, url): (oid, url)
                for oid, url in jobs if "news.google.com" not in url}
        done = [(*futs[f], *f.result()) for f in cf.as_completed(futs)] + g.result()
    for oid, url, arts, err in done:
        results[oid].extend(arts)
        if err:
            errors[oid].append(f"{url[:80]}: {err}")

    articles, seen, report = [], set(), {}
    for o in config.OUTLETS:
        oid = o["id"]
        # Prefer direct RSS items over Google News copies of the same outlet.
        items = sorted(results[oid], key=lambda a: a["via"] != "rss")
        kept, titles = [], set()
        for a in items:
            key = re.sub(r"\W+", "", a["title"])[:80]
            if a["id"] in seen or key in titles:
                continue
            seen.add(a["id"])
            titles.add(key)
            kept.append(a)
        kept.sort(key=lambda a: a["published_at"], reverse=True)
        kept = kept[:60]  # keep the clustering prompt a sensible size
        articles.extend(kept)
        report[oid] = {"articles": len(kept), "errors": errors[oid]}
    return articles, report


def fetch_body(url: str) -> tuple[str, str]:
    """(main text, lead image) of an article page; '' for either that can't be found."""
    if "news.google.com" in url:
        return "", ""
    try:
        import trafilatura
        r = httpx.get(url, headers=HEADERS, timeout=20, follow_redirects=True)
        if r.status_code != 200:
            return "", ""
        image = page_image(r.text, str(r.url))
        text = trafilatura.extract(r.text, include_comments=False, include_tables=False) or ""
        text = re.sub(r"\s+", " ", text).strip()
        # Very short extractions are redirect or consent pages, not articles.
        return (text[:4000] if len(text) >= 300 else ""), image
    except Exception:
        return "", ""


def fetch_bodies(articles: list[dict]) -> None:
    """Fill article['body'] and article['image'] in place for direct-RSS articles."""
    todo = [a for a in articles if a["via"] == "rss" and "body" not in a]
    with cf.ThreadPoolExecutor(max_workers=12) as ex:
        for a, (body, image) in zip(todo, ex.map(lambda a: fetch_body(a["url"]), todo)):
            a["body"] = body
            # The page's og:image is full size; feed images are often small thumbnails.
            a["image"] = image or a.get("image", "")
