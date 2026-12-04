"""Group articles into stories and analyse each story's coverage with Claude.

Every Claude result is cached under data/cache/ keyed by its input, so a rerun
only pays for stories whose set of articles changed.
"""
import hashlib
import json
from typing import Literal

from pydantic import BaseModel, Field

from . import config

CLUSTER_DIR = config.CACHE_DIR / "clusters"
ANALYSIS_DIR = config.CACHE_DIR / "analysis"
EXTRAS_DIR = config.CACHE_DIR / "extras"
MATCH_DIR = config.CACHE_DIR / "matches"
VISUALS_DIR = config.CACHE_DIR / "visuals"


# ---------- result shapes (Claude fills these via structured outputs) ----------

class StoryGroup(BaseModel):
    headline_ar: str = Field(description="Neutral Arabic headline for the event")
    headline_en: str = Field(description="Neutral English headline for the event")
    article_numbers: list[int] = Field(description="Numbers of the articles about this event")


class Clusters(BaseModel):
    stories: list[StoryGroup]


class LoadedPhrase(BaseModel):
    text: str = Field(description="The exact phrase as it appears in the article (Arabic)")
    text_en: str = Field(default="", description="The phrase translated into English")
    why_ar: str
    why_en: str


class ArticleAnalysis(BaseModel):
    number: int = Field(description="The article's number from the input")
    title_en: str = Field(default="", description="The article's headline translated into English, keeping its tone")
    emotion: int = Field(description="Emotional intensity 0-100: 0 flat wire copy, 50 charged, 100 inflammatory")
    emotion_label: Literal["calm", "charged", "inflammatory"]
    loaded_phrases: list[LoadedPhrase] = Field(description="Up to 3 emotionally loaded or slanted phrases; empty if none")
    framing_ar: str = Field(description="One sentence on how this article frames the event")
    framing_en: str


class Fact(BaseModel):
    text_ar: str
    text_en: str


class DisputedClaim(BaseModel):
    claim_ar: str
    claim_en: str
    asserted_by: list[str] = Field(description="Outlet ids that report or endorse the claim")
    disputed_by: list[str] = Field(description="Outlet ids that contradict it or report a different version")


class Term(BaseModel):
    term: str = Field(description="The word or phrase as used (Arabic)")
    term_en: str = Field(default="", description="A literal English translation that keeps the loaded sense")
    outlets: list[str] = Field(description="Outlet ids that use it")


class WordChoice(BaseModel):
    concept_ar: str
    concept_en: str
    terms: list[Term] = Field(description="At least two different terms for the same thing")


class BlameEntry(BaseModel):
    camp: str = Field(description="Camp id")
    villain_ar: str
    villain_en: str
    victim_ar: str
    victim_en: str
    hero_ar: str
    hero_en: str


class InvolvedParty(BaseModel):
    camp: str = Field(description="Camp id of a backer that is itself a party to this story")
    role_ar: str
    role_en: str


class StoryAnalysis(BaseModel):
    headline_ar: str
    headline_en: str
    summary_ar: str = Field(description="2-3 neutral sentences: what happened, according to the coverage")
    summary_en: str
    tags: list[str] = Field(description="2-4 short English topic tags, e.g. 'Yemen', 'Gaza', 'Economy'")
    tags_ar: list[str] = Field(default_factory=list, description="The same tags in Arabic, in the same order")
    agreed_facts: list[Fact] = Field(description="Facts every camp that covered the story reports or does not contest")
    disputed_claims: list[DisputedClaim]
    word_choices: list[WordChoice] = Field(description="Concepts that different outlets name differently; empty if none")
    blame_map: list[BlameEntry] = Field(description="One entry per camp that covered the story")
    involved_parties: list[InvolvedParty] = Field(description="Camps whose backing state or group is a party to the events")
    articles: list[ArticleAnalysis]


class StoryExtras(BaseModel):
    search_queries_ar: list[str] = Field(
        description="2 short Arabic news-search queries (3-6 words each) that would find other outlets' reports of this exact event")
    quiz_article_number: int = Field(
        description="The article whose headline most clearly shows its camp's framing, as a fair guess-the-camp puzzle")
    quiz_why_en: str = Field(description="One sentence: which words or framing in that headline give its camp away")
    quiz_why_ar: str


class StoryMatch(BaseModel):
    same_story_numbers: list[int] = Field(description="Numbers of the candidate headlines that report this same event")


Depicts = Literal["casualties", "children", "fighters_weapons", "security_forces", "officials", "crowds_protest",
                  "destruction", "military_hardware", "map_graphic", "everyday_life", "other"]


class ImageRead(BaseModel):
    number: int = Field(description="The image's number from the input")
    depicts: list[Depicts] = Field(description="1-3 things the photo shows")
    description_en: str = Field(description="What the photo shows, in one plain sentence")
    description_ar: str
    emphasis_en: str = Field(description="What this choice of photo puts in front of the reader, in one sentence")
    emphasis_ar: str
    intensity: int = Field(description="0 neutral, 1 tense, 2 distressing, 3 very graphic")
    graphic: bool = Field(description="Shows dead or wounded people (adults or children), blood or human remains")
    children_harmed: bool = Field(description="Shows a child who is dead, wounded or in distress")
    matches_story: Literal["yes", "no", "unclear"] = Field(
        description="'no' for the outlet's own logo, a stock photo, or a picture of something other than this event; an official emblem of a party to the story counts as 'yes'")


class CampVisual(BaseModel):
    camp: str = Field(description="Camp id")
    line_en: str = Field(description="One sentence on what this camp's outlets chose to show")
    line_ar: str


class Visuals(BaseModel):
    summary_en: str = Field(description="1-2 sentences comparing what the different camps chose to show")
    summary_ar: str
    by_camp: list[CampVisual]
    images: list[ImageRead]


# ---------- Claude calls ----------

def _client():
    import anthropic
    return anthropic.Anthropic()


def _ask(system: str, prompt: str, shape: type[BaseModel], effort: str, images: list | None = None) -> BaseModel:
    """images: [(label, base64 JPEG, source url)], sent before the prompt, each after its label."""
    client = _client()
    content = prompt
    if images:
        content = []
        for label, data, _url in images:
            content += [{"type": "text", "text": label},
                        {"type": "image", "source": {"type": "base64", "media_type": "image/jpeg", "data": data}}]
        content.append({"type": "text", "text": prompt})
    # Streamed: the SDK refuses non-streaming calls this large (they can outlast an idle connection).
    with client.beta.messages.stream(
        model=config.MODEL,
        max_tokens=32000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": effort},
        system=system,
        messages=[{"role": "user", "content": content}],
        output_format=shape,
    ) as stream:
        response = stream.get_final_message()
    if response.stop_reason == "refusal":
        raise RuntimeError(f"Claude declined: {response.stop_details}")
    if response.stop_reason == "max_tokens":
        raise RuntimeError("Claude's answer was cut off (max_tokens)")
    return response.parsed_output


def _key(obj) -> str:
    return hashlib.sha1(json.dumps(obj, ensure_ascii=False, sort_keys=True).encode()).hexdigest()[:16]


def _cached(dirpath, key, shape, make):
    path = dirpath / f"{key}.json"
    if path.exists():
        return shape.model_validate_json(path.read_text(encoding="utf-8"))
    result = make()
    dirpath.mkdir(parents=True, exist_ok=True)
    path.write_text(result.model_dump_json(indent=2), encoding="utf-8")
    return result


CLUSTER_SYSTEM = """You group Arabic news headlines into stories.
A story is one specific news event or development (for example "Houthi drone strike on a Saudi oil facility on 3 Dec"), not a broad topic ("Yemen war").
Group articles from different outlets that report the same event, even if their wording and framing differ sharply.
Only return stories with at least two articles. Skip sport, celebrity, weather and lifestyle items.
Headlines you write must be neutral: no outlet's loaded vocabulary."""


def cluster(articles: list[dict], outlet_names: dict) -> Clusters:
    lines = []
    for i, a in enumerate(articles):
        extra = f" — {a['summary'][:160]}" if a.get("summary") else ""
        lines.append(f"{i} | {outlet_names[a['outlet_id']]} | {a['title']}{extra}")
    prompt = ("Group these articles into stories. Each line is: number | outlet | headline — summary.\n\n"
              + "\n".join(lines))
    key = _key([a["id"] for a in articles])
    return _cached(CLUSTER_DIR, key, Clusters, lambda: _ask(CLUSTER_SYSTEM, prompt, Clusters, "medium"))


ANALYSIS_SYSTEM = """You compare how differently backed Arabic-language media covered the same news story.
Your readers live in the Middle East and want to see past their own media bubble. Be strictly even-handed:
- Describe, don't judge. Never say which outlet is right; report what each says and how.
- Ground every point in the articles given. Do not add outside facts.
- "Agreed facts" are things every camp that covered the story reports or leaves unchallenged. Lead with common ground.
- In each agreed fact, wrap 1-3 key words or phrases (who, what, where, numbers) in **double asterisks**, in both languages, e.g. "**Iran's army** shot down a **reconnaissance drone**".
- "Disputed claims" are claims some outlets make and others contradict or leave out in favour of a different version.
- "Word choices" capture loaded vocabulary: e.g. "martyr" vs "killed", "resistance" vs "militia", "occupation" vs a place name.
- The blame map gives, per camp, who its outlets cast as villain, victim and hero. Write "none" when an outlet assigns no such role.
- Emotion scores rate the language, not the event: a calm report of a tragedy is calm.
- "Involved parties" are camps whose own state or group is an actor in the events (e.g. a Saudi-owned outlet reporting a strike on Saudi Arabia).
- Translate every article headline, loaded phrase and term into English faithfully, keeping its tone and loaded words (e.g. "martyr", not "killed").
Write Arabic fields in Modern Standard Arabic and English fields in plain English. Keep each field short."""


def analyse_story(group: StoryGroup, arts: list[dict], outlets: dict) -> StoryAnalysis:
    camp_ids = ", ".join(c[0] for c in config.CAMPS)
    parts = []
    for i, a in enumerate(arts):
        o = outlets[a["outlet_id"]]
        text = a.get("body") or a.get("summary") or "(headline only)"
        parts.append(
            f"<article number=\"{i}\" outlet_id=\"{a['outlet_id']}\" outlet=\"{o['name']}\" camp=\"{o['camp_id']}\" "
            f"owner=\"{o['owner']}\">\n<headline>{a['title']}</headline>\n<text>{text[:3000]}</text>\n</article>")
    prompt = (f"Story: {group.headline_en} / {group.headline_ar}\n"
              f"Camp ids you may use: {camp_ids}\n\n" + "\n\n".join(parts)
              + "\n\nAnalyse this coverage. Return one entry in `articles` for every article number.")
    return _cached(ANALYSIS_DIR, analysis_key(arts), StoryAnalysis,
                   lambda: _ask(ANALYSIS_SYSTEM, prompt, StoryAnalysis, "high"))


def analysis_key(arts: list[dict]) -> str:
    """Cache key analyse_story uses; exposed so cached results can be produced elsewhere."""
    # v2: translations. v3: highlights in agreed facts. v4: the Newest List camps.
    return _key({"v": 4, "story": sorted(a["id"] for a in arts), "bodies": [bool(a.get("body")) for a in arts]})


def cluster_key(articles: list[dict]) -> str:
    return _key([a["id"] for a in articles])


# ---------- extras: quiz pick and search queries ----------

EXTRAS_SYSTEM = """You help a news-literacy app built on Arabic-language media from differently backed outlets.
1. Write two short Arabic search queries that would find other outlets' reports of this same event:
   use the names, places and nouns any outlet would use, not one side's loaded words.
2. Pick one headline for a "guess which camp published this" game: the headline whose wording or framing
   most clearly reflects its camp, so a careful reader could fairly work it out. Prefer telling word choices
   over outlet names or bylines. Explain the clue in one neutral sentence: describe the wording, do not judge it."""


def story_extras(story: dict, outlets: dict) -> StoryExtras:
    """story: the app's story dict (its articles carry outlet_id, title)."""
    lines = [f"{i} | camp: {outlets[a['outlet_id']]['camp_id']} | {a['title']}"
             for i, a in enumerate(story["articles"])]
    prompt = (f"Event: {story['headline_en']} / {story['headline_ar']}\n{story['summary_en']}\n\n"
              "Headlines (number | camp | headline):\n" + "\n".join(lines))
    key = _key({"v": 1, "story": story["id"], "titles": [a["title"] for a in story["articles"]]})
    return _cached(EXTRAS_DIR, key, StoryExtras, lambda: _ask(EXTRAS_SYSTEM, prompt, StoryExtras, "low"))


MATCH_SYSTEM = """You check search results against a news event. A candidate matches only if it reports the same
specific event (same incident, decision or statement), not merely the same topic, place or people.
When unsure, leave it out."""


def match_candidates(story: dict, candidates: list[dict]) -> StoryMatch:
    lines = [f"{i} | {c['publisher']} | {c['published_at'][:10]} | {c['title']}" for i, c in enumerate(candidates)]
    prompt = (f"Event ({story['first_seen'][:10]}): {story['headline_en']} / {story['headline_ar']}\n"
              f"{story['summary_en']}\n\nCandidates (number | site | date | headline):\n" + "\n".join(lines))
    key = _key({"v": 1, "story": story["id"], "candidates": [c["url"] for c in candidates]})
    return _cached(MATCH_DIR, key, StoryMatch, lambda: _ask(MATCH_SYSTEM, prompt, StoryMatch, "low"))


# ---------- visuals: what each outlet chose to show ----------

VISUALS_SYSTEM = """You compare the photos that differently backed Arabic-language outlets chose to illustrate the same story.
Picture choice is part of framing: one outlet may lead with a wounded child, another with armed fighters or
a smiling official, for the same event. Describe what each photo shows and what that choice puts in front
of the reader. Be strictly even-handed:
- Describe, don't accuse. Say what a photo emphasises ("puts civilian loss at the centre", "shows the target
  as armed men"), not what the outlet intended or whether it is right.
- Flag graphic content honestly so the app can blur it. Do not describe injuries in more detail than needed.
- A logo, a generic file photo or a picture of something else is matches_story "no"; say so plainly.
- Compare camps in by_camp: one entry per camp that has at least one photo.
Write Arabic in Modern Standard Arabic and English in plain English. Keep each field short."""

MAX_IMAGES = 12


def fetch_image(url: str) -> str:
    """The photo at url as base64 JPEG, at most 1024 px on its longest side; '' if it cannot be read."""
    import base64
    import io

    import httpx
    from PIL import Image
    try:
        r = httpx.get(url, headers={"User-Agent": config.USER_AGENT}, timeout=20, follow_redirects=True)
        if r.status_code != 200 or len(r.content) < 2000:
            return ""
        im = Image.open(io.BytesIO(r.content))
        im.thumbnail((1024, 1024))
        if min(im.size) < 120:
            return ""  # icons and tracking pixels
        buf = io.BytesIO()
        im.convert("RGB").save(buf, "JPEG", quality=82)
        return base64.b64encode(buf.getvalue()).decode()
    except Exception:
        return ""


def photo_of(a: dict) -> str:
    return a.get("image") or a.get("photo") or ""


def story_visuals(story: dict, outlets: dict) -> tuple[Visuals, list[str]] | None:
    """Claude's reading of the story's photos, and the photo URL behind each image number
    (map answers back to articles by URL: article positions change between runs).
    None when the story has no usable photos."""
    seen, picks = set(), []
    for a in story["articles"]:
        if (url := photo_of(a)) and url not in seen:
            seen.add(url)
            picks.append(a)
    picks = picks[:MAX_IMAGES]
    if not picks:
        return None
    key = _key({"v": 2, "story": story["id"], "images": [photo_of(a) for a in picks]})
    path = VISUALS_DIR / f"{key}.json"
    index_path = VISUALS_DIR / f"{key}.index.json"
    if path.exists() and index_path.exists():
        return Visuals.model_validate_json(path.read_text(encoding="utf-8")), json.loads(index_path.read_text())

    images, kept = [], []
    for a in picks:
        data = fetch_image(photo_of(a))
        if not data:
            continue
        o = outlets[a["outlet_id"]]
        kept.append(photo_of(a))
        images.append((f"Image {len(kept) - 1}: {o['name']} (camp: {o['camp_id']}), headline: {a['title']}",
                       data, photo_of(a)))
    if not images:
        return None
    shown = {outlets[a["outlet_id"]]["name"] for a in picks if photo_of(a) in kept}
    unseen = sorted({outlets[a["outlet_id"]]["name"] + f" (camp: {outlets[a['outlet_id']]['camp_id']})"
                     for a in story["articles"] if outlets[a["outlet_id"]]["name"] not in shown})
    VISUALS_DIR.mkdir(parents=True, exist_ok=True)
    index_path.write_text(json.dumps(kept))
    prompt = (f"Story: {story['headline_en']} / {story['headline_ar']}\n{story['summary_en']}\n\n"
              "Above are the photos each outlet used. Return one entry in `images` for every image number.\n"
              + (f"No photo was available for: {', '.join(unseen)}. Say nothing about what those outlets showed, "
                 "and do not generalise ('no outlet', 'most outlets') beyond the photos above.\n" if unseen else "")
              + "A by_camp line based on a single outlet's photo names that outlet rather than speaking for the whole camp.")
    result = _cached(VISUALS_DIR, key, Visuals,
                     lambda: _ask(VISUALS_SYSTEM, prompt, Visuals, "medium", images=images))
    return result, kept
