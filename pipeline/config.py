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

# How notes refer to a camp's outlets ("Covered almost only by ...") and to the
# backer itself ("... is backed by ..."), in English and grammatical Arabic.
CAMP_OUTLETS_PHRASE = {
    "qatar": ("Qatari-backed outlets", "وسائل الإعلام المدعومة من قطر"),
    "saudi-arabia": ("Saudi-backed outlets", "وسائل الإعلام المدعومة من السعودية"),
    "uae": ("UAE-backed outlets", "وسائل الإعلام المدعومة من الإمارات"),
    "egypt": ("Egyptian state outlets", "وسائل الإعلام الرسمية المصرية"),
    "iran-allies": ("outlets aligned with Iran and its allies", "وسائل الإعلام المحسوبة على إيران وحلفائها"),
    "turkey": ("Turkish state outlets", "وسائل الإعلام الرسمية التركية"),
    "russia": ("Russian state outlets", "وسائل الإعلام الرسمية الروسية"),
    "china": ("Chinese state outlets", "وسائل الإعلام الرسمية الصينية"),
    "western": ("Western public broadcasters", "هيئات البث العامة الغربية"),
    "israel": ("Israeli outlets", "وسائل الإعلام الإسرائيلية"),
    "local-government": ("local government outlets", "وسائل الإعلام الحكومية المحلية"),
    "local-party-faction": ("party or faction outlets", "وسائل الإعلام الحزبية أو الفصائلية"),
    "local-private-owner": ("privately owned local outlets", "وسائل الإعلام المحلية الخاصة"),
    "independent": ("independent outlets", "وسائل الإعلام المستقلة"),
}
CAMP_BACKER_PHRASE = {
    "qatar": ("Qatar", "قطر"),
    "saudi-arabia": ("Saudi Arabia", "السعودية"),
    "uae": ("the UAE", "الإمارات"),
    "egypt": ("the Egyptian state", "الدولة المصرية"),
    "iran-allies": ("Iran and its allies", "إيران وحلفائها"),
    "turkey": ("the Turkish state", "الدولة التركية"),
    "russia": ("the Russian state", "الدولة الروسية"),
    "china": ("the Chinese state", "الدولة الصينية"),
    "western": ("a Western government", "حكومة غربية"),
    "israel": ("the Israeli state", "الدولة الإسرائيلية"),
    "local-government": ("a local government", "حكومة محلية"),
    "local-party-faction": ("a local party or faction", "حزب أو فصيل محلي"),
}
