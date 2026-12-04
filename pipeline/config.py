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


# The outlets in scope, from the "Newest List" sheet (ids match data/outlets.json).
# Each has its camp and the feeds
# to read; "google" feeds give headlines only, with Google News redirect links.
OUTLETS = [  # grouped as in the "Newest List" sheet
    # Saudi
    {"id": "al-arabiya", "camp": "saudi-arabia", "feeds": [google_news("alarabiya.net")]},
    {"id": "asharq-al-awsat", "camp": "saudi-arabia", "feeds": ["https://aawsat.com/feed"]},
    {"id": "independent-arabia", "camp": "saudi-arabia", "feeds": ["https://www.independentarabia.com/rss.xml"]},
    # Qatari
    {"id": "al-jazeera-arabic", "camp": "qatar", "feeds": ["https://www.aljazeera.net/rss"]},
    {"id": "al-araby-tv-al-araby-al-jadeed", "camp": "qatar", "website": "https://alaraby.co.uk",
     "feeds": [google_news("alaraby.co.uk")]},
    {"id": "qatar-news-agency", "camp": "qatar", "feeds": [google_news("qna.org.qa")]},
    # Emirati
    {"id": "sky-news-arabia", "camp": "uae", "feeds": ["https://www.skynewsarabia.com/rss"]},
    {"id": "al-ain-news", "camp": "uae", "feeds": [google_news("al-ain.com")]},
    {"id": "erem-news", "camp": "uae", "feeds": [google_news("eremnews.com")]},  # its own feeds return 403
    # Iran and its allies
    {"id": "al-alam", "camp": "iran-allies", "feeds": [google_news("alalam.ir")]},
    {"id": "al-mayadeen", "camp": "iran-allies", "feeds": [google_news("almayadeen.net")]},
    {"id": "al-masirah", "camp": "iran-allies", "website": "https://almasirah.net.ye",
     "feeds": ["https://www.almasirah.net.ye/rss.php", google_news("almasirah.net.ye"),
               google_news("masirahtv.net")]},
    # Israeli ("Israel Speaks Arabic" is left out: it posts on social media, with no feed to read)
    {"id": "makan-33", "camp": "israel", "feeds": [google_news("makan.org.il")]},
    {"id": "i24news-arabic", "camp": "israel", "website": "https://i24news.tv/ar",
     "feeds": [google_news("i24news.tv")]},
    # European
    {"id": "bbc-news-arabic", "camp": "european", "feeds": ["https://feeds.bbci.co.uk/arabic/rss.xml"]},
    {"id": "france-24-arabic", "camp": "european", "feeds": ["https://www.france24.com/ar/rss"]},
    {"id": "dw-arabic", "camp": "european", "feeds": ["https://rss.dw.com/xml/rss-ar-all"]},
    # American (only Alhurra is government-funded; CNN Arabic and Al-Monitor are privately owned)
    # Alhurra's feed gives 10 items a page (about a day), and puts the subheading in the title.
    {"id": "alhurra", "camp": "united-states", "split_title": True,
     "feeds": ["https://alhurra.com/feed", "https://alhurra.com/feed?paged=2"]},
    # CNN Arabic's robots.txt disallows /api/ (where its RSS lives) for every crawler and opts out of AI agents by name,
    # so we take only headlines and links from Google News and never load arabic.cnn.com pages (no_fetch).
    {"id": "cnn-arabic", "camp": "united-states", "no_fetch": True, "feeds": [google_news("arabic.cnn.com")]},
    # Al-Monitor's /ar/rss serves its English items, so its Arabic pages come from Google News.
    {"id": "al-monitor", "camp": "united-states", "feeds": [google_news("al-monitor.com/ar")]},
    # Independent
    {"id": "daraj-media", "camp": "independent", "feeds": ["https://daraj.media/feed/"]},
    {"id": "mada-masr", "camp": "independent", "feeds": ["https://www.madamasr.com/feed/"]},
    {"id": "raseef22", "camp": "independent", "feeds": ["https://raseef22.net/feed", google_news("raseef22.net")]},
]

# The app's funder groups ("camps"), from the "Newest List" sheet of
# "Updated Categories for the Pie Chart.xlsx". Each outlet's camp is set in OUTLETS below;
# the master sheet keeps its own, finer labels.
CAMPS = [  # id, English name, Arabic name
    ("saudi-arabia", "Saudi", "السعودية"),
    ("qatar", "Qatari", "قطر"),
    ("uae", "Emirati", "الإمارات"),
    ("iran-allies", "Iran & allies", "إيران وحلفاؤها"),
    ("israel", "Israeli", "إسرائيل"),
    ("european", "European", "أوروبا"),
    ("united-states", "American", "الولايات المتحدة"),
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
# Camps that are state backers; a story that ignores one of these while most
# others cover it is flagged as a blindspot.
BACKER_CAMPS = ["saudi-arabia", "qatar", "uae", "iran-allies", "israel", "european", "united-states"]

# How notes refer to a camp's outlets ("Covered almost only by ...") and to the
# backer itself ("... is backed by ..."), in English and grammatical Arabic.
CAMP_OUTLETS_PHRASE = {
    "saudi-arabia": ("Saudi-backed outlets", "وسائل الإعلام المدعومة من السعودية"),
    "qatar": ("Qatari-backed outlets", "وسائل الإعلام المدعومة من قطر"),
    "uae": ("Emirati-backed outlets", "وسائل الإعلام المدعومة من الإمارات"),
    "iran-allies": ("outlets aligned with Iran and its allies", "وسائل الإعلام المحسوبة على إيران وحلفائها"),
    "israel": ("Israeli outlets", "وسائل الإعلام الإسرائيلية"),
    "european": ("European public broadcasters", "هيئات البث العامة الأوروبية"),
    "united-states": ("US-based outlets", "وسائل الإعلام الأمريكية"),
    "independent": ("independent outlets", "وسائل الإعلام المستقلة"),
}
# "european" is left out on purpose: it groups several governments, so a story
# involving France says nothing about a conflict of interest at the BBC or DW.
# "united-states" is left out too: only Alhurra in it is government-funded.
CAMP_BACKER_PHRASE = {
    "saudi-arabia": ("Saudi Arabia", "السعودية"),
    "qatar": ("Qatar", "قطر"),
    "uae": ("the UAE", "الإمارات"),
    "iran-allies": ("Iran and its allies", "إيران وحلفائها"),
    "israel": ("the Israeli state", "الدولة الإسرائيلية"),
}

# Arabic for common topic tags, used when an analysis has no Arabic tags of its own.
TAG_AR = {
    "China": "الصين", "Coalition politics": "تحالفات سياسية", "Debt": "الديون", "Diplomacy": "دبلوماسية",
    "Drones": "مسيّرات", "ECO": "منظمة التعاون الاقتصادي", "Elections": "انتخابات", "Energy": "الطاقة",
    "Export controls": "قيود التصدير", "Federalism": "الفيدرالية", "France": "فرنسا", "Gaza": "غزة",
    "Hezbollah": "حزب الله", "Houthis": "الحوثيون", "Humanitarian aid": "المساعدات الإنسانية",
    "Iran": "إيران", "Iraq": "العراق", "Israel": "إسرائيل", "Judiciary": "القضاء", "Justice": "العدالة",
    "Kurdistan": "كردستان", "Lebanon": "لبنان", "Military": "الشؤون العسكرية", "Missile attacks": "هجمات صاروخية",
    "Naval blockade": "حصار بحري", "Netanyahu": "نتنياهو", "Oil": "النفط", "Pakistan": "باكستان",
    "Palestine": "فلسطين", "Protests": "احتجاجات", "Russia": "روسيا", "Saudi Arabia": "السعودية",
    "Shipping": "الملاحة", "Strait of Hormuz": "مضيق هرمز", "Syria": "سوريا", "Technology": "التكنولوجيا",
    "UK": "بريطانيا", "Ukraine": "أوكرانيا", "Ukraine war": "حرب أوكرانيا", "United States": "الولايات المتحدة",
    "Weather": "الطقس", "Yemen": "اليمن", "Egypt": "مصر", "Qatar": "قطر", "UAE": "الإمارات", "Turkey": "تركيا",
    "Jordan": "الأردن", "Sudan": "السودان", "Libya": "ليبيا", "Economy": "الاقتصاد", "Human rights": "حقوق الإنسان",
    "Media": "الإعلام", "Refugees": "اللاجئون", "Security": "الأمن", "West Bank": "الضفة الغربية",
}
