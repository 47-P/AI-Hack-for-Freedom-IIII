"""One-time merge of the two research sheets into data/outlets_master.xlsx.

After this runs, data/outlets_master.xlsx is the list to edit by hand.
Re-running this script rebuilds it from the two original sheets and
OVERWRITES any hand edits, so only re-run it on purpose.

Usage:  python scripts/merge_outlets.py
"""
import re
import sys
from pathlib import Path
from urllib.parse import urlparse

import openpyxl
from openpyxl.styles import Alignment, Font, PatternFill
from openpyxl.utils import get_column_letter
from openpyxl.worksheet.datavalidation import DataValidation

ROOT = Path(__file__).resolve().parent.parent
IRAQ_XLSX = ROOT / "media outlets and their affiliations.xlsx"
ARAB_XLSX = ROOT / "Arab world media outlets and their affiliations.xlsx"
OUT_XLSX = ROOT / "data" / "outlets_master.xlsx"

CAMPS = [
    ("Qatar", "Owned, funded or widely reported as backed by Qatar."),
    ("Saudi Arabia", "Owned or controlled by the Saudi state or its investment funds."),
    ("UAE", "Owned or backed by the UAE or its ruling families."),
    ("Egypt", "Owned by the Egyptian state or its intelligence-linked media group."),
    ("Iran & allies", "Iranian state and IRGC media, plus allied groups (Hezbollah, Houthis, Iraqi militias)."),
    ("Turkey", "Turkish state media, pro-government Turkish outlets and Turkey-backed parties."),
    ("Russia", "Russian state media in Arabic."),
    ("China", "Chinese state and state-linked media in Arabic."),
    ("Western", "US, UK, French, German and other European outlets broadcasting in Arabic."),
    ("Israel", "Israeli state and private outlets in Arabic."),
    ("Local government", "The national government of the country the outlet covers."),
    ("Local party or faction", "A domestic political party, movement or armed faction."),
    ("Local private owner", "A domestic businessman, family or politician-businessman."),
    ("Independent", "No state, party or tycoon line; funded by foundations, donors or readers."),
]
CONTROLS = [
    ("State-owned", "Owned or run directly by a state body (ministry, state broadcaster, army, ruling family)."),
    ("State-funded", "Formally separate from the state but paid for by it."),
    ("Public broadcaster", "Publicly funded with editorial independence written into law."),
    ("Party or armed faction", "Owned or run by a political party, movement or armed group."),
    ("Businessman-owned", "Owned by a private businessman, family or company."),
    ("Independent", "Run by an independent newsroom or foundation."),
    ("Undisclosed / disputed", "Ownership or funding is not public, or the outlet denies the reported backer."),
]
KINDS = [
    ("Newsroom", "A news outlet that publishes articles or bulletins. Counted in coverage."),
    ("Official / social account", "A government, army or faction account, not a newsroom. Shown as an official voice."),
    ("Non-news channel", "Mainly entertainment. Not collected for news."),
]
SCOPES = ["Pan-Arab", "Iraq", "Egypt", "Lebanon", "Syria", "Palestine", "Yemen", "Libya",
          "Jordan", "Morocco", "Algeria", "Sudan", "Israel (Arab citizens)"]

# original affiliation label -> (harmonised label, camp, control)
AFFILIATION = {
    "Iraqi state": ("Iraqi state", "Local government", "State-owned"),
    "Iran-backed militia": ("Iran-backed militia", "Iran & allies", "Party or armed faction"),
    "Shia party": ("Shia party", "Local party or faction", "Party or armed faction"),
    "Sunni politician / party": ("Sunni politician / party", "Local party or faction", "Party or armed faction"),
    "Businessman / politician-owned": ("Businessman / politician-owned", "Local private owner", "Businessman-owned"),
    "Private / independent": ("Private / independent", "Independent", "Independent"),
    "Kurdish – KDP": ("Kurdish – KDP", "Local party or faction", "Party or armed faction"),
    "Kurdish – PUK": ("Kurdish – PUK", "Local party or faction", "Party or armed faction"),
    "Kurdish – opposition": ("Kurdish – opposition", "Local party or faction", "Party or armed faction"),
    "Turkmen / Turkey-aligned": ("Turkmen / Turkey-aligned", "Turkey", "Party or armed faction"),
    "Qatari": ("Qatari state / funded", "Qatar", "State-funded"),
    "Qatari state / funded": ("Qatari state / funded", "Qatar", "State-funded"),
    "Saudi": ("Saudi state", "Saudi Arabia", "State-owned"),
    "Saudi state": ("Saudi state", "Saudi Arabia", "State-owned"),
    "Emirati": ("Emirati state / UAE-backed", "UAE", "State-owned"),
    "Emirati state / UAE-backed": ("Emirati state / UAE-backed", "UAE", "State-owned"),
    "Egyptian state": ("Egyptian state", "Egypt", "State-owned"),
    "National government": ("National government", "Local government", "State-owned"),
    "Muslim Brotherhood-aligned": ("Muslim Brotherhood-aligned", "Local party or faction", "Party or armed faction"),
    "Iranian state": ("Iranian state", "Iran & allies", "State-owned"),
    "Iranian IRGC-linked": ("Iranian IRGC-linked", "Iran & allies", "State-owned"),
    "Iran-aligned (regional)": ("Iran-aligned (Axis)", "Iran & allies", "Party or armed faction"),
    "Iran-aligned (Axis)": ("Iran-aligned (Axis)", "Iran & allies", "Party or armed faction"),
    "Palestinian faction": ("Palestinian faction", "Local party or faction", "Party or armed faction"),
    "Armed faction": ("Armed faction", "Local party or faction", "Party or armed faction"),
    "Lebanese party / family": ("Lebanese party / family", "Local party or faction", "Party or armed faction"),
    "Private / businessman-owned": ("Private / businessman-owned", "Local private owner", "Businessman-owned"),
    "Independent": ("Independent", "Independent", "Independent"),
    "Turkish state": ("Turkish state", "Turkey", "State-owned"),
    "Turkish pro-government (private)": ("Turkish pro-government (private)", "Turkey", "Businessman-owned"),
    "Russian state": ("Russian state", "Russia", "State-owned"),
    "Chinese state": ("Chinese state", "China", "State-owned"),
    "China-linked (private)": ("China-linked (private)", "China", "Businessman-owned"),
    "UK public": ("Western public broadcaster", "Western", "Public broadcaster"),
    "Western public broadcaster": ("Western public broadcaster", "Western", "Public broadcaster"),
    "Western private": ("Western private", "Western", "Businessman-owned"),
    "US government": ("US government", "Western", "State-funded"),
    "Israeli state": ("Israeli state", "Israel", "State-owned"),
    "Israeli (private)": ("Israeli (private)", "Israel", "Businessman-owned"),
}

# Per-outlet judgement calls, keyed by outlet id. Each can override camp,
# control or kind, and carries a note for the "Label check" column.
OVERRIDES = {
    "middle-east-eye": {"control": "Undisclosed / disputed",
        "check": "Owners undisclosed; Qatari funding is alleged and denied. Camp follows your sheet."},
    "al-quds-al-arabi": {"control": "Undisclosed / disputed",
        "check": "Qatari ownership is disputed; presents itself as independent."},
    "belqees-tv": {"control": "Undisclosed / disputed",
        "check": "Channel says it has no political affiliation; Qatari funding comes from one 2024 study."},
    "libya-al-ahrar": {"check": "Owners are Libyan businessmen; Qatari support was facilities and staff."},
    "al-ghad-tv": {"control": "State-funded", "check": "Emirati funding is reported, not confirmed."},
    "sky-news-arabia": {"check": "Owned by a ruling-family member; counted as state-owned."},
    "al-mayadeen": {"control": "Undisclosed / disputed",
        "check": "Funders undisclosed; denies Iranian funding. Camp follows your sheet."},
    "rudaw": {"control": "Undisclosed / disputed",
        "check": "Describes itself as independent; KDP alignment is widely reported."},
    "al-rabiaa-tv": {"control": "Undisclosed / disputed", "check": "Ownership is not public."},
    "al-sumaria": {"control": "Businessman-owned",
        "check": "Owned by private businessmen (full list unpublished) but generally seen as independent."},
    "dijlah-tv": {"check": "Owner became Iraq's Prime Minister in May 2026; could be counted as government-linked."},
    "afaq-tv": {"check": "Maliki is described as friendly to Iran; kept as a local party, not in the Iran camp."},
    "al-aqsa-tv": {"check": "Your sheet lists Hamas as a Palestinian faction, not Iran-aligned; kept as a local faction."},
    "mekameleen": {"check": "Exiled opposition channel; Qatari funding is alleged by Egyptian media."},
    "lbci": {"camp": "Local private owner", "control": "Businessman-owned",
        "check": "Family-owned; split out of 'Lebanese party / family'."},
    "mtv-lebanon": {"camp": "Local private owner", "control": "Businessman-owned",
        "check": "Family-owned but known for echoing the Lebanese Forces' line."},
    "al-jadeed": {"camp": "Local private owner", "control": "Businessman-owned",
        "check": "Family-owned; split out of 'Lebanese party / family'."},
    "makan-33": {"check": "Kan is a public broadcaster by law, but your sheet labels it Israeli state. "
        "Western public broadcasters are marked 'Public broadcaster'; decide whether Makan should be too."},
    "hala-tv": {"check": "Arab-owned commercial channel inside Israel; camp 'Israel' follows your sheet."},
    "al-qahera-news": {"check": "Focus set to Pan-Arab (your sheet says 'Egypt / pan-Arab')."},
    "radio-sawa": {"check": "Focus set to Pan-Arab; now only streams for Iraq and Sudan."},
    "idf-arabic-spokesperson": {"kind": "Official / social account"},
    "israel-speaks-arabic-foreign-ministry": {"kind": "Official / social account"},
    "sabereen-news": {"kind": "Official / social account",
        "check": "Telegram-only militia channel; treated as an official voice, not a newsroom."},
    "mbc-iraq": {"kind": "Non-news channel", "check": "Entertainment channel; licence revoked in Iraq (Oct 2024)."},
}

SCOPE_MAP = {
    "Pan-Arab (English & Arabic)": "Pan-Arab",
    "Pan-Arab (Egypt-based)": "Pan-Arab",
    "Egypt / pan-Arab": "Pan-Arab",
    "Iraq & Sudan (earlier pan-Arab)": "Pan-Arab",
    "Pan-Arab (Shia audiences)": "Pan-Arab",
    "Israel's Arab citizens": "Israel (Arab citizens)",
}

URL_RE = re.compile(r"https?://[^\s)]+")


def clean(v):
    return "" if v is None else re.sub(r"\s+", " ", str(v)).strip()


def slugify(name):
    s = name.lower().replace("+", "plus-")
    s = re.sub(r"[^a-z0-9]+", "-", s).strip("-")
    return s


def url_key(url):
    """Host + path, used to spot the same outlet in both sheets."""
    if not url:
        return ""
    p = urlparse(url)
    return (p.netloc.lower().removeprefix("www.") + p.path.rstrip("/")).lower()


def read_sheet(path, cols, default_scope=None):
    """cols maps field name -> header text in that sheet."""
    ws = openpyxl.load_workbook(path).worksheets[0]
    header = {clean(c.value).lower(): c.column for c in ws[1] if c.value}
    idx = {f: header[h.lower()] for f, h in cols.items()}
    rows = []
    for r in range(2, ws.max_row + 1):
        name = clean(ws.cell(r, idx["name"]).value)
        if not name:
            continue
        rec = {f: clean(ws.cell(r, c).value) for f, c in idx.items()}
        urls = URL_RE.findall(rec["website"])
        rec["website"] = urls[0] if urls else ""
        rec["other_links"] = urls[1:]
        if "scope" not in rec:
            rec["scope"] = default_scope
        src = ws.cell(r, idx["sources"])
        rec["sources"] = [s.strip() for s in rec["sources"].split(";") if s.strip()]
        rec["source_links"] = [src.hyperlink.target] if src.hyperlink and src.hyperlink.target else []
        rows.append(rec)
    return rows


def uniq(items):
    out = []
    for i in items:
        if i and i not in out:
            out.append(i)
    return out


def build():
    iraq = read_sheet(IRAQ_XLSX, {
        "name": "Outlet", "name_ar": "Arabic name", "website": "Website Link",
        "affiliation": "Affiliation", "owner": "Owner / backer", "type": "Type",
        "based_in": "Based in", "status": "Status (Dec 2026)",
        "notes": "Notes & red flags", "sources": "Sources"}, default_scope="Iraq")
    arab = read_sheet(ARAB_XLSX, {
        "name": "Outlet", "name_ar": "Arabic name", "website": "webdite link",
        "affiliation": "Affiliation", "scope": "Country / focus", "owner": "Owner / backer",
        "type": "Type", "based_in": "Based in", "status": "Status (Dec 2026)",
        "notes": "Notes & red flags", "sources": "Sources"})

    merged = []
    by_url = {}
    for rec in arab:
        rec.update(source_sheet="Arab world", iraq_status="", iraq_notes="")
        merged.append(rec)
        if rec["website"]:
            by_url[url_key(rec["website"])] = rec

    overlaps = 0
    for rec in iraq:
        twin = by_url.get(url_key(rec["website"])) if rec["website"] else None
        if twin:
            overlaps += 1
            twin["source_sheet"] = "Both"
            twin["iraq_status"] = rec["status"]
            twin["iraq_notes"] = rec["notes"]
            twin["sources"] = uniq(twin["sources"] + rec["sources"])
            twin["source_links"] = uniq(twin["source_links"] + rec["source_links"])
        else:
            rec.update(source_sheet="Iraq", iraq_status="", iraq_notes="")
            merged.append(rec)

    seen = set()
    for rec in merged:
        rec["id"] = slugify(rec["name"])
        if rec["id"] in seen:
            sys.exit(f"Duplicate id: {rec['id']}")
        seen.add(rec["id"])
        if rec["affiliation"] not in AFFILIATION:
            sys.exit(f"Unmapped affiliation {rec['affiliation']!r} for {rec['name']}")
        label, camp, control = AFFILIATION[rec["affiliation"]]
        o = OVERRIDES.get(rec["id"], {})
        rec["affiliation"] = label
        rec["camp"] = o.get("camp", camp)
        rec["control"] = o.get("control", control)
        rec["kind"] = o.get("kind", "Newsroom")
        rec["label_check"] = o.get("check", "")
        scope = SCOPE_MAP.get(rec["scope"], rec["scope"])
        rec["focus_detail"] = rec["scope"] if scope != rec["scope"] else ""
        rec["scope"] = scope
        if scope not in SCOPES:
            sys.exit(f"Unknown focus {scope!r} for {rec['name']}")

    unused = set(OVERRIDES) - seen
    if unused:
        sys.exit(f"Overrides that match no outlet: {sorted(unused)}")

    camp_order = {c: i for i, (c, _) in enumerate(CAMPS)}
    scope_order = {s: i for i, s in enumerate(SCOPES)}
    merged.sort(key=lambda r: (camp_order[r["camp"]], scope_order[r["scope"]], r["name"].lower()))
    return merged, len(iraq), len(arab), overlaps


COLUMNS = [  # (header, field, width, wrap)
    ("#", None, 5, False),
    ("ID", "id", 26, False),
    ("Outlet", "name", 30, True),
    ("Arabic name", "name_ar", 28, True),
    ("Website", "website", 32, False),
    ("Camp", "camp", 22, False),
    ("Control", "control", 24, False),
    ("Affiliation detail", "affiliation", 30, True),
    ("Country / focus", "scope", 18, False),
    ("Focus detail", "focus_detail", 26, True),
    ("Entry kind", "kind", 24, False),
    ("Owner / backer", "owner", 36, True),
    ("Type", "type", 22, True),
    ("Based in", "based_in", 22, True),
    ("Status (Dec 2026)", "status", 26, True),
    ("Notes & red flags", "notes", 60, True),
    ("Status in Iraq", "iraq_status", 26, True),
    ("Iraq notes", "iraq_notes", 50, True),
    ("Sources", "sources", 30, True),
    ("Source links", "source_links", 40, True),
    ("Other links", "other_links", 30, True),
    ("From sheet", "source_sheet", 12, False),
    ("Label check", "label_check", 50, True),
]

FONT = Font(name="Arial", size=10)
BOLD = Font(name="Arial", size=10, bold=True)
TITLE = Font(name="Arial", size=12, bold=True)
LINK = Font(name="Arial", size=10, color="0563C1", underline="single")
HEAD_FILL = PatternFill("solid", fgColor="F3F3F3")


def write_xlsx(rows):
    wb = openpyxl.Workbook()
    ws = wb.active
    ws.title = "Outlets"
    for c, (head, _, width, _) in enumerate(COLUMNS, 1):
        cell = ws.cell(1, c, head)
        cell.font, cell.fill = BOLD, HEAD_FILL
        cell.alignment = Alignment(vertical="center", wrap_text=True)
        ws.column_dimensions[get_column_letter(c)].width = width
    for r, rec in enumerate(rows, 2):
        for c, (head, field, _, wrap) in enumerate(COLUMNS, 1):
            val = r - 1 if field is None else rec[field]
            if isinstance(val, list):
                val = "\n".join(val) if field != "sources" else "; ".join(val)
            cell = ws.cell(r, c, val if val != "" else None)
            cell.font = FONT
            cell.alignment = Alignment(vertical="top", wrap_text=wrap)
            if field == "website" and val:
                cell.hyperlink, cell.font = val, LINK
            if field == "source_links" and rec[field]:
                cell.hyperlink, cell.font = rec[field][0], LINK
    last = len(rows) + 1
    ws.freeze_panes = "D2"
    ws.auto_filter.ref = f"A1:{get_column_letter(len(COLUMNS))}{last}"

    guide = wb.create_sheet("Label guide")
    guide.column_dimensions["A"].width = 28
    guide.column_dimensions["B"].width = 95
    lines = [
        ("How to use this workbook", None, TITLE),
        ("Edit the 'Outlets' sheet.", "One row per outlet. Camp, Control, Country / focus and Entry kind "
            "are dropdowns fed by the lists below; add a value here before using it there.", FONT),
        ("Label check", "Rows with text in this column are judgement calls made during the merge. "
            "Change the label if you disagree, then clear the note.", FONT),
        ("Status in Iraq / Iraq notes", "Filled only for the 13 outlets that were in both original sheets; "
            "they hold what the Iraq sheet said.", FONT),
        ("Source links", "The original sheets kept only one link per Sources cell, so some named sources "
            "have no link here.", FONT),
        ("", None, FONT),
    ]
    r = 1
    for a, b, font in lines:
        guide.cell(r, 1, a or None).font = BOLD if font is FONT else font
        if b:
            guide.cell(r, 2, b).font = FONT
            guide.cell(r, 2).alignment = Alignment(wrap_text=True, vertical="top")
        guide.cell(r, 1).alignment = Alignment(wrap_text=True, vertical="top")
        r += 1

    ranges = {}
    for title, question, items in [
        ("Camp", "Whose line does the outlet follow?", CAMPS),
        ("Control", "What kind of control does the backer have?", CONTROLS),
        ("Entry kind", "Is it a newsroom?", KINDS),
        ("Country / focus", "Which audience or country does it mainly cover?", [(s, "") for s in SCOPES]),
    ]:
        guide.cell(r, 1, title).font = TITLE
        guide.cell(r, 2, question).font = FONT
        r += 1
        start = r
        for name, desc in items:
            guide.cell(r, 1, name).font = FONT
            if desc:
                guide.cell(r, 2, desc).font = FONT
                guide.cell(r, 2).alignment = Alignment(wrap_text=True, vertical="top")
            r += 1
        ranges[title] = f"'Label guide'!$A${start}:$A${r - 1}"
        r += 1

    for head, key in [("Camp", "Camp"), ("Control", "Control"),
                      ("Country / focus", "Country / focus"), ("Entry kind", "Entry kind")]:
        col = get_column_letter([h for h, *_ in COLUMNS].index(head) + 1)
        dv = DataValidation(type="list", formula1=ranges[key], allow_blank=False, showErrorMessage=True)
        dv.error, dv.errorTitle = "Pick a value from the list (see the 'Label guide' sheet).", "Not in list"
        ws.add_data_validation(dv)
        dv.add(f"{col}2:{col}{last + 200}")

    OUT_XLSX.parent.mkdir(exist_ok=True)
    wb.save(OUT_XLSX)


if __name__ == "__main__":
    rows, n_iraq, n_arab, overlaps = build()
    write_xlsx(rows)
    print(f"Iraq sheet: {n_iraq}  Arab world sheet: {n_arab}  in both: {overlaps}  merged: {len(rows)}")
    print(f"Wrote {OUT_XLSX.relative_to(ROOT)}")
