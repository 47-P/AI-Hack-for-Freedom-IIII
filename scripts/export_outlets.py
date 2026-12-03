"""Export data/outlets_master.xlsx to data/outlets.json for the app.

Run this after editing the master spreadsheet:
    python scripts/export_outlets.py
"""
import json
import sys
from pathlib import Path

import openpyxl

ROOT = Path(__file__).resolve().parent.parent
MASTER = ROOT / "data" / "outlets_master.xlsx"
OUT = ROOT / "data" / "outlets.json"

FIELDS = {  # spreadsheet header -> json key
    "ID": "id", "Outlet": "name", "Arabic name": "name_ar", "Website": "website",
    "Camp": "camp", "Control": "control", "Affiliation detail": "affiliation",
    "Country / focus": "focus", "Focus detail": "focus_detail", "Entry kind": "kind",
    "Owner / backer": "owner", "Type": "type", "Based in": "based_in",
    "Status (Dec 2026)": "status", "Notes & red flags": "notes",
    "Status in Iraq": "iraq_status", "Iraq notes": "iraq_notes",
    "Sources": "sources", "Source links": "source_links", "Other links": "other_links",
}
LISTS = {"sources": ";", "source_links": "\n", "other_links": "\n"}


def guide_list(guide, title):
    """Values listed under a section title on the 'Label guide' sheet."""
    values, inside = [], False
    for (a,) in guide.iter_rows(min_col=1, max_col=1, values_only=True):
        if inside:
            if not a:
                break
            values.append(a)
        elif a == title:
            inside = True
    return values


def main():
    wb = openpyxl.load_workbook(MASTER)
    ws, guide = wb["Outlets"], wb["Label guide"]
    allowed = {key: guide_list(guide, head) for head, key in
               [("Camp", "camp"), ("Control", "control"), ("Entry kind", "kind"), ("Country / focus", "focus")]}
    header = {c.value: c.column for c in ws[1] if c.value}
    missing = [h for h in FIELDS if h not in header]
    if missing:
        sys.exit(f"Missing columns in master sheet: {missing}")

    outlets, ids, problems = [], set(), []
    for r in range(2, ws.max_row + 1):
        if not ws.cell(r, header["Outlet"]).value:
            continue
        rec = {}
        for head, key in FIELDS.items():
            v = ws.cell(r, header[head]).value
            v = "" if v is None else str(v).strip()
            if key in LISTS:
                v = [p.strip() for p in v.split(LISTS[key]) if p.strip()]
            rec[key] = v
        if not rec["id"] or rec["id"] in ids:
            problems.append(f"row {r}: missing or duplicate ID {rec['id']!r}")
        ids.add(rec["id"])
        for key, values in allowed.items():
            if rec[key] not in values:
                problems.append(f"row {r} ({rec['name']}): {key} {rec[key]!r} is not in the Label guide")
        outlets.append(rec)
    if problems:
        sys.exit("Fix these in the master sheet first:\n  " + "\n  ".join(problems))

    OUT.write_text(json.dumps({"labels": allowed, "outlets": outlets}, ensure_ascii=False, indent=2) + "\n",
                   encoding="utf-8")
    print(f"Wrote {len(outlets)} outlets to {OUT.relative_to(ROOT)}")


if __name__ == "__main__":
    main()
