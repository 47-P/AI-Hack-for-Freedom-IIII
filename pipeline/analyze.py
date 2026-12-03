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
    highlights_ar: list[str] = Field(default_factory=list, description="1-3 key words or phrases copied exactly from text_ar: who, what, where, numbers")
    highlights_en: list[str] = Field(default_factory=list, description="1-3 key words or phrases copied exactly from text_en: who, what, where, numbers")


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


# ---------- Claude calls ----------

def _client():
    import anthropic
    return anthropic.Anthropic()


def _ask(system: str, prompt: str, shape: type[BaseModel], effort: str) -> BaseModel:
    client = _client()
    # Streamed: the SDK refuses non-streaming calls this large (they can outlast an idle connection).
    with client.beta.messages.stream(
        model=config.MODEL,
        max_tokens=32000,
        betas=["server-side-fallback-2026-07-01"],
        fallbacks="default",
        output_config={"effort": effort},
        system=system,
        messages=[{"role": "user", "content": prompt}],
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
- For each agreed fact, pick 1-3 key words or phrases (who, what, where, numbers) to highlight, copied exactly from its text in each language.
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
    # v2: translations of headlines, phrases and terms. v3: highlights in agreed facts.
    return _key({"v": 3, "story": sorted(a["id"] for a in arts), "bodies": [bool(a.get("body")) for a in arts]})


def cluster_key(articles: list[dict]) -> str:
    return _key([a["id"] for a in articles])
