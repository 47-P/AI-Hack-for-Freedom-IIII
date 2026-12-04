"""Post new Behind the News Shorts to Instagram as Reels.

Runs in GitHub Actions after each deploy of behindthenews.org (.github/workflows/instagram.yml), and by hand.
Uses the Instagram API with Instagram Login (graph.instagram.com). No Facebook Page is needed, but the
account must be a professional (Business or Creator) account added to our Meta app.

What it does:
  1. Reads web/public/videos/briefings.json and lists every Short in the chosen languages (default: en).
  2. Skips a Short already on the account. Every caption carries the story's link
     (behindthenews.org/#/story/<id>), and the account's recent captions are searched for it.
  3. Skips a Short the live site does not serve yet, or serves at a different size from the file in the
     repository (the deploy has not finished).
  4. Creates a Reels container from the public video URL, waits for Instagram to process it, and publishes it.

Environment:
  INSTAGRAM_ACCESS_TOKEN  long-lived Instagram User token with instagram_business_basic and
                          instagram_business_content_publish (required; never printed)
  INSTAGRAM_POST          "on" to publish; anything else is a dry run that only says what it would post
  INSTAGRAM_LANGS         comma-separated Short languages to post (default "en")
  INSTAGRAM_MAX_POSTS     most Reels to try in one run (default 3)
  INSTAGRAM_STATE         optional JSON file of failure counts kept between runs; a Short that fails three
                          times is skipped until the file is cleared
  SITE_URL                default https://behindthenews.org

  python scripts/post_instagram_reels.py            # post (or dry-run) new Shorts
  python scripts/post_instagram_reels.py --refresh  # refresh the token; prints nothing secret, writes the new
                                                    # token to the file named by INSTAGRAM_TOKEN_OUT
"""
import http.client
import json
import os
import sys
import time
import urllib.error
import urllib.parse
import urllib.request
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
PUBLIC = ROOT / "web" / "public"
API = "https://graph.instagram.com/v27.0"
SITE = os.environ.get("SITE_URL", "https://behindthenews.org").rstrip("/")
MOTTO = "Make Sense of the Chaos at behindthenews.org"
MAX_FAILURES = 3


class ApiError(Exception):
    pass


def _token():
    t = os.environ.get("INSTAGRAM_ACCESS_TOKEN", "").strip()
    if not t:
        sys.exit("INSTAGRAM_ACCESS_TOKEN is not set (add it as a repository secret).")
    return t


def _call(method, url, params=None, token=None, retry=None):
    """One Graph API call. The token goes in the Authorization header, never in a URL that could be logged.
    GETs are retried on network and server errors; a POST only when retry=True (publishing must not repeat)."""
    tries = 3 if (method == "GET" if retry is None else retry) else 1
    params = dict(params or {})
    data = None
    if method == "GET" and params:
        url += ("&" if "?" in url else "?") + urllib.parse.urlencode(params)
    elif params:
        data = json.dumps(params).encode()
    for attempt in range(tries):
        req = urllib.request.Request(url, data=data, method=method)
        if token:
            req.add_header("Authorization", f"Bearer {token}")
        if data is not None:
            req.add_header("Content-Type", "application/json")
        try:
            with urllib.request.urlopen(req, timeout=60) as r:
                return json.loads(r.read().decode() or "{}")
        except urllib.error.HTTPError as e:
            body = e.read().decode(errors="replace")
            try:
                err = json.loads(body).get("error", {})
                msg = f"{err.get('type', '')} {err.get('code', '')}: {err.get('message', body)}"
            except ValueError:
                msg = body[:300]
            if e.code >= 500 and attempt + 1 < tries:
                time.sleep(5 * (attempt + 1))
                continue
            raise ApiError(f"HTTP {e.code} on {url.split('?')[0].replace(API, '')}: {msg}") from None
        except (urllib.error.URLError, OSError, http.client.HTTPException, ValueError) as e:
            if attempt + 1 < tries:
                time.sleep(5 * (attempt + 1))
                continue
            raise ApiError(f"network error on {url.split('?')[0].replace(API, '')}: {getattr(e, 'reason', None) or type(e).__name__}") from None


def _head_size(url):
    req = urllib.request.Request(url, method="HEAD")
    try:
        with urllib.request.urlopen(req, timeout=30) as r:
            return int(r.headers.get("Content-Length") or -1)
    except (urllib.error.URLError, OSError, http.client.HTTPException, ValueError):
        return None


def shorts(langs):
    """Every Short in briefings.json for the given languages, with what the caption needs."""
    b = json.loads((PUBLIC / "videos" / "briefings.json").read_text(encoding="utf-8"))
    out = []
    for e in b.get("briefings", []):
        sid = e["story_id"]
        sh = e.get("shorts") or {}
        story_path = PUBLIC / "data" / "stories" / f"{sid}.json"
        story = json.loads(story_path.read_text(encoding="utf-8")) if story_path.exists() else {}
        for lang in langs:
            rel = (sh.get("videos") or {}).get(lang)
            if not rel or not (PUBLIC / rel).exists():
                continue
            out.append({"sid": sid, "lang": lang, "rel": rel, "poster": sh.get("poster"), "story": story})
    return out


def caption(s):
    st, sid = s["story"], s["sid"]
    ar = s["lang"] == "ar"
    head = (st.get("headline_ar") if ar else st.get("headline_en")) or ""
    tags = st.get("tags_ar" if ar else "tags") or []
    hashtags = " ".join("#" + "".join(ch for ch in t.title().replace(" ", "") if ch.isalnum() or ch == "_") for t in tags[:6])
    if ar:
        lines = [head, "", "حدث واحد، وروايات مختلفة: كيف نقلته وسائل إعلام تدعمها جهات مختلفة.",
                 "behindthenews.org", "", f"القصة: behindthenews.org/#/story/{sid}",
                 "الصوت والموسيقى: ذكاء اصطناعي (ElevenLabs). المقاطع الإخبارية منسوبة لمصادرها على الشاشة.", "",
                 (hashtags + " #خلف_الخبر").strip()]
    else:
        lines = [head, "", "One event, different stories: how outlets with different backers told it.", MOTTO, "",
                 f"Story: behindthenews.org/#/story/{sid}",
                 "Voice and music: AI (ElevenLabs). News clips are credited on screen.", "",
                 (hashtags + " #BehindTheNews #MediaLiteracy").strip()]
    text = "\n".join(lines)
    return text[:2200]


def marker(sid):
    return f"#/story/{sid}"


def posted_captions(token, pages=5):
    """Captions of the account's recent media, to find Shorts already posted."""
    caps, url, params = [], f"{API}/me/media", {"fields": "caption,media_product_type,timestamp", "limit": 100}
    for _ in range(pages):
        r = _call("GET", url, params, token)
        caps += [m.get("caption") or "" for m in r.get("data", [])]
        nxt = (r.get("paging") or {}).get("next")
        if not nxt:
            break
        # The next link carries its own query; keep the token out of it and in the header.
        p = urllib.parse.urlsplit(nxt)
        q = dict(urllib.parse.parse_qsl(p.query))
        q.pop("access_token", None)
        url, params = f"{p.scheme}://{p.netloc}{p.path}", q
    return caps


def publish(token, ig_id, s):
    video_url = f"{SITE}/{s['rel']}"
    params = {"media_type": "REELS", "video_url": video_url, "caption": caption(s), "share_to_feed": True}
    if s.get("poster"):
        params["cover_url"] = f"{SITE}/{s['poster']}"
    # An unpublished container just expires after 24 h, so creating one may be retried.
    cid = _call("POST", f"{API}/{ig_id}/media", params, token, retry=True)["id"]
    # Instagram fetches and processes the video; check about every 20 s for up to 10 minutes.
    for _ in range(30):
        time.sleep(20)
        st = _call("GET", f"{API}/{cid}", {"fields": "status_code,status"}, token)
        code = st.get("status_code")
        if code == "FINISHED":
            break
        if code in ("ERROR", "EXPIRED"):
            raise ApiError(f"container {code}: {st.get('status', '')}")
    else:
        raise ApiError("container still processing after 10 minutes")
    try:
        mid = _call("POST", f"{API}/{ig_id}/media_publish", {"creation_id": cid}, token)["id"]
    except ApiError:
        # The reply may have been lost after Instagram published it: ask the container before calling it a failure.
        if _call("GET", f"{API}/{cid}", {"fields": "status_code"}, token).get("status_code") == "PUBLISHED":
            return cid, ""
        raise
    try:
        link = _call("GET", f"{API}/{mid}", {"fields": "permalink"}, token).get("permalink", "")
    except ApiError:
        link = ""
    return mid, link


def _load_state(path):
    try:
        return json.loads(Path(path).read_text(encoding="utf-8")) if path else {}
    except (OSError, ValueError):
        return {}


def _save_state(path, state):
    if path:
        Path(path).parent.mkdir(parents=True, exist_ok=True)
        Path(path).write_text(json.dumps(state, indent=1), encoding="utf-8")


def run():
    token = _token()
    live = os.environ.get("INSTAGRAM_POST", "").strip().lower() == "on"
    langs = [x.strip() for x in os.environ.get("INSTAGRAM_LANGS", "en").split(",") if x.strip()]
    max_posts = int(os.environ.get("INSTAGRAM_MAX_POSTS", "3"))

    me = _call("GET", f"{API}/me", {"fields": "user_id,username,account_type"}, token)
    ig_id, user = me.get("user_id") or me.get("id"), me.get("username", "?")
    print(f"Instagram account @{user} ({me.get('account_type', '?')}); {'POSTING' if live else 'dry run: set INSTAGRAM_POST=on to publish'}")

    try:
        lim = _call("GET", f"{API}/{ig_id}/content_publishing_limit", {"fields": "quota_usage,config"}, token)["data"][0]
        quota_left = lim["config"]["quota_total"] - lim["quota_usage"]
        print(f"publishing quota: {lim['quota_usage']} of {lim['config']['quota_total']} used in the last 24 h")
    except (ApiError, KeyError, IndexError) as e:
        quota_left = max_posts
        print(f"could not read the publishing quota ({e}); going on")

    caps = posted_captions(token)
    state_path = os.environ.get("INSTAGRAM_STATE", "").strip()
    state = _load_state(state_path)
    done, tried, failed = 0, 0, 0
    for s in shorts(langs):
        name = f"{s['sid']} [{s['lang']}]"
        if any(marker(s["sid"]) in c and ((s["lang"] == "ar") == ("القصة:" in c)) for c in caps):
            print(f"  already posted: {name}")
            continue
        local = (PUBLIC / s["rel"]).stat().st_size
        remote = _head_size(f"{SITE}/{s['rel']}")
        if remote != local:
            print(f"  not live yet: {name} (site serves {remote} bytes, repository has {local})")
            continue
        key = f"{s['sid']}:{s['lang']}"
        if state.get(key, 0) >= MAX_FAILURES:
            print(f"::warning::skipped after {MAX_FAILURES} failed tries: {name} (clear the ig-state cache to retry)")
            continue
        if tried >= min(max_posts, quota_left):
            print(f"  left for the next run (limit reached): {name}")
            continue
        if not live:
            print(f"  would post: {name}\n" + "\n".join("      " + ln for ln in caption(s).splitlines()))
            tried += 1
            done += 1
            continue
        tried += 1
        try:
            mid, link = publish(token, ig_id, s)
            print(f"  posted: {name} -> {link or mid}")
            state.pop(key, None)
            done += 1
        except ApiError as e:
            state[key] = state.get(key, 0) + 1
            print(f"::warning::failed ({state[key]} of {MAX_FAILURES} tries): {name}: {e}")
            failed += 1
    _save_state(state_path, state)
    print(f"{done} {'posted' if live else 'to post'}, {failed} failed")
    # A failed Short is tried again on later runs, up to MAX_FAILURES times: a warning, not a red build after every deploy.
    return 0


def refresh():
    """Refresh the long-lived token (it lasts 60 days and must be at least 24 hours old to refresh)."""
    token = _token()
    r = _call("GET", "https://graph.instagram.com/refresh_access_token", {"grant_type": "ig_refresh_token"}, token)
    new, days = r.get("access_token", ""), int(r.get("expires_in", 0)) // 86400
    if not new:
        sys.exit("refresh returned no token")
    out = os.environ.get("INSTAGRAM_TOKEN_OUT")
    if out:
        Path(out).write_text(new, encoding="utf-8")
    print(f"token refreshed; valid for about {days} days; {'unchanged' if new == token else 'new token issued'}")
    return 0


if __name__ == "__main__":
    try:
        sys.exit(refresh() if "--refresh" in sys.argv else run())
    except ApiError as e:
        sys.exit(f"Instagram API error: {e}")
