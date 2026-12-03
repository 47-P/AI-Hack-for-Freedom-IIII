"""Run the whole pipeline and write the app's data files.

    python -m pipeline.run                    # collect, group, analyse, write web/public/data
    python -m pipeline.run --reuse-articles   # skip collecting; reuse data/cache/articles.json
    python -m pipeline.run --offline          # no API calls: write pending Claude requests to
                                              # data/cache/requests/ and build from what is cached

Needs ANTHROPIC_API_KEY (or another Anthropic credential) unless --offline.
"""
import argparse
import concurrent.futures as cf
import json
import re
import shutil
import sys
from collections import Counter, defaultdict
from datetime import datetime, timezone

from . import analyze, collect, config

CAMP_NAMES = {cid: (en, ar) for cid, en, ar in config.CAMPS}
CONTROL_BY_NAME = {name: cid for cid, name, _ in config.CONTROLS}
ARTICLES_CACHE = config.CACHE_DIR / "articles.json"
REQUESTS_DIR = config.CACHE_DIR / "requests"
MAX_PER_OUTLET = 2
MAX_PER_STORY = 14


class Pending(Exception):
    """Raised in --offline mode when a Claude result is not cached yet."""


def log(*a):
    print(*a, file=sys.stderr, flush=True)


def load_outlets() -> dict:
    master = json.loads(config.MASTER_JSON.read_text(encoding="utf-8"))["outlets"]
    arabic = json.loads((config.ROOT / "data" / "outlets_ar.json").read_text(encoding="utf-8"))
    by_id = {o["id"]: o for o in master}
    out = {}
    for cfg in config.OUTLETS:
        m = by_id[cfg["id"]]
        ar = arabic.get(cfg["id"], {})
        out[cfg["id"]] = {
            "owner_ar": ar.get("owner_ar", ""), "based_in_ar": ar.get("based_in_ar", ""),
            "status_ar": ar.get("status_ar", ""), "notes_ar": ar.get("notes_ar", ""),
            "label_note_ar": ar.get("label_note_ar", ""),
            "id": m["id"], "name": m["name"], "name_ar": m["name_ar"],
            "website": cfg.get("website", m["website"]),
            "camp_id": cfg["camp"], "control_id": CONTROL_BY_NAME[m["control"]],
            "affiliation": m["affiliation"], "owner": m["owner"], "based_in": m["based_in"],
            "status": m["status"], "notes": m["notes"], "sources": m["sources"],
            "source_links": m["source_links"],
            "label_note": ar.get("label_note_en", m.get("label_check", "")),
        }
    return out


def install_offline_mode():
    """Instead of calling Claude, save each uncached request with the path its answer
    must be written to. Answer them (by hand or another Claude) and rerun."""
    def ask(system, prompt, shape, effort):
        raise Pending(system, prompt, shape)

    original_cached = analyze._cached

    def cached(dirpath, key, shape, make):
        try:
            return original_cached(dirpath, key, shape, make)
        except Pending as p:
            system, prompt, _ = p.args
            REQUESTS_DIR.mkdir(parents=True, exist_ok=True)
            (REQUESTS_DIR / f"{shape.__name__}-{key}.json").write_text(json.dumps({
                "output_path": str(dirpath / f"{key}.json"), "system": system, "prompt": prompt,
                "schema": shape.model_json_schema()}, ensure_ascii=False, indent=2), encoding="utf-8")
            raise

    analyze._ask = ask
    analyze._cached = cached


def select_stories(clusters, articles, outlets):
    """Pick the stories worth showing, newest articles first, at most 2 per outlet."""
    picked = []
    for g in clusters.stories:
        arts = [articles[n] for n in dict.fromkeys(g.article_numbers) if 0 <= n < len(articles)]
        per = defaultdict(list)
        for a in sorted(arts, key=lambda a: a["published_at"], reverse=True):
            per[a["outlet_id"]].append(a)
        arts = [a for lst in per.values() for a in lst[:MAX_PER_OUTLET]][:MAX_PER_STORY]
        outs = {a["outlet_id"] for a in arts}
        camps = {outlets[o]["camp_id"] for o in outs}
        if len(outs) < config.MIN_OUTLETS_PER_STORY:
            continue
        picked.append({"group": g, "articles": arts, "outlets": outs, "camps": camps,
                       "score": 3 * len(camps) + 2 * len(outs) + len(arts)})
    picked.sort(key=lambda s: s["score"], reverse=True)
    main = picked[: max(config.MAX_STORIES - 4, 1)]
    # Keep a few one-sided stories too: they are the blindspots.
    lopsided = [s for s in picked[len(main):] if len(s["articles"]) >= 3 and len(s["camps"]) <= 2]
    return main + lopsided[:4]


def _join(items, lang):
    if lang == "en":
        return items[0] if len(items) == 1 else ", ".join(items[:-1]) + " and " + items[-1]
    return items[0] if len(items) == 1 else "، ".join(items[:-1]) + " و" + items[-1]


def blindspot(coverage: dict, all_camps: list[str], camp_sizes: dict | None = None):
    covering = [c for c in all_camps if coverage.get(c)]
    total = sum(coverage.values())
    ph = config.CAMP_OUTLETS_PHRASE
    if total >= 3 and len(covering) <= 2:
        return {"kind": "only", "camps": covering,
                "note_en": f"Covered almost only by {_join([ph[c][0] for c in covering], 'en')}.",
                "note_ar": f"غطّتها بشكل شبه حصري {_join([ph[c][1] for c in covering], 'ar')}."}
    # A camp with a single outlet in the app often misses stories for feed reasons,
    # so only camps with two or more outlets count as having ignored a story.
    sizes = camp_sizes or {}
    missing = [c for c in config.BACKER_CAMPS
               if c in all_camps and not coverage.get(c) and sizes.get(c, 0) >= 2]
    if len(covering) >= 5 and 1 <= len(missing) <= 3:
        return {"kind": "ignored", "camps": missing,
                "note_en": f"Widely covered, but not by {_join([ph[c][0] for c in missing], 'en')}.",
                "note_ar": f"حظيت بتغطية واسعة، لكن غابت عنها {_join([ph[c][1] for c in missing], 'ar')}."}
    return None


def story_id(arts) -> str:
    first = min(arts, key=lambda a: a["published_at"])
    return first["id"]


HIGHLIGHT_RE = re.compile(r"\*\*(.+?)\*\*")


def split_highlights(text: str) -> tuple[str, list[str]]:
    """Claude marks key phrases in agreed facts as **phrase**: return the plain text and the phrases."""
    marks = [m.strip() for m in HIGHLIGHT_RE.findall(text or "")]
    plain = HIGHLIGHT_RE.sub(r"\1", text or "").replace("**", "")
    return plain, [m for m in marks if m and m in plain][:3]


def fact_out(f) -> dict:
    """An agreed fact as the UI reads it: plain text plus up to 3 phrases to bold."""
    text_ar, hl_ar = split_highlights(f.text_ar)
    text_en, hl_en = split_highlights(f.text_en)
    return {"text_ar": text_ar, "text_en": text_en, "highlights_ar": hl_ar, "highlights_en": hl_en}


def story_image(arts, coverage, camp_of) -> dict | None:
    """The story's photo, credited to its outlet: from the most-covered camp if it has one, else any article."""
    ranked = sorted((a for a in arts if a.get("image")),
                    key=lambda a: (-coverage[camp_of(a["outlet_id"])], a["published_at"]))
    if not ranked:
        return None
    a = ranked[0]
    return {"url": a["image"], "outlet_id": a["outlet_id"], "article_url": a["url"]}


def build_story(sel, res: analyze.StoryAnalysis, outlets, all_camps) -> dict:
    arts = sel["articles"]
    valid = {a["outlet_id"] for a in arts}
    camp_of = lambda oid: outlets[oid]["camp_id"]
    clean_outlets = lambda ids: sorted({i for i in ids if i in valid})
    camps_of = lambda ids: sorted({camp_of(i) for i in clean_outlets(ids)})

    coverage = Counter(camp_of(a["outlet_id"]) for a in arts)
    by_num = {x.number: x for x in res.articles}
    articles_out, emo_by_camp = [], defaultdict(list)
    for i, a in enumerate(arts):
        x = by_num.get(i)
        emotion = max(0, min(100, x.emotion)) if x else None
        if emotion is not None:
            emo_by_camp[camp_of(a["outlet_id"])].append(emotion)
        articles_out.append({
            "outlet_id": a["outlet_id"], "url": a["url"], "title": a["title"],
            "title_en": x.title_en if x else "",
            "image": a.get("image", ""),
            "published_at": a["published_at"], "via": a["via"],
            "emotion": emotion if emotion is not None else 0,
            "emotion_label": x.emotion_label if x else "calm",
            "loaded_phrases": [p.model_dump() for p in x.loaded_phrases] if x else [],
            "framing_ar": x.framing_ar if x else "", "framing_en": x.framing_en if x else "",
        })
    all_emotions = [e for v in emo_by_camp.values() for e in v]

    involved = {p.camp: p for p in res.involved_parties if p.camp in CAMP_NAMES}
    flags = []
    for oid in sorted(valid):
        c = camp_of(oid)
        if c in involved and c in config.CAMP_BACKER_PHRASE:
            o, p = outlets[oid], involved[c]
            en, ar = config.CAMP_BACKER_PHRASE[c]
            flags.append({
                "outlet_id": oid,
                "reason_en": f"Backed by {en}, a party to this story ({p.role_en.rstrip('.')}).",
                "reason_ar": f"مدعومة من {ar}، وهي طرف في هذه القصة ({p.role_ar.rstrip('.')}).",
            })

    times = sorted(a["published_at"] for a in arts)
    return {
        "id": story_id(arts),
        "headline_ar": res.headline_ar, "headline_en": res.headline_en,
        "summary_ar": res.summary_ar, "summary_en": res.summary_en,
        "first_seen": times[0], "last_updated": times[-1],
        "article_count": len(arts), "outlet_count": len(valid),
        "coverage": dict(coverage),
        "missing_camps": [c for c in all_camps if not coverage.get(c)],
        "blindspot": blindspot(coverage, all_camps,
                               Counter(o["camp_id"] for o in outlets.values())),
        "emotion_avg": round(sum(all_emotions) / len(all_emotions)) if all_emotions else 0,
        "emotion_by_camp": {c: round(sum(v) / len(v)) for c, v in emo_by_camp.items()},
        "tags": res.tags[:4],
        "tags_ar": (res.tags_ar if len(res.tags_ar) == len(res.tags)
                    else [config.TAG_AR.get(t, t) for t in res.tags])[:4],
        "image": story_image(arts, coverage, camp_of),
        "articles": articles_out,
        "agreed_facts": [fact_out(f) for f in res.agreed_facts],
        "disputed_claims": [{
            "claim_ar": d.claim_ar, "claim_en": d.claim_en,
            "asserted_by": camps_of(d.asserted_by), "disputed_by": camps_of(d.disputed_by),
            "asserted_by_outlets": clean_outlets(d.asserted_by),
            "disputed_by_outlets": clean_outlets(d.disputed_by),
        } for d in res.disputed_claims],
        "word_choices": [{
            "concept_ar": w.concept_ar, "concept_en": w.concept_en,
            "terms": [{"term": t.term, "term_en": t.term_en, "camps": camps_of(t.outlets), "outlets": clean_outlets(t.outlets)}
                      for t in w.terms if clean_outlets(t.outlets)],
        } for w in res.word_choices],
        "blame_map": [b.model_dump() for b in res.blame_map if b.camp in coverage],
        "conflict_flags": flags,
    }


SUMMARY_KEYS = ["id", "headline_ar", "headline_en", "summary_ar", "summary_en", "first_seen",
                "last_updated", "article_count", "outlet_count", "coverage", "missing_camps",
                "blindspot", "emotion_avg", "emotion_by_camp", "tags", "tags_ar", "image"]


BRIEFINGS = config.WEB_DATA.parent / "videos" / "briefings.json"


def pinned_story_ids() -> list[str]:
    """Story ids that have a briefing video (web/public/videos/briefings.json)."""
    if not BRIEFINGS.exists():
        return []
    return [b["story_id"] for b in json.loads(BRIEFINGS.read_text(encoding="utf-8")).get("briefings", [])]


def write_outputs(stories, outlets, report):
    now = datetime.now(timezone.utc).isoformat(timespec="seconds").replace("+00:00", "Z")
    used_camps = {o["camp_id"] for o in outlets.values()}
    out_dir = config.WEB_DATA
    (out_dir / "stories").mkdir(parents=True, exist_ok=True)
    outlets_json = {
        "generated_at": now,
        "camps": [{"id": c, "name_en": en, "name_ar": ar} for c, en, ar in config.CAMPS if c in used_camps],
        "controls": [{"id": c, "name_en": en, "name_ar": ar} for c, en, ar in config.CONTROLS],
        "outlets": [{
            "id": o["id"], "name_en": o["name"], "name_ar": o["name_ar"], "website": o["website"],
            "camp": o["camp_id"], "control": o["control_id"], "affiliation": o["affiliation"],
            "owner": o["owner"], "owner_ar": o["owner_ar"], "based_in": o["based_in"],
            "based_in_ar": o["based_in_ar"], "status": o["status"], "status_ar": o["status_ar"],
            "notes": o["notes"], "notes_ar": o["notes_ar"],
            "sources": o["sources"], "source_links": o["source_links"],
            "label_note": o["label_note"], "label_note_ar": o["label_note_ar"],
            "articles_collected": report.get(o["id"], {}).get("articles", 0),
        } for o in outlets.values()],
    }
    (out_dir / "outlets.json").write_text(json.dumps(outlets_json, ensure_ascii=False, indent=1), encoding="utf-8")
    # Stories with a briefing video are kept as they were when the video was made,
    # even after newer coverage moves on, until the video is taken out of briefings.json.
    fresh = {s["id"] for s in stories}
    for sid in pinned_story_ids():
        path = out_dir / "stories" / f"{sid}.json"
        if sid not in fresh and path.exists():
            stories.append(json.loads(path.read_text(encoding="utf-8")))
    stories.sort(key=lambda s: (s["outlet_count"], s["last_updated"]), reverse=True)
    index = {"generated_at": now, "window_hours": config.WINDOW_HOURS,
             "stories": [{k: s[k] for k in SUMMARY_KEYS} for s in stories]}
    (out_dir / "stories.json").write_text(json.dumps(index, ensure_ascii=False, indent=1), encoding="utf-8")
    keep = {f"{s['id']}.json" for s in stories}
    for f in (out_dir / "stories").glob("*.json"):
        if f.name not in keep:
            f.unlink()
    for s in stories:
        (out_dir / "stories" / f"{s['id']}.json").write_text(
            json.dumps(s, ensure_ascii=False, indent=1), encoding="utf-8")


def main():
    ap = argparse.ArgumentParser()
    ap.add_argument("--reuse-articles", action="store_true")
    ap.add_argument("--offline", action="store_true")
    args = ap.parse_args()
    if args.offline:
        install_offline_mode()
        if REQUESTS_DIR.exists():
            shutil.rmtree(REQUESTS_DIR)

    outlets = load_outlets()
    names = {k: v["name"] for k, v in outlets.items()}
    all_camps = [c for c, _, _ in config.CAMPS if c in {o["camp_id"] for o in outlets.values()}]

    if args.reuse_articles and ARTICLES_CACHE.exists():
        saved = json.loads(ARTICLES_CACHE.read_text(encoding="utf-8"))
        articles, report = saved["articles"], saved["report"]
        log(f"Reusing {len(articles)} cached articles")
    else:
        articles, report = collect.collect()
        log(f"Collected {len(articles)} articles")
        for oid, r in report.items():
            if not r["articles"]:
                log(f"  no articles from {oid}: {r['errors']}")

    try:
        clusters = analyze.cluster(articles, names)
    except Pending:
        log(f"Offline: clustering request written to {REQUESTS_DIR}")
        ARTICLES_CACHE.parent.mkdir(parents=True, exist_ok=True)
        ARTICLES_CACHE.write_text(json.dumps({"articles": articles, "report": report}, ensure_ascii=False), encoding="utf-8")
        return
    log(f"Claude found {len(clusters.stories)} stories")

    selected = select_stories(clusters, articles, outlets)
    log(f"Selected {len(selected)} stories; fetching article text")
    collect.fetch_bodies([a for s in selected for a in s["articles"]])
    ARTICLES_CACHE.parent.mkdir(parents=True, exist_ok=True)
    ARTICLES_CACHE.write_text(json.dumps({"articles": articles, "report": report}, ensure_ascii=False), encoding="utf-8")

    def work(sel):
        try:
            return sel, analyze.analyse_story(sel["group"], sel["articles"], outlets), None
        except Pending:
            return sel, None, "pending"
        except Exception as e:
            return sel, None, f"{type(e).__name__}: {e}"

    stories, pending = [], 0
    with cf.ThreadPoolExecutor(max_workers=4) as ex:
        for sel, res, err in ex.map(work, selected):
            if res is None:
                pending += err == "pending"
                if err != "pending":
                    log(f"  analysis failed for '{sel['group'].headline_en}': {err}")
                continue
            stories.append(build_story(sel, res, outlets, all_camps))
    if pending:
        log(f"Offline: {pending} analysis requests written to {REQUESTS_DIR}")
    if not stories:
        # Never replace the live site's stories with an empty feed.
        log("No stories were analysed; leaving the existing data files untouched.")
        sys.exit(0 if pending else 1)
    write_outputs(stories, outlets, report)
    log(f"Wrote {len(stories)} stories to {config.WEB_DATA}")


if __name__ == "__main__":
    main()
