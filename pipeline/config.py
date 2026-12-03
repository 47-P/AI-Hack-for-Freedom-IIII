"""Settings and the list of outlets the pipeline follows."""
import os
from pathlib import Path

ROOT = Path(__file__).resolve().parent.parent
MASTER_JSON = ROOT / "data" / "outlets.json"
CACHE_DIR = ROOT / "data" / "cache"
WEB_DATA = ROOT / "web" / "public" / "data"

MODEL = os.environ.get("NEWS_MODEL", "claude-opus-5-5")
WINDOW_HOURS = int(os.environ.get("NEWS_WINDOW_HOURS", "48"))
MAX_STORIES = int(os.environ.get("NEWS_MAX_STORIES", "16"))
MIN_OUTLETS_PER_STORY = 2

USER_AGENT = ("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 "
              "(KHTML, like Gecko) Chrome/131.0 Safari/537.36")


def google_news(domain: str) -> str:
    """Google News search feed for one site; used when an outlet blocks or lacks RSS."""
    from urllib.parse import quote
    q = quote(f"site:{domain} when:2d")
    return f"https://news.google.com/rss/search?q={q}&hl=ar&gl=EG&ceid=EG:ar"


# The 20 outlets in scope (ids match data/outlets.json). Each lists the feeds
# to read; "google" feeds give headlines only, with Google News redirect links.
OUTLETS = [
    {"id": "bbc-news-arabic", "feeds": ["https://feeds.bbci.co.uk/arabic/rss.xml"]},
    {"id": "france-24-arabic", "feeds": ["https://www.france24.com/ar/rss"]},
    {"id": "dw-arabic", "feeds": ["https://rss.dw.com/xml/rss-ar-all"]},
    {"id": "makan-33", "feeds": [google_news("makan.org.il")]},
    {"id": "al-jazeera-arabic", "feeds": ["https://www.aljazeera.net/rss"]},
    {"id": "al-araby-tv-al-araby-al-jadeed", "website": "https://alaraby.co.uk",
     "feeds": [google_news("alaraby.co.uk")]},
    {"id": "al-arabiya", "feeds": [google_news("alarabiya.net")]},
    {"id": "asharq-al-awsat", "feeds": ["https://aawsat.com/feed"]},
    {"id": "independent-arabia", "feeds": ["https://www.independentarabia.com/rss.xml"]},
    {"id": "sky-news-arabia", "feeds": ["https://www.skynewsarabia.com/rss"]},
    {"id": "anadolu-agency-arabic", "feeds": ["https://www.aa.com.tr/ar/rss/default?cat=guncel"]},
    {"id": "rt-arabic", "feeds": ["https://arabic.rt.com/rss/"]},
    {"id": "al-ahram", "feeds": [google_news("ahram.org.eg")]},
    {"id": "lbci", "feeds": ["https://www.lbcgroup.tv/Rss/latest-news/ar"]},
    {"id": "al-mayadeen", "feeds": [google_news("almayadeen.net")]},
    {"id": "al-alam", "feeds": [google_news("alalam.ir")]},
    {"id": "irna-arabic", "feeds": ["https://ar.irna.ir/rss"]},
    {"id": "al-masirah", "website": "https://almasirah.net.ye",
     "feeds": ["https://www.almasirah.net.ye/rss.php", google_news("almasirah.net.ye"),
               google_news("masirahtv.net")]},
    {"id": "daraj-media", "feeds": ["https://daraj.media/feed/"]},
    {"id": "mada-masr", "feeds": ["https://www.madamasr.com/feed/"]},
]

CAMPS = [  # id, name in the master sheet, Arabic name
    ("qatar", "Qatar", "قطر"),
    ("saudi-arabia", "Saudi Arabia", "السعودية"),
    ("uae", "UAE", "الإمارات"),
    ("egypt", "Egypt", "مصر"),
    ("iran-allies", "Iran & allies", "إيران وحلفاؤها"),
    ("turkey", "Turkey", "تركيا"),
    ("russia", "Russia", "روسيا"),
    ("china", "China", "الصين"),
    ("western", "Western", "الإعلام الغربي"),
    ("israel", "Israel", "إسرائيل"),
    ("local-government", "Local government", "حكومة محلية"),
    ("local-party-faction", "Local party or faction", "حزب أو فصيل محلي"),
    ("local-private-owner", "Local private owner", "مالك خاص محلي"),
    ("independent", "Independent", "مستقل"),
]
CONTROLS = [
    ("state-owned", "State-owned", "مملوكة للدولة"),
    ("state-funded", "State-funded", "ممولة من الدولة"),
    ("public-broadcaster", "Public broadcaster", "هيئة بث عامة"),
    ("party-or-armed-faction", "Party or armed faction", "حزب أو فصيل مسلح"),
    ("businessman-owned", "Businessman-owned", "مملوكة لرجل أعمال"),
    ("independent", "Independent", "مستقلة"),
    ("undisclosed-disputed", "Undisclosed / disputed", "غير معلن أو متنازع عليه"),
]
# Camps that are foreign or regional state backers; a story that ignores one of
# these while most others cover it is flagged as a blindspot.
BACKER_CAMPS = ["qatar", "saudi-arabia", "uae", "egypt", "iran-allies", "turkey",
                "russia", "western", "israel"]
